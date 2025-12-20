/**
 * Group Resolver for GraphQL Federation
 */
import { Resolver, Query, Mutation, ResolveReference, ResolveField, Parent, Context, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import DataLoader from 'dataloader';
import { RequireRoles, RolesGuard, AuthContext } from '@federation/auth';
import { Group, GroupMembership, GroupRole, User } from './entities';
import { CreateGroupInput, UpdateGroupInput, AddGroupMemberInput } from './inputs';

interface GraphQLContext {
  auth: AuthContext;
  loaders: {
    groupsById: DataLoader<string, Group>;
    membersByGroupId: DataLoader<string, GroupMembership[]>;
    adminsByGroupId: DataLoader<string, GroupMembership[]>;
    usersById: DataLoader<string, User>;
  };
  db: any;
}

@Resolver(() => Group)
export class GroupResolver {
  @Query(() => [Group])
  async groups(@Context() context: GraphQLContext): Promise<Group[]> {
    const { db } = context;
    const rows = await db.selectFrom('groups').selectAll().execute();
    return rows.map((row: any) => ({
      id: row.id,
      name: row.name,
      description: row.description || undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  @Query(() => Group, { nullable: true })
  async group(
    @Args('id', { type: () => ID }) id: string,
    @Context() context: GraphQLContext
  ): Promise<Group | null> {
    return context.loaders.groupsById.load(id);
  }

  @Mutation(() => Group)
  async createGroup(
    @Args('input') input: CreateGroupInput,
    @Context() context: GraphQLContext
  ): Promise<Group> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    // Ensure user exists (triggers auto-creation if needed)
    await context.loaders.usersById.load(auth.userId);

    const id = crypto.randomUUID();
    const now = new Date();

    await db
      .insertInto('groups')
      .values({
        id,
        name: input.name,
        description: input.description || null,
        created_at: now,
        updated_at: now,
      })
      .execute();

    // Add creator as admin
    await db
      .insertInto('group_memberships')
      .values({
        id: crypto.randomUUID(),
        group_id: id,
        user_id: auth.userId,
        role: GroupRole.ADMIN,
        joined_at: now,
      })
      .execute();

    return context.loaders.groupsById.load(id);
  }

  @Mutation(() => Group)
  async updateGroup(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateGroupInput,
    @Context() context: GraphQLContext
  ): Promise<Group> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    // Check if user is admin
    const membership = await db
      .selectFrom('group_memberships')
      .where('group_id', '=', id)
      .where('user_id', '=', auth.userId)
      .where('role', '=', GroupRole.ADMIN)
      .selectAll()
      .executeTakeFirst();

    if (!membership) {
      throw new Error('Not authorized: must be group admin');
    }

    const updateData: Record<string, any> = { updated_at: new Date() };
    if (input.name !== undefined) updateData.name = input.name;
    if (input.description !== undefined) updateData.description = input.description;

    await db.updateTable('groups').set(updateData).where('id', '=', id).execute();

    return context.loaders.groupsById.load(id);
  }

  @Mutation(() => Boolean)
  async deleteGroup(
    @Args('id', { type: () => ID }) id: string,
    @Context() context: GraphQLContext
  ): Promise<boolean> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    // Check if user is admin
    const membership = await db
      .selectFrom('group_memberships')
      .where('group_id', '=', id)
      .where('user_id', '=', auth.userId)
      .where('role', '=', GroupRole.ADMIN)
      .selectAll()
      .executeTakeFirst();

    if (!membership) {
      throw new Error('Not authorized: must be group admin');
    }

    await db.deleteFrom('group_memberships').where('group_id', '=', id).execute();
    await db.deleteFrom('groups').where('id', '=', id).execute();
    return true;
  }

  @Mutation(() => GroupMembership)
  async addGroupMember(
    @Args('input') input: AddGroupMemberInput,
    @Context() context: GraphQLContext
  ): Promise<GroupMembership> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    // Check if user is admin
    const membership = await db
      .selectFrom('group_memberships')
      .where('group_id', '=', input.groupId)
      .where('user_id', '=', auth.userId)
      .where('role', '=', GroupRole.ADMIN)
      .selectAll()
      .executeTakeFirst();

    if (!membership) {
      throw new Error('Not authorized: must be group admin');
    }

    // Ensure user exists (triggers auto-creation if needed)
    await context.loaders.usersById.load(input.userId);

    const id = crypto.randomUUID();
    const now = new Date();

    await db
      .insertInto('group_memberships')
      .values({
        id,
        group_id: input.groupId,
        user_id: input.userId,
        role: input.role || GroupRole.MEMBER,
        joined_at: now,
      })
      .execute();

    const row = await db
      .selectFrom('group_memberships')
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();

    return {
      id: row.id,
      groupId: row.group_id,
      userId: row.user_id,
      role: row.role,
      joinedAt: row.joined_at,
    } as GroupMembership & { groupId: string; userId: string };
  }

  @Mutation(() => Boolean)
  async removeGroupMember(
    @Args('groupId', { type: () => ID }) groupId: string,
    @Args('userId', { type: () => ID }) userId: string,
    @Context() context: GraphQLContext
  ): Promise<boolean> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    // Check if user is admin (or removing self)
    if (auth.userId !== userId) {
      const membership = await db
        .selectFrom('group_memberships')
        .where('group_id', '=', groupId)
        .where('user_id', '=', auth.userId)
        .where('role', '=', GroupRole.ADMIN)
        .selectAll()
        .executeTakeFirst();

      if (!membership) {
        throw new Error('Not authorized: must be group admin');
      }
    }

    await db
      .deleteFrom('group_memberships')
      .where('group_id', '=', groupId)
      .where('user_id', '=', userId)
      .execute();
    return true;
  }

  @Mutation(() => GroupMembership)
  async updateGroupMemberRole(
    @Args('groupId', { type: () => ID }) groupId: string,
    @Args('userId', { type: () => ID }) userId: string,
    @Args('role', { type: () => GroupRole }) role: GroupRole,
    @Context() context: GraphQLContext
  ): Promise<GroupMembership> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    // Check if user is admin
    const membership = await db
      .selectFrom('group_memberships')
      .where('group_id', '=', groupId)
      .where('user_id', '=', auth.userId)
      .where('role', '=', GroupRole.ADMIN)
      .selectAll()
      .executeTakeFirst();

    if (!membership) {
      throw new Error('Not authorized: must be group admin');
    }

    await db
      .updateTable('group_memberships')
      .set({ role })
      .where('group_id', '=', groupId)
      .where('user_id', '=', userId)
      .execute();

    const row = await db
      .selectFrom('group_memberships')
      .where('group_id', '=', groupId)
      .where('user_id', '=', userId)
      .selectAll()
      .executeTakeFirst();

    return {
      id: row.id,
      groupId: row.group_id,
      userId: row.user_id,
      role: row.role,
      joinedAt: row.joined_at,
    } as GroupMembership & { groupId: string; userId: string };
  }

  @ResolveReference()
  async resolveReference(
    reference: { id: string },
    @Context() context: GraphQLContext
  ): Promise<Group> {
    return context.loaders.groupsById.load(reference.id);
  }

  @ResolveField(() => [GroupMembership])
  async members(
    @Parent() group: Group,
    @Context() context: GraphQLContext
  ): Promise<GroupMembership[]> {
    return context.loaders.membersByGroupId.load(group.id);
  }

  @ResolveField(() => [GroupMembership])
  async admins(
    @Parent() group: Group,
    @Context() context: GraphQLContext
  ): Promise<GroupMembership[]> {
    return context.loaders.adminsByGroupId.load(group.id);
  }
}

@Resolver(() => GroupMembership)
export class GroupMembershipResolver {
  @ResolveField(() => User)
  async user(
    @Parent() membership: GroupMembership & { userId?: string },
    @Context() context: GraphQLContext
  ): Promise<User> {
    const userId = membership.userId || membership.user?.id;
    return context.loaders.usersById.load(userId);
  }

  @ResolveField(() => Group)
  async group(
    @Parent() membership: GroupMembership & { groupId?: string },
    @Context() context: GraphQLContext
  ): Promise<Group> {
    const groupId = membership.groupId || membership.group?.id;
    return context.loaders.groupsById.load(groupId);
  }
}

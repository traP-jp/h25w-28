/**
 * User Resolver for GraphQL Federation
 */
import { Resolver, Query, Mutation, ResolveReference, ResolveField, Parent, Context, Args } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import DataLoader from 'dataloader';
import { RequireRoles, RolesGuard, AuthContext } from '@federation/auth';
import { User, Group, GroupMembership } from './entities';
import { UpdateUserInput } from './inputs';

interface GraphQLContext {
  auth: AuthContext;
  loaders: {
    usersById: DataLoader<string, User>;
    groupsByUserId: DataLoader<string, GroupMembership[]>;
  };
}

@Resolver(() => User)
export class UserResolver {
  @Query(() => User, { nullable: true, description: 'Get current authenticated user' })
  async me(@Context() context: GraphQLContext): Promise<User | null> {
    const { auth, loaders } = context;
    if (!auth.userId) return null;
    return loaders.usersById.load(auth.userId);
  }

  @Query(() => [User])
  async users(@Context() context: GraphQLContext): Promise<User[]> {
    // TODO: Replace with actual DB query
    return [];
  }

  @Query(() => User, { nullable: true })
  async user(
    @Args('id', { type: () => String }) id: string,
    @Context() context: GraphQLContext
  ): Promise<User | null> {
    return context.loaders.usersById.load(id);
  }

  @Query(() => User, { nullable: true })
  async userByUsername(
    @Args('username') username: string,
    @Context() context: GraphQLContext
  ): Promise<User | null> {
    // TODO: Replace with actual DB query
    return null;
  }

  @Mutation(() => User)
  async updateMe(
    @Args('input') input: UpdateUserInput,
    @Context() context: GraphQLContext
  ): Promise<User> {
    const { auth } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }
    // TODO: Update user in DB
    throw new Error('Not implemented');
  }

  @ResolveReference()
  async resolveReference(
    reference: { id: string; __typename?: string },
    context: GraphQLContext
  ): Promise<User> {
    if (!reference || !reference.id) {
      throw new Error('User reference is invalid or missing ID');
    }
    return context.loaders.usersById.load(reference.id);
  }

  @ResolveField(() => [GroupMembership])
  async groups(
    @Parent() user: User,
    @Context() context: GraphQLContext
  ): Promise<GroupMembership[]> {
    return context.loaders.groupsByUserId.load(user.id);
  }

  // Admin-only query example
  @Query(() => String)
  @UseGuards(RolesGuard)
  @RequireRoles('admin')
  adminOnlyHello(): string {
    return 'Hello Admin from Users Subgraph';
  }
}

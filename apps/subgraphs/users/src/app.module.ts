/**
 * Users Subgraph App Module
 */
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { Reflector } from '@nestjs/core';
import { getAuthContextFromHeaders, RolesGuard } from '@federation/auth';
import { createLoader } from '@federation/dataloaders';
import { createDb } from '@federation/db';
import { UserResolver } from './user.resolver';
import { GroupResolver, GroupMembershipResolver } from './group.resolver';
import { User, Group, GroupMembership, GroupRole } from './entities';

// Database table interfaces
interface UsersTable {
  id: string;
  name: string;
  email: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: Date;
  updated_at: Date;
}

interface GroupsTable {
  id: string;
  name: string;
  description: string | null;
  created_at: Date;
  updated_at: Date;
}

interface GroupMembershipsTable {
  id: string;
  user_id: string;
  group_id: string;
  role: string;
  joined_at: Date;
}

interface UsersDatabase {
  users: UsersTable;
  groups: GroupsTable;
  group_memberships: GroupMembershipsTable;
}

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
      context: ({ req }: { req: any }) => {
        const auth = getAuthContextFromHeaders(req.headers as Record<string, string>);
        const db = createDb<UsersDatabase>();

        const loaders = {
          usersById: createLoader(async (ids: readonly string[]) => {
            const rows = await db
              .selectFrom('users')
              .selectAll()
              .where('id', 'in', ids as string[])
              .execute();
            
            // Auto-create missing users
            const results = await Promise.all(ids.map(async id => {
              let row = rows.find(u => u.id === id);
              if (!row) {
                // Create user with default values
                const now = new Date();
                await db.insertInto('users').values({
                  id,
                  name: id,
                  email: `${id}@local`,
                  username: id,
                  display_name: id,
                  avatar_url: null,
                  created_at: now,
                  updated_at: now,
                }).execute();
                
                row = await db
                  .selectFrom('users')
                  .selectAll()
                  .where('id', '=', id)
                  .executeTakeFirst();
              }
              return {
                id: row!.id,
                username: row!.username,
                displayName: row!.display_name || undefined,
                avatarUrl: row!.avatar_url || undefined,
                createdAt: row!.created_at,
                updatedAt: row!.updated_at,
              } as User;
            }));
            return results;
          }),

          groupsById: createLoader(async (ids: readonly string[]) => {
            const rows = await db
              .selectFrom('groups')
              .selectAll()
              .where('id', 'in', ids as string[])
              .execute();
            return ids.map(id => {
              const row = rows.find(g => g.id === id);
              if (!row) return new Error(`Group not found: ${id}`);
              return {
                id: row.id,
                name: row.name,
                description: row.description || undefined,
                createdAt: row.created_at,
                updatedAt: row.updated_at,
              } as Group;
            });
          }),

          groupsByUserId: createLoader(async (userIds: readonly string[]) => {
            const rows = await db
              .selectFrom('group_memberships')
              .selectAll()
              .where('user_id', 'in', userIds as string[])
              .execute();
            return userIds.map(userId =>
              rows
                .filter(m => m.user_id === userId)
                .map(m => ({
                  id: m.id,
                  userId: m.user_id,
                  groupId: m.group_id,
                  role: m.role as GroupRole,
                  joinedAt: m.joined_at,
                } as unknown as GroupMembership))
            );
          }),

          membersByGroupId: createLoader(async (groupIds: readonly string[]) => {
            const rows = await db
              .selectFrom('group_memberships')
              .selectAll()
              .where('group_id', 'in', groupIds as string[])
              .execute();
            return groupIds.map(groupId =>
              rows
                .filter(m => m.group_id === groupId)
                .map(m => ({
                  id: m.id,
                  userId: m.user_id,
                  groupId: m.group_id,
                  role: m.role as GroupRole,
                  joinedAt: m.joined_at,
                } as unknown as GroupMembership))
            );
          }),

          adminsByGroupId: createLoader(async (groupIds: readonly string[]) => {
            const rows = await db
              .selectFrom('group_memberships')
              .selectAll()
              .where('group_id', 'in', groupIds as string[])
              .where('role', '=', GroupRole.ADMIN)
              .execute();
            return groupIds.map(groupId =>
              rows
                .filter(m => m.group_id === groupId)
                .map(m => ({
                  id: m.id,
                  userId: m.user_id,
                  groupId: m.group_id,
                  role: m.role as GroupRole,
                  joinedAt: m.joined_at,
                } as unknown as GroupMembership))
            );
          }),
        };

        return { auth, loaders, db };
      },
    }),
  ],
  providers: [
    UserResolver,
    GroupResolver,
    GroupMembershipResolver,
    Reflector,
    RolesGuard,
  ],
})
export class AppModule {}

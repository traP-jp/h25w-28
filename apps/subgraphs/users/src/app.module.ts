import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { Reflector } from '@nestjs/core'; // Reflector import added for global guard use if needed, but here we use it in providers
// Ensure libs can be imported. tsconfig paths are set.
import { getAuthContextFromHeaders, RolesGuard } from '@federation/auth';
import { createLoader } from '@federation/dataloaders';
import { UserResolver } from './user.resolver';

import { createDb, Database } from '@federation/db';

interface UsersTable {
  id: string;
  name: string;
  email: string;
  // created_at etc
}

interface UsersDatabase extends Database {
  users: UsersTable;
}

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
      context: ({ req }: { req: any }) => {
        const auth = getAuthContextFromHeaders(req.headers as Record<string, string>);
        
        // Create DB instance (In real app, use a singleton provider, but for simplicity here...)
        const db = createDb<UsersDatabase>();

        const loaders = {
           usersById: createLoader(async (ids: readonly string[]) => {
             const rows = await db
                .selectFrom('users')
                .selectAll()
                .where('id', 'in', ids as string[])
                .execute();
             return ids.map(id => rows.find(u => u.id === id) || new Error(`User not found: ${id}`));
           }),
        };
        return { auth, loaders };
      },
    }),
  ],
  providers: [
    UserResolver,
    Reflector, // Required for RolesGuard
    RolesGuard,
  ],
})
export class AppModule {}

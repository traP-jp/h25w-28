import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { AuthzResolver } from './authz.resolver';

// Authz subgraph specific: It handles roles, so it might not need auth check itself, or it might.
// Design doc says: "authzサブグラフヘ問い合わせて...".
// It likely doesn't rely on x-auth-roles since it is the source of truth, but let's keep it simple.
// We will skip `RolesGuard` for this one as it provides the roles.

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
    }),
  ],
  providers: [AuthzResolver],
})
export class AppModule {}

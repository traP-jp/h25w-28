import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { Reflector } from '@nestjs/core';
import { getAuthContextFromHeaders, RolesGuard } from '@federation/auth';
import { createLoader } from '@federation/dataloaders';
import { PostResolver } from './post.resolver';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
      context: ({ req }: { req: any }) => {
        const auth = getAuthContextFromHeaders(req.headers as Record<string, string>);
        const loaders = {
           _noop: createLoader(async (keys) => keys as any),
        };
        return { auth, loaders };
      },
    }),
  ],
  providers: [
    PostResolver,
    Reflector,
    RolesGuard,
  ],
})
export class AppModule {}

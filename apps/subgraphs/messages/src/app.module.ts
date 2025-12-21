import { Module } from '@nestjs/common';
import { getAuthContextFromHeaders } from '@federation/auth';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { createDb } from '@federation/db';
import { getS3Client } from '@federation/s3';
import { MessageResolver, MessageAttachmentResolver } from './message.resolver';
import { ChannelResolver } from './channel.resolver';
import { SubscriptionResolver } from './subscription.resolver';
import { MessagesService } from './messages.service';
import { ChannelsService } from './channels.service';
import { DateTimeScalar } from '@federation/graphql';
import { MessagesDatabase } from './db/types';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: {
        federation: 2
      },
      subscriptions: {
        'graphql-ws': {
          path: '/graphql',
          onConnect: (context: any) => {
            // Handle WebSocket connection
            console.log('WebSocket client connected');
            return true;
          },
          onDisconnect: () => {
            console.log('WebSocket client disconnected');
          },
        },
      },
      context: ({ req, extra }: { req?: any; extra?: any }) => {
        // For WebSocket connections via graphql-ws, req may be undefined
        // The connection info can come from extra.request for WebSocket
        if (!req && extra?.request) {
          // WebSocket connection - try to get headers from the WebSocket upgrade request
          const headers = extra.request.headers || {};
          const auth = getAuthContextFromHeaders(headers as Record<string, string>);
          return { auth };
        }

        if (!req) {
          // Fallback for WebSocket without request headers
          return { auth: { userId: null, roles: [] } };
        }

        const auth = getAuthContextFromHeaders(req.headers as Record<string, string>);
        return { auth };
      },
      resolvers: { DateTime: DateTimeScalar },
    }),
  ],
  providers: [
    MessageResolver,
    MessageAttachmentResolver,
    ChannelResolver,
    SubscriptionResolver,
    MessagesService,
    ChannelsService,
    {
      provide: 'DB',
      useFactory: () => createDb<MessagesDatabase>(),
    },
    {
      provide: 'S3',
      useFactory: getS3Client,
    },
  ],
})
export class AppModule { }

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
      context: ({ req }: { req: any }) => {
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


import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { createDb } from '@federation/db';
import { getS3Client } from '@federation/s3';
import { MessageResolver } from './message.resolver';
import { ChannelResolver } from './channel.resolver';
import { SubscriptionResolver } from './subscription.resolver';
import { MessagesService } from './messages.service';
import { ChannelsService } from './channels.service';
import { PubSubService } from './pubsub.service';
import { DateTimeScalar } from '@federation/graphql';
import { MessagesDatabase } from './db/types';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: {
          federation: 2
      },
      resolvers: { DateTime: DateTimeScalar },
      subscriptions: {
        'graphql-ws': true,
      },
    }),
  ],
  providers: [
    MessageResolver,
    ChannelResolver,
    SubscriptionResolver,
    MessagesService,
    ChannelsService,
    PubSubService,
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
export class AppModule {}

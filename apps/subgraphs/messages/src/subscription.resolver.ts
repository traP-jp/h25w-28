import { Resolver, Subscription, Args, ID } from '@nestjs/graphql';
import { Message, MessageDeletedPayload as MessageDeletedOutput } from './entities';
import { pubsub, MESSAGE_EVENTS, MessagePostedPayload, ThreadReplyPostedPayload, MessageUpdatedPayload, MessageDeletedPayload } from './pubsub';

@Resolver()
export class SubscriptionResolver {
    @Subscription(() => Message, {
        name: 'messagePosted',
        filter: (payload: MessagePostedPayload, variables: { channelId: string }) => {
            return payload.channelId === variables.channelId;
        },
        resolve: (payload: MessagePostedPayload) => payload.message,
    })
    messagePosted(@Args('channelId', { type: () => ID }) _channelId: string) {
        return pubsub.asyncIterableIterator(MESSAGE_EVENTS.MESSAGE_POSTED);
    }

    @Subscription(() => Message, {
        name: 'threadReplyPosted',
        filter: (payload: ThreadReplyPostedPayload, variables: { parentMessageId: string }) => {
            return payload.parentMessageId === variables.parentMessageId;
        },
        resolve: (payload: ThreadReplyPostedPayload) => payload.message,
    })
    threadReplyPosted(@Args('parentMessageId', { type: () => ID }) _parentMessageId: string) {
        return pubsub.asyncIterableIterator(MESSAGE_EVENTS.THREAD_REPLY_POSTED);
    }

    @Subscription(() => Message, {
        name: 'messageUpdated',
        filter: (payload: MessageUpdatedPayload, variables: { channelId: string }) => {
            return payload.channelId === variables.channelId;
        },
        resolve: (payload: MessageUpdatedPayload) => payload.message,
    })
    messageUpdated(@Args('channelId', { type: () => ID }) _channelId: string) {
        return pubsub.asyncIterableIterator(MESSAGE_EVENTS.MESSAGE_UPDATED);
    }

    @Subscription(() => MessageDeletedOutput, {
        name: 'messageDeleted',
        filter: (payload: MessageDeletedPayload, variables: { channelId: string }) => {
            return payload.channelId === variables.channelId;
        },
        resolve: (payload: MessageDeletedPayload) => ({
            id: payload.messageId,
            channelId: payload.channelId,
            parentMessageId: payload.parentMessageId,
        }),
    })
    messageDeleted(@Args('channelId', { type: () => ID }) _channelId: string) {
        return pubsub.asyncIterableIterator(MESSAGE_EVENTS.MESSAGE_DELETED);
    }
}

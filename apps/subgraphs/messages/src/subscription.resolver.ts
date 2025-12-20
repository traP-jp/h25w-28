import { Resolver, Subscription, Args, ID } from '@nestjs/graphql';
import { Message, MessageDeletedPayload } from './entities';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { MESSAGE_EVENTS, MessageEvent, MessageDeletedEvent } from './pubsub.service';

@Resolver()
export class SubscriptionResolver {
  constructor(private eventEmitter: EventEmitter2) {}

  @Subscription(() => Message, {
    name: 'messagePosted',
    filter: (payload: MessageEvent, variables: { channelId: string }) => {
      return payload.channelId === variables.channelId;
    },
    resolve: (payload: MessageEvent) => payload.message,
  })
  messagePosted(@Args('channelId', { type: () => ID }) channelId: string) {
    return this.createAsyncIterator(MESSAGE_EVENTS.MESSAGE_POSTED);
  }

  @Subscription(() => Message, {
    name: 'threadReplyPosted',
    filter: (payload: any, variables: { parentMessageId: string }) => {
      return payload.parentMessageId === variables.parentMessageId;
    },
    resolve: (payload: any) => payload.message,
  })
  threadReplyPosted(@Args('parentMessageId', { type: () => ID }) parentMessageId: string) {
    return this.createAsyncIterator(MESSAGE_EVENTS.THREAD_REPLY_POSTED);
  }

  @Subscription(() => Message, {
    name: 'messageUpdated',
    filter: (payload: MessageEvent, variables: { channelId: string }) => {
      return payload.channelId === variables.channelId;
    },
    resolve: (payload: MessageEvent) => payload.message,
  })
  messageUpdated(@Args('channelId', { type: () => ID }) channelId: string) {
    return this.createAsyncIterator(MESSAGE_EVENTS.MESSAGE_UPDATED);
  }

  @Subscription(() => MessageDeletedPayload, {
    name: 'messageDeleted',
    filter: (payload: MessageDeletedEvent, variables: { channelId: string }) => {
      return payload.channelId === variables.channelId;
    },
    resolve: (payload: MessageDeletedEvent) => ({
      id: payload.messageId,
      channelId: payload.channelId,
      parentMessageId: payload.parentMessageId,
    }),
  })
  messageDeleted(@Args('channelId', { type: () => ID }) channelId: string) {
    return this.createAsyncIterator(MESSAGE_EVENTS.MESSAGE_DELETED);
  }

  private createAsyncIterator(event: string): AsyncIterator<any> {
    const eventEmitter = this.eventEmitter;
    
    return {
      [Symbol.asyncIterator]() {
        return this;
      },
      next(): Promise<IteratorResult<any>> {
        return new Promise((resolve) => {
          const handler = (data: any) => {
            eventEmitter.off(event, handler);
            resolve({ value: data, done: false });
          };
          eventEmitter.on(event, handler);
        });
      },
      return(): Promise<IteratorResult<any>> {
        return Promise.resolve({ value: undefined, done: true });
      },
      throw(error: any): Promise<IteratorResult<any>> {
        return Promise.reject(error);
      },
    };
  }
}

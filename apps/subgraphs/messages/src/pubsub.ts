import { PubSub } from 'graphql-subscriptions';

export const MESSAGE_EVENTS = {
    MESSAGE_POSTED: 'MESSAGE_POSTED',
    THREAD_REPLY_POSTED: 'THREAD_REPLY_POSTED',
    MESSAGE_UPDATED: 'MESSAGE_UPDATED',
    MESSAGE_DELETED: 'MESSAGE_DELETED',
    CHANNEL_CREATED: 'CHANNEL_CREATED',
} as const;

// Type definitions for publish payloads
export interface MessagePostedPayload {
    channelId: string;
    message: any;
}

export interface ThreadReplyPostedPayload {
    channelId: string;
    parentMessageId: string;
    message: any;
}

export interface MessageUpdatedPayload {
    channelId: string;
    message: any;
}

export interface MessageDeletedPayload {
    channelId: string;
    messageId: string;
    parentMessageId?: string;
}

export interface ChannelCreatedPayload {
    channel: any;
}

// Type for PubSub events
export type PubSubEvents = {
    [MESSAGE_EVENTS.MESSAGE_POSTED]: MessagePostedPayload;
    [MESSAGE_EVENTS.THREAD_REPLY_POSTED]: ThreadReplyPostedPayload;
    [MESSAGE_EVENTS.MESSAGE_UPDATED]: MessageUpdatedPayload;
    [MESSAGE_EVENTS.MESSAGE_DELETED]: MessageDeletedPayload;
    [MESSAGE_EVENTS.CHANNEL_CREATED]: ChannelCreatedPayload;
};

export const pubsub = new PubSub();

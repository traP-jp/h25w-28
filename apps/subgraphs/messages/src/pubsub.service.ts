import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

export const MESSAGE_EVENTS = {
  MESSAGE_POSTED: 'message.posted',
  THREAD_REPLY_POSTED: 'threadReply.posted',
  MESSAGE_UPDATED: 'message.updated',
  MESSAGE_DELETED: 'message.deleted',
} as const;

export interface MessageEvent {
  channelId: string;
  message: any;
}

export interface MessageDeletedEvent {
  channelId: string;
  messageId: string;
  parentMessageId?: string;
}

@Injectable()
export class PubSubService {
  constructor(private eventEmitter: EventEmitter2) {}

  publishMessagePosted(channelId: string, message: any) {
    this.eventEmitter.emit(MESSAGE_EVENTS.MESSAGE_POSTED, { channelId, message });
  }

  publishThreadReplyPosted(channelId: string, parentMessageId: string, message: any) {
    this.eventEmitter.emit(MESSAGE_EVENTS.THREAD_REPLY_POSTED, { 
      channelId, 
      parentMessageId, 
      message 
    });
  }

  publishMessageUpdated(channelId: string, message: any) {
    this.eventEmitter.emit(MESSAGE_EVENTS.MESSAGE_UPDATED, { channelId, message });
  }

  publishMessageDeleted(channelId: string, messageId: string, parentMessageId?: string) {
    this.eventEmitter.emit(MESSAGE_EVENTS.MESSAGE_DELETED, { 
      channelId, 
      messageId, 
      parentMessageId 
    });
  }
}

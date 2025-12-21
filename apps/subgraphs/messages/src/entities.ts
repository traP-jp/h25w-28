import { Directive, Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';

// Federation stub entity - resolved by users subgraph
@ObjectType()
@Directive('@key(fields: "id")')
export class User {
  @Field(() => ID)
  id!: string;
}
@ObjectType()
export class PageInfo {
  @Field()
  hasNextPage!: boolean;

  @Field({ nullable: true })
  endCursor?: string;
}

@ObjectType()
export class MessageEdge {
  @Field(() => Message)
  node!: any;

  @Field()
  cursor!: string;
}

@ObjectType()
export class MessageConnection {
  @Field(() => [MessageEdge])
  edges!: MessageEdge[];

  @Field(() => PageInfo)
  pageInfo!: PageInfo;
}

@ObjectType()
@Directive('@key(fields: "id")')
export class Channel {
  @Field(() => ID)
  id!: string;

  @Field()
  name!: string;

  @Field({ nullable: true })
  description?: string;

  @Field(() => Channel, { nullable: true })
  parentChannel?: Channel;

  @Field(() => ID, { nullable: true })
  parentId?: string;

  @Field(() => Int)
  depth!: number;

  @Field()
  path!: string;

  @Field(() => [Channel])
  childChannels!: Channel[];

  @Field(() => MessageConnection)
  messages!: MessageConnection;

  @Field(() => Int)
  messageCount!: number;

  @Field({ nullable: true })
  lastActivity?: Date;

  @Field(() => User, { nullable: true })
  createdBy!: User;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;

  @Field()
  isArchived!: boolean;

  @Field({ nullable: true })
  archivedAt?: Date;
}

@ObjectType()
@Directive('@key(fields: "id")')
export class Message {
  @Field(() => ID)
  id!: string;

  @Field(() => Channel)
  channel!: Channel;

  @Field()
  content!: string;

  @Field(() => [MessageAttachment])
  attachments!: MessageAttachment[];

  @Field(() => Message, { nullable: true })
  parentMessage?: Message;

  @Field()
  isThreadRoot!: boolean;

  @Field(() => [Message])
  threadReplies!: Message[];

  @Field(() => Int)
  threadReplyCount!: number;

  @Field(() => User)
  author!: User;

  @Field()
  isEdited!: boolean;

  @Field({ nullable: true })
  editedAt?: Date;

  @Field(() => [MessageEdit])
  editHistory!: MessageEdit[];

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;

  @Field()
  isTombstone!: boolean;
}

@ObjectType()
export class MessageAttachment {
  @Field(() => ID)
  id!: string;

  @Field(() => Message)
  message!: Message;

  @Field(() => ID, { nullable: true })
  authorId?: string;

  @Field()
  imageKey!: string;

  @Field()
  imageUrl!: string;

  @Field()
  thumbnailKey!: string;

  @Field()
  thumbnailUrl!: string;

  @Field(() => Int, { nullable: true })
  width?: number;

  @Field(() => Int, { nullable: true })
  height?: number;

  @Field()
  mimeType!: string;

  @Field(() => Int)
  fileSize!: number;

  @Field({ nullable: true })
  geohash?: string;

  @Field()
  uploadedAt!: Date;
}

@ObjectType()
export class MessageEdit {
  @Field(() => ID)
  id!: string;

  @Field(() => Message)
  message!: Message;

  @Field()
  previousContent!: string;

  @Field()
  editedAt!: Date;
}



export enum MessageOrderBy {
  CREATED_AT_ASC = 'CREATED_AT_ASC',
  CREATED_AT_DESC = 'CREATED_AT_DESC',
}

registerEnumType(MessageOrderBy, { name: 'MessageOrderBy' });

@ObjectType()
export class AttachmentUploadPayload {
  @Field()
  uploadUrl!: string;
  @Field()
  objectKey!: string;
}

@ObjectType()
export class MessageDeletedPayload {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  channelId!: string;

  @Field(() => ID, { nullable: true })
  parentMessageId?: string;
}

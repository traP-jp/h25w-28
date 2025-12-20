import { InputType, Field, ID } from '@nestjs/graphql';

@InputType()
export class CreateChannelInput {
  @Field()
  name!: string;
  @Field({ nullable: true })
  description?: string;
  @Field(() => ID, { nullable: true })
  parentId?: string;
}

@InputType()
export class UpdateChannelInput {
  @Field({ nullable: true })
  name?: string;
  @Field({ nullable: true })
  description?: string;
}

@InputType()
export class PostMessageInput {
  @Field(() => ID)
  channelId!: string;
  @Field()
  content!: string;
  @Field(() => [String], { nullable: true })
  attachmentKeys?: string[];
}

@InputType()
export class UpdateMessageInput {
  @Field()
  content!: string;
}

@InputType()
export class ReplyToThreadInput {
  @Field(() => ID)
  parentMessageId!: string;
  @Field()
  content!: string;
  @Field(() => [String], { nullable: true })
  attachmentKeys?: string[];
}

@InputType()
export class AttachmentUploadInput {
  @Field()
  filename!: string;
  @Field()
  contentType!: string;
  @Field()
  fileSize!: number;
}

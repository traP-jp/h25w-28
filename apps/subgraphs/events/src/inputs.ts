/**
 * GraphQL Input Types for Event mutations
 */
import { Field, InputType, ID } from '@nestjs/graphql';

@InputType()
export class CreateEventInput {
  @Field()
  title!: string;

  @Field({ nullable: true })
  description?: string;

  @Field()
  startDate!: Date;

  @Field()
  endDate!: Date;

  @Field({ nullable: true })
  location?: string;

  @Field({ defaultValue: false })
  isOpenParticipation?: boolean;

  @Field(() => ID, { nullable: true })
  organizerGroupId?: string;

  @Field(() => ID, { nullable: true })
  relatedChannelId?: string;

  @Field(() => [ID], { nullable: true })
  invitedGroupIds?: string[];

  @Field(() => [ID], { nullable: true })
  participantIds?: string[];
}

@InputType()
export class UpdateEventInput {
  @Field({ nullable: true })
  title?: string;

  @Field({ nullable: true })
  description?: string;

  @Field({ nullable: true })
  startDate?: Date;

  @Field({ nullable: true })
  endDate?: Date;

  @Field({ nullable: true })
  location?: string;

  @Field({ nullable: true })
  isOpenParticipation?: boolean;

  @Field(() => ID, { nullable: true })
  relatedChannelId?: string;
}

@InputType()
export class InviteToEventInput {
  @Field(() => ID)
  eventId!: string;

  @Field(() => [ID])
  userIds!: string[];
}

@InputType()
export class InviteGroupToEventInput {
  @Field(() => ID)
  eventId!: string;

  @Field(() => [ID])
  groupIds!: string[];
}

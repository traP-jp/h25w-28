/**
 * Event Entities for GraphQL Federation
 */
import { Directive, Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';

// Entity stubs for Federation references
@ObjectType()
@Directive('@key(fields: "id")')
export class User {
  @Field(() => ID)
  id!: string;
}

@ObjectType()
@Directive('@key(fields: "id")')
export class Group {
  @Field(() => ID)
  id!: string;
}

@ObjectType()
@Directive('@key(fields: "id")')
export class Channel {
  @Field(() => ID)
  id!: string;
}

// Event Status
export enum InvitationStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  DECLINED = 'DECLINED',
}

registerEnumType(InvitationStatus, {
  name: 'InvitationStatus',
  description: 'Status of an event invitation',
});

export enum ParticipationSource {
  INVITATION = 'INVITATION',
  SELF_JOIN = 'SELF_JOIN',
}

registerEnumType(ParticipationSource, {
  name: 'ParticipationSource',
  description: 'How user joined the event',
});

// Main Event Entity
@ObjectType()
@Directive('@key(fields: "id")')
export class Event {
  @Field(() => ID)
  id!: string;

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

  @Field()
  isOpenParticipation!: boolean;

  @Field(() => User)
  organizer!: User;

  @Field(() => Group, { nullable: true })
  organizerGroup?: Group;

  @Field(() => Channel, { nullable: true })
  relatedChannel?: Channel;

  @Field(() => ID, { nullable: true })
  relatedChannelId?: string;

  @Field(() => [User])
  externalAdmins!: User[];

  @Field(() => [Group])
  invitedGroups!: Group[];

  @Field(() => [EventInvitation])
  invitations!: EventInvitation[];

  @Field(() => [EventParticipation])
  participants!: EventParticipation[];

  @Field()
  totalExpense!: number;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}

@ObjectType()
export class EventInvitation {
  @Field(() => ID)
  id!: string;

  @Field(() => Event)
  event!: Event;

  @Field(() => User)
  invitee!: User;

  @Field(() => User)
  invitedBy!: User;

  @Field(() => InvitationStatus)
  status!: InvitationStatus;

  @Field()
  invitedAt!: Date;

  @Field({ nullable: true })
  respondedAt?: Date;
}

@ObjectType()
export class EventParticipation {
  @Field(() => ID)
  id!: string;

  @Field(() => Event)
  event!: Event;

  @Field(() => User)
  user!: User;

  @Field()
  joinedAt!: Date;

  @Field(() => ParticipationSource)
  source!: ParticipationSource;
}

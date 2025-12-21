/**
 * Event Resolver for GraphQL Federation
 */
import { Resolver, Query, Mutation, ResolveReference, ResolveField, Parent, Context, Args, ID } from '@nestjs/graphql';
import { AuthContext } from '@federation/auth';
import DataLoader from 'dataloader';
import {
  Event,
  EventInvitation,
  EventParticipation,
  User,
  Group,
  Channel,
  InvitationStatus,
  ParticipationSource
} from './entities';
import {
  CreateEventInput,
  UpdateEventInput,
  InviteToEventInput,
  InviteGroupToEventInput
} from './inputs';

interface GraphQLContext {
  auth: AuthContext;
  loaders: {
    eventsById: DataLoader<string, Event>;
    invitationsByEventId: DataLoader<string, EventInvitation[]>;
    participantsByEventId: DataLoader<string, EventParticipation[]>;
    externalAdminsByEventId: DataLoader<string, User[]>;
    invitedGroupsByEventId: DataLoader<string, Group[]>;
  };
  db: any;
}

@Resolver(() => Event)
export class EventResolver {
  @Query(() => [Event])
  async events(@Context() context: GraphQLContext): Promise<Event[]> {
    const { db } = context;
    const rows = await db
      .selectFrom('events')
      .selectAll()
      .execute();
    return rows.map(this.mapEventRow);
  }

  @Query(() => Event, { nullable: true })
  async event(
    @Args('id', { type: () => ID }) id: string,
    @Context() context: GraphQLContext
  ): Promise<Event | null> {
    return context.loaders.eventsById.load(id);
  }

  @Query(() => [Event])
  async myEvents(@Context() context: GraphQLContext): Promise<Event[]> {
    const { auth, db } = context;
    if (!auth.userId) return [];

    // Get events where user is participant
    const rows = await db
      .selectFrom('events')
      .innerJoin('event_participations', 'events.id', 'event_participations.event_id')
      .where('event_participations.user_id', '=', auth.userId)
      .selectAll('events')
      .execute();
    return rows.map(this.mapEventRow);
  }

  @Mutation(() => Event)
  async createEvent(
    @Args('input') input: CreateEventInput,
    @Context() context: GraphQLContext
  ): Promise<Event> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    const id = crypto.randomUUID();
    const now = new Date();

    await db
      .insertInto('events')
      .values({
        id,
        title: input.title,
        description: input.description || null,
        start_date: input.startDate,
        end_date: input.endDate,
        location: input.location || null,
        is_open_participation: input.isOpenParticipation || false,
        organizer_id: auth.userId,
        organizer_group_id: input.organizerGroupId || null,
        related_channel_id: input.relatedChannelId || null,
        created_at: now,
        updated_at: now,
      })
      .execute();

    // Add invited groups if provided
    if (input.invitedGroupIds && input.invitedGroupIds.length > 0) {
      await db
        .insertInto('event_invited_groups')
        .values(
          input.invitedGroupIds.map(groupId => ({
            id: crypto.randomUUID(),
            event_id: id,
            group_id: groupId,
          }))
        )
        .execute();
    }

    // Invite participants if provided
    if (input.participantIds && input.participantIds.length > 0) {
      const uniqueUserIds = [...new Set(input.participantIds)];
      // Filter out organizer if they included themselves
      const inviteeIds = uniqueUserIds.filter(uid => uid !== auth.userId);

      if (inviteeIds.length > 0) {
        const invitations = inviteeIds.map(userId => ({
          id: crypto.randomUUID(),
          event_id: id,
          invitee_id: userId,
          invited_by_id: auth.userId,
          status: InvitationStatus.PENDING,
          invited_at: now,
        }));

        await db.insertInto('event_invitations').values(invitations).execute();
      }
    }

    // Add organizer as participant
    await db
      .insertInto('event_participations')
      .values({
        id: crypto.randomUUID(),
        event_id: id,
        user_id: auth.userId,
        source: ParticipationSource.SELF_JOIN,
        joined_at: now,
      })
      .execute();

    return context.loaders.eventsById.load(id);
  }

  @Mutation(() => Event)
  async updateEvent(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateEventInput,
    @Context() context: GraphQLContext
  ): Promise<Event> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    // TODO: Check if user is organizer or admin
    const updateData: Record<string, any> = { updated_at: new Date() };
    if (input.title !== undefined) updateData.title = input.title;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.startDate !== undefined) updateData.start_date = input.startDate;
    if (input.endDate !== undefined) updateData.end_date = input.endDate;
    if (input.location !== undefined) updateData.location = input.location;
    if (input.isOpenParticipation !== undefined) updateData.is_open_participation = input.isOpenParticipation;
    if (input.relatedChannelId !== undefined) updateData.related_channel_id = input.relatedChannelId;

    await db
      .updateTable('events')
      .set(updateData)
      .where('id', '=', id)
      .execute();

    return context.loaders.eventsById.load(id);
  }

  @Mutation(() => Boolean)
  async deleteEvent(
    @Args('id', { type: () => ID }) id: string,
    @Context() context: GraphQLContext
  ): Promise<boolean> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    // TODO: Check if user is organizer
    await db.deleteFrom('events').where('id', '=', id).execute();
    return true;
  }

  @Mutation(() => [EventInvitation])
  async inviteToEvent(
    @Args('input') input: InviteToEventInput,
    @Context() context: GraphQLContext
  ): Promise<EventInvitation[]> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    const now = new Date();
    const invitations = input.userIds.map(userId => ({
      id: crypto.randomUUID(),
      event_id: input.eventId,
      invitee_id: userId,
      invited_by_id: auth.userId,
      status: InvitationStatus.PENDING,
      invited_at: now,
    }));

    await db.insertInto('event_invitations').values(invitations).execute();

    return invitations.map(inv => ({
      id: inv.id,
      event: { id: inv.event_id } as Event,
      invitee: { id: inv.invitee_id } as User,
      invitedBy: { id: inv.invited_by_id } as User,
      status: inv.status,
      invitedAt: inv.invited_at,
    }));
  }

  @Mutation(() => [EventInvitation])
  async inviteGroupToEvent(
    @Args('input') input: InviteGroupToEventInput,
    @Context() context: GraphQLContext
  ): Promise<EventInvitation[]> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    // Add groups to invited groups
    const groupEntries = input.groupIds.map(groupId => ({
      id: crypto.randomUUID(),
      event_id: input.eventId,
      group_id: groupId,
    }));

    await db.insertInto('event_invited_groups').values(groupEntries).execute();

    // Get all members of the groups and invite them
    const members = await db
      .selectFrom('group_memberships')
      .where('group_id', 'in', input.groupIds)
      .select('user_id')
      .execute();

    const uniqueUserIds = [...new Set(members.map((m: any) => m.user_id))];

    if (uniqueUserIds.length === 0) {
      return [];
    }

    const now = new Date();
    const invitations = uniqueUserIds.map(userId => ({
      id: crypto.randomUUID(),
      event_id: input.eventId,
      invitee_id: userId,
      invited_by_id: auth.userId,
      status: InvitationStatus.PENDING,
      invited_at: now,
    }));

    await db.insertInto('event_invitations').values(invitations).execute();

    return invitations.map(inv => ({
      id: inv.id,
      event: { id: inv.event_id } as Event,
      invitee: { id: inv.invitee_id as string } as User,
      invitedBy: { id: inv.invited_by_id } as User,
      status: inv.status,
      invitedAt: inv.invited_at,
    }));
  }

  @Mutation(() => EventInvitation)
  async respondToInvitation(
    @Args('invitationId', { type: () => ID }) invitationId: string,
    @Args('accept') accept: boolean,
    @Context() context: GraphQLContext
  ): Promise<EventInvitation> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    const now = new Date();
    const status = accept ? InvitationStatus.ACCEPTED : InvitationStatus.DECLINED;

    await db
      .updateTable('event_invitations')
      .set({ status, responded_at: now })
      .where('id', '=', invitationId)
      .where('invitee_id', '=', auth.userId)
      .execute();

    // If accepted, add to participants
    if (accept) {
      const invitation = await db
        .selectFrom('event_invitations')
        .where('id', '=', invitationId)
        .selectAll()
        .executeTakeFirst();

      if (invitation) {
        await db
          .insertInto('event_participations')
          .values({
            id: crypto.randomUUID(),
            event_id: invitation.event_id,
            user_id: auth.userId,
            source: ParticipationSource.INVITATION,
            joined_at: now,
          })
          .execute();
      }
    }

    // Return updated invitation
    const updated = await db
      .selectFrom('event_invitations')
      .where('id', '=', invitationId)
      .selectAll()
      .executeTakeFirst();

    return {
      id: updated.id,
      event: { id: updated.event_id } as Event,
      invitee: { id: updated.invitee_id } as User,
      invitedBy: { id: updated.invited_by_id } as User,
      status: updated.status,
      invitedAt: updated.invited_at,
      respondedAt: updated.responded_at,
    };
  }

  @Mutation(() => EventParticipation)
  async joinEvent(
    @Args('eventId', { type: () => ID }) eventId: string,
    @Context() context: GraphQLContext
  ): Promise<EventParticipation> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    // Check if event allows open participation
    const event = await db
      .selectFrom('events')
      .where('id', '=', eventId)
      .selectAll()
      .executeTakeFirst();

    if (!event) {
      throw new Error('Event not found');
    }

    if (!event.is_open_participation) {
      throw new Error('Event does not allow open participation');
    }

    const now = new Date();
    const id = crypto.randomUUID();

    await db
      .insertInto('event_participations')
      .values({
        id,
        event_id: eventId,
        user_id: auth.userId,
        source: ParticipationSource.SELF_JOIN,
        joined_at: now,
      })
      .execute();

    return {
      id,
      event: { id: eventId } as Event,
      user: { id: auth.userId } as User,
      joinedAt: now,
      source: ParticipationSource.SELF_JOIN,
    };
  }

  @Mutation(() => Boolean)
  async leaveEvent(
    @Args('eventId', { type: () => ID }) eventId: string,
    @Context() context: GraphQLContext
  ): Promise<boolean> {
    const { auth, db } = context;
    if (!auth.userId) {
      throw new Error('Not authenticated');
    }

    await db
      .deleteFrom('event_participations')
      .where('event_id', '=', eventId)
      .where('user_id', '=', auth.userId)
      .execute();

    return true;
  }

  @ResolveReference()
  async resolveReference(
    reference: { id: string },
    context: GraphQLContext
  ): Promise<Event> {
    return context.loaders.eventsById.load(reference.id);
  }

  @ResolveField(() => User)
  organizer(@Parent() event: Event & { organizerId?: string }): User {
    const id = event.organizerId || event.organizer?.id;
    if (!id) {
      throw new Error(`Event ${event.id} has no organizer ID`);
    }
    return { id } as User;
  }

  @ResolveField(() => Group, { nullable: true })
  organizerGroup(@Parent() event: Event & { organizerGroupId?: string }): Group | null {
    const groupId = event.organizerGroupId || event.organizerGroup?.id;
    return groupId ? { id: groupId } as Group : null;
  }

  @ResolveField(() => Channel, { nullable: true })
  relatedChannel(@Parent() event: Event & { relatedChannelId?: string }): Channel | null {
    const channelId = event.relatedChannelId || event.relatedChannel?.id;
    return channelId ? { id: channelId } as Channel : null;
  }

  @ResolveField(() => [EventInvitation])
  async invitations(
    @Parent() event: Event,
    @Context() context: GraphQLContext
  ): Promise<EventInvitation[]> {
    return context.loaders.invitationsByEventId.load(event.id);
  }

  @ResolveField(() => [EventParticipation])
  async participants(
    @Parent() event: Event,
    @Context() context: GraphQLContext
  ): Promise<EventParticipation[]> {
    return context.loaders.participantsByEventId.load(event.id);
  }

  @ResolveField(() => [User])
  async externalAdmins(
    @Parent() event: Event,
    @Context() context: GraphQLContext
  ): Promise<User[]> {
    return context.loaders.externalAdminsByEventId.load(event.id);
  }

  @ResolveField(() => [Group])
  async invitedGroups(
    @Parent() event: Event,
    @Context() context: GraphQLContext
  ): Promise<Group[]> {
    return context.loaders.invitedGroupsByEventId.load(event.id);
  }

  @ResolveField(() => Number)
  async totalExpense(@Parent() event: Event): Promise<number> {
    // TODO: Query expenses subgraph or use extension
    return 0;
  }

  private mapEventRow(row: any): Event {
    return {
      id: row.id,
      title: row.title,
      description: row.description || undefined,
      startDate: row.start_date,
      endDate: row.end_date,
      location: row.location || undefined,
      isOpenParticipation: row.is_open_participation,
      organizerId: row.organizer_id,
      organizerGroupId: row.organizer_group_id,
      relatedChannelId: row.related_channel_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    } as Event & { organizerId: string; organizerGroupId?: string; relatedChannelId?: string };
  }
}

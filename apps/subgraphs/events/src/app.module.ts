/**
 * Events Subgraph App Module
 */
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloFederationDriver, ApolloFederationDriverConfig } from '@nestjs/apollo';
import { Reflector } from '@nestjs/core';
import { getAuthContextFromHeaders, RolesGuard } from '@federation/auth';
import { createLoader } from '@federation/dataloaders';
import { createDb } from '@federation/db';
import { EventResolver } from './event.resolver';
import { Event, EventInvitation, EventParticipation, User, Group, InvitationStatus, ParticipationSource } from './entities';

// Database interfaces
interface EventsDatabase {
  events: any;
  event_invitations: any;
  event_participations: any;
  event_external_admins: any;
  event_invited_groups: any;
  group_memberships: any;
}

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloFederationDriverConfig>({
      driver: ApolloFederationDriver,
      autoSchemaFile: { federation: 2 },
      context: ({ req }: { req: any }) => {
        const auth = getAuthContextFromHeaders(req.headers as Record<string, string>);
        const db = createDb<EventsDatabase>();

        const loaders = {
          eventsById: createLoader(async (ids: readonly string[]) => {
            const rows = await db
              .selectFrom('events')
              .selectAll()
              .where('id', 'in', ids as string[])
              .execute();
            return ids.map(id => {
              const row = rows.find((e: any) => e.id === id);
              if (!row) return new Error(`Event not found: ${id}`);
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
            });
          }),

          invitationsByEventId: createLoader(async (eventIds: readonly string[]) => {
            const rows = await db
              .selectFrom('event_invitations')
              .selectAll()
              .where('event_id', 'in', eventIds as string[])
              .execute();
            return eventIds.map(eventId =>
              rows
                .filter((i: any) => i.event_id === eventId)
                .map((i: any) => {
                  if (!i.invitee_id) throw new Error(`Invitation ${i.id} has no invitee_id`);
                  if (!i.invited_by_id) throw new Error(`Invitation ${i.id} has no invited_by_id`);
                  return {
                    id: i.id,
                    event: { id: i.event_id } as Event,
                    invitee: { id: i.invitee_id } as User,
                    invitedBy: { id: i.invited_by_id } as User,
                    status: i.status as InvitationStatus,
                    invitedAt: i.invited_at,
                    respondedAt: i.responded_at,
                  } as EventInvitation;
                })
            );
          }),

          participantsByEventId: createLoader(async (eventIds: readonly string[]) => {
            const rows = await db
              .selectFrom('event_participations')
              .selectAll()
              .where('event_id', 'in', eventIds as string[])
              .execute();
            return eventIds.map(eventId =>
              rows
                .filter((p: any) => p.event_id === eventId)
                .map((p: any) => {
                  if (!p.user_id) throw new Error(`Participant ${p.id} has no user_id`);
                  return {
                    id: p.id,
                    event: { id: p.event_id } as Event,
                    user: { id: p.user_id } as User,
                    joinedAt: p.joined_at,
                    source: p.source as ParticipationSource,
                  } as EventParticipation;
                })
            );
          }),

          externalAdminsByEventId: createLoader(async (eventIds: readonly string[]) => {
            const rows = await db
              .selectFrom('event_external_admins')
              .selectAll()
              .where('event_id', 'in', eventIds as string[])
              .execute();
            return eventIds.map(eventId =>
              rows
                .filter((a: any) => a.event_id === eventId)
                .map((a: any) => ({ id: a.user_id } as User))
            );
          }),

          invitedGroupsByEventId: createLoader(async (eventIds: readonly string[]) => {
            const rows = await db
              .selectFrom('event_invited_groups')
              .selectAll()
              .where('event_id', 'in', eventIds as string[])
              .execute();
            return eventIds.map(eventId =>
              rows
                .filter((g: any) => g.event_id === eventId)
                .map((g: any) => ({ id: g.group_id } as Group))
            );
          }),
        };

        return { auth, loaders, db };
      },
    }),
  ],
  providers: [
    EventResolver,
    Reflector,
    RolesGuard,
  ],
})
export class AppModule { }

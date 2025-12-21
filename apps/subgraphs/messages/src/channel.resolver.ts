import { Resolver, Query, Mutation, Subscription, Args, ID, Context, ResolveField, Parent, Int, ResolveReference } from '@nestjs/graphql';
import { Channel, User, MessageConnection, MessageOrderBy } from './entities';
import { ChannelsService } from './channels.service';
import { MessagesService } from './messages.service';
import { CreateChannelInput, UpdateChannelInput } from './inputs';
import { UseGuards, ForbiddenException } from '@nestjs/common';
import { RolesGuard, AuthContext, RequireRoles } from '@federation/auth';
import { pubsub, MESSAGE_EVENTS } from './pubsub';

@Resolver(() => Channel)
@UseGuards(RolesGuard)
export class ChannelResolver {
    constructor(
        private channelsService: ChannelsService,
        private messagesService: MessagesService
    ) { }

    @ResolveReference()
    async resolveReference(reference: { id: string }) {
        const channel = await this.channelsService.findById(reference.id);
        return channel ? this.mapChannelRow(channel) : null;
    }

    @Query(() => Channel, { nullable: true })
    async channel(@Args('id', { type: () => ID }) id: string) {
        const channel = await this.channelsService.findById(id);
        return channel ? this.mapChannelRow(channel) : null;
    }

    @Query(() => Channel, { nullable: true })
    async channelByPath(@Args('path') path: string) {
        const channel = await this.channelsService.findByPath(path);
        return channel ? this.mapChannelRow(channel) : null;
    }

    @Query(() => [Channel])
    async channels(
        @Args('parentId', { type: () => ID, nullable: true }) parentId?: string,
        @Args('includeArchived', { nullable: true }) includeArchived?: boolean
    ) {
        const rows = await this.channelsService.findByParent(parentId || null, includeArchived || false);
        return rows.map(row => this.mapChannelRow(row));
    }


    @Query(() => [Channel])
    async allChannels() {
        const rows = await this.channelsService.findAll();
        return rows.map(row => this.mapChannelRow(row));
    }
    @Mutation(() => Channel)
    async createChannel(
        @Args('input') input: CreateChannelInput,
        @Context() context: { auth: AuthContext }
    ) {
        if (!context.auth) {
            throw new ForbiddenException('Authentication required');
        }

        const channel = await this.channelsService.createChannel({
            ...input,
            createdById: context.auth.userId
        });

        const mapped = this.mapChannelRow(channel);
        pubsub.publish(MESSAGE_EVENTS.CHANNEL_CREATED, { channel: mapped });

        return mapped;
    }

    @Mutation(() => Channel)
    @RequireRoles('user', 'admin')
    async updateChannel(
        @Args('id', { type: () => ID }) id: string,
        @Args('input') input: UpdateChannelInput,
        @Context() context: { auth: AuthContext }
    ) {
        const channel = await this.channelsService.findById(id);
        if (!channel) throw new Error('Not found');

        const isAdmin = context.auth.roles.includes('admin');
        if (channel.created_by_id !== context.auth.userId && !isAdmin) {
            throw new ForbiddenException('Only creator or admin can edit');
        }

        const updated = await this.channelsService.updateChannel(id, input);
        return this.mapChannelRow(updated);
    }

    @Mutation(() => Channel)
    @RequireRoles('user', 'admin')
    async archiveChannel(
        @Args('id', { type: () => ID }) id: string,
        @Context() context: { auth: AuthContext }
    ) {
        const channel = await this.channelsService.findById(id);
        if (!channel) throw new Error('Not found');

        const isAdmin = context.auth.roles.includes('admin');
        if (channel.created_by_id !== context.auth.userId && !isAdmin) {
            throw new ForbiddenException('Only creator or admin can archive');
        }

        const archived = await this.channelsService.archiveChannel(id, context.auth.userId);
        return this.mapChannelRow(archived);
    }

    @Mutation(() => Channel)
    @RequireRoles('user', 'admin')
    async unarchiveChannel(
        @Args('id', { type: () => ID }) id: string,
        @Context() context: { auth: AuthContext }
    ) {
        const channel = await this.channelsService.findById(id);
        if (!channel) throw new Error('Not found');

        const isAdmin = context.auth.roles.includes('admin');
        if (channel.created_by_id !== context.auth.userId && !isAdmin) {
            throw new ForbiddenException('Only creator or admin can unarchive');
        }

        const unarchived = await this.channelsService.unarchiveChannel(id);
        return this.mapChannelRow(unarchived);
    }

    private mapChannelRow(row: any): Channel {
        return {
            id: row.id,
            name: row.name,
            description: row.description || undefined,
            parentId: row.parent_id,
            depth: row.depth,
            path: row.path,
            isArchived: !!row.is_archived,
            archivedAt: row.archived_at,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            createdById: row.created_by_id,
        } as any;
    }

    @ResolveField(() => User)
    async createdBy(@Parent() channel: Channel) {
        const ch = channel as any;
        const id = ch.createdById || ch.created_by_id;
        return { __typename: 'User', id };
    }

    @ResolveField(() => ID, { nullable: true })
    parentId(@Parent() channel: Channel) {
        const ch = channel as any;
        return ch.parentId || ch.parent_id;
    }

    @ResolveField(() => Date)
    createdAt(@Parent() channel: Channel) {
        const ch = channel as any;
        return ch.createdAt || ch.created_at;
    }

    @ResolveField(() => Date)
    updatedAt(@Parent() channel: Channel) {
        const ch = channel as any;
        return ch.updatedAt || ch.updated_at;
    }

    @ResolveField(() => [Channel])
    async childChannels(@Parent() channel: Channel) {
        const rows = await this.channelsService.findByParent(channel.id);
        return rows.map(row => this.mapChannelRow(row));
    }

    @ResolveField(() => MessageConnection)
    async messages(
        @Parent() channel: Channel,
        @Args('first', { type: () => Int, nullable: true }) first?: number,
        @Args('after', { nullable: true }) after?: string,
        @Args('orderBy', { type: () => MessageOrderBy, nullable: true }) orderBy?: MessageOrderBy
    ) {
        return this.messagesService.getMessages(
            channel.id,
            first || 20,
            after,
            orderBy || MessageOrderBy.CREATED_AT_DESC,
            false
        );
    }

    @ResolveField(() => Int)
    async messageCount(@Parent() channel: Channel) {
        return this.messagesService.getMessageCount(channel.id);
    }

    @ResolveField(() => Date, { nullable: true })
    async lastActivity(@Parent() channel: Channel) {
        return this.messagesService.getLastActivity(channel.id);
    }

    @Subscription(() => Channel, {
        resolve: (payload) => payload.channel,
    })
    channelCreated() {
        return (pubsub as any).asyncIterator(MESSAGE_EVENTS.CHANNEL_CREATED);
    }
}

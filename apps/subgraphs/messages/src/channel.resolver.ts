import { Resolver, Query, Mutation, Subscription, Args, ID, Context, ResolveField, Parent, Int } from '@nestjs/graphql';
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

    @Query(() => Channel, { nullable: true })
    async channel(@Args('id', { type: () => ID }) id: string) {
        return this.channelsService.findById(id);
    }

    @Query(() => Channel, { nullable: true })
    async channelByPath(@Args('path') path: string) {
        return this.channelsService.findByPath(path);
    }

    @Query(() => [Channel])
    async channels(
        @Args('parentId', { type: () => ID, nullable: true }) parentId?: string,
        @Args('includeArchived', { nullable: true }) includeArchived?: boolean
    ) {
        return this.channelsService.findByParent(parentId || null, includeArchived || false);
    }


    @Query(() => [Channel])
    async allChannels() {
        return this.channelsService.findAll();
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

        pubsub.publish(MESSAGE_EVENTS.CHANNEL_CREATED, { channel });

        return channel;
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

        return this.channelsService.updateChannel(id, input);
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

        return this.channelsService.archiveChannel(id, context.auth.userId);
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

        return this.channelsService.unarchiveChannel(id);
    }

    @ResolveField(() => User)
    async createdBy(@Parent() channel: Channel) {
        const ch = channel as any;
        return { __typename: 'User', id: ch.created_by_id };
    }

    @ResolveField(() => ID, { nullable: true })
    parentId(@Parent() channel: Channel) {
        const ch = channel as any;
        return ch.parent_id;
    }

    @ResolveField(() => Date)
    createdAt(@Parent() channel: Channel) {
        const ch = channel as any;
        // Kysely returns date objects for timestamps usually, but just in case
        return ch.created_at;
    }

    @ResolveField(() => [Channel])
    async childChannels(@Parent() channel: Channel) {
        return this.channelsService.findByParent(channel.id);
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

import { Resolver, Query, Mutation, Args, ID, Context, ResolveField, Parent, Int } from '@nestjs/graphql';
import { Message, MessageConnection, MessageAttachment, Channel, User, MessageEdit, MessageOrderBy, AttachmentUploadPayload } from './entities';
import { MessagesService } from './messages.service';
import { ChannelsService } from './channels.service';
import { UseGuards } from '@nestjs/common';
import { RolesGuard, AuthContext, RequireRoles } from '@federation/auth';
import { MessageOwnerGuard } from './guards/message-owner.guard';
import { MessageOwnerOrAdminGuard } from './guards/message-owner-or-admin.guard';
import { PostMessageInput, UpdateMessageInput, ReplyToThreadInput, AttachmentUploadInput } from './inputs';

@Resolver(() => Message)
@UseGuards(RolesGuard)
export class MessageResolver {
    constructor(
        private messageService: MessagesService,
        private channelsService: ChannelsService
    ) { }

    @ResolveField(() => Channel)
    async channel(@Parent() message: Message) {
        const msg = message as any;
        return this.channelsService.findById(msg.channel_id);
    }

    @ResolveField(() => User)
    async author(@Parent() message: Message) {
        const msg = message as any;
        return { __typename: 'User', id: msg.author_id };
    }

    @ResolveField(() => [MessageAttachment])
    async attachments(@Parent() message: Message) {
        return this.messageService.getAttachments(message.id);
    }



    @ResolveField('threadReplies', () => [Message])
    async resolveThreadReplies(@Parent() message: Message) {
        return this.messageService.getReplies(message.id);
    }

    @ResolveField(() => Int)
    async threadReplyCount(@Parent() message: Message) {
        const replies = await this.messageService.getReplies(message.id);
        return replies.length;
    }

    @ResolveField(() => [MessageEdit])
    async editHistory(@Parent() message: Message) {
        return this.messageService.getEdits(message.id);
    }

    @ResolveField(() => Date)
    createdAt(@Parent() message: Message) {
        const msg = message as any;
        return msg.created_at;
    }

    @ResolveField(() => Date)
    updatedAt(@Parent() message: Message) {
        const msg = message as any;
        return msg.updated_at;
    }

    @ResolveField(() => Boolean)
    isEdited(@Parent() message: Message) {
        const msg = message as any;
        return !!msg.is_edited;
    }

    @ResolveField(() => Boolean)
    isTombstone(@Parent() message: Message) {
        const msg = message as any;
        return !!msg.is_tombstone;
    }

    @ResolveField(() => Date, { nullable: true })
    editedAt(@Parent() message: Message) {
        const msg = message as any;
        return msg.edited_at;
    }

    @ResolveField(() => Boolean)
    async isThreadRoot(@Parent() message: Message) {
        const msg = message as any;
        return !msg.parent_message_id;
    }

    @ResolveField(() => Message, { nullable: true })
    async parentMessage(@Parent() message: Message) {
        const msg = message as any;
        return msg.parent_message_id ? this.messageService.findById(msg.parent_message_id) : null;
    }

    @Query(() => Message, { nullable: true })
    async message(@Args('id', { type: () => ID }) id: string) {
        return this.messageService.findById(id);
    }

    @Query(() => MessageConnection)
    async messages(
        @Args('channelId', { type: () => ID }) channelId: string,
        @Args('first', { type: () => Int, nullable: true }) first?: number,
        @Args('after', { nullable: true }) after?: string,
        @Args('orderBy', { type: () => MessageOrderBy, nullable: true }) orderBy?: MessageOrderBy,
        @Args('includeDeleted', { nullable: true }) includeDeleted?: boolean
    ) {
        return this.messageService.getMessages(
            channelId,
            first || 20,
            after,
            orderBy || MessageOrderBy.CREATED_AT_DESC,
            includeDeleted || false
        );
    }

    @Query(() => MessageConnection)
    async searchMessages(
        @Args('query') query: string,
        @Args('channelId', { type: () => ID, nullable: true }) channelId?: string,
        @Args('first', { type: () => Int, nullable: true }) first?: number,
        @Args('after', { nullable: true }) after?: string
    ) {
        return this.messageService.searchMessages(query, channelId || null, first || 20, after);
    }

    @Query(() => MessageConnection, { name: 'threadReplies' })
    async queryThreadReplies(
        @Args('parentMessageId', { type: () => ID }) parentMessageId: string,
        @Args('first', { type: () => Int, nullable: true }) first?: number,
        @Args('after', { nullable: true }) after?: string
    ) {
        return this.messageService.getThreadReplies(parentMessageId, first || 20, after);
    }

    @Query(() => [MessageAttachment])
    async channelAttachments(
        @Args('channelId', { type: () => ID }) channelId: string
    ) {
        return this.messageService.getAttachmentsByChannel(channelId);
    }

    @Mutation(() => Message)
    @RequireRoles('user', 'admin')
    async postMessage(
        @Args('input') input: PostMessageInput,
        @Context() context: { auth: AuthContext }
    ) {
        return this.messageService.postMessage(input, context.auth.userId);
    }

    @Mutation(() => Message)
    @RequireRoles('user', 'admin')
    @UseGuards(MessageOwnerGuard)
    async updateMessage(
        @Args('id', { type: () => ID }) id: string,
        @Args('input') input: UpdateMessageInput,
        @Context() context: { auth: AuthContext }
    ) {
        return this.messageService.updateMessage(id, input.content, context.auth.userId);
    }

    @Mutation(() => Boolean)
    @RequireRoles('user', 'admin')
    @UseGuards(MessageOwnerOrAdminGuard)
    async deleteMessage(
        @Args('id', { type: () => ID }) id: string,
        @Context() context: { auth: AuthContext }
    ) {
        return this.messageService.deleteMessage(id, context.auth.userId);
    }

    @Mutation(() => Message)
    @RequireRoles('user', 'admin')
    async replyToThread(
        @Args('input') input: ReplyToThreadInput,
        @Context() context: { auth: AuthContext }
    ) {
        return this.messageService.replyToThread(input, context.auth.userId);
    }

    @Mutation(() => AttachmentUploadPayload)
    @RequireRoles('user', 'admin')
    async generateMessageAttachmentUploadUrl(
        @Args('input') input: AttachmentUploadInput
    ) {
        return this.messageService.generateAttachmentUploadUrl(input.filename, input.contentType, input.fileSize);
    }
}

@Resolver(() => MessageAttachment)
export class MessageAttachmentResolver {
    constructor(private messageService: MessagesService) { }

    @ResolveField(() => String)
    imageKey(@Parent() attachment: any) {
        return attachment.image_key || attachment.imageKey;
    }

    @ResolveField(() => String)
    thumbnailKey(@Parent() attachment: any) {
        return attachment.thumbnail_key || attachment.thumbnailKey;
    }

    @ResolveField(() => String)
    async imageUrl(@Parent() attachment: any) {
        if (attachment.imageUrl) return attachment.imageUrl;
        const urls = await this.messageService.getAttachmentUrls(attachment);
        return urls.imageUrl;
    }

    @ResolveField(() => String)
    async thumbnailUrl(@Parent() attachment: any) {
        if (attachment.thumbnailUrl) return attachment.thumbnailUrl;
        const urls = await this.messageService.getAttachmentUrls(attachment);
        return urls.thumbnailUrl;
    }

    @ResolveField(() => ID, { nullable: true })
    authorId(@Parent() attachment: any) {
        return attachment.author_id || attachment.authorId;
    }

    @ResolveField(() => String)
    mimeType(@Parent() attachment: any) {
        return attachment.mime_type || attachment.mimeType;
    }

    @ResolveField(() => Int)
    fileSize(@Parent() attachment: any) {
        return attachment.file_size || attachment.fileSize;
    }

    @ResolveField(() => Date)
    uploadedAt(@Parent() attachment: any) {
        const val = attachment.uploaded_at || attachment.uploadedAt;
        return val ? new Date(val) : new Date();
    }
}

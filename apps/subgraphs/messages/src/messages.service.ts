import { Inject, Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { Kysely, Transaction } from 'kysely';
import { MessagesDatabase } from './db/types';
import { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { generateUploadUrl, generateDownloadUrl } from '@federation/s3';
import { v4 as uuidv4 } from 'uuid';
import { ChannelsService } from './channels.service';
import { processImage, extractAndHashLocation } from '@federation/image-processing';
import { Readable } from 'stream';
import { pubsub, MESSAGE_EVENTS } from './pubsub';

const BUCKET = process.env['S3_BUCKET'] || 'federation-bucket';

@Injectable()
export class MessagesService {
  constructor(
    @Inject('DB') private db: Kysely<MessagesDatabase>,
    @Inject('S3') private s3Client: S3Client,
    private channelsService: ChannelsService
  ) { }

  async generateAttachmentUploadUrl(filename: string, contentType: string, fileSize: number) {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(contentType)) {
      throw new BadRequestException('Invalid content type');
    }
    if (fileSize > 20 * 1024 * 1024) {
      throw new BadRequestException('File size exceeds 20MB limit');
    }
    const objectKey = `temp/${uuidv4()}-${filename}`;
    const uploadUrl = await generateUploadUrl({ key: objectKey, contentType });
    return { uploadUrl, objectKey };
  }

  private validateContent(content: string) {
    if (!content || content.length < 1 || content.length > 10000) {
      throw new BadRequestException('Content must be between 1 and 10000 characters');
    }
  }

  private validateAttachments(attachmentKeys?: string[]) {
    if (attachmentKeys && attachmentKeys.length > 10) {
      throw new BadRequestException('Maximum 10 attachments allowed');
    }
  }

  async postMessage(input: { channelId: string; content: string; attachmentKeys?: string[] }, authorId: string) {
    const { channelId, content, attachmentKeys } = input;
    this.validateContent(content);
    this.validateAttachments(attachmentKeys);

    const channel = await this.channelsService.findById(channelId);
    if (!channel) throw new NotFoundException('Channel not found');
    if (channel.is_archived) throw new BadRequestException('Channel is archived');

    // 8. 全部処理できてからインサート
    const processedAttachments = attachmentKeys?.length
      ? await Promise.all(attachmentKeys.map(key => this.processImageAttachment(key)))
      : [];

    const messageId = uuidv4();
    const result = await this.db.transaction().execute(async trx => {
      await trx.insertInto('messages').values({
        id: messageId,
        channel_id: channelId,
        author_id: authorId,
        content,
        parent_message_id: null
      }).execute();

      if (processedAttachments.length > 0) {
        await trx.insertInto('message_attachments').values(
          processedAttachments.map(pa => ({
            id: uuidv4(),
            message_id: messageId,
            image_key: pa.finalKey,
            thumbnail_key: pa.thumbKey,
            mime_type: pa.mimeType,
            file_size: pa.fileSize,
            geohash: pa.geohash,
            width: pa.width,
            height: pa.height
          }))
        ).execute();
      }
      return this.findById(messageId, trx);
    });

    if (result) {
      pubsub.publish(MESSAGE_EVENTS.MESSAGE_POSTED, { channelId, message: result });
    }
    return result;
  }

  async replyToThread(input: { parentMessageId: string; content: string; attachmentKeys?: string[] }, authorId: string) {
    const { parentMessageId, content, attachmentKeys } = input;
    this.validateContent(content);
    this.validateAttachments(attachmentKeys);

    const parent = await this.findById(parentMessageId);
    if (!parent) throw new NotFoundException('Parent message not found');
    if (parent.parent_message_id) throw new BadRequestException('Nested threads not allowed');

    const channel = await this.channelsService.findById(parent.channel_id);
    if (channel?.is_archived) throw new BadRequestException('Channel is archived');

    // 8. 全部処理できてからインサート
    const processedAttachments = attachmentKeys?.length
      ? await Promise.all(attachmentKeys.map(key => this.processImageAttachment(key)))
      : [];

    const messageId = uuidv4();
    const result = await this.db.transaction().execute(async trx => {
      await trx.insertInto('messages').values({
        id: messageId,
        channel_id: parent.channel_id,
        author_id: authorId,
        content,
        parent_message_id: parentMessageId
      }).execute();

      if (processedAttachments.length > 0) {
        await trx.insertInto('message_attachments').values(
          processedAttachments.map(pa => ({
            id: uuidv4(),
            message_id: messageId,
            image_key: pa.finalKey,
            thumbnail_key: pa.thumbKey,
            mime_type: pa.mimeType,
            file_size: pa.fileSize,
            geohash: pa.geohash,
            width: pa.width,
            height: pa.height
          }))
        ).execute();
      }
      return this.findById(messageId, trx);
    });

    if (result) {
      pubsub.publish(MESSAGE_EVENTS.THREAD_REPLY_POSTED, { channelId: parent.channel_id, parentMessageId, message: result });
    }
    return result;
  }

  async updateMessage(id: string, content: string, userId: string) {
    this.validateContent(content);

    const message = await this.findById(id);
    if (!message) throw new NotFoundException('Message not found');
    if (message.author_id !== userId) throw new ForbiddenException('Only author can edit');
    if (message.is_tombstone) throw new BadRequestException('Cannot edit deleted message');

    const result = await this.db.transaction().execute(async trx => {
      const now = new Date();
      await trx.insertInto('message_edits').values({
        id: uuidv4(),
        message_id: id,
        previous_content: message.content,
        edited_at: now
      }).execute();

      await trx.updateTable('messages').set({
        content,
        is_edited: 1,
        edited_at: now
      }).where('id', '=', id).execute();

      return this.findById(id, trx);
    });

    if (result) {
      pubsub.publish(MESSAGE_EVENTS.MESSAGE_UPDATED, { channelId: result.channel_id, message: result });
    }
    return result;
  }

  async deleteMessage(id: string, deletedById: string) {
    const message = await this.findById(id);
    if (!message) return false;

    const result = await this.db.transaction().execute(async (trx) => {
      const replyCount = await trx.selectFrom('messages')
        .select(trx.fn.count('id').as('count'))
        .where('parent_message_id', '=', id)
        .executeTakeFirst();

      const hasChildren = Number(replyCount?.count ?? 0) > 0;
      const now = new Date();

      if (hasChildren) {
        // 6. Tombstoneコンテンツのベストプラクティス (content空、is_tombstone=1)
        await trx.updateTable('messages').set({
          content: '',
          is_tombstone: 1,
          updated_at: now
        }).where('id', '=', id).execute();

        await this.archiveAttachments(trx, id, now);
        return true;
      }

      // 4. ちゃんとアーカイブに移動させてほしい
      await trx.insertInto('deleted_messages').values({
        id: message.id,
        channel_id: message.channel_id,
        parent_message_id: message.parent_message_id,
        author_id: message.author_id,
        content: message.content,
        was_edited: message.is_edited,
        created_at: message.created_at as Date,
        deleted_at: now,
        deleted_by_id: deletedById
      }).execute();

      await this.archiveAttachments(trx, id, now);
      await trx.deleteFrom('messages').where('id', '=', id).execute();
      return true;
    });

    if (result) {
      pubsub.publish(MESSAGE_EVENTS.MESSAGE_DELETED, { channelId: message.channel_id, messageId: id, parentMessageId: message.parent_message_id || undefined });
    }
    return result;
  }

  private async archiveAttachments(trx: Transaction<MessagesDatabase>, messageId: string, deletedAt: Date) {
    const attachments = await trx.selectFrom('message_attachments').selectAll().where('message_id', '=', messageId).execute();
    if (attachments.length > 0) {
      await trx.insertInto('deleted_message_attachments').values(attachments.map(a => ({
        id: a.id,
        message_id: a.message_id,
        image_key: a.image_key,
        thumbnail_key: a.thumbnail_key,
        geohash: a.geohash,
        deleted_at: deletedAt
      }))).execute();

      await trx.deleteFrom('message_attachments').where('message_id', '=', messageId).execute();
    }
  }

  private async processImageAttachment(tempKey: string) {
    const getObj = await this.s3Client.send(new GetObjectCommand({ Bucket: BUCKET, Key: tempKey }));
    if (!getObj.Body) throw new Error('Failed to get object from S3');
    const body = await this.streamToBuffer(getObj.Body as Readable);

    const geohash = extractAndHashLocation(body);
    const { cleanImage, thumbnail, mimeType, width, height } = await processImage(body);

    const attachmentId = uuidv4();
    const finalKey = `messages/attachments/${attachmentId}.orig`;
    const thumbKey = `messages/attachments/${attachmentId}.thumb`;

    await this.s3Client.send(new PutObjectCommand({
      Bucket: BUCKET, Key: finalKey, Body: cleanImage, ContentType: mimeType
    }));
    await this.s3Client.send(new PutObjectCommand({
      Bucket: BUCKET, Key: thumbKey, Body: thumbnail, ContentType: 'image/webp'
    }));

    // 5. 終わったら削除してほしい (一時ファイルの削除)
    await this.s3Client.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: tempKey }));

    return {
      finalKey,
      thumbKey,
      mimeType,
      fileSize: cleanImage.length,
      geohash: geohash || null,
      width,
      height
    };
  }

  async getAttachmentUrls(attachment: any) {
    const [imageUrl, thumbnailUrl] = await Promise.all([
      generateDownloadUrl({ key: attachment.image_key }),
      generateDownloadUrl({ key: attachment.thumbnail_key })
    ]);
    return { imageUrl, thumbnailUrl };
  }

  async findById(id: string, trx?: Transaction<MessagesDatabase>) {
    return (trx || this.db).selectFrom('messages').selectAll().where('id', '=', id).executeTakeFirst();
  }

  async getAttachments(messageId: string) {
    const attachments = await this.db.selectFrom('message_attachments').selectAll().where('message_id', '=', messageId).execute();
    return attachments;
  }

  async getMessages(channelId: string, first: number = 20, after?: string, orderBy: 'CREATED_AT_ASC' | 'CREATED_AT_DESC' = 'CREATED_AT_DESC', includeDeleted: boolean = false) {
    let query = this.db.selectFrom('messages')
      .selectAll()
      .where('channel_id', '=', channelId)
      .where('parent_message_id', 'is', null); // Only root messages

    // Exclude tombstones by default
    if (!includeDeleted) {
      query = query.where('is_tombstone', '=', 0);
    }

    if (after) {
      const decoded = Buffer.from(after, 'base64').toString('ascii');
      const [dateStr, id] = decoded.split('_');
      const date = new Date(dateStr);

      if (orderBy === 'CREATED_AT_DESC') {
        query = query.where((eb) => eb.or([
          eb('created_at', '<', date),
          eb.and([
            eb('created_at', '=', date),
            eb('id', '<', id)
          ])
        ]));
      } else {
        query = query.where((eb) => eb.or([
          eb('created_at', '>', date),
          eb.and([
            eb('created_at', '=', date),
            eb('id', '>', id)
          ])
        ]));
      }
    }

    query = query.orderBy('created_at', orderBy === 'CREATED_AT_DESC' ? 'desc' : 'asc')
      .orderBy('id', orderBy === 'CREATED_AT_DESC' ? 'desc' : 'asc')
      .limit(first + 1);

    const messages = await query.execute();
    const hasNextPage = messages.length > first;
    const edges = hasNextPage ? messages.slice(0, first) : messages;

    return {
      edges: edges.map(msg => ({
        node: msg,
        cursor: Buffer.from(`${msg.created_at.toISOString()}_${msg.id}`).toString('base64')
      })),
      pageInfo: {
        hasNextPage,
        endCursor: edges.length > 0 ? Buffer.from(`${edges[edges.length - 1].created_at.toISOString()}_${edges[edges.length - 1].id}`).toString('base64') : null
      }
    };
  }

  async getReplies(parentId: string) {
    return this.db.selectFrom('messages').selectAll().where('parent_message_id', '=', parentId).execute();
  }

  async getEdits(messageId: string) {
    return this.db.selectFrom('message_edits').selectAll().where('message_id', '=', messageId).execute();
  }

  private async streamToBuffer(stream: Readable): Promise<Buffer> {
    const chunks: Uint8Array[] = [];
    return new Promise((resolve, reject) => {
      stream.on('data', (chunk) => chunks.push(chunk));
      stream.on('error', reject);
      stream.on('end', () => resolve(Buffer.concat(chunks)));
    });
  }

  async getMessageCount(channelId: string): Promise<number> {
    const result = await this.db
      .selectFrom('messages')
      .select(this.db.fn.count('id').as('count'))
      .where('channel_id', '=', channelId)
      .where('is_tombstone', '=', 0)
      .executeTakeFirst();
    return Number(result?.count ?? 0);
  }

  async getLastActivity(channelId: string): Promise<Date | null> {
    const result = await this.db
      .selectFrom('messages')
      .select('created_at')
      .where('channel_id', '=', channelId)
      .where('is_tombstone', '=', 0)
      .orderBy('created_at', 'desc')
      .limit(1)
      .executeTakeFirst();
    return result?.created_at || null;
  }

  async searchMessages(
    query: string,
    channelId: string | null,
    first: number = 20,
    after?: string
  ) {
    let dbQuery = this.db.selectFrom('messages')
      .selectAll()
      .where('is_tombstone', '=', 0)
      .where('content', 'like', `%${query}%`);

    if (channelId) {
      dbQuery = dbQuery.where('channel_id', '=', channelId);
    }

    if (after) {
      const decoded = Buffer.from(after, 'base64').toString('ascii');
      const [dateStr, id] = decoded.split('_');
      const date = new Date(dateStr);
      dbQuery = dbQuery.where((eb) => eb.or([
        eb('created_at', '<', date),
        eb.and([
          eb('created_at', '=', date),
          eb('id', '<', id)
        ])
      ]));
    }

    dbQuery = dbQuery.orderBy('created_at', 'desc')
      .orderBy('id', 'desc')
      .limit(first + 1);

    const messages = await dbQuery.execute();
    const hasNextPage = messages.length > first;
    const edges = hasNextPage ? messages.slice(0, first) : messages;

    return {
      edges: edges.map(msg => ({
        node: msg,
        cursor: Buffer.from(`${(msg.created_at as Date).toISOString()}_${msg.id}`).toString('base64')
      })),
      pageInfo: {
        hasNextPage,
        endCursor: edges.length > 0
          ? Buffer.from(`${(edges[edges.length - 1].created_at as Date).toISOString()}_${edges[edges.length - 1].id}`).toString('base64')
          : null
      }
    };
  }

  async getAttachmentsByChannel(channelId: string, first: number = 200): Promise<any[]> {
    const records = await this.db
      .selectFrom('message_attachments as ma')
      .innerJoin('messages as m', 'm.id', 'ma.message_id')
      .where('m.channel_id', '=', channelId)
      .where('m.is_tombstone', '=', 0)
      .select([
        'ma.id',
        'ma.message_id',
        'm.author_id',
        'ma.image_key',
        'ma.thumbnail_key',
        'ma.width',
        'ma.height',
        'ma.mime_type',
        'ma.file_size',
        'ma.geohash',
        'ma.uploaded_at',
      ])
      .orderBy('ma.uploaded_at', 'desc')
      .limit(first)
      .execute();

    return Promise.all(
      records.map(async (record) => {
        const { imageUrl, thumbnailUrl } = await this.getAttachmentUrls({
          image_key: record.image_key,
          thumbnail_key: record.thumbnail_key,
        });

        return {
          id: record.id,
          messageId: record.message_id,
          authorId: record.author_id,
          imageKey: record.image_key,
          imageUrl,
          thumbnailKey: record.thumbnail_key,
          thumbnailUrl,
          width: record.width,
          height: record.height,
          mimeType: record.mime_type,
          fileSize: record.file_size,
          geohash: record.geohash,
          uploadedAt: record.uploaded_at,
        };
      })
    );
  }

  async getThreadReplies(parentMessageId: string, first: number = 20, after?: string) {
    let query = this.db.selectFrom('messages')
      .selectAll()
      .where('parent_message_id', '=', parentMessageId)
      .where('is_tombstone', '=', 0);

    if (after) {
      const decoded = Buffer.from(after, 'base64').toString('ascii');
      const [dateStr, id] = decoded.split('_');
      const date = new Date(dateStr);
      query = query.where((eb) => eb.or([
        eb('created_at', '>', date),
        eb.and([
          eb('created_at', '=', date),
          eb('id', '>', id)
        ])
      ]));
    }

    query = query.orderBy('created_at', 'asc')
      .orderBy('id', 'asc')
      .limit(first + 1);

    const messages = await query.execute();
    const hasNextPage = messages.length > first;
    const edges = hasNextPage ? messages.slice(0, first) : messages;

    return {
      edges: edges.map(msg => ({
        node: msg,
        cursor: Buffer.from(`${(msg.created_at as Date).toISOString()}_${msg.id}`).toString('base64')
      })),
      pageInfo: {
        hasNextPage,
        endCursor: edges.length > 0
          ? Buffer.from(`${(edges[edges.length - 1].created_at as Date).toISOString()}_${edges[edges.length - 1].id}`).toString('base64')
          : null
      }
    };
  }
}

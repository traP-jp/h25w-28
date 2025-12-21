import {
  Inject,
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { MessagesDatabase } from './db/types';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class ChannelsService {
  constructor(@Inject('DB') private db: Kysely<MessagesDatabase>) {}

  async createChannel(input: {
    name: string;
    description?: string;
    parentId?: string;
    createdById: string;
  }) {
    const { name, description, parentId, createdById } = input;

    if (name.includes('/') || name.length > 100) {
      throw new BadRequestException('Invalid channel name');
    }

    let depth = 0;
    let path = `/${name}`;

    if (parentId) {
      const parent = await this.db
        .selectFrom('channels')
        .selectAll()
        .where('id', '=', parentId)
        .executeTakeFirst();
      if (!parent) throw new BadRequestException('Parent channel not found');
      if (parent.depth >= 4)
        throw new BadRequestException('Max channel depth exceeded');

      depth = parent.depth + 1;
      path = `${parent.path}/${name}`;
    }

    // Check duplicate
    let uniqueCheck = this.db
      .selectFrom('channels')
      .selectAll()
      .where('name', '=', name);
    if (parentId) {
      uniqueCheck = uniqueCheck.where('parent_id', '=', parentId);
    } else {
      uniqueCheck = uniqueCheck.where('parent_id', 'is', null);
    }
    const existing = await uniqueCheck.executeTakeFirst();
    if (existing)
      throw new BadRequestException(
        'Channel name already exists in this level'
      );

    const id = uuidv4();
    await this.db
      .insertInto('channels')
      .values({
        id,
        name,
        description: description || null,
        parent_id: parentId || null,
        depth,
        path,
        created_by_id: createdById,
      })
      .execute();

    return this.findById(id);
  }

  async updateChannel(
    id: string,
    input: { name?: string; description?: string }
  ) {
    const { name, description } = input;
    if (!name && description === undefined) return this.findById(id);

    await this.db.transaction().execute(async (trx) => {
      const channel = await trx
        .selectFrom('channels')
        .selectAll()
        .where('id', '=', id)
        .executeTakeFirst();
      if (!channel) throw new NotFoundException('Channel not found');

      const updateData: any = {};
      if (description !== undefined) updateData.description = description;

      if (name && name !== channel.name) {
        if (name.includes('/') || name.length > 100) {
          throw new BadRequestException('Invalid channel name');
        }

        // Check duplicate
        let uniqueCheck = trx
          .selectFrom('channels')
          .selectAll()
          .where('name', '=', name);
        if (channel.parent_id) {
          uniqueCheck = uniqueCheck.where('parent_id', '=', channel.parent_id);
        } else {
          uniqueCheck = uniqueCheck.where('parent_id', 'is', null);
        }
        const existing = await uniqueCheck.executeTakeFirst();
        if (existing)
          throw new BadRequestException(
            'Channel name already exists in this level'
          );

        updateData.name = name;

        // Calculate new path
        const oldPath = channel.path;
        const parentPath = channel.parent_id
          ? oldPath.substring(0, oldPath.lastIndexOf('/'))
          : '';
        const newPath = `${parentPath}/${name}`;

        updateData.path = newPath;

        // Recursive path update for descendants
        // Usage of raw SQL for string manipulation in Kysely
        // MySQL SUBSTRING is 1-based. We want to skip oldPath part.
        // path: 'old/child' -> 'new/child'
        // SUBSTRING(path, length('old') + 1 + 1) -> SUBSTRING includes delimiter if we just strip.
        // Actually, logic: CONCAT(newPath, SUBSTRING(path, LENGTH(oldPath) + 1))
        // path: 'A/B' (len 3). oldPath: 'A'. newPath: 'C'.
        // SUBSTRING('A/B', 2) -> '/B'. CONCAT('C', '/B') -> 'C/B'. Correct.
        // oldPath: 'A/old'. newPath: 'A/new'.
        // descendant: 'A/old/child'.
        // SUBSTRING('A/old/child', length('A/old') + 1) -> '/child'.
        // CONCAT('A/new', '/child'). Correct.

        const len = oldPath.length + 1;
        await sql`
          UPDATE channels 
          SET path = CONCAT(${newPath}, SUBSTRING(path, ${len})) 
          WHERE path LIKE ${oldPath + '/%'}
        `.execute(trx);
      }

      if (Object.keys(updateData).length > 0) {
        await trx
          .updateTable('channels')
          .set(updateData)
          .where('id', '=', id)
          .execute();
      }
    });

    return this.findById(id);
  }

  async archiveChannel(id: string, archivedById: string) {
    const channel = await this.findById(id);
    if (!channel) throw new NotFoundException('Channel not found');

    await this.db.transaction().execute(async (trx) => {
      const now = new Date();

      // 7. 親をアーカイブしたら子供もアーカイブします
      // path LIKE 'parent/path/%' で子孫を特定
      const descendants = await trx
        .selectFrom('channels')
        .selectAll()
        .where('path', 'like', `${channel.path}/%`)
        .where('is_archived', '=', 0)
        .execute();

      const channelsToArchive = [channel, ...descendants];

      // 4. ちゃんとアーカイブに移動させてほしい (archived_channelsテーブルへ)
      await trx
        .insertInto('archived_channels')
        .values(
          channelsToArchive.map((c) => ({
            id: c.id,
            name: c.name,
            description: c.description,
            parent_id: c.parent_id,
            depth: c.depth,
            path: c.path,
            created_by_id: c.created_by_id,
            created_at: c.created_at as Date,
            archived_at: now,
            archived_by_id: archivedById,
          }))
        )
        .execute();

      // 元テーブルのフラグ更新
      await trx
        .updateTable('channels')
        .set({
          is_archived: 1,
          archived_at: now,
        })
        .where(
          'id',
          'in',
          channelsToArchive.map((c) => c.id)
        )
        .execute();
    });

    return this.findById(id);
  }

  async unarchiveChannel(id: string) {
    await this.db
      .updateTable('channels')
      .set({
        is_archived: 0,
        archived_at: null,
      })
      .where('id', '=', id)
      .execute();
    return this.findById(id);
  }

  async findById(id: string) {
    return this.db
      .selectFrom('channels')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
  }

  async findByPath(path: string) {
    return this.db
      .selectFrom('channels')
      .selectAll()
      .where('path', '=', path)
      .executeTakeFirst();
  }

  async findByParent(
    parentId: string | null,
    includeArchived: boolean = false
  ) {
    let query = this.db.selectFrom('channels').selectAll();

    if (parentId) {
      query = query.where('parent_id', '=', parentId);
    } else {
      query = query.where('parent_id', 'is', null);
    }

    if (!includeArchived) {
      query = query.where('is_archived', '=', 0);
    }

    return query.execute();
  }

  async findAll() {
    return this.db
      .selectFrom('channels')
      .selectAll()
      .where('is_archived', '=', 0)
      .orderBy('path')
      .execute();
  }
}

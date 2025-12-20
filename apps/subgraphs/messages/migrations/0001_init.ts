import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
    // 1. channels
    await db.schema.createTable('channels')
        .addColumn('id', 'varchar(36)', col => col.primaryKey())
        .addColumn('name', 'varchar(100)', col => col.notNull())
        .addColumn('description', 'text')
        .addColumn('parent_id', 'varchar(36)')
        .addColumn('depth', 'integer', col => col.notNull())
        .addColumn('path', 'varchar(500)', col => col.notNull())
        .addColumn('created_by_id', 'varchar(255)', col => col.notNull())
        .addColumn('created_at', 'timestamp', col => col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull())
        .addColumn('updated_at', 'timestamp', col => col.defaultTo(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`).notNull())
        .addColumn('is_archived', 'boolean', col => col.defaultTo(false).notNull())
        .addColumn('archived_at', 'timestamp')
        .execute();

    // Unique index for name + parent_id (handling null root parent as distinct if needed, but here using empty string logic check in app or standard UNIQUE)
    // Standard UNIQUE on (name, parent_id) allows multiple (name, NULL) rows in MySQL. 
    // We want to restrict root channel names to be unique too.
    // We can use a generated column or just rely on app logic.
    // For simplicity and standard behavior, we'll just add the index on (name, parent_id) 
    // and accept that at DB level multiple roots with same name might be possible if parent_id is NULL.
    // App should enforce uniqueness.
    // Or we use a virtual column `parent_id_coalesced` as `COALESCE(parent_id, 'ROOT')` and index that.
    // But let's stick to simple index or manual raw SQL if needed.
    // The implementation plan had: `CREATE UNIQUE INDEX uk_channels_name_parent ON channels(name, COALESCE(parent_id, ''))`.
    // I will execute that as raw SQL.
    await sql`CREATE UNIQUE INDEX uk_channels_name_parent ON channels(name, (COALESCE(parent_id, '')))`.execute(db);

    // 2. messages
    await db.schema.createTable('messages')
        .addColumn('id', 'varchar(36)', col => col.primaryKey())
        .addColumn('channel_id', 'varchar(36)', col => col.notNull())
        .addColumn('parent_message_id', 'varchar(36)')
        .addColumn('author_id', 'varchar(255)', col => col.notNull())
        .addColumn('content', 'text', col => col.notNull())
        .addColumn('is_edited', 'boolean', col => col.defaultTo(false).notNull())
        .addColumn('is_tombstone', 'boolean', col => col.defaultTo(false).notNull())
        .addColumn('edited_at', 'timestamp')
        .addColumn('created_at', 'timestamp', col => col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull())
        .addColumn('updated_at', 'timestamp', col => col.defaultTo(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`).notNull())
        .addForeignKeyConstraint('fk_messages_channel', ['channel_id'], 'channels', ['id'])
        .addForeignKeyConstraint('fk_messages_parent', ['parent_message_id'], 'messages', ['id'])
        .execute();

    // 3. message_attachments
    await db.schema.createTable('message_attachments')
        .addColumn('id', 'varchar(36)', col => col.primaryKey())
        .addColumn('message_id', 'varchar(36)', col => col.notNull())
        .addColumn('image_key', 'varchar(255)', col => col.notNull())
        .addColumn('thumbnail_key', 'varchar(255)', col => col.notNull())
        .addColumn('width', 'integer')
        .addColumn('height', 'integer')
        .addColumn('mime_type', 'varchar(50)', col => col.notNull())
        .addColumn('file_size', 'integer', col => col.notNull())
        .addColumn('geohash', 'varchar(7)')
        .addColumn('uploaded_at', 'timestamp', col => col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull())
        .addForeignKeyConstraint('fk_attachments_message', ['message_id'], 'messages', ['id'])
        .execute();

    // 4. deleted_messages
    await db.schema.createTable('deleted_messages')
        .addColumn('id', 'varchar(36)', col => col.primaryKey())
        .addColumn('channel_id', 'varchar(36)', col => col.notNull())
        .addColumn('parent_message_id', 'varchar(36)')
        .addColumn('author_id', 'varchar(255)', col => col.notNull())
        .addColumn('content', 'text', col => col.notNull())
        .addColumn('was_edited', 'boolean', col => col.notNull())
        .addColumn('created_at', 'timestamp', col => col.notNull())
        .addColumn('deleted_at', 'timestamp', col => col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull())
        .addColumn('deleted_by_id', 'varchar(255)', col => col.notNull())
        .execute();

    // 5. deleted_message_attachments
    await db.schema.createTable('deleted_message_attachments')
        .addColumn('id', 'varchar(36)', col => col.primaryKey())
        .addColumn('message_id', 'varchar(36)', col => col.notNull())
        .addColumn('image_key', 'varchar(255)', col => col.notNull())
        .addColumn('thumbnail_key', 'varchar(255)', col => col.notNull())
        .addColumn('geohash', 'varchar(7)')
        .addColumn('deleted_at', 'timestamp', col => col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull())
        .execute();

    // 6. archived_channels
    await db.schema.createTable('archived_channels')
        .addColumn('id', 'varchar(36)', col => col.primaryKey())
        .addColumn('name', 'varchar(100)', col => col.notNull())
        .addColumn('description', 'text')
        .addColumn('parent_id', 'varchar(36)')
        .addColumn('depth', 'integer', col => col.notNull())
        .addColumn('path', 'varchar(500)', col => col.notNull())
        .addColumn('created_by_id', 'varchar(255)', col => col.notNull())
        .addColumn('created_at', 'timestamp', col => col.notNull())
        .addColumn('archived_at', 'timestamp', col => col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull())
        .addColumn('archived_by_id', 'varchar(255)', col => col.notNull())
        .execute();

    // 7. message_edits
    await db.schema.createTable('message_edits')
        .addColumn('id', 'varchar(36)', col => col.primaryKey())
        .addColumn('message_id', 'varchar(36)', col => col.notNull())
        .addColumn('previous_content', 'text', col => col.notNull())
        .addColumn('edited_at', 'timestamp', col => col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull())
        .addForeignKeyConstraint('fk_edits_message', ['message_id'], 'messages', ['id'])
        .execute();
        
    // Indexes
    await db.schema.createIndex('idx_channels_parent').on('channels').column('parent_id').execute();
    await db.schema.createIndex('idx_channels_path').on('channels').column('path').execute();
    await db.schema.createIndex('idx_channels_depth').on('channels').column('depth').execute();
    
    await db.schema.createIndex('idx_messages_channel').on('messages').columns(['channel_id', 'created_at']).execute();
    await db.schema.createIndex('idx_messages_author').on('messages').columns(['author_id', 'created_at']).execute();
    await db.schema.createIndex('idx_messages_parent').on('messages').column('parent_message_id').execute();
    
    // Partial index emulation requires strict syntax check.
    // 'WHERE' clause in CREATE INDEX is for Postgres. MySQL 8.0 support func index but syntax is different.
    // We will just create a composite index.
    await db.schema.createIndex('idx_messages_channel_root')
        .on('messages').columns(['channel_id', 'parent_message_id']).execute();

    await db.schema.createIndex('idx_attachments_message').on('message_attachments').column('message_id').execute();
    await db.schema.createIndex('idx_attachments_geohash').on('message_attachments').column('geohash').execute();
    
    // Archive indexes
    await db.schema.createIndex('idx_deleted_messages_channel').on('deleted_messages').column('channel_id').execute();
    await db.schema.createIndex('idx_deleted_messages_date').on('deleted_messages').column('deleted_at').execute();
    await db.schema.createIndex('idx_archived_channels_date').on('archived_channels').column('archived_at').execute();
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.schema.dropTable('message_edits').execute();
    await db.schema.dropTable('archived_channels').execute();
    await db.schema.dropTable('deleted_message_attachments').execute();
    await db.schema.dropTable('deleted_messages').execute();
    await db.schema.dropTable('message_attachments').execute();
    await db.schema.dropTable('messages').execute();
    await db.schema.dropTable('channels').execute();
}

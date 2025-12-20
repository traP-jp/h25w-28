/**
 * Migration: Create albums tables
 */
import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  // Create albums table
  await db.schema
    .createTable('albums')
    .addColumn('id', 'varchar(36)', (col) => col.primaryKey())
    .addColumn('event_id', 'varchar(36)', (col) => col.notNull())
    .addColumn('title', 'varchar(255)')
    .addColumn('description', 'text')
    .addColumn('created_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .addColumn('updated_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`).notNull()
    )
    .execute();

  // Create photos table
  await db.schema
    .createTable('photos')
    .addColumn('id', 'varchar(36)', (col) => col.primaryKey())
    .addColumn('album_id', 'varchar(36)', (col) => col.notNull())
    .addColumn('uploaded_by_id', 'varchar(255)', (col) => col.notNull())
    .addColumn('image_key', 'varchar(500)', (col) => col.notNull())
    .addColumn('thumbnail_key', 'varchar(500)', (col) => col.notNull())
    .addColumn('caption', 'text')
    .addColumn('taken_at', 'timestamp')
    .addColumn('uploaded_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute();

  // Add foreign key
  await db.schema
    .alterTable('photos')
    .addForeignKeyConstraint('fk_photo_album', ['album_id'], 'albums', ['id'])
    .execute();

  // Add unique constraint for event_id (1 album per event)
  await db.schema
    .alterTable('albums')
    .addUniqueConstraint('uk_album_event', ['event_id'])
    .execute();

  // Add indexes
  await db.schema.createIndex('idx_albums_event').on('albums').column('event_id').execute();
  await db.schema.createIndex('idx_photos_album').on('photos').column('album_id').execute();
  await db.schema.createIndex('idx_photos_uploader').on('photos').column('uploaded_by_id').execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable('photos').execute();
  await db.schema.dropTable('albums').execute();
}

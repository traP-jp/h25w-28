/**
 * Migration: Create events tables
 */
import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  // Create events table
  await db.schema
    .createTable('events')
    .addColumn('id', 'varchar(36)', (col) => col.primaryKey())
    .addColumn('title', 'varchar(255)', (col) => col.notNull())
    .addColumn('description', 'text')
    .addColumn('start_date', 'timestamp', (col) => col.notNull())
    .addColumn('end_date', 'timestamp', (col) => col.notNull())
    .addColumn('location', 'varchar(500)')
    .addColumn('is_open_participation', 'boolean', (col) => col.notNull().defaultTo(false))
    .addColumn('organizer_id', 'varchar(255)', (col) => col.notNull())
    .addColumn('organizer_group_id', 'varchar(36)')
    .addColumn('created_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .addColumn('updated_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`).notNull()
    )
    .execute();

  // Create event_invitations table
  await db.schema
    .createTable('event_invitations')
    .addColumn('id', 'varchar(36)', (col) => col.primaryKey())
    .addColumn('event_id', 'varchar(36)', (col) => col.notNull())
    .addColumn('invitee_id', 'varchar(255)', (col) => col.notNull())
    .addColumn('invited_by_id', 'varchar(255)', (col) => col.notNull())
    .addColumn('status', 'varchar(20)', (col) => col.notNull().defaultTo('PENDING'))
    .addColumn('invited_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .addColumn('responded_at', 'timestamp')
    .execute();

  // Create event_participations table
  await db.schema
    .createTable('event_participations')
    .addColumn('id', 'varchar(36)', (col) => col.primaryKey())
    .addColumn('event_id', 'varchar(36)', (col) => col.notNull())
    .addColumn('user_id', 'varchar(255)', (col) => col.notNull())
    .addColumn('source', 'varchar(20)', (col) => col.notNull())
    .addColumn('joined_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute();

  // Create event_external_admins table
  await db.schema
    .createTable('event_external_admins')
    .addColumn('id', 'varchar(36)', (col) => col.primaryKey())
    .addColumn('event_id', 'varchar(36)', (col) => col.notNull())
    .addColumn('user_id', 'varchar(255)', (col) => col.notNull())
    .execute();

  // Create event_invited_groups table
  await db.schema
    .createTable('event_invited_groups')
    .addColumn('id', 'varchar(36)', (col) => col.primaryKey())
    .addColumn('event_id', 'varchar(36)', (col) => col.notNull())
    .addColumn('group_id', 'varchar(36)', (col) => col.notNull())
    .execute();

  // Add foreign keys
  await db.schema
    .alterTable('event_invitations')
    .addForeignKeyConstraint('fk_inv_event', ['event_id'], 'events', ['id'])
    .execute();

  await db.schema
    .alterTable('event_participations')
    .addForeignKeyConstraint('fk_part_event', ['event_id'], 'events', ['id'])
    .execute();

  await db.schema
    .alterTable('event_external_admins')
    .addForeignKeyConstraint('fk_admin_event', ['event_id'], 'events', ['id'])
    .execute();

  await db.schema
    .alterTable('event_invited_groups')
    .addForeignKeyConstraint('fk_invg_event', ['event_id'], 'events', ['id'])
    .execute();

  // Add unique constraints
  await db.schema
    .alterTable('event_invitations')
    .addUniqueConstraint('uk_inv_event_user', ['event_id', 'invitee_id'])
    .execute();

  await db.schema
    .alterTable('event_participations')
    .addUniqueConstraint('uk_part_event_user', ['event_id', 'user_id'])
    .execute();

  await db.schema
    .alterTable('event_external_admins')
    .addUniqueConstraint('uk_admin_event_user', ['event_id', 'user_id'])
    .execute();

  await db.schema
    .alterTable('event_invited_groups')
    .addUniqueConstraint('uk_invg_event_group', ['event_id', 'group_id'])
    .execute();

  // Add indexes
  await db.schema.createIndex('idx_events_organizer').on('events').column('organizer_id').execute();
  await db.schema.createIndex('idx_events_dates').on('events').columns(['start_date', 'end_date']).execute();
  await db.schema.createIndex('idx_inv_event').on('event_invitations').column('event_id').execute();
  await db.schema.createIndex('idx_inv_invitee').on('event_invitations').column('invitee_id').execute();
  await db.schema.createIndex('idx_part_event').on('event_participations').column('event_id').execute();
  await db.schema.createIndex('idx_part_user').on('event_participations').column('user_id').execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable('event_invited_groups').execute();
  await db.schema.dropTable('event_external_admins').execute();
  await db.schema.dropTable('event_participations').execute();
  await db.schema.dropTable('event_invitations').execute();
  await db.schema.dropTable('events').execute();
}

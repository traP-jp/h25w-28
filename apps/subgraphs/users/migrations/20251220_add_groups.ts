/**
 * Migration: Add groups and group_memberships tables
 */
import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {

  // Create groups table
  await db.schema
    .createTable('groups')
    .addColumn('id', 'varchar(36)', (col) => col.primaryKey())
    .addColumn('name', 'varchar(255)', (col) => col.notNull())
    .addColumn('description', 'text')
    .addColumn('created_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .addColumn('updated_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`).notNull()
    )
    .execute();

  // Create group_memberships table
  await db.schema
    .createTable('group_memberships')
    .addColumn('id', 'varchar(36)', (col) => col.primaryKey())
    .addColumn('user_id', 'varchar(255)', (col) => col.notNull())
    .addColumn('group_id', 'varchar(36)', (col) => col.notNull())
    .addColumn('role', 'varchar(20)', (col) => col.notNull().defaultTo('MEMBER'))
    .addColumn('joined_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute();

  // Add foreign keys
  await db.schema
    .alterTable('group_memberships')
    .addForeignKeyConstraint('fk_gm_user', ['user_id'], 'users', ['id'])
    .execute();

  await db.schema
    .alterTable('group_memberships')
    .addForeignKeyConstraint('fk_gm_group', ['group_id'], 'groups', ['id'])
    .execute();

  // Add unique constraint for user-group pair
  await db.schema
    .alterTable('group_memberships')
    .addUniqueConstraint('uk_user_group', ['user_id', 'group_id'])
    .execute();

  // Add indexes
  await db.schema
    .createIndex('idx_gm_user')
    .on('group_memberships')
    .column('user_id')
    .execute();

  await db.schema
    .createIndex('idx_gm_group')
    .on('group_memberships')
    .column('group_id')
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable('group_memberships').execute();
  await db.schema.dropTable('groups').execute();

}

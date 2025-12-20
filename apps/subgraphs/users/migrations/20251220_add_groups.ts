/**
 * Migration: Add groups and group_memberships tables
 */
import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  // Update users table - add new columns
  await db.schema
    .alterTable('users')
    .addColumn('username', 'varchar(255)')
    .execute();

  await db.schema
    .alterTable('users')
    .addColumn('display_name', 'varchar(255)')
    .execute();

  await db.schema
    .alterTable('users')
    .addColumn('avatar_url', 'text')
    .execute();

  await db.schema
    .alterTable('users')
    .addColumn('created_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute();

  await db.schema
    .alterTable('users')
    .addColumn('updated_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`).notNull()
    )
    .execute();

  // Set username from name for existing users
  await sql`UPDATE users SET username = name WHERE username IS NULL`.execute(db);

  // Make username not null and unique
  await db.schema
    .alterTable('users')
    .modifyColumn('username', 'varchar(255)', (col) => col.notNull())
    .execute();

  await db.schema
    .alterTable('users')
    .addUniqueConstraint('users_username_unique', ['username'])
    .execute();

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

  // Remove added columns from users
  await db.schema.alterTable('users').dropColumn('username').execute();
  await db.schema.alterTable('users').dropColumn('display_name').execute();
  await db.schema.alterTable('users').dropColumn('avatar_url').execute();
  await db.schema.alterTable('users').dropColumn('created_at').execute();
  await db.schema.alterTable('users').dropColumn('updated_at').execute();
}

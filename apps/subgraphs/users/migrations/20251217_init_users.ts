
import { Kysely } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable('users')
    .ifNotExists()
    .addColumn('id', 'varchar(255)', (col) => col.primaryKey())
    .addColumn('username', 'varchar(255)', (col) => col.notNull().unique())
    .addColumn('display_name', 'varchar(255)')
    .addColumn('avatar_url', 'text')
    .addColumn('created_at', 'datetime', (col) => col.notNull())
    .addColumn('updated_at', 'datetime', (col) => col.notNull())
    .execute();

  // Seed data
  const now = new Date();
  await db
    .insertInto('users')
    .ignore()
    .values([
      { id: '1', username: 'alice', display_name: 'Alice', avatar_url: null, created_at: now, updated_at: now },
      { id: '2', username: 'bob', display_name: 'Bob', avatar_url: null, created_at: now, updated_at: now },
    ])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable('users').execute();
}

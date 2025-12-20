import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { Kysely, Migrator, FileMigrationProvider } from 'kysely';

export interface MigrateOptions {
  /** Custom migration table name (default: 'kysely_migration') */
  migrationTableName?: string;
}

export async function migrateToLatest<DB>(
  db: Kysely<DB>,
  migrationsDir: string,
  options?: MigrateOptions
): Promise<void> {
  const migrator = new Migrator({
    db,
    provider: new FileMigrationProvider({
      fs,
      path,
      migrationFolder: migrationsDir,
    }),
    migrationTableName: options?.migrationTableName,
  });

  const { error, results } = await migrator.migrateToLatest();

  results?.forEach((it) => {
    if (it.status === 'Success') console.log(`✅ migrated: ${it.migrationName}`);
    if (it.status === 'Error') console.error(`❌ failed: ${it.migrationName}`);
  });

  if (error) throw error;
}

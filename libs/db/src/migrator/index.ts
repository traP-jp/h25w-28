import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { Kysely, Migrator, FileMigrationProvider } from 'kysely';

export async function migrateToLatest<DB>(
  db: Kysely<DB>,
  migrationsDir: string
): Promise<void> {
  const migrator = new Migrator({
    db,
    provider: new FileMigrationProvider({
      fs,
      path,
      migrationFolder: migrationsDir,
    }),
  });

  const { error, results } = await migrator.migrateToLatest();

  results?.forEach((it) => {
    if (it.status === 'Success') console.log(`✅ migrated: ${it.migrationName}`);
    if (it.status === 'Error') console.error(`❌ failed: ${it.migrationName}`);
  });

  if (error) throw error;
}

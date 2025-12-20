import { createDb, migrateToLatest } from '@federation/db';
import * as path from 'path';

async function main() {
  const db = createDb();
  const migrationsDir = path.join(__dirname, '../../migrations');
  
  console.log('Running migrations from:', migrationsDir);
  await migrateToLatest(db, migrationsDir, { migrationTableName: 'kysely_migration_users' });
  
  await db.destroy();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

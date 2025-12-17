import { Kysely, MysqlDialect, LogEvent } from 'kysely';
import { createPool } from 'mysql2';

// =============================================================================
// Database Type（スケルトン - サブグラフごとに拡張）
// =============================================================================
export interface Database {
  // 各サブグラフでこの型を拡張してテーブル定義を追加する
  // 例: users: UsersTable
}

// =============================================================================
// DB Config
// =============================================================================
export type DbConfig = {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  connectionLimit?: number;
};

/**
 * 環境変数からデフォルト設定を取得
 */
export function getDefaultDbConfig(): DbConfig {
  return {
    host: process.env['DB_HOST'] || 'localhost',
    port: Number(process.env['DB_PORT']) || 3306,
    user: process.env['DB_USER'] || 'root',
    password: process.env['DB_PASSWORD'] || 'password',
    database: process.env['DB_NAME'] || 'federation',
    connectionLimit: Number(process.env['DB_POOL_SIZE']) || 10,
  };
}

// =============================================================================
// DB Factory
// =============================================================================

/**
 * Kysely DBインスタンスを作成
 * @param config - DB設定（省略時は環境変数から取得）
 */
export function createDb<DB>(config?: Partial<DbConfig>): Kysely<DB> {
  const finalConfig = { ...getDefaultDbConfig(), ...config };

  const dialect = new MysqlDialect({
    pool: createPool({
      host: finalConfig.host,
      port: finalConfig.port,
      user: finalConfig.user,
      password: finalConfig.password,
      database: finalConfig.database,
      connectionLimit: finalConfig.connectionLimit,
    }),
  });

  return new Kysely<DB>({
    dialect,
    log: (event: LogEvent) => {
      // 本番は pino 等に差し替え
      if (event.level === 'error') console.error(event);
    },
  });
}

// =============================================================================
// Transaction Helper
// =============================================================================

export async function withTx<DB, T>(
  db: Kysely<DB>,
  fn: (trx: Kysely<DB>) => Promise<T>
): Promise<T> {
  return db.transaction().execute(async (trx) => fn(trx));
}

// =============================================================================
// Re-export migrator
// =============================================================================
export { migrateToLatest } from './migrator/index';

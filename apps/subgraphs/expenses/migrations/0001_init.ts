/**
 * Migration: Create expenses tables
 */
import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  // Create expenses table
  await db.schema
    .createTable('expenses')
    .addColumn('id', 'varchar(36)', (col) => col.primaryKey())
    .addColumn('event_id', 'varchar(36)')
    .addColumn('title', 'varchar(255)', (col) => col.notNull())
    .addColumn('description', 'text')
    .addColumn('amount', 'integer', (col) => col.notNull())
    .addColumn('receipt_image_key', 'varchar(500)')
    .addColumn('status', 'varchar(20)', (col) => col.notNull().defaultTo('DRAFT'))
    .addColumn('submitted_by_id', 'varchar(255)', (col) => col.notNull())
    .addColumn('submitted_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .addColumn('created_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .addColumn('updated_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`).notNull()
    )
    .execute();

  // Create expense_audit_logs table
  await db.schema
    .createTable('expense_audit_logs')
    .addColumn('id', 'varchar(36)', (col) => col.primaryKey())
    .addColumn('expense_id', 'varchar(36)', (col) => col.notNull())
    .addColumn('action', 'varchar(20)', (col) => col.notNull())
    .addColumn('performed_by_id', 'varchar(255)', (col) => col.notNull())
    .addColumn('previous_status', 'varchar(20)')
    .addColumn('new_status', 'varchar(20)', (col) => col.notNull())
    .addColumn('comment', 'text')
    .addColumn('performed_at', 'timestamp', (col) =>
      col.defaultTo(sql`CURRENT_TIMESTAMP`).notNull()
    )
    .execute();

  // Add foreign key for audit logs
  await db.schema
    .alterTable('expense_audit_logs')
    .addForeignKeyConstraint('fk_audit_expense', ['expense_id'], 'expenses', ['id'])
    .execute();

  // Add indexes
  await db.schema.createIndex('idx_expenses_status').on('expenses').column('status').execute();
  await db.schema.createIndex('idx_expenses_submitted_by').on('expenses').column('submitted_by_id').execute();
  await db.schema.createIndex('idx_expenses_event').on('expenses').column('event_id').execute();
  await db.schema.createIndex('idx_audit_expense').on('expense_audit_logs').column('expense_id').execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable('expense_audit_logs').execute();
  await db.schema.dropTable('expenses').execute();
}

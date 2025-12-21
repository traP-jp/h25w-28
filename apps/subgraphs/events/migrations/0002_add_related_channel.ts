/**
 * Migration: Add related_channel_id to events
 */
import { Kysely } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
    await db.schema
        .alterTable('events')
        .addColumn('related_channel_id', 'varchar(36)')
        .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.schema
        .alterTable('events')
        .dropColumn('related_channel_id')
        .execute();
}

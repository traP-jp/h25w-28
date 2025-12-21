import { Kysely } from 'kysely';
import { v4 as uuidv4 } from 'uuid';

export async function up(db: Kysely<any>): Promise<void> {
    const existing = await db
        .selectFrom('channels')
        .select('id')
        .where('path', '=', '/general')
        .executeTakeFirst();

    if (!existing) {
        await db.insertInto('channels').values({
            id: uuidv4(),
            name: 'general',
            description: 'General discussion',
            parent_id: null,
            depth: 0,
            path: '/general',
            created_by_id: 'system',
            created_at: new Date(),
            updated_at: new Date(),
            is_archived: false
        }).execute();
    }
}

export async function down(db: Kysely<any>): Promise<void> {
    await db.deleteFrom('channels').where('path', '=', '/general').execute();
}

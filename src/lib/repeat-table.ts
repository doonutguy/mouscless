import type { Db } from './db.ts';

/** Which old workout a new one copies. Runs on every start. On its own, because db.ts may not import a file that imports db.ts back. */
export async function createRepeatTable(db: Db) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS repeats (
      workout_id INTEGER PRIMARY KEY REFERENCES workouts(id) ON DELETE CASCADE,
      from_id INTEGER NOT NULL REFERENCES workouts(id) ON DELETE CASCADE
    );
  `);
}

/** Storage for exercises that were replaced in a planned session. */
import type { Day } from '../dates.ts';
import type { Db } from '../db.ts';
import type { SessionKey } from '../drills.ts';
import type { SavedSwap } from './swap.ts';

/** Runs every time the app opens, so it never matters which version came before. */
export async function addSwaps(db: Db) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS swaps (
      day TEXT NOT NULL,
      session TEXT NOT NULL,
      from_id TEXT NOT NULL,
      to_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      PRIMARY KEY (day, session, from_id)
    );
  `);
}

export function listSwaps(db: Db, day: Day, session: SessionKey) {
  return db.getAllAsync<SavedSwap>('SELECT from_id, to_id, reason FROM swaps WHERE day = ? AND session = ? ORDER BY rowid', [day, session]);
}

/** Going back to the exercise that was there before removes the swap instead of adding one. */
export async function saveSwap(db: Db, day: Day, session: SessionKey, swap: SavedSwap) {
  const undone = await db.runAsync('DELETE FROM swaps WHERE day = ? AND session = ? AND from_id = ? AND to_id = ?', [
    day, session, swap.to_id, swap.from_id,
  ]);
  if (undone.changes > 0) return;
  await db.runAsync('INSERT OR REPLACE INTO swaps (day, session, from_id, to_id, reason) VALUES (?, ?, ?, ?, ?)', [
    day, session, swap.from_id, swap.to_id, swap.reason,
  ]);
}

export async function clearSwaps(db: Db, day: Day, session: SessionKey) {
  await db.runAsync('DELETE FROM swaps WHERE day = ? AND session = ?', [day, session]);
}

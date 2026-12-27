/** Storage for what the weekly review changed in the plan. */
import { review, type PlanChange, type ReviewInput, type ReviewSet, type ReviewSwap } from './adapt.ts';
import { today, weekOf, type Day } from './dates.ts';
import type { Db } from './db.ts';

export const ADAPT_TABLES = {
  plan_changes: ['week', 'kind', 'what', 'to_id', 'until', 'seen', 'state'],
  plan_reviews: ['week', 'opened'],
} as const;

/** Runs every time the app opens, so it never matters which version came before. */
export async function createAdaptTables(db: Db) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS plan_changes (
      week TEXT NOT NULL,
      kind TEXT NOT NULL,
      what TEXT NOT NULL,
      to_id TEXT,
      until TEXT,
      seen REAL NOT NULL,
      state TEXT NOT NULL,
      PRIMARY KEY (week, kind, what)
    );
    CREATE TABLE IF NOT EXISTS plan_reviews (
      week TEXT PRIMARY KEY,
      opened INTEGER NOT NULL DEFAULT 0
    );
  `);
}

/** Oldest first. */
export const listChanges = (db: Db) =>
  db.getAllAsync<PlanChange>('SELECT week, kind, what, to_id, until, seen, state FROM plan_changes ORDER BY week, rowid', []);

export async function setChange(db: Db, c: Pick<PlanChange, 'week' | 'kind' | 'what'>, state: PlanChange['state']) {
  await db.runAsync('UPDATE plan_changes SET state = ? WHERE week = ? AND kind = ? AND what = ?', [state, c.week, c.kind, c.what]);
}

export const listAllSwaps = (db: Db, since: Day) =>
  db.getAllAsync<ReviewSwap>('SELECT day, session, from_id, to_id, reason FROM swaps WHERE day >= ? ORDER BY day, rowid', [since]);

export async function isReviewed(db: Db, week: Day): Promise<{ opened: number } | null> {
  return db.getFirstAsync<{ opened: number }>('SELECT opened FROM plan_reviews WHERE week = ?', [week]);
}

export async function markOpened(db: Db, week: Day) {
  await db.runAsync('UPDATE plan_reviews SET opened = 1 WHERE week = ?', [week]);
}

let running: Promise<void> | null = null;

/**
 * Once a week, the first time the app is used. `load` collects the input, and
 * returns null when there is nothing to review yet, so it is tried again later.
 */
export async function reviewOnce(db: Db, load: (week: Day) => Promise<ReviewInput | null>, day: Day = today()): Promise<void> {
  // Two screens open at the same time must not both write a review.
  while (running) await running;
  running = (async () => {
    const week = weekOf(day)[0];
    if (await isReviewed(db, week)) return;
    const input = await load(week);
    if (!input) return;
    for (const c of review(input)) {
      await db.runAsync('INSERT OR IGNORE INTO plan_changes (week, kind, what, to_id, until, seen, state) VALUES (?, ?, ?, ?, ?, ?, ?)', [c.week, c.kind, c.what, c.to_id, c.until, c.seen, c.state]);
    }
    await db.runAsync('INSERT OR IGNORE INTO plan_reviews (week, opened) VALUES (?, 0)', [week]);
  })().finally(() => {
    running = null;
  });
  await running;
}

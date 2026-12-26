import { DatabaseSync } from 'node:sqlite';

import { migrate, type Db } from '../src/lib/db.ts';

/** Node's SQLite behind the same functions the app calls on the phone. */
export function wrapSqlite(sqlite: DatabaseSync): Db {
  return {
    execAsync: async (sql) => sqlite.exec(sql),
    runAsync: async (sql, params) => {
      const r = sqlite.prepare(sql).run(...params);
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    getAllAsync: async <T>(sql: string, params: (string | number | null)[]) =>
      sqlite.prepare(sql).all(...params) as T[],
    getFirstAsync: async <T>(sql: string, params: (string | number | null)[]) =>
      (sqlite.prepare(sql).get(...params) as T | undefined) ?? null,
    withTransactionAsync: async (task) => {
      sqlite.exec('BEGIN');
      try {
        await task();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

export async function openTestDb(): Promise<Db> {
  const db = wrapSqlite(new DatabaseSync(':memory:'));
  await migrate(db);
  return db;
}

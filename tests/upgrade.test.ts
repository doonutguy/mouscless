import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import * as store from '../src/lib/db.ts';
import { PAIRS, sideOf } from '../src/lib/sides.ts';
import { openTestDb, wrapSqlite } from './helpers.ts';

// Diaries and backups written by the real code of those versions. Never edit them.
const read = (name: string) => readFileSync(new URL(`./old-diaries/${name}`, import.meta.url), 'utf8');

const tablesOf = (sqlite: DatabaseSync) =>
  sqlite.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name").all().map((t) => String(t.name));
const layout = (sqlite: DatabaseSync) =>
  tablesOf(sqlite).map((t) => [t, sqlite.prepare(`PRAGMA table_info(${t})`).all().map((c) => `${c.name} ${c.type} ${c.notnull}`)]);

for (const version of ['0.1.0', '0.2.0', '0.6.0', '0.7.0', '0.8.0', '0.9.0', '0.10.0', '0.11.0']) {
  test(`a diary from ${version} keeps every row`, async () => {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(read(`${version}.sql`));
    const rows = () => Object.fromEntries(old.map((t) => [t, sqlite.prepare(`SELECT * FROM ${t} ORDER BY rowid`).all()]));
    const old = tablesOf(sqlite);
    const before = rows();
    const db = wrapSqlite(sqlite);
    await store.migrate(db);
    // Every later start runs it again.
    await store.migrate(db);

    const after = rows();
    for (const row of [...(before.foods ?? [])]) {
      // The one starter food whose numbers were wrong. Fixed in 0.6.0.
      if (row.name === 'Beef steak, sirloin, cooked') Object.assign(row, { kcal: 183, protein_g: 30.6 });
    }
    // What is in a food is only known for packets scanned since then.
    for (const row of before.foods ?? []) {
      row.contains ??= null;
      row.pack_g ??= null;
    }
    // New in 0.7.0, and empty because nobody knows which side an old number was.
    for (const row of before.measurements) {
      for (const pair of PAIRS) {
        row[sideOf(pair, 'left')] ??= null;
        row[sideOf(pair, 'right')] ??= null;
      }
    }
    // New in 0.8.0. Empty for everything logged before.
    for (const row of before.activities) row.sport ??= null;
    for (const row of before.plan_settings ?? []) {
      row.sports ??= null;
      // New in 0.9.0.
      for (const column of ['easy_on', 'knee_side', 'longest', 'joints_first', 'gear']) row[column] ??= null;
    }
    assert.deepEqual(after, before);
    assert.deepEqual(sqlite.prepare('PRAGMA foreign_key_check').all(), []);

    const fresh = new DatabaseSync(':memory:');
    await store.migrate(wrapSqlite(fresh));
    assert.deepEqual(layout(sqlite), layout(fresh));
  });

  test(`a backup from ${version} restores`, async () => {
    const db = await openTestDb();
    await store.restoreBackup(db, store.readBackup(read(`${version}.json`)));
    assert.equal((await store.listSets(db)).length, 3);
    assert.equal((await store.listActivities(db)).length, 2);
    assert.equal((await store.listWeighIns(db)).length, 2);
    assert.equal((await store.getProfile(db))?.birth_year, 1998);
  });
}

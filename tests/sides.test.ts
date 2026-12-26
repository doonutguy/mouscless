import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import * as store from '../src/lib/db.ts';
import { compareSides, pointsOf } from '../src/lib/sides.ts';
import { openTestDb, wrapSqlite } from './helpers.ts';

const DAY = '2026-12-26';

test('an arm and a thigh saved in 0.6.0 stay, without a side', async () => {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('./old-diaries/0.6.0.sql', import.meta.url), 'utf8'));
  sqlite.exec("UPDATE measurements SET arm_cm = 36.5, thigh_cm = 58 WHERE day = '2026-12-25'");
  const db = wrapSqlite(sqlite);
  await store.migrate(db);
  const rows = await store.listMeasurements(db);
  assert.deepEqual(pointsOf(rows, 'arm_cm'), [{ day: '2026-12-25', value: 36.5 }]);
  assert.deepEqual(pointsOf(rows, 'thigh_cm'), [{ day: '2026-12-25', value: 58 }]);
  assert.deepEqual(pointsOf(rows, 'arm_right_cm'), []);

  // Measuring both sides later that day leaves the old number alone.
  await store.saveMeasurement(db, { day: '2026-12-25', arm_left_cm: 36, arm_right_cm: 36.7 });
  const row = (await store.listMeasurements(db)).at(-1)!;
  assert.deepEqual([row.weight_kg, row.arm_cm, row.arm_left_cm, row.arm_right_cm], [80.9, 36.5, 36, 36.7]);
});

test('one side can be saved first and the other later', async () => {
  const db = await openTestDb();
  await store.saveMeasurement(db, { day: DAY, calf_left_cm: 38 });
  await store.saveMeasurement(db, { day: DAY, calf_right_cm: 38.4 });
  const [row] = await store.listMeasurements(db);
  assert.deepEqual([row.calf_left_cm, row.calf_right_cm, row.weight_kg], [38, 38.4, null]);
});

test('both sides survive a backup, and an older backup leaves them empty', async () => {
  const db = await openTestDb();
  await store.saveMeasurement(db, { day: DAY, arm_left_cm: 36, arm_right_cm: 36.7 });
  const copy = await openTestDb();
  await store.restoreBackup(copy, store.readBackup(await store.exportBackup(db)));
  assert.deepEqual(await store.listMeasurements(copy), await store.listMeasurements(db));

  const old = readFileSync(new URL('./old-diaries/0.6.0.json', import.meta.url), 'utf8');
  await store.restoreBackup(copy, store.readBackup(old.replace('"arm_cm":null', '"arm_cm":36.5')));
  const [first] = await store.listMeasurements(copy);
  assert.deepEqual([first.arm_cm, first.arm_left_cm, first.arm_right_cm], [36.5, null, null]);
});

test('the gap between sides is rounded like a tape and names the bigger side', () => {
  assert.deepEqual(compareSides(36, 36.4), { size: 'none', cm: 0.4, bigger: 'right' });
  assert.deepEqual(compareSides(36, 36.5), { size: 'small', cm: 0.5, bigger: 'right' });
  assert.deepEqual(compareSides(38.1, 36.2), { size: 'small', cm: 1.9, bigger: 'left' });
  assert.deepEqual(compareSides(38.2, 36.2), { size: 'wide', cm: 2, bigger: 'left' });
});

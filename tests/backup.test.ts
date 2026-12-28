import assert from 'node:assert/strict';
import { test } from 'node:test';

import { backupNeeds, formatWhen, isDue, isLate, placeOf, readCopies, type Copy } from '../src/lib/backup.ts';
import * as store from '../src/lib/db.ts';
import { numbersSheets } from '../src/lib/numbers-file.ts';
import { addResult, saveCheckIn } from '../src/lib/predator-db.ts';
import { xlsxFiles, type Cell } from '../src/lib/xlsx.ts';
import { openTestDb } from './helpers.ts';

const HOUR = 3_600_000;
const NOW = new Date(2026, 11, 27, 14, 5).getTime();
const copy = (change: Partial<Copy> = {}): Copy => ({ uri: 'content://x/1', owner: null, since: NOW - 30 * 24 * HOUR, at: NOW - HOUR, print: 'a', ...change });

test('a copy is made about once a day', () => {
  assert.equal(isDue('diary', undefined, NOW, false), false);
  assert.equal(isDue('diary', copy(), NOW, false), false);
  assert.equal(isDue('diary', copy({ at: NOW - 21 * HOUR }), NOW, true), true);
  assert.equal(isDue('diary', copy({ at: null }), NOW, false), true);
  // The clock of the phone was wrong once.
  assert.equal(isDue('diary', copy({ at: NOW + 1000 * HOUR }), NOW, false), true);
});

test('a failed copy is tried again, but not all the time', () => {
  const old = { at: NOW - 40 * HOUR, problem: 'failed' as const };
  assert.equal(isDue('diary', copy({ ...old, triedAt: NOW - HOUR / 2 }), NOW, false), false);
  assert.equal(isDue('diary', copy({ ...old, triedAt: NOW - 2 * HOUR }), NOW, false), true);
  assert.equal(isDue('diary', copy({ ...old, problem: 'gone' }), NOW, false), false);
});

test('the spreadsheet waits for Wi-Fi, but not for ever', () => {
  assert.equal(isDue('numbers', copy({ at: NOW - 30 * HOUR }), NOW, false), true);
  assert.equal(isDue('numbers', copy({ at: NOW - 30 * HOUR }), NOW, true), false);
  assert.equal(isDue('numbers', copy({ at: NOW - 200 * HOUR }), NOW, true), true);
});

test('opening the app only makes a copy that leaving it could not', () => {
  assert.equal(isLate('diary', copy({ at: NOW - 24 * HOUR }), NOW, false), false);
  assert.equal(isLate('diary', copy({ at: NOW - 50 * HOUR }), NOW, false), true);
  assert.equal(isLate('diary', copy({ at: NOW - 24 * HOUR, waiting: { at: 1, print: 'b' } }), NOW, false), true);
});

test('Today speaks up only when there is a reason', () => {
  assert.equal(backupNeeds({}, NOW, false), null);
  assert.equal(backupNeeds({}, NOW, true), 'setup');
  assert.equal(backupNeeds({ diary: copy() }, NOW, true), null);
  assert.equal(backupNeeds({ diary: copy({ at: NOW - 100 * HOUR }) }, NOW, true), 'old');
  assert.equal(backupNeeds({ diary: copy({ problem: 'gone' }) }, NOW, true), 'gone');
  // Just picked, and the first copy is still on its way.
  assert.equal(backupNeeds({ diary: copy({ at: null, since: NOW - HOUR }) }, NOW, true), null);
});

test('a file on the phone itself is not a safe place', () => {
  assert.deepEqual(placeOf('com.google.android.apps.docs.storage'), { name: 'Google Drive', onPhone: false });
  assert.equal(placeOf('com.android.providers.downloads.documents').onPhone, true);
  assert.equal(placeOf('com.android.externalstorage.documents').onPhone, true);
  assert.equal(placeOf(null).onPhone, false);
});

test('times are read from the wall clock, and damaged settings are no backup', () => {
  assert.equal(formatWhen(NOW, new Date(NOW)), 'Today 14:05');
  assert.equal(formatWhen(NOW - 24 * HOUR, new Date(NOW)), 'Yesterday 14:05');
  for (const bad of [null, '', '{', 'null', '{"diary":3}']) assert.deepEqual(readCopies(bad), {});
});

async function filled() {
  const db = await openTestDb();
  await store.saveProfile(db, { birth_year: 1996, sex: 'male', height_cm: 180, movement: 'low', goal: 'keep' });
  const squat = (await store.listExercises(db)).find((e) => e.name === 'Back squat')!;
  for (const [day, kg] of [['2026-12-21', 80], ['2026-12-25', 90]] as const) {
    const id = await store.startWorkout(db, 'gym', day, 1);
    await store.addSet(db, { workout_id: id, exercise_id: squat.id, weight_kg: kg, reps: 5 }, 2);
    await store.finishWorkout(db, id, 50, 'hard');
  }
  await store.addActivity(db, { day: '2026-12-25', kind: 'run', minutes: 30, effort: 'easy', distance_km: 5 });
  await store.saveMeasurement(db, { day: '2026-12-22', weight_kg: 80.4 });
  await store.addFoodEntry(db, { day: '2026-12-22', food_id: null, name: 'Rice & <beans>\u0001', amount: 100, unit: 'g', kcal: 130, protein_g: 3 });
  await saveCheckIn(db, { day: '2026-12-22', energy: 0, sleep_hours: 7.5, pains: { knee: 6 } });
  await addResult(db, { day: '2026-12-22', test: 'deadhang', value: 60 });
  return db;
}

test('small settings travel in the backup, and damaged ones do not spoil it', async () => {
  const db = await filled();
  const text = await store.exportBackup(db, { study: '{"a":1}' });
  assert.deepEqual(store.readBackup(text).kept, { study: '{"a":1}' });
  const damaged = store.readBackup(JSON.stringify({ ...JSON.parse(text), kept: { study: 3, 'bar-kg': '15' } }));
  assert.deepEqual(damaged.kept, { 'bar-kg': '15' });
  assert.equal('kept' in store.readBackup(await store.exportBackup(db)), false);
  await store.restoreBackup(await openTestDb(), damaged);
});

test('a set saved while the copy is made does not end up without its workout', async () => {
  const db = await filled();
  const squat = (await store.listExercises(db)).find((e) => e.name === 'Back squat')!;
  let times = 0;
  const busy: store.Db = {
    ...db,
    getAllAsync: async (sql, params) => {
      // Between reading the workouts and reading their sets.
      if (sql.includes('FROM sets') && times++ === 0) {
        const id = await store.startWorkout(db, 'gym', '2026-12-26', 3);
        await store.addSet(db, { workout_id: id, exercise_id: squat.id, weight_kg: 95, reps: 5 }, 4);
      }
      return db.getAllAsync(sql, params);
    },
  };
  const backup = store.readBackup(await store.exportBackup(busy));
  assert.equal(times, 2);
  const fresh = await openTestDb();
  await store.restoreBackup(fresh, backup);
  assert.equal((await store.listSets(fresh)).length, 3);
});

const plain = (c: Cell) => (c && typeof c === 'object' ? c.day : c);

test('the spreadsheet has a line for every day, also the lazy ones', async () => {
  const sheets = await numbersSheets(await filled(), '2026-12-27');
  const sheet = (name: string) => {
    const s = sheets.find((x) => x.name === name)!;
    for (const r of s.rows) assert.equal(r.length, s.columns.length, name);
    return s.rows.map((r) => Object.fromEntries(r.map((c, i) => [s.columns[i].title, plain(c)])));
  };
  for (const s of sheets) sheet(s.name);
  const days = sheet('Days');
  assert.deepEqual(days.map((d) => d.Day), ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
  assert.deepEqual(days.map((d) => d.Trained), [1, 0, 0, 0, 1, 0, 0]);
  assert.deepEqual([days[4].Minutes, days[4].What, days[4]['Kg lifted'], days[4]['Km run']], [80, 'Gym, Run', 450, 5]);
  // Energy 0 is an answer. No food logged is not the same as 0 calories.
  assert.deepEqual([days[1]['Energy 0-10'], days[1].Calories, days[2]['Energy 0-10'], days[2].Calories], [0, 130, null, null]);
  const [week] = sheet('Weeks');
  assert.deepEqual([week['Week from'], week['Days trained'], week['Average weight kg']], ['2026-12-21', 2, 80.4]);
  assert.deepEqual(sheet('Sets').map((s) => s.PR), [null, 'PR']);
  assert.ok(sheet('Performance')[0].Strength! as number > 0);
  assert.equal(sheet('Tests')[0].Test, 'Dead hang');
});

test('pain stays out of the spreadsheet', async () => {
  const text = JSON.stringify(xlsxFiles(await numbersSheets(await filled(), '2026-12-27')));
  assert.doesNotMatch(text, /pain|knee/i);
});

test('an empty diary and strange names still give a readable file', async () => {
  const files = xlsxFiles(await numbersSheets(await openTestDb(), '2026-12-27'));
  assert.equal(Object.keys(files).filter((f) => f.startsWith('xl/worksheets/')).length, 10);
  const full = Object.values(xlsxFiles(await numbersSheets(await filled(), '2026-12-27'))).join('');
  assert.ok(full.includes('Rice &amp; &lt;beans&gt;<'));
  assert.doesNotMatch(full, /NaN|undefined|\u0001/);
  // 27 December 2026, as spreadsheets count.
  assert.ok(full.includes('<v>46383</v>'));
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as store from '../src/lib/db.ts';
import { openTestDb } from './helpers.ts';

const DAY = '2026-12-26';
const empty = { waist_cm: null, chest_cm: null, arm_cm: null, thigh_cm: null };

test('opening the app twice keeps the data', async () => {
  const db = await openTestDb();
  const before = (await store.listExercises(db)).length;
  await store.migrate(db);
  assert.equal((await store.listExercises(db)).length, before);
});

test('a workout counts for calories only once it is finished', async () => {
  const db = await openTestDb();
  const id = await store.startWorkout(db, 'gym', DAY, 1);
  assert.equal((await store.getOpenWorkout(db))?.id, id);
  assert.equal(store.finishedTrainings(await store.listDiaryForDay(db, DAY)).length, 0);
  await store.finishWorkout(db, id, 50, 'hard');
  assert.equal(await store.getOpenWorkout(db), null);
  assert.deepEqual(store.finishedTrainings(await store.listDiaryForDay(db, DAY)), [
    { kind: 'gym', minutes: 50, effort: 'hard', distance_km: null },
  ]);
});

test('deleting a workout deletes its sets', async () => {
  const db = await openTestDb();
  const id = await store.startWorkout(db, 'home', DAY, 1);
  const [exercise] = await store.listExercises(db);
  await store.addSet(db, { workout_id: id, exercise_id: exercise.id, weight_kg: 80, reps: 5 }, 2);
  assert.equal((await store.listDiary(db, 10))[0].set_count, 1);
  await store.deleteWorkout(db, id);
  assert.equal((await store.listSets(db)).length, 0);
});

test('adding an exercise that exists returns the old one', async () => {
  const db = await openTestDb();
  const a = await store.addExercise(db, 'bench PRESS ', false);
  assert.equal(a.name, 'Bench press');
});

test('exercises used last come first', async () => {
  const db = await openTestDb();
  const id = await store.startWorkout(db, 'gym', DAY, 1);
  const last = (await store.listExercises(db)).at(-1)!;
  await store.addSet(db, { workout_id: id, exercise_id: last.id, weight_kg: 0, reps: 5 }, 2);
  assert.equal((await store.listExercises(db))[0].id, last.id);
});

test('a second entry on one day fills gaps without wiping the first', async () => {
  const db = await openTestDb();
  await store.saveMeasurement(db, { day: DAY, weight_kg: 80, ...empty });
  await store.saveMeasurement(db, { day: DAY, weight_kg: null, ...empty, waist_cm: 84 });
  const [row] = await store.listMeasurements(db);
  assert.equal(row.weight_kg, 80);
  assert.equal(row.waist_cm, 84);
});

async function filledDb() {
  const db = await openTestDb();
  await store.saveProfile(db, { birth_year: 1996, sex: 'male', height_cm: 180, movement: 'low', goal: 'keep' });
  const id = await store.startWorkout(db, 'gym', DAY, 1);
  const own = await store.addExercise(db, 'Hip thrust', false);
  await store.addSet(db, { workout_id: id, exercise_id: own.id, weight_kg: 100, reps: 8 }, 2);
  await store.addActivity(db, { day: DAY, kind: 'run', minutes: 30, effort: 'easy', distance_km: 5 });
  await store.saveMeasurement(db, { day: DAY, weight_kg: 80, ...empty });
  return db;
}

test('a backup restores into an empty app', async () => {
  const text = await store.exportBackup(await filledDb());
  const fresh = await openTestDb();
  await store.restoreBackup(fresh, store.readBackup(text));
  assert.equal(await store.exportBackup(fresh), text);
});

test('a broken backup changes nothing', async () => {
  const db = await filledDb();
  const before = await store.exportBackup(db);
  const backup = store.readBackup(before);
  backup.tables.sets.push({ id: 99, workout_id: 12345, exercise_id: 1, weight_kg: 1, reps: 1, logged_at: 1 });
  await assert.rejects(store.restoreBackup(db, backup));
  assert.equal(await store.exportBackup(db), before);
});

test('other files are refused', () => {
  for (const text of ['hello', '{}', 'null', '{"app":"mouscless","version":1,"tables":{}}']) {
    assert.throws(() => store.readBackup(text), /not a Mouscless backup/);
  }
});

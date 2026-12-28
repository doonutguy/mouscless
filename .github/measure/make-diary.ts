/**
 * Makes a diary with a year of training, food, weight and check-ins, so the
 * measurements are about a phone that is really used. All of it is made up.
 * Make it with the code of the older version: that one can't open a newer diary.
 * Usage: node make-diary.ts <file>
 */
import { DatabaseSync } from 'node:sqlite';

import { addDays, today } from '../../src/lib/dates.ts';
import * as store from '../../src/lib/db.ts';
import { savePlan } from '../../src/lib/predator-db.ts';
import { wrapSqlite } from '../../tests/helpers.ts';

const sqlite = new DatabaseSync(process.argv[2]);
const db = wrapSqlite(sqlite);
await store.migrate(db);
sqlite.exec('BEGIN');
await store.saveProfile(db, { birth_year: 1990, sex: 'male', height_cm: 180, movement: 'medium', goal: 'keep' });
await savePlan(db, { start_day: addDays(today(), -300), days: 4, place: 'gym', sports: ['run'], easyOn: [], kneeSide: 'both', longest: 60, jointsFirst: false });
for (let i = 365; i > 0; i--) {
  const day = addDays(today(), -i);
  const at = Date.now() - i * 86_400_000;
  await store.saveMeasurement(db, { day, weight_kg: 80 + Math.sin(i / 50) });
  sqlite.prepare('INSERT INTO checkins (day, energy, sleep_hours) VALUES (?, 7, 7)').run(day);
  for (let f = 1; f <= 8; f++) await store.addFoodEntry(db, { day, food_id: f, name: `Food ${f}`, amount: 100, unit: 'g', kcal: 280, protein_g: 14 });
  await store.setFullDay(db, day, true);
  if (i % 2) {
    const id = await store.startWorkout(db, 'gym', day, at);
    for (let s = 0; s < 20; s++) await store.addSet(db, { workout_id: id, exercise_id: 1 + (s >> 2), weight_kg: 60 + s, reps: 8 }, at);
    await store.finishWorkout(db, id, 60, 'hard');
  } else await store.addActivity(db, { day, kind: 'run', minutes: 30, effort: 'moderate', distance_km: 5 });
}
sqlite.exec('COMMIT');
// One plain file, whatever the version of the app does with it later.
sqlite.exec('PRAGMA journal_mode = DELETE');
sqlite.close();

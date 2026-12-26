import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as store from '../src/lib/db.ts';
import { addTrackPoints, getOpenTrack, saveTrack, startTrack } from '../src/lib/device-db.ts';
import { saveCheckIn } from '../src/lib/predator-db.ts';
import { getQuestion, loadReport, saveQuestion } from '../src/lib/report-db.ts';
import { writeReport } from '../src/lib/report.ts';
import { openTestDb } from './helpers.ts';

const DAY = '2026-12-26';

test('an empty diary still gives a report, without gaps or odd words', async () => {
  const text = writeReport(await loadReport(await openTestDb(), DAY));
  assert.match(text, /^# Daily report: Saturday 26 December 2026\n/);
  assert.match(text, /No special question/);
  assert.doesNotMatch(text, /null|undefined|NaN|About me|Scores/);
});

test('the report holds the whole day', async () => {
  const db = await openTestDb();
  await store.saveProfile(db, { birth_year: 1998, sex: 'male', height_cm: 180, movement: 'low', goal: 'gain' });
  await store.saveMeasurement(db, { day: DAY, weight_kg: 80, arm_left_cm: 35.5 });
  await saveCheckIn(db, { day: DAY, energy: 7, sleep_hours: 6.5, pains: { back: 3 } });
  const [squat] = (await store.listExercises(db)).filter((e) => e.name === 'Back squat');
  const [pullUp] = (await store.listExercises(db)).filter((e) => e.name === 'Pull-up');
  const workout = await store.startWorkout(db, 'gym', DAY, 0);
  for (const [exercise_id, weight_kg, reps] of [[squat.id, 80, 5], [squat.id, 82.5, 5], [pullUp.id, 0, 8], [pullUp.id, 5, 5]]) {
    await store.addSet(db, { workout_id: workout, exercise_id, weight_kg, reps }, 0);
  }
  await store.finishWorkout(db, workout, 55, 'hard');
  await store.addActivity(db, { day: '2026-12-24', kind: 'run', minutes: 25, effort: 'easy', distance_km: 5 });
  await store.addActivity(db, { day: '2026-12-19', kind: 'soccer', minutes: 60, effort: 'hard', distance_km: null });
  await store.addFoodEntry(db, { day: DAY, food_id: null, name: 'Rice', amount: 200, unit: 'g', kcal: 260, protein_g: 5.4 });
  await saveQuestion(db, DAY, 'Why is my back sore?');

  const text = writeReport(await loadReport(db, DAY));
  for (const line of [
    'Why is my back sore?',
    '- About 28 years old, male, 180 cm, goal: gain muscle',
    '- Weight: 80 kg\n',
    '- Energy: 7 out of 10',
    '- Pain: back 3 out of 10',
    '- Sleep: 6.5 hours',
    '- Gym workout: 55 min, hard',
    '  - Back squat: 80 kg x 5; 82.5 kg x 5 (PR)',
    '  - Pull-up: 8 reps; +5 kg x 5',
    '- 2026-12-24: Run: 25 min, 5 km, 5:00 min per km, easy',
    'of about 128 g protein',
    'some food may be missing',
    '- Rice, 200 g: 260 kcal, 5 g protein',
    '- left arm: 35.5 cm',
  ]) assert.ok(text.includes(line), `${line}\n---\n${text}`);
  // Only the six days before.
  assert.doesNotMatch(text, /Soccer/);
});

test('a GPS run gives its top speed and never where it was', async () => {
  const db = await openTestDb();
  const start = new Date(2026, 11, 26, 12).getTime();
  await startTrack(db, 'run', start);
  const open = (await getOpenTrack(db))!;
  await addTrackPoints(db, open, [{ at: start + 1000, lat: 48.8512, lon: 2.3567, accuracy: 5, speed: 5 }]);
  const track = { metres: 2000, topSpeed: 7, splits: [300, 310], route: [[48.8512, 2.3567], [48.8612, 2.3667]] };
  await saveTrack(db, open, track as Parameters<typeof saveTrack>[2], 'hard', start + 600_000);
  const data = await loadReport(db, DAY);
  assert.match(writeReport(data), /Run: 10 min, 2 km, 5:00 min per km, hard, top speed 25\.2 km\/h/);
  assert.doesNotMatch(JSON.stringify(data), /48\.8|2\.35/);
});

test('a question is kept for its own day, in backups too', async () => {
  const db = await openTestDb();
  await saveQuestion(db, DAY, 'How do I run faster?');
  assert.equal(await getQuestion(db, '2026-12-27'), '');
  const backup = store.readBackup(await store.exportBackup(db));
  await saveQuestion(db, DAY, '  ');
  assert.equal(await getQuestion(db, DAY), '');
  await store.restoreBackup(db, backup);
  assert.equal(await getQuestion(db, DAY), 'How do I run faster?');
});

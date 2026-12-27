import assert from 'node:assert/strict';
import { test } from 'node:test';

import { describeLoad, loadBar, warmUp } from '../src/lib/bar.ts';
import { addDays, dayOf } from '../src/lib/dates.ts';
import * as store from '../src/lib/db.ts';
import { ARMOR, CARE, DRILLS, SESSIONS } from '../src/lib/drills.ts';
import { minutesOf, readDose, sayStep, stepsOf } from '../src/lib/follow.ts';
import { LIBRARY } from '../src/lib/library/index.ts';
import { toDrill } from '../src/lib/library/swap.ts';
import { levelOf, musclesOf, muscleWeek } from '../src/lib/muscles.ts';
import { nextSet, restAfter } from '../src/lib/next-set.ts';
import { buildSession } from '../src/lib/plan.ts';
import * as predator from '../src/lib/predator-db.ts';
import { readQuickLog } from '../src/lib/quick-log.ts';
import { listKnown, saveQuickLog } from '../src/lib/quick-log-db.ts';
import { createAnnouncer, sayKilometre } from '../src/lib/spoken-run.ts';
import type { TrackPoint } from '../src/lib/track.ts';
import { closeForgotten, FORGOTTEN_MS, listRepeatable, loadWorkout, logFromBell, readBellSet, repeatWorkout } from '../src/lib/workout-db.ts';
import { openTestDb } from './helpers.ts';

const NOW = new Date(2026, 11, 26, 12).getTime();
const DAY = dayOf(new Date(NOW));
const MIN = 60_000;

/** A workout with these sets, one every 3 minutes. */
async function workout(db: store.Db, day: string, list: [name: string, kg: number, reps: number][], minutes: number | null = 45, from = NOW) {
  const id = await store.startWorkout(db, 'gym', day, from);
  for (const [i, [name, weight_kg, reps]] of list.entries()) {
    const e = await store.addExercise(db, name, false);
    await store.addSet(db, { workout_id: id, exercise_id: e.id, weight_kg, reps }, from + (i + 1) * 3 * MIN);
  }
  if (minutes !== null) await store.finishWorkout(db, id, minutes, 'hard');
  return id;
}
const setsOf = async (db: store.Db, id: number) => (await store.listSets(db)).filter((s) => s.workout_id === id).map((s) => [s.name, s.weight_kg, s.reps]);

// The bar

test('the button on the rest bell is read the same with the app open and closed', () => {
  const set = { workout: 3, after: 7, name: 'Push-up', bodyweight: true, kg: 0, reps: 8 };
  const data = { url: '/workout/3', set: JSON.stringify(set) };
  assert.deepEqual(readBellSet({ data }), set);
  // Android hands it to the background task as one text. Reading only `data` lost the set.
  assert.deepEqual(readBellSet({ dataString: JSON.stringify(data) }), set);
  for (const other of [{}, { data: null }, { data: { url: '/' } }, { dataString: 'no' }, { dataString: 'null' }]) assert.equal(readBellSet(other), null);
});

test('plates add up to the weight, and never to more', () => {
  assert.deepEqual(loadBar(82.5, 20), { side: [25, 5, 1.25], total: 82.5, exact: true });
  assert.equal(loadBar(15, 20), null);
  for (let kg = 20; kg <= 300; kg += 0.5) {
    const load = loadBar(kg, 20)!;
    assert.ok(load.total <= kg && kg - load.total < 2.5, `${kg}`);
    assert.equal(load.exact, load.total === kg);
  }
  assert.equal(describeLoad(loadBar(20, 20), 20), 'Just the bar');
  assert.equal(describeLoad(loadBar(61, 20), 20), 'Each side: 20 makes 60 kg');
});

test('warm-up sets are lighter than the real ones and can be loaded', () => {
  assert.deepEqual(warmUp(100, 20), [{ kg: 40, reps: 6 }, { kg: 80, reps: 6 }]);
  assert.deepEqual(warmUp(20, 20), []);
  assert.deepEqual(warmUp(30, 20), [{ kg: 20, reps: 6 }, { kg: 22.5, reps: 6 }]);
  for (let kg = 20; kg <= 300; kg += 2.5) for (const w of warmUp(kg, 20)) assert.ok(w.kg < kg && w.kg >= 20 && loadBar(w.kg, 20)!.exact);
});

// What comes next

test('the next set follows the list, then the next exercise', () => {
  const drills = [{ ...DRILLS.bench, dose: { sets: 2, each: '5 reps' } }, { ...DRILLS.row, dose: { sets: 1, each: '8 reps' } }];
  const [bench, row] = drills.map((d) => d.log!.name);
  const set = (name: string, workout_id = 2, weight_kg = 60) => ({ workout_id, name, bodyweight: 0, weight_kg, reps: 5 });
  const next = (sets: ReturnType<typeof set>[], light = false) => nextSet({ drills, sets, workoutId: 2, light });
  assert.deepEqual(next([set(bench)]), { name: bench, bodyweight: false, goal: { weight_kg: 60, reps: 5 }, set: 2, of: 2, fresh: false });
  const after = next([set(row, 1, 50), set(bench), set(bench)])!;
  assert.equal(after.name, row);
  assert.equal(after.fresh, true);
  assert.ok(after.goal && after.goal.weight_kg >= 50);
  assert.equal(next([set(row, 1, 50), set(bench), set(bench)], true)!.goal, null, 'no weight on a tired day');
  assert.equal(next([set(bench), set(bench), set(row)]), null);
  assert.equal(next([set('My own thing')])!.of, null);
  assert.ok(restAfter('Back squat', false) >= 120);
});

// The bell

test('one tap on the bell saves one set, however often Android reports it', async () => {
  const db = await openTestDb();
  const id = await workout(db, DAY, [['Bench press', 60, 8]], null);
  const after = (await store.listSets(db)).at(-1)!.id;
  const bell = { workout: id, after, name: 'Bench press', bodyweight: false, kg: 60, reps: 8 };
  assert.equal(await logFromBell(db, bell, NOW), true);
  assert.equal(await logFromBell(db, bell, NOW), false);
  assert.equal((await setsOf(db, id)).length, 2);
  const newest = (await store.listSets(db)).at(-1)!.id;
  for (const bad of [{ kg: -1 }, { reps: 0 }, { reps: 2.5 }, { name: '' }, { kg: Number.NaN }]) assert.equal(await logFromBell(db, { ...bell, after: newest, ...bad }, NOW), false);
  await store.finishWorkout(db, id, 30, 'hard');
  assert.equal(await logFromBell(db, { ...bell, after: newest }, NOW), false, 'the workout is over');
});

// Forgotten ones

test('a forgotten workout ends at its last set', async () => {
  const db = await openTestDb();
  const id = await workout(db, DAY, [['Bench press', 60, 8], ['Bench press', 60, 8]], null);
  assert.equal(await closeForgotten(db, NOW + 6 * MIN + FORGOTTEN_MS - 1), null);
  assert.deepEqual(await closeForgotten(db, NOW + 6 * MIN + FORGOTTEN_MS), { id, day: DAY, minutes: 6 });
  assert.equal((await store.getWorkout(db, id))!.effort, 'moderate');
  assert.equal(await closeForgotten(db, NOW + 9 * FORGOTTEN_MS), null);
  const empty = await store.startWorkout(db, 'gym', DAY, NOW);
  assert.equal(await closeForgotten(db, NOW + FORGOTTEN_MS), null);
  assert.equal(await store.getWorkout(db, empty), null);
});

// Again

test('an old workout comes back as a list', async () => {
  const db = await openTestDb();
  const list: [string, number, number][] = [['Bench press', 60, 8], ['Bench press', 60, 8], ['Barbell row', 50, 10]];
  await workout(db, addDays(DAY, -9), list);
  const from = await workout(db, addDays(DAY, -2), list);
  const other = await workout(db, addDays(DAY, -5), [['Back squat', 80, 5]]);
  assert.deepEqual((await listRepeatable(db)).map((w) => w.id), [from, other], 'the same one only once');

  const id = await repeatWorkout(db, { id: from, kind: 'gym' }, DAY, NOW);
  const data = await loadWorkout(db, id);
  assert.deepEqual(data.drills.map((d) => [d.log!.name, 'sets' in d.dose && d.dose.sets]), [['Bench press', 2], ['Barbell row', 1]]);
  assert.equal(data.title, 'Same as last time');

  await predator.saveCheckIn(db, { day: DAY, energy: 7, sleep_hours: 8, pains: { back: 6 } });
  const sore = (await loadWorkout(db, id)).drills;
  assert.ok(sore.every((d) => !d.loads.includes('back')), 'nothing that loads a sore spot');

  await store.deleteWorkout(db, from);
  assert.equal((await loadWorkout(db, id)).title, null, 'the new one stays when the old one goes');
});

test('a backup keeps which workout was done again', async () => {
  const db = await openTestDb();
  const from = await workout(db, addDays(DAY, -2), [['Bench press', 60, 8]]);
  const id = await repeatWorkout(db, { id: from, kind: 'gym' }, DAY, NOW);
  const copy = await openTestDb();
  await store.restoreBackup(copy, store.readBackup(await store.exportBackup(db)));
  assert.equal((await loadWorkout(copy, id)).title, 'Same as last time');
});

// One line

test('one line becomes a workout and a run', async () => {
  const db = await openTestDb();
  await workout(db, addDays(DAY, -3), [['Barbell row', 55, 10]]);
  const { items } = readQuickLog('bench 60 kg 8 8 7, barbell row 3x10, ran 5 km in 27 min easy, blorp 5', await listKnown(db));
  const how = { day: DAY, today: DAY, now: NOW, minutes: 20, effort: 'hard' } as const;
  await saveQuickLog(db, items, how);
  const saved = (await store.listDiaryForDay(db, DAY)).map((e) => [e.kind, e.minutes, e.effort, e.set_count]);
  assert.deepEqual(saved, [['run', 27, 'easy', 0], ['gym', 20, 'hard', 6]]);
  assert.deepEqual((await store.listSets(db)).at(-1)!.weight_kg, 55, 'the weight from last time');

  const open = await store.startWorkout(db, 'home', DAY, NOW);
  await saveQuickLog(db, readQuickLog('push-ups 20', await listKnown(db)).items, how);
  assert.equal((await setsOf(db, open)).length, 1, 'goes into the open workout');
  const yesterday = addDays(DAY, -1);
  await saveQuickLog(db, readQuickLog('push-ups 20', await listKnown(db)).items, { ...how, day: yesterday });
  assert.equal((await store.listDiaryForDay(db, yesterday)).length, 1);
  assert.equal((await setsOf(db, open)).length, 1);
});

// Follow along

const routine = (key: 'armor' | 'desk' | 'flow', day: string) =>
  buildSession(key, day, { place: 'home', checkIn: null, easyWeek: false, recentRuns: [], recentSwims: [] }).drills;

test('every exercise of the daily routines can be played', () => {
  const ids = new Set([...Object.values(ARMOR), ...Object.values(CARE)].flat());
  for (let i = 0; i < 7; i++) for (const key of ['armor', 'desk', 'flow'] as const) for (const d of routine(key, addDays(DAY, i))) ids.add(d.id);
  assert.ok(ids.size > 15);
  for (const d of [...ids].map((id) => DRILLS[id])) {
    const steps = stepsOf([d]);
    assert.ok(steps.some((s) => s.kind === 'work'), `${d.id}: ${JSON.stringify(d.dose)}`);
    for (const s of steps) assert.ok(s.seconds >= 5 && s.seconds <= 600 && sayStep(s).length > 3, d.id);
  }
});

test('doses become seconds', () => {
  assert.deepEqual(readDose('20 to 30 s'), { seconds: 20, reps: null, sides: [null] });
  assert.deepEqual(readDose('30 s each side'), { seconds: 30, reps: null, sides: ['Left side', 'Right side'] });
  assert.deepEqual(readDose('6 each side, 8 s'), { seconds: 60, reps: 6, sides: ['Left side', 'Right side'] });
  assert.equal(readDose('10 s each way')!.sides.length, 4);
  assert.equal(readDose('8 slow reps')!.reps, 8);
  assert.equal(readDose('20 m'), null);
  assert.equal(readDose('2 fewer than your best'), null);
  const minutes = minutesOf(stepsOf(routine('desk', DAY)));
  assert.ok(minutes >= 2 && minutes <= 5, `the desk break takes ${minutes} minutes`);
});

// Spoken kilometres

test('each kilometre is said once', async () => {
  // 3 metres a second to the north, one reading every 3 seconds.
  const points: TrackPoint[] = Array.from({ length: 800 }, (_, i) => ({ at: NOW + i * 3000, segment: 0, lat: 36 + (i * 9) / 111_195, lon: 10, accuracy: 5, speed: 3 }));
  const said: string[] = [];
  let read = 0;
  let known = 0;
  let on = true;
  const announce = createAnnouncer((t) => said.push(t), async () => on);
  const get = async (after: number) => {
    const fresh = points.slice(0, known).filter((p) => p.at > after);
    read += fresh.length;
    return fresh;
  };
  for (known = 1; known <= 500; known++) await announce(get, 1);
  assert.equal(said.length, 4);
  assert.match(said[0], /^1 kilometre\. It took 5 minutes/);
  assert.match(said[3], /^4 kilometres\. The last one took 5 minutes/);
  assert.equal(read, 500, 'nothing is read twice');
  on = false;
  for (; known <= 800; known++) await announce(get, 1);
  assert.equal(said.length, 4);

  // The phone closed the app during the run: the old kilometres are not said again.
  on = true;
  const later = createAnnouncer((t) => said.push(t), async () => true);
  known = 500;
  await later(get, 1);
  assert.equal(said.length, 4);
  assert.equal(sayKilometre([300_000, 330_000]), '2 kilometres. The last one took 5 minutes 30. Average 5 minutes 15.');
});

// Muscles

test('every exercise with sets says which muscles it trains', () => {
  // These work the whole body a little, or only the hands.
  const spread = ['full', 'grip', 'climb'];
  for (const e of LIBRARY) if (toDrill(e).log && ['lift', 'small', 'body'].includes(e.kind) && !spread.includes(e.pattern)) assert.ok(musclesOf(e), e.id);
});

test('helpers count half, and only the last 7 days count', () => {
  const week = muscleWeek([...Array(4).fill({ name: 'Bench press', day: DAY }), { name: 'Bench press', day: addDays(DAY, -7) }, { name: 'My own thing', day: DAY }], DAY);
  assert.equal(week.sets.chest, 4);
  assert.equal(week.sets.triceps, 2);
  assert.equal(week.sets.quads, 0);
  assert.deepEqual(week.unknown, ['My own thing']);
  assert.equal(week.total, 5);
  assert.deepEqual([0, 0.5, 5, 9.5, 10].map(levelOf), [0, 1, 2, 2, 3]);
});

test('only routines without sets can be played', () => {
  for (const key of ['armor', 'desk', 'flow'] as const) assert.equal(SESSIONS[key].saveAs, null);
});

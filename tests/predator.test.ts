import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, weekOf } from '../src/lib/dates.ts';
import * as store from '../src/lib/db.ts';
import { ARMOR, CARE, DRILLS, SESSIONS, type SessionKey } from '../src/lib/drills.ts';
import { AREAS, painAdvice, type CheckIn } from '../src/lib/pain.ts';
import { buildSession, DAY_COUNTS, isLowDay, liftHint, longRunMinutes, planWeek, weekInfo, WEEKS, type Focus } from '../src/lib/plan.ts';
import * as predator from '../src/lib/predator-db.ts';
import { findTest, predatorScore, QUALITIES, scoreOf, TESTS, testsOf, type Quality, type ScoreInput } from '../src/lib/qualities.ts';
import { openTestDb } from './helpers.ts';

const DAY = '2026-12-26'; // a Saturday
const ago = (n: number) => addDays(DAY, -n);
const checkIn = (day: string, pains: CheckIn['pains'] = {}, energy = 7, sleep_hours: number | null = 7): CheckIn => ({ day, energy, sleep_hours, pains });
const input = (part: Partial<ScoreInput> = {}): ScoreInput => ({ sex: 'male', weightKg: 80, sets: [], runs: [], typed: [], checkIns: [], ...part });
const scoreFor = (quality: Quality, part: Partial<ScoreInput>) =>
  predatorScore(input(part), DAY).qualities.find((q) => q.quality === quality)!;
const near = (actual: number | null, expected: number) => assert.ok(actual !== null && Math.abs(actual - expected) < 0.01, `${actual} is not ${expected}`);

// Scores

test('nothing measured means no scores', () => {
  const s = predatorScore(input(), DAY);
  assert.equal(s.overall, null);
  assert.equal(s.measured, 0);
  assert.equal(s.qualities.length, 12);
});

test('every test runs from 0 to 100, also when less is better', () => {
  for (const t of TESTS) {
    for (const sex of ['male', 'female'] as const) {
      const [zero, hundred] = t.marks[sex];
      assert.equal(scoreOf(t, zero, sex), 0);
      assert.equal(scoreOf(t, hundred, sex), 100);
      near(scoreOf(t, (zero + hundred) / 2, sex), 50);
    }
    assert.equal(t.from === 'typed', t.range !== undefined);
  }
  assert.equal(scoreOf(findTest('tenk')!, 30, 'male'), 100);
});

test('every quality can be measured', () => {
  for (const q of QUALITIES) assert.ok(q === 'energy' || testsOf(q).length > 0, q);
});

test('strength comes from logged sets and bodyweight', () => {
  const sets = [{ name: 'Back squat', weight_kg: 108, reps: 1, day: ago(3) }];
  near(scoreFor('strength', { sets }).score, 50); // 1.35 times bodyweight, halfway from 0.5 to 2.2
  assert.equal(scoreFor('strength', { sets, weightKg: null }).score, null);
  assert.equal(scoreFor('strength', { sets: [{ ...sets[0], day: ago(90) }] }).score, null);
});

test('a typed test uses the newest result, even a worse one', () => {
  const typed = [{ test: 'broad', day: ago(30), value: 250 }, { test: 'broad', day: ago(2), value: 190 }];
  near(scoreFor('explosiveness', { typed }).score, 50);
});

test('a sprint time becomes a speed', () => {
  const part = scoreFor('speed', { typed: [{ test: 'sprint', day: DAY, value: 4 }] }).parts[0];
  near(part.value, 27);
});

test('only runs of 5 km or more predict a 10 km time', () => {
  const parts = scoreFor('endurance', { runs: [{ minutes: 12, distance_km: 3, day: DAY }, { minutes: 50, distance_km: 10, day: DAY }] }).parts;
  assert.deepEqual(parts.map((p) => p.value), [10, 50]);
});

test('pain caps the score, however strong the area is', () => {
  const typed = [{ test: 'sideplank', day: DAY, value: 120 }];
  const checkIns = [0, 1, 2].map((n) => checkIn(ago(n), { back: 6 }));
  near(scoreFor('back', { typed, checkIns }).score, 40);
  near(scoreFor('back', { typed, checkIns: checkIns.map((c) => ({ ...c, pains: {} })) }).score, 100);
  assert.equal(scoreFor('back', { typed }).score, null);
  assert.equal(scoreFor('back', { typed, checkIns: checkIns.slice(1) }).score, null);
});

test('energy needs three check-ins, and old ones do not count', () => {
  const checkIns = [0, 1, 2].map((n) => checkIn(ago(n), {}, 8, 7));
  near(scoreFor('energy', { checkIns }).score, 90);
  assert.equal(scoreFor('energy', { checkIns: checkIns.map((c) => ({ ...c, day: addDays(c.day, -7) })) }).score, null);
});

test('one overall score needs six measured qualities', () => {
  const checkIns = [0, 1, 2].map((n) => checkIn(ago(n)));
  const typed = [{ test: 'broad', day: DAY, value: 250 }];
  assert.equal(predatorScore(input({ checkIns, typed }), DAY).overall, null);
  const more = predatorScore(input({ checkIns, typed: [...typed, { test: 'cooper', day: DAY, value: 3200 }] }), DAY);
  assert.equal(more.measured, 6);
  assert.ok(more.overall! > 90);
});

// Pain

test('strong, growing and lasting pain all point to a professional', () => {
  assert.equal(painAdvice('knee', [checkIn(DAY, { knee: 7 })], DAY), 'high');
  assert.equal(painAdvice('knee', [checkIn(DAY, { knee: 3 })], DAY), null);
  const worse = [checkIn(ago(9), { knee: 1 }), checkIn(ago(8), { knee: 1 }), checkIn(ago(1), { knee: 3 }), checkIn(DAY, { knee: 4 })];
  assert.equal(painAdvice('knee', worse, DAY), 'worse');
  const lasting = [21, 15, 9, 3, 0].map((n) => checkIn(ago(n), { neck: 2 }));
  assert.equal(painAdvice('neck', lasting, DAY), 'lasting');
  assert.equal(painAdvice('neck', [...lasting, checkIn(ago(5))], DAY), null);
  assert.equal(painAdvice('neck', [...lasting.slice(0, -1), checkIn(DAY)], DAY), null);
});

test('a sore area takes everything that loads it out of every session', () => {
  for (const area of AREAS) {
    for (const key of Object.keys(SESSIONS) as SessionKey[]) {
      for (const place of ['gym', 'home'] as const) {
        const { drills } = buildSession(key, DAY, { place, checkIn: checkIn(DAY, { [area]: 4 }), easyWeek: false, recentRuns: [] });
        assert.ok(drills.every((d) => !d.loads.includes(area)), `${key} ${area}`);
      }
    }
  }
});

// Plan

const plan = { start_day: DAY, days: 4, place: 'gym' } as const;

test('every week has the chosen days, and speed never follows tired legs', () => {
  for (const focus of Object.keys(WEEKS) as Focus[]) {
    for (const count of DAY_COUNTS) {
      const week = WEEKS[focus][count];
      assert.equal(week.length, 7);
      assert.equal(week.replaceAll('.', '').length, count, `${focus} ${count}`);
      assert.doesNotMatch(week + week, /[LN]S/);
    }
  }
});

test('all twelve qualities get trained within one round, for any number of days', () => {
  const daily = Object.keys(ARMOR);
  for (const count of DAY_COUNTS) {
    const trained = new Set<string>([...daily, 'energy']);
    for (let w = 0; w < 12; w++) {
      for (const d of planWeek({ ...plan, days: count }, addDays(DAY, w * 7))) {
        if (d.session) SESSIONS[d.session].trains.forEach((q) => trained.add(q));
      }
    }
    assert.deepEqual(QUALITIES.filter((q) => !trained.has(q)), [], `${count} days`);
  }
});

test('blocks take turns, and every fourth week is easy', () => {
  const start = weekOf(DAY)[0];
  const monday = { ...plan, start_day: start };
  assert.deepEqual(weekInfo(monday, start), { focus: 'strength', week: 1, easy: false });
  assert.deepEqual(weekInfo(monday, addDays(start, 27)), { focus: 'strength', week: 4, easy: true });
  assert.equal(weekInfo(monday, addDays(start, 28)).focus, 'power');
  assert.equal(weekInfo(monday, addDays(start, 84)).focus, 'strength');
});

test('starting at the end of a week does not cost a week', () => {
  assert.equal(weekInfo(plan, DAY).week, 1);
  assert.equal(weekInfo(plan, addDays(DAY, 7)).week, 1);
  assert.equal(weekInfo(plan, addDays(DAY, 14)).week, 2);
});

test('all exercises named in sessions, armor and care exist', () => {
  const ids = [...Object.values(SESSIONS).flatMap((s) => s.drills), ...Object.values(ARMOR).flat(), ...Object.values(CARE).flat()];
  ids.push(...Object.values(DRILLS).flatMap((d) => [d.home, d.everyOther].filter((id) => id !== undefined)));
  assert.deepEqual(ids.filter((id) => !DRILLS[id]), []);
});

test('armor has five exercises and changes from day to day', () => {
  const on = (day: string) => buildSession('armor', day, { place: 'home', checkIn: null, easyWeek: false, recentRuns: [] }).drills.map((d) => d.id);
  assert.equal(on(DAY).length, 5);
  assert.notDeepEqual(on(DAY), on(addDays(DAY, 1)));
});

test('the deadlift comes back every other week', () => {
  const has = (day: string) =>
    buildSession('lower', day, { place: 'gym', checkIn: null, easyWeek: false, recentRuns: [] }).drills.some((d) => d.id === 'deadlift');
  const [monday] = weekOf(DAY);
  assert.notEqual(has(monday), has(addDays(monday, 7)));
  assert.equal(has(monday), has(addDays(monday, 6)));
});

test('a low battery or an easy week means fewer sets', () => {
  assert.equal(isLowDay(checkIn(DAY, {}, 3)), true);
  assert.equal(isLowDay(checkIn(DAY, {}, 8, 4)), true);
  assert.equal(isLowDay(checkIn(DAY)), false);
  const squat = (easyWeek: boolean) =>
    buildSession('lower', DAY, { place: 'gym', checkIn: null, easyWeek, recentRuns: [] }).drills.find((d) => d.id === 'squat')!.dose;
  assert.deepEqual([squat(false), squat(true)], [{ sets: 3, each: '5 reps' }, { sets: 2, each: '5 reps' }]);
});

test('the long run grows by a tenth at most', () => {
  assert.equal(longRunMinutes([], false), 20);
  assert.equal(longRunMinutes([30, 50], false), 55);
  assert.equal(longRunMinutes([50], true), 35);
  assert.equal(longRunMinutes([200], false), 120);
});

test('weight goes up only after every set reached the goal', () => {
  const sets = (reps: number[]) => reps.map((r) => ({ workout_id: 1, name: 'Back squat', weight_kg: 80, reps: r }));
  assert.equal(liftHint(sets([5, 5, 5]), 'back squat', 5, 3)!.next, 82.5);
  assert.equal(liftHint(sets([5, 5, 4]), 'back squat', 5, 3)!.next, 80);
  assert.equal(liftHint(sets([5, 5]), 'back squat', 5, 3)!.next, 80);
  assert.equal(liftHint([], 'back squat', 5, 3), null);
});

// Storage

async function filled() {
  const db = await openTestDb();
  await store.saveProfile(db, { birth_year: 1996, sex: 'male', height_cm: 180, movement: 'low', goal: 'keep' });
  await predator.saveCheckIn(db, checkIn(DAY, { knee: 5, neck: 2 }));
  await predator.addResult(db, { day: DAY, test: 'broad', value: 220 });
  await predator.savePlan(db, plan);
  const workout = await store.startWorkout(db, 'gym', DAY, 1);
  await predator.tickSession(db, DAY, 'lower', { workout_id: workout });
  await predator.tickSession(db, DAY, 'armor');
  return { db, workout };
}

test('saving a check-in again replaces the pains', async () => {
  const { db } = await filled();
  await predator.saveCheckIn(db, checkIn(DAY, { back: 3 }, 5, null));
  assert.deepEqual(await predator.listCheckIns(db), [checkIn(DAY, { back: 3 }, 5, null)]);
});

test('a planned workout is done when it is finished, and undone when deleted', async () => {
  const { db, workout } = await filled();
  const done = async () => (await predator.listTicks(db, DAY)).filter((t) => t.done).map((t) => t.session);
  assert.deepEqual(await done(), ['armor']);
  await store.finishWorkout(db, workout, 50, 'hard');
  assert.deepEqual((await done()).sort(), ['armor', 'lower']);
  await store.deleteWorkout(db, workout);
  assert.deepEqual(await done(), ['armor']);
});

test('check-ins, tests and the plan are in the backup', async () => {
  const text = await store.exportBackup((await filled()).db);
  const fresh = await openTestDb();
  await store.restoreBackup(fresh, store.readBackup(text));
  assert.equal(await store.exportBackup(fresh), text);
});

const NEW_TABLES = ['plan_done', 'plan_settings', 'test_results', 'pains', 'checkins'];

test('the version on the phone now keeps its whole diary', async () => {
  for (const version of [3, 5]) {
    const { db } = await filled();
    await store.addActivity(db, { day: DAY, kind: 'run', minutes: 30, effort: 'easy', distance_km: 5 });
    await store.saveMeasurement(db, { day: DAY, weight_kg: 80, waist_cm: null, chest_cm: null, arm_cm: null, thigh_cm: null });
    await db.execAsync(`${NEW_TABLES.map((t) => `DROP TABLE ${t};`).join('')} PRAGMA user_version = ${version};`);
    await store.migrate(db);
    assert.equal((await store.listActivities(db)).length, 1);
    assert.equal((await store.listWeighIns(db)).length, 1);
    assert.equal((await store.listDiary(db, 10)).length, 2);
    assert.deepEqual(await predator.listCheckIns(db), []);
    const after = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
    assert.equal(after!.user_version, Math.max(4, version));
  }
});

test('a backup from before this part still restores', async () => {
  const old = JSON.parse(await store.exportBackup((await filled()).db));
  old.version = 3;
  for (const name of NEW_TABLES) delete old.tables[name];
  const { db } = await filled();
  await store.restoreBackup(db, store.readBackup(JSON.stringify(old)));
  assert.equal((await store.listDiary(db, 10)).length, 1);
  assert.deepEqual(await predator.listResults(db), []);
});

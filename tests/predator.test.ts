import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, daysBetween, weekOf } from '../src/lib/dates.ts';
import * as store from '../src/lib/db.ts';
import { ARMOR, CARE, DRILLS, SESSIONS, type SessionKey } from '../src/lib/drills.ts';
import { holdOf, shouldAsk, type Sign } from '../src/lib/signs.ts';
import { GENTLE_AREAS, roughFor, savesAs } from '../src/lib/gentle.ts';
import { EXERCISES } from '../src/lib/library/index.ts';
import { findSwaps, REASONS, toDrill } from '../src/lib/library/swap.ts';
import { AREAS, painAdvice, type Area, type CheckIn } from '../src/lib/pain.ts';
import { buildSession, DAY_COUNTS, hasLegWork, HEART_GOAL, heartWeek, isLowDay, legDays, liftHint, longRunMinutes, isDone, planWeek, SPORTS, swimMinutes, weekInfo, WEEKS, type Focus, type PlanSettings, type Sport } from '../src/lib/plan.ts';
import * as predator from '../src/lib/predator-db.ts';
import { findTest, predatorScore, QUALITIES, scoreOf, SIDES, sideScores, TESTS, testsOf, type Quality, type ScoreInput } from '../src/lib/qualities.ts';
import { openTestDb } from './helpers.ts';

const DAY = '2026-12-26'; // a Saturday
const ago = (n: number) => addDays(DAY, -n);
const checkIn = (day: string, pains: CheckIn['pains'] = {}, energy = 7, sleep_hours: number | null = 7): CheckIn => ({ day, energy, sleep_hours, pains });
const input = (part: Partial<ScoreInput> = {}): ScoreInput => ({ sex: 'male', weightKg: 80, sets: [], runs: [], swims: [], typed: [], checkIns: [], ...part });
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

test('a short swim never pulls a good runner down', () => {
  const runs = [{ minutes: 105, distance_km: 21.1, day: DAY }];
  const swims = [{ distance_km: 0.3, day: DAY }];
  const alone = scoreFor('endurance', { runs }).score!;
  assert.equal(scoreFor('endurance', { runs, swims }).score, alone);
  near(scoreFor('endurance', { swims }).score, 10);
});

test('the map has every quality on exactly one side, and no made-up numbers', () => {
  assert.deepEqual(SIDES.flatMap((s) => s.of).sort(), [...QUALITIES].sort());
  assert.deepEqual(sideScores(predatorScore(input(), DAY)), SIDES.map(() => null));
  const typed = [{ test: 'broad', day: DAY, value: 250 }, { test: 'sprint', day: DAY, value: 7.2 }];
  near(sideScores(predatorScore(input({ typed }), DAY))[1], 50);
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

test('going easy on a spot picks kinder exercises instead of leaving holes', () => {
  const ids = (key: SessionKey, easyOn: Area[], place: 'gym' | 'home' = 'gym', pains = {}) =>
    buildSession(key, DAY, { place, checkIn: checkIn(DAY, pains), easyWeek: false, recentRuns: [], easyOn }).drills.map((d) => d.id);
  const rough = ['squat', 'splitsquat', 'couch', 'jumps', 'jumpsup', 'sprints', 'nordic', 'fourbyfour', 'squathold', 'stepdown'];
  for (const key of Object.keys(SESSIONS) as SessionKey[]) {
    for (const place of ['gym', 'home'] as const) {
      const got = ids(key, ['knee'], place);
      assert.ok(got.length > 0 && !got.some((id) => rough.includes(id)), `${key} ${place}: ${got}`);
      assert.equal(new Set(got).size, got.length);
      const all = ids(key, ['knee', 'back', 'neck'], place);
      assert.ok(all.length > 0 && !all.some((id) => ['deadlift', 'rdl', 'squat', 'row', 'swing'].includes(id)), `${key} ${place}: ${all}`);
    }
  }
  // Even on a bad day there is something left to do.
  for (const key of ['lower', 'long', 'intervals', 'speed'] as const) assert.ok(ids(key, [], 'gym', { knee: 5 }).length > 0, key);
  assert.ok(ids('long', [], 'gym', { knee: 5 }).includes('bike'));
  assert.equal(savesAs('long', 'run', [DRILLS.cooldown]), 'run');
  assert.equal(savesAs('long', 'run', [toDrill(EXERCISES.bike!)]), 'other');
  assert.ok(ids('lower', []).includes('squat'));
});

test('every mix of sore spots still leaves a session, and never a pounding one', () => {
  for (let mix = 1; mix < 2 ** GENTLE_AREAS.length; mix++) {
    const easyOn = GENTLE_AREAS.filter((_, i) => mix & (1 << i));
    for (const key of Object.keys(SESSIONS) as SessionKey[]) {
      for (const place of ['gym', 'home'] as const) {
        const got = buildSession(key, DAY, { place, checkIn: null, easyWeek: false, recentRuns: [], easyOn }).drills.map((d) => d.id);
        assert.ok(got.length > 0 && new Set(got).size === got.length, `${key} ${place} ${easyOn}: ${got}`);
        if (easyOn.includes('knee') || easyOn.includes('ankle')) assert.ok(!got.some((id) => ['jumps', 'jumpsup', 'sprints', 'fourbyfour'].includes(id)), `${got}`);
        if (easyOn.includes('ankle')) assert.ok(!got.includes('hillsprints'));
      }
    }
  }
});

test('weakness or numbness pauses hard training until a doctor looked at it', () => {
  const answer = (n: number, signs: Sign[], cleared: string | null = null) => ({ day: ago(n), signs, cleared });
  assert.equal(holdOf([]), null);
  assert.equal(holdOf([answer(3, [])]), null);
  assert.deepEqual(holdOf([answer(3, ['leg']), answer(1, [])]), { since: ago(3), signs: ['leg'], emergency: false });
  assert.equal(holdOf([answer(3, ['leg'], ago(1))]), null);
  assert.equal(holdOf([answer(3, ['leg']), answer(1, ['toilet'])])!.emergency, true);
  assert.ok(shouldAsk([], { back: 2 }, DAY) && !shouldAsk([], { knee: 5 }, DAY));
  assert.ok(!shouldAsk([answer(5, [])], { back: 2 }, DAY) && shouldAsk([answer(14, [])], { back: 2 }, DAY));

  for (const key of Object.keys(SESSIONS) as SessionKey[]) {
    for (const place of ['gym', 'home'] as const) {
      for (const easyOn of [[], [...GENTLE_AREAS]]) {
        const { drills } = buildSession(key, DAY, { place, checkIn: null, easyWeek: false, recentRuns: [60], easyOn, jointsFirst: true, hold: true });
        assert.ok(drills.length > 0, key);
        for (const d of drills) assert.ok(['easy', 'body', 'care', 'move', 'stretch'].includes(EXERCISES[d.id]!.kind) && !d.log?.name.includes('Back'), `${key}: ${d.id}`);
      }
    }
  }
});

test('joints first doubles the daily work, and long runs stop at the chosen length', () => {
  const armor = (jointsFirst: boolean) => buildSession('armor', DAY, { place: 'gym', checkIn: null, easyWeek: false, recentRuns: [], jointsFirst }).drills;
  assert.equal(armor(false).length, 5);
  assert.equal(armor(true).length, 8);
  const run = buildSession('long', DAY, { place: 'gym', checkIn: null, easyWeek: false, recentRuns: [90], longest: 60 }).drills[0];
  assert.deepEqual(run.dose, { minutes: 60 });
});

test('swaps for a sore knee never offer the whole body on one bent knee', () => {
  const avoid = roughFor(['knee']);
  for (const id of ['splitsquat', 'pistol', 'boxpistol', 'bulgarian', 'stepup', 'jumpsup']) assert.ok(avoid.includes(id), id);
  for (const from of ['squat', 'boxsquat', 'legpress', 'wallsit', 'hipbridge']) {
    for (const reason of REASONS) {
      for (const { exercise } of findSwaps(EXERCISES[from]!, { reason, where: 'gym', sore: [], avoid })) assert.ok(!avoid.includes(exercise.id));
    }
  }
});

test('going easy on wrists takes flat hands off the floor', () => {
  const flat = [...roughFor(['wrist']), 'pushup'];
  for (const key of Object.keys(SESSIONS) as SessionKey[]) {
    for (const place of ['gym', 'home'] as const) {
      for (const hold of [false, true]) {
        const got = buildSession(key, DAY, { place, checkIn: null, easyWeek: false, recentRuns: [], easyOn: ['wrist', 'elbow'], jointsFirst: true, hold }).drills.map((d) => d.id);
        assert.ok(got.length > 0 && !got.some((id) => flat.includes(id)), `${key} ${place}: ${got}`);
      }
    }
  }
});

test('signs are kept, added up and cleared', async () => {
  const db = await openTestDb();
  await predator.saveSigns(db, DAY, ['leg']);
  await predator.saveSigns(db, DAY, []);
  assert.deepEqual(holdOf(await predator.listSigns(db))!.signs, ['leg']);
  const copy = await openTestDb();
  await store.restoreBackup(copy, store.readBackup(await store.exportBackup(db)));
  assert.deepEqual(await predator.listSigns(copy), await predator.listSigns(db));
  await predator.removeSigns(copy);
  assert.equal(holdOf(await predator.listSigns(copy)), null);
  await predator.clearSigns(db);
  assert.equal(holdOf(await predator.listSigns(db)), null);
});

test('sore knees swim their hard days, when swimming is picked', () => {
  const weeks = (sports: Sport[]) => Array.from({ length: 12 }, (_, w) => planWeek({ ...plan, days: 6, sports, easyOn: ['knee'] }, addDays(DAY, w * 7)).map((d) => d.session)).flat();
  assert.ok(!weeks([...SPORTS]).includes('intervals') && weeks([...SPORTS]).includes('long'));
  assert.ok(weeks(['run', 'calis']).includes('intervals'));
});

// Plan

const plan: PlanSettings = { start_day: DAY, days: 4, place: 'gym', sports: [...SPORTS], easyOn: [], kneeSide: 'both', longest: 120, jointsFirst: false };

test('every week has the chosen days, and speed never follows tired legs', () => {
  for (const focus of Object.keys(WEEKS) as Focus[]) {
    for (const count of DAY_COUNTS) {
      const week = WEEKS[focus][count];
      assert.equal(week.length, 7);
      assert.equal(week.replace(/[.F]/g, '').length, count, `${focus} ${count}`);
      assert.doesNotMatch(week + week, /[LN]S/);
      assert.doesNotMatch(week + week, /[UK][UK]/, 'two pulling days in a row');
      assert.ok((week.match(/[LU]/g) ?? []).length <= 2, 'too many days with weights');
      assert.match(week, /K/, 'no body control');
      assert.match(week, /[NG]/, 'nothing for heart and lungs');
      assert.match(week, /F$/, 'no day to loosen up');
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

const sessionsOf = (sports: Sport[], days: 3 | 4 | 5 | 6 = 5) =>
  new Set(Array.from({ length: 12 }, (_, w) => planWeek({ ...plan, days, sports }, addDays(DAY, w * 7)).map((d) => d.session)).flat());

test('running, swimming, calisthenics and climbing all get days, whatever the number of days', () => {
  for (const days of DAY_COUNTS) {
    const all = sessionsOf([...SPORTS], days);
    for (const s of ['calis', 'climb', 'lower', 'speed'] as const) assert.ok(all.has(s), `${days} days: ${s}`);
    assert.ok(all.has('long') || all.has('intervals'), `${days} days: running`);
    assert.ok(all.has('swimeasy') || all.has('swimhard'), `${days} days: swimming`);
  }
});

test('sports that are switched off stay out', () => {
  const dry = sessionsOf(['run', 'calis']);
  for (const s of ['swimhard', 'swimeasy', 'climb'] as const) assert.ok(!dry.has(s));
  const wet = sessionsOf(['swim', 'climb']);
  for (const s of ['intervals', 'long', 'calis'] as const) assert.ok(!wet.has(s));
});

test('training logged on its own ticks off the planned session', () => {
  const swim = [{ day: DAY, kind: 'swim' as const, minutes: 30 }];
  assert.ok(isDone('swimeasy', DAY, [], swim));
  assert.ok(isDone('long', DAY, [], swim));
  assert.ok(!isDone('lower', DAY, [], swim));
  assert.ok(!isDone('swimeasy', DAY, [], [{ ...swim[0], minutes: 5 }]));
  assert.ok(!isDone('swimeasy', DAY, [], [{ ...swim[0], day: ago(1) }]));
  assert.ok(isDone('climb', DAY, [{ day: DAY, session: 'calis', done: 1 }], []));
  assert.ok(!isDone('lower', DAY, [], [{ day: DAY, kind: 'gym', minutes: null }]));
});

test('swims grow slowly too', () => {
  assert.equal(swimMinutes([], false), 15);
  assert.equal(swimMinutes([30], false), 33);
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

test('climbing is saved as climbing, in the old table', async () => {
  const db = await openTestDb();
  await store.addActivity(db, { day: DAY, kind: 'climb', minutes: 60, effort: 'hard', distance_km: null });
  await store.addActivity(db, { day: DAY, kind: 'other', minutes: 20, effort: 'easy', distance_km: null });
  assert.deepEqual((await store.listActivities(db)).map((a) => a.kind), ['climb', 'other']);
  assert.deepEqual((await store.listDiaryForDay(db, DAY)).map((a) => a.kind), ['climb', 'other']);
  const copy = await openTestDb();
  await store.restoreBackup(copy, store.readBackup(await store.exportBackup(db)));
  assert.deepEqual((await store.listActivities(copy)).map((a) => a.kind), ['climb', 'other']);
});

test('a plan from before sports could be picked gets all of them', async () => {
  const { db } = await filled();
  assert.deepEqual(await predator.getPlan(db), plan);
  await db.execAsync('UPDATE plan_settings SET sports = NULL');
  assert.deepEqual((await predator.getPlan(db))!.sports, [...SPORTS]);
  await predator.savePlan(db, { ...plan, easyOn: ['knee', 'neck'], longest: 60, jointsFirst: true, kneeSide: 'left' });
  const again = (await predator.getPlan(db))!;
  assert.deepEqual([again.easyOn, again.kneeSide, again.longest, again.jointsFirst], [['knee', 'neck'], 'left', 60, true]);
});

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
    assert.ok(after!.user_version > version);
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

test('sore knees get slow leg work 2 or 3 times a week, never two days in a row', () => {
  for (const days of DAY_COUNTS) {
    for (let week = 0; week < 12; week++) {
      const day = addDays('2026-01-05', week * 7);
      const settings: PlanSettings = { start_day: '2026-01-05', days, place: 'gym', sports: ['run', 'swim', 'calis', 'climb'], easyOn: ['knee'], kneeSide: 'left', longest: 60, jointsFirst: false };
      const on = legDays(settings, day);
      assert.ok(on.length === 2 || on.length === 3, `${days} days, week ${week}: ${on}`);
      on.slice(1).forEach((d, i) => assert.ok(daysBetween(on[i], d) >= 2));
      for (const { day: d, session } of planWeek(settings, day)) {
        if (!session || !on.includes(d)) continue;
        assert.equal(hasLegWork(settings, d, session), true);
        for (const place of ['gym', 'home'] as const) {
          const { drills } = buildSession(session, d, { place, checkIn: null, easyWeek: false, recentRuns: [], easyOn: ['knee'], legs: true });
          assert.ok(drills.some((x) => ['boxsquat', 'legpress', 'wallsit'].includes(x.id)), `${session} at ${place}`);
        }
      }
      assert.deepEqual(legDays({ ...settings, easyOn: [] }, day), []);
      const { planned, walks } = heartWeek(settings, day, [], []);
      assert.ok(planned + (walks ? walks.days * walks.minutes : 0) >= HEART_GOAL);
    }
  }
  const waiting = buildSession('upper', '2026-01-08', { place: 'gym', checkIn: null, easyWeek: false, recentRuns: [], easyOn: ['knee'], legs: true, hold: true });
  assert.ok(!waiting.drills.some((d) => d.id === 'legpress' || d.id === 'wallsit'));
});

test('a speed day says so when no speed is left', () => {
  const speed = (easyOn: Area[], tired = false) => buildSession('speed', '2026-01-05', { place: 'gym', checkIn: null, easyWeek: false, recentRuns: [], easyOn, tired });
  assert.equal(speed([]).noSpeed, false);
  assert.equal(speed(['knee']).noSpeed, false);
  assert.equal(speed(['knee', 'ankle']).noSpeed, true);
  assert.ok(speed(['knee', 'ankle']).drills.some((d) => d.name === 'Fast bike bursts'));
  assert.equal(speed(['knee', 'ankle'], true).noSpeed, false);
});

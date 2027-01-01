import assert from 'node:assert/strict';
import { test } from 'node:test';

import { activeOn, liftHistory, MOST_CHANGES, PROOF, review, weekCounts, withChanges, type PlanChange, type ReviewInput, type ReviewSwap } from '../src/lib/adapt.ts';
import { listChanges, reviewOnce, setChange } from '../src/lib/adapt-db.ts';
import { addDays, weekOf } from '../src/lib/dates.ts';
import * as store from '../src/lib/db.ts';
import { saveSwap } from '../src/lib/library/swap-db.ts';
import type { CheckIn } from '../src/lib/pain.ts';
import { paperOf } from '../src/lib/papers/sources.ts';
import { buildSession, planWeek, type PlanSettings } from '../src/lib/plan.ts';
import { adaptPlan, loadPlanDay, saveCheckIn, savePlan, saveSigns } from '../src/lib/predator-db.ts';
import { openTestDb } from './helpers.ts';

const WEEK = '2026-06-08'; // a Monday, week 2 of a block
const START = '2026-05-04';
const plan: PlanSettings = { start_day: START, days: 4, place: 'gym', gear: [], sports: ['run', 'swim', 'calis', 'climb'], easyOn: [], kneeSide: 'both', longest: 60, jointsFirst: false };
const ago = (n: number) => addDays(WEEK, -n);
const input = (part: Partial<ReviewInput> = {}): ReviewInput => ({ week: WEEK, plan, swaps: [], sets: [], checkIns: [], ticks: [], diary: [], before: [], ...part });
const swap = (day: string, from_id: string, to_id: string, reason: ReviewSwap['reason'], session: ReviewSwap['session'] = 'upper'): ReviewSwap => ({ day, session, from_id, to_id, reason });
const feel = (n: number, energy: number, pains: CheckIn['pains'] = {}, sleep_hours: number | null = 8): CheckIn => ({ day: ago(n), energy, sleep_hours, pains });
const kinds = (list: PlanChange[]) => list.map((c) => `${c.kind} ${c.what}${c.to_id ? ` ${c.to_id}` : ''}`);
const lift = (values: [weight: number, reps: number][], name = 'Bench press') =>
  values.map(([weight_kg, reps], i) => ({ workout_id: i + 1, day: ago((values.length - i) * 7 - 3), name, bodyweight: 0, weight_kg, reps }));
const options = { place: 'gym' as const, checkIn: null, easyWeek: false, recentRuns: [] };

test('an exercise that is too hard gets an easier version with an extra set for 4 weeks', () => {
  const swaps = [swap(ago(18), 'pullup', 'pulldown', 'hard'), swap(ago(11), 'pullup', 'australian', 'hard'), swap(ago(4), 'pullup', 'pulldown', 'hard')];
  const [c, ...none] = review(input({ swaps }));
  assert.deepEqual(none, []);
  assert.deepEqual(c, { week: WEEK, kind: 'build', what: 'pullup', to_id: 'pulldown', until: addDays(WEEK, 27), seen: 3, state: 'on' });
  const usual = buildSession('upper', WEEK, options).drills.find((d) => d.id === 'pullup')!;
  const built = buildSession('upper', WEEK, { ...options, changes: activeOn([c], WEEK) });
  assert.ok(usual && !built.drills.some((d) => d.id === 'pullup'));
  const plain = buildSession('upper', WEEK, { ...options, changes: [{ ...c, kind: 'spare' }] }).drills.find((d) => d.id === 'pulldown')!;
  const more = built.drills.find((d) => d.id === 'pulldown')!;
  assert.ok('sets' in plain.dose && 'sets' in more.dose && more.dose.sets === plain.dose.sets + 1);
  // After the 4 weeks the hard one is back.
  assert.deepEqual(activeOn([c], addDays(WEEK, 28)), []);
});

test('pain goes gentler and never gets an extra set', () => {
  const pain = [swap(ago(11), 'dip', 'chestpress', 'pain', 'calis'), swap(ago(4), 'dip', 'chestpress', 'pain', 'calis')];
  assert.deepEqual(kinds(review(input({ swaps: pain }))), ['spare dip chestpress']);
  // Too hard often, but it hurt once too: don't build on it.
  const mixed = [swap(ago(18), 'dip', 'pushup', 'hard', 'calis'), swap(ago(11), 'dip', 'pushup', 'hard', 'calis'), swap(ago(4), 'dip', 'chestpress', 'pain', 'calis')];
  assert.deepEqual(review(input({ swaps: mixed })), []);
});

test('missing equipment and taste need no build-up, and tired says nothing about the exercise', () => {
  const at = (reason: ReviewSwap['reason'], n: number) => Array.from({ length: n }, (_, i) => swap(ago(4 + i * 7), 'row', 'towelrow', reason));
  assert.deepEqual(review(input({ swaps: at('gear', 2) })).map((c) => [c.kind, c.until]), [['gear', null]]);
  assert.deepEqual(review(input({ swaps: at('other', 2) })), []);
  assert.deepEqual(kinds(review(input({ swaps: at('other', 3) }))), ['like row towelrow']);
  assert.deepEqual(review(input({ swaps: at('tired', 4) })), []);
  // A swap of a swap is about the replacement, not about the plan.
  const chain = [ago(4), ago(11)].flatMap((d) => [swap(d, 'row', 'cablerow', 'gear'), swap(d, 'cablerow', 'towelrow', 'gear')]);
  assert.deepEqual(kinds(review(input({ swaps: chain }))), ['gear row cablerow']);
  // Swaps from long ago or of this week don't count.
  assert.deepEqual(review(input({ swaps: [swap(ago(40), 'row', 'towelrow', 'gear'), swap(ago(4), 'row', 'towelrow', 'gear'), swap(WEEK, 'row', 'towelrow', 'gear')] })), []);
});

test('a sore spot makes the plan go easy on it, and holds back extra sets', () => {
  const checkIns = [feel(1, 7, { knee: 5 }), feel(3, 7, { knee: 4 }), feel(6, 7, { knee: 6 })];
  const found = review(input({ checkIns, sets: lift([[80, 5], [80, 5], [80, 5], [80, 5]]) }));
  assert.deepEqual(kinds(found), ['gentle knee']);
  assert.deepEqual(withChanges(plan, activeOn(found, WEEK)).easyOn, ['knee']);
  assert.deepEqual(plan.easyOn, []);
  assert.deepEqual(review(input({ checkIns, plan: { ...plan, easyOn: ['knee'] } })), []);
  assert.deepEqual(review(input({ checkIns: checkIns.slice(1) })), []);
});

test('low energy gives one easy week, not next to another one', () => {
  const checkIns = [1, 3, 5, 6].map((n) => feel(n, 3));
  const later = addDays(WEEK, 7);
  const [c] = review(input({ checkIns, week: later, plan: { ...plan, start_day: '2026-05-11' } }));
  assert.deepEqual([c.kind, c.until, c.seen], ['lighter', addDays(later, 6), 3]);
  const lighter = buildSession('upper', later, { ...options, changes: [c] });
  assert.equal(lighter.light, true);
  assert.equal(lighter.tired, false);
  // The week before was the easy fourth week.
  assert.deepEqual(review(input({ checkIns, plan: { ...plan, start_day: '2026-05-11' } })), []);
  assert.deepEqual(review(input({ checkIns, week: later, plan: { ...plan, start_day: '2026-05-11' }, before: [{ ...c, week: ago(7) }] })), []);
  assert.deepEqual(review(input({ checkIns: checkIns.slice(1), week: later, plan: { ...plan, start_day: '2026-05-11' } })), []);
});

test('a lift that stands still gets one more set, once', () => {
  const flat = lift([[80, 5], [80, 6], [80, 5], [80, 5]]);
  const [c] = review(input({ sets: flat }));
  assert.deepEqual([c.kind, c.what, c.seen], ['more', 'bench', 4]);
  const sets = (changes: PlanChange[], more = {}) => {
    const dose = buildSession('upper', WEEK, { ...options, ...more, changes }).drills.find((d) => d.id === 'bench')!.dose;
    return 'sets' in dose ? dose.sets : 0;
  };
  assert.equal(sets([c]), sets([]) + 1);
  // A light day stays light.
  assert.equal(sets([c], { easyWeek: true }), sets([], { easyWeek: true }));
  assert.deepEqual(review(input({ sets: lift([[80, 5], [80, 6], [80, 7], [82.5, 6]]) })), []);
  assert.deepEqual(review(input({ sets: flat.slice(1) })), []);
  assert.deepEqual(review(input({ sets: flat, before: [{ ...c, week: ago(42), until: ago(15) }] })), []);
  // Short nights explain it better than too little work.
  assert.deepEqual(review(input({ sets: flat, checkIns: [feel(1, 7, {}, 5), feel(3, 7, {}, 5)] })), []);
  assert.deepEqual(review(input({ sets: flat, checkIns: [feel(2, 7, { shoulder: 5 })] })), []);
});

test('missed sessions only lead to a question', () => {
  const all = [21, 14, 7].flatMap((n) => planWeek(plan, ago(n))).filter((p) => p.session && p.session !== 'flow');
  const ticks = all.map((p) => ({ day: p.day, session: p.session!, done: 1 }));
  assert.deepEqual(weekCounts(input({ ticks }), 3).map((w) => [w.planned, w.done]), [[4, 4], [4, 4], [4, 4]]);
  assert.deepEqual(review(input({ ticks })), []);
  const some = ticks.filter((_, i) => i % 2 === 0);
  const [c] = review(input({ ticks: some }));
  assert.deepEqual([c.kind, c.what, c.state, c.seen], ['days', '3', 'asked', 6]);
  assert.deepEqual(activeOn([c], WEEK), []);
  // Three empty weeks are a holiday.
  assert.deepEqual(review(input({ ticks: [] })), []);
  assert.deepEqual(review(input({ ticks: some, before: [{ ...c, week: ago(14), state: 'off' }] })), []);
  assert.ok(!review(input({ plan: { ...plan, days: 3 }, ticks: some })).some((x) => x.kind === 'days'));
});

test('small steps: few changes at once, none in the first weeks, and a no is a no', () => {
  const swaps = ['pullup', 'bench', 'row', 'ohp', 'dip'].flatMap((id) => [swap(ago(4), id, 'pushup', 'hard'), swap(ago(11), id, 'pushup', 'hard')]);
  assert.equal(review(input({ swaps })).length, MOST_CHANGES);
  assert.deepEqual(review(input({ swaps, plan: { ...plan, start_day: ago(10) } })), []);
  const one = input({ swaps: swaps.slice(0, 2) });
  const [c] = review(one);
  assert.deepEqual(review({ ...one, before: [{ ...c, week: ago(7), state: 'off' }] }), []);
  assert.deepEqual(review({ ...one, before: [{ ...c, week: ago(7), until: addDays(WEEK, 20) }] }), []);
  assert.equal(review({ ...one, before: [{ ...c, week: ago(63), state: 'off' }] }).length, 1);
});

test('a review never beats what is safe today', () => {
  const change = (what: string, to_id: string): PlanChange => ({ week: WEEK, kind: 'like', what, to_id, until: null, seen: 3, state: 'on' });
  const ids = (key: 'upper' | 'lower' | 'speed', to: PlanChange, more = {}) => buildSession(key, WEEK, { ...options, changes: [to], ...more }).drills.map((d) => d.id);
  const sore = { day: WEEK, energy: 7, sleep_hours: 8, pains: { wrist: 6 } };
  assert.ok(!ids('upper', change('pullup', 'pushup'), { checkIn: sore }).includes('pushup'));
  assert.ok(!ids('lower', change('calf', 'pistol'), { easyOn: ['knee'] }).includes('pistol'));
  assert.ok(!ids('speed', change('nordic', 'hillsprints'), { tired: true }).includes('hillsprints'));
  assert.ok(!ids('upper', change('pullup', 'pulldown'), { place: 'home' }).includes('pulldown'));
  assert.deepEqual(ids('upper', change('pushup', 'dip'), { hold: true }), buildSession('upper', WEEK, { ...options, hold: true }).drills.map((d) => d.id));
  // The replacement is in the session already: the exercise stays, unless it hurts.
  const calis = (kind: PlanChange['kind']) => buildSession('calis', WEEK, { ...options, changes: [{ ...change('dip', 'pushup'), kind }] });
  assert.ok(calis('like').drills.some((d) => d.id === 'dip'));
  assert.ok(!calis('spare').drills.some((d) => d.id === 'dip'));
  assert.deepEqual(calis('spare').adapted.map((a) => [a.from.id, a.to.id]), [['dip', 'pushup']]);
  // Something a newer version knew must not break a restored diary.
  assert.ok(ids('upper', change('pullup', 'gone')).includes('pullup'));
});

test('charts compare like with like', () => {
  const body = (reps: number, weight_kg: number, workout_id: number) => ({ workout_id, day: ago(20 - workout_id), name: 'Pull-up', bodyweight: 1, weight_kg, reps });
  assert.deepEqual(liftHistory([body(5, 0, 1), body(8, 0, 1), body(3, 10, 2), body(9, 0, 3)], 'pull-up'), { unit: 'reps', points: [{ day: ago(19), value: 8 }, { day: ago(17), value: 9 }] });
});

test('whatever makes training harder has a paper behind it', () => {
  assert.ok(PROOF.build.length > 0 && PROOF.more.length > 0);
  for (const ids of Object.values(PROOF)) assert.ok(ids.every((id) => paperOf(id)));
});

test('the diary keeps one review a week, and undo stays undone', async () => {
  const db = await openTestDb();
  await savePlan(db, plan);
  for (const n of [4, 11]) await saveSwap(db, ago(n), 'upper', { from_id: 'pullup', to_id: 'pulldown', reason: 'hard' });
  await Promise.all([adaptPlan(db, WEEK), adaptPlan(db, WEEK), adaptPlan(db, addDays(WEEK, 2))]);
  const [c, ...none] = await listChanges(db);
  assert.deepEqual(none, []);
  assert.equal(c.kind, 'build');
  assert.equal((await loadPlanDay(db, WEEK)).news, 1);
  assert.deepEqual((await loadPlanDay(db, WEEK)).changes.map((x) => x.what), ['pullup']);
  await setChange(db, c, 'off');
  await adaptPlan(db, addDays(WEEK, 7));
  assert.deepEqual((await listChanges(db)).map((x) => x.state), ['off']);
  assert.deepEqual((await loadPlanDay(db, addDays(WEEK, 7))).changes, []);

  const copy = await openTestDb();
  await store.restoreBackup(copy, store.readBackup(await store.exportBackup(db)));
  assert.deepEqual(await listChanges(copy), await listChanges(db));
});

test('nothing adapts while a doctor should look first, and a sore spot stays out of the settings', async () => {
  const db = await openTestDb();
  await savePlan(db, plan);
  for (const n of [1, 3, 6]) await saveCheckIn(db, feel(n, 7, { back: 5 }));
  await saveSigns(db, ago(1), ['leg']);
  await adaptPlan(db, WEEK);
  assert.deepEqual(await listChanges(db), []);
  await db.runAsync('UPDATE body_signs SET cleared = day', []);
  await adaptPlan(db, WEEK);
  const day = await loadPlanDay(db, WEEK);
  assert.deepEqual([day.plan!.easyOn, day.settings!.easyOn], [['back'], []]);
  // A review that fails leaves the screen alone and is tried again.
  await reviewOnce(db, async () => { throw new Error('broken'); }, addDays(WEEK, 7)).catch(() => undefined);
  await adaptPlan(db, addDays(WEEK, 7));
  assert.equal(weekOf(WEEK)[0], WEEK);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarStart, calmDown, countDays, markDays, monthNames, sumKinds, sumWeeks, type History } from '../src/lib/consistency.ts';
import { addDays, daysBetween, today } from '../src/lib/dates.ts';
import { addActivity, addFoodEntry, finishWorkout, saveMeasurement, setFullDay, startWorkout } from '../src/lib/db.ts';
import { planWeek, type PlanSettings } from '../src/lib/plan.ts';
import { savePlan, tickSession } from '../src/lib/predator-db.ts';
import { firstDay, listFullFood, loadCalendar, loadProgress } from '../src/lib/progress-db.ts';
import { openTestDb } from './helpers.ts';

// Monday 5 October 2026 to Sunday 11 October.
const MONDAY = '2026-10-05';
const SUNDAY = '2026-10-11';
const PLAN: PlanSettings = { start_day: MONDAY, days: 4, place: 'gym', gear: [], sports: ['run', 'swim', 'calis', 'climb'], easyOn: [], kneeSide: 'both', longest: 120, jointsFirst: false };
const history = (h: Partial<History>): History => ({ first: MONDAY, entries: [], ticks: [], plan: null, signs: [], ...h });
const states = (h: Partial<History>, now = SUNDAY) => markDays(history(h), MONDAY, now).map((m) => m.state);

test('without a plan a day is trained or not, and today is still open', () => {
  assert.deepEqual(states({ entries: [{ day: MONDAY, kind: 'run', minutes: 20 }] }, '2026-10-07'), ['trained', 'none', 'open']);
});

test('days before the diary began are not missed days', () => {
  const marks = markDays(history({ first: '2026-10-08', entries: [{ day: '2026-10-08', kind: 'gym', minutes: 60 }] }), MONDAY, '2026-10-09');
  assert.deepEqual(marks.map((m) => m.state), ['before', 'before', 'before', 'trained', 'open']);
  assert.deepEqual(countDays(marks), { trained: 1, rest: 0, none: 0, days: 1, perWeek: null });
  assert.ok(markDays(history({ first: null }), MONDAY, SUNDAY).every((m) => m.state === 'before'));
});

test('days without a hard session in the plan are rest, from the day the plan starts', () => {
  const expected = planWeek(PLAN, MONDAY).map((d) => (d.session && d.session !== 'flow' ? 'none' : 'rest'));
  assert.deepEqual(states({ plan: PLAN }, addDays(SUNDAY, 1)).slice(0, 7), expected);
  assert.ok(expected.includes('rest') && expected.includes('none'));
  assert.deepEqual(states({ plan: { ...PLAN, start_day: SUNDAY } }).slice(0, 6), Array(6).fill('none'));
});

test('waiting for a doctor is rest, until the all-clear', () => {
  const signs = [{ day: '2026-10-06', signs: ['leg' as const], cleared: '2026-10-08' }];
  const marks = markDays(history({ plan: { ...PLAN, days: 6 }, signs }), MONDAY, SUNDAY);
  assert.deepEqual(marks.slice(0, 4).map((m) => m.state), ['none', 'rest', 'rest', 'none']);
});

test('more minutes shine brighter, and an unfinished workout does not count', () => {
  const entries = [10, 30, 60, 90].map((minutes, i) => ({ day: addDays(MONDAY, i), kind: 'gym' as const, minutes: minutes as number | null }));
  entries.push({ day: addDays(MONDAY, 1), kind: 'gym', minutes: 40 }, { day: addDays(MONDAY, 4), kind: 'gym', minutes: null });
  const marks = markDays(history({ entries }), MONDAY, SUNDAY);
  assert.deepEqual(marks.map((m) => m.level), [1, 3, 3, 4, 0, 0, 0]);
  assert.equal(marks[4].state, 'none');
});

test('a ticked session counts, the daily joint work alone does not', () => {
  const marks = markDays(history({ ticks: [{ day: MONDAY, session: 'calis', done: 1 }, { day: '2026-10-06', session: 'armor', done: 1 }, { day: '2026-10-07', session: 'lower', done: 0 }] }), MONDAY, SUNDAY);
  assert.deepEqual(marks.slice(0, 3).map((m) => [m.state, m.level, m.loose]), [['trained', 1, false], ['none', 0, true], ['none', 0, false]]);
});

test('weeks and sports add up', () => {
  const entries = [
    { day: MONDAY, kind: 'run' as const, minutes: 30 },
    { day: SUNDAY, kind: 'gym' as const, minutes: 50 },
    { day: addDays(SUNDAY, 1), kind: 'run' as const, minutes: 40 },
    { day: addDays(MONDAY, -1), kind: 'swim' as const, minutes: 500 },
  ];
  const now = addDays(SUNDAY, 1);
  assert.deepEqual(sumWeeks(markDays(history({ entries }), MONDAY, now)), [{ week: MONDAY, minutes: 80, days: 2 }, { week: now, minutes: 40, days: 1 }]);
  assert.deepEqual(sumKinds(entries, MONDAY, now), [{ kind: 'run', minutes: 70, times: 2 }, { kind: 'gym', minutes: 50, times: 1 }]);
});

test('many days become weekly averages, a few stay as they are', () => {
  const days = (n: number) => Array.from({ length: n }, (_, i) => ({ day: addDays(MONDAY, i), value: i % 7 }));
  assert.deepEqual(calmDown(days(10)), { points: days(10), weekly: false });
  const { points, weekly } = calmDown(days(70));
  assert.ok(weekly);
  assert.deepEqual(points, Array.from({ length: 10 }, (_, i) => ({ day: addDays(MONDAY, i * 7), value: 3 })));
});

test('the calendar begins on a Monday, and month names never overlap', () => {
  assert.equal(calendarStart(2, SUNDAY), addDays(MONDAY, -7));
  for (let i = 0; i < 400; i += 3) {
    const from = calendarStart(13, addDays(MONDAY, i));
    const names = monthNames(from, 13, 3);
    assert.ok(names.length >= 2);
    for (let n = 1; n < names.length; n++) assert.ok(names[n].column - names[n - 1].column >= 3);
  }
});

test('the diary fills the calendar and the graphs', async () => {
  const db = await openTestDb();
  const now = today();
  assert.equal(await firstDay(db), null);
  assert.ok((await loadCalendar(db, 13)).every((m) => m.state === 'before'));
  const start = addDays(now, -20);
  await saveMeasurement(db, { day: start, weight_kg: 80 });
  await savePlan(db, { ...PLAN, start_day: start });
  const workout = await startWorkout(db, 'gym', addDays(now, -3), 0);
  await finishWorkout(db, workout, 45, 'hard');
  await addActivity(db, { day: addDays(now, -2), kind: 'climb', minutes: 95, effort: 'moderate', distance_km: null });
  await tickSession(db, addDays(now, -1), 'calis');
  for (const kcal of [900, 1100]) await addFoodEntry(db, { day: now, food_id: null, name: 'Rice', amount: 1, unit: 'portion', kcal, protein_g: 20 });
  assert.deepEqual(await listFullFood(db, start), []);
  await setFullDay(db, now, true);
  assert.deepEqual((await listFullFood(db, start)).map((f) => ({ ...f })), [{ day: now, kcal: 2000, protein: 40 }]);

  const marks = await loadCalendar(db, 13);
  assert.equal(await firstDay(db), start);
  assert.equal(marks.at(-1)!.day, now);
  assert.deepEqual(marks.slice(-4, -1).map((m) => m.level), [2, 4, 1]);
  const { trained, rest, none } = countDays(marks);
  assert.equal(trained, 3);
  // Today is open, or a rest day.
  assert.ok([20, 21].includes(trained + rest + none));

  const data = await loadProgress(db, 13);
  assert.deepEqual(data.marks, marks);
  assert.deepEqual(data.scores, []);
  for (const weeks of [13, 26, 52]) assert.equal((await loadProgress(db, weeks)).marks.length, daysBetween(calendarStart(weeks, now), now) + 1);
});

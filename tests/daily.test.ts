import assert from 'node:assert/strict';
import { test } from 'node:test';

import { answer, loadDaily, readTap, writeTap, type Draft, type Tap } from '../src/lib/daily.ts';
import { addDays, setDayTurns, today } from '../src/lib/dates.ts';
import * as store from '../src/lib/db.ts';
import { listCheckIns, saveCheckIn, saveSigns } from '../src/lib/predator-db.ts';
import { saveWorkHours } from '../src/lib/shift-db.ts';
import { openTestDb } from './helpers.ts';

const day = today();
const food = { food_id: null, name: 'Rice', amount: 1, unit: 'portion', kcal: 300, protein_g: 6 } as const;

/** Taps like a person does, and gives back what the widget shows next. */
async function widget() {
  const db = await openTestDb();
  let draft: Draft | null = null;
  const tap = async (t: Tap) => {
    const result = await answer(db, draft, t);
    draft = result.draft;
    return loadDaily(db, draft, result.ask);
  };
  return { db, tap, look: () => loadDaily(db, draft), draft: () => draft };
}
const plan = (db: store.Db) =>
  db.runAsync("INSERT INTO plan_settings (id, start_day, days, place, sports) VALUES (1, ?, 4, 'home', 'run')", [addDays(day, -7)]);

test('the questions come one after the other until the day is done', async () => {
  const { db, tap, look } = await widget();
  assert.equal((await look()).question, 'energy');
  assert.equal((await tap({ do: 'energy', value: 7 })).question, 'pain');
  assert.equal((await tap({ do: 'pain', pains: {} })).question, 'sleep');
  assert.equal((await tap({ do: 'sleep', hours: 7 })).question, 'weight');
  await store.saveMeasurement(db, { day, weight_kg: 80 });
  // Without a plan there is no training to ask about.
  assert.equal((await look()).question, 'food');
  await store.addFoodEntry(db, { ...food, day });
  const end = await tap({ do: 'full', day, full: true });
  assert.equal(end.question, 'nothing');
  assert.ok(end.items.every((i) => i.done));
  assert.deepEqual(await listCheckIns(db), [{ day, energy: 7, sleep_hours: 7, pains: {} }]);
  assert.equal((await store.listFullDays(db, day)).length, 1);
  assert.equal((await tap({ do: 'full', day, full: false })).question, 'food');
  assert.equal(await store.isFullDay(db, day), false);
});

test('energy alone is not saved, because it would say that nothing hurts', async () => {
  const { db, tap, look } = await widget();
  await tap({ do: 'sleep', hours: 6 });
  await tap({ do: 'energy', value: 5 });
  assert.deepEqual(await listCheckIns(db), []);
  // The widget is drawn again every hour. The answer must still be there.
  assert.equal((await look()).question, 'pain');
  await tap({ do: 'pain', pains: { knee: 3 } });
  assert.deepEqual(await listCheckIns(db), [{ day, energy: 5, sleep_hours: 6, pains: { knee: 3 } }]);
});

test('a second tap changes one answer and keeps the others', async () => {
  const { db, tap } = await widget();
  await saveCheckIn(db, { day, energy: 3, sleep_hours: 6.5, pains: { back: 4 } });
  assert.equal((await tap({ do: 'ask', item: 'checkin' })).question, 'energy');
  assert.equal((await tap({ do: 'energy', value: 9 })).question, 'pain');
  assert.deepEqual(await listCheckIns(db), [{ day, energy: 9, sleep_hours: 6.5, pains: { back: 4 } }]);
  await tap({ do: 'sleep', hours: 8 });
  assert.deepEqual(await listCheckIns(db), [{ day, energy: 9, sleep_hours: 8, pains: { back: 4 } }]);
});

test('the same pain as last time is offered for a week', async () => {
  const { db, look } = await widget();
  await saveCheckIn(db, { day: addDays(day, -8), energy: 5, sleep_hours: null, pains: { hip: 2 } });
  assert.equal((await look()).lastPains, null);
  await saveCheckIn(db, { day: addDays(day, -2), energy: 5, sleep_hours: null, pains: { knee: 2 } });
  assert.deepEqual((await look()).lastPains, { knee: 2 });
});

test('skipping goes to the next question, but does not count as done', async () => {
  const { tap } = await widget();
  await tap({ do: 'energy', value: 5 });
  await tap({ do: 'pain', pains: {} });
  await tap({ do: 'skip', item: 'sleep' });
  const after = await tap({ do: 'skip', item: 'weight' });
  assert.equal(after.question, 'food');
  assert.deepEqual(after.items.map((i) => i.done), [true, false, false, false]);
  assert.deepEqual(after.items.map((i) => i.skipped), [false, true, true, false]);
});

test('answers from yesterday are not used today', async () => {
  const { db } = await widget();
  const old: Draft = { day: addDays(day, -1), energy: 9, sleep: 9, skipped: ['weight'] };
  const daily = await loadDaily(db, old);
  assert.equal(daily.question, 'energy');
  assert.equal(daily.sleep, null);
  assert.deepEqual((await answer(db, old, { do: 'sleep', hours: 5 })).draft, { day, sleep: 5 });
});

test('a widget that still shows yesterday closes yesterday, not today', async () => {
  const { db, tap } = await widget();
  const yesterday = addDays(day, -1);
  await tap({ do: 'full', day: yesterday, full: true });
  assert.equal(await store.isFullDay(db, yesterday), true);
  assert.equal(await store.isFullDay(db, day), false);
});

test('today’s session can be ticked and undone', async () => {
  const { db, tap, look } = await widget();
  await plan(db);
  const before = (await look()).training!;
  assert.equal(before.done, false);
  const { session } = before;
  assert.equal((await tap({ do: 'tick', day, session, done: true })).training!.done, true);
  assert.equal((await tap({ do: 'tick', day, session, done: false })).training!.done, false);
  await store.addActivity(db, { day, kind: 'soccer', minutes: 60, effort: 'hard', distance_km: null });
  assert.equal((await look()).training!.done, true);
});

test('a tap survives the trip through Android, and nonsense is ignored', () => {
  const taps: Tap[] = [
    { do: 'ask', item: 'food' },
    { do: 'energy', value: 7 },
    { do: 'pain', pains: { back: 3, knee: 4 } },
    { do: 'sleep', hours: 6 },
    { do: 'skip', item: 'weight' },
    { do: 'full', day, full: true },
    { do: 'tick', day, session: 'armor', done: true },
  ];
  for (const t of taps) assert.deepEqual(readTap(writeTap(t)), t);
  for (const bad of [undefined, {}, { tap: '{' }, { tap: 'null' }, { tap: '{"do":"energy","value":99}' }, { tap: '{"do":"pain","pains":{"tail":3}}' }, { tap: '{"do":"tick","day":"x","session":"armor"}' }]) {
    assert.equal(readTap(bad), null);
  }
});

test('a sore back or neck brings the question about weakness, also from the widget', async () => {
  const { db, tap, look } = await widget();
  await tap({ do: 'energy', value: 5 });
  const asked = await tap({ do: 'pain', pains: { back: 3 } });
  assert.equal(asked.question, 'signs');
  assert.equal(asked.items[0].done, false);
  await saveSigns(db, day, []);
  assert.equal((await look()).question, 'sleep');
});

test('training waits after a sign of weakness', async () => {
  const { db, look } = await widget();
  await plan(db);
  await saveSigns(db, day, ['leg']);
  assert.equal((await look()).training?.gentle, true);
  await saveSigns(db, day, ['bothlegs']);
  const daily = await look();
  assert.equal(daily.training, null);
  assert.ok(!daily.items.some((i) => i.item === 'train'));
});

test('one night at work is one day on the widget', async (t) => {
  t.after(() => setDayTurns(null));
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2027, 2, 9, 20, 0) });
  const { db, tap, look } = await widget();
  await saveWorkHours(db, { from_day: '2027-03-01', start_min: 23 * 60, end_min: 7 * 60, weekdays: [0, 1, 2, 3, 4, 5, 6] });
  const night = today();
  await tap({ do: 'energy', value: 5 });
  // After midnight the answer from the evening still counts.
  t.mock.timers.setTime(new Date(2027, 2, 10, 2, 0).getTime());
  assert.equal((await look()).question, 'pain');
  await tap({ do: 'pain', pains: {} });
  assert.deepEqual((await listCheckIns(db)).map((c) => c.day), [night]);
  t.mock.timers.setTime(new Date(2027, 2, 10, 20, 0).getTime());
  assert.equal((await look()).day, addDays(night, 1));
  assert.equal((await look()).question, 'energy');
});

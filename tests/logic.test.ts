import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dailyTarget, metFor, restingCalories, trainingCalories, type Profile } from '../src/lib/calories.ts';
import { addDays, dayOf, daysBetween, formatDay, formatLongDay, weekOf } from '../src/lib/dates.ts';
import { formatPace, parseInRange, parseNumber, trim } from '../src/lib/numbers.ts';
import { distanceBests, estimatedMax, findRecords, type LoggedSet } from '../src/lib/records.ts';
import { weeklyChange } from '../src/lib/trend.ts';

const profile: Profile = { birth_year: 1996, sex: 'male', height_cm: 180, movement: 'low', goal: 'keep' };

test('resting burn follows Mifflin-St Jeor', () => {
  assert.equal(restingCalories(profile, 80, 2026), 800 + 1125 - 150 + 5);
  assert.equal(restingCalories({ ...profile, sex: 'female' }, 80, 2026), 800 + 1125 - 150 - 161);
});

test('training counts only the burn on top of rest', () => {
  assert.equal(trainingCalories({ kind: 'soccer', minutes: 60, effort: 'easy' }, 80), 480);
});

test('a run with a distance uses its speed, not the effort button', () => {
  const run = { kind: 'run', minutes: 60, effort: 'easy' } as const;
  assert.equal(metFor(run), 6.5);
  assert.ok(Math.abs(metFor({ ...run, distance_km: 11.3 }) - 11) < 1e-9);
  assert.ok(metFor({ ...run, distance_km: 10.3 }) > 9.3);
  assert.equal(metFor({ ...run, distance_km: 1 }), 3.3);
  assert.equal(metFor({ ...run, distance_km: 40 }), 18.5);
});

test('the target is the sum of its parts', () => {
  const t = dailyTarget({ ...profile, goal: 'gain' }, 80, [{ kind: 'soccer', minutes: 60, effort: 'easy' }], 2026)!;
  assert.ok(Math.abs(t.target - (1780 * 1.2 + 480 + 250)) < 1e-9);
  assert.equal(t.raisedToResting, false);
});

test('the target never drops below the resting burn', () => {
  const t = dailyTarget({ ...profile, goal: 'lose' }, 80, [], 2026, -200)!;
  assert.equal(t.target, 1780);
  assert.equal(t.raisedToResting, true);
});

test('losing fat takes a share off, 500 at most, and nothing from someone too light', () => {
  const lose = { ...profile, goal: 'lose' } as const;
  const rest = dailyTarget(lose, 80, [], 2026)!;
  assert.ok(Math.abs(rest.goal + 1780 * 1.2 * 0.175) < 1e-9);
  assert.equal(dailyTarget(lose, 80, [{ kind: 'run', minutes: 120, effort: 'hard' }], 2026)!.goal, -500);
  // 180 cm: 59.9 kg is a body mass index of 18.49.
  const light = dailyTarget(lose, 59.9, [], 2026)!;
  assert.deepEqual([light.goal, light.tooLight], [0, true]);
  assert.equal(dailyTarget(lose, 60, [], 2026)!.tooLight, false);
  assert.equal(dailyTarget({ ...profile, goal: 'gain' }, 50, [], 2026)!.tooLight, false);
});

test('no target under 18', () => {
  assert.equal(dailyTarget({ ...profile, birth_year: 2010 }, 60, [], 2026), null);
});

let nextId = 1;
const set = (weight_kg: number, reps: number, bodyweight = 0): LoggedSet => ({
  id: nextId++, exercise_id: 1, bodyweight, weight_kg, reps, day: '2026-12-26',
});

test('the first set is a starting point, and later bests are records', () => {
  const sets = [set(80, 5), set(80, 5), set(80, 6), set(85, 1)];
  const { recordSets, bests } = findRecords(sets);
  assert.deepEqual(sets.map((s) => recordSets.get(s.id)), [undefined, undefined, ['estimate'], ['weight']]);
  assert.equal(bests.get(1)!.weight!.value, 85);
  assert.equal(bests.get(1)!.estimate!.value, 96);
});

test('bodyweight exercises track reps and added weight, without an estimate', () => {
  const sets = [set(0, 8, 1), set(0, 10, 1), set(5, 3, 1), set(10, 3, 1)];
  const { recordSets, bests } = findRecords(sets);
  assert.deepEqual(sets.map((s) => recordSets.get(s.id)), [undefined, ['reps'], undefined, ['weight']]);
  assert.equal(bests.get(1)!.estimate, undefined);
});

test('no one-rep estimate from very long sets', () => {
  assert.equal(estimatedMax(40, 20), null);
  assert.equal(estimatedMax(100, 1), 100);
});

test('distance bests keep sports apart and skip missing distances', () => {
  const sessions = [
    { kind: 'run', minutes: 30, distance_km: 5, day: 'a' },
    { kind: 'run', minutes: 60, distance_km: 9, day: 'b' },
    { kind: 'run', minutes: 60, distance_km: null, day: 'c' },
    { kind: 'swim', minutes: 30, distance_km: 1, day: 'd' },
  ];
  const best = distanceBests(sessions, 'run')!;
  assert.equal(best.longest.day, 'b');
  assert.equal(best.fastest.day, 'a');
  assert.equal(distanceBests(sessions, 'soccer'), null);
});

test('weight trend waits for enough data', () => {
  const weighIns = [0, 7, 14, 21].map((d) => ({ day: addDays('2026-12-01', d), weight_kg: 80 - d / 14 }));
  assert.ok(Math.abs(weeklyChange(weighIns, '2026-12-22')! + 0.5) < 1e-9);
  assert.equal(weeklyChange(weighIns.slice(0, 3), '2026-12-22'), null);
  assert.equal(weeklyChange(weighIns, '2027-03-01'), null);
});

test('days', () => {
  assert.equal(dayOf(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(daysBetween('2026-03-01', '2026-04-01'), 31);
  assert.equal(formatDay('2026-12-25', '2026-12-26'), 'Yesterday');
});

test('typed numbers', () => {
  assert.equal(parseNumber('82,5'), 82.5);
  assert.equal(parseNumber(' 80 '), 80);
  assert.equal(parseNumber('80.'), 80);
  for (const bad of ['', '-5', '8a', '1.2.3', '.']) assert.equal(parseNumber(bad), null);
  assert.equal(parseInRange('900', 20, 400), null);
  assert.equal(trim(82.5), '82.5');
  assert.equal(trim(80), '80');
  assert.equal(formatPace(5.999), '6:00');
});

test('a week runs from Monday to Sunday', () => {
  const week = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'];
  assert.deepEqual(weekOf('2026-12-21'), week);
  assert.deepEqual(weekOf('2026-12-27'), week);
  assert.equal(weekOf('2027-01-01')[0], '2026-12-28');
});

test('the long date is written out', () => {
  assert.equal(formatLongDay('2026-12-26'), 'Saturday 26 December');
});

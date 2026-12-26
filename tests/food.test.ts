import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dailyTarget, type Profile } from '../src/lib/calories.ts';
import { burnCorrection } from '../src/lib/correction.ts';
import { addDays } from '../src/lib/dates.ts';
import { nutritionOf, unitsFor } from '../src/lib/food.ts';
import { STARTER_FOODS } from '../src/lib/starter-foods.ts';

const profile: Profile = { birth_year: 1996, sex: 'male', height_cm: 180, movement: 'low', goal: 'keep' };
/** What the formula gives this person at 80 kg, without training. */
const FORMULA = 1780 * 1.2;
const NOW = '2026-12-28';
const days = (count: number) => Array.from({ length: count }, (_, i) => addDays(NOW, i - count));

test('food is counted by weight, by piece or by portion', () => {
  const egg = { per: '100g', kcal: 155, protein_g: 12.6, portion_g: 50 } as const;
  assert.equal(nutritionOf(egg, 200, 'g').kcal, 310);
  assert.equal(nutritionOf(egg, 2, 'portion').kcal, 155);
  assert.deepEqual(unitsFor(egg), ['portion', 'g']);
  const meal = { per: 'portion', kcal: 600, protein_g: 40, portion_g: null } as const;
  assert.deepEqual(nutritionOf(meal, 1.5, 'portion'), { kcal: 900, protein_g: 60 });
  assert.deepEqual(unitsFor(meal), ['portion']);
});

test('starter foods have unique names and possible numbers', () => {
  assert.equal(new Set(STARTER_FOODS.map(([name]) => name.toLowerCase())).size, STARTER_FOODS.length);
  for (const [name, kcal, protein] of STARTER_FOODS) {
    assert.ok(kcal >= 0 && kcal <= 900 && protein >= 0 && protein * 4 <= kcal * 1.15, name);
  }
});

function correct(kcal: number, kgPerDay: number, count = 28, training: { day: string }[] = []) {
  return burnCorrection(
    profile,
    days(count).map((day, i) => ({ day, weight_kg: 80 + kgPerDay * (i - (count - 1) / 2) })),
    days(count).map((day) => ({ day, kcal })),
    training.map(({ day }) => ({ day, kind: 'soccer', effort: 'easy', minutes: 60 })),
    NOW,
  );
}

test('steady weight at the formula amount needs no correction', () => {
  assert.deepEqual(correct(FORMULA, 0), { ready: true, kcal: 0 });
});

test('steady weight while eating more means a bigger burn, trusted most of the way', () => {
  const c = correct(FORMULA + 300, 0);
  assert.ok(c.ready && c.kcal > 230 && c.kcal < 300, JSON.stringify(c));
});

test('gaining weight explains the extra food', () => {
  assert.deepEqual(correct(FORMULA + 308, 308 / 7700), { ready: true, kcal: 0 });
});

test('logged training is not counted as an unexplained burn', () => {
  assert.deepEqual(correct(FORMULA + 480, 0, 28, days(28).map((day) => ({ day }))), { ready: true, kcal: 0 });
});

test('two weeks of data moves the target less than four', () => {
  const two = correct(FORMULA + 300, 0, 15);
  const four = correct(FORMULA + 300, 0, 28);
  assert.ok(two.ready && four.ready && two.kcal > 0 && two.kcal < four.kcal);
});

test('the correction has a limit', () => {
  assert.deepEqual(correct(FORMULA + 3000, 0), { ready: true, kcal: 500 });
  assert.deepEqual(correct(500, 0), { ready: true, kcal: -500 });
});

test('it waits for enough full days and weigh-ins', () => {
  const weighIns = days(28).map((day) => ({ day, weight_kg: 80 }));
  const eaten = days(28).map((day) => ({ day, kcal: 2000 }));
  assert.deepEqual(burnCorrection(profile, weighIns, eaten.slice(0, 12), [], NOW), {
    ready: false, fullDays: 12, needDays: 19, needWeighIns: false,
  });
  assert.deepEqual(burnCorrection(profile, weighIns.slice(0, 2), eaten.slice(-3), [], NOW), {
    ready: false, fullDays: 3, needDays: 10, needWeighIns: true,
  });
});

test('the correction moves the target but never below the resting burn', () => {
  const plain = dailyTarget(profile, 80, [], 2026)!;
  assert.equal(dailyTarget(profile, 80, [], 2026, 200)!.target, plain.target + 200);
  const low = dailyTarget(profile, 80, [], 2026, -500)!;
  assert.equal(low.target, 1780);
  assert.equal(low.raisedToResting, true);
});

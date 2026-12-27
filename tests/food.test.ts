import assert from 'node:assert/strict';
import { test } from 'node:test';

import { warningsFor } from '../src/lib/avoid.ts';
import { isBarcode, readProduct } from '../src/lib/barcode.ts';
import { dailyTarget, type Profile } from '../src/lib/calories.ts';
import { burnCorrection } from '../src/lib/correction.ts';
import { addDays } from '../src/lib/dates.ts';
import * as store from '../src/lib/db.ts';
import { nutritionOf, proteinTarget, unitsFor } from '../src/lib/food.ts';
import { STARTER_FOODS } from '../src/lib/starter-foods.ts';
import { losingForLong } from '../src/lib/trend.ts';
import { openTestDb } from './helpers.ts';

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

test('a scanned product fills in what the database knows', () => {
  // The shape Open Food Facts answers in. It sends serving_quantity as text or a number.
  const mars = { product: { product_name: 'Mars', brands: 'Mars, Mars Wrigley', serving_quantity: '51', nutriments: { 'energy-kcal_100g': 450, proteins_100g: 4 } } };
  assert.deepEqual(readProduct('5000159407236', mars), {
    name: 'Mars', per: '100g', kcal: 450, protein_g: 4, portion_g: 51, barcode: '5000159407236', contains: null, pack_g: null,
  });
  assert.equal(readProduct('1', { status: 0 }), null);
  // A yogurt typed in with its kJ as calories. The fat and carbs give it away.
  const yogurt = { product: { product_name: 'Yaourt', product_quantity: 100, nutriments: { 'energy-kcal_100g': 372, proteins_100g: 3.2, fat_100g: 2.5, carbohydrates_100g: 13.4 } } };
  const read = readProduct('6194003800126', yogurt);
  assert.deepEqual([read?.kcal, read?.protein_g, read?.pack_g], [null, null, 100]);
});

test('missing and impossible numbers are left for the person', () => {
  const read = (nutriments: object) => readProduct('1', { product: { product_name: 'Cola', brands: 'Acme', nutriments } })!;
  assert.equal(read({}).name, 'Acme Cola');
  assert.equal(read({}).kcal, null);
  assert.equal(read({ 'energy-kcal_100g': 4500 }).kcal, null);
  assert.equal(read({ energy_100g: 418.4 }).kcal, 100);
  assert.equal(read({ proteins_100g: 0 }).protein_g, 0);
});

test('barcodes are 8 to 14 digits', () => {
  assert.ok(isBarcode('96385074') && isBarcode('3017620422003'));
  assert.ok(!isBarcode('123') && !isBarcode('../../x') && !isBarcode(''));
});

test('a scanned packet brings its own warnings, and keeps them', async () => {
  // Tags as Open Food Facts answered them for Nutella and 1664 beer.
  const read = (product: object) => readProduct('3017620422003', { product: { product_name: 'Packet', ...product } })!;
  assert.equal(read({ allergens_tags: ['en:milk', 'en:nuts'], ingredients_tags: ['en:hazelnut', 'en:cocoa'] }).contains, 'nuts');
  assert.equal(read({ ingredients_tags: ['en:e428', 'en:gelatin'] }).contains, 'pork?');
  assert.equal(read({ allergens_tags: ['fr:alcool'], categories_tags: ['en:beverages', 'en:beers'] }).contains, 'alcohol');
  assert.equal(read({ categories_tags: ['en:non-alcoholic-beverages'], ingredients_tags: ['en:coconut'] }).contains, null);
  assert.equal(read({ ingredients_tags: ['en:pork-gelatin'] }).contains, 'pork');

  const db = await openTestDb();
  const draft = read({ ingredients_tags: ['en:gelatin'] });
  const saved = await store.saveFood(db, { ...draft, kcal: 100, protein_g: 1 });
  const [food] = (await store.listFoods(db)).filter((f) => f.id === saved!.id);
  assert.deepEqual(warningsFor(food, new Set(['pork'])), [{ what: 'pork', sure: false }]);
  assert.deepEqual(warningsFor(food, new Set(['nuts'])), []);
});

test('losing fat asks for more protein', () => {
  assert.equal(proteinTarget(80, 'lose'), 160);
  for (const goal of ['keep', 'gain', undefined] as const) assert.equal(proteinTarget(80, goal), 128);
});

test('a pause is due only after 12 weeks of losing in a row', () => {
  const weights = (weeks: number, perWeek: (week: number) => number) => {
    let kg = 90;
    return Array.from({ length: weeks + 1 }, (_, i) => ({ day: addDays(NOW, (i - weeks) * 7), weight_kg: (kg += i === 0 ? 0 : perWeek(i)) }));
  };
  assert.equal(losingForLong(weights(13, () => -0.5), NOW), true);
  assert.equal(losingForLong(weights(7, () => -0.5), NOW), false);
  // Steady for the middle month.
  assert.equal(losingForLong(weights(13, (w) => (w > 4 && w < 10 ? 0 : -0.5)), NOW), false);
  assert.equal(losingForLong(weights(13, () => 0.2), NOW), false);
});

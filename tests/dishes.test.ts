import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { countDish, describePlate, DISHES, nameMeal, NO_EXTRAS, plateGrams, searchDishes } from '../src/lib/dishes.ts';
import { believable, quickAmounts } from '../src/lib/food.ts';
import { packToDraft, searchPacks, type Pack } from '../src/lib/packs.ts';

const dish = (id: string) => DISHES.find((d) => d.id === id)!;
const per100 = (id: string) => {
  const { kcal, protein_g } = countDish(dish(id), 'normal', NO_EXTRAS);
  const grams = plateGrams(dish(id), 'normal') / 100;
  return { kcal: kcal / grams, protein_g: protein_g / grams };
};

test('plates come out close to cooked dishes that were measured', () => {
  // Couscous with chicken: Ciqual (Anses). Bean stew with meat: Hoteit and others, 2021, doi 10.12688/f1000research.27539
  for (const [id, kcal, protein] of [['couscous-chicken', 130, 7.5], ['loubia', 140, 8.1]] as const) {
    const ours = per100(id);
    assert.ok(Math.abs(ours.kcal / kcal - 1) < 0.15, `${id}: ${ours.kcal}`);
    assert.ok(Math.abs(ours.protein_g / protein - 1) < 0.15, `${id}: ${ours.protein_g}`);
  }
});

test('every dish gives a sensible plate', () => {
  assert.equal(new Set(DISHES.map((d) => d.id)).size, DISHES.length);
  for (const d of DISHES) {
    const { kcal, protein_g } = countDish(d, 'normal', NO_EXTRAS);
    assert.ok(kcal > 200 && kcal < 1000, `${d.name}: ${kcal}`);
    assert.ok(believable(kcal, protein_g), d.name);
  }
});

test('plate size and extras add up, and the name says what was counted', () => {
  const couscous = dish('couscous-lamb');
  const normal = countDish(couscous, 'normal', NO_EXTRAS).kcal;
  assert.ok(Math.abs(countDish(couscous, 'big', NO_EXTRAS).kcal - normal * 1.4) < 0.01);
  // A tablespoon of oil is about 120 calories, also on a small plate.
  const oil = { ...NO_EXTRAS, oil: 1 };
  assert.ok(Math.abs(countDish(couscous, 'small', oil).kcal - countDish(couscous, 'small', NO_EXTRAS).kcal - 119) < 1);
  assert.equal(nameMeal(couscous, 'normal', NO_EXTRAS), 'Couscous with lamb');
  assert.equal(nameMeal(couscous, 'big', { meat: 1, oil: 0, bread: 2 }), 'Couscous with lamb, big, extra meat, 2 × bread');
  assert.match(describePlate(couscous, 'normal'), /^250 g couscous, /);
});

test('dishes are found by their Tunisian names', () => {
  assert.equal(searchDishes('kosksi allouch')[0].id, 'couscous-lamb');
  assert.equal(searchDishes('').length, DISHES.length);
  assert.deepEqual(searchDishes('sushi'), []);
});

test('the packets in the app are usable and found without accents', () => {
  const packs: Pack[] = JSON.parse(readFileSync(new URL('../src/lib/packs.json', import.meta.url), 'utf8'));
  assert.ok(packs.length > 500);
  assert.equal(new Set(packs.map((p) => p[0])).size, packs.length);
  for (const [code, name, kcal, protein, grams] of packs) {
    assert.match(code, /^\d{8,14}$/);
    assert.ok(name && kcal >= 0 && kcal <= 900 && believable(kcal, protein) && grams >= 0, `${code} ${name}`);
  }
  assert.ok(searchPacks(packs, 'yopro', 20).length >= 3);
  assert.ok(searchPacks(packs, 'delice', 5).length > 0);
  assert.deepEqual(searchPacks(packs, 'de', 5), []);
  const yopro = packToDraft(packs.find((p) => p[0] === '6194003804896')!);
  assert.deepEqual([yopro.kcal, yopro.protein_g, yopro.pack_g], [58, 8.6, 280]);
});

test('offers the whole pack, half, a cup or a spoon, only for packets', () => {
  const milk = { per: '100g', barcode: '6194043001255', pack_g: 1000 } as const;
  assert.deepEqual(quickAmounts(milk).map((q) => q.grams), [1000, 500, 200, 15]);
  assert.deepEqual(quickAmounts({ ...milk, pack_g: 100 }).map((q) => q.label), ['All of it', 'Half', 'A spoon']);
  assert.deepEqual(quickAmounts({ ...milk, pack_g: null }).map((q) => q.label), ['A cup', 'A spoon']);
  assert.deepEqual(quickAmounts({ per: '100g', barcode: null, pack_g: null }), []);
});

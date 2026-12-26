import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { proteinCheck, strengthCheck, weekCheck, weightCheck, whatToEat } from '../src/lib/coach.ts';
import { addDays } from '../src/lib/dates.ts';
import * as store from '../src/lib/db.ts';
import { searchBook, type BookFood } from '../src/lib/food-book.ts';
import { INGREDIENTS, type Ingredient } from '../src/lib/ingredients.ts';
import { RECIPES, suggestRecipes, toIdea } from '../src/lib/recipes.ts';
import { openTestDb } from './helpers.ts';

const NOW = '2026-12-28';
const kitchen = (have: Ingredient[], never: Ingredient[] = []) => ({ have: new Set(have), never: new Set(never) });

test('every recipe is a sensible portion made of known ingredients', () => {
  assert.equal(new Set(RECIPES.map((r) => r.name)).size, RECIPES.length);
  for (const r of RECIPES) {
    const all = toIdea(r, kitchen(Object.keys(INGREDIENTS) as Ingredient[]));
    assert.ok(all.uses.every((u) => INGREDIENTS[u.key] && u.grams > 0), r.name);
    assert.ok(all.kcal > 150 && all.kcal < 900, `${r.name}: ${all.kcal}`);
  }
});

test('recipes with nothing missing come first, and extras count only when at home', () => {
  const [first] = suggestRecipes(kitchen(['chicken', 'rice', 'oil']), null);
  assert.equal(first.recipe.name, 'Chicken rice bowl');
  assert.deepEqual(first.missing, []);
  assert.equal(first.uses.length, 3);
  assert.equal(toIdea(first.recipe, kitchen(['chicken', 'rice', 'oil', 'broccoli'])).uses.length, 4);
});

test('foods the person never eats stay out, as a need and as an extra', () => {
  const ideas = suggestRecipes(kitchen(['egg', 'rice', 'soy', 'oil', 'peas'], ['shrimp', 'peanutbutter']), null);
  assert.ok(ideas.every((i) => !i.uses.some((u) => u.key === 'shrimp' || u.key === 'peanutbutter')));
  assert.ok(ideas.some((i) => i.recipe.name === 'Egg fried rice'));
});

test('a meal that fits the calories left beats one that does not', () => {
  const all = kitchen(Object.keys(INGREDIENTS) as Ingredient[]);
  assert.ok(suggestRecipes(all, 450)[0].kcal <= 450);
});

test('the food book finds plain foods by whole words', () => {
  const book = JSON.parse(readFileSync(new URL('../src/lib/food-book.json', import.meta.url), 'utf8')) as BookFood[];
  assert.ok(book.length > 5000);
  assert.equal(searchBook(book, 'raw kale', 5)[0][0], 'Kale, raw');
  assert.deepEqual(searchBook(book, 'ka', 5), []);
  assert.ok(searchBook(book, 'egg', 25).every(([name]) => /(^|[^a-z])egg/i.test(name)));
  assert.doesNotThrow(() => searchBook(book, 'a(b*c', 5));
});

test('the kitchen and waiting barcodes are kept, and backed up', async () => {
  const db = await openTestDb();
  await store.setIngredient(db, 'egg', 'have');
  await store.setIngredient(db, 'shrimp', 'never');
  await store.setIngredient(db, 'rice', 'have');
  await store.setIngredient(db, 'rice', null);
  await store.addWaitingBarcode(db, '96385074');
  await store.addWaitingBarcode(db, '96385074');
  const text = await store.exportBackup(db);
  const fresh = await openTestDb();
  await store.restoreBackup(fresh, store.readBackup(text));
  assert.deepEqual(await store.getKitchen(fresh), kitchen(['egg'], ['shrimp']));
  assert.deepEqual(await store.listWaitingBarcodes(fresh), ['96385074']);
});

test('a phone or backup from before the kitchen still works', async () => {
  const db = await openTestDb();
  const old = JSON.parse(await store.exportBackup(db));
  old.version = 3;
  delete old.tables.kitchen;
  delete old.tables.waiting_barcodes;
  // Even when another update already raised the version number.
  await db.execAsync('DROP TABLE kitchen; DROP TABLE waiting_barcodes; PRAGMA user_version = 9;');
  await store.migrate(db);
  await store.restoreBackup(db, store.readBackup(JSON.stringify(old)));
  assert.equal((await store.getKitchen(db)).have.size, 0);
});

test('coach: food', () => {
  assert.match(whatToEat(null, null, []).title, /details/);
  assert.match(whatToEat(-200, 10, []).text, /Do not skip meals/);
  const ideas = suggestRecipes(kitchen(['chicken', 'rice', 'oil']), 700);
  assert.match(whatToEat(700, 60, ideas).text, /chicken rice bowl/);
  assert.doesNotMatch(whatToEat(300, 60, ideas).text, /chicken rice bowl/);
});

test('coach: protein ignores today and waits for 3 days', () => {
  const day = (n: number, protein_g: number) => ({ day: addDays(NOW, -n), protein_g });
  assert.match(proteinCheck([day(0, 10), day(1, 100), day(2, 100)], 128, NOW).title, /Not enough/);
  assert.match(proteinCheck([day(0, 1), day(1, 130), day(2, 130), day(3, 125)], 128, NOW).title, /on point/);
  assert.match(proteinCheck([day(1, 80), day(2, 80), day(3, 80)], 128, NOW).text, /50 g is roughly 2 extra palms/);
});

test('coach: weight', () => {
  assert.match(weightCheck('gain', true, 80, 0.3).title, /Right on course/);
  assert.match(weightCheck('gain', true, 80, -0.2).title, /too little/);
  assert.match(weightCheck('lose', true, 80, -1.5).title, /too fast/);
  assert.match(weightCheck('keep', true, 80, 0.5).title, /too much/);
  assert.match(weightCheck('lose', false, 60, 0.5).title, /before 18/);
  assert.match(weightCheck('lose', true, 80, null).title, /more weigh-ins/);
});

test('coach: training week', () => {
  const on = (n: number, minutes: number | null) => ({ day: addDays(NOW, -n), minutes });
  assert.match(weekCheck([on(1, null)], NOW).title, /No training/);
  assert.match(weekCheck([on(1, 60), on(3, 60), on(8, 70)], NOW).title, /big jump/);
  assert.match(weekCheck([on(1, 60), on(3, 60), on(8, 100)], NOW).title, /Good week/);
  assert.match(weekCheck([0, 1, 2, 3, 4, 5, 6].map((n) => on(n, 30)), NOW).title, /never took a day off/);
});

test('coach: strength compares the same lift in both months', () => {
  const lift = (n: number, weight_kg: number, name = 'Squat') => ({ day: addDays(NOW, -n), name, bodyweight: 0, weight_kg, reps: 5 });
  assert.match(strengthCheck([lift(3, 100)], NOW).title, /Too early/);
  assert.match(strengthCheck([lift(3, 110), lift(40, 100), lift(5, 60, 'Bench')], NOW).text, /^Squat \+10%\. /);
  assert.match(strengthCheck([lift(3, 90), lift(40, 100)], NOW).title, /dipped/);
});

test('the wrong starter steak is fixed, but never the person\'s own numbers', async () => {
  const steakAfter = async (kcal: number) => {
    const db = await openTestDb();
    await db.runAsync("UPDATE foods SET kcal = ? WHERE name LIKE 'Beef steak%'", [kcal]);
    await db.execAsync('PRAGMA user_version = 3;');
    await store.migrate(db);
    return (await store.listFoods(db)).find((f) => f.name.startsWith('Beef steak'))!.kcal;
  };
  assert.equal(await steakAfter(257), 183);
  assert.equal(await steakAfter(240), 240);
});

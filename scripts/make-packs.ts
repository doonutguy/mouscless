/**
 * Makes src/lib/packs.json, the packets the app knows without internet, from the
 * full download that Open Food Facts offers (about 1.2 GB, read without saving):
 *
 *   curl -s https://openfoodfacts-ds.s3.eu-west-3.amazonaws.com/en.openfoodfacts.org.products.csv.gz \
 *     | gunzip | node scripts/make-packs.ts
 */
import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

import { isBarcode, readProduct } from '../src/lib/barcode.ts';
import type { Pack } from '../src/lib/packs.ts';

const NOT_FOOD = /non-food|beauty|cosmetic|hygiene|cleaning|tobacco|cigarette|pet-food|medicine/;
/** Water has no calories to count, and a list full of it hides the food. */
const WATER = /en:((spring|mineral|natural-mineral)-)?waters$/;

/** "GALLETAS GULLON S.A. gullon fibre" is by a company, and nobody searches for that. */
const cleanName = (name: string) => name.replace(/^.*\b(S\.A\.|SA\/NV|S\.L\.|GmbH|FRANCE)\s+/, '').replace(/\s+/g, ' ').trim().slice(0, 70);

let columns: string[] | null = null;
const packs = new Map<string, { pack: Pack; scans: number }>();
for await (const line of createInterface({ input: process.stdin })) {
  if (!columns) {
    columns = line.split('\t');
    continue;
  }
  // Splitting 4 million lines is slow, and nearly none of them are from Tunisia.
  if (!line.includes('en:tunisia')) continue;
  const cells = line.split('\t');
  const row = Object.fromEntries(columns.map((name, i) => [name, cells[i] ?? '']));
  const tags = (name: string) => row[name].split(',').filter(Boolean);
  if (!tags('countries_tags').includes('en:tunisia') || !isBarcode(row.code) || !row.product_name.trim()) continue;
  if (tags('categories_tags').some((t) => NOT_FOOD.test(t) || WATER.test(t))) continue;
  // Without fat and carbs a wrong number can't be noticed, so those wait for the label.
  if (!row.fat_100g || !row.carbohydrates_100g) continue;
  const draft = readProduct(row.code, {
    product: { ...row, nutriments: row, allergens_tags: tags('allergens'), ingredients_tags: tags('ingredients_tags'), categories_tags: tags('categories_tags') },
  });
  if (!draft || !draft.kcal || draft.protein_g === null) continue;
  const pack: Pack = [row.code, cleanName(draft.name), Math.round(draft.kcal), Math.round(draft.protein_g * 10) / 10, draft.pack_g ?? 0];
  if (draft.contains) pack.push(draft.contains);
  packs.set(row.code, { pack, scans: Number(row.unique_scans_n) || 0 });
}
// The most scanned come first, because search results follow this order.
const list = [...packs.values()].sort((a, b) => b.scans - a.scans || a.pack[0].localeCompare(b.pack[0]));
writeFileSync(new URL('../src/lib/packs.json', import.meta.url), `[\n${list.map((p) => JSON.stringify(p.pack)).join(',\n')}\n]\n`);
console.log(`${list.length} packets`);

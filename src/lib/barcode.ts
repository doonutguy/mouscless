import { packWarnings, warningsIn, type Warning } from './avoid.ts';
import { believable, type FoodDraft } from './food.ts';

/**
 * Open Food Facts, a free food database that anyone can edit. Only the number
 * under the barcode is sent. https://openfoodfacts.github.io/openfoodfacts-server/api
 */
const PRODUCT_URL = 'https://world.openfoodfacts.org/api/v2/product/';
const FIELDS = 'product_name,brands,serving_quantity,product_quantity,nutriments,allergens_tags,ingredients_tags,categories_tags';
const TIMEOUT_MS = 12_000;
const KJ_PER_KCAL = 4.184;

export const isBarcode = (text: string) => /^\d{8,14}$/.test(text);

/** Null when the database doesn't have the product. Throws when it can't be reached. */
export async function lookUpBarcode(barcode: string): Promise<FoodDraft | null> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${PRODUCT_URL}${barcode}?fields=${FIELDS}`, { signal: stop.signal });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Open Food Facts answered ${response.status}`);
    return readProduct(barcode, await response.json());
  } finally {
    clearTimeout(timer);
  }
}

/** Numbers that are missing or impossible come back as null, for the person to fill in. */
export function readProduct(barcode: string, answer: any): FoodDraft | null {
  const product = answer?.product;
  if (!product) return null;
  const facts = product.nutriments ?? {};
  const kj = inRange(facts['energy-kj_100g'] ?? facts.energy_100g, 0, 3800);
  const name = [product.brands?.split(',')[0], product.product_name]
    .map((part) => part?.trim())
    // "Nutella" by "Nutella" needs its name only once.
    .filter((part, i, all) => part && !(i === 0 && all[1]?.toLowerCase().includes(part.toLowerCase())))
    .join(' ');
  const kcal = inRange(facts['energy-kcal_100g'], 0, 900) ?? (kj === null ? null : Math.round(kj / KJ_PER_KCAL));
  const protein = inRange(facts.proteins_100g, 0, 100);
  // Numbers that can't belong together are left empty, because nobody knows which one is wrong.
  const wrong = kcal !== null && protein !== null && !believable(kcal, protein, inRange(facts.fat_100g, 0, 100), inRange(facts.carbohydrates_100g, 0, 100));
  return {
    name,
    per: '100g',
    kcal: wrong ? null : kcal,
    protein_g: wrong ? null : protein,
    portion_g: inRange(product.serving_quantity, 1, 5000),
    barcode,
    contains: packWarnings(readContents(product)),
    pack_g: inRange(product.product_quantity, 1, 5000),
  };
}

/** Tags look like "en:peanuts". A packet without tags says nothing, so its name has to do. */
function readContents(product: any): Warning[] {
  const read = (tags: unknown) =>
    (Array.isArray(tags) ? tags : []).flatMap((tag) => warningsIn(String(tag).replace(/^\w+:/, '').replace(/-/g, ' ')));
  return [
    ...read(product.allergens_tags),
    ...read(product.ingredients_tags),
    ...read(product.categories_tags).filter((w) => w.sure && w.what === 'alcohol'),
  ];
}

function inRange(value: unknown, min: number, max: number): number | null {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return number >= min && number <= max ? number : null;
}

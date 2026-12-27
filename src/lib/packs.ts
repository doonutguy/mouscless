import type { FoodDraft } from './food.ts';

/**
 * Packets sold in Tunisia, in packs.json, so scanning them works without
 * internet. Source: Open Food Facts (openfoodfacts.org), under the Open Database
 * License. Made by scripts/make-packs.ts, which leaves out numbers that can't be right.
 */
export type Pack = [barcode: string, name: string, kcal: number, protein: number, grams: number, contains?: string];

const MIN_LETTERS = 3;

export const packToDraft = ([barcode, name, kcal, protein_g, grams, contains]: Pack): FoodDraft => ({
  name, per: '100g', kcal, protein_g, portion_g: null, barcode, contains: contains ?? null, pack_g: grams || null,
});

/** Accents don't matter: "delice" finds "Délice". */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function searchPacks(packs: Pack[], search: string, limit: number): Pack[] {
  const words = plain(search).split(/\s+/).filter(Boolean);
  if (words.join('').length < MIN_LETTERS) return [];
  const found: Pack[] = [];
  for (const pack of packs) {
    const name = plain(pack[1]);
    if (words.every((w) => name.includes(w))) found.push(pack);
    if (found.length === limit) break;
  }
  return found;
}

import type { Goal } from './calories.ts';

/** Foods sold by weight are per 100 g. Meals and snacks can be per portion. */
export type Per = '100g' | 'portion';
export type Unit = 'g' | 'portion';

export type Food = {
  id: number;
  name: string;
  per: Per;
  kcal: number;
  protein_g: number;
  /** What one portion weighs, when that is known. */
  portion_g: number | null;
  barcode: string | null;
  /** What the barcode database says is in it, packed by avoid.ts. Empty when nobody knows. */
  contains?: string | null;
  /** What the whole pack weighs, in grams or millilitres. */
  pack_g?: number | null;
};

/** A food being filled in. Null means the number isn't known yet. */
export type FoodDraft = Omit<Food, 'id' | 'kcal' | 'protein_g'> & {
  id?: number;
  kcal: number | null;
  protein_g: number | null;
};

/** Ways this food can be counted, the handiest first. */
export function unitsFor(food: Pick<Food, 'per' | 'portion_g'>): Unit[] {
  if (food.per === 'portion') return ['portion'];
  return food.portion_g ? ['portion', 'g'] : ['g'];
}

export function nutritionOf(food: Pick<Food, 'per' | 'kcal' | 'protein_g' | 'portion_g'>, amount: number, unit: Unit) {
  const times =
    food.per === 'portion' ? amount : (unit === 'g' ? amount : amount * (food.portion_g ?? 0)) / 100;
  return { kcal: food.kcal * times, protein_g: food.protein_g * times };
}

/** One millilitre is counted as one gram. For milk and yogurt that is 3% off at most. */
const CUP_G = 200;
const SPOON_G = 15;

/** Answers to "how much did you have?" that need no scale. Only for packets: nobody eats a cup of chicken. */
export function quickAmounts(food: Pick<Food, 'per' | 'barcode' | 'pack_g'>): { label: string; grams: number }[] {
  if (food.per === 'portion' || (!food.barcode && !food.pack_g)) return [];
  const pack = food.pack_g ?? 0;
  return [
    ...(pack > 0 ? [{ label: 'All of it', grams: pack }, { label: 'Half', grams: pack / 2 }] : []),
    ...(pack === 0 || pack > CUP_G ? [{ label: 'A cup', grams: CUP_G }] : []),
    { label: 'A spoon', grams: SPOON_G },
  ];
}

/**
 * Whether the numbers on a label can belong together. Protein and carbs give 4
 * calories a gram and fat 9, so a typing mistake usually shows. Fibre, sweeteners
 * and rounding move it a little.
 */
export function believable(kcal: number, protein: number, fat?: number | null, carbs?: number | null): boolean {
  if (protein * 4 > kcal * 1.15 + 5) return false;
  if (fat == null || carbs == null) return true;
  return Math.abs(protein * 4 + carbs * 4 + fat * 9 - kcal) <= kcal * 0.15 + 12;
}

/**
 * Daily protein for people who train. 1.6 g per kg is where a review of 49
 * studies stopped seeing extra muscle (Morton and others, 2018). Eating less
 * than you burn asks for more, so losing fat gets the top of the 1.4 to 2.0
 * that the International Society of Sports Nutrition advises (Jäger and others, 2017).
 */
export function proteinTarget(weightKg: number, goal: Goal | undefined): number {
  return (goal === 'lose' ? 2 : 1.6) * weightKg;
}

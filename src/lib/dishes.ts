/**
 * Home-cooked meals for days when nobody weighed anything. Each dish is a list
 * of what usually lies on one normal plate, so its calories can be checked and
 * an extra piece of meat or spoon of oil counts for what it is.
 *
 * Calories and protein per 100 g, cooked unless it says otherwise: USDA
 * FoodData Central, SR Legacy (public domain), the same numbers as in
 * food-book.json. Merguez: Ciqual 2020 (Anses). How much lies on the plate is
 * our own estimate. The outcomes were compared with cooked dishes in Ciqual,
 * see tests/dishes.test.ts.
 */
const PARTS = {
  couscous: ['couscous', 112, 3.8],
  pasta: ['pasta', 158, 5.8],
  rice: ['rice', 130, 2.7],
  barley: ['barley', 123, 2.3],
  bread: ['bread', 266, 8.9],
  pastry: ['brik pastry, dry', 299, 7.1],
  chicken: ['chicken', 185, 26.3],
  lamb: ['lamb', 283, 24.8],
  beef: ['beef', 194, 32.5],
  fish: ['fish', 150, 24.8],
  merguez: ['merguez', 381, 12.8],
  tuna: ['tuna', 198, 29.1],
  egg: ['egg', 143, 12.6],
  cheese: ['cheese', 413, 29.8],
  chickpeas: ['chickpeas', 139, 7.1],
  whitebeans: ['white beans', 140, 8.2],
  lentils: ['lentils', 116, 9],
  peas: ['peas', 84, 5.4],
  potato: ['potato', 87, 1.9],
  fries: ['fried potato', 312, 3.4],
  vegetables: ['vegetables', 35, 0.9],
  tomato: ['tomato sauce', 24, 1.2],
  greens: ['greens', 37, 3.7],
  olives: ['olives', 145, 1],
  oil: ['oil', 884, 0],
} as const satisfies Record<string, readonly [name: string, kcal: number, protein: number]>;
type Part = keyof typeof PARTS;

export type Dish = {
  id: string;
  name: string;
  /** Other words people search for. */
  also?: string;
  /** Grams on one normal plate, sauce included. */
  plate: Partial<Record<Part, number>>;
  /** Water in the sauce or soup, so the plate's weight is right. */
  water?: number;
  /** What "extra meat" means here. */
  meat: 'chicken' | 'lamb' | 'beef' | 'fish' | 'merguez' | 'tuna';
};

export const DISHES: Dish[] = [
  { id: 'couscous-chicken', name: 'Couscous with chicken', also: 'kosksi djej', plate: { couscous: 250, chicken: 100, vegetables: 120, chickpeas: 30, tomato: 60, oil: 15 }, meat: 'chicken' },
  { id: 'couscous-lamb', name: 'Couscous with lamb', also: 'kosksi allouch mutton', plate: { couscous: 250, lamb: 100, vegetables: 120, chickpeas: 30, tomato: 60, oil: 15 }, meat: 'lamb' },
  { id: 'couscous-fish', name: 'Couscous with fish', also: 'kosksi hout', plate: { couscous: 250, fish: 120, vegetables: 120, tomato: 60, oil: 15 }, meat: 'fish' },
  { id: 'couscous-vegetables', name: 'Couscous without meat', also: 'kosksi vegetables', plate: { couscous: 250, vegetables: 170, chickpeas: 50, tomato: 60, oil: 15 }, meat: 'chicken' },
  { id: 'tajine', name: 'Tunisian tajine (egg bake)', also: 'tagine tajin malsouka', plate: { egg: 90, chicken: 50, cheese: 25, potato: 50, vegetables: 15, oil: 10 }, meat: 'chicken' },
  { id: 'makrouna', name: 'Pasta in red sauce with chicken', also: 'makrouna macaroni spaghetti', plate: { pasta: 260, chicken: 100, tomato: 100, oil: 20 }, meat: 'chicken' },
  { id: 'makrouna-beef', name: 'Pasta in red sauce with beef or lamb', also: 'makrouna macaroni spaghetti nwasser', plate: { pasta: 260, lamb: 50, beef: 50, tomato: 100, oil: 20 }, meat: 'beef' },
  { id: 'rouz-jerbi', name: 'Djerba rice', also: 'rouz jerbi djerbien', plate: { rice: 250, lamb: 60, greens: 60, vegetables: 30, chickpeas: 20, oil: 15 }, meat: 'lamb' },
  { id: 'mloukhia', name: 'Mloukhia with beef', also: 'mloukhiya molokhia', plate: { greens: 120, beef: 100, oil: 30 }, water: 50, meat: 'beef' },
  { id: 'loubia', name: 'White bean stew with meat', also: 'loubia marqa beans', plate: { whitebeans: 200, lamb: 60, tomato: 80, oil: 15 }, water: 45, meat: 'lamb' },
  { id: 'jelbana', name: 'Pea stew with meat', also: 'jelbana marqa peas', plate: { peas: 160, lamb: 60, potato: 80, tomato: 60, oil: 15 }, water: 45, meat: 'lamb' },
  { id: 'batata', name: 'Potato stew with meat', also: 'marqa batata', plate: { potato: 220, lamb: 60, tomato: 80, oil: 15 }, water: 45, meat: 'lamb' },
  { id: 'lentils', name: 'Lentil stew', also: 'adas', plate: { lentils: 250, vegetables: 40, tomato: 50, oil: 12 }, water: 40, meat: 'lamb' },
  { id: 'ojja', name: 'Ojja with merguez', also: 'shakshuka eggs sausage', plate: { egg: 100, merguez: 70, tomato: 130, vegetables: 60, oil: 15 }, meat: 'merguez' },
  { id: 'shakshuka', name: 'Chakchouka with eggs', also: 'shakshuka ojja', plate: { egg: 100, tomato: 150, vegetables: 100, oil: 15 }, meat: 'merguez' },
  { id: 'kafteji', name: 'Kafteji', also: 'keftegi fried vegetables', plate: { fries: 100, vegetables: 150, egg: 100, oil: 15 }, meat: 'merguez' },
  { id: 'lablabi', name: 'Lablabi with egg and tuna', also: 'leblebi chickpea soup', plate: { chickpeas: 200, bread: 80, egg: 50, tuna: 30, oil: 15 }, water: 200, meat: 'tuna' },
  { id: 'brik', name: 'Brik with egg and tuna, one', also: 'brick', plate: { pastry: 20, egg: 50, tuna: 25, potato: 20, oil: 12 }, meat: 'tuna' },
  { id: 'chorba', name: 'Chorba, one bowl', also: 'chorba frik soup', plate: { barley: 80, lamb: 30, tomato: 60, vegetables: 30, oil: 7 }, water: 150, meat: 'lamb' },
  { id: 'mechouia', name: 'Slata mechouia', also: 'grilled salad', plate: { vegetables: 150, tuna: 25, egg: 25, olives: 10, oil: 12 }, meat: 'tuna' },
  { id: 'salade', name: 'Tunisian salad', also: 'slata tounsia', plate: { vegetables: 180, tuna: 30, egg: 25, olives: 10, oil: 10 }, meat: 'tuna' },
  { id: 'fricasse', name: 'Fricassé, one', also: 'fricassee sandwich', plate: { bread: 60, tuna: 20, egg: 15, potato: 20, olives: 5, oil: 10 }, meat: 'tuna' },
];

export const PLATES = [
  { value: 'small', label: 'Small', times: 0.7 },
  { value: 'normal', label: 'Normal', times: 1 },
  { value: 'big', label: 'Big', times: 1.4 },
] as const;
export type Plate = (typeof PLATES)[number]['value'];

/** One tap adds this much. A palm of meat, a tablespoon of oil, a quarter baguette. */
const MEAT_G = 80;
const OIL_G = 13.5;
const BREAD_G = 60;

export type Extras = { meat: number; oil: number; bread: number };
export const NO_EXTRAS: Extras = { meat: 0, oil: 0, bread: 0 };

const of = (part: Part, grams: number) => ({ kcal: (PARTS[part][1] * grams) / 100, protein_g: (PARTS[part][2] * grams) / 100 });

export function countDish(dish: Dish, plate: Plate, extras: Extras) {
  const { times } = PLATES.find((p) => p.value === plate)!;
  const all = [
    ...(Object.entries(dish.plate) as [Part, number][]).map(([part, grams]) => of(part, grams * times)),
    of(dish.meat, extras.meat * MEAT_G),
    of('oil', extras.oil * OIL_G),
    of('bread', extras.bread * BREAD_G),
  ];
  return { kcal: all.reduce((sum, p) => sum + p.kcal, 0), protein_g: all.reduce((sum, p) => sum + p.protein_g, 0) };
}

export function plateGrams(dish: Dish, plate: Plate): number {
  const { times } = PLATES.find((p) => p.value === plate)!;
  return (Object.values(dish.plate).reduce((sum, g) => sum + g, 0) + (dish.water ?? 0)) * times;
}

/** "250 g couscous, 100 g chicken", the biggest first. */
export function describePlate(dish: Dish, plate: Plate): string {
  const { times } = PLATES.find((p) => p.value === plate)!;
  return (Object.entries(dish.plate) as [Part, number][])
    .sort((a, b) => b[1] - a[1])
    .map(([part, grams]) => `${Math.round((grams * times) / 5) * 5} g ${PARTS[part][0]}`)
    .join(', ');
}

/** How it reads in the food log: "Couscous with lamb, big, extra meat, 2 × bread". */
export function nameMeal(dish: Dish, plate: Plate, extras: Extras): string {
  const added = [['extra meat', extras.meat], ['extra oil', extras.oil], ['bread', extras.bread]] as const;
  return [
    dish.name,
    ...(plate === 'normal' ? [] : [plate]),
    ...added.filter(([, n]) => n > 0).map(([what, n]) => (n > 1 ? `${n} × ${what}` : what)),
  ].join(', ');
}

export function searchDishes(search: string): Dish[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return DISHES.filter((d) => words.every((w) => `${d.name} ${d.also ?? ''}`.toLowerCase().includes(w)));
}

import { MADE_OF, type Avoid } from './avoid.ts';
import { INGREDIENTS, type Ingredient } from './ingredients.ts';

/**
 * Our own simple recipes, each for one portion. Amounts are in grams (millilitres
 * for milk) as you buy the food: raw meat, dry rice. They live in the app, so
 * they work without internet.
 */
export type Recipe = {
  name: string;
  minutes: number;
  meal: 'breakfast' | 'main' | 'snack';
  needs: Partial<Record<Ingredient, number>>;
  /** Good to add, but it works without. */
  nice?: Partial<Record<Ingredient, number>>;
  /** Things most kitchens have. Not counted, because they add next to nothing. */
  also?: string;
  /** Never name an extra that someone may avoid, such as nuts. The app leaves it out, so the text must too. */
  steps: string[];
};

export const RECIPES: Recipe[] = [
  {
    name: 'Banana oats', minutes: 7, meal: 'breakfast',
    needs: { oats: 70, milk: 250, banana: 120 }, nice: { peanutbutter: 20, whey: 25 }, also: 'cinnamon',
    steps: ['Simmer the oats in the milk for 5 minutes, stirring.', 'Take off the heat and stir in the protein powder, if you use it.', 'Top with sliced banana and the other extras.'],
  },
  {
    name: 'Overnight oats with berries', minutes: 5, meal: 'breakfast',
    needs: { oats: 60, milk: 150, greek: 120 }, nice: { berries: 80, chia: 10, honey: 10 },
    steps: ['Mix everything except the berries in a jar.', 'Leave it in the fridge overnight.', 'Add the berries and eat it cold.'],
  },
  {
    name: 'Scrambled eggs on toast', minutes: 8, meal: 'breakfast',
    needs: { egg: 150, bread: 80, oil: 5 }, nice: { spinach: 50, tomato: 80 }, also: 'salt, pepper',
    steps: ['Fry the spinach and tomato for 2 minutes, if you use them.', 'Pour in the beaten eggs and stir slowly on low heat until just set.', 'Serve on toast.'],
  },
  {
    name: 'Shakshuka', minutes: 25, meal: 'breakfast',
    needs: { egg: 150, cantomato: 300, onion: 60, oil: 10 }, nice: { pepper: 80, feta: 30, bread: 60 }, also: 'garlic, cumin, paprika, salt',
    steps: ['Fry the onion and pepper in the oil for 6 minutes.', 'Add the spices and tomatoes and simmer for 10 minutes.', 'Make small wells, crack in the eggs, cover, and cook until the whites are set.', 'Crumble feta on top and eat with bread.'],
  },
  {
    name: 'Yogurt bowl with fruit', minutes: 3, meal: 'breakfast',
    needs: { greek: 250, banana: 120 }, nice: { berries: 80, walnuts: 20, honey: 10, oats: 30 },
    steps: ['Put the yogurt in a bowl.', 'Add the sliced banana and everything else on top.'],
  },
  {
    name: 'Banana egg pancakes', minutes: 12, meal: 'breakfast',
    needs: { banana: 120, egg: 100, oats: 40, oil: 5 }, nice: { berries: 60, honey: 10 },
    steps: ['Mash or blend the banana, eggs and oats into a batter.', 'Fry small pancakes in the oil on medium heat, about 2 minutes a side.', 'Top with berries and honey.'],
  },
  {
    name: 'Avocado egg toast', minutes: 10, meal: 'breakfast',
    needs: { bread: 80, avocado: 80, egg: 100 }, nice: { tomato: 60 }, also: 'lemon, salt, chilli flakes',
    steps: ['Boil the eggs for 7 minutes, then cool and peel them.', 'Mash the avocado with lemon and salt and spread it on toast.', 'Slice the eggs and tomato on top.'],
  },
  {
    name: 'Chicken rice bowl', minutes: 25, meal: 'main',
    needs: { chicken: 180, rice: 80, oil: 10 }, nice: { broccoli: 120, carrot: 60, soy: 15 }, also: 'garlic, pepper',
    steps: ['Cook the rice.', 'Fry the chicken in strips in the oil for 8 minutes, until no pink is left.', 'Add the vegetables and a splash of water, cover, and cook for 4 minutes.', 'Season with soy sauce and serve on the rice.'],
  },
  {
    name: 'Chicken pasta in tomato sauce', minutes: 25, meal: 'main',
    needs: { chicken: 160, pasta: 90, cantomato: 200, oil: 10 }, nice: { onion: 50, spinach: 50, mozzarella: 30 }, also: 'garlic, dried basil, salt',
    steps: ['Boil the pasta.', 'Fry the onion and the chicken in pieces for 8 minutes, until no pink is left.', 'Add the tomatoes and herbs and simmer for 8 minutes.', 'Stir in the spinach and pasta, and top with mozzarella.'],
  },
  {
    name: 'Chicken wrap', minutes: 15, meal: 'main',
    needs: { chicken: 150, tortilla: 100, oil: 5 }, nice: { lettuce: 40, tomato: 80, greek: 40, avocado: 50 }, also: 'paprika, salt, lemon',
    steps: ['Fry the chicken in strips with paprika for 8 minutes, until no pink is left.', 'Warm the tortillas.', 'Fill them with everything and roll them up.'],
  },
  {
    name: 'Tray-baked chicken and potatoes', minutes: 50, meal: 'main',
    needs: { thigh: 200, potato: 300, oil: 10 }, nice: { carrot: 100, onion: 60 }, also: 'garlic, rosemary, lemon, salt',
    steps: ['Heat the oven to 200 °C.', 'Cut the vegetables in chunks and toss everything in the oil and herbs.', 'Roast for 40 minutes. The chicken is done when its juices run clear.'],
  },
  {
    name: 'Chicken couscous', minutes: 20, meal: 'main',
    needs: { chicken: 160, couscous: 80, oil: 10 }, nice: { zucchini: 120, chickpeas: 80, carrot: 60 }, also: 'cumin, turmeric, salt',
    steps: ['Fry the chicken in pieces with the spices for 6 minutes.', 'Add the vegetables, chickpeas and a glass of water, and simmer for 8 minutes.', 'Pour boiling water over the couscous, cover for 5 minutes, and fluff it with a fork.'],
  },
  {
    name: 'Chicken coconut curry', minutes: 30, meal: 'main',
    needs: { chicken: 170, coconut: 100, rice: 75, onion: 60 }, nice: { spinach: 60, pepper: 80 }, also: 'curry powder, garlic, ginger, salt',
    steps: ['Cook the rice.', 'Fry the onion with the curry powder for 4 minutes.', 'Add the chicken in pieces, then the coconut milk, and simmer for 12 minutes, until no pink is left.', 'Stir in the vegetables for the last 4 minutes.'],
  },
  {
    name: 'Spaghetti bolognese', minutes: 35, meal: 'main',
    needs: { beefmince: 150, pasta: 90, cantomato: 250, onion: 60, oil: 5 }, nice: { carrot: 60, mushroom: 60 }, also: 'garlic, oregano, salt',
    steps: ['Fry the onion, carrot and mushrooms for 5 minutes.', 'Add the mince and brown it well.', 'Add the tomatoes and herbs and simmer for 20 minutes.', 'Serve on the pasta.'],
  },
  {
    name: 'Beef and bean chilli', minutes: 35, meal: 'main',
    needs: { beefmince: 150, beans: 150, cantomato: 250, onion: 60 }, nice: { pepper: 80, corn: 60, rice: 60 }, also: 'cumin, chilli powder, garlic, salt',
    steps: ['Brown the mince with the onion.', 'Add the spices, tomatoes, beans and vegetables.', 'Simmer for 25 minutes and serve with rice.'],
  },
  {
    name: 'Steak, potatoes and green beans', minutes: 30, meal: 'main',
    needs: { steak: 180, potato: 300, oil: 10 }, nice: { greenbeans: 120 }, also: 'garlic, salt, pepper',
    steps: ['Boil the potatoes for 18 minutes. Add the beans for the last 5.', 'Fry the steak in a very hot pan, 2 to 4 minutes a side.', 'Let the steak rest for 5 minutes before you cut it.'],
  },
  {
    name: 'Beef stir-fry with noodles', minutes: 20, meal: 'main',
    needs: { steak: 150, noodles: 75, soy: 20, oil: 10 }, nice: { broccoli: 100, pepper: 80, carrot: 60 }, also: 'garlic, ginger',
    steps: ['Cook the noodles.', 'Fry the beef in thin strips on high heat for 2 minutes and take it out.', 'Fry the vegetables for 4 minutes.', 'Put everything back with the soy sauce and toss for 1 minute.'],
  },
  {
    name: 'Kofta with bulgur salad', minutes: 25, meal: 'main',
    needs: { lamb: 140, bulgur: 70, onion: 40 }, nice: { tomato: 100, cucumber: 100, greek: 60 }, also: 'parsley, cumin, lemon, salt',
    steps: ['Mix the mince with grated onion, cumin and salt, and shape it into fingers.', 'Fry or grill them for 10 minutes, until cooked through.', 'Cook the bulgur and mix it with the chopped vegetables, parsley and lemon.', 'Serve with yogurt.'],
  },
  {
    name: 'Turkey burger in pita', minutes: 20, meal: 'main',
    needs: { turkey: 160, pita: 80, oil: 5 }, nice: { lettuce: 30, tomato: 80, onion: 30, greek: 40 }, also: 'paprika, salt, pepper',
    steps: ['Shape the seasoned mince into a flat burger.', 'Fry for 5 to 6 minutes a side, until no pink is left.', 'Serve in the pita with the vegetables and yogurt.'],
  },
  {
    name: 'Turkey sweet potato skillet', minutes: 25, meal: 'main',
    needs: { turkey: 160, sweetpotato: 250, oil: 10 }, nice: { pepper: 80, spinach: 60, onion: 50 }, also: 'cumin, paprika, salt',
    steps: ['Fry the sweet potato in small cubes for 10 minutes with the lid on.', 'Push it aside and brown the mince.', 'Add the vegetables and spices and cook for 5 minutes.'],
  },
  {
    name: 'Baked salmon with rice', minutes: 25, meal: 'main',
    needs: { salmon: 160, rice: 75 }, nice: { broccoli: 150, soy: 10, honey: 5 }, also: 'lemon, garlic',
    steps: ['Heat the oven to 200 °C and start the rice.', 'Brush the salmon with soy sauce and honey.', 'Bake it for 12 to 15 minutes, with the broccoli beside it.'],
  },
  {
    name: 'White fish with potatoes', minutes: 30, meal: 'main',
    needs: { cod: 200, potato: 300, oil: 15 }, nice: { peas: 100, tomato: 100 }, also: 'lemon, parsley, salt',
    steps: ['Boil the potatoes for 18 minutes.', 'Fry the fish in the oil for 3 to 4 minutes a side, until it flakes.', 'Heat the peas and serve with lemon.'],
  },
  {
    name: 'Tuna pasta', minutes: 15, meal: 'main',
    needs: { tuna: 120, pasta: 90, cantomato: 200, oil: 10 }, nice: { onion: 50, corn: 60, spinach: 40 }, also: 'garlic, chilli flakes, salt',
    steps: ['Boil the pasta.', 'Fry the onion, add the tomatoes and simmer for 8 minutes.', 'Stir in the tuna, vegetables and pasta.'],
  },
  {
    name: 'Tuna and bean salad', minutes: 8, meal: 'main',
    needs: { tuna: 120, beans: 150, oil: 10 }, nice: { onion: 30, tomato: 100, cucumber: 100, bread: 60 }, also: 'lemon, salt, pepper',
    steps: ['Drain the tuna and beans.', 'Chop the vegetables.', 'Mix everything with oil and lemon.'],
  },
  {
    name: 'Sardines on toast', minutes: 6, meal: 'main',
    needs: { sardines: 90, bread: 80 }, nice: { tomato: 100, cucumber: 80 }, also: 'lemon, pepper',
    steps: ['Toast the bread.', 'Mash the sardines on it with lemon and pepper.', 'Add the sliced vegetables.'],
  },
  {
    name: 'Garlic shrimp with rice', minutes: 20, meal: 'main',
    needs: { shrimp: 200, rice: 80, oil: 10 }, nice: { zucchini: 120, peas: 60 }, also: 'garlic, lemon, chilli flakes',
    steps: ['Cook the rice.', 'Fry the vegetables for 4 minutes.', 'Add the shrimp and garlic and fry for 3 to 4 minutes, until pink all through.', 'Finish with lemon.'],
  },
  {
    name: 'Lentil soup', minutes: 35, meal: 'main',
    needs: { lentils: 90, onion: 60, carrot: 80, oil: 10 }, nice: { cantomato: 120, spinach: 50, bread: 60 }, also: 'cumin, garlic, lemon, salt',
    steps: ['Fry the onion and carrot for 5 minutes.', 'Add the lentils, spices, tomatoes and 700 ml of water.', 'Simmer for 25 minutes, until soft.', 'Stir in the spinach and lemon.'],
  },
  {
    name: 'Lentils with rice and fried onions', minutes: 40, meal: 'main',
    needs: { lentils: 70, rice: 60, onion: 120, oil: 15 }, nice: { greek: 100, cucumber: 80 }, also: 'cumin, salt',
    steps: ['Boil the lentils for 15 minutes.', 'Add the rice and cumin and cook until the water is gone.', 'Fry the onions slowly until deep brown.', 'Serve the onions on top, with yogurt and cucumber.'],
  },
  {
    name: 'Chickpea spinach curry', minutes: 25, meal: 'main',
    needs: { chickpeas: 200, cantomato: 200, onion: 60, oil: 10 }, nice: { spinach: 80, coconut: 50, rice: 60 }, also: 'curry powder, garlic, ginger, salt',
    steps: ['Fry the onion with the spices for 5 minutes.', 'Add the tomatoes, coconut milk and chickpeas and simmer for 12 minutes.', 'Stir in the spinach and serve with rice.'],
  },
  {
    name: 'Tofu vegetable stir-fry', minutes: 25, meal: 'main',
    needs: { tofu: 200, soy: 20, oil: 10, rice: 70 }, nice: { broccoli: 100, pepper: 80, mushroom: 60, carrot: 60 }, also: 'garlic, ginger',
    steps: ['Cook the rice.', 'Fry the tofu in cubes until golden, about 8 minutes, and take it out.', 'Fry the vegetables for 4 minutes.', 'Put the tofu back with the soy sauce.'],
  },
  {
    name: 'Egg fried rice', minutes: 15, meal: 'main',
    needs: { egg: 150, rice: 80, soy: 15, oil: 10 }, nice: { peas: 80, carrot: 60, shrimp: 80 }, also: 'garlic',
    steps: ['Cook the rice and let it steam dry.', 'Scramble the eggs and take them out.', 'Fry the vegetables and shrimp until the shrimp are pink all through.', 'Add the rice, eggs and soy sauce and fry for 2 minutes.'],
  },
  {
    name: 'Vegetable omelette with potatoes', minutes: 25, meal: 'main',
    needs: { egg: 180, potato: 200, oil: 10 }, nice: { pepper: 60, onion: 50, cheddar: 30 }, also: 'salt, pepper',
    steps: ['Fry the potato in thin slices with the onion for 12 minutes, with the lid on.', 'Add the pepper, then the beaten eggs.', 'Cook on low heat until set, and top with cheese.'],
  },
  {
    name: 'Quinoa feta salad', minutes: 20, meal: 'main',
    needs: { quinoa: 80, feta: 60, oil: 10 }, nice: { chickpeas: 100, cucumber: 100, tomato: 100 }, also: 'lemon, parsley',
    steps: ['Cook the quinoa for 15 minutes and let it cool a little.', 'Chop the vegetables.', 'Mix everything with oil and lemon.'],
  },
  {
    name: 'Baked aubergine with chickpeas', minutes: 40, meal: 'main',
    needs: { aubergine: 300, chickpeas: 150, cantomato: 200, oil: 15 }, nice: { feta: 40, pita: 60 }, also: 'garlic, cumin, paprika, salt',
    steps: ['Heat the oven to 200 °C.', 'Roast the aubergine in cubes with the oil for 20 minutes.', 'Add the tomatoes, chickpeas and spices and bake for 15 minutes more.', 'Crumble feta on top and eat with pita.'],
  },
  {
    name: 'Hummus pita plate', minutes: 5, meal: 'snack',
    needs: { hummus: 80, pita: 80 }, nice: { carrot: 80, cucumber: 100, egg: 50 },
    steps: ['Warm the pita.', 'Cut the vegetables in sticks and dip everything in the hummus.'],
  },
  {
    name: 'Recovery shake', minutes: 3, meal: 'snack',
    needs: { whey: 30, milk: 300, banana: 120 }, nice: { peanutbutter: 15, oats: 30 },
    steps: ['Blend everything until smooth.', 'Without a blender, shake the powder and milk and eat the banana beside it.'],
  },
  {
    name: 'Cottage cheese with fruit', minutes: 3, meal: 'snack',
    needs: { cottage: 200 }, nice: { berries: 80, apple: 100, honey: 10, walnuts: 15 },
    steps: ['Put the cottage cheese in a bowl.', 'Add everything else on top.'],
  },
  {
    name: 'Apple with peanut butter', minutes: 2, meal: 'snack',
    needs: { apple: 180, peanutbutter: 25 },
    steps: ['Slice the apple and dip it in the peanut butter.'],
  },
  {
    name: 'Date energy bites', minutes: 10, meal: 'snack',
    needs: { dates: 50, almonds: 25, oats: 20 }, nice: { cocoa: 5, tahini: 10 },
    steps: ['Take the stones out of the dates.', 'Chop or blend everything into a sticky dough.', 'Roll it into 4 balls. They keep for a week in the fridge.'],
  },
];

/**
 * Ingredients that usually cost a lot for one meal. Our own rough guess, because
 * prices differ by country and shop. Eggs, lentils, canned fish and chicken are not in it.
 */
const PRICEY = new Set<Ingredient>([
  'beefmince', 'steak', 'lamb', 'turkey', 'salmon', 'cod', 'shrimp', 'feta', 'mozzarella', 'quinoa', 'avocado', 'whey', 'almonds', 'walnuts',
]);

const keys = (amounts: Recipe['needs'] | undefined) => Object.keys(amounts ?? {}) as Ingredient[];

export type Kitchen = { have: Set<Ingredient>; never: Set<Ingredient>; avoid: Set<Avoid> };

/** Left out of every recipe, by name or because it is in a group like nuts. */
export function isOut(kitchen: Kitchen, key: Ingredient): boolean {
  const group = MADE_OF[key];
  return kitchen.never.has(key) || (group !== undefined && kitchen.avoid.has(group));
}

export type Idea = {
  recipe: Recipe;
  /** The needed ingredients, plus the extras that are in the kitchen. */
  uses: { key: Ingredient; grams: number }[];
  missing: Ingredient[];
  /** How many of the needed ingredients are expensive. */
  pricey: number;
  kcal: number;
  protein_g: number;
};

export function toIdea(recipe: Recipe, kitchen: Kitchen): Idea {
  const extras = keys(recipe.nice).filter((k) => kitchen.have.has(k) && !isOut(kitchen, k));
  const uses = [
    ...keys(recipe.needs).map((key) => ({ key, grams: recipe.needs[key]! })),
    ...extras.map((key) => ({ key, grams: recipe.nice![key]! })),
  ];
  const sum = (column: 1 | 2) => uses.reduce((total, u) => total + (INGREDIENTS[u.key][column] * u.grams) / 100, 0);
  return {
    recipe,
    uses,
    missing: keys(recipe.needs).filter((k) => !kitchen.have.has(k)),
    pricey: keys(recipe.needs).filter((k) => PRICEY.has(k)).length,
    kcal: sum(1),
    protein_g: sum(2),
  };
}

/**
 * Best first: fewest things to buy, then what fits in the calories left, then
 * what is cheap, then most protein. Recipes that need something the person never eats are left out.
 */
export function suggestRecipes(kitchen: Kitchen, kcalLeft: number | null): Idea[] {
  const tooMuch = (idea: Idea) => (kcalLeft !== null && idea.kcal > kcalLeft ? 1 : 0);
  return RECIPES.filter((r) => !keys(r.needs).some((k) => isOut(kitchen, k)))
    .map((r) => toIdea(r, kitchen))
    .sort((a, b) => a.missing.length - b.missing.length || tooMuch(a) - tooMuch(b) || a.pricey - b.pricey || b.protein_g - a.protein_g);
}

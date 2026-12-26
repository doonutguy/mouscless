/**
 * What the recipes are made of, per 100 g as you buy it (raw or dry): name,
 * calories, protein in grams. Source: USDA FoodData Central, SR Legacy (public
 * domain), read from the tempo-food-db copy.
 */
type Item = readonly [name: string, kcal: number, protein: number];

export const SHELVES = [
  {
    name: 'Meat and fish',
    items: {
      chicken: ['Chicken breast', 120, 22.5],
      thigh: ['Chicken thigh', 121, 19.7],
      beefmince: ['Lean beef mince', 176, 20],
      steak: ['Beef steak', 131, 22.1],
      lamb: ['Lamb mince', 282, 16.6],
      turkey: ['Turkey mince', 150, 18.7],
      salmon: ['Salmon', 208, 20.4],
      cod: ['White fish', 82, 17.8],
      tuna: ['Canned tuna', 86, 19.4],
      sardines: ['Canned sardines', 208, 24.6],
      shrimp: ['Shrimp', 85, 20.1],
    },
  },
  {
    name: 'Eggs and dairy',
    items: {
      egg: ['Eggs', 143, 12.6],
      milk: ['Milk', 61, 3.2],
      greek: ['Greek yogurt', 97, 9],
      cottage: ['Cottage cheese', 98, 11.1],
      feta: ['Feta', 265, 14.2],
      mozzarella: ['Mozzarella', 299, 22.2],
      cheddar: ['Cheddar', 403, 22.9],
    },
  },
  {
    name: 'Grains and bread',
    items: {
      rice: ['Rice', 365, 7.1],
      pasta: ['Pasta', 371, 13],
      noodles: ['Egg noodles', 384, 14.2],
      couscous: ['Couscous', 376, 12.8],
      bulgur: ['Bulgur', 342, 12.3],
      quinoa: ['Quinoa', 368, 14.1],
      oats: ['Oats', 379, 13.2],
      bread: ['Wholemeal bread', 252, 12.5],
      pita: ['Pita bread', 275, 9.1],
      tortilla: ['Tortillas', 306, 8.2],
    },
  },
  {
    name: 'Beans and plant protein',
    items: {
      lentils: ['Lentils', 352, 24.6],
      chickpeas: ['Canned chickpeas', 139, 7.1],
      beans: ['Canned beans', 84, 5.2],
      tofu: ['Tofu', 144, 17.3],
      hummus: ['Hummus', 237, 7.8],
    },
  },
  {
    name: 'Vegetables',
    items: {
      potato: ['Potatoes', 77, 2.1],
      sweetpotato: ['Sweet potatoes', 86, 1.6],
      onion: ['Onions', 40, 1.1],
      tomato: ['Tomatoes', 18, 0.9],
      cantomato: ['Canned tomatoes', 16, 0.8],
      pepper: ['Peppers', 26, 1],
      broccoli: ['Broccoli', 34, 2.8],
      spinach: ['Spinach', 23, 2.9],
      carrot: ['Carrots', 41, 0.9],
      cucumber: ['Cucumber', 15, 0.7],
      zucchini: ['Courgette', 17, 1.2],
      aubergine: ['Aubergine', 25, 1],
      mushroom: ['Mushrooms', 22, 3.1],
      peas: ['Peas', 77, 5.2],
      corn: ['Sweetcorn', 64, 2],
      greenbeans: ['Green beans', 31, 1.8],
      lettuce: ['Lettuce', 15, 1.4],
      avocado: ['Avocado', 160, 2],
    },
  },
  {
    name: 'Fruit, nuts and extras',
    items: {
      banana: ['Bananas', 89, 1.1],
      berries: ['Berries', 57, 0.7],
      apple: ['Apples', 52, 0.3],
      dates: ['Dates', 277, 1.8],
      peanutbutter: ['Peanut butter', 598, 22.2],
      almonds: ['Almonds', 579, 21.2],
      walnuts: ['Walnuts', 654, 15.2],
      chia: ['Chia seeds', 486, 16.5],
      tahini: ['Tahini', 595, 17],
      honey: ['Honey', 304, 0.3],
      oil: ['Olive oil', 884, 0],
      coconut: ['Coconut milk', 197, 2],
      soy: ['Soy sauce', 53, 8.1],
      whey: ['Whey protein', 352, 78.1],
      cocoa: ['Cocoa powder', 228, 19.6],
    },
  },
] as const satisfies readonly { name: string; items: Record<string, Item> }[];

type KeysOf<S> = S extends { items: infer I } ? keyof I & string : never;
export type Ingredient = KeysOf<(typeof SHELVES)[number]>;

export const INGREDIENTS = Object.assign({}, ...SHELVES.map((s) => s.items)) as Record<Ingredient, Item>;

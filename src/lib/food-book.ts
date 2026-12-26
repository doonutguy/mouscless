/** Name, calories and protein per 100 g. */
export type BookFood = [name: string, kcal: number, protein: number];

const MIN_LETTERS = 3;

/**
 * Searches the food book in food-book.json, which is part of the app and so
 * works without internet. Source: USDA FoodData Central, SR Legacy (public
 * domain), read from the tempo-food-db copy. Shorter names come first, because
 * they are the plain foods.
 */
export function searchBook(book: BookFood[], search: string, limit: number): BookFood[] {
  const words = search.toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (words.join('').length < MIN_LETTERS) return [];
  // Whole words, or the start of one, so that "egg" doesn't find "veggie".
  const starts = words.map((w) => new RegExp(`(^|[^a-z])${w.replace(/[^a-z0-9%]/g, '.')}`, 'i'));
  const found: BookFood[] = [];
  for (const food of book) {
    if (starts.every((s) => s.test(food[0]))) found.push(food);
    if (found.length === limit) break;
  }
  return found;
}

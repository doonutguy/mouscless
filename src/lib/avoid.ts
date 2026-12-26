/**
 * Foods the person doesn't eat, picked on the phone under "Foods I avoid".
 * This is a preference, not allergy protection: names are short, recipes
 * change, and strangers fill in the barcode database, so it can miss things.
 *
 * Coconut and nutmeg are not nuts here. The French words are there because many
 * packets in the barcode database are French.
 */
import type { Ingredient } from './ingredients.ts';

export const AVOIDS = [
  { value: 'nuts', label: 'Nuts and peanuts', word: 'nuts' },
  { value: 'pork', label: 'Pork', word: 'pork' },
  { value: 'alcohol', label: 'Alcohol', word: 'alcohol' },
] as const;
export type Avoid = (typeof AVOIDS)[number]['value'];

/** Sure means it is in there. Otherwise it often is. */
export type Warning = { what: Avoid; sure: boolean };

/** Kitchen ingredients that are the avoided food itself. */
export const MADE_OF: Partial<Record<Ingredient, Avoid>> = { peanutbutter: 'nuts', almonds: 'nuts', walnuts: 'nuts' };

/** Things that can hide in an ingredient that is otherwise fine. */
export const HIDDEN: { ingredient: Ingredient; what: Avoid; note: string }[] = [
  { ingredient: 'soy', what: 'alcohol', note: 'Brewed soy sauce has a little alcohol in it from the brewing.' },
  { ingredient: 'tortilla', what: 'pork', note: 'Some tortillas are made with lard, which is pork fat.' },
  { ingredient: 'greek', what: 'pork', note: 'Some yogurts have gelatin in them, which can come from pigs.' },
];

const words = (list: string) => new RegExp(`(^|[^a-z])(${list})(?![a-z])`);

const RULES: Record<Avoid, { harmless: RegExp; sure: RegExp; maybe: RegExp }> = {
  nuts: {
    harmless: /dough ?nuts?|do-?nuts?|coconuts?|noix de (coco|muscade|veau|jambon)|nutmeg|water ?chestnuts?|squash.*butternut|butternut squash|corn ?nuts|grape-nuts|breadnut/g,
    sure: words(
      "[a-z]*nuts?|nutty|nutella|almonds?|cashews?|pecans?|pistachios?|filberts?|macadamias?|pignoli|marzipan|pralines?|nougats?|satay|baklava|frangipane|gianduja|amarett[io]|macarons?|dukkah|pad thai|arachis|toblerone|snickers|reese'?s|reesesticks|goobers|nutrageous|noix|noisettes?|amandes?|arachides?|cacahuetes?|pistaches?|cajou|pralinee?",
    ),
    // Many sweets and snacks can hold nuts. Warning about all of them would only be noise.
    maybe: words('pesto|granola|muesli|trail mix'),
  },
  pork: {
    harmless: /meatless [a-z]+|vegetarian [a-z]+|vegan [a-z]+|[a-z]+, meatless/g,
    sure: words('pork|ham|bacon|lard|prosciutto|pancetta|chorizo|mortadella|gammon|spareribs|carnitas|porc|jambon|lardons?|saucisson|cochon|boudin'),
    maybe: words('sausages?|salami|pepperoni|frankfurters?|hot dogs?|bologna|bratwurst|knackwurst|liverwurst|luncheon meat|gelatins?|gelatine|marshmallows?|gumm(y|ies)|saucisses?|charcuterie'),
  },
  alcohol: {
    harmless: /non[- ]?alcoholic|alcohol[- ]free|sans alcool|root beer|ginger ale|wine vinegar|vinegar.*wine|beer nuts/g,
    sure: words('beers?|wines?|vodka|whisk(e)?y|rum|gin|liqueurs?|sake|champagne|prosecco|tequila|brandy|cognac|bourbon|lager|ale|stout|sherry|vermouth|amaretto|alcohol(ic)?|vin|biere|rhum|alcool'),
    maybe: words('cider|cidre|tiramisu|vanilla extract|cocktail|eggnog'),
  },
};
const OTHER_MEAT = words('turkey|beef|chicken|veal|halal');
const NAMED_PORK = words('pork|porc|lard|jambon|cochon');

/** What the words of a name give away. */
export function warningsIn(text: string): Warning[] {
  const plain = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return AVOIDS.flatMap(({ value: what }) => {
    const { harmless, sure, maybe } = RULES[what];
    const rest = plain.replace(harmless, ' ');
    if (sure.test(rest)) {
      // "Bacon, turkey" and "Beer, non-alcoholic" are probably fine, but worth a look.
      const doubt =
        (what === 'pork' && OTHER_MEAT.test(rest) && !NAMED_PORK.test(rest)) ||
        (what === 'alcohol' && /non[- ]?alcoholic|alcohol[- ]free|sans alcool/.test(plain));
      return [{ what, sure: !doubt }];
    }
    return maybe.test(rest) ? [{ what, sure: false }] : [];
  });
}

/** One warning for each thing. A sure one wins. */
export function mergeWarnings(all: Warning[]): Warning[] {
  return AVOIDS.flatMap(({ value: what }) => {
    const same = all.filter((w) => w.what === what);
    return same.length > 0 ? [{ what, sure: same.some((w) => w.sure) }] : [];
  });
}

/** How warnings are kept with a scanned food: "nuts pork?". */
export const packWarnings = (all: Warning[]) => mergeWarnings(all).map((w) => `${w.what}${w.sure ? '' : '?'}`).join(' ') || null;

function unpackWarnings(text: string | null | undefined): Warning[] {
  return (text ?? '').split(' ').flatMap((part) => {
    const found = AVOIDS.find((a) => a.value === part.replace('?', ''));
    return found ? [{ what: found.value, sure: !part.endsWith('?') }] : [];
  });
}

/** The warnings that matter to this person. */
export function warningsFor(food: { name: string; contains?: string | null }, avoid: ReadonlySet<Avoid>): Warning[] {
  if (avoid.size === 0) return [];
  return mergeWarnings([...unpackWarnings(food.contains), ...warningsIn(food.name)]).filter((w) => avoid.has(w.what));
}

export function describeWarning({ what, sure }: Warning): string {
  const { word } = AVOIDS.find((a) => a.value === what)!;
  return sure ? `Has ${word}` : `May have ${word}`;
}

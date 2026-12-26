/**
 * All papers in the study section, and which ones to suggest. The phone picks
 * them itself, from the check-ins and the plan. Nothing is sent anywhere.
 */
import type { Area, CheckIn } from '../pain.ts';
import type { Focus } from '../plan.ts';
import type { Quality } from '../qualities.ts';
import { BASIC_LINKS, BASICS } from './basics.ts';
import { CARE_LINKS, CARE_PAPERS } from './care.ts';
import { SHELVES, type AnyPaper, type LinkedPaper, type Paper, type Shelf } from './types.ts';
import { WOMEN_LINKS, WOMEN_PAPERS } from './women.ts';

export const PAPERS: Paper[] = [...BASICS, ...CARE_PAPERS, ...WOMEN_PAPERS];
export const LINKS: LinkedPaper[] = [...BASIC_LINKS, ...CARE_LINKS, ...WOMEN_LINKS];

const byLevel = (a: AnyPaper, b: AnyPaper) => a.level - b.level;
/** Shelf by shelf, the easiest first. */
export const ALL: AnyPaper[] = SHELVES.flatMap((s) => [...PAPERS, ...LINKS].filter((p) => p.shelf === s).sort(byLevel));

export const findPaper = (id: string): AnyPaper | undefined => ALL.find((p) => p.id === id);
export const onShelf = (shelf: Shelf) => ALL.filter((p) => p.shelf === shelf);
/** Only linked papers carry their own title. The others have their whole text in the app. */
export const isLinked = (p: AnyPaper): p is LinkedPaper => 'title' in p;

/** A paper about one body part comes before a paper about several, and then the easier one. */
export const papersFor = (want: { area?: Area; quality?: Quality }) =>
  ALL.filter((p) => (want.area && p.areas?.includes(want.area)) || (want.quality && p.qualities?.includes(want.quality))).sort(
    (a, b) => (want.area ? (a.areas?.length ?? 0) - (b.areas?.length ?? 0) : 0) || byLevel(a, b),
  );

/** A place counts because it hurt, or because the plan goes easy on it. */
export type Place = { area: Area; from: 'checkin' | 'plan' };
export type Why = { first: true } | { next: true } | Place | { nights: true } | { tired: true } | { focus: Focus };
export type Suggestion = { paper: AnyPaper; why: Why };

const FOCUS_QUALITIES: Record<Focus, Quality[]> = {
  strength: ['strength'],
  power: ['speed', 'explosiveness'],
  engine: ['stamina', 'endurance'],
};

/** Less sleep or energy than this makes sleep a topic. Ours. */
const SHORT_NIGHT = 7;
const LOW_ENERGY = 4;
const MOST_PLACES = 3;

/** The places that hurt, the worst first, and then the ones the plan goes easy on. */
export function placesOf(checkIn: CheckIn | null, easyOn: readonly Area[] = []): Place[] {
  const sore = Object.entries(checkIn?.pains ?? {}).sort((a, b) => b[1] - a[1]).map(([area]) => area as Area);
  return [...sore.map((area) => ({ area, from: 'checkin' as const })), ...easyOn.filter((a) => !sore.includes(a)).map((area) => ({ area, from: 'plan' as const }))];
}

export const isTired = (c: CheckIn | null) => !!c && ((c.sleep_hours !== null && c.sleep_hours < SHORT_NIGHT) || c.energy <= LOW_ENERGY);

/** Papers about women are left to the reader. At most one paper for each reason, and never one that was read. The most useful comes first. */
export function suggestPapers({ places, nights, tired, focus, done }: {
  /** The most important one first. */
  places: Place[];
  /** Works at night now, or soon. */
  nights: boolean;
  tired: boolean;
  focus: Focus | null;
  done: (id: string) => boolean;
}): Suggestion[] {
  const out: Suggestion[] = [];
  const add = (papers: AnyPaper[], why: Why) => {
    const paper = papers.find((p) => !done(p.id) && !out.some((s) => s.paper === p));
    if (paper) out.push({ paper, why });
  };
  add(onShelf('start'), { first: true });
  for (const place of places.slice(0, MOST_PLACES)) add(papersFor({ area: place.area }), place);
  if (nights) add(ALL.filter((p) => p.nights), { nights: true });
  if (tired) add(papersFor({ quality: 'energy' }).filter((p) => !p.nights), { tired: true });
  if (focus) add(FOCUS_QUALITIES[focus].flatMap((quality) => papersFor({ quality })), { focus });
  // Nothing special to go by, so simply the next one.
  if (out.length === 0) add(ALL.filter((p) => p.shelf !== 'women').sort(byLevel), { next: true });
  return out;
}

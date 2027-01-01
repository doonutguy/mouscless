/** Finds another exercise when one doesn't work out today. */
import { DRILLS, type Drill } from '../drills.ts';
import type { Area } from '../pain.ts';
import { doseOf } from './dose.ts';
import type { Gear } from './types.ts';
import { easierThan, EXERCISES, hurts, LIBRARY, NEIGHBOURS, possible, type Exercise, type Where } from './index.ts';

export const REASONS = ['hard', 'tired', 'pain', 'gear', 'other'] as const;
export type Reason = (typeof REASONS)[number];

/** Asks a lot of heart, joints or nerves. Not for a tired day. */
const HEAVY = ['lift', 'hard', 'sprint', 'jump'];

export type SwapQuery = {
  reason: Reason;
  where: Where;
  /** Areas that hurt too much, from the check-in or picked just now. */
  sore: Area[];
  /** Ids already in today's session. */
  taken?: string[];
  /** Ids that ask too much of a spot the plan goes easy on. */
  avoid?: string[];
  /** What you have at home, when that is known. */
  gear?: Gear[];
};
export type Swap = {
  exercise: Exercise;
  why: string;
  /** Everything like it loads the sore spot, so this trains something else. */
  different?: boolean;
};

/** The best few replacements, best first. Empty when nothing safe fits. */
export function findSwaps(from: Exercise, { reason, where, sore, taken = [], avoid = [], gear }: SwapQuery, limit = 3): Swap[] {
  // Something is missing today. At home that is the thing this exercise needs, elsewhere it could be anything.
  const known = where === 'home' && gear !== undefined;
  const place: Where = reason === 'gear' && !known ? 'nothing' : where;
  const around = known ? gear.filter((g) => reason !== 'gear' || !from.gear.includes(g)) : reason === 'gear' ? [] : from.gear;
  const fits = (x: Exercise) =>
    x.id !== from.id && !taken.includes(x.id) && !avoid.includes(x.id) && x.kind !== 'warm' && hurts(x, sore).length === 0 && possible(x, place, around) && !(known && reason === 'gear' && x.gear.some((g) => from.gear.includes(g)));
  const easier = easierThan(from);
  const neighbours = NEIGHBOURS[from.pattern] ?? [];
  // Pulling yourself up without a bar has no easy version, so one step up is allowed there.
  const highest = reason === 'gear' && from.level === 1 ? 2 : from.level;
  const found: { exercise: Exercise; score: number }[] = [];
  for (const x of LIBRARY) {
    const close = x.pattern === from.pattern ? 0 : neighbours.includes(x.pattern) ? 4 + neighbours.indexOf(x.pattern) : null;
    const listed = easier.indexOf(x);
    if (!fits(x) || (close === null && listed < 0) || x.level > highest) continue;
    if (reason === 'hard' && listed < 0 && x.level >= from.level) continue;
    if (reason === 'tired' && x.level > 1 && (HEAVY.includes(x.kind) || x.level >= from.level)) continue;
    const drop = from.level - x.level;
    let score = close ?? 2;
    if (reason === 'hard') score += listed >= 0 ? listed - 6 : drop;
    else if (reason === 'tired') score += listed >= 0 ? listed - 2 : -drop * 0.5;
    else score += Math.abs(drop) * 1.5 + (x.kind === from.kind ? 0 : 1) + (listed >= 0 ? -0.5 : 0);
    // Keep the sport when there is a choice.
    if (x.sport !== from.sport) score += 0.5;
    found.push({ exercise: x, score });
  }
  found.sort((a, b) => a.score - b.score || a.exercise.level - b.exercise.level);
  const best = found.slice(0, limit).map(({ exercise }) => ({ exercise, why: reasonFor(from, exercise, reason) }));
  if (best.length > 0 || reason !== 'pain') return best;
  // Everything like it loads the sore spot. Something useful that leaves it alone is still better than nothing.
  return INSTEAD.flatMap((id) => EXERCISES[id] ?? [])
    .filter((x) => fits(x) && x.level <= Math.max(2, from.level))
    .slice(0, limit)
    .map((exercise) => ({ exercise, why: worksLine(exercise), different: true }));
}

const INSTEAD = ['hipbridge', 'deadbug', 'bodysquat', 'birddog', 'walk', 'chintuck', 'breathe'];

const worksLine = (e: Exercise) => `Trains: ${e.works.charAt(0).toLowerCase()}${e.works.slice(1)}.`;

function reasonFor(from: Exercise, to: Exercise, reason: Reason): string {
  const works = worksLine(to);
  const same = to.pattern === from.pattern ? 'Same kind of movement' : 'The closest thing that fits';
  switch (reason) {
    case 'hard':
      return `${from.easier.includes(to.id) ? 'A step down on the same ladder' : `${same}, but easier`}. ${works}`;
    case 'tired':
      return `${same}, and it asks less of you today. ${works}`;
    case 'pain':
      return `${same}, without loading the sore spot much. ${works}`;
    case 'gear':
      return `${same}, with things you have around you. ${works}`;
    default:
      return `${same}. ${works}`;
  }
}

// In the training plan

/** The exercise in the shape the plan uses. The plan's own version wins when it has one. */
export function toDrill(e: Exercise): Drill {
  const own = DRILLS[e.id];
  if (own) return own;
  // Only strength work has sets worth logging.
  const counts = ['lift', 'small', 'body'].includes(e.kind) && ['gym', 'calis'].includes(e.sport);
  const reps = Number(/^\d+(?: to (\d+))?/.exec(e.each ?? '')?.[1] ?? /^\d+/.exec(e.each ?? '')?.[0] ?? (e.kind === 'lift' ? 8 : 12));
  return {
    id: e.id,
    name: e.name,
    dose: doseOf(e),
    how: e.how.join(' '),
    loads: e.loads,
    ...(counts ? { log: { name: e.name, bodyweight: e.bodyweight, goalReps: reps } } : {}),
  };
}

export type LeftOut = { drill: Drill; areas: Area[] };

/**
 * Today's session with the chosen replacements in it. A left out exercise comes
 * back as its replacement, and a replacement that loads a sore area is left out.
 */
export function withSwaps(
  { drills, leftOut, light }: { drills: Drill[]; leftOut: LeftOut[]; light: boolean },
  swaps: SavedSwap[],
  sore: Area[],
): { drills: Drill[]; leftOut: LeftOut[] } {
  if (swaps.length === 0) return { drills, leftOut };
  const swapped = (d: Drill) => swaps.some((s) => s.from_id === d.id);
  const back = leftOut.filter((l) => swapped(l.drill)).map((l) => l.drill);
  const end = drills.at(-1)?.id === 'cooldown' ? drills.length - 1 : drills.length;
  const all = applySwaps([...drills.slice(0, end), ...back, ...drills.slice(end)], swaps, light);
  const bad = all.map((drill) => ({ drill, areas: drill.loads.filter((a) => sore.includes(a)) })).filter((l) => l.areas.length > 0);
  return {
    drills: all.filter((d) => !bad.some((l) => l.drill === d)),
    leftOut: [...leftOut.filter((l) => !swapped(l.drill)), ...bad],
  };
}

export type SavedSwap = { from_id: string; to_id: string; reason: Reason };

/** Puts the chosen replacements in the list. A light day also makes the new one lighter. */
export function applySwaps(drills: Drill[], swaps: SavedSwap[], light = false): Drill[] {
  const out: Drill[] = [];
  for (const d of drills) {
    let now = d;
    // A replacement can be replaced too. Each swap is followed once, so it always ends.
    for (const left = [...swaps]; ; ) {
      const i = left.findIndex((s) => s.from_id === now.id);
      const next = i < 0 ? undefined : EXERCISES[left.splice(i, 1)[0].to_id];
      if (!next) break;
      now = toDrill(next);
    }
    if (now !== d && light && 'sets' in now.dose) now = { ...now, dose: { ...now.dose, sets: Math.max(1, Math.round(now.dose.sets * 0.6)) } };
    if (!out.some((x) => x.id === now.id)) out.push(now);
  }
  return out;
}

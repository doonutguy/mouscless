/** What goes on the bar, so nobody has to do sums between sets. */
import { trim } from './numbers.ts';

/** Plates most gyms have, in kilos, for one side. */
export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25] as const;
export const BARS = [20, 15, 10] as const;
export type BarWeight = (typeof BARS)[number];

export type Load = {
  /** For one side, the heaviest first, which is also the order on the bar. */
  side: number[];
  /** What the bar weighs with them. */
  total: number;
  /** False when these plates can't make the weight exactly. */
  exact: boolean;
};

/** Null when the weight is less than the bar. Never more than was asked for. */
export function loadBar(kg: number, bar: number): Load | null {
  if (kg < bar) return null;
  let left = (kg - bar) / 2;
  const side: number[] = [];
  for (const plate of PLATES) {
    while (left >= plate - 1e-6) {
      side.push(plate);
      left -= plate;
    }
  }
  const total = bar + 2 * side.reduce((sum, p) => sum + p, 0);
  return { side, total, exact: Math.abs(total - kg) < 0.01 };
}

export function describeLoad(load: Load | null, bar: number): string {
  if (!load) return `Less than the ${bar} kg bar`;
  const plates = load.side.length === 0 ? 'Just the bar' : `Each side: ${load.side.map((p) => trim(p, 2)).join(' + ')}`;
  return load.exact ? plates : `${plates} makes ${trim(load.total, 2)} kg`;
}

export type WarmUpSet = { kg: number; reps: number };

/**
 * Two sets of 6, with 40 and 80 percent of the working weight, as tested by
 * Ribeiro and others (2020) for squats and bench presses. Rounded down to what
 * the plates can make. A set that would be the empty bar twice is left out, and
 * so is one that is no lighter than the real thing.
 */
export function warmUp(kg: number, bar: number): WarmUpSet[] {
  const sets = [0.4, 0.8].map((share) => Math.max(bar, bar + Math.floor((kg * share - bar) / 2.5) * 2.5));
  return [...new Set(sets)].filter((w) => w < kg).map((w) => ({ kg: w, reps: 6 }));
}

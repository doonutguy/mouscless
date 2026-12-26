import type { Day } from './dates.ts';
import type { Measure, Measurement } from './db.ts';

/** Body parts measured on the left and the right. */
export const PAIRS = ['arm', 'thigh', 'calf'] as const;
export type Pair = (typeof PAIRS)[number];
export type Side = 'left' | 'right';

export const sideOf = (pair: Pair, side: Side) => `${pair}_${side}_cm` as const;

/** Up to 0.6.0 there was one number, and nobody asked which side it was. Calves came later. */
export const UNSIDED: Record<Pair, Measure | null> = { arm: 'arm_cm', thigh: 'thigh_cm', calf: null };

export type Point = { day: Day; value: number };

export function pointsOf(rows: Measurement[], measure: Measure | null): Point[] {
  return rows.flatMap((r) => {
    const value = measure && r[measure];
    return value ? [{ day: r.day, value }] : [];
  });
}

/** Closer than this, a tape measure can't tell the sides apart. */
const TAPE_CM = 0.5;
/** Worth measuring again. Our own limit, not a medical one. */
const WIDE_CM = 2;

export type Gap = { size: 'none' | 'small' | 'wide'; cm: number; bigger: Side };

export function compareSides(left: number, right: number): Gap {
  const cm = Math.round(Math.abs(left - right) * 10) / 10;
  return { size: cm < TAPE_CM ? 'none' : cm < WIDE_CM ? 'small' : 'wide', cm, bigger: left > right ? 'left' : 'right' };
}

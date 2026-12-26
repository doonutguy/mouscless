import { addDays, daysBetween, type Day } from './dates.ts';

export type WeighIn = { day: Day; weight_kg: number };

export const TREND_DAYS = 28;
const MIN_SPAN_DAYS = 14;
const MIN_WEIGH_INS = 4;
/** A slower loss than this can't be told from water. Ours. */
const MIN_LOSS_KG_PER_WEEK = 0.1;

/** After this long, a pause from losing weight is a good idea. Ours. */
const LONG_DIET_WEEKS = 12;

/** True when weight went down in each of the last three 4-week stretches, by more than the scale's noise. */
export function losingForLong(weighIns: WeighIn[], now: Day): boolean {
  const stretches = (LONG_DIET_WEEKS * 7) / TREND_DAYS;
  return Array.from({ length: stretches }, (_, i) => weeklyChange(weighIns, addDays(now, -i * TREND_DAYS))).every(
    (change) => change !== null && change <= -MIN_LOSS_KG_PER_WEEK,
  );
}

/**
 * Weight change in kg per week over the last four weeks, from a straight line
 * through the weigh-ins. Null until there is enough data to mean anything.
 */
export function weeklyChange(weighIns: WeighIn[], now: Day): number | null {
  const start = addDays(now, -TREND_DAYS);
  const points = weighIns
    .filter((w) => w.day >= start && w.day <= now)
    .map((w) => ({ x: daysBetween(start, w.day), y: w.weight_kg }));
  if (points.length < MIN_WEIGH_INS) return null;
  const xs = points.map((p) => p.x);
  if (Math.max(...xs) - Math.min(...xs) < MIN_SPAN_DAYS) return null;

  const meanX = xs.reduce((a, b) => a + b, 0) / points.length;
  const meanY = points.reduce((a, p) => a + p.y, 0) / points.length;
  const over = points.reduce((a, p) => a + (p.x - meanX) * (p.y - meanY), 0);
  const under = points.reduce((a, p) => a + (p.x - meanX) ** 2, 0);
  return (over / under) * 7;
}

import { dailyBurn, type Profile, type Training } from './calories.ts';
import { addDays, daysBetween, type Day } from './dates.ts';
import { TREND_DAYS, weeklyChange, type WeighIn } from './trend.ts';

/**
 * Corrects the calorie formula with what really happened: calories eaten,
 * compared with how body weight moved over the same weeks.
 *
 * Eating 2,500 a day while weight holds steady means the body burns about
 * 2,500, whatever the formula says.
 */

/** Common rule of thumb for the energy in one kilogram of body weight. */
const KCAL_PER_KG = 7700;
const MIN_FULL_DAYS = 10;
/** Share of the days between the first and last weigh-in that need a full food log. */
const MIN_COVERED = 0.7;

// How much to trust the scales over the formula. All three are ours.
/** Weight swings about this much from day to day, mostly water. */
const SCALE_NOISE_KG = 0.5;
/** How far off the formula usually is for one person. */
const FORMULA_ERROR_KCAL = 250;
/** Past this, missing food entries are likelier than an unusual body. */
const MAX_CORRECTION_KCAL = 500;

export type EatenDay = { day: Day; kcal: number };

export type Correction =
  | { ready: true; kcal: number }
  | { ready: false; fullDays: number; needDays: number; needWeighIns: boolean };

export function burnCorrection(
  profile: Profile,
  weighIns: WeighIn[],
  /** Only days marked as fully logged. */
  eatenDays: EatenDay[],
  trainings: (Training & { day: Day })[],
  now: Day,
): Correction {
  const start = addDays(now, -TREND_DAYS);
  const recent = weighIns.filter((w) => w.day >= start && w.day <= now);
  const change = weeklyChange(weighIns, now);
  const first = recent[0]?.day ?? start;
  const last = change === null ? now : recent[recent.length - 1].day;

  const days = eatenDays.filter((d) => d.day >= first && d.day < last);
  const needDays =
    change === null ? MIN_FULL_DAYS : Math.max(MIN_FULL_DAYS, Math.ceil(daysBetween(first, last) * MIN_COVERED));
  if (change === null || days.length < needDays) {
    return { ready: false, fullDays: days.length, needDays, needWeighIns: change === null };
  }

  const weight = mean(recent.map((w) => w.weight_kg));
  const eaten = mean(days.map((d) => d.kcal));
  const measured = eaten - (change / 7) * KCAL_PER_KG;
  const formula = mean(
    days.map(({ day }) => {
      const burn = dailyBurn(profile, weight, trainings.filter((t) => t.day === day), Number(day.slice(0, 4)));
      return burn.resting + burn.movement + burn.training;
    }),
  );

  // More weigh-ins, further apart, give a steadier line and so more trust.
  const xs = recent.map((w) => daysBetween(first, w.day));
  const spread = xs.reduce((sum, x) => sum + (x - mean(xs)) ** 2, 0);
  const scaleError = (SCALE_NOISE_KG / Math.sqrt(spread)) * KCAL_PER_KG;
  const trust = FORMULA_ERROR_KCAL ** 2 / (FORMULA_ERROR_KCAL ** 2 + scaleError ** 2);

  const wanted = (measured - formula) * trust;
  const kept = Math.max(-MAX_CORRECTION_KCAL, Math.min(MAX_CORRECTION_KCAL, wanted));
  // Adding 0 turns -0 into 0.
  return { ready: true, kcal: Math.round(kept / 10) * 10 + 0 };
}

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

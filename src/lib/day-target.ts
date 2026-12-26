import { dailyTarget, type Target } from './calories.ts';
import { burnCorrection, type Correction } from './correction.ts';
import { addDays, today, type Day } from './dates.ts';
import { finishedTrainings, getProfile, listDiaryForDay, listDiarySince, listFullDays, listWeighIns, type Db } from './db.ts';
import { TREND_DAYS } from './trend.ts';

/** The calorie target for one day, corrected by the weight trend when there is enough data. */
export async function loadDayTarget(db: Db, day: Day) {
  const now = today();
  const start = addDays(now, -TREND_DAYS);
  const [profile, weighIns, entries, fullDays, recent] = await Promise.all([
    getProfile(db),
    listWeighIns(db),
    listDiaryForDay(db, day),
    listFullDays(db, start),
    listDiarySince(db, start),
  ]);
  const weight = weighIns.at(-1)?.weight_kg ?? null;
  let target: Target | null = null;
  let correction: Correction | null = null;
  if (profile && weight) {
    const trainings = recent.flatMap((e) => finishedTrainings([e]).map((t) => ({ ...t, day: e.day })));
    correction = burnCorrection(profile, weighIns, fullDays, trainings, now);
    target = dailyTarget(
      profile,
      weight,
      finishedTrainings(entries),
      Number(day.slice(0, 4)),
      correction.ready ? correction.kcal : 0,
    );
  }
  return { profile, weight, entries, target, correction };
}

/** Loads what the progress screen draws. It only reads the diary. */
import { calendarStart, markDays, type DayMark, type History } from './consistency.ts';
import { addDays, today, type Day } from './dates.ts';
import { listDeviceDays } from './device-db.ts';
import { getProfile, listActivities, listDiarySince, listSets, type Db } from './db.ts';
import { proteinTarget } from './food.ts';
import { getPlan, listCheckIns, listSigns, listTicks, loadScoreInput } from './predator-db.ts';
import { predatorScore, type PredatorScore, type ScoreInput } from './qualities.ts';
import { listNights } from './shift-db.ts';

/** A day before the first entry was not a missed one, so the calendar starts there. */
export async function firstDay(db: Db): Promise<Day | null> {
  const row = await db.getFirstAsync<{ day: Day | null }>(
    `SELECT MIN(day) AS day FROM (
       SELECT MIN(day) AS day FROM workouts UNION ALL SELECT MIN(day) FROM activities
       UNION ALL SELECT MIN(day) FROM plan_done UNION ALL SELECT MIN(day) FROM checkins
       UNION ALL SELECT MIN(day) FROM food_entries UNION ALL SELECT MIN(day) FROM measurements
     )`,
    [],
  );
  return row?.day ?? null;
}

export async function loadHistory(db: Db, from: Day) {
  const [first, entries, ticks, plan, signs] = await Promise.all([firstDay(db), listDiarySince(db, from), listTicks(db, from), getPlan(db), listSigns(db)]);
  return { first, entries, ticks, plan, signs } satisfies History;
}

/** The small calendar on Train. */
export async function loadCalendar(db: Db, weeks: number): Promise<DayMark[]> {
  const now = today();
  const from = calendarStart(weeks, now);
  return markDays(await loadHistory(db, from), from, now);
}

export type FoodDay = { day: Day; kcal: number; protein: number };

/** Only days marked as complete, because half a day of food looks like a diet. */
export function listFullFood(db: Db, since: Day) {
  return db.getAllAsync<FoodDay>(
    `SELECT f.day, SUM(e.kcal) AS kcal, SUM(e.protein_g) AS protein FROM full_days f JOIN food_entries e ON e.day = f.day
     WHERE f.day >= ? GROUP BY f.day ORDER BY f.day`,
    [since],
  );
}

/** The fastest moment of each run that GPS followed. */
export function listTopSpeeds(db: Db, since: Day) {
  return db.getAllAsync<{ day: Day; value: number }>(
    `SELECT a.day, t.top_kmh AS value FROM tracks t JOIN activities a ON a.id = t.activity_id
     WHERE a.kind = 'run' AND t.top_kmh IS NOT NULL AND a.day >= ? ORDER BY a.day, a.id`,
    [since],
  );
}

export async function loadProgress(db: Db, weeks: number) {
  const now = today();
  const from = calendarStart(weeks, now);
  const [history, scoreInput, profile, sets, activities, topSpeeds, food, nights, checkIns, device] = await Promise.all([
    loadHistory(db, from),
    loadScoreInput(db),
    getProfile(db),
    listSets(db),
    listActivities(db),
    listTopSpeeds(db, from),
    listFullFood(db, from),
    listNights(db, from),
    listCheckIns(db),
    listDeviceDays(db, from),
  ]);
  return {
    weeks,
    now,
    from,
    hasPlan: history.plan !== null,
    entries: history.entries,
    marks: markDays(history, from, now),
    scores: scoreInput ? scoresOver(scoreInput, history.first ?? now, from, now) : [],
    sets: sets.filter((s) => s.day >= from),
    activities: activities.filter((a) => a.day >= from),
    topSpeeds,
    proteinAim: scoreInput?.weightKg ? proteinTarget(scoreInput.weightKg, profile?.goal) : null,
    food,
    nights,
    checkIns: checkIns.filter((c) => c.day >= from),
    device,
  };
}

export type ScoreDay = { day: Day; score: PredatorScore };
/** More would only make the line slower to work out, not clearer. */
const MOST_POINTS = 14;

/** The scores as they would have been on earlier days, a week or more apart. The last one is today. */
export function scoresOver(input: ScoreInput, first: Day, from: Day, now: Day): ScoreDay[] {
  const start = first > from ? first : from;
  const out: ScoreDay[] = [];
  let step = 7;
  while (addDays(start, step * (MOST_POINTS - 1)) < now) step += 7;
  for (let day = now; day >= start; day = addDays(day, -step)) out.unshift({ day, score: predatorScore(input, day) });
  return out;
}

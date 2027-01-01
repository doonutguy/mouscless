/** Storage for check-ins, test results and the training plan. */
import type { Day } from './dates.ts';
import { activeOn, canReview, LOOK_BACK, withChanges, type ReviewInput } from './adapt.ts';
import { isReviewed, listAllSwaps, listChanges, reviewOnce } from './adapt-db.ts';
import { addDays, today, weekOf } from './dates.ts';
import type { Db } from './db.ts';
import { getProfile, listActivities, listDiarySince, listSets, listWeighIns } from './db.ts';
import type { SessionKey } from './drills.ts';
import type { Area, CheckIn } from './pain.ts';
import { holdOf, type Sign, type SignsAnswer } from './signs.ts';
import { isHomeGear } from './home.ts';
import { SPORTS, type KneeSide, type Longest, type PlanSettings, type Sport } from './plan.ts';
import type { Result, ScoreInput } from './qualities.ts';
import { loadSleep } from './shift-db.ts';

/** Runs every time the app opens, so it never matters which version came before. */
export async function addPredator(db: Db) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS checkins (
      day TEXT PRIMARY KEY,
      energy INTEGER NOT NULL CHECK (energy BETWEEN 0 AND 10),
      sleep_hours REAL
    );
    CREATE TABLE IF NOT EXISTS pains (
      day TEXT NOT NULL REFERENCES checkins(day) ON DELETE CASCADE,
      area TEXT NOT NULL,
      level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 10),
      PRIMARY KEY (day, area)
    );
    CREATE TABLE IF NOT EXISTS body_signs (
      day TEXT PRIMARY KEY,
      signs TEXT NOT NULL,
      cleared TEXT
    );
    CREATE TABLE IF NOT EXISTS test_results (
      id INTEGER PRIMARY KEY,
      day TEXT NOT NULL,
      test TEXT NOT NULL,
      value REAL NOT NULL
    );
    CREATE TABLE IF NOT EXISTS plan_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      start_day TEXT NOT NULL,
      days INTEGER NOT NULL,
      place TEXT NOT NULL
    );
    -- Deleting the workout or activity also takes the tick away.
    CREATE TABLE IF NOT EXISTS plan_done (
      day TEXT NOT NULL,
      session TEXT NOT NULL,
      workout_id INTEGER REFERENCES workouts(id) ON DELETE CASCADE,
      activity_id INTEGER REFERENCES activities(id) ON DELETE CASCADE,
      PRIMARY KEY (day, session)
    );
  `);
}

// Check-ins

export async function saveCheckIn(db: Db, c: CheckIn) {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO checkins (day, energy, sleep_hours) VALUES (?, ?, ?)
       ON CONFLICT(day) DO UPDATE SET energy = excluded.energy, sleep_hours = excluded.sleep_hours`,
      [c.day, c.energy, c.sleep_hours],
    );
    await db.runAsync('DELETE FROM pains WHERE day = ?', [c.day]);
    for (const [area, level] of Object.entries(c.pains)) {
      if (level > 0) await db.runAsync('INSERT INTO pains (day, area, level) VALUES (?, ?, ?)', [c.day, area, level]);
    }
  });
}

/** Oldest first. */
export async function listCheckIns(db: Db): Promise<CheckIn[]> {
  const [rows, pains] = await Promise.all([
    db.getAllAsync<Omit<CheckIn, 'pains'>>('SELECT day, energy, sleep_hours FROM checkins ORDER BY day', []),
    db.getAllAsync<{ day: Day; area: Area; level: number }>('SELECT day, area, level FROM pains', []),
  ]);
  const byDay = new Map(rows.map((r) => [r.day, { ...r, pains: {} } as CheckIn]));
  for (const p of pains) {
    const checkIn = byDay.get(p.day);
    if (checkIn) checkIn.pains[p.area] = p.level;
  }
  return [...byDay.values()];
}

// Weakness and numbness

/** Oldest first. */
export async function listSigns(db: Db): Promise<SignsAnswer[]> {
  const rows = await db.getAllAsync<{ day: Day; signs: string; cleared: Day | null }>('SELECT day, signs, cleared FROM body_signs ORDER BY day', []);
  return rows.map((r) => ({ ...r, signs: r.signs ? (r.signs.split(',') as Sign[]) : [] }));
}

/** A second answer on the same day adds to the first. "None" never wipes out a sign. */
export async function saveSigns(db: Db, day: Day, signs: Sign[]) {
  const before = (await listSigns(db)).find((a) => a.day === day && a.cleared === null)?.signs ?? [];
  await db.runAsync('INSERT OR REPLACE INTO body_signs (day, signs, cleared) VALUES (?, ?, NULL)', [day, [...new Set([...before, ...signs])].join(',')]);
}

/** It was only a sore tendon or a wrong tap, so there was never a sign. */
export async function removeSigns(db: Db) {
  await db.runAsync("UPDATE body_signs SET signs = '' WHERE cleared IS NULL", []);
}

/** A doctor or physio looked at it and said training is fine. */
export async function clearSigns(db: Db) {
  await db.runAsync('UPDATE body_signs SET cleared = ? WHERE cleared IS NULL', [today()]);
}

// Tests

export type SavedResult = Result & { id: number };

export async function addResult(db: Db, r: Result) {
  await db.runAsync('INSERT INTO test_results (day, test, value) VALUES (?, ?, ?)', [r.day, r.test, r.value]);
}

export async function deleteResult(db: Db, id: number) {
  await db.runAsync('DELETE FROM test_results WHERE id = ?', [id]);
}

export function listResults(db: Db) {
  return db.getAllAsync<SavedResult>('SELECT id, day, test, value FROM test_results ORDER BY day, id', []);
}

// Plan

/** A plan from before sports could be picked gets all of them. */
export async function getPlan(db: Db): Promise<PlanSettings | null> {
  const row = await db.getFirstAsync<Pick<PlanSettings, 'start_day' | 'days' | 'place'> & Record<'sports' | 'easy_on' | 'knee_side' | 'longest' | 'joints_first' | 'gear', string | null>>(
    'SELECT start_day, days, place, sports, easy_on, knee_side, longest, joints_first, gear FROM plan_settings WHERE id = 1',
    [],
  );
  if (!row) return null;
  const { sports, easy_on, knee_side, longest, joints_first, gear, ...rest } = row;
  // Before the equipment could be picked, home meant a heavy table to row under.
  const own = gear === null ? (rest.place === 'home' ? (['table'] as const).slice() : []) : gear.split(',').filter(isHomeGear);
  return { ...rest, gear: own, sports: sports ? (sports.split(',') as Sport[]) : [...SPORTS], easyOn: easy_on ? (easy_on.split(',') as Area[]) : [], kneeSide: (knee_side as KneeSide | null) ?? 'both', longest: Number(longest ?? 120) as Longest, jointsFirst: joints_first === '1' };
}

export async function savePlan(db: Db, p: PlanSettings) {
  await db.runAsync('INSERT OR REPLACE INTO plan_settings (id, start_day, days, place, sports, easy_on, knee_side, longest, joints_first, gear) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [
    p.start_day,
    p.days,
    p.place,
    p.sports.join(','),
    p.easyOn.join(','),
    p.kneeSide,
    `${p.longest}`,
    p.jointsFirst ? '1' : '0',
    p.gear.join(','),
  ]);
}

export type PlanTick = { day: Day; session: SessionKey; workout_id: number | null; done: number };

/** A session with a workout is done once that workout is finished. */
export function listTicks(db: Db, since: Day) {
  return db.getAllAsync<PlanTick>(
    `SELECT p.day, p.session, p.workout_id, (p.workout_id IS NULL OR w.minutes IS NOT NULL) AS done
     FROM plan_done p LEFT JOIN workouts w ON w.id = p.workout_id WHERE p.day >= ? ORDER BY p.day`,
    [since],
  );
}

export async function tickSession(
  db: Db,
  day: Day,
  session: SessionKey,
  link: { workout_id?: number; activity_id?: number } = {},
) {
  await db.runAsync('INSERT OR REPLACE INTO plan_done (day, session, workout_id, activity_id) VALUES (?, ?, ?, ?)', [
    day,
    session,
    link.workout_id ?? null,
    link.activity_id ?? null,
  ]);
}

export async function untickSession(db: Db, day: Day, session: SessionKey) {
  await db.runAsync('DELETE FROM plan_done WHERE day = ? AND session = ?', [day, session]);
}

export function getSessionOfWorkout(db: Db, workoutId: number) {
  return db.getFirstAsync<{ day: Day; session: SessionKey }>('SELECT day, session FROM plan_done WHERE workout_id = ?', [workoutId]);
}

// Loading

/** Everything the scores are worked out from. Null until the profile is filled in. */
export async function loadScoreInput(db: Db): Promise<ScoreInput | null> {
  const [profile, weighIns, sets, activities, typed, checkIns] = await Promise.all([
    getProfile(db),
    listWeighIns(db),
    listSets(db),
    listActivities(db),
    listResults(db),
    listCheckIns(db),
  ]);
  if (!profile) return null;
  return {
    sex: profile.sex,
    weightKg: weighIns.at(-1)?.weight_kg ?? null,
    sets,
    runs: activities.filter((a) => a.kind === 'run'),
    swims: activities.filter((a) => a.kind === 'swim'),
    typed,
    checkIns,
  };
}

/** How far back the review and its charts look. */
export const REVIEW_DAYS = 56;

/** What a review of the weeks before `week` looks at. Null without a plan. */
export async function loadReviewInput(db: Db, week: Day): Promise<ReviewInput | null> {
  const plan = await getPlan(db);
  if (!plan) return null;
  const since = addDays(week, -REVIEW_DAYS);
  const [swaps, sets, checkIns, ticks, diary, before] = await Promise.all([
    listAllSwaps(db, addDays(week, -LOOK_BACK)),
    listSets(db),
    listCheckIns(db),
    listTicks(db, since),
    listDiarySince(db, since),
    listChanges(db),
  ]);
  return { week, plan, swaps, sets: sets.filter((s) => s.day >= since), checkIns: checkIns.filter((c) => c.day >= since), ticks, diary, before };
}

/**
 * Adapts the plan once a week, the first time a training screen opens. All on
 * the phone, with nothing running in the background. A failed review must never
 * keep a screen from opening.
 */
export async function adaptPlan(db: Db, day: Day = today()): Promise<void> {
  await reviewOnce(db, async (week) => {
    const plan = await getPlan(db);
    if (!plan || !canReview(plan, week) || holdOf(await listSigns(db))) return null;
    return loadReviewInput(db, week);
  }, day).catch(() => undefined);
}

/** What a planned session needs to know about today. */
export async function loadPlanDay(db: Db, day: Day) {
  const monday = weekOf(day)[0];
  const [settings, checkIns, ticks, activities, diary, signs, sleep, all, reviewed] = await Promise.all([
    getPlan(db),
    listCheckIns(db),
    listTicks(db, weekOf(day)[0]),
    listActivities(db),
    listDiarySince(db, weekOf(day)[0]),
    listSigns(db),
    loadSleep(db, day, addDays(day, -28)),
    listChanges(db),
    isReviewed(db, monday),
  ]);
  const changes = activeOn(all, day);
  const start = addDays(day, -30);
  const recent = (kind: 'run' | 'swim') =>
    activities.filter((a) => a.kind === kind && a.day >= start && a.day <= today()).map((a) => a.minutes);
  return {
    /** With the sore spots a review added. */
    plan: settings && withChanges(settings, changes),
    /** As you set it yourself. */
    settings,
    changes,
    /** Changes of this week's review, until you have opened it. */
    news: reviewed && !reviewed.opened ? all.filter((c) => c.week === monday && c.state !== 'off').length : 0,
    checkIns,
    checkIn: checkIns.find((c) => c.day === day) ?? null,
    ticks,
    diary,
    hold: holdOf(signs),
    recentRuns: recent('run'),
    recentSwims: recent('swim'),
    sleep,
  };
}

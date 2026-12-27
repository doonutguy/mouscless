/** Everything around one workout: its list of exercises, doing an old one again, and closing a forgotten one. */
import type { Day } from './dates.ts';
import { addExercise, deleteWorkout, finishWorkout, getOpenWorkout, getWorkout, listExercises, listSets, startWorkout, type Db, type Workout, type WorkoutSet } from './db.ts';
import { SESSIONS, type Drill } from './drills.ts';
import { kinder, whenTired } from './gentle.ts';
import { byName } from './library/index.ts';
import { toDrill } from './library/swap.ts';
import { listSwaps } from './library/swap-db.ts';
import { nextSet, type NextSet } from './next-set.ts';
import { sorePlaces } from './pain.ts';
import { isLowDay } from './plan.ts';
import { getSessionOfWorkout, loadPlanDay } from './predator-db.ts';
import { findRecords } from './records.ts';
import { sessionToday, type PlanDay } from './session-today.ts';

/**
 * The exercises of an old workout as a list for today. What loads a sore spot
 * stays out, and tired days and sore spots get kinder ones, like in the plan.
 */
export function repeatDrills(old: WorkoutSet[], { checkIn, plan, hold, sleep }: Pick<PlanDay, 'checkIn' | 'plan' | 'hold' | 'sleep'>, place: 'gym' | 'home'): { drills: Drill[]; light: boolean } {
  const tired = isLowDay(checkIn) || sleep.care.tired.length > 0;
  if (hold) return { drills: [], light: true };
  const sore = sorePlaces(checkIn);
  const drills: Drill[] = [];
  for (const name of new Set(old.map((s) => s.name))) {
    const sets = old.filter((s) => s.name === name);
    const reps = Math.max(...sets.map((s) => s.reps));
    const guide = byName(name);
    const known = guide && toDrill(guide);
    const log = { name, bodyweight: sets[0].bodyweight !== 0, goalReps: reps };
    const was: Drill = {
      ...(known ?? { id: `own-${name}`, name, how: 'Your own exercise.', loads: [] }),
      dose: { sets: sets.length, each: `${reps} ${reps === 1 ? 'rep' : 'reps'}` },
      log,
    };
    const safe = tired ? whenTired(was) : was;
    const kind = safe && kinder(safe, { easyOn: plan?.easyOn ?? [], sore, place });
    const now = kind && tired ? whenTired(kind) : kind;
    if (!now || now.loads.some((a) => sore.includes(a)) || drills.some((d) => d.id === now.id)) continue;
    drills.push(tired && 'sets' in now.dose ? { ...now, dose: { ...now.dose, sets: Math.max(1, Math.round(now.dose.sets * 0.6)) } } : now);
  }
  return { drills, light: tired };
}

export async function loadWorkout(db: Db, id: number) {
  const [workout, sets, exercises, planned, repeat] = await Promise.all([
    getWorkout(db, id),
    listSets(db),
    listExercises(db),
    getSessionOfWorkout(db, id),
    db.getFirstAsync<{ from_id: number }>('SELECT from_id FROM repeats WHERE workout_id = ?', [id]),
  ]);
  const day = workout && (planned || repeat) ? await loadPlanDay(db, planned?.day ?? workout.day) : null;
  let drills: Drill[] = [];
  let light = false;
  if (workout && day && planned) {
    const { built } = sessionToday(planned.session, planned.day, day, await listSwaps(db, planned.day, planned.session), workout.kind);
    ({ drills, light } = built);
  } else if (workout && day && repeat) {
    ({ drills, light } = repeatDrills(sets.filter((s) => s.workout_id === repeat.from_id), day, workout.kind));
  }
  const next: NextSet | null = workout && workout.minutes === null ? nextSet({ drills, sets, workoutId: id, light }) : null;
  return {
    workout,
    sets,
    exercises,
    drills,
    light,
    planned,
    title: planned ? SESSIONS[planned.session].name : repeat ? 'Same as last time' : null,
    recordSets: findRecords(sets).recordSets,
    next,
  };
}

// Doing one again

export type Repeatable = { id: number; day: Day; kind: Workout['kind']; names: string[]; sets: number };

/** The newest of each different workout. Planned ones come back by themselves, so they are left out. */
export async function listRepeatable(db: Db, limit = 3): Promise<Repeatable[]> {
  const rows = await db.getAllAsync<{ id: number; day: Day; kind: Workout['kind']; name: string }>(
    `SELECT w.id, w.day, w.kind, e.name FROM workouts w JOIN sets s ON s.workout_id = w.id JOIN exercises e ON e.id = s.exercise_id
     WHERE w.minutes IS NOT NULL AND w.id NOT IN (SELECT workout_id FROM plan_done WHERE workout_id IS NOT NULL)
     ORDER BY w.day DESC, w.id DESC, s.id`,
    [],
  );
  const found = new Map<number, Repeatable>();
  for (const { id, day, kind, name } of rows) {
    const w = found.get(id) ?? { id, day, kind, names: [], sets: 0 };
    if (!w.names.includes(name)) w.names.push(name);
    w.sets++;
    found.set(id, w);
  }
  const seen = new Set<string>();
  return [...found.values()]
    .filter((w) => {
      const key = [w.kind, ...[...w.names].sort()].join('|');
      return !seen.has(key) && seen.add(key);
    })
    .slice(0, limit);
}

export async function repeatWorkout(db: Db, from: Pick<Repeatable, 'id' | 'kind'>, day: Day, now: number): Promise<number> {
  const id = await startWorkout(db, from.kind, day, now);
  await db.runAsync('INSERT INTO repeats (workout_id, from_id) VALUES (?, ?)', [id, from.id]);
  return id;
}

// The rest bell

export type BellSet = { workout: number; /** The newest set when the button was made. */ after: number; name: string; bodyweight: boolean; kg: number; reps: number };

/**
 * What the button carries. An open app gets it unpacked, in `data`. The task that
 * runs while the app is closed gets the raw text from Android, in `dataString`.
 */
export function readBellSet(content: { data?: Record<string, unknown> | null; dataString?: unknown }): BellSet | null {
  try {
    const data = content.data ?? (typeof content.dataString === 'string' ? JSON.parse(content.dataString) : null);
    return typeof data?.set === 'string' ? JSON.parse(data.set) : null;
  } catch {
    return null;
  }
}

/**
 * Saves the set that the button on the lock screen promised. Android can report
 * one tap twice, and an old button can still hang around, so it only counts
 * while nothing was logged since. False when it didn't.
 */
export async function logFromBell(db: Db, b: BellSet, now: number): Promise<boolean> {
  if (!(b.name && b.kg >= 0 && b.kg <= 1000 && Number.isInteger(b.reps) && b.reps >= 1 && b.reps <= 1000)) return false;
  const { id } = await addExercise(db, b.name, b.bodyweight);
  const result = await db.runAsync(
    `INSERT INTO sets (workout_id, exercise_id, weight_kg, reps, logged_at)
     SELECT ?, ?, ?, ?, ? WHERE (SELECT MAX(id) FROM sets WHERE workout_id = ?) = ?
     AND EXISTS (SELECT 1 FROM workouts WHERE id = ? AND minutes IS NULL)`,
    [b.workout, id, b.kg, b.reps, now, b.workout, b.after, b.workout],
  );
  return result.changes === 1;
}

// Forgotten workouts

/** Nobody rests this long between two sets. Ours. */
export const FORGOTTEN_MS = 3 * 3_600_000;

export type Closed = { id: number; day: Day; minutes: number };

/**
 * Finishes a workout nobody finished. It counts to the last set, as medium
 * effort. One without any set never happened, so it goes away.
 */
export async function closeForgotten(db: Db, now: number): Promise<Closed | null> {
  const open = await getOpenWorkout(db);
  if (!open) return null;
  const last = await db.getFirstAsync<{ at: number | null }>('SELECT MAX(logged_at) AS at FROM sets WHERE workout_id = ?', [open.id]);
  const end = last?.at ?? open.started_at;
  if (now - end < FORGOTTEN_MS) return null;
  if (last?.at == null) {
    await deleteWorkout(db, open.id);
    return null;
  }
  const minutes = Math.max(1, Math.round((end - open.started_at) / 60_000));
  await finishWorkout(db, open.id, minutes, 'moderate');
  return { id: open.id, day: open.day, minutes };
}

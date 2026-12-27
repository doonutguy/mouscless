/** Saves what one line said (quick-log.ts) to the diary, all of it or nothing. */
import type { Effort } from './calories.ts';
import { addDays, timeOn, type Day } from './dates.ts';
import { addActivity, addExercise, addSet, getOpenWorkout, type Db, type Exercise } from './db.ts';
import type { Item, LiftItem, SportItem } from './quick-log.ts';

/** Your exercises, each with the weight of its last set. */
export const listKnown = (db: Db) =>
  db.getAllAsync<Exercise & { last_kg: number | null }>(
    `SELECT e.id, e.name, e.bodyweight, (SELECT s.weight_kg FROM sets s WHERE s.exercise_id = e.id ORDER BY s.id DESC LIMIT 1) AS last_kg
     FROM exercises e ORDER BY e.name`,
    [],
  );

export const lifts = (items: Item[]) => items.filter((i): i is LiftItem => i.kind === 'lift');
export const sports = (items: Item[]) => items.filter((i): i is SportItem => i.kind === 'sport');

/** Today's unfinished workout takes the sets. Otherwise they become a finished one. */
export async function saveQuickLog(db: Db, items: Item[], { day, today, now, minutes, effort }: {
  day: Day;
  today: Day;
  now: number;
  /** How long the lifting took. */
  minutes: number;
  effort: Effort;
}): Promise<void> {
  await db.withTransactionAsync(async () => {
    const list = lifts(items);
    if (list.length > 0) {
      const open = day === today ? await getOpenWorkout(db) : null;
      let id = open?.day === day ? open.id : null;
      // An older day has no real time. Noon of it keeps it on that day.
      const at = day === today ? now : timeOn(day, 12 * 60).getTime();
      if (id === null) {
        const kind = list.some((l) => !l.bodyweight) ? 'gym' : 'home';
        const added = await db.runAsync('INSERT INTO workouts (day, kind, started_at, minutes, effort) VALUES (?, ?, ?, ?, ?)', [
          day, kind, at - minutes * 60_000, minutes, effort,
        ]);
        id = added.lastInsertRowId;
      }
      for (const lift of list) {
        const { id: exercise_id } = await addExercise(db, lift.name, lift.bodyweight);
        for (const s of lift.sets) await addSet(db, { workout_id: id, exercise_id, ...s }, at);
      }
    }
    for (const s of sports(items)) {
      await addActivity(db, { day, kind: s.sport, minutes: s.minutes, distance_km: s.distance_km, effort: s.effort ?? effort });
    }
  });
}

export const dayOfLog = (yesterday: boolean, today: Day) => (yesterday ? addDays(today, -1) : today);

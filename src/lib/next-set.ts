/** What comes next in a workout, and how long to rest before it. No screen code: the rest bell uses it with the app closed. */
import type { Drill } from './drills.ts';
import { byName } from './library/index.ts';
import type { DoseKind } from './library/types.ts';
import { liftHint } from './plan.ts';

type DoneSet = { workout_id: number; name: string; bodyweight: number; weight_kg: number; reps: number };

export type NextSet = {
  name: string;
  bodyweight: boolean;
  /** Null when it has to be chosen first: no history yet, or a day to go lighter. */
  goal: { weight_kg: number; reps: number } | null;
  /** 2 is the second set of this exercise today. */
  set: number;
  /** Null outside a plan or a repeated workout. */
  of: number | null;
  /** Another exercise than the last set. */
  fresh: boolean;
};

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const setsOf = (d: Drill) => ('sets' in d.dose ? d.dose.sets : 1);

/** Null when everything on the list is done, or nothing was logged yet and there is no list. */
export function nextSet({ drills, sets, workoutId, light }: {
  drills: Drill[];
  /** All sets ever, oldest first. */
  sets: DoneSet[];
  workoutId: number;
  /** Tired, or an easy week. */
  light: boolean;
}): NextSet | null {
  const mine = sets.filter((s) => s.workout_id === workoutId);
  const count = (name: string) => mine.filter((s) => same(s.name, name)).length;
  const last = mine.at(-1);
  const at = last ? drills.findIndex((d) => d.log && same(d.log.name, last.name)) : -1;
  const again = (of: number | null): NextSet => ({
    name: last!.name,
    bodyweight: last!.bodyweight !== 0,
    goal: { weight_kg: last!.weight_kg, reps: last!.reps },
    set: count(last!.name) + 1,
    of,
    fresh: false,
  });
  // An exercise that isn't on the list goes on until the person picks another.
  if (last && at === -1) return again(null);
  if (last && count(last.name) < setsOf(drills[at])) return again(setsOf(drills[at]));

  const next = [...drills.slice(at + 1), ...drills.slice(0, Math.max(0, at))].find((d) => d.log && count(d.log.name) < setsOf(d));
  if (!next?.log) return null;
  const { name, bodyweight, goalReps } = next.log;
  const before = sets.filter((s) => same(s.name, name)).at(-1);
  const lift = liftHint(sets, name, goalReps, setsOf(next));
  const goal = light || !before
    ? null
    : lift
      ? { weight_kg: lift.next, reps: lift.next > lift.weight_kg ? goalReps : lift.reps }
      : { weight_kg: before.weight_kg, reps: before.reps };
  return { name, bodyweight, goal, set: count(name) + 1, of: setsOf(next), fresh: true };
}

/** In seconds, from the same advice as in the exercise library (dose.ts). */
const REST: Partial<Record<DoseKind, number>> = { lift: 150, small: 90, body: 90, hold: 60, jump: 90, sprint: 150, climb: 180, grip: 120, care: 45 };

export function restAfter(name: string, bodyweight: boolean): number {
  const kind = byName(name)?.kind;
  return (kind && REST[kind]) ?? (bodyweight ? 90 : 120);
}

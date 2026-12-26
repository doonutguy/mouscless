import type { Day } from './dates.ts';

/** Above this many reps, estimating a one-rep max stops being useful. */
const MAX_REPS_FOR_ESTIMATE = 12;

export type LoggedSet = {
  id: number;
  exercise_id: number;
  bodyweight: number;
  weight_kg: number;
  reps: number;
  day: Day;
};

export type RecordKind = 'weight' | 'estimate' | 'reps';

export type Best = { value: number; weight_kg: number; reps: number; day: Day };
export type Bests = Partial<Record<RecordKind, Best>>;

/** Epley estimate of the most you could lift once. */
export function estimatedMax(weightKg: number, reps: number): number | null {
  if (weightKg <= 0 || reps < 1 || reps > MAX_REPS_FOR_ESTIMATE) return null;
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}

function scores(set: LoggedSet): Partial<Record<RecordKind, number>> {
  if (set.weight_kg <= 0) return { reps: set.reps };
  // For pull-ups and the like the added weight is only part of the load, so a
  // one-rep estimate from it would be wrong.
  const estimate = set.bodyweight ? null : estimatedMax(set.weight_kg, set.reps);
  return estimate === null ? { weight: set.weight_kg } : { weight: set.weight_kg, estimate };
}

/**
 * Walks through sets from oldest to newest. The first score of each kind is a
 * starting point, not a record, so a new exercise doesn't shower you in PRs.
 */
export function findRecords(sets: LoggedSet[]): {
  bests: Map<number, Bests>;
  recordSets: Map<number, RecordKind[]>;
} {
  const bests = new Map<number, Bests>();
  const recordSets = new Map<number, RecordKind[]>();
  for (const set of sets) {
    const best = bests.get(set.exercise_id) ?? {};
    const broken: RecordKind[] = [];
    for (const [kind, value] of Object.entries(scores(set)) as [RecordKind, number][]) {
      const previous = best[kind];
      if (previous && value <= previous.value) continue;
      if (previous) broken.push(kind);
      best[kind] = { value, weight_kg: set.weight_kg, reps: set.reps, day: set.day };
    }
    bests.set(set.exercise_id, best);
    if (broken.length > 0) recordSets.set(set.id, broken);
  }
  return { bests, recordSets };
}

export type DistanceSession = { kind: string; minutes: number; distance_km: number | null; day: Day };
export type DistanceBests = {
  longest: { distance_km: number; day: Day };
  fastest: { minutes_per_km: number; distance_km: number; day: Day };
};

/** Longest distance and fastest average pace for one sport. Null without distances. */
export function distanceBests(sessions: DistanceSession[], kind: string): DistanceBests | null {
  let result: DistanceBests | null = null;
  for (const s of sessions) {
    if (s.kind !== kind || !s.distance_km) continue;
    const pace = s.minutes / s.distance_km;
    const longest = { distance_km: s.distance_km, day: s.day };
    const fastest = { minutes_per_km: pace, distance_km: s.distance_km, day: s.day };
    if (!result) {
      result = { longest, fastest };
      continue;
    }
    if (s.distance_km > result.longest.distance_km) result.longest = longest;
    if (pace < result.fastest.minutes_per_km) result.fastest = fastest;
  }
  return result;
}

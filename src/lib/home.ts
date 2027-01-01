/**
 * Training at home. Which exercise takes the place of a gym one depends on the
 * equipment you have, and with nothing at all a backpack full of books or water
 * bottles is the weight. The choices and their order are ours.
 */
import type { SessionKey } from './drills.ts';
import { EXERCISES, possible } from './library/index.ts';
import type { Exercise, Gear } from './library/types.ts';
import type { WorkoutSet } from './db.ts';

/** Things you can tick. `park` is a place with bars, for the calisthenics day. */
export const HOME_GEAR = ['table', 'band', 'handles', 'pullbar', 'dipbars', 'dumbbell', 'bench', 'barbell', 'rack', 'bike', 'park'] as const satisfies readonly Gear[];
export type HomeGear = (typeof HOME_GEAR)[number];
export const isHomeGear = (g: string): g is HomeGear => (HOME_GEAR as readonly string[]).includes(g);

/** What is around on the day of this session. */
export function gearFor(key: SessionKey, gear: readonly HomeGear[]): Gear[] {
  const out: Gear[] = gear.filter((g) => g !== 'park');
  if (key === 'calis' && gear.includes('park')) out.push('pullbar', 'dipbars');
  // Dumbbells with flat sides do the job of handles.
  if (gear.includes('dumbbell')) out.push('handles');
  return [...new Set(out)];
}

/** Gym exercise first, then what does nearly the same with less, best first. */
export const AT_HOME: Record<string, string[]> = {
  squat: ['squat', 'goblet', 'packsquat'],
  rdl: ['rdl', 'dbrdl', 'packrdl'],
  deadlift: ['deadlift', 'kbdeadlift', 'bridge'],
  bench: ['bench', 'dbbench', 'pushup'],
  ohp: ['ohp', 'dbpress', 'bandpress', 'packpress'],
  row: ['row', 'dbrow', 'bandrow', 'packrow', 'towelrow', 'floorangel'],
  pullup: ['pullup', 'bandpulldown', 'towelrow', 'packrow', 'floorangel'],
  dip: ['dip', 'closepushup'],
  scappull: ['scappull', 'wallslide'],
};

/** The home version of a planned exercise. Null when everything that fits is already in the session. */
export function atHome(id: string, gear: Gear[], taken: string[]): string | null {
  const options = AT_HOME[id];
  if (!options) return id;
  return options.find((o) => !taken.includes(o) && possible(EXERCISES[o]!, 'home', gear)) ?? null;
}

// Getting stronger without a heavier bar

/** What to do once the goal is easy. Without a bar to load, the exercise itself has to get harder. */
const HARDER: Record<string, string> = {
  inclinepushup: 'Move to normal push-ups on the floor.',
  kneepushup: 'Move to push-ups on your toes.',
  pushup: 'Put on a backpack with a few books.',
  handlepushup: 'Put on a backpack with a few books.',
  closepushup: 'Go down in 3 seconds and wait 1 second at the bottom.',
  pike: 'Put your feet on a chair.',
  splitsquat: 'Hold a full backpack against your chest.',
  hipbridge: 'Do it on one leg.',
  bridge: 'Hold a backpack on your hips.',
  towelrow: 'Stretch your legs out, or wait 2 seconds at the top.',
  australian: 'Put your heels on a chair.',
  pullup: 'Wear a light backpack.',
  dip: 'Wear a light backpack.',
  floorangel: 'Hold a small water bottle in each hand.',
  bandrow: 'Take a thicker band, or sit further away.',
  bandpulldown: 'Take a thicker band, or sit further away.',
  bandpress: 'Take a thicker band.',
};
export const canGetHarder = (id: string) => id in HARDER;

export type BodyHint = { reps: number[]; next: string };

/**
 * One more rep until every set reaches the goal, then a harder version. Null
 * without history, and for anything logged with weight: liftHint covers that.
 */
export function bodyHint(sets: Pick<WorkoutSet, 'workout_id' | 'name' | 'weight_kg' | 'reps'>[], exercise: Pick<Exercise, 'id'>, log: { name: string; goalReps: number }, goalSets: number): BodyHint | null {
  const mine = sets.filter((s) => s.name.toLowerCase() === log.name.toLowerCase());
  const last = mine.at(-1);
  if (!last || last.weight_kg > 0) return null;
  const reps = mine.filter((s) => s.workout_id === last.workout_id).map((s) => s.reps);
  const ready = reps.length >= goalSets && reps.every((r) => r >= log.goalReps);
  if (!ready) return { reps, next: 'Try one more rep in one of the sets.' };
  return { reps, next: HARDER[exercise.id] ?? 'Go down slower, in 3 seconds.' };
}

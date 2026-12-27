/**
 * Which muscles your sets trained. A set counts fully for the muscles that do
 * most of the work and half for the helpers, the way of counting that fitted
 * the studies best (source `volume`). Which muscle helps where is our own list.
 */
import { addDays, type Day } from './dates.ts';
import { byName, type Exercise, type Pattern } from './library/index.ts';

export const MUSCLES = {
  chest: 'Chest', shoulders: 'Shoulders', back: 'Upper back', biceps: 'Biceps', triceps: 'Triceps',
  abs: 'Belly', lowback: 'Lower back', glutes: 'Bottom', quads: 'Front of the thighs', hams: 'Back of the thighs', calves: 'Calves',
} as const;
export type Muscle = keyof typeof MUSCLES;
type Work = { main: Muscle[]; help: Muscle[] };

const BY_PATTERN: Partial<Record<Pattern, Work>> = {
  squat: { main: ['quads', 'glutes'], help: ['lowback'] },
  lunge: { main: ['quads', 'glutes'], help: ['hams'] },
  hinge: { main: ['hams', 'glutes'], help: ['lowback'] },
  calf: { main: ['calves'], help: [] },
  push: { main: ['chest'], help: ['triceps', 'shoulders'] },
  press: { main: ['shoulders'], help: ['triceps'] },
  pull: { main: ['back'], help: ['biceps'] },
  row: { main: ['back'], help: ['biceps', 'shoulders'] },
  arms: { main: ['biceps'], help: [] },
  shoulder: { main: ['shoulders'], help: [] },
  core: { main: ['abs'], help: [] },
};

/** Where the pattern says too much or too little. */
const BY_ID: Record<string, Work> = {
  legext: { main: ['quads'], help: [] },
  legcurl: { main: ['hams'], help: [] },
  nordic: { main: ['hams'], help: [] },
  legpress: { main: ['quads', 'glutes'], help: [] },
  deadlift: { main: ['hams', 'glutes', 'lowback'], help: ['quads', 'back'] },
  kbdeadlift: { main: ['hams', 'glutes'], help: ['quads', 'lowback'] },
  sumo: { main: ['glutes', 'quads'], help: ['hams', 'lowback'] },
  hipthrust: { main: ['glutes'], help: ['hams'] },
  hipbridge: { main: ['glutes'], help: ['hams'] },
  bridge: { main: ['glutes'], help: ['hams'] },
  backext: { main: ['lowback'], help: ['hams', 'glutes'] },
  superman: { main: ['lowback'], help: ['glutes'] },
  fly: { main: ['chest'], help: ['shoulders'] },
  dip: { main: ['chest', 'triceps'], help: ['shoulders'] },
  closepushup: { main: ['chest', 'triceps'], help: ['shoulders'] },
  pushdown: { main: ['triceps'], help: [] },
  overheadtri: { main: ['triceps'], help: [] },
  facepull: { main: ['shoulders'], help: ['back'] },
  reversefly: { main: ['shoulders'], help: ['back'] },
  pullapart: { main: ['shoulders'], help: ['back'] },
  muscleup: { main: ['back'], help: ['biceps', 'triceps', 'chest'] },
  scappull: { main: ['back'], help: [] },
};

export const musclesOf = (e: Pick<Exercise, 'id' | 'pattern'>): Work | null => BY_ID[e.id] ?? BY_PATTERN[e.pattern] ?? null;

export type MuscleWeek = {
  sets: Record<Muscle, number>;
  /** Exercises nobody can place, such as your own. */
  unknown: string[];
  total: number;
};

/** The last 7 days, today included. */
export function muscleWeek(sets: { name: string; day: Day }[], today: Day): MuscleWeek {
  const from = addDays(today, -6);
  const week: MuscleWeek = { sets: Object.fromEntries(Object.keys(MUSCLES).map((m) => [m, 0])) as Record<Muscle, number>, unknown: [], total: 0 };
  const works = new Map<string, Work | null>();
  for (const { name, day } of sets) {
    if (day < from || day > today) continue;
    week.total++;
    if (!works.has(name)) {
      const guide = byName(name);
      works.set(name, guide ? musclesOf(guide) : null);
      if (!works.get(name)) week.unknown.push(name);
    }
    const work = works.get(name);
    for (const m of work?.main ?? []) week.sets[m] += 1;
    for (const m of work?.help ?? []) week.sets[m] += 0.5;
  }
  return week;
}

/** 10 sets a week is where guidelines aim for size. The step in between is ours. */
export const GOAL_SETS = 10;
export type Level = 0 | 1 | 2 | 3;
export const levelOf = (sets: number): Level => (sets <= 0 ? 0 : sets < 5 ? 1 : sets < GOAL_SETS ? 2 : 3);

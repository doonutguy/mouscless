import type { Area } from '../pain.ts';

export const SPORTS = ['gym', 'calis', 'run', 'jump', 'swim', 'climb', 'care'] as const;
export type Sport = (typeof SPORTS)[number];

/** What kind of movement it is. Swaps stay inside a pattern, or go to a neighbour. */
export type Pattern =
  | 'squat' | 'lunge' | 'hinge' | 'calf' | 'push' | 'press' | 'pull' | 'row' | 'arms' | 'shoulder' | 'core' | 'full'
  | 'jump' | 'sprint' | 'easy' | 'hard' | 'warm' | 'swim' | 'climb' | 'grip'
  | 'neck' | 'back' | 'hips' | 'ankle' | 'wrist' | 'chest';

/**
 * `step` is a stair or a sturdy chair and `pack` a backpack to fill: things
 * every home has. `table` is a heavy one that can't tip, `rack` holds the bar
 * and has safety bars, and `park` stands for the bars outside.
 */
export type Gear =
  | 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bench' | 'sled' | 'bike' | 'rower' | 'pullbar' | 'dipbars'
  | 'step' | 'table' | 'pack' | 'handles' | 'rack' | 'park' | 'band' | 'rope' | 'ball' | 'wheel' | 'pool' | 'climbwall' | 'space';

/** Which advice on sets, reps and rest fits. */
export type DoseKind = 'lift' | 'small' | 'body' | 'hold' | 'jump' | 'sprint' | 'easy' | 'hard' | 'skill' | 'climb' | 'grip' | 'move' | 'stretch' | 'care' | 'warm';

export type Exercise = {
  id: string;
  name: string;
  /** Other names people type. */
  aka: string[];
  sport: Sport;
  pattern: Pattern;
  /** 1 is for everyone, 5 takes years. */
  level: 1 | 2 | 3 | 4 | 5;
  gear: Gear[];
  loads: Area[];
  /** What it trains, in plain words. */
  works: string;
  kind: DoseKind;
  /** Reps or time for one set, when the usual ones for its kind don't fit. */
  each?: string;
  how: string[];
  mistakes: [mistake: string, fix: string][];
  /** Ids of versions that ask less of you. */
  easier: string[];
  bodyweight: boolean;
};

type Rest = Partial<Pick<Exercise, 'aka' | 'loads' | 'kind' | 'each' | 'easier' | 'bodyweight'>>;

const LOADS: Record<Pattern, Area[]> = {
  squat: ['knee', 'hip'], lunge: ['knee', 'hip'], hinge: ['back', 'hip'], calf: ['ankle'],
  push: ['shoulder', 'elbow', 'wrist'], press: ['shoulder', 'elbow'], pull: ['shoulder', 'elbow'], row: ['elbow', 'shoulder'],
  arms: ['elbow'], shoulder: ['shoulder'], core: ['back'], full: ['back', 'shoulder', 'knee'],
  jump: ['knee', 'ankle', 'hip'], sprint: ['hip', 'knee', 'ankle', 'back'], easy: ['knee', 'ankle', 'hip'], hard: ['knee', 'ankle', 'hip'], warm: [],
  swim: ['shoulder'], climb: ['shoulder', 'elbow', 'wrist'], grip: ['elbow', 'wrist', 'shoulder'],
  neck: ['neck'], back: ['back'], hips: ['hip'], ankle: ['ankle'], wrist: ['wrist', 'elbow'], chest: ['shoulder'],
};

const KIND: Record<Pattern, DoseKind> = {
  squat: 'lift', lunge: 'lift', hinge: 'lift', calf: 'small', push: 'lift', press: 'lift', pull: 'lift', row: 'lift',
  arms: 'small', shoulder: 'small', core: 'body', full: 'body', jump: 'jump', sprint: 'sprint', easy: 'easy', hard: 'hard', warm: 'warm',
  swim: 'skill', climb: 'climb', grip: 'grip', neck: 'care', back: 'care', hips: 'move', ankle: 'move', wrist: 'care', chest: 'stretch',
};

const WEIGHTS: Gear[] = ['barbell', 'dumbbell', 'machine', 'cable', 'sled', 'band', 'pack'];

/** Fills in what follows from the pattern, so each entry only says what is special about it. */
export const entry = (sport: Sport) => (
  id: string,
  name: string,
  pattern: Pattern,
  level: Exercise['level'],
  gear: Gear[],
  works: string,
  how: string[],
  mistakes: [string, string][],
  rest: Rest = {},
): Exercise => {
  const bodyweight = rest.bodyweight ?? !gear.some((g) => WEIGHTS.includes(g));
  const kind = rest.kind ?? (KIND[pattern] === 'lift' && bodyweight ? 'body' : KIND[pattern]);
  return { id, name, sport, pattern, level, gear, works, how, mistakes, aka: [], loads: LOADS[pattern], easier: [], ...rest, bodyweight, kind };
};

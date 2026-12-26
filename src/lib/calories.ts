/**
 * The daily calorie target. Every number here is an estimate for adults.
 *
 * Resting burn: Mifflin-St Jeor.
 * Activity intensity (MET, times resting effort): 2024 Adult Compendium of
 * Physical Activities, https://pacompendium.com. Values marked "ours" are not
 * from the Compendium.
 */
export type Sex = 'male' | 'female';
export type Movement = 'low' | 'medium' | 'high';
export type Goal = 'lose' | 'keep' | 'gain';
export type Effort = 'easy' | 'moderate' | 'hard';
export type TrainingKind = 'gym' | 'home' | 'swim' | 'run' | 'soccer' | 'climb' | 'other';

export type Profile = {
  birth_year: number;
  sex: Sex;
  height_cm: number;
  movement: Movement;
  goal: Goal;
};

export type Training = {
  kind: TrainingKind;
  minutes: number;
  effort: Effort;
  distance_km?: number | null;
};

export const ADULT_AGE = 18;

/** Ordinary daily movement, without training. Ours, based on common practice. */
const MOVEMENT_FACTOR: Record<Movement, number> = { low: 1.2, medium: 1.35, high: 1.5 };

/** Extra calories to gain muscle. Ours. Bigger extras mostly add fat (Helms and others, 2023). */
const GAIN_KCAL = 250;
/**
 * What comes off to lose fat, as a share of the day's burn, so that a small
 * person doesn't get a big person's cut. The share is ours. Around 500 a day
 * less, muscle stops growing (Murphy and Koehler, 2022), so that is the most.
 */
const LOSE_SHARE = 0.175;
const MAX_LOSE_KCAL = 500;

function goalCalories(goal: Goal, burned: number): number {
  if (goal === 'lose') return -Math.min(MAX_LOSE_KCAL, burned * LOSE_SHARE);
  return goal === 'gain' ? GAIN_KCAL : 0;
}

/** Below this body mass index an adult counts as underweight (World Health Organization). */
const MIN_BMI = 18.5;

export function tooLightToLose(heightCm: number, weightKg: number): boolean {
  return weightKg / (heightCm / 100) ** 2 < MIN_BMI;
}

const MET: Record<TrainingKind, Record<Effort, number>> = {
  gym: { easy: 3.5, moderate: 5, hard: 6 },
  home: { easy: 3, moderate: 3.8, hard: 6.5 },
  swim: { easy: 5.8, moderate: 8, hard: 9.8 },
  run: { easy: 6.5, moderate: 8.5, hard: 11 },
  // The Compendium lists casual (7) and competitive (9.5). The middle is ours.
  soccer: { easy: 7, moderate: 8.3, hard: 9.5 },
  // The Compendium lists low-to-moderate (5.8) and high difficulty (7.3). Easy is ours.
  climb: { easy: 5, moderate: 5.8, hard: 7.3 },
  // Ours: rough values for anything not listed.
  other: { easy: 3, moderate: 5, hard: 8 },
};

/** Running speed in km/h and its MET, from the Compendium. */
const RUN_SPEED_MET: [number, number][] = [
  [5.1, 3.3],
  [6.6, 6.5],
  [7.3, 7.8],
  [8.2, 8.5],
  [9.1, 9],
  [9.9, 9.3],
  [10.8, 10.5],
  [11.3, 11],
  [12.1, 11.8],
  [12.9, 12],
  [13.8, 12.5],
  [14.5, 13],
  [16.1, 14.8],
  [17.7, 16.8],
  [19.3, 18.5],
];

function runMetFromSpeed(kmh: number): number {
  const first = RUN_SPEED_MET[0];
  const last = RUN_SPEED_MET[RUN_SPEED_MET.length - 1];
  if (kmh <= first[0]) return first[1];
  if (kmh >= last[0]) return last[1];
  const i = RUN_SPEED_MET.findIndex(([speed]) => speed >= kmh);
  const [s0, m0] = RUN_SPEED_MET[i - 1];
  const [s1, m1] = RUN_SPEED_MET[i];
  return m0 + ((kmh - s0) / (s1 - s0)) * (m1 - m0);
}

export function metFor(training: Training): number {
  if (training.kind === 'run' && training.distance_km && training.minutes > 0) {
    return runMetFromSpeed(training.distance_km / (training.minutes / 60));
  }
  return MET[training.kind][training.effort];
}

/**
 * Calories burned on top of rest. One MET is taken off because the resting
 * burn already covers it. Keeping it would count the same hour twice.
 */
export function trainingCalories(training: Training, weightKg: number): number {
  return (metFor(training) - 1) * weightKg * (training.minutes / 60);
}

export function restingCalories(profile: Profile, weightKg: number, year: number): number {
  const age = year - profile.birth_year;
  return 10 * weightKg + 6.25 * profile.height_cm - 5 * age + (profile.sex === 'male' ? 5 : -161);
}

export type Burn = { resting: number; movement: number; training: number };

export function dailyBurn(profile: Profile, weightKg: number, trainings: Training[], year: number): Burn {
  const resting = restingCalories(profile, weightKg, year);
  return {
    resting,
    movement: resting * (MOVEMENT_FACTOR[profile.movement] - 1),
    training: trainings.reduce((sum, t) => sum + trainingCalories(t, weightKg), 0),
  };
}

export type Target = Burn & {
  /** Learned from the weight trend. See correction.ts. */
  correction: number;
  goal: number;
  target: number;
  /** True when the sum would have pushed the target below the resting burn. */
  raisedToResting: boolean;
  /** True when the goal is to lose fat, but the person is too light for that. Nothing is taken off then. */
  tooLight: boolean;
};

/** Null when the person is under 18, because the formula was made for adults. */
export function dailyTarget(
  profile: Profile,
  weightKg: number,
  trainings: Training[],
  year: number,
  correction = 0,
): Target | null {
  if (year - profile.birth_year < ADULT_AGE) return null;
  const burn = dailyBurn(profile, weightKg, trainings, year);
  const burned = burn.resting + burn.movement + burn.training + correction;
  const tooLight = profile.goal === 'lose' && tooLightToLose(profile.height_cm, weightKg);
  const goal = tooLight ? 0 : goalCalories(profile.goal, burned);
  const wanted = burned + goal;
  return {
    ...burn,
    correction,
    goal,
    target: Math.max(wanted, burn.resting),
    raisedToResting: wanted < burn.resting,
    tooLight,
  };
}

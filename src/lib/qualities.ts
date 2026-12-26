/**
 * The twelve qualities, the tests behind them, and how a result becomes a
 * score from 0 to 100. A quality without a recent result has no score.
 *
 * Every test has two marks for each sex: the result worth 0 and the result
 * worth 100. In between is a straight line. 100 is a very fit amateur, not a
 * world record. Where a mark has a source it is named. The rest are ours.
 */
import type { Sex } from './calories.ts';
import { addDays, type Day } from './dates.ts';
import { JOINTS, mean, type Area, type CheckIn } from './pain.ts';
import { estimatedMax } from './records.ts';

export const QUALITIES = [
  'strength', 'explosiveness', 'speed', 'stamina', 'endurance', 'calisthenics',
  'mobility', 'flexibility', 'neck', 'back', 'joints', 'energy',
] as const;
export type Quality = (typeof QUALITIES)[number];

/** Results older than this no longer count. */
export const FRESH_DAYS = 90;
/** Pain and energy are about how you feel now. */
export const FEEL_DAYS = 7;
export const MIN_CHECK_INS = 3;
/** Fewer measured qualities than this say too little for one overall score. */
export const MIN_FOR_OVERALL = 6;

type Marks = [zero: number, hundred: number];

export type Test = {
  id: string;
  quality: Quality;
  name: string;
  unit: string;
  marks: Record<Sex, Marks>;
  /** `log` tests are read from the training diary. The rest are typed in. */
  from: 'log' | 'typed';
  how: string[];
  /** Typed results outside this are refused as typing mistakes. */
  range?: [min: number, max: number];
  /** Turns the typed result into the scored one. */
  convert?: (value: number) => number;
  typed?: { label: string; unit: string };
  stopwatch?: boolean;
  /** A very hard effort, so it gets the heart warning. */
  allOut?: boolean;
  loads: Area[];
  /** Tests of different sports are alternatives: the best sport counts. */
  sport?: 'run' | 'swim';
};

const same = (zero: number, hundred: number): Record<Sex, Marks> => ({ male: [zero, hundred], female: [zero, hundred] });
const SPRINT_METRES = 30;

export const TESTS: Test[] = [
  // Our choice of 100: strong, but below the top tenth of young men and women
  // who compete in lifting. Those squat 2.83 and 2.26, bench 1.95 and 1.35, and
  // deadlift 3.25 and 2.66 times their weight (van den Hoek and others, Journal
  // of Science and Medicine in Sport 2024).
  {
    id: 'squat', quality: 'strength', name: 'Back squat', unit: '× bodyweight', from: 'log', loads: ['back', 'hip', 'knee'],
    marks: { male: [0.5, 2.2], female: [0.4, 1.7] },
    how: ['Log your squat sets of 1 to 12 reps in a workout. The app estimates your best single from them, so you never have to try a scary heavy one.'],
  },
  {
    id: 'bench', quality: 'strength', name: 'Bench press', unit: '× bodyweight', from: 'log', loads: ['shoulder', 'elbow', 'wrist'],
    marks: { male: [0.3, 1.5], female: [0.2, 1] },
    how: ['Log your bench press sets of 1 to 12 reps in a workout.'],
  },
  {
    id: 'deadlift', quality: 'strength', name: 'Deadlift', unit: '× bodyweight', from: 'log', loads: ['back', 'hip'],
    marks: { male: [0.7, 2.6], female: [0.5, 2.1] },
    how: ['Log your deadlift sets of 1 to 12 reps in a workout.'],
  },
  // 100 is "excellent" in the Topend Sports tables for both jumps.
  {
    id: 'vertical', quality: 'explosiveness', name: 'Standing jump, up', unit: 'cm', from: 'typed', range: [1, 150], loads: ['knee', 'ankle', 'hip'],
    marks: { male: [20, 70], female: [10, 60] },
    how: [
      'Warm up for 10 minutes and do a few easy jumps.',
      'Stand beside a wall with chalk on your fingers. Reach up flat-footed and make a mark.',
      'Jump from standing, swinging your arms, and touch the wall as high as you can.',
      'Measure from mark to mark. Best of 3.',
    ],
  },
  {
    id: 'broad', quality: 'explosiveness', name: 'Standing jump, forward', unit: 'cm', from: 'typed', range: [20, 400], loads: ['knee', 'ankle', 'hip', 'back'],
    marks: { male: [130, 250], female: [90, 200] },
    how: [
      'Warm up for 10 minutes. Use grass or a mat, not wet floor.',
      'Stand with your toes behind a line and jump forward off both feet.',
      'Measure from the line to your nearest heel. Best of 3.',
    ],
  },
  {
    id: 'sprint', quality: 'speed', name: 'Top speed', unit: 'km/h', from: 'typed', range: [2.4, 15], allOut: true, loads: ['hip', 'knee', 'ankle', 'back'],
    marks: { male: [15, 34], female: [13, 30] },
    typed: { label: `Time for the ${SPRINT_METRES} metres`, unit: 'seconds' },
    convert: (seconds) => (SPRINT_METRES / seconds) * 3.6,
    how: [
      'Do this only after a few weeks of the plan. Cold or new hamstrings tear like dry rubber bands.',
      `Mark ${SPRINT_METRES} metres. Mark a start 30 metres before it, so you are already flying at the first mark.`,
      'Warm up for 15 minutes, with 3 runs that get faster each time.',
      'Film from the side in slow motion and read the time between the two marks. A thumb on a stopwatch can be off by enough to change your score a lot.',
      'Best of 2, with 5 minutes of rest between.',
    ],
  },
  // Cooper test. 100 is an average "experienced athlete" in its tables.
  {
    id: 'cooper', quality: 'stamina', name: '12-minute run', unit: 'm', from: 'typed', sport: 'run', range: [300, 5000], allOut: true, loads: ['hip', 'knee', 'ankle'],
    marks: { male: [1200, 3200], female: [1000, 2500] },
    how: [
      'Warm up with 10 easy minutes.',
      'Run as far as you can in 12 minutes on a track or a flat path. Walking is allowed.',
      'Start slower than you want to. Most people go too fast in the first 2 minutes.',
      'Type how many metres you covered.',
    ],
  },
  {
    id: 'swim400', quality: 'stamina', name: '400 m swim', unit: 'min', from: 'typed', sport: 'swim', range: [210, 2400], allOut: true, loads: ['shoulder', 'neck'],
    marks: { male: [16, 6], female: [17, 6.7] },
    typed: { label: 'Time for 400 metres', unit: 'seconds' },
    convert: (seconds) => seconds / 60,
    how: [
      'Swim in a pool with a lifeguard, and warm up with 5 easy minutes.',
      'Swim 400 metres as fast as you can keep up, any stroke. That is 16 lengths of a 25 m pool.',
      'Type the time in seconds. 9 minutes is 540.',
    ],
  },
  {
    id: 'longest', quality: 'endurance', name: 'Longest run', unit: 'km', from: 'log', sport: 'run', loads: ['hip', 'knee', 'ankle'],
    marks: same(0, 21.1),
    how: ['Log your runs with a distance. A half marathon is worth 100. Add distance slowly.'],
  },
  {
    id: 'tenk', quality: 'endurance', name: '10 km time', unit: 'min', from: 'log', sport: 'run', loads: ['hip', 'knee', 'ankle'],
    marks: { male: [80, 40], female: [88, 46] },
    how: ['Log a run of 5 km or more with its distance. The app works out what the same effort would give over 10 km.'],
  },
  {
    id: 'longswim', quality: 'endurance', name: 'Longest swim', unit: 'km', from: 'log', sport: 'swim', loads: ['shoulder', 'neck'],
    marks: same(0, 3),
    how: ['Log your swims with a distance. 3 km without hurry is worth 100.'],
  },
  {
    id: 'deadhang', quality: 'calisthenics', name: 'Dead hang', unit: 's', from: 'typed', range: [0, 900], stopwatch: true, loads: ['shoulder', 'elbow', 'wrist'],
    marks: { male: [0, 120], female: [0, 90] },
    how: ['Hang from a bar with straight arms, both hands over the bar.', 'Stop when your grip opens. Step down, don’t drop.'],
  },
  {
    id: 'pullups', quality: 'calisthenics', name: 'Pull-ups in a row', unit: 'reps', from: 'log', loads: ['shoulder', 'elbow'],
    marks: { male: [0, 20], female: [0, 12] },
    how: ['Log a set of "Pull-up" in a workout. Start from straight arms, chin over the bar.'],
  },
  {
    id: 'pushups', quality: 'calisthenics', name: 'Push-ups in a row', unit: 'reps', from: 'log', loads: ['shoulder', 'wrist', 'elbow'],
    marks: { male: [0, 60], female: [0, 40] },
    how: ['Log a set of "Push-up" in a workout. Chest close to the floor, body straight like a plank of wood.'],
  },
  {
    id: 'dips', quality: 'calisthenics', name: 'Dips in a row', unit: 'reps', from: 'log', loads: ['shoulder', 'elbow'],
    marks: { male: [0, 30], female: [0, 18] },
    how: ['Log a set of "Dip" in a workout. Go down until your upper arms are level with the floor.'],
  },
  {
    id: 'kneewall', quality: 'mobility', name: 'Knee to wall', unit: 'cm', from: 'typed', range: [0, 30], loads: ['ankle'],
    marks: same(2, 12),
    how: [
      'Face a wall without shoes. Put one foot flat on the floor, toes pointing at the wall.',
      'Bend that knee to touch the wall. Your heel must stay down.',
      'Slide the foot back until the knee only just touches. Measure from the big toe to the wall.',
      'Do both sides and type the smaller number.',
    ],
  },
  {
    id: 'deepsquat', quality: 'mobility', name: 'Deep squat hold', unit: 's', from: 'typed', range: [0, 1800], stopwatch: true, loads: ['knee', 'hip', 'ankle'],
    marks: same(0, 120),
    how: ['Sit down into the deepest squat you can, heels flat, nothing to hold.', 'Stop when your heels lift or you have to stand up.'],
  },
  {
    id: 'sitreach', quality: 'flexibility', name: 'Sit and reach', unit: 'cm', from: 'typed', range: [0, 90], loads: ['back'],
    marks: same(20, 55),
    how: [
      'Warm up first. Lay a tape measure on the floor, starting at your hips and running toward your feet.',
      'Sit with straight legs and your heels at the 40 cm mark. The tape lies between your legs.',
      'Slide both hands forward slowly and hold for 2 seconds.',
      'Type the number your fingertips reach. 40 means you reached your heels.',
    ],
  },
  {
    id: 'backscratch', quality: 'flexibility', name: 'Hands behind the back', unit: 'cm gap', from: 'typed', range: [0, 80], loads: ['shoulder'],
    marks: same(30, 0),
    how: [
      'Reach one hand over your shoulder and the other up from below.',
      'Ask someone to measure the gap between your fingers. Touching is 0.',
      'Do both sides and type the bigger gap.',
    ],
  },
  // Domenech and others, 2011: men 38.9 s (SD 20.1), women 29.4 s (SD 13.7).
  // 100 is one SD above average.
  {
    id: 'neckhold', quality: 'neck', name: 'Neck hold', unit: 's', from: 'typed', range: [0, 600], stopwatch: true, loads: ['neck'],
    marks: { male: [0, 59], female: [0, 43] },
    how: [
      'Lie on your back with your knees bent. Tuck your chin gently, as if making a double chin.',
      'Keep the tuck and lift your head 2 to 3 cm off the floor.',
      'Stop when the chin pops out, your head drops or shakes, or anything hurts.',
    ],
  },
  {
    id: 'sideplank', quality: 'back', name: 'Side plank', unit: 's', from: 'typed', range: [0, 1200], stopwatch: true, loads: ['back', 'shoulder'],
    marks: { male: [0, 120], female: [0, 100] },
    how: ['Lie on your side, up on one elbow, legs straight, body in one line.', 'Stop when your hips drop.', 'Do both sides and type the shorter time.'],
  },
  {
    id: 'calfraise', quality: 'joints', name: 'One-leg calf raises', unit: 'reps', from: 'typed', range: [0, 200], loads: ['ankle', 'knee'],
    marks: same(0, 30),
    how: [
      'Stand on one leg with a fingertip on the wall for balance.',
      'Go all the way up and down, one every 2 seconds.',
      'Stop when you can no longer get as high as on the first one. Do both sides and type the lower number.',
    ],
  },
];

export const findTest = (id: string) => TESTS.find((t) => t.id === id) ?? null;
export const testsOf = (quality: Quality) => TESTS.filter((t) => t.quality === quality);

export function scoreOf(test: Test, value: number, sex: Sex): number {
  const [zero, hundred] = test.marks[sex];
  return Math.min(100, Math.max(0, ((value - zero) / (hundred - zero)) * 100));
}

export type Result = { day: Day; test: string; value: number };

export type ScoreInput = {
  sex: Sex;
  weightKg: number | null;
  sets: { name: string; weight_kg: number; reps: number; day: Day }[];
  runs: { minutes: number; distance_km: number | null; day: Day }[];
  swims: { distance_km: number | null; day: Day }[];
  typed: Result[];
  checkIns: CheckIn[];
};

const LIFTS: Record<string, string> = { squat: 'back squat', bench: 'bench press', deadlift: 'deadlift' };
const REPS: Record<string, string> = { pullups: 'pull-up', pushups: 'push-up', dips: 'dip' };

/** Riegel's rule: what the same effort gives over 10 km. */
export const tenKmMinutes = (minutes: number, km: number) => minutes * (10 / km) ** 1.06;

/** Every scored result of one test, in the test's own unit. */
export function resultsOf(test: Test, input: ScoreInput): Result[] {
  const { id } = test;
  if (test.from === 'typed') {
    const convert = test.convert ?? ((v: number) => v);
    return input.typed.filter((r) => r.test === id).map((r) => ({ ...r, value: convert(r.value) }));
  }
  if (LIFTS[id]) {
    const { weightKg } = input;
    if (!weightKg) return [];
    return input.sets.flatMap((s) => {
      const max = s.name.toLowerCase() === LIFTS[id] ? estimatedMax(s.weight_kg, s.reps) : null;
      return max === null ? [] : [{ day: s.day, test: id, value: max / weightKg }];
    });
  }
  if (REPS[id]) {
    return input.sets.filter((s) => s.name.toLowerCase() === REPS[id]).map((s) => ({ day: s.day, test: id, value: s.reps }));
  }
  if (id === 'longswim') {
    return input.swims.flatMap((s) => (s.distance_km ? [{ day: s.day, test: id, value: s.distance_km }] : []));
  }
  return input.runs.flatMap((r) => {
    if (!r.distance_km) return [];
    if (id === 'longest') return [{ day: r.day, test: id, value: r.distance_km }];
    return r.distance_km >= 5 ? [{ day: r.day, test: id, value: tenKmMinutes(r.minutes, r.distance_km) }] : [];
  });
}

export type Part = { label: string; score: number; test: Test | null; value: number | null; day: Day | null };
export type QualityScore = { quality: Quality; score: number | null; parts: Part[] };

/**
 * Typed tests use the newest result, so getting worse shows too. Diary results
 * use the best one, because most training sets are not all-out.
 */
export function currentResult(test: Test, input: ScoreInput, now: Day): Result | null {
  const start = addDays(now, -FRESH_DAYS);
  const fresh = resultsOf(test, input).filter((r) => r.day > start && r.day <= now);
  if (fresh.length === 0) return null;
  if (test.from === 'typed') return fresh.reduce((a, b) => (b.day >= a.day ? b : a));
  return fresh.reduce((a, b) => (scoreOf(test, b.value, input.sex) > scoreOf(test, a.value, input.sex) ? b : a));
}

const HURTS: Partial<Record<Quality, readonly Area[]>> = { neck: ['neck'], back: ['back'], joints: JOINTS };

export function recentCheckIns(checkIns: CheckIn[], now: Day): CheckIn[] {
  return checkIns.filter((c) => c.day > addDays(now, -FEEL_DAYS) && c.day <= now);
}

function scoreQuality(quality: Quality, input: ScoreInput, now: Day): QualityScore {
  const parts: Part[] = testsOf(quality).flatMap((test) => {
    const r = currentResult(test, input, now);
    return r ? [{ label: test.name, score: scoreOf(test, r.value, input.sex), test, value: r.value, day: r.day }] : [];
  });
  const feel = recentCheckIns(input.checkIns, now);
  const enough = feel.length >= MIN_CHECK_INS;
  const feeling = (label: string, score: number): Part => ({ label, score, test: null, value: null, day: null });

  const areas = HURTS[quality];
  if (areas) {
    // Being strong but in pain is not a good score, so pain sets the ceiling,
    // and without check-ins there is no score at all.
    if (!enough) return { quality, score: null, parts };
    const worst = feel.map((c) => Math.max(...areas.map((a) => c.pains[a] ?? 0)));
    const comfort = 100 - mean(worst) * 10;
    parts.unshift(feeling('Free of pain, last 7 days', comfort));
    return { quality, score: Math.min(comfort, mean(parts.map((p) => p.score))), parts };
  }
  if (quality === 'energy' && enough) {
    parts.push(feeling('How full of energy you felt', mean(feel.map((c) => c.energy)) * 10));
    const nights = feel.flatMap((c) => (c.sleep_hours === null ? [] : [c.sleep_hours]));
    // Adults are advised to sleep 7 hours or more. 4 hours is worth 0. Ours.
    if (nights.length >= MIN_CHECK_INS) parts.push(feeling('Sleep', Math.min(100, Math.max(0, ((mean(nights) - 4) / 3) * 100))));
  }
  // A short swim should never pull a good runner down, so sports don't mix.
  const scores = [undefined, 'run', 'swim'].flatMap((sport) => {
    const list = parts.filter((p) => p.test?.sport === sport);
    return list.length > 0 ? [mean(list.map((p) => p.score))] : [];
  });
  return { quality, score: scores.length > 0 ? Math.max(...scores) : null, parts };
}

export type PredatorScore = { overall: number | null; measured: number; qualities: QualityScore[] };

export function predatorScore(input: ScoreInput, now: Day): PredatorScore {
  const qualities = QUALITIES.map((q) => scoreQuality(q, input, now));
  const scores = qualities.flatMap((q) => (q.score === null ? [] : [q.score]));
  return { overall: scores.length >= MIN_FOR_OVERALL ? mean(scores) : null, measured: scores.length, qualities };
}

/** The twelve qualities in six groups, for the performance map. Ours. */
export const SIDES = [
  { id: 'strength', label: 'Strength', of: ['strength'] },
  { id: 'speed', label: 'Speed', of: ['speed', 'explosiveness'] },
  { id: 'stamina', label: 'Stamina', of: ['stamina', 'endurance'] },
  { id: 'control', label: 'Control', of: ['calisthenics'] },
  { id: 'movement', label: 'Movement', of: ['mobility', 'flexibility'] },
  { id: 'body', label: 'Body', of: ['neck', 'back', 'joints', 'energy'] },
] as const satisfies readonly { id: string; label: string; of: readonly Quality[] }[];
export type Side = (typeof SIDES)[number];

/** The average of what was measured in each group. Null when nothing was. */
export function sideScores(score: PredatorScore): (number | null)[] {
  return SIDES.map((side) => {
    const known = side.of.flatMap((q) => score.qualities.find((s) => s.quality === q)?.score ?? []);
    return known.length > 0 ? mean(known) : null;
  });
}

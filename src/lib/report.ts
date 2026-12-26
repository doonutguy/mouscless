/**
 * The daily report for a coach in the Claude app, as plain text to paste. The
 * words are made here, on the phone. Nothing in this file sends anything.
 */
import type { Avoid } from './avoid.ts';
import type { Effort, Profile, TrainingKind } from './calories.ts';
import { formatLongDay, type Day } from './dates.ts';
import type { DiaryEntry, FoodEntry, Measure, Measurement, WorkoutSet } from './db.ts';
import { formatPace, trim } from './numbers.ts';
import type { CheckIn } from './pain.ts';
import type { PredatorScore } from './qualities.ts';

export type ReportEntry = DiaryEntry & {
  sets: (WorkoutSet & { record: boolean })[];
  top_kmh: number | null;
  heart: { average: number; highest: number } | null;
};

export type ReportData = {
  day: Day;
  profile: Profile | null;
  avoid: ReadonlySet<Avoid>;
  weight: { day: Day; kg: number } | null;
  /** Kilograms a week. */
  weightChange: number | null;
  checkIn: CheckIn | null;
  device: { steps: number | null; sleep_minutes: number | null; resting_bpm: number | null } | null;
  entries: ReportEntry[];
  /** The six days before this one. */
  earlier: DiaryEntry[];
  food: FoodEntry[];
  /** Marked as a day with everything logged. */
  fullDay: boolean;
  kcalTarget: number | null;
  proteinTarget: number | null;
  measured: Measurement | null;
  score: PredatorScore | null;
  question: string;
  /** Work and planned sleep of the day, in words. */
  shift: string[];
};

const KIND: Record<TrainingKind, string> = {
  gym: 'Gym workout',
  home: 'Home workout',
  swim: 'Swim',
  run: 'Run',
  soccer: 'Soccer',
  climb: 'Climbing',
  other: 'Other activity',
};
const EFFORT: Record<Effort, string> = { easy: 'easy', moderate: 'medium effort', hard: 'hard' };
const GOAL: Record<Profile['goal'], string> = { lose: 'lose fat', keep: 'keep my weight', gain: 'gain muscle' };

const AVOID: Record<Avoid, string> = { nuts: 'nuts and peanuts', pork: 'pork', alcohol: 'alcohol' };

const whole = (n: number) => String(Math.round(n));

function entryLine(e: DiaryEntry): string {
  const parts = [e.minutes === null ? 'not finished yet' : `${whole(e.minutes)} min`];
  if (e.distance_km) {
    parts.push(`${trim(e.distance_km, 2)} km`);
    if (e.minutes !== null && e.kind === 'run') parts.push(`${formatPace(e.minutes / e.distance_km)} min per km`);
  }
  if (e.effort) parts.push(EFFORT[e.effort]);
  return `${KIND[e.kind]}: ${parts.join(', ')}`;
}

function setText(s: ReportEntry['sets'][number]): string {
  const load = s.weight_kg === 0 ? `${s.reps} reps` : `${s.bodyweight ? '+' : ''}${trim(s.weight_kg, 2)} kg x ${s.reps}`;
  return s.record ? `${load} (PR)` : load;
}

function training(entries: ReportEntry[]): string[] {
  if (entries.length === 0) return ['Nothing logged.'];
  return entries.flatMap((e) => {
    const extra: string[] = [];
    if (e.top_kmh !== null) extra.push(`top speed ${trim(e.top_kmh)} km/h`);
    if (e.heart) extra.push(`heart rate ${e.heart.average} on average, ${e.heart.highest} at most`);
    const byExercise = new Map<string, string[]>();
    for (const s of e.sets) byExercise.set(s.name, [...(byExercise.get(s.name) ?? []), setText(s)]);
    return [
      `- ${[entryLine(e), ...extra].join(', ')}`,
      ...[...byExercise].map(([name, sets]) => `  - ${name}: ${sets.join('; ')}`),
    ];
  });
}

function food(d: ReportData): string[] {
  if (d.food.length === 0) return ['Nothing logged.'];
  const sum = (key: 'kcal' | 'protein_g') => d.food.reduce((total, e) => total + e[key], 0);
  const of = (target: number | null) => (target === null ? '' : ` of about ${whole(target)}`);
  return [
    `Total: ${whole(sum('kcal'))}${of(d.kcalTarget)} kcal, ${whole(sum('protein_g'))}${of(d.proteinTarget)} g protein.`,
    d.fullDay ? 'I logged everything I ate.' : 'I did not mark this day as complete, so some food may be missing.',
    ...d.food.map((e) => {
      const amount = e.unit === 'g' ? `${whole(e.amount)} g` : `${trim(e.amount, 2)} portion${e.amount === 1 ? '' : 's'}`;
      return `- ${e.name}, ${amount}: ${whole(e.kcal)} kcal, ${whole(e.protein_g)} g protein`;
    }),
  ];
}

function feeling({ checkIn, device, shift }: ReportData): string[] {
  const lines: string[] = [];
  if (checkIn) {
    lines.push(`- Energy: ${checkIn.energy} out of 10`);
    const pains = Object.entries(checkIn.pains).map(([area, level]) => `${area} ${level} out of 10`);
    lines.push(`- Pain: ${pains.length > 0 ? pains.join(', ') : 'none'}`);
  }
  // A typed number wins from the watch.
  const sleep = checkIn?.sleep_hours ?? (device?.sleep_minutes ? device.sleep_minutes / 60 : null);
  if (sleep !== null) lines.push(`- Sleep: ${trim(sleep)} hours`);
  if (device?.resting_bpm) lines.push(`- Resting heart rate: ${whole(device.resting_bpm)}`);
  if (device?.steps) lines.push(`- Steps: ${whole(device.steps)}`);
  return [...(lines.length > 0 ? lines : ['I did not check in.']), ...shift.map((s) => `- ${s}`)];
}

function aboutMe({ day, profile, avoid, weight, weightChange }: ReportData): string[] {
  const lines: string[] = [];
  if (profile) {
    const age = Number(day.slice(0, 4)) - profile.birth_year;
    lines.push(`- About ${age} years old, ${profile.sex}, ${trim(profile.height_cm)} cm, goal: ${GOAL[profile.goal]}`);
  }
  if (avoid.size > 0) lines.push(`- Never suggest: ${[...avoid].map((a) => AVOID[a]).join(', ')}`);
  if (weight) lines.push(`- Weight: ${trim(weight.kg)} kg${weight.day === day ? '' : ` (weighed on ${weight.day})`}`);
  if (weightChange !== null) {
    const amount = trim(Math.abs(weightChange), 2);
    lines.push(`- Weight trend, last 4 weeks: ${amount === '0' ? 'steady' : `${weightChange > 0 ? 'up' : 'down'} ${amount} kg a week`}`);
  }
  return lines;
}

function measurements(m: Measurement | null): string[] {
  if (!m) return [];
  return (Object.entries(m) as [Measure | 'day', number | string | null][]).flatMap(([key, value]) =>
    key === 'day' || key === 'weight_kg' || value === null
      ? []
      : [`- ${key.replace('_cm', '').replace(/^(\w+)_(left|right)$/, '$2 $1')}: ${trim(Number(value))} cm`],
  );
}

function scores(score: PredatorScore | null): string[] {
  const known = score?.qualities.flatMap((q) => (q.score === null ? [] : [`${q.quality === 'speed' ? 'top speed' : q.quality} ${whole(q.score)}`])) ?? [];
  return known.length > 0 ? [`${known.join(', ')}.`] : [];
}

/** Parts without anything in them are left out, except training, food and check-in, where "nothing" tells the coach something. */
export function writeReport(d: ReportData): string {
  const question = d.question.trim();
  const parts: [title: string, lines: string[]][] = [
    ['My question', question ? [question] : ['No special question. What went well, what should I change, and what should I do tomorrow?']],
    ['About me', aboutMe(d)],
    ['How I feel', feeling(d)],
    ['Training', training(d.entries)],
    ['The 6 days before', d.earlier.length > 0 ? d.earlier.map((e) => `- ${e.day}: ${entryLine(e)}`) : ['No training logged.']],
    ['Food', food(d)],
    ['Measured on this day', measurements(d.measured)],
    ['Scores from 0 to 100, worked out by my app', scores(d.score)],
  ];
  return [
    `# Daily report: ${formatLongDay(d.day)} ${d.day.slice(0, 4)}`,
    ...parts.filter(([, lines]) => lines.length > 0).map(([title, lines]) => `## ${title}\n${lines.join('\n')}`),
  ].join('\n\n');
}

/** Pasted once into the instructions of a project in the Claude app. */
export const COACH_INSTRUCTIONS = `You are my coach. I paste a daily report from my training app here, usually with a question.

## My goal
I want to be an all-round athlete, as close to 100% as I can get in each of these: strength, explosiveness, top speed, stamina, endurance, calisthenics, mobility, flexibility and energy, with a neck, back and joints that don't hurt.

I train in many ways: gym, home training, calisthenics, running, jogging, swimming, soccer and climbing. Treat them all as real training. Don't turn my week into barbell days only.

## How to answer a report
1. Answer my question first.
2. Say what went well and what to change, using the numbers in the report.
3. Give me one clear plan for tomorrow. Count the last days, my sleep, my energy and any pain, and say so when rest is the better choice.
4. If something important is missing from the report, ask me at most two questions. Don't guess and don't invent numbers.

## How to talk to me
- Be honest and direct, even when I won't like it.
- Explain things as if I'm 10 years old, and use analogies.
- Keep it short enough to read on a phone.

## Rules
- Base advice on good research. Say how sure you are, and search the web when a fact may have changed or you are not certain.
- For any new exercise, tell me how to do it, the most common mistakes, and an easier and a harder version.
- If I couldn't do an exercise, give me a swap that trains the same thing.
- You are not a doctor, so don't diagnose. Pain that is strong, getting worse, or lasting for weeks should be checked in person. Chest pain, fainting, numbness or sudden weakness needs medical help right away.
- The calorie target and the scores are my app's estimates. A food log can have gaps. Never tell me to starve or to train through sharp pain.
- In our first chat, ask me about injuries, health problems, foods I can't eat, the days I can train and the equipment I have. Remind me to add the answers to these instructions.`;

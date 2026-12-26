import type { Effort, TrainingKind } from '@/lib/calories';
import type { DiaryEntry, Measure } from '@/lib/db';
import type { Dose } from '@/lib/drills';
import type { Per, Unit } from '@/lib/food';
import { formatPace, trim } from '@/lib/numbers';
import type { Area } from '@/lib/pain';
import type { Focus } from '@/lib/plan';
import type { Quality, Test } from '@/lib/qualities';
import type { RecordKind } from '@/lib/records';
import type { Gap, Pair } from '@/lib/sides';

import type { IconName } from './icon';

export const KIND_LABEL: Record<TrainingKind, string> = {
  gym: 'Gym workout',
  home: 'Home workout',
  swim: 'Swim',
  run: 'Run',
  soccer: 'Soccer',
  climb: 'Climbing',
  other: 'Other activity',
};

export const EFFORTS: { value: Effort; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'moderate', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

export const PERS: { value: Per; label: string }[] = [
  { value: '100g', label: '100 g' },
  { value: 'portion', label: 'One portion' },
];

export const UNITS: { value: Unit; label: string }[] = [
  { value: 'portion', label: 'Portions' },
  { value: 'g', label: 'Grams' },
];

/** A whole number with thousands marked: 2,450. */
export const kcal = (n: number) => Math.round(n).toLocaleString('en-US');

/** Rounded to 10, because the estimate is not finer than that. */
export const roundTarget = (n: number) => Math.round(n / 10) * 10;

export function describeAmount(amount: number, unit: Unit): string {
  if (unit === 'g') return `${trim(amount, 0)} g`;
  return `${trim(amount, 2)} ${amount === 1 ? 'portion' : 'portions'}`;
}

export const RECORD_LABEL: Record<RecordKind, string> = {
  weight: 'heaviest weight',
  estimate: 'strongest set',
  reps: 'most reps',
};

export const MEASURE_LABEL: Record<Measure, { label: string; unit: string }> = {
  weight_kg: { label: 'Weight', unit: 'kg' },
  waist_cm: { label: 'Waist', unit: 'cm' },
  chest_cm: { label: 'Chest', unit: 'cm' },
  arm_cm: { label: 'Arm, side not noted', unit: 'cm' },
  thigh_cm: { label: 'Thigh, side not noted', unit: 'cm' },
  arm_left_cm: { label: 'Left arm', unit: 'cm' },
  arm_right_cm: { label: 'Right arm', unit: 'cm' },
  thigh_left_cm: { label: 'Left thigh', unit: 'cm' },
  thigh_right_cm: { label: 'Right thigh', unit: 'cm' },
  calf_left_cm: { label: 'Left calf', unit: 'cm' },
  calf_right_cm: { label: 'Right calf', unit: 'cm' },
};

/** Anything outside this is a typing mistake. */
export const MEASURE_LIMITS: Record<Measure, [number, number]> = {
  weight_kg: [25, 350],
  waist_cm: [30, 250],
  chest_cm: [30, 250],
  arm_cm: [10, 100],
  thigh_cm: [20, 150],
  arm_left_cm: [10, 100],
  arm_right_cm: [10, 100],
  thigh_left_cm: [20, 150],
  thigh_right_cm: [20, 150],
  calf_left_cm: [15, 100],
  calf_right_cm: [15, 100],
};

export const HOW = {
  weight_kg: 'In the morning, after the toilet and before you eat.',
  waist_cm: 'Halfway between your lowest rib and the top of your hip bone, usually around the belly button. Keep the tape level and breathe out normally.',
  chest_cm: 'Around the chest at nipple height. Let your arms hang and breathe out normally.',
};

export const PAIR: Record<Pair, { one: string; many: string; how: string }> = {
  arm: {
    one: 'arm',
    many: 'Arms',
    how: 'The distance around your upper arm, halfway between shoulder and elbow. Let the arm hang loose.',
  },
  thigh: {
    one: 'thigh',
    many: 'Thighs',
    how: 'Around the thigh, halfway between hip bone and kneecap. Stand with your weight on both feet.',
  },
  calf: { one: 'calf', many: 'Calves', how: 'Around the thickest part of the lower leg. Stand with your weight on both feet.' },
};

export function describeGap({ size, cm, bigger }: Gap, pair: Pair): string {
  if (size === 'none') return 'Both sides are the same, as far as a tape measure can tell.';
  const gap = `Your ${bigger} ${PAIR[pair].one} is ${trim(cm)} cm bigger.`;
  if (size === 'small') return `${gap} A small gap like this is normal.`;
  return `${gap} That is a fairly big gap, so measure both again at the same spot. If one side swelled up quickly or hurts, show it to a doctor.`;
}

export function describeEntry(e: DiaryEntry): string {
  const parts: string[] = [];
  if (e.minutes === null) parts.push('Not finished');
  else parts.push(`${trim(e.minutes, 0)} min`);
  if (e.distance_km) parts.push(`${trim(e.distance_km, 2)} km`);
  if (e.source === 'workout') parts.push(`${e.set_count} ${e.set_count === 1 ? 'set' : 'sets'}`);
  const effort = EFFORTS.find((x) => x.value === e.effort);
  if (effort) parts.push(effort.label.toLowerCase());
  return parts.join(' · ');
}

export function describeSet(weightKg: number, reps: number, bodyweight: number): string {
  if (weightKg === 0) return `${reps} reps`;
  return `${bodyweight ? '+' : ''}${trim(weightKg, 2)} kg × ${reps}`;
}

export const QUALITY: Record<Quality, { label: string; icon: IconName; what: string }> = {
  strength: { label: 'Strength', icon: 'strength', what: 'How much you can lift for your size. Think of an ant: small, but it carries far more than itself.' },
  explosiveness: { label: 'Explosiveness', icon: 'explosiveness', what: 'How fast you can use your strength. Strength is the size of the firework, this is how quickly it goes off.' },
  speed: { label: 'Top speed', icon: 'speed', what: 'The fastest you can go, even for a second. The last number on the car’s speedometer.' },
  stamina: { label: 'Stamina', icon: 'stamina', what: 'How long you can go hard before you have to slow down. Like a phone running a heavy game.' },
  endurance: { label: 'Endurance', icon: 'endurance', what: 'How far you can go at an easy pace. The size of your fuel tank, not the speed of the car.' },
  calisthenics: { label: 'Calisthenics', icon: 'calisthenics', what: 'How well you move your own body. A strong monkey rather than a strong forklift.' },
  mobility: { label: 'Mobility', icon: 'mobility', what: 'How far your joints move while you are in control. Like a door that opens all the way without squeaking.' },
  flexibility: { label: 'Flexibility', icon: 'flexibility', what: 'How far your muscles let you stretch. Like a warm rubber band, not a cold one.' },
  neck: { label: 'Neck', icon: 'neck', what: 'A neck that doesn’t hurt and can hold your head up all day. Your head weighs about as much as a bowling ball.' },
  back: { label: 'Back', icon: 'spine', what: 'A back that doesn’t hurt and stays steady. It is the mast that every sail hangs on.' },
  joints: { label: 'Joints', icon: 'joints', what: 'Shoulders, elbows, wrists, hips, knees and ankles that don’t hurt. They are the hinges, so muscles are no use without them.' },
  energy: { label: 'Energy', icon: 'energy', what: 'How charged you feel. Training empties the battery, sleep and food fill it.' },
};

export const AREA_LABEL: Record<Area, string> = {
  neck: 'Neck',
  back: 'Back',
  shoulder: 'Shoulder',
  elbow: 'Elbow',
  wrist: 'Wrist',
  hip: 'Hip',
  knee: 'Knee',
  ankle: 'Ankle',
};

export const FOCUS_LABEL: Record<Focus, { label: string; why: string }> = {
  strength: { label: 'Strength', why: 'Build the engine first.' },
  power: { label: 'Speed and jumps', why: 'Teach the bigger engine to rev fast.' },
  engine: { label: 'Heart and lungs', why: 'Make the fuel tank bigger.' },
};

export function describeDose(dose: Dose): string {
  return 'minutes' in dose ? `${dose.minutes} min` : `${dose.sets} × ${dose.each}`;
}

/** A scored value with its unit. Times over a minute and a half read as minutes. */
export function describeResult(test: Test, value: number): string {
  if (test.unit === 'min') return `${formatPace(value)} min`;
  if (test.unit === 's' && value >= 90) return `${formatPace(value / 60)} min`;
  return `${trim(value, test.unit === '× bodyweight' ? 2 : 1)} ${test.unit}`;
}

import type { Effort, TrainingKind } from '@/lib/calories';
import type { DiaryEntry, Measure } from '@/lib/db';
import type { Per, Unit } from '@/lib/food';
import { trim } from '@/lib/numbers';
import type { RecordKind } from '@/lib/records';

export const KIND_LABEL: Record<TrainingKind, string> = {
  gym: 'Gym workout',
  home: 'Home workout',
  swim: 'Swim',
  run: 'Run',
  soccer: 'Soccer',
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
  arm_cm: { label: 'Arm', unit: 'cm' },
  thigh_cm: { label: 'Thigh', unit: 'cm' },
};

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

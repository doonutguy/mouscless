/**
 * What the app does with pain. It never names a cause. It only decides how
 * careful the plan should be, and when to say "let someone look at this".
 *
 * Pain is 0 to 10. Rehab studies often allow up to 5 while exercising
 * (the pain-monitoring model). This app has nobody watching, so it is stricter.
 */
import { addDays, daysBetween, type Day } from './dates.ts';

export const AREAS = ['neck', 'back', 'shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle'] as const;
export type Area = (typeof AREAS)[number];
export const JOINTS: readonly Area[] = ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle'];

export type CheckIn = {
  day: Day;
  /** 0 is empty, 10 is full. */
  energy: number;
  sleep_hours: number | null;
  /** Areas that didn't hurt are left out. */
  pains: Partial<Record<Area, number>>;
};

/** From here on, exercises that load the area are left out. Ours. */
export const PAIN_STOP = 4;
/** From here on, the area gets rest instead of care exercises. Ours. */
export const PAIN_HIGH = 7;

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
export const mean = (values: number[]) => sum(values) / values.length;

/** Areas that hurt too much to train today. */
export function sorePlaces(checkIn: CheckIn | null): Area[] {
  return AREAS.filter((a) => (checkIn?.pains[a] ?? 0) >= PAIN_STOP);
}

export type PainAdvice = 'high' | 'worse' | 'lasting';

/**
 * Whether it is time to see a doctor or physio about an area: it hurts a lot
 * now, it is clearly getting worse, or it is still there after three weeks.
 */
export function painAdvice(area: Area, checkIns: CheckIn[], now: Day): PainAdvice | null {
  const level = (c: CheckIn) => c.pains[area] ?? 0;
  const since = (days: number, until = 0) =>
    checkIns.filter((c) => {
      const age = daysBetween(c.day, now);
      return age >= until && age < days;
    });
  const recent = since(7);
  if (recent.length === 0) return null;
  const latest = recent.reduce((a, b) => (a.day > b.day ? a : b));
  if (level(latest) >= PAIN_HIGH) return 'high';
  const before = since(14, 7);
  if (recent.length >= 2 && before.length >= 2 && mean(recent.map(level)) >= mean(before.map(level)) + 2) return 'worse';
  if (level(latest) > 0) {
    // Walk back through the days it hurt. A week without any entry breaks the chain.
    const sore = checkIns.filter((c) => level(c) > 0 && c.day <= now).map((c) => c.day).sort().reverse();
    let oldest = sore[0];
    for (const day of sore) {
      const free = checkIns.some((c) => c.day > day && c.day < oldest && level(c) === 0);
      if (free || day < addDays(oldest, -7)) break;
      oldest = day;
    }
    if (daysBetween(oldest, now) >= 21) return 'lasting';
  }
  return null;
}

/**
 * Which days you trained, which were for resting, and what that adds up to.
 * A day without training is only a fact here. There are no streaks to lose,
 * because rest is part of the plan and a missed day should cost nothing.
 */
import type { TrainingKind } from './calories.ts';
import { addDays, daysBetween, weekOf, type Day } from './dates.ts';
import type { SessionKey } from './drills.ts';
import { planWeek, type PlanSettings } from './plan.ts';
import type { SignsAnswer } from './signs.ts';

/**
 * trained: any finished training. rest: nothing hard was planned. none: no
 * training. open: today, which isn't over. before: the diary had not begun.
 */
export type DayState = 'trained' | 'rest' | 'none' | 'open' | 'before';
export type DayMark = {
  day: Day;
  state: DayState;
  minutes: number;
  /** 1 to 4 for a trained day, by minutes. 0 for the others. */
  level: number;
  /** The daily armor, a desk break or loosening up. */
  loose: boolean;
};

export type History = {
  /** The first day with anything in the diary. Null for an empty one. */
  first: Day | null;
  entries: { day: Day; kind: TrainingKind; minutes: number | null }[];
  ticks: { day: Day; session: SessionKey; done: number }[];
  plan: PlanSettings | null;
  signs: SignsAnswer[];
};

/** Minutes where the next brighter shade begins. Ours. */
export const SHADES = [30, 60, 90];
const LOOSE: SessionKey[] = ['armor', 'desk', 'flow'];

const levelOf = (minutes: number) => 1 + SHADES.filter((m) => minutes >= m).length;

/** Hard training was waiting for a doctor, so nobody expected any. */
const waiting = (signs: SignsAnswer[], day: Day) => signs.some((s) => s.signs.length > 0 && s.day <= day && (s.cleared === null || day < s.cleared));

/** One mark for each day, oldest first. Rest days follow the plan as it is now, because older plans aren't kept. */
export function markDays({ first, entries, ticks, plan, signs }: History, from: Day, now: Day): DayMark[] {
  const minutes = new Map<Day, number>();
  for (const e of entries) if (e.minutes !== null) minutes.set(e.day, (minutes.get(e.day) ?? 0) + e.minutes);
  const done = ticks.filter((t) => t.done);
  const loose = new Set(done.filter((t) => LOOSE.includes(t.session)).map((t) => t.day));
  // A session ticked off without a workout has no minutes, but it was done.
  const ticked = new Set(done.filter((t) => !LOOSE.includes(t.session)).map((t) => t.day));
  const hard = new Set<Day>();
  if (plan) {
    for (let monday = weekOf(from)[0]; monday <= now; monday = addDays(monday, 7)) {
      for (const { day, session } of planWeek(plan, monday)) if (session && session !== 'flow') hard.add(day);
    }
  }
  return Array.from({ length: Math.max(0, daysBetween(from, now) + 1) }, (_, i) => {
    const day = addDays(from, i);
    const total = minutes.get(day) ?? 0;
    const trained = minutes.has(day) || ticked.has(day);
    const rest = plan !== null && day >= plan.start_day && (!hard.has(day) || waiting(signs, day));
    const state: DayState = trained ? 'trained' : first === null || day < first ? 'before' : rest ? 'rest' : day === now ? 'open' : 'none';
    return { day, state, minutes: total, level: trained ? levelOf(total) : 0, loose: loose.has(day) };
  });
}

export type DayCounts = { trained: number; rest: number; none: number; days: number; /** Trained days in a week, on average. Null in the first week. */ perWeek: number | null };

export function countDays(marks: DayMark[]): DayCounts {
  const count = (state: DayState) => marks.filter((m) => m.state === state).length;
  const [trained, rest, none] = [count('trained'), count('rest'), count('none')];
  const days = trained + rest + none;
  return { trained, rest, none, days, perWeek: days < 7 ? null : (trained / days) * 7 };
}

export type WeekSum = { week: Day; minutes: number; days: number };

/** Minutes and trained days of each week, from Monday to Sunday. */
export function sumWeeks(marks: DayMark[]): WeekSum[] {
  const weeks = new Map<Day, WeekSum>();
  for (const m of marks) {
    const week = weekOf(m.day)[0];
    const sum = weeks.get(week) ?? { week, minutes: 0, days: 0 };
    weeks.set(week, { week, minutes: sum.minutes + m.minutes, days: sum.days + (m.state === 'trained' ? 1 : 0) });
  }
  return [...weeks.values()];
}

export type KindSum = { kind: TrainingKind; minutes: number; times: number };

/** What the time went to, the most first. */
export function sumKinds(entries: History['entries'], from: Day, now: Day): KindSum[] {
  const kinds = new Map<TrainingKind, KindSum>();
  for (const e of entries) {
    if (e.minutes === null || e.day < from || e.day > now) continue;
    const sum = kinds.get(e.kind) ?? { kind: e.kind, minutes: 0, times: 0 };
    kinds.set(e.kind, { kind: e.kind, minutes: sum.minutes + e.minutes, times: sum.times + 1 });
  }
  return [...kinds.values()].sort((a, b) => b.minutes - a.minutes);
}

export type Point = { day: Day; value: number };
/** More days than this are a hedge, not a line. Ours. */
const MOST_DAYS = 45;

/** Many days become the average of each week, so a trend shows instead of the ups and downs. */
export function calmDown(points: Point[]): { points: Point[]; weekly: boolean } {
  if (points.length <= MOST_DAYS) return { points, weekly: false };
  const weeks = new Map<Day, number[]>();
  for (const p of points) {
    const week = weekOf(p.day)[0];
    weeks.set(week, [...(weeks.get(week) ?? []), p.value]);
  }
  return { points: [...weeks].map(([day, v]) => ({ day, value: v.reduce((a, b) => a + b, 0) / v.length })), weekly: true };
}

/** The Monday that a calendar of so many weeks begins with. */
export const calendarStart = (weeks: number, now: Day): Day => addDays(weekOf(now)[0], -7 * (weeks - 1));

/** The first square of each month that has room for its name, as a column of the calendar. */
export function monthNames(from: Day, weeks: number, room: number): { column: number; month: number }[] {
  const out: { column: number; month: number }[] = [];
  for (let column = 0; column < weeks; column++) {
    const month = Number(addDays(from, column * 7).slice(5, 7));
    const before = column === 0 ? null : Number(addDays(from, column * 7 - 7).slice(5, 7));
    if (month === before) continue;
    // A month with only a last week on the left edge would push the next name away.
    if (out.length > 0 && column - out[out.length - 1].column < room) out.pop();
    if (weeks - column >= Math.min(room, 2)) out.push({ column, month });
  }
  return out;
}

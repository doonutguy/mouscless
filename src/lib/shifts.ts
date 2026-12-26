/**
 * Work hours and the sleep around them. Everything is worked out on the phone
 * from the hours someone types in.
 *
 * What rests on research:
 * - Night workers slept more with 8 hours in bed planned, in the afternoon
 *   (Isherwood and others 2020, Cheng and others 2022) or soon after work
 *   (Barger and others 2024, where that did at least as well).
 * - Between night shifts, a middle way: late nights on days off (NIOSH).
 * - A nap before the first night (AASM 2025).
 * The exact minutes are ours.
 */
import { addDays, timeOn, weekOf, type Day } from './dates.ts';

/** From this day on, until the next entry starts. Minutes after midnight. An end at or before the start is the next morning. */
export type WorkHours = { from_day: Day; start_min: number; end_min: number; /** 0 is Monday. */ weekdays: number[] };

export type SleepSettings = {
  need_min: number;
  /** On a free day, minutes after midnight. */
  bed_min: number;
  /** Between waking up and the start of work. */
  ready_min: number;
  /** The trip home. 0 for someone who works at home. */
  home_min: number;
  /** Between two night shifts: sleep right after work, or just before the next one. */
  nights: 'before' | 'after';
};
export const USUAL_SLEEP: SleepSettings = { need_min: 480, bed_min: 23 * 60, ready_min: 75, home_min: 30, nights: 'before' };

/** Minutes from the midnight a day starts with. Negative is the day before. */
export type Span = { start: number; end: number };
export type Shift = Span & { night: boolean };

const DAY = 1440;
/** A shift that is still going at 4 is a night shift. */
const NIGHT = 4 * 60;
/** To wind down or change clothes, once home from work. */
const SETTLE = 30;
const NAP = 90;
/** Bedtime on days off between nights, halfway between night life and day life. */
const MIDDLE = 4 * 60;
/** Bedtime moves an hour a day, before nights and after them. */
const STEP = 60;

export type Schedule = { work: WorkHours[]; sleep: SleepSettings };

/** From the end of work until ready for bed or training. */
const afterWork = (s: Schedule) => s.sleep.home_min + SETTLE;

function shiftStarting(work: WorkHours[], day: Day): Span | null {
  const now = work.filter((w) => w.from_day <= day).sort((a, b) => (a.from_day < b.from_day ? 1 : -1))[0];
  if (!now?.weekdays.includes(weekOf(day).indexOf(day))) return null;
  return { start: now.start_min, end: now.end_min + (now.end_min <= now.start_min ? DAY : 0) };
}

/**
 * The work inside one diary day. A night shift belongs to the day it ends on,
 * because most of that waking day is on that date.
 */
export function workOn({ work }: Schedule, day: Day): Shift[] {
  const shifts: Shift[] = [];
  const before = shiftStarting(work, addDays(day, -1));
  if (before && before.end > DAY + NIGHT) shifts.push({ start: before.start - DAY, end: before.end - DAY, night: true });
  const own = shiftStarting(work, day);
  if (own && own.end <= DAY + NIGHT) shifts.push({ ...own, night: own.start < NIGHT });
  return shifts;
}

export const nightOn = (s: Schedule, day: Day): Shift | null => workOn(s, day).find((w) => w.night) ?? null;

/** Days to the nearest night shift in one direction, or null when it is more than a week away. */
function daysToNight(s: Schedule, day: Day, step: 1 | -1): number | null {
  for (let n = 1; n <= 7; n++) if (nightOn(s, addDays(day, n * step))) return n;
  return null;
}

export type Sleep = Span & { nap: boolean };

/** The sleep this diary day begins with. */
export function sleepBefore(s: Schedule, day: Day): Sleep {
  const { need_min: need, bed_min, ready_min: ready, nights } = s.sleep;
  const yesterday = workOn(s, addDays(day, -1));
  const free = yesterday.length > 0 ? Math.max(...yesterday.map((w) => w.end)) - DAY + afterWork(s) : -Infinity;
  const night = nightOn(s, day);
  if (night) {
    const up = night.start - ready;
    if (!yesterday.some((w) => w.night)) return { start: Math.min(up, Math.max(up - NAP, free)), end: up, nap: true };
    const length = Math.max(0, Math.min(need, up - free));
    return nights === 'before' ? { start: up - length, end: up, nap: false } : { start: free, end: free + length, nap: false };
  }

  const usual = bed_min < DAY / 2 ? bed_min : bed_min - DAY;
  const since = daysToNight(s, day, -1);
  const until = daysToNight(s, day, 1);
  let bed = usual;
  if (since !== null && until !== null && since + until <= 4) bed = Math.max(bed, MIDDLE);
  else {
    if (since !== null) bed = Math.max(bed, MIDDLE - STEP * (since - 1));
    if (until !== null && until <= 3) bed = Math.max(bed, Math.min(MIDDLE, usual + STEP * (4 - until)));
  }
  const first = workOn(s, day)[0];
  const up = first ? first.start - ready : Infinity;
  bed = Math.max(free, Math.min(bed, up - need));
  return { start: bed, end: Math.max(bed, Math.min(bed + need, up)), nap: false };
}

/** After the last night shift, a short sleep to reach the evening. */
export function napAfterNights(s: Schedule, day: Day): Span | null {
  const night = nightOn(s, day);
  if (!night || nightOn(s, addDays(day, 1))) return null;
  const start = night.end + afterWork(s);
  const later = workOn(s, day).find((w) => !w.night);
  const end = Math.min(start + 2 * NAP, later ? later.start - s.sleep.ready_min : Infinity);
  return end - start >= 20 ? { start, end } : null;
}

/** A diary day begins in the middle of the sleep before it, so going to bed early or late doesn't matter. */
export function dayTurn(s: Schedule, day: Day): number {
  const { start, end } = sleepBefore(s, day);
  return (start + end) / 2;
}

/** Sleep that ends in this window counts for the day. It runs from the middle of one waking day to the middle of the next. */
export function sleepWindow(s: Schedule, day: Day): { from: Date; to: Date } {
  const middle = (d: Day) => timeOn(d, (sleepBefore(s, addDays(d, -1)).end - DAY + sleepBefore(s, d).start) / 2);
  return { from: middle(day), to: middle(addDays(day, 1)) };
}

/** Hard training needs time to wear off before bed. */
const CALM = 120;
const WAKE_UP = 60;

export type TrainTime = Span & { when: 'before' | 'after' | 'free' };

/** The best stretch of the day to train in, or null when work and sleep leave no room. */
export function trainTime(s: Schedule, day: Day): TrainTime | null {
  const from = sleepBefore(s, day).end + WAKE_UP;
  const until = sleepBefore(s, addDays(day, 1)).start + DAY - CALM;
  const shifts = workOn(s, day);
  if (shifts.length === 0) return until - from >= 45 ? { start: from, end: until, when: 'free' } : null;
  const nap = napAfterNights(s, day);
  const before = { start: from, end: shifts[0].start - s.sleep.ready_min / 2, when: 'before' as const };
  const after = { start: nap ? nap.end + WAKE_UP : shifts.at(-1)!.end + afterWork(s), end: until, when: 'after' as const };
  const long = (t: Span) => t.end - t.start;
  // Fresh legs first: performance drops with every hour awake.
  if (long(before) >= 75) return before;
  if (long(after) >= 45) return after;
  return long(before) >= 45 ? before : null;
}

/** One coffee needs about 9 hours before it stops costing sleep (Gardiner and others 2023). */
export function lastCoffee(s: Schedule, day: Day): number | null {
  const next = sleepBefore(s, addDays(day, 1));
  return next.nap ? null : next.start + DAY - 9 * 60;
}

export type DayPlan = {
  day: Day;
  sleep: Sleep;
  work: Shift[];
  nap: Span | null;
  train: TrainTime | null;
  coffee: number | null;
  /** The sleep after this day, in minutes from this day's midnight. */
  next: Sleep;
  /** The first night shift after days without one, or the first day without one after nights. */
  change: 'first night' | 'last night' | null;
};

export function planDay(s: Schedule, day: Day): DayPlan {
  const next = sleepBefore(s, addDays(day, 1));
  const night = nightOn(s, day);
  return {
    day,
    sleep: sleepBefore(s, day),
    work: workOn(s, day),
    nap: napAfterNights(s, day),
    train: trainTime(s, day),
    coffee: lastCoffee(s, day),
    next: { ...next, start: next.start + DAY, end: next.end + DAY },
    change: night && !nightOn(s, addDays(day, -1)) ? 'first night' : night && !nightOn(s, addDays(day, 1)) ? 'last night' : null,
  };
}

/** 07:05, also for minutes before or after the day itself. */
export function clock(minutes: number): string {
  const m = ((Math.round(minutes) % DAY) + DAY) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Reads 22:00, 22.00, 2200, 7 or 7:30. */
export function parseClock(text: string): number | null {
  const m = /^(\d{1,2})(?:[:.]?([0-5]\d))?$/.exec(text.trim());
  if (!m) return null;
  const minutes = Number(m[1]) * 60 + Number(m[2] ?? 0);
  return minutes < DAY ? minutes : null;
}

/** The day for the daily report. */
export function shiftWords(s: Schedule, day: Day): string[] {
  const { work, train, next } = planDay(s, day);
  const text = ({ start, end }: Span) => `${clock(start)} to ${clock(end)}`;
  return [
    work.length > 0 ? `Work: ${work.map((w) => `${text(w)}${w.night ? ' (night shift)' : ''}`).join(' and ')}` : 'Work: none',
    ...(train ? [`Best time to train: ${text(train)}`] : []),
    `Planned sleep after this day: ${text(next)}`,
  ];
}

// How sleep is going

export type Night = { day: Day; hours: number };

const mean = (nights: Night[]) => nights.reduce((sum, n) => sum + n.hours, 0) / nights.length;

export type SleepCare = {
  last: number | null;
  week: number | null;
  month: number | null;
  /** Why training should be lighter today. The limits are ours. */
  tired: ('short' | 'week' | 'first night')[];
};

export function sleepCare(nights: Night[], day: Day, schedule: Schedule | null): SleepCare {
  const since = (days: number) => nights.filter((n) => n.day <= day && n.day > addDays(day, -days));
  const last = nights.find((n) => n.day === day)?.hours ?? null;
  const week = since(7);
  const month = since(28);
  const weekMean = week.length >= 4 ? mean(week) : null;
  const tired: SleepCare['tired'] = [];
  // On a first night the last sleep is only a nap, and that has its own reason.
  const first = schedule !== null && planDay(schedule, day).change === 'first night';
  if (first) tired.push('first night');
  else if (last !== null && last < 5) tired.push('short');
  if (weekMean !== null && weekMean < 6) tired.push('week');
  return { last, week: weekMean, month: month.length >= 14 ? mean(month) : null, tired };
}

// Reminders

export type ReminderSettings = {
  up: boolean;
  train: boolean;
  coffee: boolean;
  bed: boolean;
  /** Minutes between two at work, or 0 for none. */
  stand_min: number;
  /** Shorter words and a banner on top of other apps. */
  strict: boolean;
};
export const NO_REMINDERS: ReminderSettings = { up: false, train: false, coffee: false, bed: false, stand_min: 0, strict: false };
export const GENTLE: ReminderSettings = { ...NO_REMINDERS, coffee: true, bed: true };
export const SERGEANT: ReminderSettings = { up: true, train: true, coffee: true, bed: true, stand_min: 30, strict: true };
export const anyReminder = (r: ReminderSettings) => r.up || r.train || r.coffee || r.bed || r.stand_min > 0;

export type Reminder = { at: Date; kind: 'up' | 'train' | 'coffee' | 'bed' | 'lights' | 'stand' };

/** `trainDays` are the days with training that isn't done yet. Nothing ever rings during planned sleep. */
export function remindersFor(s: Schedule, want: ReminderSettings, days: Day[], trainDays: Day[], now: Date): Reminder[] {
  const list: Reminder[] = [];
  for (const day of days) {
    const plan = planDay(s, day);
    const add = (minutes: number, kind: Reminder['kind']) => {
      const asleep = [plan.sleep, plan.nap, plan.next].some((x) => x && minutes > x.start && minutes < x.end);
      if (!asleep) list.push({ at: timeOn(day, minutes), kind });
    };
    if (want.up) add(plan.sleep.end, 'up');
    if (want.train && plan.train && trainDays.includes(day)) add(plan.train.start, 'train');
    if (want.coffee && plan.coffee !== null && plan.coffee > plan.sleep.end) add(plan.coffee - 15, 'coffee');
    if (want.stand_min > 0) {
      for (const w of plan.work) for (let t = w.start + want.stand_min; t < w.end - 15; t += want.stand_min) add(t, 'stand');
    }
    if (want.bed) add(plan.next.start - 45, 'bed');
    if (want.bed && want.strict) add(plan.next.start, 'lights');
  }
  return list.filter((r) => r.at > now).sort((a, b) => a.at.getTime() - b.at.getTime());
}

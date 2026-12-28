/**
 * Work hours and the sleep around them. Everything is worked out on the phone
 * from the hours someone types in.
 *
 * What rests on research:
 * - Night workers slept more with 8 hours in bed planned, in the afternoon
 *   (Isherwood and others 2020, Cheng and others 2022) or soon after work
 *   (Barger and others 2024, where that did at least as well).
 * - Between night shifts, a middle way: late nights on days off (NIOSH).
 * - A nap before the first night (AASM 2026).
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
  /** False for someone whose naps turn into hours. The plan then uses longer sleeps only. */
  naps: boolean;
};
export const USUAL_SLEEP: SleepSettings = { need_min: 480, bed_min: 23 * 60, ready_min: 75, home_min: 30, nights: 'before', naps: true };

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
/** Without naps the first night needs a much later sleep before it, so bedtime moves faster and starts sooner. */
const BIG_STEP = 120;
const BIG_STEP_DAYS = 4;
/** Without naps: up this long before the first night shift. */
const UP_BEFORE_NIGHT = 5 * 60;
const LONGEST_AWAKE = 17 * 60;

/** Something that comes back on certain days and takes time: a side job, a call. */
export type Block = {
  id: number;
  name: string;
  minutes: number;
  /** Minutes after midnight, or null when any time is fine. */
  start_min: number | null;
  weekdays: number[];
  /** Training and reminders move around it. */
  protected: boolean;
};

export type Schedule = { work: WorkHours[]; sleep: SleepSettings; blocks?: Block[] };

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

/** Days before the first night shift on which sleep begins to move. */
const lead = (s: Schedule) => (s.sleep.naps ? 3 : BIG_STEP_DAYS);

/**
 * The first night shift, once it is close enough to act on: from the last day
 * before sleep begins to move. Null before that, and for someone who already
 * works nights.
 */
export function nightAhead(s: Schedule, day: Day): Day | null {
  if ([0, 1, 2, 3, 4].some((n) => nightOn(s, addDays(day, -n)))) return null;
  const until = daysToNight(s, day, 1);
  return until !== null && until <= lead(s) + 1 ? addDays(day, until) : null;
}

/** Nights are part of life right now: just worked, or close enough to prepare for. */
export const nightsNear = (s: Schedule, day: Day): boolean =>
  nightAhead(s, day) !== null || [0, 1, 2, 3, 4].some((n) => nightOn(s, addDays(day, -n)));

/** Other hours that start within 3 days, when they differ from the ones now. */
export function hoursAhead(s: Schedule, day: Day): WorkHours | null {
  const sorted = [...s.work].sort((a, b) => (a.from_day < b.from_day ? -1 : 1));
  const now = sorted.findLast((w) => w.from_day <= day);
  const next = sorted.find((w) => w.from_day > day && w.from_day <= addDays(day, 3));
  if (!now || !next) return null;
  const same = (['start_min', 'end_min'] as const).every((k) => now[k] === next[k]) || (now.weekdays.length === 0 && next.weekdays.length === 0);
  return same ? null : next;
}

/** Without naps, the first night begins with no sleep of its own: start and end are the same. */
export type Sleep = Span & { nap: boolean };

/** The sleep this diary day begins with. */
export function sleepBefore(s: Schedule, day: Day): Sleep {
  const { need_min: need, bed_min, ready_min: ready, nights, naps } = s.sleep;
  const yesterday = workOn(s, addDays(day, -1));
  const free = yesterday.length > 0 ? Math.max(...yesterday.map((w) => w.end)) - DAY + afterWork(s) : -Infinity;
  const night = nightOn(s, day);
  if (night) {
    const up = night.start - ready;
    if (!yesterday.some((w) => w.night)) return !naps ? { start: night.start, end: night.start, nap: false } : { start: Math.min(up, Math.max(up - NAP, free)), end: up, nap: true };
    if (!naps && !nightOn(s, addDays(day, -2))) {
      // The first night came without a nap, so this sleep can't wait until the afternoon.
      const bed = Math.min(up, Math.max(free, Math.min(up - need, sleepBefore(s, addDays(day, -2)).end - 2 * DAY + LONGEST_AWAKE)));
      return { start: bed, end: Math.min(up, bed + need + 60), nap: false };
    }
    const length = Math.max(0, Math.min(need, up - free));
    return nights === 'before' ? { start: up - length, end: up, nap: false } : { start: free, end: free + length, nap: false };
  }

  const usual = bed_min < DAY / 2 ? bed_min : bed_min - DAY;
  const since = daysToNight(s, day, -1);
  const until = daysToNight(s, day, 1);
  let bed = usual;
  if (!naps) {
    // Two sleeps can't be squeezed in around a change, so each one goes later until it reaches the first shift.
    const latest = until === null ? Infinity : nightOn(s, addDays(day, until))!.start + DAY - UP_BEFORE_NIGHT - need;
    const short = since !== null && until !== null && since + until <= 4;
    if (since !== null) bed = Math.max(bed, MIDDLE + BIG_STEP + (short ? BIG_STEP : -STEP) * (since - 1));
    if (!short && until !== null && until <= BIG_STEP_DAYS) bed = Math.max(bed, usual + BIG_STEP * (BIG_STEP_DAYS + 1 - until));
    if (until !== null) bed = Math.max(usual, Math.min(bed, latest));
  } else if (since !== null && until !== null && since + until <= 4) bed = Math.max(bed, MIDDLE);
  else {
    if (since !== null) bed = Math.max(bed, MIDDLE - STEP * (since - 1));
    if (until !== null && until <= 3) bed = Math.max(bed, Math.min(MIDDLE, usual + STEP * (4 - until)));
  }
  const first = workOn(s, day)[0];
  const up = first ? first.start - ready : Infinity;
  bed = Math.max(free, Math.min(bed, up - need));
  return { start: bed, end: Math.max(bed, Math.min(bed + need, up)), nap: false };
}

/** After the last night shift, a short sleep to reach the evening. Longer for someone who can't keep it short. */
export function napAfterNights(s: Schedule, day: Day): Span | null {
  const night = nightOn(s, day);
  if (!night || nightOn(s, addDays(day, 1))) return null;
  const start = night.end + afterWork(s);
  const later = workOn(s, day).find((w) => !w.night);
  const end = Math.min(start + (s.sleep.naps ? 2 * NAP : s.sleep.need_min - 120), later ? later.start - s.sleep.ready_min : Infinity);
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

const length = (t: Span) => t.end - t.start;

/** Easy training can go on until 2 hours before bed. */
const CALM = 120;
/** Hard training should end 4 hours before it (Leota and others 2025). Advice, because nobody tested night workers. */
const CALM_HARD = 240;
const WAKE_UP = 60;

export type TrainTime = Span & { when: 'before' | 'after' | 'free' };

/** The best stretch of the day to train in, or null when work and sleep leave no room. Blocks come later, in planDay. */
function trainWindow(s: Schedule, day: Day): TrainTime | null {
  const from = sleepBefore(s, day).end + WAKE_UP;
  const next = sleepBefore(s, addDays(day, 1));
  const until = next.start + DAY - (length(next) > 0 ? CALM : SETTLE);
  const shifts = workOn(s, day);
  if (shifts.length === 0) return until - from >= 45 ? { start: from, end: until, when: 'free' } : null;
  const nap = napAfterNights(s, day);
  const before = { start: from, end: shifts[0].start - Math.ceil(s.sleep.ready_min / 30) * 15, when: 'before' as const };
  const after = { start: nap ? nap.end + WAKE_UP : shifts.at(-1)!.end + afterWork(s), end: until, when: 'after' as const };
  // Fresh legs first: performance drops with every hour awake.
  if (length(before) >= 75) return before;
  if (length(after) >= 45) return after;
  return length(before) >= 45 ? before : null;
}

/** One coffee needs about 9 hours before it stops costing sleep (Gardiner and others 2023). */
export function lastCoffee(s: Schedule, day: Day): number | null {
  const next = sleepBefore(s, addDays(day, 1));
  return next.nap || length(next) === 0 ? null : next.start + DAY - 9 * 60;
}

/** A block with its time on one day. Null when nothing is left for it. */
export type Placed = { block: Block; at: Span | null };

/** Part of the training window that other blocks stay out of. */
const TRAINING = 90;
/** Around sleep, to get up and to wind down. */
const EDGE = 15;
/** Less than this is not worth starting a block for. */
const LEAST = 30;

const cut = (spans: Span[], out: Span): Span[] =>
  spans.flatMap((x) => [{ start: x.start, end: Math.min(x.end, out.start) }, { start: Math.max(x.start, out.end), end: x.end }].filter((y) => y.end > y.start));

/** The spot nearest to the wished time, or the first one. A block that is too long gets the biggest gap left. */
function fit(block: Block, gaps: Span[], awake: Span): Span | null {
  const middle = (awake.start + awake.end) / 2;
  const wish = block.start_min === null ? null : [-DAY, 0, DAY].map((d) => block.start_min! + d).sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0];
  const spots = gaps
    .filter((g) => length(g) >= block.minutes)
    .map((g) => (wish === null ? g.start : Math.max(g.start, Math.min(wish, g.end - block.minutes))));
  if (spots.length > 0) {
    const start = spots.reduce((a, b) => (Math.abs(b - (wish ?? awake.start)) < Math.abs(a - (wish ?? awake.start)) ? b : a));
    return { start, end: start + block.minutes };
  }
  const biggest = gaps.reduce<Span | null>((a, b) => (a && length(a) >= length(b) ? a : b), null);
  return biggest && length(biggest) >= LEAST ? biggest : null;
}

export type DayPlan = {
  day: Day;
  sleep: Sleep;
  work: Shift[];
  nap: Span | null;
  train: TrainTime | null;
  /** When the hard part of training should be over. Null when any training that fits is fine. */
  hardUntil: number | null;
  coffee: number | null;
  /** The first real sleep after this day begins, in minutes from this day's midnight. */
  next: Sleep;
  /** When this diary day's waking hours end: at `next`, or at the first night shift. */
  until: number;
  blocks: Placed[];
  /** The first night shift after days without one, or the first day without one after nights. */
  change: 'first night' | 'last night' | null;
};

/** Sleep and work are fixed. Protected blocks come first, then training, then the other blocks. */
export function planDay(s: Schedule, day: Day): DayPlan {
  const sleep = sleepBefore(s, day);
  const work = workOn(s, day);
  const nap = napAfterNights(s, day);
  const tomorrow = sleepBefore(s, addDays(day, 1));
  const until = tomorrow.start + DAY;
  const skip = length(tomorrow) > 0 ? 1 : 2;
  const next = skip === 1 ? tomorrow : sleepBefore(s, addDays(day, 2));

  const awake = { start: sleep.end + EDGE, end: until - EDGE };
  let gaps = [awake].filter((x) => length(x) > 0);
  for (const w of work) gaps = cut(gaps, { start: w.start - s.sleep.home_min, end: w.end + s.sleep.home_min });
  if (nap) gaps = cut(gaps, nap);

  const today = (s.blocks ?? []).filter((b) => b.weekdays.includes(weekOf(day).indexOf(day)));
  const blocks: Placed[] = [];
  const place = (list: Block[]) => {
    for (const block of list) {
      const at = fit(block, gaps, awake);
      if (at) gaps = cut(gaps, at);
      blocks.push({ block, at });
    }
  };
  place(today.filter((b) => b.protected));
  const window = trainWindow(s, day);
  let pieces: Span[] = window ? [window] : [];
  for (const b of blocks) if (b.at) pieces = cut(pieces, b.at);
  const best = pieces.find((x) => length(x) >= 75) ?? pieces.reduce<Span | null>((a, b) => (a && length(a) >= length(b) ? a : b), null);
  let train = window && best && length(best) >= 45 ? { ...window, ...best } : null;
  if (train) gaps = cut(gaps, { start: train.start, end: Math.min(train.end, train.start + TRAINING) });
  place(today.filter((b) => !b.protected));
  // Shown up to where the next block begins.
  for (const { at } of blocks) if (train && at && at.start > train.start) train = { ...train, end: Math.min(train.end, at.start) };

  const hardUntil = next.start + skip * DAY - CALM_HARD;
  const night = work.some((w) => w.night);
  return {
    day,
    sleep,
    work,
    nap,
    train,
    hardUntil: train && train.end > hardUntil ? hardUntil : null,
    coffee: lastCoffee(s, day),
    next: { ...next, start: next.start + skip * DAY, end: next.end + skip * DAY },
    until,
    blocks,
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

/** What the training plan says about one day. `most` is the longest session someone wants, or null without a limit. */
export type Training = { rest: boolean; most: number | null };

/** For someone who set no limit. Ours. */
const USUAL_SESSION = 60;

/**
 * One start time inside the training window. Before work and on free days
 * that is an hour into it, so two hours after waking up: breakfast is down and
 * the body is warm. After work it is right away, because bed comes closer. It
 * ends in time for hard training, when the window allows that. Ours.
 */
export function suggestTraining({ train, hardUntil }: Pick<DayPlan, 'train' | 'hardUntil'>, most: number | null): Span | null {
  if (!train) return null;
  const minutes = Math.min(most ?? USUAL_SESSION, length(train));
  const wish = train.when === 'after' ? train.start : Math.ceil((train.start + 60) / 15) * 15;
  const latest = Math.min(train.end, hardUntil ?? Infinity) - minutes;
  const start = Math.max(train.start, Math.min(wish, latest));
  return { start, end: start + minutes };
}

/** The suggestion first, so the window never reads like the length of the session. */
export function trainWords(plan: DayPlan, { most }: Training): { best: string; window: string } | null {
  const best = suggestTraining(plan, most);
  if (!best || !plan.train) return null;
  return { best: `${length(best)} min at ${clock(best.start)}`, window: `${clock(plan.train.start)} to ${clock(plan.train.end)}` };
}

/**
 * A day in the order it happens: work, short sleep, training, and then the
 * sleep after it. `training` is null while training waits for a doctor.
 */
export function dayInOrder(plan: DayPlan, training: Training | null): { at: number; text: string; sleep: boolean }[] {
  const text = ({ start, end }: Span) => `${clock(start)} to ${clock(end)}`;
  const { train, next, nap, until } = plan;
  const steps = plan.work.map((w) => ({ at: w.start, text: `Work ${text(w)}`, sleep: false }));
  if (nap) steps.push({ at: nap.start, text: `Short sleep ${text(nap)}`, sleep: true });
  if (training?.rest) steps.push({ at: train?.start ?? plan.sleep.end, text: 'No training planned', sleep: false });
  else if (training) {
    const words = trainWords(plan, training);
    steps.push({ at: train?.start ?? plan.sleep.end, text: words ? `Train ${words.best} (window ${words.window})` : 'No room to train', sleep: false });
  }
  // Without naps, the first night shift comes before the next sleep, and is listed on the day after.
  if (until < next.start) steps.push({ at: until, text: `First night shift at ${clock(until)}`, sleep: false });
  else steps.push({ at: next.start, text: next.nap ? `Nap ${text(next)}, before work` : `Then sleep ${text(next)}`, sleep: true });
  return steps.sort((a, b) => a.at - b.at);
}

/** The day for the daily report. */
export function shiftWords(s: Schedule, day: Day): string[] {
  const { work, train, next } = planDay(s, day);
  const text = ({ start, end }: Span) => `${clock(start)} to ${clock(end)}`;
  return [
    work.length > 0 ? `Work: ${work.map((w) => `${text(w)}${w.night ? ' (night shift)' : ''}`).join(' and ')}` : 'Work: none',
    ...(train ? [`Time window for one training session: ${text(train)}`] : []),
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
  /** Protected blocks. */
  blocks: boolean;
  /** Halfway through work. */
  desk: boolean;
  /** Shorter words and a banner on top of other apps. */
  strict: boolean;
};
export const NO_REMINDERS: ReminderSettings = { up: false, train: false, coffee: false, bed: false, blocks: false, desk: false, strict: false };
export const GENTLE: ReminderSettings = { ...NO_REMINDERS, coffee: true, bed: true, blocks: true };
export const SERGEANT: ReminderSettings = { up: true, train: true, coffee: true, bed: true, blocks: true, desk: true, strict: true };
export const anyReminder = (r: ReminderSettings) => r.up || r.train || r.coffee || r.bed || r.blocks || r.desk;

export type Reminder = { at: Date; kind: 'up' | 'train' | 'coffee' | 'bed' | 'desk' | 'block'; /** The block's own name. */ name?: string };

/** More than this and people stop looking. Ours. */
export const MOST_A_DAY = 3;

/**
 * At most three for each waking day, the most useful ones first: bedtime,
 * training, protected time. On a night shift the last coffee comes before the
 * desk break, because sleep by day is lighter. The order is ours.
 *
 * `trainDays` are the days with training in the plan, `done` those where it is
 * behind them. A done day keeps its place, so finishing training doesn't bring
 * another reminder instead. Nothing ever rings during planned sleep or
 * protected time.
 */
export function remindersFor(s: Schedule, want: ReminderSettings, days: Day[], trainDays: Day[], now: Date, most: number | null = null, done: Day[] = []): Reminder[] {
  const list: Reminder[] = [];
  for (const day of days) {
    const plan = planDay(s, day);
    const own = plan.blocks.flatMap((b) => (b.block.protected && b.at ? [{ ...b.at, name: b.block.name }] : []));
    const picked: Reminder[] = [];
    const add = (wanted: number, kind: Reminder['kind'], name?: string) => {
      const during = own.find((x) => wanted > x.start && wanted < x.end);
      const minutes = during ? during.end : wanted;
      const asleep = [plan.sleep, plan.nap, plan.next].some((x) => x && minutes > x.start && minutes < x.end);
      if (!asleep && picked.length < MOST_A_DAY) picked.push({ at: timeOn(day, minutes), kind, ...(name ? { name } : {}) });
    };
    const coffee = () => {
      if (want.coffee && plan.coffee !== null && plan.coffee > plan.sleep.end) add(plan.coffee - 15, 'coffee');
    };
    // Before a first night without a nap, bed comes a day later.
    if (want.bed && plan.next.start === plan.until) add(plan.next.start - 45, 'bed');
    const training = suggestTraining(plan, most);
    if (want.train && training && trainDays.includes(day)) add(training.start, 'train');
    if (want.blocks) for (const b of own) add(b.start - 5, 'block', b.name);
    const night = plan.work.some((w) => w.night);
    if (night) coffee();
    if (want.desk && plan.work.length > 0) {
      const longest = plan.work.reduce((a, b) => (length(b) > length(a) ? b : a));
      const middle = (longest.start + longest.end) / 2;
      // Two close together feel like nagging, so this one comes an hour after the other.
      const apart = (r: Reminder) => (r.at.getTime() - timeOn(day, middle).getTime()) / 60_000;
      const near = picked.map(apart).filter((m) => Math.abs(m) < 45);
      add(near.length > 0 ? middle + Math.max(...near) + 60 : middle, 'desk');
    }
    if (!night) coffee();
    if (want.up && length(plan.sleep) > 0) add(plan.sleep.end, 'up');
    list.push(...picked.filter((r) => r.kind !== 'train' || !done.includes(day)));
  }
  return list.filter((r) => r.at > now).sort((a, b) => a.at.getTime() - b.at.getTime());
}

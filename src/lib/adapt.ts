/**
 * The weekly review: looks back at what really happened and changes the plan a
 * little. PROOF names the papers behind each rule. The exact numbers (how often
 * is often, how many weeks) are our own choice. Pain always makes the plan
 * gentler, never harder, and nothing changes while hard training waits for a
 * doctor.
 */
import { addDays, daysBetween, weekOf, type Day } from './dates.ts';
import type { TrainingKind } from './calories.ts';
import { DRILLS, type SessionKey } from './drills.ts';
import { GENTLE_AREAS } from './gentle.ts';
import { AT_HOME } from './home.ts';
import { EXERCISES } from './library/index.ts';
import { toDrill, type Reason } from './library/swap.ts';
import { PAIN_STOP, type Area, type CheckIn } from './pain.ts';
import type { SourceId } from './papers/sources.ts';
import { DAY_COUNTS, isDone, planWeek, weekInfo, type PlanSettings } from './plan.ts';
import { estimatedMax } from './records.ts';

export const CHANGE_KINDS = ['spare', 'gentle', 'lighter', 'build', 'gear', 'like', 'more', 'days'] as const;
/**
 * spare: another exercise because this one hurts. gentle: go easy on a spot.
 * lighter: an easy week. build: an easier version with an extra set, to grow
 * into the hard one. gear: one that needs no equipment you lack. like: one you
 * keep choosing. more: an extra set. days: fewer training days.
 */
export type ChangeKind = (typeof CHANGE_KINDS)[number];
export type ChangeState = 'on' | 'off' | 'asked';

export type PlanChange = {
  /** The Monday it starts. */
  week: Day;
  kind: ChangeKind;
  /** An exercise, a body area, or for "days" the new number. */
  what: string;
  /** The exercise that takes its place. */
  to_id: string | null;
  /** Last day it counts. Null: until you undo it. */
  until: Day | null;
  /** What the review counted: times swapped, days with pain, and so on. */
  seen: number;
  state: ChangeState;
};

export type ReviewSwap = { day: Day; session: SessionKey; from_id: string; to_id: string; reason: Reason };
export type ReviewSet = { workout_id: number; day: Day; name: string; bodyweight: number; weight_kg: number; reps: number };
export type ReviewInput = {
  /** The Monday the changes start. Everything before it is looked at. */
  week: Day;
  plan: PlanSettings;
  swaps: ReviewSwap[];
  sets: ReviewSet[];
  checkIns: CheckIn[];
  ticks: { day: Day; session: SessionKey; done: number }[];
  diary: { day: Day; kind: TrainingKind; minutes: number | null }[];
  /** Everything earlier reviews changed. */
  before: PlanChange[];
};

/** Weeks a change lasts before the usual exercise gets another chance. */
const WEEKS = 4;
/** Small steps: more changes at once and nobody knows what helped. */
export const MOST_CHANGES = 3;
export const LOOK_BACK = 28;
const LIFT_LOOK_BACK = 56;
/** You said no, so it stays away for a while. */
const QUIET = 56;

/** Empty where there is no study to point at, only careful common sense. */
export const PROOF: Record<ChangeKind, SourceId[]> = {
  spare: [],
  gentle: [],
  lighter: ['feeling', 'deload'],
  build: ['pulldown', 'volume'],
  gear: [],
  like: ['variety', 'motivation'],
  // More sets help in general. That they get a stuck lift moving is our guess, and the card says so.
  more: ['volume'],
  days: ['keep', 'shorttime'],
};

const mean = (list: number[]) => (list.length === 0 ? null : list.reduce((a, b) => a + b, 0) / list.length);

/** Changes that count on a day. Something you were asked about counts only after a yes. */
export const activeOn = (changes: PlanChange[], day: Day): PlanChange[] =>
  changes.filter((c) => c.state === 'on' && c.week <= day && (c.until === null || day <= c.until));

/** The plan with the spots added that a review goes easy on. */
export function withChanges(plan: PlanSettings, changes: PlanChange[]): PlanSettings {
  const spots = changes.filter((c) => c.kind === 'gentle').map((c) => c.what as Area);
  return spots.length === 0 ? plan : { ...plan, easyOn: [...new Set([...plan.easyOn, ...spots])] };
}

/** Enough days lived with the plan to say something about it. */
export const canReview = (plan: PlanSettings, week: Day) => daysBetween(plan.start_day, week) >= 14;

export function review(input: ReviewInput): PlanChange[] {
  const { week, plan, before } = input;
  if (!canReview(plan, week)) return [];
  const until = addDays(week, WEEKS * 7 - 1);
  const free = (kind: ChangeKind, what: string) =>
    !before.some(
      (c) =>
        c.kind === kind &&
        c.what === what &&
        // Already running or asked, or turned down not long ago.
        ((c.state === 'on' && (c.until === null || c.until >= week)) || (c.state !== 'on' && daysBetween(c.week, week) < QUIET)),
    );
  const checkIns = input.checkIns.filter((c) => c.day < week && c.day >= addDays(week, -14));
  const found = [
    ...soreSpots(checkIns, plan).map(([area, seen]) => ({ kind: 'gentle' as const, what: area as string, to_id: null, until, seen })),
    ...swapped(input).map((s) => ({ ...s, until: s.kind === 'gear' || s.kind === 'like' ? null : until })),
    ...lowEnergy(checkIns, input).map((seen) => ({ kind: 'lighter' as const, what: 'week', to_id: null, until: addDays(week, 6), seen })),
    ...stuck(input, checkIns).map(({ id, seen }) => ({ kind: 'more' as const, what: id, to_id: null, until, seen })),
  ]
    .filter((c) => free(c.kind, c.what))
    .sort((a, b) => CHANGE_KINDS.indexOf(a.kind) - CHANGE_KINDS.indexOf(b.kind));
  // An exercise gets one change, and an easy week is not the time for extra sets.
  const taken = new Set(activeOn(before, week).map((c) => c.what));
  const rest = found.some((c) => c.kind === 'lighter' || c.kind === 'gentle');
  const picked: typeof found = [];
  for (const c of found) {
    if (picked.length === MOST_CHANGES || taken.has(c.what) || (rest && c.kind === 'more')) continue;
    taken.add(c.what);
    picked.push(c);
  }
  const fewer = missed(input);
  return [
    ...picked.map((c) => ({ ...c, week, state: 'on' as const })),
    // How often you train is your call, so this one only asks.
    ...(fewer && free('days', fewer.what) ? [{ week, kind: 'days' as const, what: fewer.what, to_id: null, until: null, seen: fewer.seen, state: 'asked' as const }] : []),
  ];
}

/** Pain bad enough to leave exercises out, on 3 days or more of the past two weeks. */
function soreSpots(checkIns: CheckIn[], plan: PlanSettings): [Area, number][] {
  return GENTLE_AREAS.filter((a) => !plan.easyOn.includes(a))
    .map((a): [Area, number] => [a, checkIns.filter((c) => (c.pains[a] ?? 0) >= PAIN_STOP).length])
    .filter(([, days]) => days >= 3);
}

const KIND_OF: Partial<Record<Reason, { kind: 'spare' | 'build' | 'gear' | 'like'; times: number }>> = {
  pain: { kind: 'spare', times: 2 },
  hard: { kind: 'build', times: 2 },
  gear: { kind: 'gear', times: 2 },
  other: { kind: 'like', times: 3 },
  // Being tired says something about the day, not about the exercise.
};

/** Exercises that keep being replaced, each with the replacement picked most. */
function swapped({ swaps, week }: ReviewInput) {
  const recent = swaps.filter((s) => s.day < week && s.day >= addDays(week, -LOOK_BACK));
  // A swap of a swap says nothing about the plan's own exercise.
  const first = recent.filter((s) => !recent.some((o) => o.day === s.day && o.session === s.session && o.to_id === s.from_id));
  const out: { kind: ChangeKind; what: string; to_id: string; seen: number }[] = [];
  for (const id of new Set(first.map((s) => s.from_id))) {
    const mine = first.filter((s) => s.from_id === id);
    // Pain comes first: one exercise that hurt twice is not one to push through.
    for (const reason of ['pain', 'hard', 'gear', 'other'] as const) {
      const rule = KIND_OF[reason]!;
      const same = mine.filter((s) => s.reason === reason && EXERCISES[s.to_id]);
      const seen = new Set(same.map((s) => s.day)).size;
      if (seen < rule.times) continue;
      // Pain even once, and the plan doesn't build on this exercise.
      if (reason === 'hard' && mine.some((s) => s.reason === 'pain')) break;
      const times = (to: string) => same.filter((s) => s.to_id === to).length;
      const to_id = same.map((s) => s.to_id).reduce((best, to) => (times(to) >= times(best) ? to : best));
      out.push({ kind: rule.kind, what: id, to_id, seen });
      break;
    }
  }
  return out;
}

/** Half the battery or less on average. Never right after another easy week. */
function lowEnergy(checkIns: CheckIn[], { plan, week, before }: ReviewInput): number[] {
  const energy = mean(checkIns.map((c) => c.energy));
  if (checkIns.length < 4 || energy === null || energy > 4) return [];
  const last = addDays(week, -7);
  if (weekInfo(plan, week).easy || (weekInfo(plan, last).easy && last >= plan.start_day)) return [];
  if (before.some((c) => c.kind === 'lighter' && c.state === 'on' && daysBetween(c.week, week) < 21)) return [];
  return [Math.round(energy * 10) / 10];
}

export type LiftPoint = { day: Day; value: number };

/** The best set of each workout: an estimated one-rep best, or repetitions for body weight. Oldest first. */
export function liftHistory(sets: ReviewSet[], name: string): { unit: 'kg' | 'reps'; points: LiftPoint[] } {
  const mine = sets.filter((s) => s.name.toLowerCase() === name.toLowerCase());
  const body = mine.at(-1)?.bodyweight === 1;
  const best = new Map<number, LiftPoint>();
  for (const s of mine) {
    // Added weight and plain repetitions can't be compared, so only plain ones count.
    const value = body ? (s.weight_kg === 0 ? s.reps : null) : estimatedMax(s.weight_kg, s.reps);
    if (value === null) continue;
    if (value > (best.get(s.workout_id)?.value ?? 0)) best.set(s.workout_id, { day: s.day, value });
  }
  return { unit: body ? 'reps' : 'kg', points: [...best.values()].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)) };
}

/** The lines of the lifts you do most, for a chart. One point is not a line yet. */
export const mainLifts = (sets: ReviewSet[]) =>
  [...new Set(sets.map((s) => s.name))]
    .map((name) => ({ name, ...liftHistory(sets, name) }))
    .filter((l) => l.points.length >= 2)
    .sort((a, b) => b.points.length - a.points.length)
    .slice(0, 6);

/**
 * Lifts that stand still: four workouts or more in 8 weeks, and the last two no
 * better than the ones before. Only when you slept, ate and felt well enough,
 * as far as the check-ins tell.
 */
function stuck({ sets, week, before }: ReviewInput, checkIns: CheckIn[]): { id: string; seen: number }[] {
  const energy = mean(checkIns.map((c) => c.energy));
  const sleep = mean(checkIns.flatMap((c) => (c.sleep_hours === null ? [] : [c.sleep_hours])));
  if ((energy !== null && energy < 5) || (sleep !== null && sleep < 6)) return [];
  const out: { id: string; seen: number }[] = [];
  const home = Object.values(AT_HOME).flat().filter((id) => !(id in DRILLS));
  for (const d of [...Object.values(DRILLS), ...[...new Set(home)].map((id) => toDrill(EXERCISES[id]!))]) {
    if (!d.log) continue;
    if (d.loads.some((a) => checkIns.some((c) => (c.pains[a] ?? 0) >= PAIN_STOP))) continue;
    // An extra set was tried not long ago. Another one on top is not the answer.
    if (before.some((c) => c.kind === 'more' && c.what === d.id && daysBetween(c.week, week) < LIFT_LOOK_BACK * 2)) continue;
    const { points } = liftHistory(sets.filter((s) => s.day < week && s.day >= addDays(week, -LIFT_LOOK_BACK)), d.log.name);
    // Nothing in the past two weeks: this lift is not in the plan right now.
    if (points.length < 4 || points.at(-1)!.day < addDays(week, -14)) continue;
    const [then, now] = [points.slice(0, -2), points.slice(-2)].map((list) => Math.max(...list.map((p) => p.value)));
    if (now <= then * 1.005) out.push({ id: d.id, seen: points.length });
  }
  return out;
}

export type WeekCount = { week: Day; planned: number; done: number };

/** Planned and finished sessions of the weeks before `week`, oldest first. Loosening up doesn't count. */
export function weekCounts({ plan, week, ticks, diary }: Pick<ReviewInput, 'plan' | 'week' | 'ticks' | 'diary'>, weeks: number): WeekCount[] {
  return Array.from({ length: weeks }, (_, i) => addDays(week, (i - weeks) * 7))
    .filter((monday) => monday >= weekOf(plan.start_day)[0])
    .map((monday) => {
      const planned = planWeek(plan, monday).flatMap(({ day, session }) => (session && session !== 'flow' && day >= plan.start_day ? [{ day, session }] : []));
      return { week: monday, planned: planned.length, done: planned.filter((p) => isDone(p.session, p.day, ticks, diary)).length };
    });
}

/** Three weeks in a row with a session missed: a smaller plan that gets done beats a big one that doesn't. */
function missed(input: ReviewInput): { what: string; seen: number } | null {
  const last = weekCounts(input, 3).filter((w) => w.planned === input.plan.days);
  const fewer = DAY_COUNTS[DAY_COUNTS.indexOf(input.plan.days) - 1];
  // Three empty weeks are a holiday or an illness, not a plan that is too big.
  if (fewer === undefined || last.length < 3 || last.some((w) => w.done >= w.planned) || last.every((w) => w.done === 0)) return null;
  return { what: String(fewer), seen: last.reduce((sum, w) => sum + w.planned - w.done, 0) };
}

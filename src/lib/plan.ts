/**
 * The training plan. It repeats every 12 weeks: 4 weeks that lean toward
 * strength, 4 toward speed and jumps, 4 toward heart and lungs. Running,
 * swimming, calisthenics and climbing take turns with weights. The others get
 * enough to hold on to what you have. The fourth week of each block is easy,
 * and is the time to test. The layout is ours.
 */
import { addDays, daysBetween, weekOf, type Day } from './dates.ts';
import type { TrainingKind } from './calories.ts';
import { ARMOR, DRILLS, SESSIONS, SWAP, type Dose, type Drill, type SessionKey } from './drills.ts';
import { kinder, whenTired } from './gentle.ts';
import { sorePlaces, type Area, type CheckIn } from './pain.ts';

export const DAY_COUNTS = [3, 4, 5, 6] as const;
export type DayCount = (typeof DAY_COUNTS)[number];
export type Place = 'gym' | 'home';
export const SPORTS = ['run', 'swim', 'calis', 'climb'] as const;
/** Besides strength work, which happens at the gym or at home. */
export type Sport = (typeof SPORTS)[number];
/** Minutes. */
export const LONGEST = [60, 90, 120] as const;
export type Longest = (typeof LONGEST)[number];
export const KNEE_SIDES = ['left', 'right', 'both'] as const;
export type KneeSide = (typeof KNEE_SIDES)[number];
export type PlanSettings = {
  start_day: Day;
  days: DayCount;
  place: Place;
  sports: Sport[];
  /** Spots that are often sore. They get kinder exercises every day, not only on bad ones. */
  easyOn: Area[];
  /** Which knee, when the plan goes easy on it. */
  kneeSide: KneeSide;
  /** Runs and swims never grow past this. */
  longest: Longest;
  /** Twice the daily work for neck, back and joints. */
  jointsFirst: boolean;
};

export type Focus = 'strength' | 'power' | 'engine';
const ORDER: Focus[] = ['strength', 'power', 'engine'];
export const WEEKS_PER_BLOCK = 4;

type Slot = 'L' | 'U' | 'S' | 'K' | 'N' | 'G' | 'F';

/** What can fill each kind of day. With more than one sport, they take turns. */
const FILL: Record<Slot, { session: SessionKey; sport?: Sport }[]> = {
  L: [{ session: 'lower' }],
  U: [{ session: 'upper' }],
  S: [{ session: 'speed' }],
  // Moving your own body
  K: [{ session: 'calis', sport: 'calis' }, { session: 'climb', sport: 'climb' }],
  // Hard work for heart and lungs
  N: [{ session: 'intervals', sport: 'run' }, { session: 'swimhard', sport: 'swim' }],
  // Easy and long
  G: [{ session: 'swimeasy', sport: 'swim' }, { session: 'long', sport: 'run' }],
  F: [{ session: 'flow' }],
};

/**
 * Monday to Sunday. No more than two days a week are for weights. Speed never
 * comes the day after heavy legs or hard intervals, because sprinting on tired
 * legs is slow and pulls hamstrings. Two pulling days (U, K) never touch, so
 * elbows and fingers can recover. Sunday is for loosening up.
 */
export const WEEKS: Record<Focus, Record<DayCount, string>> = {
  strength: { 3: 'L.K.N.F', 4: 'LK.U.GF', 5: 'LK.UNGF', 6: 'LKNUGKF' },
  power: { 3: 'S.K.G.F', 4: 'SK.L.GF', 5: 'SU.LKGF', 6: 'SULKSGF' },
  engine: { 3: 'N.K.G.F', 4: 'NK.L.GF', 5: 'NK.LGNF', 6: 'NKLGKNF' },
};

export type WeekInfo = { focus: Focus; week: number; easy: boolean };

/** Whole weeks since the plan started. */
function weeksIn(settings: PlanSettings, day: Day): number {
  // Starting on a Friday or later would waste week 1, so the next week is week 1 too.
  const firstMonday = weekOf(addDays(settings.start_day, 3))[0];
  return Math.max(0, Math.round(daysBetween(firstMonday, weekOf(day)[0]) / 7));
}

export function weekInfo(settings: PlanSettings, day: Day): WeekInfo {
  const weeks = weeksIn(settings, day);
  const week = (weeks % WEEKS_PER_BLOCK) + 1;
  return { focus: ORDER[Math.floor(weeks / WEEKS_PER_BLOCK) % ORDER.length], week, easy: week === WEEKS_PER_BLOCK };
}

export type PlannedDay = { day: Day; session: SessionKey | null };

export function planWeek(settings: PlanSettings, day: Day): PlannedDay[] {
  const slots = WEEKS[weekInfo(settings, day).focus][settings.days];
  const used: Partial<Record<Slot, number>> = {};
  return weekOf(day).map((d, i) => {
    if (slots[i] === '.') return { day: d, session: null };
    const slot = slots[i] as Slot;
    const liked = FILL[slot].filter((f) => !f.sport || settings.sports.includes(f.sport));
    // Hard running pounds knees and ankles, and the water does the same work without it.
    const soft = slot === 'N' && settings.easyOn.some((a) => a === 'knee' || a === 'ankle') ? liked.filter((f) => f.sport === 'swim') : [];
    const options = soft.length > 0 ? soft : liked.length > 0 ? liked : FILL[slot];
    const turn = weeksIn(settings, day) + (used[slot] ?? 0);
    used[slot] = (used[slot] ?? 0) + 1;
    return { day: d, session: options[turn % options.length].session };
  });
}

/** Training that counts for a planned session, also when it was logged on its own. */
const COUNTS_FOR: Partial<Record<SessionKey, TrainingKind[]>> = {
  lower: ['gym', 'home'],
  upper: ['gym', 'home'],
  calis: ['gym', 'home', 'climb'],
  climb: ['climb'],
  speed: ['soccer'],
  intervals: ['run', 'swim', 'soccer'],
  swimhard: ['run', 'swim', 'soccer'],
  long: ['run', 'swim'],
  swimeasy: ['run', 'swim'],
};
/** Shorter than this doesn't replace a session. Ours. */
const MIN_MINUTES = 15;

export function isDone(
  session: SessionKey,
  day: Day,
  ticks: { day: Day; session: SessionKey; done: number }[],
  diary: { day: Day; kind: TrainingKind; minutes: number | null }[],
): boolean {
  return (
    ticks.some((t) => t.day === day && t.done && (t.session === session || t.session === SWAP[session])) ||
    diary.some((e) => e.day === day && (e.minutes ?? 0) >= MIN_MINUTES && COUNTS_FOR[session]?.includes(e.kind))
  );
}

/** Tired enough that a lighter day is the smarter day. Ours. */
export function isLowDay(checkIn: CheckIn | null): boolean {
  return checkIn !== null && (checkIn.energy <= 3 || (checkIn.sleep_hours !== null && checkIn.sleep_hours < 5));
}

const lighter = (dose: Dose): Dose =>
  'minutes' in dose ? dose : { ...dose, sets: Math.max(1, Math.round(dose.sets * 0.6)) };

const SHORTEST_RUN = 20;
const LONGEST_RUN = 120;

/**
 * A run much longer than anything in the last 30 days raises the chance of
 * injury (Frandsen and others, BJSM 2025), so it grows by a tenth at most.
 */
export const longRunMinutes = (recentRuns: number[], light: boolean) => grow(recentRuns, light, SHORTEST_RUN, LONGEST_RUN);

/** The same care for shoulders. Ours. */
export const swimMinutes = (recentSwims: number[], light: boolean) => grow(recentSwims, light, 15, 75);

function grow(recent: number[], light: boolean, shortest: number, most: number): number {
  const longest = Math.max(0, ...recent);
  if (longest < shortest) return shortest;
  return Math.floor(Math.min(most, longest * (light ? 0.7 : 1.1)));
}

const EXTRAS = ['warmup', 'runwarmup', 'cooldown', 'swimwarm', 'climbwarm', 'legswings', 'openbook', 'couch', 'turnout', 'wrists', 'neckpush'];

/** What is left while hard training waits: no load on the spine, no pounding, no bar, no water. Ours. */
export const CALM = ['walk', 'catcow', 'openbook', 'birddog', 'hipbridge', 'pushup', 'turnout', 'wrists', 'chest', 'chintuck', 'neckturn', 'neckpush', 'standback', 'deadbug', 'handlepushup'];
const CALM_UPPER = ['walk', 'pushup', 'openbook', 'turnout', 'wrists', 'chest', 'neckturn'];
const CALM_REST = ['walk', 'catcow', 'openbook', 'hipbridge', 'chintuck'];

function calm(key: SessionKey, usual: string[]): string[] {
  if (key === 'upper' || key === 'calis') return CALM_UPPER;
  return key === 'armor' || key === 'flow' || key === 'desk' ? usual.filter((id) => CALM.includes(id)) : CALM_REST;
}

export type SessionPlan = {
  drills: Drill[];
  /** Left out today because the area hurts too much. */
  leftOut: { drill: Drill; areas: Area[] }[];
  /** Kinder exercises that took the place of others. */
  kinder: { from: Drill; to: Drill }[];
  light: boolean;
  /** Low energy or short of sleep, so nothing where a clumsy moment hurts. */
  tired: boolean;
};

export function buildSession(
  key: SessionKey,
  day: Day,
  options: { place: Place; checkIn: CheckIn | null; easyWeek: boolean; recentRuns: number[]; recentSwims?: number[]; easyOn?: Area[]; longest?: Longest; jointsFirst?: boolean; /** Waiting for a doctor, so nothing hard. See signs.ts. */ hold?: boolean; /** Short of sleep, see shifts.ts. */ tired?: boolean },
): SessionPlan {
  const tired = isLowDay(options.checkIn) || options.tired === true;
  const light = options.hold || options.easyWeek || tired;
  const sore = sorePlaces(options.checkIn);
  const turn = daysBetween('2026-01-01', day);
  const pick = (ids: string[], ahead = 0) => ids[(((turn + ahead) % ids.length) + ids.length) % ids.length];
  const armor = () => [
    ...Object.values(ARMOR).map((ids) => pick(ids)),
    ...(options.jointsFirst ? [ARMOR.neck, ARMOR.back, ARMOR.joints].map((ids) => pick(ids, 1)) : []),
  ];
  const whole = key === 'armor' ? armor() : SESSIONS[key].drills;
  const ids = options.hold ? calm(key, whole) : whole;

  const drills: Drill[] = [];
  const leftOut: SessionPlan['leftOut'] = [];
  const changed: SessionPlan['kinder'] = [];
  const oddWeek = Math.floor(daysBetween('2026-01-05', day) / 7) % 2 !== 0;
  for (const id of ids) {
    const { everyOther } = DRILLS[id];
    const planned = DRILLS[oddWeek && everyOther ? everyOther : id];
    const usual = options.place === 'home' && planned.home ? DRILLS[planned.home] : planned;
    const safe = tired ? whenTired(usual) : usual;
    const kind = safe && kinder(safe, { easyOn: options.easyOn ?? [], sore, place: options.place });
    // A kinder choice for a joint can still be a risky one for a tired head.
    const swap = kind && tired ? whenTired(kind) : kind;
    if (!swap) continue;
    if (options.hold && !CALM.includes(swap.id)) continue;
    if (drills.some((d) => d.id === swap.id) || ids.some((other) => other !== id && other === swap.id)) continue;
    const areas = swap.loads.filter((a) => sore.includes(a));
    if (areas.length > 0) {
      leftOut.push({ drill: swap, areas });
      continue;
    }
    const dose: Dose =
      swap.id === 'longrun'
        ? { minutes: Math.min(options.longest ?? LONGEST_RUN, longRunMinutes(options.recentRuns, light)) }
        : swap.id === 'swimeasy'
          ? { minutes: Math.min(options.longest ?? LONGEST_RUN, swimMinutes(options.recentSwims ?? [], light)) }
          : swap.dose;
    if (swap.id !== usual.id) changed.push({ from: usual, to: swap });
    if (key === 'desk' && 'sets' in dose) drills.push({ ...swap, dose: { ...dose, sets: 1 } });
    else drills.push({ ...swap, dose: light && key !== 'armor' && key !== 'flow' ? lighter(dose) : dose });
  }
  // A warm-up with nothing after it is not a session, and neither is a stretch alone.
  const real = drills.some((d) => options.hold || key === 'flow' || key === 'desk' || !EXTRAS.includes(d.id));
  return { drills: real ? drills : [], leftOut, kinder: changed, light, tired };
}

/** Speed grows over the block, so hamstrings can get used to it. */
export function speedNote({ week, easy }: WeekInfo, firstBlock: boolean): string {
  if (easy || week === 1) return firstBlock ? 'Run at 7 out of 10 this week.' : 'Run at 8 out of 10 this week.';
  if (week === 2) return 'Run at 8 to 9 out of 10 this week.';
  return 'Full speed this week, but only if your legs feel fresh.';
}

export type LiftHint = { weight_kg: number; reps: number; next: number };

/**
 * What to put on the bar: 2.5 kg more once every set of the last workout with
 * this exercise reached the goal, otherwise the same again. Null without history.
 */
export function liftHint(
  sets: { workout_id: number; name: string; weight_kg: number; reps: number }[],
  name: string,
  goalReps: number,
  goalSets: number,
): LiftHint | null {
  const mine = sets.filter((s) => s.name.toLowerCase() === name.toLowerCase());
  const last = mine.at(-1);
  if (!last || last.weight_kg <= 0) return null;
  const session = mine.filter((s) => s.workout_id === last.workout_id);
  const top = Math.max(...session.map((s) => s.weight_kg));
  const work = session.filter((s) => s.weight_kg === top);
  const ready = work.length >= goalSets && work.every((s) => s.reps >= goalReps);
  return { weight_kg: top, reps: Math.min(...work.map((s) => s.reps)), next: ready ? top + 2.5 : top };
}

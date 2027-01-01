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
import { atHome, gearFor, type HomeGear } from './home.ts';
import { EXERCISES, possible } from './library/index.ts';
import { toDrill } from './library/swap.ts';
import type { PlanChange } from './adapt.ts';
import { kinder, ROUGH_WHEN_TIRED, roughFor, whenTired } from './gentle.ts';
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
  /** What there is to train with at home. */
  gear: HomeGear[];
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

/** The longest choice is also the one nobody has to make, so it says nothing about how long someone trains. */
export const sessionLimit = (plan: PlanSettings | null): number | null => (plan && plan.longest < LONGEST[LONGEST.length - 1] ? plan.longest : null);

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

/** Slow leg work goes with these first: weights, then your own body, then speed. */
const LEG_SLOTS = ['U', 'K', 'S', 'N', 'G'];

/**
 * Days with slow, heavy leg work when the plan goes easy on knees: 2 or 3 a
 * week with a day between, because sore tendons did better with rest days than
 * with training every day (Pavlova and others, BJSM 2023). The leg days of the
 * plan count. The others get a short block of about 10 minutes.
 */
export function legDays(settings: PlanSettings, day: Day): Day[] {
  if (!settings.easyOn.includes('knee')) return [];
  const slots = [...WEEKS[weekInfo(settings, day).focus][settings.days]];
  const on = slots.flatMap((s, i) => (s === 'L' ? [i] : []));
  for (const slot of LEG_SLOTS) {
    // Hard and easy heart days only help out to reach two.
    const enough = slot === 'N' || slot === 'G' ? 2 : 3;
    slots.forEach((s, i) => {
      if (s === slot && on.length < enough && !on.some((d) => Math.abs(d - i) < 2)) on.push(i);
    });
  }
  const week = weekOf(day);
  return on.sort((a, b) => a - b).map((i) => week[i]);
}

/** Does this session carry the leg work of its day? */
export const hasLegWork = (settings: PlanSettings | null, day: Day, key: SessionKey): boolean =>
  settings !== null &&
  legDays(settings, day).includes(day) &&
  planWeek(settings, day).some((d) => d.day === day && d.session !== null && (d.session === key || SWAP[d.session] === key));

/** What the World Health Organization asks for in a week. A hard minute counts for two. */
export const HEART_GOAL = 150;
/** Easy minutes for the heart, warm-up included. Rough, and ours. */
const HEART: Partial<Record<SessionKey, number>> = { intervals: 45, swimhard: 25 };

/** Heart minutes in a planned week, and the walks that fill the rest of it. */
export function heartWeek(settings: PlanSettings, day: Day, recentRuns: number[], recentSwims: number[]) {
  const { easy } = weekInfo(settings, day);
  const minutes = planWeek(settings, day).map(({ session }) => {
    if (session === 'long') return Math.min(settings.longest, longRunMinutes(recentRuns, easy));
    if (session === 'swimeasy') return Math.min(settings.longest, swimMinutes(recentSwims, easy));
    return Math.round((session ? (HEART[session] ?? 0) : 0) * (easy ? 0.6 : 1));
  });
  const planned = minutes.reduce((sum, m) => sum + m, 0);
  const free = minutes.filter((m) => m === 0).length;
  const gap = Math.max(0, HEART_GOAL - planned);
  return { planned, walks: gap > 0 ? { days: free, minutes: Math.ceil(gap / free / 5) * 5 } : null };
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

/** However well it goes. Ours. */
const MOST_SETS = 5;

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
  /** Exercises that differ because of the weekly review. The same one twice means an extra set. */
  adapted: { from: Drill; to: Drill }[];
  /** A speed day whose running and jumping all had to go for sore spots. */
  noSpeed: boolean;
  /** Low energy or short of sleep, so nothing where a clumsy moment hurts. */
  tired: boolean;
};

const SLOW = 'Count 3 seconds down and 3 seconds up, always on both legs. Pain up to 3 of 10 is fine. Heavier only when the next morning feels normal. Tendons are slow learners: give it 12 weeks or more.';
const SLOW_PRESS: Drill = { ...toDrill(EXERCISES.legpress!), dose: { sets: 3, each: '8 slow reps' }, how: `${toDrill(EXERCISES.legpress!).how} ${SLOW}` };
const SLOW_SIT: Drill = { ...DRILLS.wallsit, dose: { sets: 4, each: '30 to 45 s' }, how: `${DRILLS.wallsit.how} Both feet on the floor. Pain up to 3 of 10 is fine. Tendons are slow learners: give it 12 weeks or more.` };
/** On a speed day the bike is for short bursts, not for long intervals. */
const FAST_BIKE: Drill = { ...toDrill(EXERCISES.bikehard!), name: 'Fast bike bursts', dose: { sets: 6, each: '10 s fast, then 2 min easy' }, how: 'Light gear, legs as fast as you can without bouncing on the saddle. Then ride easily until you are fresh again.' };

export function buildSession(
  key: SessionKey,
  day: Day,
  options: { place: Place; /** Left out, home means a heavy table and a backpack. */ gear?: HomeGear[]; checkIn: CheckIn | null; easyWeek: boolean; recentRuns: number[]; recentSwims?: number[]; easyOn?: Area[]; longest?: Longest; jointsFirst?: boolean; /** Waiting for a doctor, so nothing hard. See signs.ts. */ hold?: boolean; /** Short of sleep, see shifts.ts. */ tired?: boolean; /** Add the slow leg work for sore knees. */ legs?: boolean; /** What the weekly review changed, already limited to this day. */ changes?: PlanChange[] },
): SessionPlan {
  const tired = isLowDay(options.checkIn) || options.tired === true;
  const changes = options.hold ? [] : (options.changes ?? []);
  const light = options.hold || options.easyWeek || tired || changes.some((c) => c.kind === 'lighter');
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
  const adapted: SessionPlan['adapted'] = [];
  const rough = [...roughFor(options.easyOn ?? []), ...(tired ? ROUGH_WHEN_TIRED : [])];
  /** The review's choice for this exercise, unless something today speaks against it. */
  const review = (now: Drill): { drill: Drill; extra: boolean } => {
    const change = changes.find((c) => c.what === now.id && (c.to_id !== null || c.kind === 'more'));
    if (!change) return { drill: now, extra: false };
    if (change.to_id === null) return { drill: now, extra: true };
    const to = EXERCISES[change.to_id];
    if (!to || rough.includes(to.id) || !possible(to, options.place, [...around, ...(EXERCISES[now.id]?.gear ?? [])]) || to.loads.some((a) => sore.includes(a))) return { drill: now, extra: false };
    // Already in this session: only pain is a reason to lose an exercise for it.
    if (change.kind !== 'spare' && (ids.includes(to.id) || drills.some((d) => d.id === to.id))) return { drill: now, extra: false };
    return { drill: toDrill(to), extra: change.kind === 'build' };
  };
  const around = options.place === 'home' ? gearFor(key, options.gear ?? ['table']) : [];
  const oddWeek = Math.floor(daysBetween('2026-01-05', day) / 7) % 2 !== 0;
  for (const id of ids) {
    const { everyOther } = DRILLS[id];
    const planned = DRILLS[oddWeek && everyOther ? everyOther : id];
    const used = [...drills.map((d) => d.id), ...ids.filter((other) => other !== id)];
    // Waiting for a doctor, the calm list already needs nothing.
    const own = options.place === 'home' && !options.hold && SESSIONS[key].saveAs === 'workout' ? atHome(planned.id, around, used) : planned.id;
    if (own === null) continue;
    const usual = own === planned.id ? planned : toDrill(EXERCISES[own]!);
    const safe = tired ? whenTired(usual) : usual;
    const kind = safe && kinder(safe, { easyOn: options.easyOn ?? [], sore, place: options.place, gear: around, taken: used });
    // A kinder choice for a joint can still be a risky one for a tired head.
    const calmer = kind && tired ? whenTired(kind) : kind;
    if (!calmer) continue;
    const { drill: swap, extra } = review(calmer);
    if (options.hold && !CALM.includes(swap.id)) continue;
    if (drills.some((d) => d.id === swap.id) || ids.some((other) => other !== id && other === swap.id)) {
      if (swap.id !== calmer.id) adapted.push({ from: calmer, to: swap });
      continue;
    }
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
    if (calmer.id !== usual.id) changed.push({ from: usual, to: calmer });
    // On a light day the extra set stays away.
    const more = extra && !light && 'sets' in dose ? { ...dose, sets: Math.min(MOST_SETS, dose.sets + 1) } : null;
    if (swap.id !== calmer.id || more) adapted.push({ from: calmer, to: swap });
    if (key === 'speed' && swap.id === 'bikehard') drills.push({ ...FAST_BIKE, dose: light ? lighter(FAST_BIKE.dose) : FAST_BIKE.dose });
    else if (key === 'desk' && 'sets' in dose) drills.push({ ...swap, dose: { ...dose, sets: 1 } });
    else drills.push({ ...swap, dose: more ?? (light && key !== 'armor' && key !== 'flow' ? lighter(dose) : dose) });
  }
  if (options.legs && !options.hold && key !== 'lower') {
    const legs = options.place === 'gym' && (key === 'upper' || key === 'calis') ? SLOW_PRESS : SLOW_SIT;
    const areas = legs.loads.filter((a) => sore.includes(a));
    if (areas.length > 0) leftOut.push({ drill: legs, areas });
    else if (!drills.some((d) => d.id === legs.id)) {
      const end = drills.at(-1)?.id === 'cooldown' ? drills.length - 1 : drills.length;
      drills.splice(end, 0, { ...legs, dose: light ? lighter(legs.dose) : legs.dose });
    }
  }
  // A warm-up with nothing after it is not a session, and neither is a stretch alone.
  const noSpeed = key === 'speed' && !tired && !options.hold && !drills.some((d) => ['sprints', 'hillsprints', 'jumps', 'jumpsup'].includes(d.id));
  const real = drills.some((d) => options.hold || key === 'flow' || key === 'desk' || !EXTRAS.includes(d.id));
  return { drills: real ? drills : [], leftOut, kinder: changed, adapted, light, tired, noSpeed };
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

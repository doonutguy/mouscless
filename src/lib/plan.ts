/**
 * The training plan. It repeats every 12 weeks: 4 weeks that lean toward
 * strength, 4 toward speed and jumps, 4 toward heart and lungs. The others get
 * enough to hold on to what you have. The fourth week of each block is easy,
 * and is the time to test. The layout is ours.
 */
import { addDays, daysBetween, weekOf, type Day } from './dates.ts';
import { ARMOR, DRILLS, SESSIONS, type Dose, type Drill, type SessionKey } from './drills.ts';
import { sorePlaces, type Area, type CheckIn } from './pain.ts';

export const DAY_COUNTS = [3, 4, 5, 6] as const;
export type DayCount = (typeof DAY_COUNTS)[number];
export type Place = 'gym' | 'home';
export type PlanSettings = { start_day: Day; days: DayCount; place: Place };

export type Focus = 'strength' | 'power' | 'engine';
const ORDER: Focus[] = ['strength', 'power', 'engine'];
export const WEEKS_PER_BLOCK = 4;

const LETTER: Record<string, SessionKey | null> = {
  '.': null, L: 'lower', U: 'upper', C: 'calis', S: 'speed', N: 'intervals', G: 'long',
};

/**
 * Monday to Sunday. Speed never comes the day after heavy legs or hard
 * intervals, because sprinting on tired legs is slow and pulls hamstrings.
 */
export const WEEKS: Record<Focus, Record<DayCount, string>> = {
  strength: { 3: 'L.U.N..', 4: 'LU.S.G.', 5: 'LU.SCG.', 6: 'SLCNUG.' },
  power: { 3: 'S.U.G..', 4: 'SU.S.L.', 5: 'SU.SLG.', 6: 'SLUCSN.' },
  engine: { 3: 'N.L..G.', 4: 'NU.L.G.', 5: 'SN.ULG.', 6: 'NUSLNG.' },
};

export type WeekInfo = { focus: Focus; week: number; easy: boolean };

export function weekInfo(settings: PlanSettings, day: Day): WeekInfo {
  // Starting on a Friday or later would waste week 1, so the next week is week 1 too.
  const firstMonday = weekOf(addDays(settings.start_day, 3))[0];
  const weeks = Math.max(0, Math.round(daysBetween(firstMonday, weekOf(day)[0]) / 7));
  const week = (weeks % WEEKS_PER_BLOCK) + 1;
  return { focus: ORDER[Math.floor(weeks / WEEKS_PER_BLOCK) % ORDER.length], week, easy: week === WEEKS_PER_BLOCK };
}

export type PlannedDay = { day: Day; session: SessionKey | null };

export function planWeek(settings: PlanSettings, day: Day): PlannedDay[] {
  const letters = WEEKS[weekInfo(settings, day).focus][settings.days];
  return weekOf(day).map((d, i) => ({ day: d, session: LETTER[letters[i]] }));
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
export function longRunMinutes(recentRuns: number[], light: boolean): number {
  const longest = Math.max(0, ...recentRuns);
  if (longest < SHORTEST_RUN) return SHORTEST_RUN;
  return Math.floor(Math.min(LONGEST_RUN, longest * (light ? 0.7 : 1.1)));
}

export type SessionPlan = {
  drills: Drill[];
  /** Left out today because the area hurts too much. */
  leftOut: { drill: Drill; areas: Area[] }[];
  light: boolean;
};

export function buildSession(
  key: SessionKey,
  day: Day,
  options: { place: Place; checkIn: CheckIn | null; easyWeek: boolean; recentRuns: number[] },
): SessionPlan {
  const light = options.easyWeek || isLowDay(options.checkIn);
  const sore = sorePlaces(options.checkIn);
  const turn = daysBetween('2026-01-01', day);
  const pick = (ids: string[]) => ids[((turn % ids.length) + ids.length) % ids.length];
  const ids = key === 'armor' ? Object.values(ARMOR).map(pick) : SESSIONS[key].drills;

  const drills: Drill[] = [];
  const leftOut: SessionPlan['leftOut'] = [];
  const oddWeek = Math.floor(daysBetween('2026-01-05', day) / 7) % 2 !== 0;
  for (const id of ids) {
    const { everyOther } = DRILLS[id];
    const planned = DRILLS[oddWeek && everyOther ? everyOther : id];
    const swap = options.place === 'home' && planned.home ? DRILLS[planned.home] : planned;
    if (drills.includes(swap) || ids.some((other) => other !== id && other === swap.id)) continue;
    const areas = swap.loads.filter((a) => sore.includes(a));
    if (areas.length > 0) {
      leftOut.push({ drill: swap, areas });
      continue;
    }
    const dose: Dose = swap.id === 'longrun' ? { minutes: longRunMinutes(options.recentRuns, light) } : swap.dose;
    drills.push({ ...swap, dose: light && key !== 'armor' ? lighter(dose) : dose });
  }
  // A warm-up with nothing after it is not a session.
  const real = drills.some((d) => !['warmup', 'runwarmup', 'cooldown'].includes(d.id));
  return { drills: real ? drills : [], leftOut, light };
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

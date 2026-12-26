/**
 * The few things worth entering every day, one question at a time. The home
 * screen widget shows them. No screen code here.
 */
import { daysBetween, today, type Day } from './dates.ts';
import { loadDayTarget } from './day-target.ts';
import { isFullDay, listFoodEntries, listWeighIns, setFullDay, type Db } from './db.ts';
import { isSession, SESSIONS, type SessionKey } from './drills.ts';
import { AREAS, type Area, type CheckIn } from './pain.ts';
import { isDone, planWeek } from './plan.ts';
import { listSigns, loadPlanDay, saveCheckIn, tickSession, untickSession } from './predator-db.ts';
import { shouldAsk } from './signs.ts';

export const ITEMS = ['checkin', 'sleep', 'weight', 'train', 'food'] as const;
export type Item = (typeof ITEMS)[number];
export type Question = Exclude<Item, 'checkin'> | 'energy' | 'pain' | 'signs' | 'nothing';
type Skippable = 'sleep' | 'weight';

/**
 * Answers that can't go in the diary yet. A check-in needs both energy and
 * pain: saved with energy alone, it would claim that nothing hurts.
 */
export type Draft = { day: Day; energy?: number; sleep?: number; skipped?: Skippable[] };

/** One tap on the widget. `day` is the day the widget was showing. */
export type Tap =
  | { do: 'ask'; item: Item }
  | { do: 'energy'; value: number }
  /** An empty list means nothing hurts. */
  | { do: 'pain'; pains: CheckIn['pains'] }
  | { do: 'sleep'; hours: number }
  | { do: 'skip'; item: Skippable }
  | { do: 'full'; day: Day; full: boolean }
  | { do: 'tick'; day: Day; session: SessionKey; done: boolean };

export type Daily = {
  day: Day;
  /** Without a plan, or while someone should get help first, there is no training to ask about. */
  items: { item: Item; done: boolean; skipped: boolean }[];
  question: Question;
  energy: number | null;
  sleep: number | null;
  /** The newest check-in with pain, from the last week. */
  lastPains: CheckIn['pains'] | null;
  lastWeight: { day: Day; weight_kg: number } | null;
  training: { session: SessionKey; done: boolean; /** Only the easy version, until a doctor or physio has looked. */ gentle: boolean; /** Only a tick, so it can be undone here. */ ticked: boolean } | null;
  food: { eaten: number; entries: number; full: boolean; target: number | null };
};

/** What was answered on an older day is of no use today. */
const fresh = (draft: Draft | null, day: Day): Draft => (draft?.day === day ? draft : { day });

/** How long "the same as last time" makes sense. Ours. */
const SAME_PAIN_DAYS = 7;

export async function loadDaily(db: Db, saved: Draft | null, ask?: Question): Promise<Daily> {
  const day = today();
  const draft = fresh(saved, day);
  const [{ plan, checkIns, checkIn, ticks, diary, hold }, signs, weighIns, { target }, entries, full] = await Promise.all([
    loadPlanDay(db, day),
    listSigns(db),
    listWeighIns(db),
    loadDayTarget(db, day),
    listFoodEntries(db, day),
    isFullDay(db, day),
  ]);
  const session = plan && !hold?.emergency ? (planWeek(plan, day).find((d) => d.day === day)?.session ?? 'armor') : null;
  const sleep = checkIn?.sleep_hours ?? draft.sleep ?? null;
  // The same question the app asks after a check-in. It is about safety, so it goes first.
  const unsure = checkIn !== null && shouldAsk(signs, checkIn.pains, day);
  const done: Record<Item, boolean> = {
    checkin: checkIn !== null && !unsure,
    sleep: sleep !== null,
    weight: weighIns.some((w) => w.day === day),
    train: session !== null && (isDone(session, day, ticks, diary) || diary.some((e) => e.day === day && e.minutes !== null)),
    food: full,
  };
  const items = ITEMS.filter((item) => item !== 'train' || session).map((item) => ({
    item,
    done: done[item],
    skipped: !done[item] && (draft.skipped as Item[] | undefined)?.includes(item) === true,
  }));
  const energy = draft.energy ?? checkIn?.energy ?? null;
  const next = items.find((i) => !i.done && !i.skipped)?.item;
  return {
    day,
    items,
    question: ask ?? (unsure ? 'signs' : next === 'checkin' ? (energy === null ? 'energy' : 'pain') : (next ?? 'nothing')),
    energy,
    sleep,
    lastPains: checkIns.findLast((c) => Object.keys(c.pains).length > 0 && daysBetween(c.day, day) < SAME_PAIN_DAYS)?.pains ?? null,
    lastWeight: weighIns.at(-1) ?? null,
    training: session && {
      session,
      done: done.train,
      gentle: hold !== null,
      ticked: (hold !== null || SESSIONS[session].saveAs === null) && ticks.some((t) => t.day === day && t.session === session),
    },
    food: { eaten: entries.reduce((sum, e) => sum + e.kcal, 0), entries: entries.length, full, target: target?.target ?? null },
  };
}

/** Saves one answer. Gives back the draft to keep, and a question to show when it isn't simply the next one. */
export async function answer(db: Db, saved: Draft | null, tap: Tap): Promise<{ draft: Draft; ask?: Question }> {
  const day = today();
  const draft = fresh(saved, day);
  const checkIn = (await loadPlanDay(db, day)).checkIn;
  switch (tap.do) {
    case 'ask':
      return { draft, ask: tap.item === 'checkin' ? 'energy' : tap.item };
    case 'energy':
      if (!checkIn) return { draft: { ...draft, energy: tap.value }, ask: 'pain' };
      await saveCheckIn(db, { ...checkIn, energy: tap.value });
      return { draft, ask: 'pain' };
    case 'pain': {
      const energy = draft.energy ?? checkIn?.energy;
      if (energy === undefined) return { draft, ask: 'energy' };
      await saveCheckIn(db, { day, energy, sleep_hours: draft.sleep ?? checkIn?.sleep_hours ?? null, pains: tap.pains });
      return { draft: { day, skipped: draft.skipped } };
    }
    case 'sleep':
      if (!checkIn) return { draft: { ...draft, sleep: tap.hours } };
      await saveCheckIn(db, { ...checkIn, sleep_hours: tap.hours });
      return { draft };
    case 'skip':
      return { draft: { ...draft, skipped: [...new Set([...(draft.skipped ?? []), tap.item])] } };
    // These two name a day, because the widget can still show yesterday just after midnight.
    case 'full':
      await setFullDay(db, tap.day, tap.full);
      return { draft, ask: tap.full ? undefined : 'food' };
    case 'tick':
      await (tap.done ? tickSession(db, tap.day, tap.session) : untickSession(db, tap.day, tap.session));
      return { draft, ask: tap.done ? undefined : 'train' };
  }
}

// Android hands a tap back as plain text values, possibly from before an update.

export const writeTap = (tap: Tap) => ({ tap: JSON.stringify(tap) });

export function readTap(data: Record<string, unknown> | undefined): Tap | null {
  let tap: Tap;
  try {
    tap = JSON.parse(String(data?.tap));
  } catch {
    return null;
  }
  const isDay = (d: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(d));
  const inRange = (n: unknown, max: number) => typeof n === 'number' && n >= 0 && n <= max;
  switch (tap?.do) {
    case 'ask':
      return ITEMS.includes(tap.item) ? tap : null;
    case 'energy':
      return inRange(tap.value, 10) ? tap : null;
    case 'pain':
      return tap.pains && Object.entries(tap.pains).every(([a, level]) => AREAS.includes(a as Area) && inRange(level, 10)) ? tap : null;
    case 'sleep':
      return inRange(tap.hours, 24) ? tap : null;
    case 'skip':
      return tap.item === 'sleep' || tap.item === 'weight' ? tap : null;
    case 'full':
      return isDay(tap.day) ? tap : null;
    case 'tick':
      return isDay(tap.day) && isSession(tap.session) ? tap : null;
    default:
      return null;
  }
}

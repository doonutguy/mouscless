/** Rules for the copies outside the phone: when to make one, and what to say about it. No phone code here. */
import { calendarDay, formatDay } from './dates.ts';

/** `diary` is what the app restores from. `numbers` is a spreadsheet for people. */
export type CopyKind = 'diary' | 'numbers';

/** One file in a place the person picked. */
export type Copy = {
  uri: string;
  /** The Android app that owns the place. */
  owner: string | null;
  /** When the place was picked. */
  since: number;
  /** The last copy that was read back and found whole. */
  at: number | null;
  print: string | null;
  /** Written, but not seen back yet. Drive can take a moment. */
  waiting?: { at: number; print: string };
  /** The last attempt, good or not, and what went wrong with it. */
  triedAt?: number;
  problem?: 'gone' | 'failed';
};
export type Copies = Partial<Record<CopyKind, Copy>>;

const HOUR = 3_600_000;
/** About once a day, a little early so that it doesn't move back every day. */
const OFTEN = 20 * HOUR;
/** After a failed try. Trying at every glance at the phone would only cost battery. */
const AGAIN = HOUR;
/** The spreadsheet is bigger and not needed to get the diary back, so on mobile data it waits. */
const NUMBERS_ON_MOBILE_DATA = 7 * 24 * HOUR;
/** Then Today says something. */
const OLD = 4 * 24 * HOUR;

export function isDue(kind: CopyKind, copy: Copy | undefined, now: number, metered: boolean): boolean {
  if (!copy) return false;
  // Only the person can fix this one.
  if (copy.problem === 'gone') return false;
  const passed = (since: number | null | undefined, wait: number) => since == null || now - since >= wait || since > now;
  if (copy.triedAt !== undefined && copy.triedAt !== copy.at && !passed(copy.triedAt, AGAIN)) return false;
  return passed(copy.at, kind === 'numbers' && metered ? NUMBERS_ON_MOBILE_DATA : OFTEN);
}

/** When the app opens. A copy made when the app is left has the whole day in it, so that is the better moment, unless it keeps failing. */
export const isLate = (kind: CopyKind, copy: Copy | undefined, now: number, metered: boolean) =>
  isDue(kind, copy, now, metered) && (copy?.waiting !== undefined || now - (copy?.at ?? 0) > 2 * OFTEN);

export type Place = { name: string; onPhone: boolean };

export function placeOf(owner: string | null): Place {
  if (owner?.startsWith('com.google.android.apps.docs')) return { name: 'Google Drive', onPhone: false };
  if (owner?.startsWith('com.android.') || owner === 'media') return { name: 'this phone', onPhone: true };
  return { name: 'the place you picked', onPhone: false };
}

/** Today 14:05 */
export function formatWhen(at: number, now: Date = new Date()): string {
  const date = new Date(at);
  const two = (n: number) => String(n).padStart(2, '0');
  // The wall calendar, not the diary day, because a clock time stands next to it.
  return `${formatDay(calendarDay(date), calendarDay(now))} ${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** What Today should ask or warn about. Null when all is well. */
export function backupNeeds(copies: Copies, now: number, hasDiary: boolean): 'setup' | 'gone' | 'old' | null {
  const copy = copies.diary;
  if (!copy) return hasDiary ? 'setup' : null;
  if (copy.problem === 'gone') return 'gone';
  return now - (copy.at ?? copy.since) > OLD ? 'old' : null;
}

/** What was saved on the phone. Anything unreadable counts as not set up. */
export function readCopies(saved: string | null): Copies {
  try {
    const all = JSON.parse(saved ?? '{}') as Copies;
    const good = (c: Copy | undefined) => typeof c?.uri === 'string';
    return { ...(good(all.diary) ? { diary: all.diary } : {}), ...(good(all.numbers) ? { numbers: all.numbers } : {}) };
  } catch {
    return {};
  }
}

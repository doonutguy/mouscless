import type { Day } from '@/lib/dates';
import type { DiaryEntry } from '@/lib/db';

import type { DayMinutes } from './gauges';

const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Finished training on each day of a week that starts on Monday. */
export function minutesByDay(week: Day[], entries: DiaryEntry[]): (DayMinutes & { name: string; minutes: number })[] {
  return week.map((day, i) => {
    const parts = entries.flatMap((e) => (e.day === day && e.minutes !== null ? [{ kind: e.kind, minutes: e.minutes }] : []));
    return { day, name: NAMES[i], parts, minutes: parts.reduce((sum, p) => sum + p.minutes, 0) };
  });
}

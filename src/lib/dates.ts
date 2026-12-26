/** A calendar day in the phone's own time zone, written as YYYY-MM-DD. */
export type Day = string;

const pad = (n: number) => String(n).padStart(2, '0');

/** The date on a wall calendar. */
export function calendarDay(date: Date): Day {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * When a diary day begins, in minutes from its midnight. Negative is the
 * evening before. Someone who works at night eats, works and trains between two
 * sleeps, and midnight would cut that in two. Set from the work hours.
 */
let turnOf: ((day: Day) => number) | null = null;

export function setDayTurns(turns: typeof turnOf) {
  turnOf = turns;
}

/** The time so many minutes after this day's midnight, by the clock on the wall. */
export function timeOn(day: Day, minutes: number): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 0, Math.round(minutes));
}

/** The diary day this moment belongs to. */
export function dayOf(date: Date): Day {
  const day = calendarDay(date);
  if (!turnOf) return day;
  const begun = (d: Day) => timeOn(d, turnOf!(d)) <= date;
  const after = addDays(day, 1);
  return begun(after) ? after : begun(day) ? day : addDays(day, -1);
}

export function today(): Day {
  return dayOf(new Date());
}

/** Noon avoids landing on the wrong day when the clocks change. */
function atNoon(day: Day): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(day: Day, count: number): Day {
  const date = atNoon(day);
  date.setDate(date.getDate() + count);
  return calendarDay(date);
}

export function daysBetween(from: Day, to: Day): number {
  return Math.round((atNoon(to).getTime() - atNoon(from).getTime()) / 86_400_000);
}

/** Monday to Sunday of the week this day is in. */
export function weekOf(day: Day): Day[] {
  const sinceMonday = (atNoon(day).getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => addDays(day, i - sinceMonday));
}

/** Saturday 26 December */
export function formatLongDay(day: Day): string {
  return atNoon(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
}

export function formatDay(day: Day, now: Day = today()): string {
  if (day === now) return 'Today';
  if (day === addDays(now, -1)) return 'Yesterday';
  const sameYear = day.slice(0, 4) === now.slice(0, 4);
  return atNoon(day).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

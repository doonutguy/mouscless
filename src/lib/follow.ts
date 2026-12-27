/**
 * Turns a list of exercises into timed steps, so a routine can be followed
 * with the phone on the floor. The seconds for one rep, the pauses and the time
 * to get ready are ours. Whoever needs longer taps pause.
 */
import type { Drill } from './drills.ts';

export type Step = {
  kind: 'ready' | 'work' | 'rest';
  drill: Drill;
  seconds: number;
  /** "Left side", or null when there are no sides. */
  side: string | null;
  set: number;
  sets: number;
  /** Null for holds, which only have a time. */
  reps: number | null;
};

const REP_SECONDS = 4;
const REST_SECONDS = 12;
const SWITCH_SECONDS = 5;
const SHORTEST_READY = 8;
const LONGEST_READY = 30;
/** Words a voice says in a second. */
const WORDS = 2.4;

const SIDES = { side: ['Left side', 'Right side'], way: ['Forehead', 'Back of the head', 'Left side', 'Right side'] };

/** What one set asks for. Null when it can't be timed. */
export function readDose(each: string): { seconds: number; reps: number | null; sides: (string | null)[] } | null {
  const sides = /each side/.test(each) ? SIDES.side : /each way/.test(each) ? SIDES.way : [null];
  const hold = /^(\d+)(?: to \d+)? s\b/.exec(each);
  if (hold) return { seconds: Number(hold[1]), reps: null, sides };
  const count = /^(\d+)(?: to \d+)?\b(?=.*(?:reps?|each side)\b)/.exec(each);
  if (!count) return null;
  const held = /, (\d+) s$/.exec(each);
  return { seconds: Number(count[1]) * (held ? Number(held[1]) + 2 : REP_SECONDS), reps: Number(count[1]), sides };
}

const readySeconds = (how: string) => Math.min(LONGEST_READY, Math.max(SHORTEST_READY, Math.ceil(how.split(/\s+/).length / WORDS) + 3));

/** Exercises that can't be timed are left out. */
export function stepsOf(drills: Drill[]): Step[] {
  const steps: Step[] = [];
  for (const drill of drills) {
    const { dose } = drill;
    const one = 'minutes' in dose ? { seconds: dose.minutes * 60, reps: null, sides: [null] } : readDose(dose.each);
    if (!one) continue;
    const sets = 'sets' in dose ? dose.sets : 1;
    steps.push({ kind: 'ready', drill, seconds: readySeconds(drill.how), side: one.sides[0], set: 1, sets, reps: one.reps });
    for (let set = 1; set <= sets; set++) {
      one.sides.forEach((side, i) => {
        const first = i === 0;
        if (!first || set > 1) steps.push({ kind: 'rest', drill, seconds: first ? REST_SECONDS : SWITCH_SECONDS, side, set, sets, reps: one.reps });
        steps.push({ kind: 'work', drill, seconds: one.seconds, side, set, sets, reps: one.reps });
      });
    }
  }
  return steps;
}

export const minutesOf = (steps: Step[]) => Math.max(1, Math.round(steps.reduce((sum, s) => sum + s.seconds, 0) / 60));

/** What the voice says when a step begins. */
export function sayStep(s: Step): string {
  const amount = s.reps ? `${s.reps} reps` : s.seconds >= 60 ? `${Math.round(s.seconds / 60)} minutes` : `${s.seconds} seconds`;
  if (s.kind === 'ready') return `${s.drill.name}. ${s.drill.how}`;
  if (s.kind === 'rest') return s.side && s.side !== 'Left side' && s.side !== 'Forehead' ? `Switch. ${s.side}.` : 'Rest.';
  return [s.side, `${amount}. Go.`].filter(Boolean).join('. ');
}

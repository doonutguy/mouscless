/**
 * How much of each kind of exercise to do. Where research gives a number, the
 * source is named. The rest is common coaching practice, chosen by us.
 */
import type { Dose } from '../drills.ts';
import type { SourceId } from './sources.ts';
import type { DoseKind, Exercise } from './types.ts';

export type Amount = {
  sets: number;
  each: string;
  /** Pause between sets. Null when there are no real sets. */
  rest: string | null;
  week: string;
  stop: string;
  more: string;
  sources: SourceId[];
};

const AMOUNT: Record<DoseKind, Amount> = {
  lift: { sets: 3, each: '5 to 8 reps', rest: '2 to 3 minutes', week: 'Twice a week. For bigger muscles, build up to about 10 sets a week for that muscle.', stop: 'Stop when you could still do 2 or 3 good reps.', more: 'When every set reaches the top number, add 2.5 kg next time.', sources: ['acsm', 'volume', 'failure', 'rest'] },
  small: { sets: 3, each: '10 to 15 reps', rest: '1 to 2 minutes', week: 'Two times a week is plenty.', stop: 'Stop with 1 or 2 reps left.', more: 'Add reps first, then a little weight.', sources: ['acsm', 'failure', 'rest'] },
  body: { sets: 3, each: '8 to 12 reps', rest: '1 to 2 minutes', week: '2 or 3 times a week.', stop: 'Stop when your form changes, not when you collapse.', more: 'When 3 sets of 12 are clean, take the harder version.', sources: ['acsm', 'failure'] },
  hold: { sets: 3, each: '20 to 30 s', rest: '1 minute', week: '2 to 4 times a week.', stop: 'Stop when the shape breaks.', more: 'Add 5 seconds, then take a harder version.', sources: [] },
  jump: { sets: 4, each: '3 jumps', rest: '60 to 90 seconds', week: 'Once or twice a week, on fresh legs.', stop: 'Stop when jumps get lower or landings get loud.', more: 'Jump better first, then add a set.', sources: [] },
  sprint: { sets: 5, each: '30 m fast', rest: '2 to 3 minutes', week: 'Once or twice a week, never the day after heavy legs.', stop: 'Stop when you slow down.', more: 'Start at 7 out of 10 and take 3 weeks to reach full speed.', sources: ['nordic'] },
  easy: { sets: 1, each: '20 to 40 min', rest: null, week: 'Most of your endurance work should feel this easy.', stop: 'You should be able to talk the whole time.', more: 'Your longest session can grow by about a tenth.', sources: ['spike', 'easyrun', 'who'] },
  hard: { sets: 4, each: '4 min, then 3 min easy', rest: null, week: 'Once a week, twice at most.', stop: 'Stop when you can’t hold the same speed.', more: 'Go a little faster, not longer.', sources: ['intervals', 'easyrun'] },
  skill: { sets: 4, each: '25 m', rest: '20 to 30 seconds', week: 'At the start of every session, while you are fresh.', stop: 'Stop when it gets sloppy. You learn whatever you repeat.', more: 'Go longer only once it looks good.', sources: [] },
  climb: { sets: 4, each: '1 good try', rest: '3 to 5 minutes', week: '2 or 3 times a week, with a day off between hard days.', stop: 'Stop before your fingers or elbows complain.', more: 'More variety first, harder climbs second.', sources: ['climber'] },
  grip: { sets: 3, each: '20 to 30 s', rest: '2 minutes', week: 'Twice a week.', stop: 'Step down before you slip.', more: 'Add 5 seconds a week.', sources: [] },
  move: { sets: 2, each: '8 to 10 slow reps', rest: null, week: 'Every day if you like. It takes 2 minutes.', stop: 'A stretch is fine, pain is not.', more: 'Go a little further, slowly.', sources: ['range'] },
  stretch: { sets: 2, each: '30 to 60 s', rest: null, week: 'For real change, about 10 minutes a week for one muscle, in as many parts as you like.', stop: 'It should feel like a 5 or 6 out of 10.', more: 'More minutes a week, not more force.', sources: ['stretch', 'range'] },
  care: { sets: 2, each: '10 to 12 slow reps', rest: '30 to 60 seconds', week: '3 to 5 times a week.', stop: 'Stop if it hurts more during it, or the next morning.', more: 'Add reps, then a little load.', sources: [] },
  warm: { sets: 1, each: '8 to 15 min', rest: null, week: 'Before every session.', stop: 'You should feel warm, not tired.', more: 'The harder the session, the longer the warm-up.', sources: ['warmup'] },
};

export const amountOf = (e: Exercise): Amount => ({ ...AMOUNT[e.kind], ...(e.each ? { each: e.each } : {}) });

const MINUTES: Partial<Record<DoseKind, number>> = { easy: 20, warm: 8 };

/** The dose in the shape the training plan uses. */
export function doseOf(e: Exercise): Dose {
  const minutes = MINUTES[e.kind];
  const { sets, each } = amountOf(e);
  return minutes ? { minutes } : { sets, each };
}

/**
 * Weakness or numbness along with a sore back or neck. An app can't tell what
 * is behind it, so hard training waits until a person has looked at it. The
 * emergency signs follow NHS advice on back pain and sciatica. Waiting with
 * heavy work for the others is our own, careful choice.
 */
import { addDays, type Day } from './dates.ts';
import type { CheckIn } from './pain.ts';

export const SIGNS = {
  leg: 'A leg or foot that has lost strength, even when nothing hurts',
  legnumb: 'Numbness or tingling in a leg or foot',
  arm: 'A weak, numb or tingling arm or hand',
  bothlegs: 'Weakness, numbness or pain in both legs',
  worse: 'Weakness that came suddenly or is getting worse',
  saddle: 'Numbness around the genitals or bottom, or less feeling during sex',
  toilet: 'Trouble peeing or pooping, or holding it in',
} as const;
export type Sign = keyof typeof SIGNS;
export const SIGN_IDS = Object.keys(SIGNS) as Sign[];
const EMERGENCY: Sign[] = ['bothlegs', 'worse', 'saddle', 'toilet'];

/** One answer to "anything else?". No signs means none of them. */
export type SignsAnswer = { day: Day; signs: Sign[]; /** When a doctor or physio said training is fine. */ cleared: Day | null };
export type Hold = { since: Day; signs: Sign[]; emergency: boolean };

/** Hard training waits from the first sign until someone looked at it, also when it goes away by itself. */
export function holdOf(answers: SignsAnswer[]): Hold | null {
  const open = answers.filter((a) => a.signs.length > 0 && a.cleared === null).sort((a, b) => (a.day < b.day ? -1 : 1));
  if (open.length === 0) return null;
  const signs = SIGN_IDS.filter((s) => open.some((a) => a.signs.includes(s)));
  return { since: open[0].day, signs, emergency: signs.some((s) => EMERGENCY.includes(s)) };
}

/** Two weeks between questions is enough. It can always be answered from Pain and care. */
export function shouldAsk(answers: SignsAnswer[], pains: CheckIn['pains'], day: Day): boolean {
  const sore = (pains.back ?? 0) > 0 || (pains.neck ?? 0) > 0;
  return sore && holdOf(answers) === null && !answers.some((a) => a.day > addDays(day, -14) && a.day <= day);
}

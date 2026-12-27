/**
 * Turns one line, typed or spoken into the keyboard, into diary entries:
 * "bench 60 kg 8 8 7, pull-ups 3x8, ran 5 km in 27 min". It follows fixed
 * rules and works without internet. What it can't read it says, and it never
 * fills in a number nobody said.
 */
import { findExercise } from './ask.ts';
import type { Effort } from './calories.ts';
import type { ActivityKind, Exercise } from './db.ts';
import { DRILLS } from './drills.ts';

export type LiftItem = { kind: 'lift'; name: string; bodyweight: boolean; sets: { weight_kg: number; reps: number }[]; /** Nobody said a weight, so it is the one from last time. */ remembered: boolean };
export type SportItem = { kind: 'sport'; sport: ActivityKind; minutes: number; distance_km: number | null; effort: Effort | null };
export type Problem = { kind: 'problem'; text: string; why: string };
export type Item = LiftItem | SportItem | Problem;
export type QuickLog = { items: Item[]; yesterday: boolean };

type Known = Pick<Exercise, 'name' | 'bodyweight'> & { /** From the last set ever. */ last_kg: number | null };

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** "Sixty two" is 62, but "eight eight seven" stays three numbers. "One-leg" and "one-arm" are names. */
function digits(text: string): string {
  const one = ONES.slice(1, 10).join('|');
  return text
    .replace(new RegExp(`\\b(${TENS.join('|')})(?:[ -](${one})\\b)?`, 'g'), (_, t: string, o?: string) => String((TENS.indexOf(t) + 2) * 10 + (o ? ONES.indexOf(o) : 0)))
    .replace(new RegExp(`\\b(${ONES.join('|')})\\b(?![ -](?:leg|arm|hand))`, 'g'), (w) => String(ONES.indexOf(w)))
    .replace(/\b(?:(\d) |a )?hundred(?: and)?(?: (\d{1,2})\b)?/g, (_, h?: string, rest?: string) => String(Number(h ?? 1) * 100 + Number(rest ?? 0)));
}

const SPORTS: [ActivityKind, RegExp][] = [
  ['run', /\b(ran|run|runs|running|jog|jogged|jogging)\b/],
  ['swim', /\b(swam|swim|swimming)\b/],
  ['soccer', /\b(soccer|football|futsal)\b/],
  ['climb', /\b(climb|climbed|climbing|bouldering|bouldered)\b/],
  ['other', /\b(walk|walked|walking|bike|biked|biking|cycled|cycling|hike|hiked|hiking|tennis|basketball|padel|yoga|boxing|dancing|danced|rowing)\b/],
];
const EFFORT: [Effort, RegExp][] = [['easy', /\b(easy|light|relaxed|slow)\b/], ['hard', /\b(hard|tough|fast|heavy|all out)\b/], ['moderate', /\b(medium|moderate|normal)\b/]];

const N = String.raw`\d+(?:\.\d+)?`;
const LB = 0.45359237;

function clean(text: string): string {
  return digits(text.toLowerCase().replace(/[’']/g, ''))
    .replace(/[×*]/g, 'x')
    // 82,5 kg is one number. 8,7,6 are three.
    .replace(/(?<![\d,])(\d+),(\d+)(?=\s*(?:kg|kilo|km|k\b|lb|pound))/g, '$1.$2')
    .replace(/(\d)\s*x\s*(?=\d)/g, '$1x');
}

/** One part for each exercise or sport. "bench, 3 sets of 8" stays together. */
function split(text: string): string[] {
  const parts = text
    .split(/[\n;]|\.(?!\d)|,?\s+then\s+|,\s*(?=(?:and\s+)?[a-z])|\s+and\s+(?=[a-z])/)
    .map((p) => p.replace(/^\s*and\s+/, '').trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const p of parts) {
    if (out.length > 0 && /^(for|at|with|in|x|easy|hard|medium|light|kg|kilos?|reps?|sets?)\b/.test(p)) out[out.length - 1] += ` ${p}`;
    else out.push(p);
  }
  return out;
}

export function readQuickLog(text: string, known: Known[]): QuickLog {
  const yesterday = /\byesterday\b/i.test(text);
  const all = clean(text).replace(/\b(yesterday|today|this morning|tonight)\b/g, ' ');
  return { items: split(all).map((p) => readPart(p.replace(/\s+/g, ' ').trim(), known)).filter((i) => i !== null), yesterday };
}

function readPart(part: string, known: Known[]): Item | null {
  if (!/[a-z0-9]/.test(part)) return null;
  const problem = (why: string): Problem => ({ kind: 'problem', text: part, why });
  const lift = nameOf(part, known);
  const sport = SPORTS.find(([, words]) => words.test(part))?.[0];
  // "Leg press" is an exercise. "Ran" with a time or a distance is a sport.
  if (sport && (!lift || new RegExp(String.raw`${N}\s*(km|k|m|min|mins|minutes?|h|hours?|metres?|meters?)\b|\dh\d|\d+:\d\d`).test(part))) return readSport(part, sport, problem);
  if (!lift) return problem(/\d/.test(part) ? 'I don’t know this exercise. Check the spelling, or log it by hand.' : 'I don’t know what this is.');
  return readLift(part, lift, problem);
}

function readSport(part: string, sport: ActivityKind, problem: (why: string) => Problem): Item {
  const num = (unit: string) => Number(new RegExp(`(${N})\\s*(?:${unit})\\b`).exec(part)?.[1] ?? NaN);
  const km = num('km|k|kilometers?|kilometres?') || num('miles?|mi') * 1.609 || NaN;
  const metres = num('m|metres?|meters?');
  const distance = Number.isNaN(km) ? (Number.isNaN(metres) ? null : metres / 1000) : km;
  const clock = /(?:(\d+):)?(\d+):(\d\d)\b/.exec(part);
  // Also 1h10 and 1 hour 10.
  const long = new RegExp(`(${N})\\s*(?:hours?|hrs?|h)(?![a-z])\\s*(?:and\\s*)?(\\d+)?(?![.\\d])`).exec(part);
  const hours = Number(long?.[1] ?? 0);
  const mins = num('min|mins|minutes?') || Number(long?.[2] ?? 0);
  let minutes = clock ? Number(clock[1] ?? 0) * 60 + Number(clock[2]) + Number(clock[3]) / 60 : hours * 60 + mins;
  if (/\bhalf an hour\b/.test(part)) minutes = 30;
  else if (/\ban hour\b/.test(part)) minutes += 60;
  if (!minutes) return problem('How long did it take? Add the minutes.');
  if (minutes < 1 || minutes > 1440) return problem('That time can’t be right.');
  if (distance !== null && (distance <= 0 || distance > 300)) return problem('That distance can’t be right.');
  return { kind: 'sport', sport, minutes: Math.round(minutes * 10) / 10, distance_km: distance !== null && (sport === 'run' || sport === 'swim') ? Math.round(distance * 1000) / 1000 : null, effort: EFFORT.find(([, w]) => w.test(part))?.[0] ?? null };
}

const FILLER = /\b(i|did|do|done|ive|with|at|for|of|sets?|reps?|times|each|kg|kgs|kilos?|kilograms?|lbs?|pounds?|x|on|the|a|my|and|in|added|plus|easy|hard|medium|light|heavy|set)\b/g;

/** Your own names come first, then the library with its slips of the finger. */
function nameOf(part: string, known: Known[]): Known | null {
  const plain = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z]+/g, ' ').trim();
  const said = plain(part.replace(/\d+(?:\.\d+)?(?:kg|x)?/g, ' ')).replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
  if (!said) return null;
  const mine = known.find((k) => plain(k.name) === said || `${plain(k.name)}s` === said);
  if (mine) return mine;
  const hit = findExercise(said.split(' '));
  if (!hit) {
    // "Curls" is enough when there is only one kind of curl in the diary.
    const words = said.split(' ').map((w) => w.replace(/s$/, ''));
    const like = known.filter((k) => words.every((w) => w.length >= 3 && plain(k.name).split(' ').some((n) => n.replace(/s$/, '') === w)));
    return like.length === 1 ? like[0] : null;
  }
  // Holds, runs and stretches have no sets to log.
  const { exercise } = hit;
  if (!['lift', 'small', 'body'].includes(exercise.kind)) return null;
  const name = DRILLS[exercise.id]?.log?.name ?? exercise.name;
  return known.find((k) => k.name.toLowerCase() === name.toLowerCase()) ?? { name, bodyweight: Number(exercise.bodyweight), last_kg: null };
}

const MOST_SETS = 20;

/** "60 kg 3x8, 65 kg 2x5" is one exercise with two weights. */
function readLift(part: string, lift: Known, problem: (why: string) => Problem): Item {
  const weights = [...part.matchAll(new RegExp(String.raw`${N}\s*(?:kgs?|kilos?|kilograms?|lbs?|pounds?)\b`, 'g'))];
  if (weights.length < 2) return readSets(part, lift, problem);
  const weightFirst = !/\d/.test(part.slice(0, weights[0].index));
  const cuts = weightFirst ? weights.slice(1).map((m) => m.index) : weights.slice(0, -1).map((m) => m.index + m[0].length);
  const items = [0, ...cuts].map((from, i) => readSets(part.slice(from, cuts[i]), lift, problem));
  const wrong = items.find((i) => i.kind !== 'lift');
  return wrong ?? { ...(items[0] as LiftItem), sets: items.flatMap((i) => (i.kind === 'lift' ? i.sets : [])) };
}

function readSets(part: string, lift: Known, problem: (why: string) => Problem): Item {
  if (new RegExp(String.raw`${N}\s*(s|sec|secs|seconds?|min|mins|minutes?)\b`).test(part)) return problem('Sets need a number of reps. Holds in seconds can’t be saved here.');
  let rest = part.replace(/[a-z]+-(?=[a-z])/g, '');
  let kg: number | null = null;
  const take = (pattern: RegExp, use: (m: RegExpExecArray) => void) => {
    const m = pattern.exec(rest);
    if (!m) return false;
    use(m);
    rest = rest.replace(m[0], ' ');
    return true;
  };
  let sets = 0;
  let reps: number[] = [];
  const unit = String.raw`\s*(kgs?|kilos?|kilograms?|lbs?|pounds?)`;
  const kilos = (n: string, u?: string) => Math.round(Number(n) * (u && /^(lb|pound)/.test(u) ? LB : 1) * 100) / 100;

  // 60 kg x 8 x 3, and 60x8x3: weight, reps, sets.
  take(new RegExp(String.raw`(${N})${unit}\s*x\s*(\d+)(?:x(\d+))?\b`), (m) => { kg = kilos(m[1], m[2]); reps = [Number(m[3])]; sets = Number(m[4] ?? 1); })
    || take(new RegExp(String.raw`(${N})${unit}\b`), (m) => { kg = kilos(m[1], m[2]); });
  if (kg === null) take(new RegExp(String.raw`(?:\bat|\bwith|@)\s*(${N})(?!x|\s*(?:reps?|sets?))`), (m) => { kg = kilos(m[1]); });
  if (reps.length === 0) {
    take(/\b(\d+)\s*sets?\s*(?:of|x)?\s*(\d+)/, (m) => { sets = Number(m[1]); reps = [Number(m[2])]; })
      || take(/\b(\d+)\s*reps?\s*(?:x|for)?\s*(\d+)\s*(?:sets?|times)\b/, (m) => { sets = Number(m[2]); reps = [Number(m[1])]; })
      || take(new RegExp(String.raw`(?<![\d.x])(${N})x(\d+)(?:x(${N}))?(?![\d.x])`), (m) => {
        const [a, b, c] = [Number(m[1]), Number(m[2]), m[3] === undefined ? null : Number(m[3])];
        // Nobody does more than 10 sets of one thing, so a bigger first number is the weight.
        if (kg === null && a > 10) { kg = a; reps = [b]; sets = c ?? 1; }
        else { sets = a; reps = [b]; if (c !== null) kg ??= c; }
      });
  }
  const loose = [...rest.matchAll(new RegExp(`(?<![\\w.])(${N})(?![\\w.])`, 'g'))].map((m) => Number(m[1]));
  if (reps.length === 0) {
    // "bench 60 8 8 7": the first one is the weight when it is much bigger, or not whole.
    if (kg === null && !lift.bodyweight && loose.length > 1 && (!Number.isInteger(loose[0]) || loose[0] >= 20 || loose[0] > Math.max(...loose.slice(1)))) kg = loose.shift()!;
    reps = loose;
  } else if (kg === null && loose.length === 1) kg = loose[0];
  else if (loose.length > 0) return problem('Too many numbers. Try “60 kg 3x8”.');

  if (reps.length === 0) return problem('How many reps? Try “3x8”.');
  const list = sets > 0 && reps.length === 1 ? Array<number>(Math.min(sets, MOST_SETS + 1)).fill(reps[0]) : reps;
  if (list.length > MOST_SETS || list.some((r) => !Number.isInteger(r) || r < 1 || r > 200)) return problem('Those sets can’t be right. Try “60 kg 3x8”.');
  const remembered = kg === null && !lift.bodyweight;
  const weight: number | null = kg ?? (lift.bodyweight ? 0 : lift.last_kg);
  if (weight === null) return problem('What weight? Try “60 kg 3x8”.');
  if (weight > 500) return problem('That weight can’t be right.');
  return { kind: 'lift', name: lift.name, bodyweight: lift.bodyweight !== 0, sets: list.map((r) => ({ weight_kg: weight, reps: r })), remembered };
}

/** Lifting and resting, for the first guess of how long it took. Ours. */
export const guessMinutes = (sets: number) => Math.max(5, Math.round((sets * 3) / 5) * 5);

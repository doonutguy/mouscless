/**
 * The exercise library. It is part of the app, so it works without internet.
 * Texts and films are our own. An exercise that is also in the training plan
 * has the same id there (drills.ts).
 */
import type { Area } from '../pain.ts';
import { CALIS } from './calis.ts';
import { CARE_AND_MOBILITY } from './care.ts';
import { GYM } from './gym.ts';
import { CLIMB, JUMP, RUN, SWIM } from './sports.ts';
import type { Exercise, Gear, Pattern } from './types.ts';

export type { Exercise, Gear, Pattern, Sport } from './types.ts';
export { SPORTS } from './types.ts';

export const LIBRARY: Exercise[] = [...GYM, ...CALIS, ...RUN, ...JUMP, ...SWIM, ...CLIMB, ...CARE_AND_MOBILITY];
export const EXERCISES: Record<string, Exercise | undefined> = Object.fromEntries(LIBRARY.map((e) => [e.id, e]));

const all = (ids: string[]) => ids.flatMap((id) => EXERCISES[id] ?? []);
export const easierThan = (e: Exercise) => all(e.easier);
export const harderThan = (e: Exercise) => LIBRARY.filter((x) => x.easier.includes(e.id));

/** The library entry for a name from the diary. */
export function byName(name: string): Exercise | undefined {
  const wanted = name.trim().toLowerCase();
  return LIBRARY.find((e) => e.name.toLowerCase() === wanted) ?? LIBRARY.find((e) => e.aka.includes(wanted));
}

// What goes together

const PARTNERS: Partial<Record<Pattern, [Pattern[], why: string]>> = {
  squat: [['hinge', 'calf', 'core'], 'The front of your legs just worked, so add the back of them. Like tyres, you want both axles strong.'],
  lunge: [['hinge', 'core', 'pull'], 'Add something for the back of your legs, then something for your upper body.'],
  hinge: [['squat', 'core', 'pull'], 'You trained the back of your body. Now the front of the legs and your middle.'],
  calf: [['ankle', 'jump', 'squat'], 'Strong calves plus moving ankles make good springs.'],
  push: [['row', 'pull', 'shoulder'], 'For every push, do a pull. A tent pole needs ropes on both sides.'],
  press: [['pull', 'row', 'core'], 'After pushing up, pull down. It keeps your shoulders balanced.'],
  pull: [['push', 'press', 'core'], 'After pulling, push. Your shoulders like both directions.'],
  row: [['push', 'press', 'hinge'], 'After a row, a push. While one side works, the other rests.'],
  arms: [['pull', 'push'], 'Do these after the big pulls and pushes, not before.'],
  shoulder: [['push', 'pull'], 'Small shoulder work fits at the end, after the big lifts.'],
  core: [['hinge', 'squat', 'pull'], 'Train your middle after the heavy lifts. They need it fresh.'],
  full: [['back', 'hips'], 'That was the whole body. Finish with something calm.'],
  jump: [['squat', 'hinge', 'ankle'], 'Jump first, while you are fresh, then lift.'],
  sprint: [['hinge', 'hips', 'calf'], 'Sprint first. Then strengthen the hamstrings that slow your leg down.'],
  easy: [['calf', 'hips', 'core'], 'Easy running goes well with calves, hips and a strong middle.'],
  hard: [['hips', 'back'], 'Your tank is empty after this. Only gentle things now.'],
  swim: [['shoulder', 'chest', 'core'], 'Swimming pulls a lot. Look after the small muscles at the back of your shoulder.'],
  climb: [['push', 'wrist', 'shoulder'], 'Climbing is all pulling and gripping. Balance it with pushing and opening your hands.'],
  grip: [['wrist', 'push', 'shoulder'], 'After gripping, train the muscles that open your hand.'],
  neck: [['shoulder', 'back'], 'Neck and shoulders are neighbours, so train them together.'],
  back: [['hinge', 'hips', 'core'], 'A steady back plus strong hips. The hips should do the lifting.'],
  hips: [['squat', 'ankle', 'back'], 'Use your new range straight away, with an easy squat.'],
  ankle: [['calf', 'squat', 'easy'], 'Loose ankles first, then strong calves.'],
  wrist: [['shoulder', 'push'], 'Wrist and elbow like a strong shoulder above them.'],
  chest: [['row', 'shoulder', 'back'], 'Open the front, then strengthen the back so it stays open.'],
};

/** Patterns that carry the same idea, for when a pattern has nothing that fits. */
export const NEIGHBOURS: Partial<Record<Pattern, Pattern[]>> = {
  squat: ['lunge'], lunge: ['squat'], hinge: ['back', 'lunge'], push: ['press'], press: ['push', 'shoulder'], pull: ['row', 'shoulder'], row: ['pull', 'shoulder'],
  jump: ['squat', 'sprint'], sprint: ['hard', 'easy', 'jump'], hard: ['easy'], easy: ['hard'], full: ['core'], climb: ['pull', 'grip', 'row'], grip: ['pull', 'row'],
  core: ['back'], back: ['core'], swim: ['easy'], arms: ['pull', 'push'], shoulder: ['press'], calf: ['ankle'], ankle: ['calf'], neck: ['back'], wrist: ['shoulder'], chest: ['back'], hips: ['back'],
};

/** Special equipment a gym doesn't have. */
const NOT_IN_GYM: Gear[] = ['pool', 'climbwall', 'park'];
/** Things every home has, or that count as nothing. */
const HOUSEHOLD: Gear[] = ['step', 'space', 'pack'];
/** A bar over your neck or chest needs something that catches it. */
const NEEDS_RACK = ['squat', 'frontsquat', 'boxsquat', 'bench', 'incline'];

export type Where = 'gym' | 'home' | 'nothing';
/** `usualGear` is what you have at home, or what the exercise before it already used. */
export function possible(e: Exercise, where: Where, usualGear: Gear[] = []): boolean {
  if (where === 'home' && NEEDS_RACK.includes(e.id) && !usualGear.includes('rack')) return false;
  return e.gear.every((g) =>
    HOUSEHOLD.includes(g) || (g === 'table' && where === 'nothing') || (where === 'gym' ? !NOT_IN_GYM.includes(g) || usualGear.includes(g) : where === 'home' && usualGear.includes(g)));
}

export function goesWith(e: Exercise, where: Where = 'gym', gear: Gear[] = []): { why: string; list: Exercise[] } {
  const [patterns, why] = PARTNERS[e.pattern] ?? [[], ''];
  const near = (x: Exercise) => Math.abs(x.level - e.level) + (x.sport === e.sport ? 0 : 0.5);
  const list = patterns.flatMap((p) =>
    LIBRARY.filter((x) => x.pattern === p && x.id !== e.id && x.kind !== 'warm' && possible(x, where, where === 'home' ? gear : e.gear)).sort((a, b) => near(a) - near(b)).slice(0, 1));
  return { why, list };
}

// Search

const plain = (text: string) => text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export function searchLibrary(text: string, list = LIBRARY): Exercise[] {
  const words = plain(text).split(' ').filter(Boolean);
  if (words.length === 0) return list;
  const score = (e: Exercise) => {
    const names = plain([e.name, ...e.aka].join(' '));
    const rest = plain(e.works);
    let total = 0;
    for (const w of words) {
      const start = new RegExp(`(^| )${w}`);
      if (start.test(names)) total += 3;
      else if (start.test(rest)) total += 1;
      else return 0;
    }
    return total + (plain(e.name).startsWith(words[0]) ? 1 : 0);
  };
  return list.map((e) => ({ e, s: score(e) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.e);
}

export const hurts = (e: Exercise, sore: Area[]) => e.loads.filter((a) => sore.includes(a));

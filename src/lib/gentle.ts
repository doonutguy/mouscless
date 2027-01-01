/**
 * Going easy on a spot that is often sore. The exercises that ask most of it
 * make room for kinder ones that train nearly the same thing, instead of
 * leaving a hole in the session. The choices are ours. The knee ones follow
 * what tendon and front-of-knee programmes do: still holds and shallow, slow
 * strength work first, and less jumping, kneeling and pounding. They don't
 * treat anything.
 */
import type { ActivityKind } from './db.ts';
import { DRILLS, type Drill, type SessionKey } from './drills.ts';
import { EXERCISES, LIBRARY, possible } from './library/index.ts';
import { toDrill } from './library/swap.ts';
import type { Gear } from './library/types.ts';
import type { Area } from './pain.ts';
import type { Place } from './plan.ts';

/** Spots the plan knows a kinder version for. */
export const GENTLE_AREAS = ['knee', 'back', 'neck', 'elbow', 'wrist', 'ankle'] as const satisfies readonly Area[];
export type GentleArea = (typeof GENTLE_AREAS)[number];

/** Best first. The first one that fits the place and today's sore spots is used. */
const KINDER: Record<GentleArea, Record<string, string[]>> = {
  knee: {
    squat: ['boxsquat', 'chairsquat', 'hipthrust', 'hipbridge'],
    goblet: ['chairsquat', 'wallsit'],
    packsquat: ['chairsquat', 'wallsit'],
    splitsquat: ['wallsit', 'hipbridge', 'bridge'],
    couch: ['standhip'],
    jumps: ['swing', 'hipbridge'],
    jumpsup: ['hipthrust', 'bridge'],
    runwarmup: ['warmup'],
    sprints: ['hillsprints', 'bike'],
    nordic: ['legcurl', 'bridge'],
    fourbyfour: ['bikehard', 'bike', 'inclinewalk'],
    // Easy jogging grows slowly on its own, so it stays until the knee really hurts.
    longrun: [],
    squathold: ['anklerock'],
    stepdown: ['wallsit', 'hipbridge'],
    birddog: ['deadbug'],
    catcow: ['openbook'],
  },
  back: {
    squat: ['legpress', 'splitsquat'],
    packrdl: ['bridge', 'hipbridge'],
    dbrdl: ['hipthrust', 'bridge', 'hipbridge'],
    kbdeadlift: ['hipthrust', 'bridge', 'hipbridge'],
    boxsquat: ['legpress', 'wallsit', 'hipbridge'],
    deadlift: ['hipthrust', 'bridge'],
    rdl: ['hipthrust', 'bridge'],
    row: ['cablerow', 'towelrow'],
    ohp: ['dbpress', 'bandpress', 'pike'],
    jumps: ['jumpsup'],
    swing: ['hipthrust', 'bridge'],
    hollow: ['deadbug'],
  },
  neck: { pike: ['closepushup'], curlup: ['deadbug'] },
  elbow: {
    pullup: ['pulldown', 'bandpulldown', 'australian', 'packrow'],
    dip: ['chestpress', 'inclinepushup'],
    closepushup: ['inclinepushup'],
    row: ['cablerow'],
    climbhard: ['traverse'],
  },
  wrist: {
    bench: ['dbbench'],
    // A hand flat on the floor bends the wrist all the way back. A handle keeps it straight.
    pushup: ['handlepushup', 'packfloor', 'plank'],
    closepushup: ['handlepushup', 'packfloor', 'plank'],
    inclinepushup: ['handlepushup', 'packfloor', 'plank'],
    pike: ['dbpress', 'bandpress', 'packpress', 'handlepushup', 'plank'],
    birddog: ['deadbug'],
    catcow: ['openbook'],
    climbhard: ['traverse'],
  },
  ankle: {
    jumps: ['swing', 'hipbridge'],
    jumpsup: ['hipthrust', 'bridge'],
    runwarmup: ['warmup'],
    sprints: ['bikehard', 'bike', 'inclinewalk'],
    hillsprints: ['bikehard', 'bike', 'inclinewalk'],
    fourbyfour: ['bikehard', 'bike', 'inclinewalk'],
    climbhard: ['traverse'],
  },
};
/** Only for a day when it hurts too much: these are fine otherwise. */
const WHEN_SORE: Partial<Record<Area, Record<string, string[]>>> = {
  knee: { longrun: ['bike'] },
  neck: { swimeasy: ['backstroke'], swimset: ['backstroke'], catchup: ['backstroke'] },
};

const isGentle = (a: Area): a is GentleArea => (GENTLE_AREAS as readonly Area[]).includes(a);

/** Not in the plan, but a swap could offer them: the whole body on one bent knee, or landing on it. */
const ALSO_ROUGH: Partial<Record<GentleArea, string[]>> = {
  knee: ['pistol', 'boxpistol', 'bulgarian', 'stepup', 'walklunge', 'reverselunge', 'cossack', 'boxjump', 'bound', 'shuttle', 'burpee', 'skipping', 'pogo', 'childpose'],
  wrist: ['kneepushup', 'packpushup', 'declinepushup', 'handstand', 'hspu', 'frontsquat', 'bearcrawl', 'climber', 'burpee', 'downdog', 'cobra', 'getup', 'worldsgreatest'],
  ankle: ['boxjump', 'bound', 'shuttle', 'burpee', 'skipping', 'pogo'],
};

/** What swaps leave out as well. */
export const roughFor = (easyOn: Area[]): string[] =>
  easyOn.filter(isGentle).flatMap((a) => [...Object.keys(KINDER[a]).filter((id) => KINDER[a][id].length > 0), ...(ALSO_ROUGH[a] ?? [])]);


/**
 * After a short night, skill drops far more than strength or endurance (Craven
 * and others, Sports Medicine 2022). So what gets dangerous when you are clumsy
 * goes: falling, landing, full speed and fast swimming. Which exercises those
 * are is our own judgement. Null takes it out.
 */
const WHEN_TIRED: Record<string, string | null> = {
  climbhard: 'traverse',
  swimset: 'swimeasy',
  runwarmup: 'warmup',
  sprints: 'longrun',
  hillsprints: 'longrun',
  jumps: null,
  jumpsup: null,
  swing: null,
};
const POOL_ONLY = 'You are tired, so today only in a pool with a lifeguard, not in the sea.';

export function whenTired(drill: Drill): Drill | null {
  const to = WHEN_TIRED[drill.id];
  if (to === null) return null;
  const now = to === undefined ? drill : toDrill(EXERCISES[to]!);
  return EXERCISES[now.id]?.gear.includes('pool') ? { ...now, how: `${now.how.replace(/ In the sea,[^.]*\./, '')} ${POOL_ONLY}` } : now;
}

/** What a swap should not bring back on such a day. */
export const ROUGH_WHEN_TIRED: string[] = [
  ...Object.keys(WHEN_TIRED),
  ...LIBRARY.filter((e) => e.kind === 'jump' || e.kind === 'sprint').map((e) => e.id),
  'freestyle', 'butterfly', 'handstand', 'hspu', 'muscleup', 'getup', 'pistol',
];

/** Swaps saved earlier that day, before the app knew you were tired. */
export const safeSwaps = <S extends { to_id: string }>(swaps: S[], tired: boolean): S[] =>
  tired ? swaps.filter((s) => !ROUGH_WHEN_TIRED.includes(s.to_id)) : swaps;

/** The kinder version of an exercise, or the exercise itself when it is fine or nothing fits. */
export function kinder(drill: Drill, { easyOn, sore, place, gear = [], taken = [] }: { easyOn: Area[]; sore: Area[]; place: Place; /** What you have at home. */ gear?: Gear[]; /** Already in the session, so only when nothing else fits. */ taken?: string[] }): Drill {
  let now = drill;
  const seen = new Set([drill.id]);
  // A kind choice for the knee can be a hard one for the back, so look again after each change.
  for (let again = true; again; ) {
    again = false;
    for (const area of new Set([...sore, ...easyOn])) {
      const hurts = sore.includes(area);
      if (hurts && !now.loads.includes(area)) continue;
      const ids = [...(isGentle(area) ? (KINDER[area][now.id] ?? []) : []), ...(hurts ? (WHEN_SORE[area]?.[now.id] ?? []) : [])];
      const fits = ids
        .flatMap((id) => EXERCISES[id] ?? [])
        .filter((e) => !seen.has(e.id) && possible(e, place, [...gear, ...(EXERCISES[drill.id]?.gear ?? [])]))
        .map(toDrill)
        .filter((d) => !d.loads.some((a) => sore.includes(a)));
      const next = fits.find((d) => !taken.includes(d.id)) ?? fits[0];
      if (!next) continue;
      now = next;
      seen.add(next.id);
      again = true;
    }
  }
  return now;
}

/** A bike ride in place of a run must not be saved as a run: it has other distances and calories. */
export const savesAs = (key: SessionKey, saveAs: ActivityKind, drills: Drill[]): ActivityKind =>
  (key === 'long' || key === 'intervals') && drills.some((d) => d.id === 'bike' || d.id === 'bikehard') ? 'other' : saveAs;

/** Small habits for the other 23 hours. Common advice, with thin proof. */
export const HABITS: Record<GentleArea, string[]> = {
  knee: [
    'Kneel on something soft, or sit instead. Direct pressure on a sore spot keeps it sore.',
    'After a long time sitting with bent knees, stretch your legs out before you stand up.',
    'Add running, jumping and stairs slowly. One thing at a time, so you know what your knees think of it.',
    'Judge a session the next morning. No worse than before means the amount was right.',
  ],
  back: [
    'No single posture is perfect. The best one is the next one, so change how you sit every half hour.',
    'Stand up and walk for a minute or two whenever you can. In one study with office workers, short breaks made new back pain less common. They didn’t cure pain that was already there.',
    'Sleeping on your side? Try a pillow between your knees. On your back? Try one under your knees.',
  ],
  neck: [
    'Bring the screen up to your eyes, instead of your eyes down to the screen.',
    'Your pillow should fill the gap, so your nose points straight ahead and not up or down.',
    'Sleeping on your belly keeps your neck turned all night. Your side or back is kinder.',
  ],
  elbow: [
    'Grip less hard than you think you need. Bars, bags and the mouse all count.',
    'Leave a day between two days of pulling or climbing. Tendons are slower than muscles.',
  ],
  wrist: [
    'Keep your wrists straight when you type, and the mouse close to you.',
    'Push-ups: hold two dumbbells or push-up handles, so your wrists stay straight. Fists do that too, but handles are kinder to your knuckles.',
    'Dips and pull-ups on park bars keep your wrists straighter than anything flat on the floor.',
    'A wrist that still hurts long after an accident deserves a proper look by a doctor.',
  ],
  ankle: [
    'Run on flat, even ground first. Sand, stones and kerbs come later.',
    'Swollen, or you can’t put weight on it after a twist? Let a doctor look at it before you run.',
  ],
};

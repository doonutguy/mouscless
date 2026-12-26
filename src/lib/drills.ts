/**
 * The exercises in the plan, stored in the app so they work without internet.
 * Doses are ordinary starting points chosen by us, not a prescription.
 */
import type { ActivityKind } from './db.ts';
import type { Area } from './pain.ts';
import type { Quality } from './qualities.ts';

export type Dose = { sets: number; each: string } | { minutes: number };

export type Drill = {
  id: string;
  name: string;
  dose: Dose;
  how: string;
  loads: Area[];
  /** Name in the exercise list, when sets are logged for it. */
  log?: { name: string; bodyweight: boolean; goalReps: number };
  /** Takes its place every other week. */
  everyOther?: string;
  /** Replaces it when training at home. */
  home?: string;
};

const drill = (id: string, name: string, dose: Dose, how: string, loads: Area[], rest: Partial<Drill> = {}): Drill => ({
  id, name, dose, how, loads, ...rest,
});
const x = (sets: number, each: string): Dose => ({ sets, each });
const logged = (name: string, goalReps: number, bodyweight = false) => ({ name, bodyweight, goalReps });

const LIST: Drill[] = [
  drill('warmup', 'Warm up', { minutes: 8 }, 'Easy jog, bike or skipping, then leg swings, arm circles and a few slow squats. You are warming an engine, not racing it.', []),
  drill('runwarmup', 'Sprint warm-up', { minutes: 15 }, 'Jog 5 minutes. Then leg swings, high knees and heel flicks. Then 3 runs of 40 m, each a bit faster.', []),

  // Strength
  drill('squat', 'Back squat', x(3, '5 reps'), 'Bar on your upper back, feet about shoulder width. Sit down between your hips, push the floor away. Stop with 2 good reps left in you.', ['back', 'hip', 'knee'], { log: logged('Back squat', 5), home: 'splitsquat' }),
  drill('rdl', 'Romanian deadlift', x(3, '8 reps'), 'Soft knees, flat back. Push your hips back like closing a car door, until you feel the back of your legs.', ['back', 'hip'], { log: logged('Romanian deadlift', 8), home: 'bridge', everyOther: 'deadlift' }),
  drill('deadlift', 'Deadlift', x(3, '5 reps'), 'Bar over the middle of your feet, flat back, push the floor away. Put it down with control.', ['back', 'hip'], { log: logged('Deadlift', 5), home: 'bridge' }),
  drill('bench', 'Bench press', x(3, '5 reps'), 'Shoulder blades squeezed together, bar to the lower chest. Use a spotter or safety bars.', ['shoulder', 'elbow', 'wrist'], { log: logged('Bench press', 5), home: 'pushup' }),
  drill('ohp', 'Overhead press', x(3, '8 reps'), 'Squeeze your backside, press the bar up close to your face, finish with it over your ears.', ['shoulder', 'back'], { log: logged('Overhead press', 8), home: 'pike' }),
  drill('row', 'Barbell row', x(3, '8 reps'), 'Hips back, flat back, pull the bar to your belly button.', ['back', 'elbow'], { log: logged('Barbell row', 8), home: 'towelrow' }),
  drill('splitsquat', 'Split squat', x(3, '10 reps each side'), 'One foot forward, one back. Drop straight down until the back knee almost touches the floor.', ['knee', 'hip'], { log: logged('Split squat', 10, true) }),
  drill('bridge', 'One-leg hip bridge', x(3, '10 reps each side'), 'Lie on your back, one foot down. Push your hips up and squeeze at the top.', ['hip'], { log: logged('One-leg hip bridge', 10, true) }),
  drill('pike', 'Pike push-up', x(3, '8 reps'), 'Hips high like a tent. Lower the top of your head toward the floor.', ['shoulder', 'wrist', 'neck'], { log: logged('Pike push-up', 8, true) }),
  drill('towelrow', 'Row under a sturdy table', x(3, '8 reps'), 'Lie under a heavy table, hold the edge, pull your chest up. Check first that it cannot tip.', ['elbow', 'shoulder'], { log: logged('Table row', 8, true) }),

  // Calisthenics
  drill('pullup', 'Pull-up', x(4, '2 fewer than your best'), 'Straight arms to chin over the bar. No bar or not there yet? Step up and lower yourself for 5 slow seconds.', ['shoulder', 'elbow'], { log: logged('Pull-up', 8, true) }),
  drill('dip', 'Dip', x(3, '2 fewer than your best'), 'Lean forward a little, go down until your upper arms are level.', ['shoulder', 'elbow'], { log: logged('Dip', 8, true), home: 'closepushup' }),
  drill('closepushup', 'Narrow push-up', x(3, '10 reps'), 'Hands under your chest, elbows close to your body.', ['shoulder', 'elbow', 'wrist'], { log: logged('Narrow push-up', 10, true) }),
  drill('pushup', 'Push-up', x(4, '2 fewer than your best'), 'Body like a plank of wood. Too hard? Put your hands on a bench.', ['shoulder', 'elbow', 'wrist'], { log: logged('Push-up', 15, true) }),
  drill('hollow', 'Hollow hold', x(3, '20 s'), 'Lie down, lower back pressed into the floor, shoulders and legs a little up. A banana shape. Bend your knees if your back lifts.', ['back', 'hip']),
  drill('kneeraise', 'Lying leg raise', x(3, '10 reps'), 'Lie down and press your lower back into the floor. Lower your legs only as far as your back stays down.', ['hip'], { log: logged('Lying leg raise', 10, true) }),

  // Jumps and speed
  drill('jumps', 'Jump forward', x(4, '3 jumps'), 'Jump as far as you can and land soft and quiet, like a cat. Rest 90 seconds. Stop when jumps get shorter.', ['knee', 'ankle', 'hip', 'back']),
  drill('jumpsup', 'Jump up', x(4, '3 jumps'), 'Swing your arms and jump as high as you can. Reset fully between jumps. Rest 90 seconds.', ['knee', 'ankle', 'hip']),
  drill('sprints', 'Flying sprints', x(5, '30 m fast'), 'Build up over 30 metres, then run tall and fast for 30. Walk back and rest 3 minutes. Tired sprints don’t make you faster.', ['hip', 'knee', 'ankle', 'back']),
  drill('nordic', 'Slow hamstring lower', x(3, '4 reps'), 'Kneel with your feet held down. Lower your body forward as slowly as you can, then catch yourself with your hands.', ['knee'], {}),

  // Engine
  drill('fourbyfour', 'Hard run', x(4, '4 min, then 3 min easy'), 'Fast enough that you can say only a few words, but the same speed on all four.', ['knee', 'ankle', 'hip']),
  drill('longrun', 'Easy jog', { minutes: 30 }, 'Slow enough to talk in full sentences. If you can’t chat, slow down or walk a bit.', ['knee', 'ankle', 'hip']),
  drill('walk', 'Easy walk', { minutes: 15 }, 'Flat ground, relaxed arms, a pace where you can talk. Turn back if a leg feels weaker or the pain grows.', []),
  drill('cooldown', 'Cool down', { minutes: 5 }, 'Walk until your breathing is normal.', []),

  // Swimming
  drill('swimwarm', 'Easy warm-up lengths', { minutes: 6 }, 'Swim slowly, any stroke. Swim where a lifeguard or a friend can see you.', ['shoulder']),
  drill('catchup', 'Catch-up freestyle', x(4, '25 m'), 'One hand waits in front until the other one touches it. It teaches you to glide long, like a kayak.', ['shoulder', 'neck']),
  drill('swimset', 'Fast 50s', x(8, '50 m, then 30 s rest'), 'Fast, but the same time on every one. In the sea, count 40 strokes instead, stay close to the shore, and never swim alone. If they get much slower, rest longer. Always breathe when you need to.', ['shoulder', 'neck']),
  drill('swimeasy', 'Easy swim', { minutes: 20 }, 'Slow enough that you never fight for air. Change strokes, and rest when you need it. In the sea, stay close to the shore and never swim alone.', ['shoulder', 'neck']),

  // Climbing
  drill('climbwarm', 'Easy climbing', { minutes: 10 }, 'Big holds, far below your limit. Wake your fingers up in small steps before you pull hard.', ['shoulder', 'elbow', 'wrist']),
  drill('silentfeet', 'Silent feet', x(3, 'easy routes'), 'Put each foot down without a sound. Push with your legs like on a ladder, and let your arms stay long.', ['shoulder', 'elbow', 'wrist']),
  drill('climbhard', 'Hard climbs', x(5, 'tries, 3 min rest'), 'Near your limit, but you still move well. With a rope, check each other’s knot and belay every time. Without one, stay over mats and climb down when you can.', ['shoulder', 'elbow', 'wrist', 'ankle']),
  drill('deadhang', 'Dead hang', x(3, '20 s'), 'Hang from a bar with straight arms and shoulders a little away from your ears. Step down, don’t drop.', ['shoulder', 'elbow', 'wrist']),
  drill('scappull', 'Shoulder-blade pull', x(2, '8 reps'), 'Hang with straight arms. Pull only your shoulder blades down, then let go slowly.', ['shoulder']),

  // Neck
  drill('chintuck', 'Chin tucks', x(2, '10 reps'), 'Pull your chin straight back, as if making a double chin. Hold 3 seconds.', ['neck']),
  drill('neckpush', 'Neck push', x(1, '10 s each way'), 'Press your hand on your forehead, then the back, then each side. Your head pushes back gently and does not move.', ['neck']),
  drill('neckturn', 'Neck turns and tilts', x(1, '10 each side'), 'Turn slowly to look over your shoulder, then tilt your ear toward it. Only as far as feels easy.', ['neck']),
  // Back
  drill('birddog', 'Bird dog', x(2, '6 each side, 8 s'), 'On hands and knees, reach out one arm and the other leg. Keep your back still enough to carry a cup of tea.', ['back']),
  drill('sideplank', 'Side plank', x(3, '20 s each side'), 'Up on one elbow, body in one line. Easier: bend your knees.', ['back', 'shoulder']),
  drill('curlup', 'Small curl-up', x(2, '6 reps, 8 s'), 'One knee bent, hands under your lower back. Lift only your head and shoulders a little.', ['back', 'neck']),
  drill('standback', 'Standing back bend', x(1, '8 slow reps'), 'Hands on your lower back, knees straight. Lean back a little, look up at the ceiling, come back. It is the opposite of slouching.', ['back']),
  // Joints
  drill('calf', 'Slow calf raise', x(3, '12 each side'), 'On one leg, 2 seconds up and 3 seconds down.', ['ankle']),
  drill('wallsit', 'Wall sit', x(3, '30 to 45 s'), 'Back against a wall, slide down as far as your knees like it and hold still. Higher is easier. It works your thighs without moving the knee.', ['knee']),
  drill('hipbridge', 'Hip bridge', x(3, '12 reps'), 'Lie on your back, feet flat. Push your hips up, squeeze for 2 seconds, lower slowly.', ['hip']),
  drill('stepdown', 'Slow step-down', x(2, '8 each side'), 'Stand on a stair. Lower the other heel to the floor in 3 seconds. Keep your knee over your toes.', ['knee', 'hip']),
  drill('turnout', 'Shoulder turn-out', x(2, '12 each side'), 'Elbow at your side, bent. Turn your hand outward against a band, or lying on your side with a light weight.', ['shoulder']),
  drill('wrists', 'Wrist and elbow care', x(2, '12 reps'), 'Forearm on your knee, holding something light. Lift with your wrist, lower for 3 seconds. Palm up, then palm down.', ['wrist', 'elbow']),
  // Mobility
  drill('squathold', 'Deep squat hold', x(2, '45 s'), 'Sit in your deepest squat with your heels down. Hold a door frame if you need to.', ['knee', 'hip', 'ankle']),
  drill('anklerock', 'Knee-to-wall rocks', x(2, '12 each side'), 'Foot flat near a wall. Rock your knee to the wall and back without lifting your heel.', ['ankle']),
  drill('hipswitch', 'Hip switches', x(2, '8 each side'), 'Sit with your knees bent and feet wide. Drop both knees to one side, then the other.', ['hip']),
  drill('legswings', 'Leg swings', x(1, '12 each side'), 'Hold a wall. Swing one leg forward and back, then side to side, loose like a church bell.', ['hip']),
  drill('catcow', 'Cat and cow', x(2, '8 reps'), 'On hands and knees, round your back like an angry cat, then let your belly sink. Slowly.', ['back']),
  drill('openbook', 'Open book', x(2, '8 each side'), 'Lie on your side, knees bent, arms in front. Open the top arm to the other side like the cover of a book.', []),
  // Flexibility
  drill('hamstretch', 'Back of the leg stretch', x(2, '30 s each side'), 'Heel on a low step, leg straight. Push your hips back with a flat back. A pull is fine, pain is not.', ['back']),
  drill('couch', 'Front of the hip stretch', x(2, '30 s each side'), 'Kneel on one knee, squeeze your backside and lean forward a little.', ['hip', 'knee']),
  drill('chest', 'Doorway chest stretch', x(2, '30 s each side'), 'Forearm on a door frame. Turn your body away until your chest opens.', ['shoulder']),
];

export const DRILLS: Record<string, Drill> = Object.fromEntries(LIST.map((d) => [d.id, d]));

export type SessionKey =
  | 'lower' | 'upper' | 'calis' | 'climb' | 'speed'
  | 'intervals' | 'swimhard' | 'long' | 'swimeasy' | 'flow' | 'armor' | 'desk';

export type Session = {
  name: string;
  why: string;
  trains: Quality[];
  drills: string[];
  /** What it is saved as in the diary. Null saves only a tick. */
  saveAs: 'workout' | ActivityKind | null;
};

export const SESSIONS: Record<SessionKey, Session> = {
  lower: { name: 'Strong legs', why: 'A bigger engine block. Every jump, sprint and kick is built on it.', trains: ['strength', 'joints', 'back'], saveAs: 'workout', drills: ['warmup', 'legswings', 'squat', 'rdl', 'splitsquat', 'calf', 'couch'] },
  upper: { name: 'Strong upper body', why: 'Pushing and pulling, so your shoulders stay balanced like a well-hung door.', trains: ['strength', 'calisthenics', 'neck'], saveAs: 'workout', drills: ['warmup', 'openbook', 'bench', 'pullup', 'ohp', 'row', 'turnout', 'neckpush'] },
  calis: { name: 'Calisthenics', why: 'Your body is the weight. Strength you can use anywhere.', trains: ['calisthenics', 'strength', 'mobility'], saveAs: 'workout', drills: ['warmup', 'scappull', 'pullup', 'dip', 'pushup', 'hollow', 'kneeraise', 'squathold'] },
  climb: { name: 'Climbing', why: 'A puzzle for your whole body: grip, pull, balance and reach.', trains: ['calisthenics', 'strength', 'mobility'], saveAs: 'climb', drills: ['climbwarm', 'silentfeet', 'climbhard', 'deadhang', 'pushup', 'wrists'] },
  speed: { name: 'Speed and jumps', why: 'Short, fast and fresh. A cheetah sprints, then rests.', trains: ['speed', 'explosiveness'], saveAs: 'other', drills: ['runwarmup', 'jumps', 'jumpsup', 'sprints', 'nordic', 'cooldown'] },
  intervals: { name: 'Hard run', why: 'Teaches your heart to pump more with each beat.', trains: ['stamina', 'endurance'], saveAs: 'run', drills: ['warmup', 'legswings', 'fourbyfour', 'cooldown'] },
  swimhard: { name: 'Hard swim', why: 'The same work for your heart as a hard run, with no pounding on your knees.', trains: ['stamina', 'endurance'], saveAs: 'swim', drills: ['swimwarm', 'catchup', 'swimset'] },
  long: { name: 'Easy jog', why: 'Builds the big fuel tank. Slow is the point.', trains: ['endurance'], saveAs: 'run', drills: ['longrun', 'cooldown'] },
  swimeasy: { name: 'Easy swim', why: 'Builds the fuel tank while the water carries your joints.', trains: ['endurance', 'joints'], saveAs: 'swim', drills: ['catchup', 'swimeasy'] },
  flow: { name: 'Loosen up', why: 'About 20 minutes of oil for the hinges. Easy enough for a rest day.', trains: ['mobility', 'flexibility', 'back', 'joints', 'neck'], saveAs: null, drills: ['catcow', 'openbook', 'hipswitch', 'squathold', 'anklerock', 'turnout', 'neckturn', 'hamstretch', 'chest'] },
  desk: { name: 'Desk break', why: 'Two minutes to undo sitting. A door that never moves gets rusty hinges.', trains: ['neck', 'back', 'mobility'], saveAs: null, drills: ['standback', 'chest', 'chintuck', 'neckturn'] },
  armor: { name: 'Daily armor', why: 'About 10 minutes for your neck, back, joints and movement. Like brushing your teeth, small and every day.', trains: ['neck', 'back', 'joints', 'mobility', 'flexibility'], saveAs: null, drills: [] },
};

/** No pool, no wall or no gym today: what does nearly the same job. */
export const SWAP: Partial<Record<SessionKey, SessionKey>> = {
  intervals: 'swimhard',
  swimhard: 'intervals',
  long: 'swimeasy',
  swimeasy: 'long',
  calis: 'climb',
  climb: 'calis',
  lower: 'calis',
  upper: 'calis',
};
export const isSession = (key: string): key is SessionKey => key in SESSIONS;

/** One from each row, moving along by a day at a time. */
export const ARMOR: Record<'neck' | 'back' | 'joints' | 'mobility' | 'flexibility', string[]> = {
  neck: ['chintuck', 'neckpush', 'neckturn'],
  back: ['birddog', 'sideplank', 'curlup'],
  joints: ['calf', 'turnout', 'stepdown', 'wrists'],
  mobility: ['squathold', 'anklerock', 'hipswitch'],
  flexibility: ['hamstretch', 'couch', 'chest'],
};

/** Gentle exercises for a sore area. Shown only while pain is low. */
export const CARE: Record<Area, string[]> = {
  neck: ['neckturn', 'chintuck', 'neckpush'],
  back: ['birddog', 'curlup', 'sideplank'],
  shoulder: ['turnout', 'chest'],
  elbow: ['wrists'],
  wrist: ['wrists'],
  hip: ['hipswitch', 'bridge', 'couch'],
  knee: ['wallsit', 'hipbridge', 'calf', 'stepdown'],
  ankle: ['calf', 'anklerock'],
};

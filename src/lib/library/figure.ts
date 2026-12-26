/**
 * The moving stick figure. A pose says where the hips, hands and feet are and
 * how the back leans. Elbows and knees are worked out from that, so hands and
 * feet stay where they belong while the figure moves. All drawn by us.
 *
 * The drawing is 100 wide and 100 high, y goes down, and the floor is at 92.
 * The figure looks to the right.
 */
export type Point = [x: number, y: number];

export type Pose = {
  hip: Point;
  /** Lean of the back in degrees: 0 upright, 90 face down, -90 on the back. */
  torso: number;
  /** Near and far side. One point is used for both. */
  hands: Point[];
  feet: Point[];
  /** Where the toes point: 0 is right, 90 down. */
  toes?: number[];
  /** Head tilt on top of the back's lean. */
  head?: number;
  /** How far the back bulges out. 0 is flat. */
  round?: number;
  /** How far the shoulders are pulled up toward the ears. */
  shrug?: number;
  /** From the front only: how much of the back you still see when it leans toward you. 1 is all. */
  tall?: number;
};

/** Something in the picture that is not the body. `hands`, `shoulders`, `hips` and `feet` move along. */
export type Prop =
  | { is: 'plate' | 'dumbbell' | 'kettlebell' | 'ball'; on: 'hands' | 'shoulders' | 'hips' | 'chest' }
  | { is: 'bar' | 'hold'; at: Point }
  | { is: 'block'; from: Point; to: Point }
  | { is: 'line'; from: Point; to: Point }
  | { is: 'cable'; from: Point }
  | { is: 'water'; y: number }
  | { is: 'nofloor' };

export type Move = {
  /** Two poses go back and forth. With `cycle`, the last pose leads back to the first. */
  poses: Pose[];
  cycle?: boolean;
  /** Starts over after the last pose, without going back. For things that travel. */
  cut?: boolean;
  /** Seconds for one round. */
  time?: number;
  /** Seen from the front instead of the side. */
  front?: boolean;
  /** Bend these the other way: knees or elbows. */
  flip?: ('knees' | 'elbows')[];
  props?: Prop[];
  /** The mistake people make most, as a pose to compare with. */
  wrong?: { pose: Pose; text: string };
};

export const FLOOR = 92;
const TORSO = 26;
const NECK = 10;
const UPPER_ARM = 13;
const FOREARM = 12;
const THIGH = 19;
const SHIN = 19;
const FOOT = 6;
const HEAD = 5.2;

export type Shape =
  | { kind: 'limb'; tone: 'near' | 'far' | 'gear' | 'faint' | 'gap'; d: string; width: number }
  | { kind: 'disc'; tone: 'near' | 'far' | 'gear'; at: Point; r: number; hollow?: boolean };

const rad = (deg: number) => (deg * Math.PI) / 180;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixPoint = (a: Point, b: Point, t: number): Point => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const both = <V>(list: V[]): [V, V] => [list[0], list[1] ?? list[0]];

export function mixPose(a: Pose, b: Pose, t: number): Pose {
  const pair = (p: Point[], q: Point[]) => [0, 1].map((i) => mixPoint(both(p)[i], both(q)[i], t));
  const [ta, tb] = [both(a.toes ?? [0]), both(b.toes ?? [0])];
  return {
    hip: mixPoint(a.hip, b.hip, t),
    torso: mix(a.torso, b.torso, t),
    hands: pair(a.hands, b.hands),
    feet: pair(a.feet, b.feet),
    toes: [mix(ta[0], tb[0], t), mix(ta[1], tb[1], t)],
    head: mix(a.head ?? 0, b.head ?? 0, t),
    round: mix(a.round ?? 0, b.round ?? 0, t),
    shrug: mix(a.shrug ?? 0, b.shrug ?? 0, t),
    tall: mix(a.tall ?? 1, b.tall ?? 1, t),
  };
}

/** The pose at a moment from 0 to 1 in one round. Slows down at the ends, like a real rep. */
export function poseAt(move: Move, at: number): Pose {
  const { poses } = move;
  if (poses.length === 1) return poses[0];
  // A move that starts over waits a moment on its last pose.
  const stops = move.cycle || move.cut ? poses.length : (poses.length - 1) * 2;
  const place = (((at % 1) + 1) % 1) * stops;
  const from = Math.floor(place);
  if (move.cut && from === poses.length - 1) return poses[from];
  const index = (i: number) => (move.cycle ? i % poses.length : i < poses.length ? i : stops - i);
  const t = place - from;
  return mixPose(poses[index(from)], poses[index(from + 1)], move.cycle ? t : (1 - Math.cos(Math.PI * t)) / 2);
}

/** Two bones from `root` that reach for `goal`. Returns the joint and where the end really gets to. */
export function reach(root: Point, goal: Point, first: number, second: number, side: number): [joint: Point, end: Point] {
  const [dx, dy] = [goal[0] - root[0], goal[1] - root[1]];
  const wanted = Math.hypot(dx, dy) || 0.001;
  const far = Math.min(first + second - 0.05, Math.max(Math.abs(first - second) + 0.05, wanted));
  const [ux, uy] = [dx / wanted, dy / wanted];
  const along = (first * first - second * second + far * far) / (2 * far);
  const out = Math.sqrt(Math.max(0, first * first - along * along)) * side;
  return [
    [root[0] + ux * along + uy * out, root[1] + uy * along - ux * out],
    [root[0] + ux * far, root[1] + uy * far],
  ];
}

export type Skeleton = { shoulder: Point; head: Point; arms: [Point, Point, Point][]; legs: [Point, Point, Point][] };

export function skeleton(move: Move, pose: Pose): Skeleton {
  const up = rad(pose.torso);
  const long = TORSO * (pose.tall ?? 1);
  const shoulder: Point = [pose.hip[0] + long * Math.sin(up), pose.hip[1] - long * Math.cos(up)];
  const shrug = pose.shrug ?? 0;
  const armRoot: Point = [shoulder[0] + shrug * Math.sin(up), shoulder[1] - shrug * Math.cos(up)];
  const look = rad(pose.torso + (pose.head ?? 0));
  const head: Point = [shoulder[0] + NECK * Math.sin(look), shoulder[1] - NECK * Math.cos(look)];
  const [hands, feet] = [both(pose.hands), both(pose.feet)];
  const limb = (root: Point, goal: Point, a: number, b: number, side: number, i: number): [Point, Point, Point] => {
    if (!move.front) return [root, ...reach(root, goal, a, b, side)];
    // From the front, joints bend away from the middle of the body.
    const away = (i === 0 ? 1 : -1) * (move.flip?.includes(a === THIGH ? 'knees' : 'elbows') ? -1 : 1);
    const [one, other] = [1, -1].map((s) => reach(root, goal, a, b, s));
    const best = (one[0][0] - other[0][0]) * away >= 0 ? one : other;
    return [root, ...best];
  };
  const wide = (p: Point, by: number, i: number): Point => {
    if (!move.front) return p;
    const s = i === 0 ? by : -by;
    return [p[0] + s * Math.cos(up), p[1] + s * Math.sin(up)];
  };
  const knees = move.flip?.includes('knees') ? -1 : 1;
  const elbows = move.flip?.includes('elbows') ? 1 : -1;
  return {
    shoulder,
    head,
    arms: [0, 1].map((i) => limb(wide(armRoot, 6, i), hands[i], UPPER_ARM, FOREARM, elbows, i)),
    legs: [0, 1].map((i) => limb(wide(pose.hip, 3.5, i), feet[i], THIGH, SHIN, knees, i)),
  };
}

const n = (x: number) => Math.round(x * 10) / 10;
const path = (points: Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${n(p[0])} ${n(p[1])}`).join('');

/** Everything to draw for one pose, from back to front. */
export function draw(move: Move, pose: Pose): Shape[] {
  const { shoulder, head, arms, legs } = skeleton(move, pose);
  const shapes: Shape[] = [];
  const line = (tone: 'near' | 'far' | 'gear' | 'faint' | 'gap', points: Point[], width: number) =>
    shapes.push({ kind: 'limb', tone, d: path(points), width });
  const props = move.props ?? [];
  const water = props.find((p) => p.is === 'water');
  if (water) {
    const wave = Array.from({ length: 27 }, (_, i) => `q2.1 ${i % 2 ? 1.6 : -1.6} 4.2 0t4.2 0`).join('');
    shapes.push({ kind: 'limb', tone: 'faint', d: `M-60 ${water.y}${wave}`, width: 1.4 });
  } else if (!props.some((p) => p.is === 'nofloor')) line('faint', [[-60, FLOOR + 2], [160, FLOOR + 2]], 1.4);

  for (const p of props) {
    if (p.is === 'block') {
      const [[x1, y1], [x2, y2]] = [p.from, p.to];
      shapes.push({ kind: 'limb', tone: 'faint', d: `M${x1} ${y1}L${x2} ${y1}L${x2} ${y2}L${x1} ${y2}Z`, width: 1.8 });
    }
    if (p.is === 'line') line('faint', [p.from, p.to], 2.2);
    if (p.is === 'bar') shapes.push({ kind: 'disc', tone: 'gear', at: p.at, r: 3 });
    if (p.is === 'hold') shapes.push({ kind: 'disc', tone: 'gear', at: p.at, r: 2.1 });
    if (p.is === 'cable') line('gear', [p.from, arms[0][2]], 0.9);
  }

  const foot = (i: number): Point => {
    const a = rad(both(pose.toes ?? [0])[i]);
    const [x, y] = legs[i][2];
    if (move.front) return [x + (i === 0 ? 2.5 : -2.5), y + 1.5];
    return [x + FOOT * Math.cos(a), y + FOOT * Math.sin(a)];
  };
  line('far', arms[1], 4);
  line('far', [...legs[1], foot(1)], 4.6);
  if (!move.front) line('gap', [...legs[0], foot(0)], 7.4);
  line('near', [...legs[0], foot(0)], 5);
  const up = rad(pose.torso);
  const bulge = pose.round ?? 0;
  const middle: Point = [
    (pose.hip[0] + shoulder[0]) / 2 - 2 * bulge * Math.cos(up),
    (pose.hip[1] + shoulder[1]) / 2 - 2 * bulge * Math.sin(up),
  ];
  shapes.push({
    kind: 'limb',
    tone: 'near',
    d: `M${n(pose.hip[0])} ${n(pose.hip[1])}Q${n(middle[0])} ${n(middle[1])} ${n(shoulder[0])} ${n(shoulder[1])}`,
    width: move.front ? 9 : 7.5,
  });
  if (move.front) line('near', [arms[1][0], arms[0][0]], 5);
  line('near', [shoulder, head], 3);
  shapes.push({ kind: 'disc', tone: 'near', at: head, r: HEAD });

  const spot = (on: string): Point[] => {
    if (on === 'hands') return [arms[0][2], arms[1][2]];
    if (on === 'hips') return [[pose.hip[0] + 5 * Math.cos(up), pose.hip[1] + 5 * Math.sin(up)]];
    if (on === 'chest') return [[shoulder[0] + 6 * Math.cos(up), shoulder[1] + 6 * Math.sin(up)]];
    return [[shoulder[0] - 4 * Math.cos(up), shoulder[1] - 4 * Math.sin(up)]];
  };
  // A thin gap keeps the near arm from melting into the body.
  if (!move.front) line('gap', arms[0], 7);
  line('near', arms[0], 4.4);
  for (const p of props) {
    if (!('on' in p)) continue;
    const at = spot(p.on);
    if (p.is === 'plate') {
      const middleOf: Point = at.length > 1 && move.front ? [(at[0][0] + at[1][0]) / 2, (at[0][1] + at[1][1]) / 2] : at[0];
      if (move.front) {
        line('gear', [[middleOf[0] - 26, middleOf[1]], [middleOf[0] + 26, middleOf[1]]], 1.6);
        for (const x of [-24, 24]) line('gear', [[middleOf[0] + x, middleOf[1] - 6], [middleOf[0] + x, middleOf[1] + 6]], 3);
      } else {
        shapes.push({ kind: 'disc', tone: 'gear', at: middleOf, r: 7.5, hollow: true });
        shapes.push({ kind: 'disc', tone: 'gear', at: middleOf, r: 1.6 });
      }
    }
    if (p.is === 'dumbbell') for (const [x, y] of at) line('gear', [[x - 3, y], [x + 3, y]], 4.6);
    if (p.is === 'kettlebell') shapes.push({ kind: 'disc', tone: 'gear', at: [at[0][0] + 2.5 * Math.sin(up), at[0][1] + 4], r: 4 });
    if (p.is === 'ball') shapes.push({ kind: 'disc', tone: 'gear', at: at[0], r: 4.6 });
  }
  return shapes;
}

export type View = { x: number; y: number; width: number; height: number };

/** The part of the drawing the figure needs, so that exercises on the floor aren't tiny. */
export function viewOf(move: Move): View {
  const xs: number[] = [];
  const ys: number[] = [];
  const poses = Array.from({ length: 17 }, (_, i) => poseAt(move, i / 17)).concat(move.poses, move.wrong ? [move.wrong.pose] : []);
  for (const pose of poses) {
    const { head, arms, legs } = skeleton(move, pose);
    for (const [x, y] of [...arms.flat(), ...legs.flat()]) xs.push(x - 9, x + 9), ys.push(y - 5, y + 4);
    xs.push(head[0] - 8, head[0] + 8);
    ys.push(head[1] - 7, head[1] + 7);
  }
  for (const p of move.props ?? []) {
    if (p.is === 'hold' || p.is === 'bar') xs.push(p.at[0] - 4, p.at[0] + 4), ys.push(p.at[1] - 4, p.at[1] + 4);
    if (p.is === 'block') xs.push(p.from[0], p.to[0]), ys.push(p.from[1], p.to[1] + 4);
    if ('on' in p && p.is === 'plate') ys.push(Math.min(...ys) - 3);
  }
  if (!move.props?.some((p) => p.is === 'nofloor' || p.is === 'water')) ys.push(FLOOR + 5);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [width, height] = [Math.max(...xs) - x, Math.max(...ys) - y];
  // Never closer than this, or a small move would look like a giant.
  const tall = Math.max(height, 62);
  return { x: n(x), y: n(y - (tall - height)), width: n(width), height: n(tall) };
}

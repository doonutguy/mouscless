/** Turns GPS readings into distance, splits and top speed. Works without internet. */
export type TrackPoint = {
  at: number;
  /** Goes up by one after each pause, so the walk to the tap doesn't count. */
  segment: number;
  lat: number;
  lon: number;
  accuracy: number | null;
  /** Metres per second, measured by the GPS chip. */
  speed: number | null;
};

export type TrackKind = 'run' | 'soccer' | 'other';

/** Readings vaguer than this many metres are ignored. */
const MAX_ACCURACY = 25;
const MAX_ACCURACY_FOR_SPEED = 12;
/** Smaller moves are GPS wobble. The distance is added once the move gets bigger. */
const MIN_STEP = 5;
/** Below this the person stands still, whatever the position says. */
const STILL = 0.4;
/** Faster than this is a GPS jump. Bolt peaked at 12.4 m/s. "Other" can be cycling. */
const MAX_SPEED: Record<TrackKind, number> = { run: 12.5, soccer: 12.5, other: 30 };
/** A top speed must show in this many readings in a row, so one bad reading can't set it. */
const SPEED_READINGS = 3;
const SPEED_WINDOW_MS = 5000;

const RADIUS = 6_371_000;
const rad = (deg: number) => (deg * Math.PI) / 180;

type Place = { lat: number; lon: number };

export function metresBetween(a: Place, b: Place): number {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * RADIUS * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type Track = {
  metres: number;
  /** Metres per second. Null until there is a steady reading. */
  topSpeed: number | null;
  /** Milliseconds for each full kilometre. */
  splits: number[];
  route: [lat: number, lon: number][];
  /** The last good reading, or null while still searching for satellites. */
  last: TrackPoint | null;
};

type Working = Track & { anchor: TrackPoint | null; movedMs: number; splitStart: number; recent: TrackPoint[] };

export const emptyTrack = (): Working => ({
  metres: 0,
  topSpeed: null,
  splits: [],
  route: [],
  last: null,
  anchor: null,
  movedMs: 0,
  splitStart: 0,
  recent: [],
});

/** Adds newer readings to a track and returns a new one. */
export function extendTrack(track: Working, points: TrackPoint[], kind: TrackKind): Working {
  const t: Working = { ...track, splits: [...track.splits], route: [...track.route], recent: [...track.recent] };
  for (const p of points) {
    if (p.accuracy === null || p.accuracy > MAX_ACCURACY) continue;
    if (t.last && p.at <= t.last.at) continue;
    t.last = p;
    countSpeed(t, p, kind);
    if (!t.anchor || t.anchor.segment !== p.segment) {
      t.anchor = p;
      t.route.push(place(p));
      continue;
    }
    const step = metresBetween(t.anchor, p);
    const ms = p.at - t.anchor.at;
    if (step < MIN_STEP || step / (ms / 1000) > MAX_SPEED[kind]) continue;
    if (p.speed !== null && p.speed < STILL) continue;
    const before = t.metres;
    t.metres += step;
    for (let km = Math.floor(before / 1000) + 1; km * 1000 <= t.metres; km++) {
      const at = t.movedMs + ((km * 1000 - before) / step) * ms;
      t.splits.push(Math.round(at - t.splitStart));
      t.splitStart = at;
    }
    t.movedMs += ms;
    t.anchor = p;
    t.route.push(place(p));
  }
  return t;
}

function countSpeed(t: Working, p: TrackPoint, kind: TrackKind) {
  const good = p.speed !== null && p.accuracy! <= MAX_ACCURACY_FOR_SPEED && p.speed <= MAX_SPEED[kind];
  if (!good) {
    t.recent = [];
    return;
  }
  t.recent = [...t.recent.filter((r) => r.segment === p.segment), p].slice(-SPEED_READINGS);
  if (t.recent.length < SPEED_READINGS || p.at - t.recent[0].at > SPEED_WINDOW_MS) return;
  const held = Math.min(...t.recent.map((r) => r.speed!));
  if (held >= STILL && held > (t.topSpeed ?? 0)) t.topSpeed = held;
}

/** Five decimals is about a metre. */
const place = (p: Place): [number, number] => [Number(p.lat.toFixed(5)), Number(p.lon.toFixed(5))];

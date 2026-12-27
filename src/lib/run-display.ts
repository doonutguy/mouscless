/** The numbers of a recording for the lock screen. */
import { formatPace, trim } from './numbers.ts';
import { emptyTrack, extendTrack, type Track, type TrackKind, type TrackPoint } from './track.ts';

export type RunNumbers = {
  kind: string;
  elapsedMs: number;
  distance: string;
  average: string;
  top: string;
  pace: string;
  lastKm: string;
  speed: string;
};

/** As often as the app wakes up with the screen off. The clock ticks without the app. */
const SHOW_EVERY_MS = 10_000;
/** An average over the first few steps would only jump around. Same as on the run screen. */
const MIN_KM = 0.05;
const NONE = '–';

const kmh = (metresPerSecond: number) => trim(metresPerSecond * 3.6);

export function runNumbers(track: Track, kind: string, elapsedMs: number): RunNumbers {
  const km = track.metres / 1000;
  const enough = km >= MIN_KM && elapsedMs > 0;
  return {
    kind,
    elapsedMs,
    distance: km.toFixed(2),
    average: enough ? kmh(track.metres / (elapsedMs / 1000)) : NONE,
    top: track.topSpeed === null ? NONE : kmh(track.topSpeed),
    pace: enough ? formatPace(elapsedMs / 60_000 / km) : NONE,
    lastKm: track.splits.length > 0 ? formatPace(track.splits[track.splits.length - 1] / 60_000) : NONE,
    speed: track.last?.speed == null ? NONE : kmh(track.last.speed),
  };
}

type Recording = { id: number; kind: TrackKind; name: string; elapsedMs: number };

/** Only reads what is new since the last look, so a long run costs no more than a short one. */
export function createRunDisplay(show: (numbers: RunNumbers) => boolean) {
  let id: number | null = null;
  let track = emptyTrack();
  let after = 0;
  let next = 0;
  let busy = false;
  return async (run: Recording, points: (after: number) => Promise<TrackPoint[]>, now: number): Promise<void> => {
    if (id !== run.id) {
      id = run.id;
      track = emptyTrack();
      after = 0;
      next = 0;
    }
    if (busy || now < next) return;
    busy = true;
    try {
      const fresh = await points(after);
      if (fresh.length > 0) {
        after = fresh[fresh.length - 1].at;
        track = extendTrack(track, fresh, run.kind);
        // The route isn't shown, and would only grow.
        track.route = [];
      }
      // Android can take a moment to put up the notification. Then the next reading tries again.
      if (show(runNumbers(track, run.name, run.elapsedMs))) next = now + SHOW_EVERY_MS;
    } finally {
      busy = false;
    }
  };
}

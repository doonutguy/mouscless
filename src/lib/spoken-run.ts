/** Says each full kilometre of a run. Called for every GPS reading, also with the screen off. */
import { emptyTrack, extendTrack, type TrackPoint } from './track.ts';

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function spokenTime(ms: number): string {
  const s = Math.round(ms / 1000);
  const parts = [plural(Math.floor(s / 60), 'minute'), ...(s % 60 ? [`${s % 60}`] : [])];
  return parts.join(' ');
}

export function sayKilometre(splits: number[]): string {
  const km = splits.length;
  const last = splits[km - 1];
  const text = `${plural(km, 'kilometre')}. ${km > 1 ? 'The last one took' : 'It took'} ${spokenTime(last)}.`;
  return km > 1 ? `${text} Average ${spokenTime(splits.reduce((a, b) => a + b, 0) / km)}.` : text;
}

/** Only reads what is new since the last look, so a long run costs no more than a short one. */
export function createAnnouncer(say: (text: string) => void, isOn: () => Promise<boolean>) {
  let id: number | null = null;
  let track = emptyTrack();
  let after = 0;
  let busy = false;
  return async (points: (after: number) => Promise<TrackPoint[]>, trackId: number): Promise<void> => {
    if (busy) return;
    busy = true;
    try {
      const began = id !== trackId;
      if (began) {
        id = trackId;
        track = emptyTrack();
        after = 0;
      }
      const fresh = await points(after);
      if (fresh.length === 0) return;
      after = fresh[fresh.length - 1].at;
      const before = track.splits.length;
      track = extendTrack(track, fresh, 'run');
      // After a restart in the middle of a run, the old kilometres were already said.
      const restarted = began && fresh.length > 60;
      if (track.splits.length > before && !restarted && (await isOn())) say(sayKilometre(track.splits));
      // The route isn't needed here, and would only grow.
      track.route = [];
    } finally {
      busy = false;
    }
  };
}

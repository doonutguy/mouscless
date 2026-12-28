import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { KIND_LABEL } from '@/components/labels';
import { addTrackPoints, elapsedMs, getOpenTrack, listTrackPoints, pauseForgotten } from '@/lib/device-db';
import { createRunDisplay } from '@/lib/run-display';
import { createFollower } from '@/lib/run-music';
import { createAnnouncer } from '@/lib/spoken-run';
import { openDiary } from '@/widget/diary';

import { clearRun, showRun } from './run-display';
import { spotify } from './spotify';
import { say, voiceOn } from './voice';

export const TRACK_TASK = 'track';
const followSpeed = createFollower(spotify);
const announce = createAnnouncer(say, () => voiceOn('run'));

const display = createRunDisplay((numbers) => showRun(TRACK_TASK, numbers));

const LOOK_FOR_FORGOTTEN_EVERY_MS = 60_000;
let nextLook = 0;
let forgotten: number | null = null;
/** True when this recording was paused because nobody moved for a long time. */
export const wasForgotten = (trackId: number) => forgotten === trackId;

export async function stopRecording() {
  await Location.stopLocationUpdatesAsync(TRACK_TASK);
  clearRun();
}

// Saves positions as they come, also with the screen off, so a crash or an empty
// battery loses seconds and not the run.
if (Platform.OS !== 'web') {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TRACK_TASK, async ({ data }) => {
    if (!data) return;
    const db = await openDiary();
    const track = await getOpenTrack(db);
    if (!track) {
      await stopRecording();
      return;
    }
    await addTrackPoints(
      db,
      track,
      data.locations.map(({ timestamp, coords }) => ({
        at: Math.round(timestamp),
        lat: coords.latitude,
        lon: coords.longitude,
        accuracy: coords.accuracy,
        speed: coords.speed,
      })),
    );
    const now = Date.now();
    if (track.resumed_at !== null) forgotten = null;
    if (now >= nextLook) {
      nextLook = now + LOOK_FOR_FORGOTTEN_EVERY_MS;
      if (await pauseForgotten(db, track, now)) {
        forgotten = track.id;
        await stopRecording();
        return;
      }
    }
    if (track.resumed_at === null) return;
    // Like the music, the lock screen must never get in the way of the recording.
    const run = { id: track.id, kind: track.kind, name: KIND_LABEL[track.kind], elapsedMs: elapsedMs(track, now) };
    await display(run, (after) => listTrackPoints(db, track.id, after), now).catch(() => {});
    if (track.kind !== 'run') return;
    await announce((after) => listTrackPoints(db, track.id, after), track.id).catch(() => {});
    // Music must never get in the way of the recording. The run screen offers a button instead.
    await followSpeed(db, (since) => listTrackPoints(db, track.id, since), now).catch(() => {});
  });
}

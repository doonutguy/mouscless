import * as Location from 'expo-location';
import { openDatabaseAsync } from 'expo-sqlite';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import type { Db } from '@/lib/db';
import { addTrackPoints, getOpenTrack } from '@/lib/device-db';

export const TRACK_TASK = 'track';

// Saves each position straight away, also with the screen off, so a crash or an
// empty battery loses seconds and not the run.
if (Platform.OS !== 'web') {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TRACK_TASK, async ({ data }) => {
    if (!data) return;
    const db: Db = await openDatabaseAsync('mouscless.db');
    const track = await getOpenTrack(db);
    if (!track) {
      await Location.stopLocationUpdatesAsync(TRACK_TASK);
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
  });
}

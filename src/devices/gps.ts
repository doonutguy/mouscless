import * as Location from 'expo-location';
import { PermissionsAndroid, Platform } from 'react-native';

import { colors } from '@/components/theme';

import { TRACK_TASK } from './track-task';

/** Asks for what GPS needs. Returns what is wrong, or null when all is well. */
export async function gpsProblem(): Promise<string | null> {
  if (Platform.OS === 'web') return 'GPS works in the phone app only.';
  const answer = await Location.requestForegroundPermissionsAsync();
  if (!answer.granted) {
    return 'The app may not use your location. Allow it in the phone settings, under Apps > Mouscless > Permissions.';
  }
  if (answer.android?.accuracy === 'coarse') {
    return 'The app only gets your rough location. Turn on "precise location" in the phone settings, or the distance will be wrong.';
  }
  if (!(await Location.hasServicesEnabledAsync())) return 'Location is off. Turn it on from the menu at the top of your phone.';
  // Only for the notification while recording. Recording works without it.
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
    await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS');
  }
  return null;
}

export const mayUseGps = async () => Platform.OS !== 'web' && (await Location.getForegroundPermissionsAsync()).granted;

/** As exact as the recording wants it. See track.ts. */
const READY_METRES = 25;

/**
 * Wakes up GPS before the start. Finding satellites can take half a minute, and
 * without this the first metres of a run would be missing.
 */
export function warmUpGps(onReady: (ready: boolean) => void): () => void {
  const watch = Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 }, ({ coords }) =>
    onReady(coords.accuracy !== null && coords.accuracy <= READY_METRES),
  );
  // Starting for real says what is wrong, so a failure here can stay quiet.
  watch.catch(() => {});
  return () => void watch.then((w) => w.remove()).catch(() => {});
}

/** Keeps recording with the screen off. Android shows a notification meanwhile. */
export async function startGps() {
  await Location.startLocationUpdatesAsync(TRACK_TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    timeInterval: 1000,
    distanceInterval: 0,
    // Only while the app isn't on the screen: GPS still measures every second, but
    // the app wakes up once for ten readings instead of ten times.
    deferredUpdatesInterval: 10_000,
    foregroundService: {
      notificationTitle: 'Tracking your training',
      notificationBody: 'Open Mouscless to pause or finish.',
      notificationColor: colors.accent,
    },
  });
}

export const isGpsOn = async () => Platform.OS !== 'web' && Location.hasStartedLocationUpdatesAsync(TRACK_TASK);

export async function stopGps() {
  if (await isGpsOn()) await Location.stopLocationUpdatesAsync(TRACK_TASK);
}

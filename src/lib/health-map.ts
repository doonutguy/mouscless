import type { TrainingKind } from './calories.ts';

/** Health Connect's exercise numbers that have a kind of their own here. */
const KINDS: Record<number, TrainingKind> = {
  56: 'run', // running
  57: 'run', // treadmill
  51: 'climb',
  64: 'soccer',
  73: 'swim', // open water
  74: 'swim', // pool
  13: 'home', // calisthenics
  70: 'gym', // strength training
  81: 'gym', // weightlifting
};

export const kindOfExercise = (type: number): TrainingKind => KINDS[type] ?? 'other';

const APPS: Record<string, string> = {
  'com.xiaomi.wearable': 'Mi Fitness',
  'com.mi.health': 'Mi Fitness',
  'com.xiaomi.hm.health': 'Zepp Life',
  'com.huami.watch.hmwatchmanager': 'Zepp',
  'com.sec.android.app.shealth': 'Samsung Health',
  'com.garmin.android.apps.connectmobile': 'Garmin Connect',
  'com.google.android.apps.fitness': 'Google Fit',
  'com.fitbit.FitbitMobile': 'Fitbit',
  'com.strava': 'Strava',
};

/** A name for the app a reading came from. Unknown apps keep their package name. */
export function appName(id: string): string {
  // Android itself counts steps with the phone's own sensor.
  if (id === 'android' || id.startsWith('com.android.healthconnect.phone')) return 'This phone';
  return APPS[id] ?? id;
}

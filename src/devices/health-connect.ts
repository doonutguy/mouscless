/**
 * Reads what watches, bands, scales and other apps put in Health Connect, the
 * health store built into Android. It lives on the phone, so this needs no
 * internet, and the app only reads: it never writes or sends anything.
 */
import { Platform } from 'react-native';
import {
  aggregateGroupByPeriod,
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  readRecords,
  requestPermission,
  SdkAvailabilityStatus,
  type Permission,
  type ReadRecordsOptions,
} from 'react-native-health-connect';

import { addDays, timeOn, today, type Day } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { importWeight, isSessionKnown, saveDeviceDay, saveFoundSession, type DeviceDay } from '@/lib/device-db';
import { kindOfExercise } from '@/lib/health-map';
import { getSchedule } from '@/lib/shift-db';
import { dayTurn, sleepWindow } from '@/lib/shifts';

export type HealthStatus = 'missing' | 'outdated' | 'off' | 'on';

const TYPES = ['Steps', 'SleepSession', 'RestingHeartRate', 'HeartRate', 'Weight', 'ExerciseSession', 'Distance'] as const;
type ReadType = (typeof TYPES)[number];

/** Android only shares what is newer than 30 days before it was allowed. */
const DAYS_BACK = 29;
/** A watch can be a day or two late. */
const DAYS_BACK_AGAIN = 3;
/** Shorter ones are mostly a watch guessing that a walk to the shop was training. */
const MIN_SESSION_MINUTES = 5;
/** A diary day beginning less than this from midnight can use the totals counted from midnight. Ours. */
const FAR_MINUTES = 6 * 60;

async function allowedTypes(): Promise<Set<ReadType>> {
  const granted = await getGrantedPermissions();
  return new Set(TYPES.filter((t) => granted.some((g) => g.accessType === 'read' && g.recordType === t)));
}

export async function getHealthStatus(): Promise<HealthStatus> {
  if (Platform.OS !== 'android') return 'missing';
  const sdk = await getSdkStatus();
  if (sdk === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'outdated';
  if (sdk !== SdkAvailabilityStatus.SDK_AVAILABLE || !(await initialize())) return 'missing';
  return (await allowedTypes()).size > 0 ? 'on' : 'off';
}

/** Android shows its own screen, where each kind of data can be allowed or not. */
export async function connectHealth(): Promise<HealthStatus> {
  const status = await getHealthStatus();
  if (status !== 'off') return status;
  await requestPermission(TYPES.map((recordType): Permission => ({ accessType: 'read', recordType })));
  return getHealthStatus();
}

export function openHealthSettings() {
  openHealthConnectSettings();
}

type TimeRangeFilter = ReadRecordsOptions['timeRangeFilter'];

const between = (from: Date, to: Date): TimeRangeFilter => ({
  operator: 'between',
  startTime: from.toISOString(),
  endTime: to.toISOString(),
});

function at(day: Day, hour: number): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hour);
}

/** True when a new weigh-in came in. Everything is read once, and after that only the last days. */
export async function syncHealth(db: Db, everything: boolean): Promise<boolean> {
  if ((await getHealthStatus()) !== 'on') return false;
  const allowed = await allowedTypes();
  const now = new Date();
  const first = addDays(today(), -(everything ? DAYS_BACK : DAYS_BACK_AGAIN));
  await syncDays(db, allowed, first, now);
  const newWeight = allowed.has('Weight') && (await syncWeights(db, between(at(first, 0), now)));
  if (allowed.has('ExerciseSession')) await syncSessions(db, allowed, between(at(first, 0), now));
  return newWeight;
}

async function syncDays(db: Db, allowed: Set<ReadType>, first: Day, now: Date) {
  const days = new Map<Day, DeviceDay>();
  const put = (day: Day, values: Partial<DeviceDay>, sources: string[]) => {
    const old = days.get(day) ?? { day, steps: null, sleep_minutes: null, resting_bpm: null, sources: [] };
    days.set(day, { ...old, ...values, sources: [...new Set([...old.sources, ...sources])] });
  };
  const daily = { period: 'DAYS', length: 1 } as const;
  const range = between(at(first, 0), now);

  // The totals come from Health Connect, which counts steps once when both the
  // watch and the phone saw them. A day with no source has no reading.
  if (allowed.has('Steps')) {
    for (const g of await aggregateGroupByPeriod({ recordType: 'Steps', timeRangeFilter: range, timeRangeSlicer: daily })) {
      if (g.result.dataOrigins.length > 0) put(g.startTime.slice(0, 10), { steps: g.result.COUNT_TOTAL }, g.result.dataOrigins);
    }
  }
  if (allowed.has('RestingHeartRate')) {
    for (const g of await aggregateGroupByPeriod({ recordType: 'RestingHeartRate', timeRangeFilter: range, timeRangeSlicer: daily })) {
      if (g.result.BPM_AVG > 0) put(g.startTime.slice(0, 10), { resting_bpm: g.result.BPM_AVG }, g.result.dataOrigins);
    }
  }
  if (allowed.has('SleepSession')) {
    // Counted from 6 in the evening, so a night belongs to the day it ends on.
    const nights = between(at(addDays(first, -1), 18), now);
    for (const g of await aggregateGroupByPeriod({ recordType: 'SleepSession', timeRangeFilter: nights, timeRangeSlicer: daily })) {
      const seconds = g.result.SLEEP_DURATION_TOTAL;
      if (seconds > 0) put(addDays(g.startTime.slice(0, 10), 1), { sleep_minutes: Math.round(seconds / 60) }, g.result.dataOrigins);
    }
  }
  // Health Connect counts from midnight. When the diary day begins hours away from
  // it, the totals are read again for that person's own day.
  const schedule = await getSchedule(db);
  const far = (d: Day) => schedule !== null && Math.abs(dayTurn(schedule, d)) >= FAR_MINUTES;
  for (let day = first; schedule && day <= today(); day = addDays(day, 1)) {
    if (!far(day) && !far(addDays(day, 1))) continue;
    const begin = timeOn(day, dayTurn(schedule, day));
    if (begin >= now) continue;
    if (allowed.has('Steps')) {
      const end = timeOn(addDays(day, 1), dayTurn(schedule, addDays(day, 1)));
      const r = await aggregateRecord({ recordType: 'Steps', timeRangeFilter: between(begin, end < now ? end : now) });
      if (r.dataOrigins.length > 0) put(day, { steps: r.COUNT_TOTAL }, r.dataOrigins);
    }
    if (allowed.has('SleepSession')) {
      const { from, to } = sleepWindow(schedule, day);
      const r = await aggregateRecord({ recordType: 'SleepSession', timeRangeFilter: between(from, to < now ? to : now) });
      if (r.SLEEP_DURATION_TOTAL > 0) put(day, { sleep_minutes: Math.round(r.SLEEP_DURATION_TOTAL / 60) }, r.dataOrigins);
    }
  }
  for (const d of days.values()) if (d.day <= today()) await saveDeviceDay(db, d);
}

/** `blocked` when Android was told not to share weight. Null when no scale has shared any. */
export type ScaleWeight = { kg: number; at: number; source: string } | 'blocked' | null;

/** The newest weigh-in another app shared, for showing that the scale gets through. */
export async function latestWeight(): Promise<ScaleWeight> {
  if (!(await allowedTypes()).has('Weight')) return 'blocked';
  const { records } = await readRecords('Weight', {
    timeRangeFilter: between(at(addDays(today(), -DAYS_BACK), 0), new Date()),
    ascendingOrder: false,
    pageSize: 1,
  });
  const r = records[0];
  return r ? { kg: r.weight.inKilograms, at: Date.parse(r.time), source: r.metadata?.dataOrigin ?? '' } : null;
}

async function syncWeights(db: Db, range: TimeRangeFilter): Promise<boolean> {
  let added = false;
  const { records } = await readRecords('Weight', { timeRangeFilter: range });
  for (const r of records) {
    const kg = r.weight.inKilograms;
    if (!r.metadata?.id || kg < 25 || kg > 350) continue;
    if (await importWeight(db, { uid: r.metadata.id, at: Date.parse(r.time), kg })) added = true;
  }
  return added;
}

async function syncSessions(db: Db, allowed: Set<ReadType>, range: TimeRangeFilter) {
  const { records } = await readRecords('ExerciseSession', { timeRangeFilter: range });
  for (const r of records) {
    const uid = r.metadata?.id;
    const started = Date.parse(r.startTime);
    const minutes = (Date.parse(r.endTime) - started) / 60_000;
    if (!uid || minutes < MIN_SESSION_MINUTES || (await isSessionKnown(db, uid))) continue;
    const during = between(new Date(started), new Date(r.endTime));
    // Only from the app that recorded the session: the phone also measures distance.
    const from = r.metadata?.dataOrigin ? [r.metadata.dataOrigin] : [];
    const metres = allowed.has('Distance')
      ? (await aggregateRecord({ recordType: 'Distance', timeRangeFilter: during, dataOriginFilter: from })).DISTANCE.inMeters
      : 0;
    const bpm = allowed.has('HeartRate')
      ? (await aggregateRecord({ recordType: 'HeartRate', timeRangeFilter: during, dataOriginFilter: from })).BPM_AVG
      : 0;
    await saveFoundSession(db, {
      uid,
      kind: kindOfExercise(r.exerciseType),
      started_at: started,
      minutes: Math.round(minutes),
      distance_km: metres >= 50 ? Math.round(metres / 10) / 100 : null,
      avg_bpm: bpm > 0 ? Math.round(bpm) : null,
      source: from[0] ?? '',
    });
  }
}

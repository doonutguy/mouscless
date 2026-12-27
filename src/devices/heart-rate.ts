/**
 * Live heart rate from any Bluetooth sensor that speaks the standard Heart Rate
 * Service: chest straps, armbands, and watches that share their heart rate.
 */
import { useSyncExternalStore } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import BleManager, { BleScanMode, BleState } from 'react-native-ble-manager';

import type { Sensor } from '@/lib/device-db';
import { parseHeartRate } from '@/lib/heart';

const SERVICE = '180d';
const READING = '2a37';
const SCAN_SECONDS = 20;
/** Android blocks an app that starts more than five scans in 30 seconds. */
const RETRY_MS = 10_000;
/** After a few tries the sensor is probably in a drawer. Then it looks less often, and with less power. */
const QUICK_TRIES = 3;
const SLOW_RETRY_MS = 60_000;
/** Older than this, a number on the screen would no longer be true. */
const STALE_MS = 8000;

export type HeartState = {
  status: 'off' | 'finding' | 'searching' | 'connected';
  /** Null when there is no reading from the last few seconds. */
  bpm: number | null;
  found: Sensor[];
  problem: string | null;
};

let state: HeartState = { status: 'off', bpm: null, found: [], problem: null };
const watchers = new Set<() => void>();
function set(change: Partial<HeartState>) {
  state = { ...state, ...change };
  for (const w of watchers) w();
}

export const useHeart = () =>
  useSyncExternalStore(
    (w) => {
      watchers.add(w);
      return () => watchers.delete(w);
    },
    () => state,
  );

const NEEDED = ['android.permission.BLUETOOTH_SCAN', 'android.permission.BLUETOOTH_CONNECT'] as const;
/** Before Android 12, Bluetooth scanning counted as location. */
const NEEDED_BEFORE_12 = ['android.permission.ACCESS_FINE_LOCATION'] as const;
const needed = () => (Number(Platform.Version) >= 31 ? NEEDED : NEEDED_BEFORE_12);

async function isAllowed() {
  if (Platform.OS !== 'android') return true;
  const answers = await Promise.all(needed().map((p) => PermissionsAndroid.check(p)));
  return answers.every(Boolean);
}

let started = false;
async function start() {
  if (started) return;
  await BleManager.start({ logLevel: 'none' });
  started = true;
  BleManager.onDiscoverPeripheral((p) => discovered({ id: p.id, name: p.name ?? p.advertising.localName ?? 'Heart rate sensor' }));
  BleManager.onDisconnectPeripheral(({ peripheral }) => {
    if (peripheral !== wanted?.id) return;
    set({ status: 'searching', bpm: null });
    retrySoon();
  });
  BleManager.onStopScan(() => {
    if (state.status === 'finding') set({ status: 'off' });
    else if (state.status === 'searching' && !connecting) retrySoon();
  });
  BleManager.onDidUpdateValueForCharacteristic((e) => {
    if (e.peripheral !== wanted?.id || e.characteristic.toLowerCase() !== READING) return;
    const bpm = parseHeartRate(e.value);
    if (bpm === null) return;
    clearTimeout(staleTimer);
    staleTimer = setTimeout(() => set({ bpm: null }), STALE_MS);
    set({ status: 'connected', bpm });
    for (const l of listeners) l(bpm);
  });
}

let staleTimer: ReturnType<typeof setTimeout> | undefined;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let wanted: Sensor | null = null;
let connecting = false;
let tries = 0;
const listeners = new Set<(bpm: number) => void>();

function scan(scanMode = BleScanMode.LowLatency) {
  return BleManager.scan({ serviceUUIDs: [SERVICE], seconds: SCAN_SECONDS, scanMode });
}

function discovered(sensor: Sensor) {
  if (state.status === 'finding') {
    if (!state.found.some((f) => f.id === sensor.id)) set({ found: [...state.found, sensor] });
  } else if (wanted?.id === sensor.id && !connecting) {
    connect(sensor.id);
  }
}

async function connect(id: string) {
  connecting = true;
  try {
    await BleManager.stopScan();
    await BleManager.connect(id);
    if (wanted?.id !== id) return await BleManager.disconnect(id);
    await BleManager.retrieveServices(id, [SERVICE]);
    await BleManager.startNotification(id, SERVICE, READING);
    tries = 0;
    set({ status: 'connected' });
  } catch {
    // Out of range or switched off. Keep looking.
    if (wanted?.id === id) {
      await BleManager.disconnect(id).catch(() => {});
      set({ status: 'searching', bpm: null });
      retrySoon();
    }
  } finally {
    connecting = false;
  }
}

function retrySoon() {
  clearTimeout(retryTimer);
  if (wanted) retryTimer = setTimeout(search, tries < QUICK_TRIES ? RETRY_MS : SLOW_RETRY_MS);
}

async function search() {
  if (!wanted || connecting) return;
  try {
    if (!(await isAllowed())) return set({ status: 'off', problem: 'Bluetooth is not allowed for this app.' });
    await start();
    if (!wanted) return;
    if ((await BleManager.checkState()) !== BleState.On) {
      set({ status: 'searching', problem: 'Bluetooth is off.' });
      return retrySoon();
    }
    set({ status: 'searching', problem: null });
    tries += 1;
    await scan(tries > QUICK_TRIES ? BleScanMode.LowPower : BleScanMode.LowLatency);
  } catch {
    retrySoon();
  }
}

/** Shows Android's question. True when Bluetooth may be used. */
export async function askForBluetooth(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const answers = await PermissionsAndroid.requestMultiple([...needed()]);
  return Object.values(answers).every((a) => a === 'granted');
}

/** Fills `found` with sensors nearby. */
export async function findSensors() {
  try {
    if (!(await askForBluetooth())) {
      return set({ problem: 'Bluetooth is not allowed. Turn on "Nearby devices" in the phone settings, under Apps > Mouscless > Permissions.' });
    }
    await start();
    if ((await BleManager.checkState()) !== BleState.On) await BleManager.enableBluetooth();
    set({ status: 'finding', found: [], problem: null });
    await scan();
  } catch {
    set({ status: 'off', problem: 'Bluetooth is off, or the phone could not search. Turn it on and try again.' });
  }
}

export async function stopFinding() {
  if (state.status !== 'finding') return;
  set({ status: 'off', found: [] });
  await BleManager.stopScan().catch(() => {});
}

/**
 * Keeps the sensor connected until the returned function is called. Several
 * screens can listen at once, and the sensor lets go when the last one stops.
 */
export function listenToSensor(sensor: Sensor, onReading: (bpm: number) => void): () => void {
  listeners.add(onReading);
  if (wanted?.id !== sensor.id) {
    wanted = sensor;
    tries = 0;
    set({ status: 'searching', bpm: null });
    search();
  }
  return () => {
    listeners.delete(onReading);
    // A short wait, so moving between screens doesn't drop the connection.
    setTimeout(() => {
      if (listeners.size > 0 || !wanted) return;
      const { id } = wanted;
      wanted = null;
      clearTimeout(retryTimer);
      set({ status: 'off', bpm: null });
      if (started) {
        BleManager.stopScan().catch(() => {});
        BleManager.disconnect(id).catch(() => {});
      }
    }, 2000);
  };
}

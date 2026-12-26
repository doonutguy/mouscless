import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import type { Db } from '@/lib/db';

import { syncHealth } from './health-connect';

const EVERY_MS = 5 * 60_000;

let last = 0;
let running: Promise<boolean> | null = null;
const watchers = new Set<() => void>();

/** Reads new data from Health Connect. False when that failed: old data stays, and the next try comes later. */
export function syncDevices(db: Db): Promise<boolean> {
  running ??= syncHealth(db)
    .then(
      () => true,
      () => false,
    )
    .then((ok) => {
      if (ok) last = Date.now();
      running = null;
      for (const w of watchers) w();
      return ok;
    });
  return running;
}

/** Reads devices when the app opens or comes back. Never shows an error: training goes on without a watch. */
export function DeviceSync() {
  const db: Db = useSQLiteContext();
  useEffect(() => {
    const sync = () => {
      if (Date.now() - last > EVERY_MS) syncDevices(db);
    };
    sync();
    const listener = AppState.addEventListener('change', (s) => {
      if (s === 'active') sync();
    });
    return () => listener.remove();
  }, [db]);
  return null;
}

/** Calls back after each read, so a screen that is already open shows the new data. */
export function useAfterSync(callback: () => void) {
  useEffect(() => {
    watchers.add(callback);
    return () => {
      watchers.delete(callback);
    };
  }, [callback]);
}

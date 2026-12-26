import { openDatabaseAsync } from 'expo-sqlite';

import { migrate, type Db } from '@/lib/db';

let running: Promise<void> = Promise.resolve();

/**
 * Brings the diary up to date. After an update of the app, the widget can be
 * the first to open it. The app and the widget share one connection, and two
 * migrations at once would fail, so they wait for each other.
 */
export function prepareDiary(db: Db): Promise<void> {
  running = running.catch(() => undefined).then(() => migrate(db));
  return running;
}

let opened: Promise<Db> | null = null;

/** The diary, for code that runs without a screen. It stays open. */
export function openDiary(): Promise<Db> {
  opened ??= openDatabaseAsync('mouscless.db')
    .then(async (db) => {
      await prepareDiary(db);
      return db;
    })
    .catch((error) => {
      opened = null;
      throw error;
    });
  return opened;
}

import Constants from 'expo-constants';
import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

import { notesIn, readSeen, type Built } from '@/lib/notes/notes';

/**
 * Which notes were read. Kept in a small store of its own and not in the diary.
 * A backup takes it along: see KEPT in src/devices/backup.ts.
 */
const KEY = 'seen-notes';

export const HERE = notesIn((Constants.expoConfig?.extra?.features ?? {}) as Built);

/** Null until the phone has answered, so a note that was read never flashes by. */
let seen: ReadonlySet<string> | null = null;
let asked = false;
const listeners = new Set<() => void>();

function set(next: ReadonlySet<string>) {
  seen = next;
  listeners.forEach((l) => l());
}

/** Also after a backup was put back. If the store can't be read, the notes stay away. They are extra, and the app must go on. */
export const rereadSeen = () => Storage.getItemAsync(KEY).then((saved) => set(readSeen(saved)), () => undefined);

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!asked) {
    asked = true;
    void rereadSeen();
  }
  return () => void listeners.delete(listener);
}

export const useSeen = () => useSyncExternalStore(subscribe, () => seen);

function save(next: ReadonlySet<string>) {
  set(next);
  Storage.setItemAsync(KEY, JSON.stringify([...next])).catch(() => undefined);
}

export const markSeen = (id: string) => save(new Set([...(seen ?? []), id]));
/** Notes for features that come later still show up once. */
export const hideAll = () => save(new Set([...(seen ?? []), ...HERE.map((n) => n.id)]));
export const showAll = () => save(new Set());

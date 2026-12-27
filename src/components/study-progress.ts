import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

import type { Day } from '@/lib/dates';

/**
 * Where you are in each paper. Kept in a small store of its own and not in the
 * diary. A backup takes it along: see KEPT in src/devices/backup.ts.
 */
const KEY = 'study';

export type Place = { chapter?: number; done?: Day };
type Places = Record<string, Place>;

/** Null until the phone has answered. */
let places: Places | null = null;
let asked = false;
const listeners = new Set<() => void>();

function set(next: Places) {
  places = next;
  listeners.forEach((l) => l());
}

function read(saved: string | null): Places {
  try {
    const value: unknown = JSON.parse(saved ?? '{}');
    return value && typeof value === 'object' ? (value as Places) : {};
  } catch {
    return {};
  }
}

/** Also after a backup was put back. Losing the bookmark is no reason to keep a paper shut. */
export const rereadPlaces = () => Storage.getItemAsync(KEY).then((saved) => set(read(saved)), () => set({}));

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!asked) {
    asked = true;
    void rereadPlaces();
  }
  return () => void listeners.delete(listener);
}

export const usePlaces = () => useSyncExternalStore(subscribe, () => places);

export function savePlace(id: string, change: Place) {
  const next = { ...places, [id]: { ...places?.[id], ...change } };
  set(next);
  Storage.setItemAsync(KEY, JSON.stringify(next)).catch(() => undefined);
}

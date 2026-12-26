import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';

import type { Db } from '@/lib/db';

/**
 * Loads data each time the screen comes into view, so a change made on one
 * screen, or on the home screen widget, shows on the next. `load` must be defined outside the component or
 * wrapped in useCallback.
 */
export function useLoad<V>(load: (db: Db) => Promise<V>) {
  const db = useSQLiteContext();
  const [data, setData] = useState<V | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const reload = useCallback(async () => {
    try {
      setData(await load(db));
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
    }
  }, [db, load]);
  useFocusEffect(
    useCallback(() => {
      reload();
      const listener = AppState.addEventListener('change', (s) => {
        if (s === 'active') reload();
      });
      return () => listener.remove();
    }, [reload]),
  );
  // Handing the error to React shows the error screen instead of a blank one.
  if (error) throw error;
  return { db: db as Db, data, reload };
}

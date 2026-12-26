import Storage from 'expo-sqlite/kv-store';

import type { Draft } from '@/lib/daily';

const KEY = 'daily-widget-draft';

/** Kept outside the diary: these are answers that aren't complete enough to save there. */
export async function readDraft(): Promise<Draft | null> {
  const text = await Storage.getItemAsync(KEY);
  return text ? JSON.parse(text) : null;
}

export async function keepDraft(draft: Draft) {
  await Storage.setItemAsync(KEY, JSON.stringify(draft));
}

import Storage from 'expo-sqlite/kv-store';
import { useEffect, useState } from 'react';

import { BARS, type BarWeight } from '@/lib/bar';

const KEY = 'bar-kg';
let known: BarWeight | null = null;
/** After a backup was put back. */
export const forgetBar = () => void (known = null);

/** The bar in this person's gym, kept on the phone. */
export function useBar(): [BarWeight, () => void] {
  const [bar, setBar] = useState<BarWeight>(known ?? BARS[0]);
  useEffect(() => {
    if (known) return;
    Storage.getItemAsync(KEY).then((saved) => {
      known = BARS.find((b) => String(b) === saved) ?? BARS[0];
      setBar(known);
    }, () => undefined);
  }, []);
  const change = () => {
    known = BARS[(BARS.indexOf(bar) + 1) % BARS.length];
    setBar(known);
    Storage.setItemAsync(KEY, String(known)).catch(() => undefined);
  };
  return [bar, change];
}

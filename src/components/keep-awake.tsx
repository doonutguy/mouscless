import { useKeepAwake } from 'expo-keep-awake';
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';

/** Longer than any rest between sets. */
const LONG_ENOUGH_MS = 10 * 60_000;

/**
 * Keeps the screen on, but not forever: a workout left open on a table would
 * otherwise empty the battery. A new `since`, like the time of the last set, or
 * coming back to the screen starts the ten minutes again.
 */
export function KeepAwake({ since }: { since?: number }) {
  const focused = useIsFocused();
  // Named after what it was for, so a change turns it back on without waiting for an effect.
  const [over, setOver] = useState<string | null>(null);
  const round = `${since}-${focused}`;
  useEffect(() => {
    const timer = setTimeout(() => setOver(round), LONG_ENOUGH_MS);
    return () => clearTimeout(timer);
  }, [round]);
  return over === round ? null : <Awake />;
}

function Awake() {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  return null;
}

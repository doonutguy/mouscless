/** The phone's own voice. It speaks without internet, and only while something is running. */
import * as Speech from 'expo-speech';
import Storage from 'expo-sqlite/kv-store';
import { useEffect, useState } from 'react';

/** Following a routine, and the kilometres of a run. */
export type VoiceUse = 'follow' | 'run';
const keyOf = (use: VoiceUse) => `voice-${use}`;

/** On until it is switched off. Read each time, because a run records without a screen. */
export const voiceOn = async (use: VoiceUse) => (await Storage.getItemAsync(keyOf(use)).catch(() => null)) !== 'off';

/** A phone without a voice stays quiet. The screen says the same. */
export function say(text: string) {
  try {
    Speech.stop().catch(() => undefined);
    Speech.speak(text, { language: 'en-US' });
  } catch {
    // Nothing depends on it.
  }
}
export const hush = () => void Speech.stop().catch(() => undefined);

/** Null until the phone has answered. */
export function useVoice(use: VoiceUse): [boolean | null, (on: boolean) => void] {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => void voiceOn(use).then(setOn), [use]);
  return [
    on,
    (next) => {
      setOn(next);
      if (!next) hush();
      Storage.setItemAsync(keyOf(use), next ? 'on' : 'off').catch(() => undefined);
    },
  ];
}

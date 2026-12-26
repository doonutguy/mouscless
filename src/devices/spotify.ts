import { requireOptionalNativeModule } from 'expo';

import type { Spotify } from '@/lib/run-music';

type Native = {
  identity(): { packageName: string; fingerprint: string };
  connect(clientId: string, redirectUri: string, ask: boolean): Promise<void>;
  isPaused(): Promise<boolean>;
  play(uri: string): Promise<void>;
};

/** Android only. Missing in the browser version. */
const native = requireOptionalNativeModule<Native>('SpotifyRemote');

/** Must be typed into Spotify's dashboard exactly like this. Nothing ever opens it. */
export const REDIRECT_URI = 'mouscless://spotify';
export const appIdentity = () => native?.identity() ?? null;

const PATIENCE_MS = 10_000;
/** Reading Spotify's permission screen takes a person longer. */
const PATIENCE_ASKING_MS = 120_000;

function within<V>(task: Promise<V>, ms: number): Promise<V> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Spotify did not answer.')), ms);
  });
  return Promise.race([task, late]).finally(() => clearTimeout(timer));
}

export const spotify: Spotify = {
  async connect(clientId, ask) {
    if (!native) throw new Error('This works in the Android app only.');
    await within(native.connect(clientId, REDIRECT_URI, ask), ask ? PATIENCE_ASKING_MS : PATIENCE_MS);
  },
  isPaused: () => within(native!.isPaused(), PATIENCE_MS),
  play: (uri) => within(native!.play(uri), PATIENCE_MS),
};

const PROBLEMS: Record<string, string> = {
  SPOTIFY_MISSING: 'The Spotify app is not on this phone.',
  SPOTIFY_LOGGED_OUT: 'Open Spotify and log in first.',
  SPOTIFY_NOT_ALLOWED: 'Spotify did not give permission. Check the values in the dashboard, then try again.',
  SPOTIFY_OFFLINE: 'Spotify is in offline mode, or there is no internet. The first connection needs internet.',
};

export function spotifyProblem(e: unknown): string {
  const code = (e as { code?: string } | null)?.code ?? '';
  return PROBLEMS[code] ?? `Spotify could not be reached. ${e instanceof Error ? e.message : ''}`.trim();
}

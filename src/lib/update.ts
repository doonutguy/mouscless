/**
 * New versions are GitHub releases, made by .github/workflows/android.yml.
 * The address can be changed at build time, so that the simulated phone can
 * try an update that isn't public.
 */
const RELEASES = process.env.EXPO_PUBLIC_RELEASES_URL ?? 'https://github.com/doonutguy/mouscless/releases';
const TIMEOUT_MS = 12_000;

export type Update = {
  /** Goes up with every build. Android calls it versionCode. */
  build: number;
  version: string;
  /** Size of the install file in bytes. */
  size: number;
  /** Fingerprint of the install file, to spot a damaged download. */
  sha256: string;
  /** What changed, one line each. */
  notes: string[];
};

/** Built here rather than read from the release, so it can't point anywhere else. */
export const updateUrl = (update: Update) => `${RELEASES}/download/build-${update.build}/mouscless.apk`;

/** Null when nothing is newer than `build`. Throws when GitHub can't be reached. */
export async function findUpdate(build: number): Promise<Update | null> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${RELEASES}/latest/download/update.json`, { signal: stop.signal, cache: 'no-store' });
    // Nothing has been published yet.
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    const update = readUpdate(await response.json());
    return update.build > build ? update : null;
  } finally {
    clearTimeout(timer);
  }
}

export function readUpdate(answer: any): Update {
  const { build, version, size, sha256, notes } = answer ?? {};
  const complete =
    Number.isInteger(build) && build > 0 && Number.isInteger(size) && size > 0 && typeof version === 'string' && /^[0-9a-f]{64}$/.test(sha256);
  if (!complete) {
    throw new Error('The update information is not readable.');
  }
  return { build, version, size, sha256, notes: Array.isArray(notes) ? notes.filter((n) => typeof n === 'string') : [] };
}

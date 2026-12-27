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
  /** Small files that turn an older build into this one, for people on that build. */
  patches: Patch[];
};

export type Patch = { from: number; size: number };

/** Built here rather than read from the release, so it can't point anywhere else. */
export const updateUrl = (update: Update) => `${RELEASES}/download/build-${update.build}/mouscless.apk`;

export const patchUrl = (update: Update, patch: Patch) => `${RELEASES}/download/build-${update.build}/from-${patch.from}.patch`;

/** The patch for the build on this phone, when it saves anything. */
export const patchFor = (update: Update, build: number): Patch | null =>
  update.patches.find((p) => p.from === build && p.size < update.size) ?? null;

/** For sentences like "Downloads about 3 MB". */
export const megabytes = (bytes: number) => (bytes < 1e6 ? 'less than 1 MB' : `about ${Math.round(bytes / 1e6)} MB`);

/** Above this, someone on mobile data gets asked first. */
const ASK_ABOVE = 5e6;
export const shouldAskFirst = (bytes: number, metered: boolean) => metered && bytes > ASK_ABOVE;

const HOUR = 3_600_000;
/** One look costs about 25 KB, which is nothing on Wi-Fi and adds up on a data plan. */
export const isLookDue = (lastLook: number, now: number, metered: boolean) =>
  now - lastLook >= (metered ? 6 : 1) * HOUR || now < lastLook;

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
  const { build, version, size, sha256, notes, patches } = answer ?? {};
  const isCount = (n: unknown) => Number.isInteger(n) && (n as number) > 0;
  const complete =
    isCount(build) && isCount(size) && typeof version === 'string' && /^[0-9a-f]{64}$/.test(sha256);
  if (!complete) {
    throw new Error('The update information is not readable.');
  }
  return {
    build,
    version,
    size,
    sha256,
    notes: Array.isArray(notes) ? notes.filter((n) => typeof n === 'string') : [],
    patches: Array.isArray(patches) ? patches.filter((p) => isCount(p?.from) && isCount(p?.size)).map(({ from, size }) => ({ from, size })) : [],
  };
}

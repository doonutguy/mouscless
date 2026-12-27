/**
 * Music that fits the speed of a run: one Spotify playlist for each level.
 * Spotify gives new apps no tempo data, so the person picks the playlists and
 * the app only decides which one fits.
 */
import type { Db } from './db.ts';
import type { TrackPoint } from './track.ts';

export const LEVELS = ['easy', 'steady', 'fast'] as const;
export type Level = (typeof LEVELS)[number];
export type Playlists = Partial<Record<Level, string>>;

/** Beats per minute to look for. Our own starting points, close to common step rates while running. */
export const LEVEL_BPM: Record<Level, number> = { easy: 150, steady: 165, fast: 180 };

/** Runs on every start, so it doesn't matter which version came before. */
export async function createMusicTables(db: Db) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS run_playlists (level TEXT PRIMARY KEY CHECK (level IN ('easy', 'steady', 'fast')), link TEXT NOT NULL);
    -- One row once Spotify may be switched by the app. The id is not a secret.
    CREATE TABLE IF NOT EXISTS spotify_setup (id INTEGER PRIMARY KEY CHECK (id = 1), client_id TEXT NOT NULL);
  `);
}

export const MUSIC_TABLES = { run_playlists: ['level', 'link'], spotify_setup: ['id', 'client_id'] } as const;

export async function getPlaylists(db: Db): Promise<Playlists> {
  const rows = await db.getAllAsync<{ level: Level; link: string }>('SELECT level, link FROM run_playlists', []);
  // A backup file can hold any text, and these links get opened.
  return Object.fromEntries(rows.filter((r) => readPlaylistLink(r.link) === r.link).map((r) => [r.level, r.link]));
}

export async function setPlaylist(db: Db, level: Level, link: string | null) {
  if (link) await db.runAsync('INSERT OR REPLACE INTO run_playlists (level, link) VALUES (?, ?)', [level, link]);
  else await db.runAsync('DELETE FROM run_playlists WHERE level = ?', [level]);
}

export async function getClientId(db: Db): Promise<string | null> {
  return (await db.getFirstAsync<{ client_id: string }>('SELECT client_id FROM spotify_setup', []))?.client_id ?? null;
}

export async function setClientId(db: Db, id: string | null) {
  if (id) await db.runAsync('INSERT OR REPLACE INTO spotify_setup (id, client_id) VALUES (1, ?)', [id]);
  else await db.runAsync('DELETE FROM spotify_setup', []);
}

export const isClientId = (text: string) => /^[0-9a-f]{32}$/i.test(text);

/** Finds a playlist or album in copied text, without the tracking part of the link. Null when there is none. */
export function readPlaylistLink(text: string): string | null {
  const full = /(?:open\.spotify\.com\/(?:intl-[\w-]+\/)?|spotify:)(playlist|album)[/:]([A-Za-z0-9]{22})(?![A-Za-z0-9])/.exec(text);
  return full && `https://open.spotify.com/${full[1]}/${full[2]}`;
}

/** The address that opens straight in the Spotify app, which also works without internet. */
export const spotifyUri = (link: string) => link.replace('https://open.spotify.com/', 'spotify:').replace('/', ':');

export const searchLinks = (level: Level) => {
  const words = encodeURIComponent(`${LEVEL_BPM[level]} bpm running`);
  return { app: `spotify:search:${words}`, web: `https://open.spotify.com/search/${words}` };
};

// Speeds are in metres per second.

/** 6:00 per kilometre, until there are runs to learn from. */
export const FIRST_GUESS = 1000 / 360;
const RUNS = 10;

/** The middle one of the latest runs, so one race or one stroll doesn't move it. */
export async function usualSpeed(db: Db): Promise<number> {
  const rows = await db.getAllAsync<{ speed: number }>(
    `SELECT distance_km * 1000 / (minutes * 60) AS speed FROM activities
     WHERE kind = 'run' AND distance_km >= 1 AND minutes > 0 ORDER BY day DESC, id DESC LIMIT ?`,
    [RUNS],
  );
  if (rows.length === 0) return FIRST_GUESS;
  const speeds = rows.map((r) => r.speed).sort((a, b) => a - b);
  const middle = Math.floor(speeds.length / 2);
  return speeds.length % 2 ? speeds[middle] : (speeds[middle - 1] + speeds[middle]) / 2;
}

export const WINDOW_MS = 20_000;
const FEWEST_READINGS = 8;
const MAX_ACCURACY = 25;
/** Slower than this is walking, or waiting at a road. That doesn't need other music. */
const WALKING = 1.7;

/** Average speed over the last 20 seconds. Null while walking or without a good signal. */
export function runningSpeed(points: TrackPoint[], now: number): number | null {
  const good = points.filter((p) => p.at > now - WINDOW_MS && p.speed !== null && p.accuracy !== null && p.accuracy <= MAX_ACCURACY);
  if (good.length < FEWEST_READINGS) return null;
  const speed = good.reduce((sum, p) => sum + p.speed!, 0) / good.length;
  return speed < WALKING ? null : speed;
}

const EASY_BELOW = 0.92;
const FAST_ABOVE = 1.1;
/** A speed right on a border must not flip the music back and forth. */
const STICKY = 0.03;

export function levelFor(speed: number, usual: number, current: Level | null): Level {
  const share = speed / usual;
  const easyBelow = EASY_BELOW + (current === 'easy' ? STICKY : current === null ? 0 : -STICKY);
  const fastAbove = FAST_ABOVE + (current === 'fast' ? -STICKY : current === null ? 0 : STICKY);
  return share < easyBelow ? 'easy' : share > fastAbove ? 'fast' : 'steady';
}

/** The music last chosen, by a tap or by the app. An old choice says nothing about today's run. */
let chosen: { level: Level; at: number } | null = null;
const FORGET_MS = 3 * 3_600_000;
export const musicNow = (now: number): Level | null => (chosen && now - chosen.at < FORGET_MS ? chosen.level : null);
export const chooseMusic = (level: Level | null, now: number) => {
  chosen = level && { level, at: now };
};

export type Spotify = {
  /** With `ask`, Spotify may show its permission screen. */
  connect(clientId: string, ask: boolean): Promise<void>;
  isPaused(): Promise<boolean>;
  play(uri: string): Promise<void>;
};

export async function playLevel(spotify: Spotify, clientId: string, link: string, level: Level, now: number, ask: boolean) {
  await spotify.connect(clientId, ask);
  await spotify.play(spotifyUri(link));
  chooseMusic(level, now);
}

const LOOK_EVERY_MS = 5000;
/** A song gets at least this long, or intervals would chop the music to pieces. */
export const KEEP_MS = 60_000;
const RETRY_MS = 30_000;

/**
 * Follows a run and switches Spotify's playlist. Called for every GPS reading,
 * also with the screen off. It only takes over after the person started music
 * for this run, and never starts music they paused.
 */
export function createFollower(spotify: Spotify) {
  let level: Level | null = null;
  let nextLook = 0;
  let busy = false;
  return async (db: Db, points: (since: number) => Promise<TrackPoint[]>, now: number): Promise<void> => {
    if (busy || now < nextLook) return;
    busy = true;
    nextLook = now + LOOK_EVERY_MS;
    try {
      const clientId = await getClientId(db);
      const music = musicNow(now);
      if (!clientId || !music) return;
      const speed = runningSpeed(await points(now - WINDOW_MS), now);
      level = speed === null ? null : levelFor(speed, await usualSpeed(db), level);
      if (!level || level === music || now - chosen!.at < KEEP_MS) return;
      const link = (await getPlaylists(db))[level];
      if (!link) return;
      nextLook = now + RETRY_MS;
      await spotify.connect(clientId, false);
      if (await spotify.isPaused()) return;
      await playLevel(spotify, clientId, link, level, now, false);
      nextLook = now + LOOK_EVERY_MS;
    } finally {
      busy = false;
    }
  };
}

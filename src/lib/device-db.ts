/**
 * Everything that comes from devices: daily readings and sessions from Health
 * Connect, GPS tracks, and heart rate from Bluetooth sensors.
 */
import type { Effort, TrainingKind } from './calories.ts';
import { dayOf, type Day } from './dates.ts';
import type { Db } from './db.ts';
import type { Track, TrackKind, TrackPoint } from './track.ts';

/**
 * Runs on every start, not behind a version number, because other features add
 * tables at the same time and could land in any order.
 */
export async function createDeviceTables(db: Db) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS device_days (
      day TEXT PRIMARY KEY,
      steps INTEGER,
      sleep_minutes REAL,
      resting_bpm REAL,
      -- Which apps the readings came from, as a JSON list of Android package names.
      sources TEXT NOT NULL
    );
    -- Workouts a watch recorded. They count once they are added to the diary.
    CREATE TABLE IF NOT EXISTS found_sessions (
      uid TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      minutes REAL NOT NULL,
      distance_km REAL,
      avg_bpm REAL,
      source TEXT NOT NULL,
      state TEXT NOT NULL CHECK (state IN ('new', 'added', 'skipped'))
    );
    -- Weigh-ins already copied. A deleted one must not come back.
    CREATE TABLE IF NOT EXISTS seen_weights (uid TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS tracks (
      id INTEGER PRIMARY KEY,
      kind TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      -- Time before the last pause, and when it last went on. Null while paused.
      active_ms INTEGER NOT NULL DEFAULT 0,
      resumed_at INTEGER,
      segment INTEGER NOT NULL DEFAULT 0,
      -- Filled in when the track is saved.
      activity_id INTEGER UNIQUE REFERENCES activities(id) ON DELETE CASCADE,
      ended_at INTEGER,
      top_kmh REAL,
      splits TEXT,
      route TEXT
    );
    -- Raw GPS readings while recording. Removed once the track is saved.
    CREATE TABLE IF NOT EXISTS track_points (
      track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
      at INTEGER NOT NULL,
      segment INTEGER NOT NULL,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      accuracy REAL,
      speed REAL,
      PRIMARY KEY (track_id, at)
    );
    CREATE TABLE IF NOT EXISTS heart_minutes (
      minute INTEGER PRIMARY KEY,
      total INTEGER NOT NULL,
      readings INTEGER NOT NULL,
      highest INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sensors (id TEXT PRIMARY KEY, name TEXT NOT NULL);
  `);
}

/** For backups. Raw GPS readings are left out: saved tracks no longer need them. */
export const DEVICE_TABLES = {
  device_days: ['day', 'steps', 'sleep_minutes', 'resting_bpm', 'sources'],
  found_sessions: ['uid', 'kind', 'started_at', 'minutes', 'distance_km', 'avg_bpm', 'source', 'state'],
  seen_weights: ['uid'],
  tracks: ['id', 'kind', 'started_at', 'active_ms', 'resumed_at', 'segment', 'activity_id', 'ended_at', 'top_kmh', 'splits', 'route'],
  heart_minutes: ['minute', 'total', 'readings', 'highest'],
  sensors: ['id', 'name'],
} as const;

// Daily readings

export type DeviceDay = {
  day: Day;
  steps: number | null;
  sleep_minutes: number | null;
  resting_bpm: number | null;
  sources: string[];
};

/** A reading that is missing this time keeps the one saved before. */
export async function saveDeviceDay(db: Db, d: DeviceDay) {
  await db.runAsync(
    `INSERT INTO device_days (day, steps, sleep_minutes, resting_bpm, sources) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(day) DO UPDATE SET
       steps = COALESCE(excluded.steps, steps),
       sleep_minutes = COALESCE(excluded.sleep_minutes, sleep_minutes),
       resting_bpm = COALESCE(excluded.resting_bpm, resting_bpm),
       sources = excluded.sources`,
    [d.day, d.steps, d.sleep_minutes, d.resting_bpm, JSON.stringify(d.sources)],
  );
}

export async function listDeviceDays(db: Db, since: Day): Promise<DeviceDay[]> {
  const rows = await db.getAllAsync<Omit<DeviceDay, 'sources'> & { sources: string }>(
    'SELECT * FROM device_days WHERE day >= ? ORDER BY day',
    [since],
  );
  return rows.map((r) => ({ ...r, sources: JSON.parse(r.sources) }));
}

/** Copies a scale's weigh-in once, and says if it was new. A weight typed for that day wins. */
export async function importWeight(db: Db, w: { uid: string; at: number; kg: number }): Promise<boolean> {
  const seen = await db.runAsync('INSERT OR IGNORE INTO seen_weights (uid) VALUES (?)', [w.uid]);
  if (seen.changes === 0) return false;
  await db.runAsync(
    `INSERT INTO measurements (day, weight_kg) VALUES (?, ?)
     ON CONFLICT(day) DO UPDATE SET weight_kg = COALESCE(weight_kg, excluded.weight_kg)`,
    [dayOf(new Date(w.at)), Math.round(w.kg * 10) / 10],
  );
  return true;
}

// Workouts recorded by a watch

export type FoundSession = {
  uid: string;
  kind: TrainingKind;
  started_at: number;
  minutes: number;
  distance_km: number | null;
  avg_bpm: number | null;
  source: string;
};

export async function isSessionKnown(db: Db, uid: string) {
  return (await db.getFirstAsync('SELECT uid FROM found_sessions WHERE uid = ?', [uid])) !== null;
}

/** Offers a session, unless this app or another watch app recorded the same time. */
export async function saveFoundSession(db: Db, s: FoundSession) {
  const end = s.started_at + s.minutes * 60_000;
  const same = await db.getFirstAsync(
    `SELECT 1 FROM (
       SELECT started_at AS a, ended_at AS b FROM tracks WHERE activity_id IS NOT NULL
       UNION ALL SELECT started_at, started_at + minutes * 60000 FROM workouts WHERE minutes IS NOT NULL
       UNION ALL SELECT started_at, started_at + minutes * 60000 FROM found_sessions
     ) WHERE MIN(b, ?) - MAX(a, ?) > ? / 2`,
    [end, s.started_at, end - s.started_at],
  );
  await db.runAsync(
    `INSERT OR IGNORE INTO found_sessions (uid, kind, started_at, minutes, distance_km, avg_bpm, source, state)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [s.uid, s.kind, s.started_at, s.minutes, s.distance_km, s.avg_bpm, s.source, same ? 'skipped' : 'new'],
  );
}

export function listNewSessions(db: Db) {
  return db.getAllAsync<FoundSession>(
    "SELECT * FROM found_sessions WHERE state = 'new' ORDER BY started_at DESC",
    [],
  );
}

export async function skipSession(db: Db, uid: string) {
  await db.runAsync("UPDATE found_sessions SET state = 'skipped' WHERE uid = ?", [uid]);
}

export async function addSessionToDiary(db: Db, s: FoundSession, effort: Effort) {
  await db.withTransactionAsync(async () => {
    const done = await db.runAsync("UPDATE found_sessions SET state = 'added' WHERE uid = ? AND state = 'new'", [s.uid]);
    if (done.changes === 0) return;
    const day = dayOf(new Date(s.started_at));
    if (s.kind === 'gym' || s.kind === 'home') {
      await db.runAsync('INSERT INTO workouts (day, kind, started_at, minutes, effort) VALUES (?, ?, ?, ?, ?)', [
        day, s.kind, s.started_at, s.minutes, effort,
      ]);
    } else {
      // Climbing is stored the same way as in addActivity.
      const climb = s.kind === 'climb';
      await db.runAsync('INSERT INTO activities (day, kind, sport, minutes, effort, distance_km) VALUES (?, ?, ?, ?, ?, ?)', [
        day, climb ? 'other' : s.kind, climb ? 'climb' : null, s.minutes, effort, s.distance_km,
      ]);
    }
  });
}

// GPS tracks

export type OpenTrack = {
  id: number;
  kind: TrackKind;
  started_at: number;
  active_ms: number;
  resumed_at: number | null;
  segment: number;
};

export function getOpenTrack(db: Db) {
  return db.getFirstAsync<OpenTrack>(
    'SELECT id, kind, started_at, active_ms, resumed_at, segment FROM tracks WHERE activity_id IS NULL ORDER BY id DESC LIMIT 1',
    [],
  );
}

export async function startTrack(db: Db, kind: TrackKind, now: number) {
  await db.runAsync('INSERT INTO tracks (kind, started_at, resumed_at) VALUES (?, ?, ?)', [kind, now, now]);
}

export async function pauseTrack(db: Db, id: number, now: number) {
  await db.runAsync(
    'UPDATE tracks SET active_ms = active_ms + ? - resumed_at, resumed_at = NULL WHERE id = ? AND resumed_at IS NOT NULL',
    [now, id],
  );
}

export async function resumeTrack(db: Db, id: number, now: number) {
  await db.runAsync('UPDATE tracks SET resumed_at = ?, segment = segment + 1 WHERE id = ? AND resumed_at IS NULL', [now, id]);
}

export const elapsedMs = (t: OpenTrack, now: number) =>
  t.active_ms + (t.resumed_at === null ? 0 : Math.max(0, now - t.resumed_at));

const POINTS_AT_ONCE = 100;

export async function addTrackPoints(db: Db, track: OpenTrack, points: Omit<TrackPoint, 'segment'>[]) {
  const since = track.resumed_at;
  if (since === null) return;
  // The phone can hand over an old position first. It belongs to before the start.
  const fresh = points.filter((p) => p.at >= since);
  // One write for a whole batch, but SQLite allows only so many values at once.
  for (let i = 0; i < fresh.length; i += POINTS_AT_ONCE) {
    const batch = fresh.slice(i, i + POINTS_AT_ONCE);
    await db.runAsync(
      `INSERT OR IGNORE INTO track_points (track_id, at, segment, lat, lon, accuracy, speed)
       VALUES ${batch.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(', ')}`,
      batch.flatMap((p) => [track.id, p.at, track.segment, p.lat, p.lon, p.accuracy, p.speed]),
    );
  }
}

/** Half time lasts 15 minutes and a long picnic less than this. Ours. */
export const FORGOTTEN_MS = 45 * 60_000;
/** Slow walking, in metres per second. A phone on a table shows less. */
const MOVING = 1;

/**
 * Pauses a recording nobody has moved in for 45 minutes, so a forgotten one
 * can't empty the battery. A run then ends at the last step. Other sports can be
 * indoors, where GPS sees no movement, so their time is kept. True when it paused.
 */
export async function pauseForgotten(db: Db, track: OpenTrack, now: number): Promise<boolean> {
  if (track.resumed_at === null || now - track.resumed_at < FORGOTTEN_MS) return false;
  const row = await db.getFirstAsync<{ at: number | null }>(
    'SELECT MAX(at) AS at FROM track_points WHERE track_id = ? AND at >= ? AND speed >= ?',
    [track.id, track.resumed_at, MOVING],
  );
  const moved = row?.at ?? null;
  if (now - (moved ?? track.resumed_at) < FORGOTTEN_MS) return false;
  await pauseTrack(db, track.id, track.kind === 'run' && moved !== null ? moved : now);
  return true;
}

export function listTrackPoints(db: Db, id: number, after: number) {
  return db.getAllAsync<TrackPoint>(
    'SELECT at, segment, lat, lon, accuracy, speed FROM track_points WHERE track_id = ? AND at > ? ORDER BY at',
    [id, after],
  );
}

/** Puts the track in the diary and drops its raw readings. */
export async function saveTrack(db: Db, open: OpenTrack, track: Track, effort: Effort, now: number) {
  const ms = elapsedMs(open, now);
  await db.withTransactionAsync(async () => {
    const activity = await db.runAsync(
      'INSERT INTO activities (day, kind, minutes, effort, distance_km) VALUES (?, ?, ?, ?, ?)',
      [
        dayOf(new Date(open.started_at)),
        open.kind,
        Math.max(1, Math.round(ms / 6000) / 10),
        effort,
        track.metres >= 50 ? Math.round(track.metres / 10) / 100 : null,
      ],
    );
    await db.runAsync(
      `UPDATE tracks SET activity_id = ?, ended_at = ?, active_ms = ?, resumed_at = NULL, top_kmh = ?, splits = ?, route = ? WHERE id = ?`,
      [
        activity.lastInsertRowId,
        now,
        ms,
        track.topSpeed === null ? null : Math.round(track.topSpeed * 36) / 10,
        JSON.stringify(track.splits),
        JSON.stringify(track.route),
        open.id,
      ],
    );
    await db.runAsync('DELETE FROM track_points WHERE track_id = ?', [open.id]);
  });
}

export async function hasSavedTrack(db: Db) {
  return (await db.getFirstAsync('SELECT id FROM tracks WHERE activity_id IS NOT NULL LIMIT 1', [])) !== null;
}

export async function deleteTrack(db: Db, id: number) {
  await db.runAsync('DELETE FROM tracks WHERE id = ?', [id]);
}

export type SavedTrack = {
  started_at: number;
  ended_at: number;
  top_kmh: number | null;
  splits: number[];
  route: [number, number][];
};

export async function getSavedTrack(db: Db, activityId: number): Promise<SavedTrack | null> {
  const row = await db.getFirstAsync<Omit<SavedTrack, 'splits' | 'route'> & { splits: string; route: string }>(
    'SELECT started_at, ended_at, top_kmh, splits, route FROM tracks WHERE activity_id = ?',
    [activityId],
  );
  return row && { ...row, splits: JSON.parse(row.splits), route: JSON.parse(row.route) };
}

// Heart rate, kept as one row for each minute

export async function addHeartReading(db: Db, bpm: number, now: number) {
  await db.runAsync(
    `INSERT INTO heart_minutes (minute, total, readings, highest) VALUES (?, ?, 1, ?)
     ON CONFLICT(minute) DO UPDATE SET
       total = total + excluded.total, readings = readings + 1, highest = MAX(highest, excluded.highest)`,
    [Math.floor(now / 60_000), bpm, bpm],
  );
}

export type HeartSummary = { average: number; highest: number };

/** Null when no sensor was on between these times. */
export async function getHeartSummary(db: Db, from: number, to: number): Promise<HeartSummary | null> {
  const row = await db.getFirstAsync<{ average: number | null; highest: number }>(
    'SELECT 1.0 * SUM(total) / SUM(readings) AS average, MAX(highest) AS highest FROM heart_minutes WHERE minute BETWEEN ? AND ?',
    [Math.floor(from / 60_000), Math.floor(to / 60_000)],
  );
  return row && row.average !== null ? { average: Math.round(row.average), highest: row.highest } : null;
}

// Bluetooth sensors

export type Sensor = { id: string; name: string };

export function getSensor(db: Db) {
  return db.getFirstAsync<Sensor>('SELECT id, name FROM sensors LIMIT 1', []);
}

/** The app remembers one sensor at a time. */
export async function setSensor(db: Db, sensor: Sensor | null) {
  await db.runAsync('DELETE FROM sensors', []);
  if (sensor) await db.runAsync('INSERT INTO sensors (id, name) VALUES (?, ?)', [sensor.id, sensor.name]);
}

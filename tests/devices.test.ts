import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as store from '../src/lib/db.ts';
import * as devices from '../src/lib/device-db.ts';
import { appName, kindOfExercise } from '../src/lib/health-map.ts';
import { parseHeartRate } from '../src/lib/heart.ts';
import { createRunDisplay, runNumbers, type RunNumbers } from '../src/lib/run-display.ts';
import { emptyTrack, extendTrack, metresBetween, type TrackPoint } from '../src/lib/track.ts';
import { openTestDb } from './helpers.ts';

const START = new Date(2026, 11, 26, 9, 0).getTime();
const METRES_PER_DEGREE = (6_371_000 * Math.PI) / 180;

/** One reading a second, heading north. */
function walk(seconds: number, speed: number, from: Partial<TrackPoint> = {}): TrackPoint[] {
  return Array.from({ length: seconds + 1 }, (_, i) => ({
    at: (from.at ?? START) + i * 1000,
    segment: from.segment ?? 0,
    lat: (from.lat ?? 0) + (i * speed) / METRES_PER_DEGREE,
    lon: 0,
    accuracy: 5,
    speed,
  }));
}
const near = (actual: number, wanted: number, off: number) =>
  assert.ok(Math.abs(actual - wanted) <= off, `${actual} is not within ${off} of ${wanted}`);

test('heart rate messages are read in both sizes', () => {
  assert.equal(parseHeartRate([0b00000, 72]), 72);
  assert.equal(parseHeartRate([0b10110, 141, 200, 3]), 141);
  assert.equal(parseHeartRate([0b00001, 172, 0]), 172);
  assert.equal(parseHeartRate([0b00100, 72]), null, 'not touching skin');
  assert.equal(parseHeartRate([0, 0]), null);
  assert.equal(parseHeartRate([0b1, 72]), null);
  assert.equal(parseHeartRate([]), null);
});

test('distance, splits and top speed of a steady run', () => {
  const t = extendTrack(emptyTrack(), walk(700, 3), 'run');
  near(t.metres, 2100, 6);
  assert.equal(t.splits.length, 2);
  for (const s of t.splits) near(s, 333_333, 1500);
  assert.equal(t.topSpeed, 3);
});

test('a run read in pieces equals one read at once', () => {
  const points = walk(700, 3);
  let t = emptyTrack();
  for (let i = 0; i < points.length; i += 7) t = extendTrack(t, points.slice(i, i + 7), 'run');
  assert.deepEqual(t, extendTrack(emptyTrack(), points, 'run'));
});

test('standing still, vague readings and jumps add nothing', () => {
  const wobble = walk(120, 0).map((p, i) => ({ ...p, lat: (i % 2) * (8 / METRES_PER_DEGREE), speed: 0.1 }));
  assert.equal(extendTrack(emptyTrack(), wobble, 'run').metres, 0);
  const vague = walk(100, 3).map((p) => ({ ...p, accuracy: 60 }));
  assert.equal(extendTrack(emptyTrack(), vague, 'run').metres, 0);
  const jump = walk(100, 3);
  jump[50] = { ...jump[50], lat: 1, speed: 90 };
  const t = extendTrack(emptyTrack(), jump, 'run');
  near(t.metres, 300, 6);
  assert.equal(t.topSpeed, 3);
});

test('one fast reading is not a top speed, three in a row are', () => {
  const points = walk(30, 3);
  points[10].speed = 9;
  assert.equal(extendTrack(emptyTrack(), points, 'run').topSpeed, 3);
  points[11].speed = 8;
  points[12].speed = 8.5;
  assert.equal(extendTrack(emptyTrack(), points, 'run').topSpeed, 8);
});

test('ground covered during a pause does not count', () => {
  const first = walk(100, 3);
  const second = walk(100, 3, { at: START + 600_000, lat: 0.01, segment: 1 });
  near(extendTrack(emptyTrack(), [...first, ...second], 'run').metres, 600, 10);
});

test('metres between two known places', () => {
  // Paris to London is about 344 km.
  near(metresBetween({ lat: 48.8566, lon: 2.3522 }, { lat: 51.5074, lon: -0.1278 }), 343_500, 1000);
});

test('a recorded run lands in the diary with its details', async () => {
  const db = await openTestDb();
  await devices.startTrack(db, 'run', START);
  let open = (await devices.getOpenTrack(db))!;
  await devices.addTrackPoints(db, open, [{ ...walk(0, 3)[0], at: START - 5000 }, ...walk(100, 3)]);
  assert.equal((await devices.listTrackPoints(db, open.id, 0)).length, 101, 'a position from before the start is dropped');
  await devices.pauseTrack(db, open.id, START + 100_000);
  open = (await devices.getOpenTrack(db))!;
  await devices.addTrackPoints(db, open, walk(5, 3, { at: START + 110_000 }));
  assert.equal((await devices.listTrackPoints(db, open.id, 0)).length, 101, 'nothing is saved while paused');
  await devices.resumeTrack(db, open.id, START + 200_000);
  open = (await devices.getOpenTrack(db))!;
  assert.equal(open.segment, 1);
  assert.equal(devices.elapsedMs(open, START + 220_000), 120_000);
  const track = extendTrack(emptyTrack(), await devices.listTrackPoints(db, open.id, 0), 'run');
  await devices.saveTrack(db, open, track, 'hard', START + 220_000);

  assert.equal(await devices.getOpenTrack(db), null);
  const [activity] = await store.listActivities(db);
  assert.deepEqual({ ...activity }, { id: 1, day: '2026-12-26', kind: 'run', minutes: 2, effort: 'hard', distance_km: 0.3 });
  const saved = (await devices.getSavedTrack(db, activity.id))!;
  assert.equal(saved.top_kmh, 10.8);
  assert.ok(saved.route.length > 10);
  await store.deleteActivity(db, activity.id);
  assert.equal(await devices.getSavedTrack(db, activity.id), null);
});

test('heart rate is averaged between two moments', async () => {
  const db = await openTestDb();
  for (const [bpm, minute] of [[100, 0], [120, 0], [170, 1], [90, 30]]) {
    await devices.addHeartReading(db, bpm, START + minute * 60_000);
  }
  assert.deepEqual(await devices.getHeartSummary(db, START, START + 5 * 60_000), { average: 130, highest: 170 });
  assert.equal(await devices.getHeartSummary(db, START + 10 * 60_000, START + 20 * 60_000), null);
});

test('a scale fills in the weight once and never beats a typed one', async () => {
  const db = await openTestDb();
  const weights = async () => (await store.listMeasurements(db)).map((m) => m.weight_kg);
  assert.equal(await devices.importWeight(db, { uid: 'a', at: START, kg: 80.234 }), true);
  assert.deepEqual(await weights(), [80.2]);
  await store.deleteMeasurement(db, '2026-12-26');
  assert.equal(await devices.importWeight(db, { uid: 'a', at: START, kg: 80.234 }), false);
  assert.deepEqual(await weights(), [], 'a deleted weigh-in stays deleted');
  await store.saveMeasurement(db, { day: '2026-12-26', weight_kg: 79, waist_cm: 84, chest_cm: null, arm_cm: null, thigh_cm: null });
  await devices.importWeight(db, { uid: 'b', at: START, kg: 80 });
  assert.deepEqual(await weights(), [79]);
});

const session = { kind: 'run' as const, started_at: START, minutes: 30, distance_km: 5, avg_bpm: 150, source: 'com.xiaomi.wearable' };

test('a watch workout waits for a yes, and is added once', async () => {
  const db = await openTestDb();
  await devices.saveFoundSession(db, { ...session, uid: 'run' });
  await devices.saveFoundSession(db, { ...session, uid: 'gym', kind: 'gym', started_at: START + 7_200_000 });
  assert.equal((await store.listDiary(db, 10)).length, 0);
  for (const s of await devices.listNewSessions(db)) {
    await devices.addSessionToDiary(db, s, 'hard');
    await devices.addSessionToDiary(db, s, 'hard');
  }
  assert.deepEqual((await store.listDiary(db, 10)).map((e) => e.kind).sort(), ['gym', 'run']);
  assert.equal((await devices.listNewSessions(db)).length, 0);
});

test('a workout seen twice is offered once', async () => {
  const db = await openTestDb();
  const id = await store.startWorkout(db, 'gym', '2026-12-26', START);
  await store.finishWorkout(db, id, 60, 'hard');
  await devices.saveFoundSession(db, { ...session, uid: 'same as the gym', kind: 'gym', started_at: START + 60_000 });
  assert.equal((await devices.listNewSessions(db)).length, 0);
  await devices.saveFoundSession(db, { ...session, uid: 'later', started_at: START + 7_200_000 });
  await devices.saveFoundSession(db, { ...session, uid: 'later, from Strava', started_at: START + 7_260_000 });
  assert.deepEqual((await devices.listNewSessions(db)).map((s) => s.uid), ['later']);
});

test('a missing reading keeps the earlier one', async () => {
  const db = await openTestDb();
  const day = { day: '2026-12-26', steps: 4000, sleep_minutes: 430, resting_bpm: 55, sources: ['android'] };
  await devices.saveDeviceDay(db, day);
  await devices.saveDeviceDay(db, { ...day, steps: 6000, sleep_minutes: null });
  assert.deepEqual(await devices.listDeviceDays(db, '2026-12-01'), [{ ...day, steps: 6000 }]);
});

test('device data is in the backup, and older backups still restore', async () => {
  const db = await openTestDb();
  await devices.startTrack(db, 'run', START);
  await devices.saveTrack(db, (await devices.getOpenTrack(db))!, extendTrack(emptyTrack(), walk(100, 3), 'run'), 'easy', START + 100_000);
  await devices.setSensor(db, { id: 'AA:BB', name: 'Strap' });
  await devices.addHeartReading(db, 120, START);
  const text = await store.exportBackup(db);
  const fresh = await openTestDb();
  await store.restoreBackup(fresh, store.readBackup(text));
  assert.equal(await store.exportBackup(fresh), text);

  const old = JSON.parse(text);
  old.version = 3;
  for (const name of Object.keys(devices.DEVICE_TABLES)) delete old.tables[name];
  await store.restoreBackup(fresh, store.readBackup(JSON.stringify(old)));
  assert.equal((await store.listActivities(fresh)).length, 1);
  assert.equal(await devices.getSensor(fresh), null);
});

test('a phone on version 0.3 keeps its diary and gets the device tables', async () => {
  const db = await openTestDb();
  await store.addActivity(db, { day: '2026-12-26', kind: 'run', minutes: 30, effort: 'easy', distance_km: 5 });
  for (const name of ['track_points', ...Object.keys(devices.DEVICE_TABLES)]) await db.execAsync(`DROP TABLE ${name}`);
  await db.execAsync('PRAGMA user_version = 3');
  await store.migrate(db);
  assert.equal((await store.listActivities(db)).length, 1);
  assert.equal(await devices.getOpenTrack(db), null);
});

test('names for sports and apps', () => {
  assert.equal(kindOfExercise(56), 'run');
  assert.equal(kindOfExercise(79), 'other');
  assert.equal(appName('com.xiaomi.wearable'), 'Mi Fitness');
  assert.equal(appName('com.android.healthconnect.phone.jd5b'), 'This phone');
  assert.equal(appName('com.unknown'), 'com.unknown');
});

test('a batch of readings is saved in one go, without those from before the start', async () => {
  const db = await openTestDb();
  await devices.startTrack(db, 'run', START);
  const open = (await devices.getOpenTrack(db))!;
  const points = walk(250, 3, { at: START - 2000 });
  await devices.addTrackPoints(db, open, points);
  await devices.addTrackPoints(db, open, points.slice(-5));
  const saved = await devices.listTrackPoints(db, open.id, 0);
  assert.deepEqual(saved.map((p) => p.at), points.slice(2).map((p) => p.at));
  await devices.addTrackPoints(db, open, []);
});

test('a forgotten recording pauses, and a run ends at the last step', async () => {
  for (const kind of ['run', 'soccer'] as const) {
    const db = await openTestDb();
    await devices.startTrack(db, kind, START);
    const open = (await devices.getOpenTrack(db))!;
    const moving = walk(600, 3);
    await devices.addTrackPoints(db, open, moving);
    const stopped = moving.at(-1)!.at;
    await devices.addTrackPoints(db, open, walk(60, 0.2, { at: stopped + 1000 }));
    assert.equal(await devices.pauseForgotten(db, open, stopped + devices.FORGOTTEN_MS - 1), false);
    const now = stopped + devices.FORGOTTEN_MS;
    assert.equal(await devices.pauseForgotten(db, open, now), true);
    const paused = (await devices.getOpenTrack(db))!;
    assert.equal(paused.resumed_at, null);
    assert.equal(paused.active_ms, kind === 'run' ? 600_000 : now - START);
    assert.equal(await devices.pauseForgotten(db, paused, now * 2), false, 'it is paused already');
  }
});

test('a recording without any GPS speed, like a treadmill, keeps its time', async () => {
  const db = await openTestDb();
  await devices.startTrack(db, 'run', START);
  const open = (await devices.getOpenTrack(db))!;
  assert.equal(await devices.pauseForgotten(db, open, START + devices.FORGOTTEN_MS), true);
  assert.equal((await devices.getOpenTrack(db))!.active_ms, devices.FORGOTTEN_MS);
});

test('the lock screen shows distance, average, top speed, pace and the last kilometre', () => {
  const track = extendTrack(emptyTrack(), walk(400, 3), 'run');
  assert.deepEqual(runNumbers(track, 'Run', 400_000), {
    kind: 'Run', elapsedMs: 400_000, distance: '1.20', average: '10.8', top: '10.8', pace: '5:33', lastKm: '5:33', speed: '10.8',
  });
  const start = runNumbers(emptyTrack(), 'Run', 2000);
  assert.deepEqual([start.distance, start.average, start.top, start.pace, start.lastKm, start.speed], ['0.00', '–', '–', '–', '–', '–']);
});

test('the lock screen is updated every ten seconds and keeps up after a restart', async () => {
  const points = walk(300, 3);
  const shown: RunNumbers[] = [];
  let visible = false;
  const asked: number[] = [];
  const show = (n: RunNumbers) => (visible ? shown.push(n) > 0 : false);
  const at = (display: ReturnType<typeof createRunDisplay>, s: number, id = 1) =>
    display(
      { id, kind: 'run', name: 'Run', elapsedMs: s * 1000 },
      async (after) => {
        asked.push(after);
        return points.filter((p) => p.at > after && p.at <= START + s * 1000);
      },
      START + s * 1000,
    );
  const display = createRunDisplay(show);
  await at(display, 1);
  visible = true;
  for (let s = 2; s <= 100; s++) await at(display, s);
  assert.equal(shown.length, 10, 'at 2, 12, 22 seconds and so on');
  assert.equal(asked.length, 11, 'nothing is read in between');
  assert.equal(asked.at(-1), START + 82_000, 'only what is new');
  const restarted = createRunDisplay(show);
  await at(restarted, 200);
  await at(display, 200);
  assert.deepEqual(shown.at(-1), shown.at(-2));
  near(Number(shown.at(-1)!.distance), 0.6, 0.02);
  await at(display, 201, 2);
  assert.equal(shown.length, 13, 'a new recording shows at once');
});

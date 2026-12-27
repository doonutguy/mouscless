import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addActivity, exportBackup, readBackup, restoreBackup } from '../src/lib/db.ts';
import { chooseMusic, createFollower, FIRST_GUESS, getPlaylists, KEEP_MS, musicNow, setClientId, type Spotify, levelFor, readPlaylistLink, runningSpeed, setPlaylist, spotifyUri, usualSpeed } from '../src/lib/run-music.ts';
import { openTestDb } from './helpers.ts';

const ID = '37i9dQZF1DX0hWmn8d5pRe';
const LINK = `https://open.spotify.com/playlist/${ID}`;

test('a copied Spotify link is recognised', () => {
  assert.equal(readPlaylistLink(`${LINK}?si=abc123&pi=x`), LINK);
  assert.equal(readPlaylistLink(`Listen to this: https://open.spotify.com/intl-de/playlist/${ID}?si=1`), LINK);
  assert.equal(readPlaylistLink(`spotify:playlist:${ID}`), LINK);
  for (const wrong of ['', 'hello', `https://open.spotify.com/track/${ID}`, `https://example.com/playlist/${ID}`, 'https://open.spotify.com/playlist/short']) {
    assert.equal(readPlaylistLink(wrong), null, wrong);
  }
  assert.equal(spotifyUri(LINK), `spotify:playlist:${ID}`);
});

test('playlists are kept, changed, removed and backed up', async () => {
  const db = await openTestDb();
  await setPlaylist(db, 'fast', 'https://open.spotify.com/album/1');
  await setPlaylist(db, 'fast', LINK);
  await setPlaylist(db, 'easy', LINK);
  await setPlaylist(db, 'easy', null);
  assert.deepEqual(await getPlaylists(db), { fast: LINK });
  const other = await openTestDb();
  await restoreBackup(other, readBackup(await exportBackup(db)));
  assert.deepEqual(await getPlaylists(other), { fast: LINK });
});

test('a backup cannot bring in a link to anywhere else', async () => {
  const db = await openTestDb();
  await setPlaylist(db, 'easy', 'https://example.com/playlist/37i9dQZF1DX0hWmn8d5pRe');
  await setPlaylist(db, 'fast', LINK);
  assert.deepEqual(await getPlaylists(db), { fast: LINK });
});

test('the usual speed is the middle of the latest runs', async () => {
  const db = await openTestDb();
  assert.equal(await usualSpeed(db), FIRST_GUESS);
  const run = (minutes: number, distance_km: number | null) =>
    addActivity(db, { day: '2026-12-20', kind: 'run', minutes, effort: 'easy', distance_km });
  await run(25, 5);
  await run(30, 5);
  await run(60, 5);
  await run(1, 0.4);
  await run(20, null);
  assert.ok(Math.abs((await usualSpeed(db)) - 1000 / 360) < 1e-9);
});

const NOW = 1_000_000;
const readings = (count: number, speed: number | null, accuracy = 5) =>
  Array.from({ length: count }, (_, i) => ({ at: NOW - i * 1000, segment: 0, lat: 0, lon: 0, accuracy, speed }));

test('the speed needs enough fresh, good readings and real running', () => {
  assert.equal(runningSpeed(readings(15, 3), NOW), 3);
  assert.equal(runningSpeed(readings(5, 3), NOW), null);
  assert.equal(runningSpeed(readings(15, 3, 60), NOW), null);
  assert.equal(runningSpeed(readings(15, null), NOW), null);
  assert.equal(runningSpeed(readings(15, 1.3), NOW), null);
  assert.equal(runningSpeed(readings(15, 3), NOW + 60_000), null);
});

test('Spotify follows the speed only when it should', async () => {
  const db = await openTestDb();
  const played: string[] = [];
  let paused = false;
  let broken = false;
  const fake: Spotify = {
    connect: async () => {
      if (broken) throw new Error('no answer');
    },
    isPaused: async () => paused,
    play: async (uri) => void played.push(uri),
  };
  const follow = createFollower(fake);
  let clock = NOW;
  const run = (speed: number, now: number) =>
    follow(db, async () => readings(15, speed).map((p, i) => ({ ...p, at: now - i * 1000 })), now);
  const uri = `spotify:playlist:${ID}`;
  await setPlaylist(db, 'fast', LINK);
  const step = (ms: number) => (clock += ms);

  chooseMusic(null, 0);
  await run(4, clock);
  chooseMusic('easy', step(10_000));
  await run(4, step(KEEP_MS));
  assert.deepEqual(played, [], 'not set up yet');

  await setClientId(db, 'a'.repeat(32));
  chooseMusic(null, 0);
  await run(4, step(KEEP_MS));
  assert.deepEqual(played, [], 'no music was started for this run');

  chooseMusic('easy', clock);
  await run(4, step(KEEP_MS / 2));
  assert.deepEqual(played, [], 'the song just started');
  paused = true;
  await run(4, step(KEEP_MS));
  assert.deepEqual(played, [], 'the person paused it');
  paused = false;
  broken = true;
  await assert.rejects(run(4, step(KEEP_MS)));
  broken = false;
  await run(4, step(KEEP_MS));
  assert.deepEqual(played, [uri]);
  assert.equal(musicNow(clock), 'fast');
  await run(4, step(KEEP_MS));
  await run(2, step(KEEP_MS));
  assert.deepEqual(played, [uri], 'already right, and easy has no playlist');
  chooseMusic(null, 0);
});

test('the level follows the speed, but does not flicker on a border', () => {
  assert.equal(levelFor(2.4, 3, null), 'easy');
  assert.equal(levelFor(3, 3, null), 'steady');
  assert.equal(levelFor(3.6, 3, null), 'fast');
  const border = 3 * 1.1;
  assert.equal(levelFor(border + 0.03, 3, 'steady'), 'steady');
  assert.equal(levelFor(border - 0.03, 3, 'fast'), 'fast');
  assert.equal(levelFor(3 * 0.94, 3, 'easy'), 'easy');
  assert.equal(levelFor(3 * 0.9, 3, 'steady'), 'steady');
  assert.equal(levelFor(3.6, 3, 'easy'), 'fast');
});

import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';

import { findUpdate, isLookDue, megabytes, patchFor, patchUrl, readUpdate, shouldAskFirst, updateUrl } from '../src/lib/update.ts';

const release = { build: 12, version: '0.5.0', size: 40_000_000, sha256: 'a'.repeat(64), notes: ['Add recipes'], patches: [{ from: 11, size: 900_000 }] };
const answer = (body: unknown, status = 200) =>
  mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(body), { status }));

afterEach(() => mock.restoreAll());

test('only a higher build is an update', async () => {
  answer(release);
  assert.deepEqual(await findUpdate(11), release);
  assert.equal(await findUpdate(12), null);
  assert.equal(await findUpdate(13), null);
});

test('no release yet means no update', async () => {
  answer({}, 404);
  assert.equal(await findUpdate(1), null);
});

test('no internet or a broken answer is an error, not "up to date"', async () => {
  mock.method(globalThis, 'fetch', async () => { throw new TypeError('Network request failed'); });
  await assert.rejects(findUpdate(1));
  answer({}, 500);
  await assert.rejects(findUpdate(1));
  assert.throws(() => readUpdate({ ...release, build: '12' }));
  assert.throws(() => readUpdate({ ...release, sha256: undefined }));
  assert.throws(() => readUpdate(null));
});

test('the file always comes from this repository', () => {
  const update = readUpdate({ ...release, url: 'https://example.com/bad.apk' });
  assert.equal(updateUrl(update), 'https://github.com/doonutguy/mouscless/releases/download/build-12/mouscless.apk');
});

test('a patch is used only when it fits the build on the phone', () => {
  const update = readUpdate(release);
  assert.deepEqual(patchFor(update, 11), { from: 11, size: 900_000 });
  assert.equal(patchFor(update, 10), null);
  assert.equal(patchFor(readUpdate({ ...release, patches: [{ from: 11, size: release.size }] }), 11), null);
  assert.equal(patchUrl(update, update.patches[0]), 'https://github.com/doonutguy/mouscless/releases/download/build-12/from-11.patch');
});

test('a release without patches, or with broken ones, still offers the whole app', () => {
  assert.deepEqual(readUpdate({ ...release, patches: undefined }).patches, []);
  assert.deepEqual(readUpdate({ ...release, patches: [null, { from: '11', size: 5 }, { from: 11 }, { from: 10, size: 5, url: 'x' }] }).patches, [{ from: 10, size: 5 }]);
});

test('only a big download on mobile data needs a yes', () => {
  assert.equal(shouldAskFirst(35e6, true), true);
  assert.equal(shouldAskFirst(35e6, false), false);
  assert.equal(shouldAskFirst(2e6, true), false);
  assert.equal(megabytes(400_000), 'less than 1 MB');
  assert.equal(megabytes(34_800_000), 'about 35 MB');
});

test('a quiet look is rarer on mobile data, and a clock set back does not block it', () => {
  const hour = 3_600_000;
  assert.equal(isLookDue(0, 100 * hour, true), true);
  assert.equal(isLookDue(98 * hour, 100 * hour, true), false);
  assert.equal(isLookDue(98 * hour, 100 * hour, false), true);
  assert.equal(isLookDue(200 * hour, 100 * hour, true), true);
});

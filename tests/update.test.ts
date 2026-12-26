import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';

import { findUpdate, readUpdate, updateUrl } from '../src/lib/update.ts';

const release = { build: 12, version: '0.5.0', size: 40_000_000, sha256: 'a'.repeat(64), notes: ['Add recipes'] };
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

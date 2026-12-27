import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const has = (tool: string, flag: string) => spawnSync(tool, [flag]).error === undefined;
// GitHub has all of these. A computer without them can still run the other tests.
const skip = has('bsdiff', '') && has('javac', '-version') && has('python3', '--version') ? false : 'needs bsdiff, java and python3';

const RUN = `import com.doonutguy.smallupdate.Patch;
import java.io.File;
class Run {
  public static void main(String[] a) throws Exception {
    Patch.apply(new File(a[0]), new File(a[1]), new File(a[2]), Long.parseLong(a[3]));
  }
}`;

test('the phone makes exactly the new file out of the old one and a patch, or refuses', { skip }, () => {
  const folder = mkdtempSync(join(tmpdir(), 'patch-'));
  const at = (name: string) => join(folder, name);
  // Repeatable noise, so that nothing in it can be packed smaller.
  let seed = 7;
  const noise = (length: number) => Uint8Array.from({ length }, () => (seed = (seed * 48271) % 2147483647) & 255);
  const old = Buffer.from(noise(300_000));
  const next = Buffer.concat([old.subarray(0, 90_000), noise(5000), old.subarray(150_000), old.subarray(90_000, 140_000)]);
  next[200_000] ^= 1;
  writeFileSync(at('old'), old);
  writeFileSync(at('new'), next);
  execFileSync('python3', ['.github/make-patch.py', at('old'), at('new'), at('patch')]);
  assert.ok(statSync(at('patch')).size < 10_000);

  writeFileSync(at('Run.java'), RUN);
  execFileSync('javac', ['-d', folder, 'modules/small-update/android/src/main/java/com/doonutguy/smallupdate/Patch.java', at('Run.java')], { stdio: 'pipe' });
  const apply = (from: string, patch: string, size: number) => spawnSync('java', ['-cp', folder, 'Run', at(from), at(patch), at('made'), String(size)]).status;
  assert.equal(apply('old', 'patch', next.length), 0);
  assert.deepEqual(readFileSync(at('made')), next);

  assert.notEqual(apply('old', 'patch', next.length - 1), 0, 'another size');
  writeFileSync(at('cut'), readFileSync(at('patch')).subarray(0, 3000));
  assert.notEqual(apply('old', 'cut', next.length), 0, 'a patch that is cut off');
  writeFileSync(at('short'), old.subarray(0, 1000));
  assert.notEqual(apply('short', 'patch', next.length), 0, 'another old version');
});

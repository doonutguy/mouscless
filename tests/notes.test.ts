import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { GROUPS, NOTES, nextNote, notesIn, readSeen, type Built } from '../src/lib/notes/notes.ts';

const root = new URL('../', import.meta.url).pathname;
const built = createRequire(import.meta.url)('../plugins/built-features.js')() as Built;
const files = (dir: string) => readdirSync(root + dir, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => `${dir}/${f}`);
const routes = files('src/app').map((f) => f.replace('src/app/', '').replace('(tabs)/', '').replace('.tsx', '')).filter((r) => !r.endsWith('_layout'));

test('every note is short, complete and in a group', () => {
  assert.equal(new Set(NOTES.map((n) => n.id)).size, NOTES.length);
  for (const n of NOTES) {
    assert.ok(GROUPS.includes(n.group), n.id);
    assert.ok(n.steps.length >= 1 && n.steps.length <= 3, `${n.id} has ${n.steps.length} steps`);
    const words = [n.text, ...n.steps].join(' ').split(/\s+/).length;
    assert.ok(words <= 85, `${n.id} has ${words} words`);
  }
});

test('every screen has a note, and every note has a screen', () => {
  // The guide is the notes. The weak-or-numb question must not have anything in front of it.
  const bare = ['guide', 'signs'];
  const covered = new Set(NOTES.flatMap((n) => n.screens));
  for (const r of routes) assert.ok(covered.has(r) || bare.includes(r), `The screen ${r} has no how-to note. Add one in src/lib/notes/notes.ts`);
  for (const n of notesIn(built)) for (const s of n.screens) assert.ok(routes.includes(s), `${n.id} names the screen ${s}, which is gone`);
});

test('the guide only opens screens that exist', () => {
  for (const n of notesIn(built)) {
    if (!n.open) continue;
    const path = n.open === '/' ? 'index' : n.open.slice(1).replace(/^session\/.+/, 'session/[key]');
    assert.ok(routes.includes(path) || routes.includes(`${path}/index`), `${n.id} opens ${n.open}`);
  }
});

test('every button a note names is really in the app', () => {
  const code = [...files('src/app'), ...files('src/components')].map((f) => readFileSync(root + f, 'utf8')).join('\n');
  const examples = ['knee', '3 × 8'];
  for (const n of notesIn(built)) {
    for (const [, name] of [n.text, ...n.steps].join(' ').matchAll(/“([^”]+)”/g)) {
      assert.ok(examples.includes(name) || code.includes(name), `${n.id} talks about “${name}”, which no screen shows`);
    }
  }
});

test('a note about a feature waits until the feature is built', () => {
  assert.ok(!notesIn({}).some((n) => n.id === 'sleep'));
  assert.ok(notesIn({ sleep: true }).some((n) => n.id === 'sleep'));
  assert.equal(built.sleep, existsSync(`${root}src/app/sleep.tsx`));
});

test('a screen shows its notes one after the other, each once', () => {
  const seen = new Set<string>();
  const shown: string[] = [];
  for (let next = nextNote(NOTES, 'index', seen); next; next = nextNote(NOTES, 'index', seen)) {
    shown.push(`${next.note.id} ${next.place}/${next.of}`);
    seen.add(next.note.id);
  }
  assert.deepEqual(shown, ['today 1/2', 'map 2/2']);
  assert.equal(nextNote(NOTES, 'guide', new Set()), null);
});

test('a damaged list of read notes does not stop the app', () => {
  assert.deepEqual([...readSeen('["today",3]')], ['today']);
  for (const bad of [null, '', '{', '{"a":1}', 'null']) assert.equal(readSeen(bad).size, 0);
});

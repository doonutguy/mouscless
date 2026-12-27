import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';

import { ask, EXAMPLES } from '../src/lib/ask.ts';
import * as store from '../src/lib/db.ts';
import { ARMOR, CARE, DRILLS, SESSIONS } from '../src/lib/drills.ts';
import { CLIPS, FILMED_IDS, filmOf, type Clip } from '../src/lib/library/clips.ts';
import { doseOf } from '../src/lib/library/dose.ts';
import { draw, poseAt, reach, skeleton, viewOf } from '../src/lib/library/figure.ts';
import { byName, EXERCISES, goesWith, hurts, LIBRARY, possible, searchLibrary } from '../src/lib/library/index.ts';
import { MOVES, type MoveId } from '../src/lib/library/moves.ts';
import { applySwaps, findSwaps, REASONS, toDrill, withSwaps } from '../src/lib/library/swap.ts';
import { clearSwaps, listSwaps, saveSwap } from '../src/lib/library/swap-db.ts';
import { TOPICS } from '../src/lib/library/topics.ts';
import { AREAS } from '../src/lib/pain.ts';
import { isSource } from '../src/lib/papers/sources.ts';
import { openTestDb } from './helpers.ts';

const get = (id: string) => EXERCISES[id] ?? assert.fail(`no exercise ${id}`);
const asked = (q: string, last: string | null = null) => ask(q, { last: last ? get(last) : null, where: 'gym' });

test('every planned exercise has a guide that loads at least the same joints', () => {
  const used = new Set([...Object.keys(DRILLS), ...Object.values(SESSIONS).flatMap((s) => s.drills), ...Object.values(ARMOR).flat(), ...Object.values(CARE).flat()]);
  for (const id of used) {
    const e = get(id);
    if (e.kind === 'warm') continue;
    for (const area of DRILLS[id].loads) assert.ok(e.loads.includes(area), `${id} should load ${area}`);
  }
});

test('every guide is complete and points at things that exist', () => {
  assert.equal(new Set(LIBRARY.map((e) => e.id)).size, LIBRARY.length);
  assert.equal(new Set(LIBRARY.map((e) => e.name.toLowerCase())).size, LIBRARY.length);
  for (const e of LIBRARY) {
    assert.ok(e.how.length > 0 && e.mistakes.length > 0, e.id);
    for (const id of e.easier) assert.ok(get(id).level <= e.level, `${id} is not easier than ${e.id}`);
  }
  for (const t of TOPICS) for (const id of t.see ?? []) get(id);
  // A logged name has to lead back to its guide.
  for (const e of LIBRARY) {
    const { log } = toDrill(e);
    if (log) assert.equal(byName(log.name)?.id ?? e.id, e.id, log.name);
  }
});

test('the figure keeps its bones the same length and stays in the picture', () => {
  const [joint, end] = reach([0, 0], [100, 0], 13, 12, 1);
  assert.ok(Math.abs(Math.hypot(...joint) - 13) < 0.01);
  assert.ok(end[0] < 25);
  for (const [id, move] of Object.entries(MOVES) as [MoveId, (typeof MOVES)[MoveId]][]) {
    const view = viewOf(move);
    for (let i = 0; i < 20; i++) {
      const pose = poseAt(move, i / 20);
      for (const s of draw(move, pose)) assert.ok(s.kind === 'disc' || !s.d.includes('NaN'), id);
      const { head, arms, legs } = skeleton(move, pose);
      for (const [x, y] of [head, ...arms.flat(), ...legs.flat()]) {
        assert.ok(x >= view.x && x <= view.x + view.width && y >= view.y && y <= view.y + view.height, `${id} leaves the picture`);
      }
      for (const [a, b, c] of legs) {
        assert.ok(Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1]) - 19) < 0.1, id);
        assert.ok(Math.abs(Math.hypot(c[0] - b[0], c[1] - b[1]) - 19) < 0.1, id);
      }
    }
  }
});

test('a swap never loads a sore area, needs missing gear or repeats the session', () => {
  for (const from of LIBRARY) {
    if (from.kind === 'warm') continue;
    for (const area of AREAS) {
      for (const { exercise } of findSwaps(from, { reason: 'pain', where: 'home', sore: [area], taken: ['hipbridge'] })) {
        assert.deepEqual(hurts(exercise, [area]), []);
        assert.ok(possible(exercise, 'home', from.gear) && exercise.id !== 'hipbridge' && exercise.id !== from.id);
      }
    }
    for (const reason of REASONS) {
      for (const { exercise } of findSwaps(from, { reason, where: 'gym', sore: [] })) {
        assert.ok(exercise.level <= Math.max(from.level, reason === 'gear' ? 2 : 0), `${from.id} > ${exercise.id}`);
        if (reason === 'gear') assert.ok(possible(exercise, 'nothing'));
      }
    }
  }
  assert.equal(findSwaps(get('pullup'), { reason: 'hard', where: 'gym', sore: [] })[0].exercise.id, 'bandpullup');
  assert.ok(findSwaps(get('squat'), { reason: 'pain', where: 'gym', sore: ['knee'] }).length > 0);
  assert.equal(findSwaps(get('freestyle'), { reason: 'gear', where: 'gym', sore: [] })[0].exercise.sport, 'run');
});

test('swaps land in the plan, can be chained, and never go round in circles', () => {
  const drills = [DRILLS.warmup, DRILLS.squat, DRILLS.rdl];
  const swap = (from_id: string, to_id: string) => ({ from_id, to_id, reason: 'hard' as const });
  assert.deepEqual(applySwaps(drills, [swap('squat', 'goblet'), swap('goblet', 'bodysquat')]).map((d) => d.id), ['warmup', 'bodysquat', 'rdl']);
  assert.deepEqual(applySwaps(drills, [swap('squat', 'goblet'), swap('goblet', 'squat')]).map((d) => d.id), ['warmup', 'squat', 'rdl']);
  assert.deepEqual(applySwaps(drills, [swap('squat', 'rdl')]).map((d) => d.id), ['warmup', 'rdl']);
  // Left out for a sore knee, back as something that spares it. A later sore back takes it out again.
  const session = { drills: [DRILLS.warmup], leftOut: [{ drill: DRILLS.squat, areas: ['knee' as const] }], light: false };
  assert.deepEqual(withSwaps(session, [swap('squat', 'legcurl')], ['back']).drills.map((d) => d.id), ['warmup', 'legcurl']);
  assert.deepEqual(withSwaps(session, [swap('squat', 'backext')], ['back']).drills.map((d) => d.id), ['warmup']);
  assert.equal(toDrill(get('goblet')).log?.goalReps, 8);
  assert.deepEqual(doseOf(get('longrun')), { minutes: 20 });
});

test('swaps are stored, undone and backed up', async () => {
  const db = await openTestDb();
  await saveSwap(db, '2026-12-28', 'lower', { from_id: 'squat', to_id: 'goblet', reason: 'tired' });
  await saveSwap(db, '2026-12-28', 'upper', { from_id: 'bench', to_id: 'pushup', reason: 'gear' });
  const other = await openTestDb();
  await store.restoreBackup(other, store.readBackup(await store.exportBackup(db)));
  assert.deepEqual((await listSwaps(other, '2026-12-28', 'lower')).map((s) => s.to_id), ['goblet']);
  // Swapping back takes the swap away.
  await saveSwap(db, '2026-12-28', 'lower', { from_id: 'goblet', to_id: 'squat', reason: 'other' });
  assert.equal((await listSwaps(db, '2026-12-28', 'lower')).length, 0);
  await clearSwaps(db, '2026-12-28', 'upper');
  assert.equal((await listSwaps(db, '2026-12-28', 'upper')).length, 0);
});

test('the coach finds the right exercise and what you want to know about it', () => {
  const cases: [string, string, string][] = [
    ['How do I do a pull-up?', 'pullup', 'how'],
    ['hw to do pullups', 'pullup', 'how'],
    ['show me deadlfit form', 'deadlift', 'how'],
    ['romanian dead lift', 'rdl', 'how'],
    ['how much should I bench', 'bench', 'amount'],
    ['If I do deadlifts what other exercises should I do with it', 'deadlift', 'pair'],
    ['what are the main mistakes people do on bench press', 'bench', 'mistakes'],
    ["I couldn't do dips because I was tired", 'dip', 'swap'],
    ['alternative to bench press no barbell', 'bench', 'swap'],
    ['easier version of push ups', 'pushup', 'easier'],
    ['how do i do front crawl', 'freestyle', 'how'],
    ['how often should I run', 'longrun', 'amount'],
  ];
  for (const [q, id, focus] of cases) {
    const r = asked(q);
    assert.ok(r.kind === 'exercise', q);
    assert.deepEqual([r.exercise.id, r.focus], [id, focus], q);
  }
  const knee = asked('My knee hurts when I squat');
  assert.ok(knee.kind === 'exercise' && knee.reason === 'pain' && knee.sore.includes('knee'));
  const follow = asked('how much of it?', 'dip');
  assert.ok(follow.kind === 'exercise' && follow.exercise.id === 'dip' && follow.focus === 'amount');
});

test('the coach finds articles, lists and pain advice', () => {
  const topic = (q: string) => { const r = asked(q, 'dip'); return r.kind === 'topic' ? r.topic.id : r.kind; };
  assert.equal(topic('How do I breathe when I swim?'), 'swimbreath');
  assert.equal(topic('Does running kill my gains?'), 'mix');
  assert.equal(topic('are deadlifts bad for my back'), 'roundback');
  assert.equal(topic('how do I run faster'), 'runfast');
  assert.equal(topic('is creatine safe'), 'creatine');
  assert.equal(topic('how do I get my first pull-up'), 'firstpullup');
  assert.equal(topic('my back hurts'), 'pain');
  const home = asked('Exercises for my back at home');
  assert.ok(home.kind === 'list' && home.list.length > 2 && home.list.every((e) => possible(e, 'nothing')));
  for (const q of EXAMPLES) assert.notEqual(asked(q).kind, 'unknown', q);
});

test('the coach says when it does not know, and when to stop', () => {
  for (const q of ['who won the world cup', 'what is the capital of France', 'how to do yoga', 'hello', '???', '']) {
    assert.equal(asked(q, 'dip').kind, 'unknown', q);
  }
  const odd = asked('how do i do a zercher squat');
  assert.ok(odd.kind === 'exercise' && odd.unknownName === 'zercher squat');
  for (const q of ['i have chest pain', 'my chest hurts and I feel dizzy', 'my left arm went numb while benching', 'I fainted after squats', "I can't breathe"]) {
    assert.equal(asked(q).kind, 'urgent', q);
  }
});

test('search and pairs', () => {
  assert.equal(searchLibrary('pull up')[0].id, 'pullup');
  assert.ok(searchLibrary('hamstring').length > 2);
  assert.deepEqual(searchLibrary('xyzzy'), []);
  for (const e of LIBRARY) if (e.kind !== 'warm') assert.ok(goesWith(e).list.length > 0, e.id);
});

test('every film belongs to an exercise and has its files', () => {
  const folder = new URL('../assets/clips/', import.meta.url);
  const listed = readFileSync(new URL('../src/components/clip-files.ts', import.meta.url), 'utf8');
  const used = new Set<string>();
  for (const id of FILMED_IDS) {
    get(id);
    used.add(filmOf(id)!.clip);
  }
  const wanted: string[] = [];
  for (const [id, clip] of Object.entries(CLIPS) as [string, Clip][]) {
    assert.ok(used.has(id), `${id} is filmed for nothing`);
    assert.ok(clip.papers.length > 0 && clip.papers.every(isSource), id);
    wanted.push(`${id}.mp4`, `${id}.webp`, `${id}-thumb.webp`);
    // See-through only where a main muscle lies under another one.
    if (clip.deep) wanted.push(`${id}-inside.mp4`, `${id}-inside.webp`);
    if (clip.wrong) wanted.push(`${id}-wrong.webp`);
  }
  assert.deepEqual(readdirSync(folder).sort(), wanted.sort());
  for (const file of wanted) {
    assert.ok(listed.includes(`/${file}'`), `run tools/add-clip.py: ${file} is not listed`);
    // They are part of every full download.
    assert.ok(statSync(new URL(file, folder)).size < 700_000, `${file} is too big`);
  }
  assert.equal(filmOf('toString'), undefined);
});

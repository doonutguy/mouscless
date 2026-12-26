import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import * as proof from '../src/lib/papers/sources.ts';
import { AREAS } from '../src/lib/pain.ts';
import { ALL, findPaper, isTired, LINKS, PAPERS, papersFor, placesOf, suggestPapers } from '../src/lib/study/papers.ts';
import { chaptersOf, pieces, readingMinutes, wordsIn } from '../src/lib/study/text.ts';
import { SHELVES, type Block, type PaperText } from '../src/lib/study/types.ts';

const FOLDER = new URL('../assets/papers/', import.meta.url);
const files = readdirSync(FOLDER);
const read = (id: string): PaperText => JSON.parse(readFileSync(new URL(`${id}.json`, FOLDER), 'utf8'));
const texts = PAPERS.map((p) => read(p.id));

test('every stored paper has an explanation, and the other way round', () => {
  const stored = files.filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', ''));
  assert.deepEqual(stored.sort(), PAPERS.map((p) => p.id).sort());
  const list = readFileSync(new URL('../src/lib/study/texts.ts', import.meta.url), 'utf8');
  for (const f of files) assert.ok(list.includes(`assets/papers/${f}'`), `${f} is missing in texts.ts`);
});

test('only papers whose licence allows it are stored, with their credit', () => {
  for (const t of texts) {
    assert.match(t.licence, /^(CC BY \d\.\d|CC0)$/, t.id);
    assert.match(t.licenceUrl, /^https:\/\/creativecommons\.org\/(licenses\/by\/|publicdomain\/zero\/)/, t.id);
    assert.ok(t.authors.length > 0 && t.title && t.journal && t.doi && t.year > 1990, t.id);
  }
  // Everything else is a link, and says why.
  for (const p of LINKS) assert.match(p.licence, /NC|ND/, p.id);
  assert.ok(LINKS.every((p) => !files.some((f) => f.startsWith(p.id))));
});

test('every figure is there, and every table has even rows', () => {
  for (const t of texts) {
    for (const b of t.blocks) {
      if (b[0] === 'fig' && b[1]) assert.ok(existsSync(new URL(b[1], FOLDER)) && b[2] > 0 && b[3] > 0, b[1]);
      if (b[0] === 'tab') assert.equal(new Set(b[4].map((r) => r.length)).size, b[4].length > 0 ? 1 : 0, `${t.id} ${b[1]}`);
    }
  }
});

test('explanations are complete and point to real things', () => {
  assert.equal(new Set(ALL.map((p) => p.id)).size, PAPERS.length + LINKS.length);
  assert.equal(ALL.length, PAPERS.length + LINKS.length);
  for (const p of ALL) {
    assert.ok(p.limits.length >= 2, `${p.id} needs its weak points`);
    assert.ok(p.words.length >= 4, `${p.id} needs its hard words`);
    for (const text of [p.purpose, p.method, p.found, p.use]) assert.ok(text.split(' ').length <= 85, `${p.id}: "${text.slice(0, 30)}" is too long for a card`);
  }
  for (const s of SHELVES) assert.ok(ALL.some((p) => p.shelf === s), s);
});

test('a paper that is also in the proof list gets the same grade there', () => {
  const shared = Object.values<proof.Paper>(proof.PAPERS).filter((p) => p.pmcid && findPaper(p.pmcid));
  assert.ok(shared.length >= 5);
  for (const p of shared) assert.equal(findPaper(p.pmcid!)!.trust, p.grade, p.title);
});

test('a stored paper opens with its summary and has no empty chapter', () => {
  for (const t of texts) {
    const chapters = chaptersOf(t.blocks);
    assert.ok(chapters.length >= 3 && chapters.length <= 16, `${t.id} has ${chapters.length} chapters`);
    assert.ok(chapters.every((c) => c.blocks.length > 0 && c.title));
    assert.ok(readingMinutes(t.blocks) >= 5 && readingMinutes(t.blocks) <= 60, t.id);
    // No text gets lost on the way.
    assert.equal(chapters.reduce((sum, c) => sum + wordsIn(c.blocks), 0), wordsIn(t.blocks));
  }
});

test('short last chapters join the one before', () => {
  const long = Array.from({ length: 100 }, () => 'word').join(' ');
  const blocks: Block[] = [['h', 1, 'Abstract'], ['p', long], ['h', 1, '2. Methods'], ['p', long], ['h', 1, 'Thanks'], ['p', 'To everyone.']];
  assert.deepEqual(chaptersOf(blocks).map((c) => [c.title, c.kind, c.blocks.length]), [['Abstract', 'abstract', 1], ['Methods', 'method', 3]]);
});

test('marks in a line become styles, and nothing is left behind', () => {
  assert.deepEqual(pieces('a <i>b</i> x<sup>2</sup> &lt; 5'), [
    { text: 'a ', marks: [] },
    { text: 'b', marks: ['i'] },
    { text: ' x² < 5', marks: [] },
  ]);
  assert.deepEqual(pieces('VO<sub>2max</sub>'), [{ text: 'VO', marks: [] }, { text: '2max', marks: ['sub'] }]);
  for (const t of texts) {
    const lines = t.blocks.flatMap((b) => (b[0] === 'tab' ? [b[1], b[2], ...b[4].flat(), b[5]] : b[0] === 'li' ? b[1] : b.filter((x) => typeof x === 'string').slice(1))) as string[];
    for (const l of lines) for (const p of pieces(l)) assert.doesNotMatch(p.text, /<\/?(i|b|sup|sub)>|&(lt|gt|amp);/, `${t.id}: ${l.slice(0, 80)}`);
  }
});

test('suggestions follow what hurts and what the plan trains', () => {
  const none = () => false;
  const all = suggestPapers({ places: placesOf({ day: '2026-01-05', energy: 5, sleep_hours: 5, pains: { knee: 5 } }, ['back', 'knee']), nights: true, tired: true, focus: 'engine', done: none });
  assert.deepEqual(all.map((s) => s.why), [{ first: true }, { area: 'knee', from: 'checkin' }, { area: 'back', from: 'plan' }, { nights: true }, { tired: true }, { focus: 'engine' }]);
  assert.ok(all[1].paper.areas?.includes('knee'));
  // Rules for night workers only go to people who work at night.
  assert.ok(all[3].paper.nights && !all[4].paper.nights);
  assert.equal(new Set(all.map((s) => s.paper.id)).size, all.length);
  // What was read makes room for the next one.
  const second = suggestPapers({ places: [{ area: 'knee', from: 'plan' }], nights: false, tired: false, focus: null, done: (id) => id === all[0].paper.id || id === all[1].paper.id });
  assert.equal(second.length, 1);
  assert.ok(second[0].paper.areas?.includes('knee') && second[0].paper.id !== all[1].paper.id);
  assert.deepEqual(suggestPapers({ places: placesOf(null, AREAS), nights: true, tired: true, focus: 'power', done: () => true }), []);
  assert.equal(suggestPapers({ places: [], nights: false, tired: false, focus: null, done: none }).length, 1);
  const [next] = suggestPapers({ places: [], nights: false, tired: false, focus: null, done: (id) => id === all[0].paper.id });
  assert.deepEqual(next.why, { next: true });
  assert.equal(next.paper.level, 1);
  // The most fitting paper comes first, even if it is harder than one about many body parts.
  assert.equal(all[1].paper.id, 'PMC8634001');
});

test('the last check-in decides what is sore and whether you are tired', () => {
  const day = '2026-01-05';
  assert.deepEqual(placesOf({ day, energy: 7, sleep_hours: 8, pains: { neck: 2, knee: 5 } }).map((p) => p.area), ['knee', 'neck']);
  assert.deepEqual(placesOf(null), []);
  assert.equal(isTired({ day, energy: 7, sleep_hours: 8, pains: {} }), false);
  assert.equal(isTired({ day, energy: 7, sleep_hours: 5, pains: {} }), true);
  assert.equal(isTired({ day, energy: 3, sleep_hours: null, pains: {} }), true);
  assert.equal(isTired(null), false);
});

test('papers can be found by body part and by quality', () => {
  assert.ok(papersFor({ area: 'back' }).length > 0);
  assert.ok(papersFor({ quality: 'speed' }).length > 0);
  assert.equal(papersFor({ area: 'elbow' }).length, 0);
  assert.equal(findPaper('nope'), undefined);
});

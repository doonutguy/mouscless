import assert from 'node:assert/strict';
import { test } from 'node:test';

import { amountOf } from '../src/lib/library/dose.ts';
import { LIBRARY } from '../src/lib/library/index.ts';
import { TOPICS } from '../src/lib/library/topics.ts';
import { RULES } from '../src/lib/papers/rules.ts';
import { AREAS, isSource, nameOf, PAPERS, paperOf, type SourceId } from '../src/lib/papers/sources.ts';

const ids = Object.keys(PAPERS) as SourceId[];

test('every paper can be found and says what it can’t tell', () => {
  for (const id of ids) {
    const p = paperOf(id);
    assert.match(p.url, /^https:\/\/\S+$/, id);
    assert.ok(p.finding.endsWith('.') && p.limit.endsWith('.'), id);
    assert.ok(p.year >= 1990 && p.year <= new Date().getFullYear(), id);
    if (p.pmcid) assert.match(p.pmcid, /^PMC\d+$/, id);
  }
  assert.equal(new Set(ids.map((id) => paperOf(id).url)).size, ids.length, 'a paper is in the list twice');
});

test('a good read may be copied into the app', () => {
  for (const id of ids) if (paperOf(id).read) assert.equal(paperOf(id).licence, 'CC BY', id);
});

test('all advice names papers we have, and every part of the app has some', () => {
  for (const area of Object.keys(AREAS)) assert.ok(RULES.some((r) => r.area === area), area);
  for (const r of RULES) assert.ok(r.papers.length > 0 && r.papers.every(isSource), r.advice);
  for (const t of TOPICS) assert.ok(t.sources.every(isSource), t.id);
  for (const e of LIBRARY) assert.ok(amountOf(e).sources.every(isSource), e.id);
});

test('expert opinion is never sold as proof', () => {
  for (const r of RULES) {
    if (r.papers.every((id) => paperOf(id).grade === 'opinion')) assert.equal(r.grade, 'opinion', r.advice);
  }
});

test('names people and organisations', () => {
  assert.equal(nameOf(paperOf('protein')), 'Morton and others, 2018');
  assert.equal(nameOf(paperOf('who')), 'World Health Organization, 2020');
  assert.equal(nameOf(paperOf('nightrisk')), 'NIOSH, 2021');
  assert.equal(nameOf(paperOf('nordic')), 'van Dyk and others, 2019');
});

/** Cuts a paper into chapters, and its text into pieces with their own style. */
import type { Block } from './types.ts';

export type ChapterKind = 'abstract' | 'intro' | 'method' | 'result' | 'talk' | 'end' | 'other';
export type Chapter = {
  title: string;
  /** The long chapter this is a part of. */
  within?: string;
  kind: ChapterKind;
  blocks: Block[];
};

const KINDS: [ChapterKind, RegExp][] = [
  ['abstract', /^abstract/i],
  ['intro', /introduction|background/i],
  ['method', /method/i],
  ['result', /^results?$/i],
  ['talk', /discussion/i],
  ['end', /^conclu/i],
];
/** A chapter shorter than this goes at the end of the one before. */
const TOO_SHORT = 80;
/** A chapter longer than this is split at its own headings, into parts that aren't shorter than the second number. */
const TOO_LONG = 1200;
const PART = 350;

const ENTITIES: Record<string, string> = { '&lt;': '<', '&gt;': '>', '&amp;': '&' };
const unescape = (s: string) => s.replace(/&(?:lt|gt|amp);/g, (e) => ENTITIES[e]);
/** A line without any style, for titles. */
export const plain = (s: string) => unescape(s.replace(/<[^>]+>/g, ''));
const count = (s: string) => plain(s).split(/\s+/).filter(Boolean).length;

/** Only running text. Nobody reads a table word by word. */
export const wordsIn = (blocks: Block[]) =>
  blocks.reduce((sum, b) => sum + (b[0] === 'p' ? count(b[1]) : b[0] === 'li' ? count(b[1].join(' ')) : 0), 0);

/** Research reads slowly. A novel goes at about 240 words a minute. */
export const readingMinutes = (blocks: Block[]) => Math.max(1, Math.round(wordsIn(blocks) / 180));

export function chaptersOf(blocks: Block[]): Chapter[] {
  const out: Chapter[] = [];
  for (const b of blocks) {
    if (b[0] === 'h' && b[1] === 1) {
      const title = plain(b[2]).replace(/^[\d.]+\s*/, '');
      out.push({ title, kind: KINDS.find(([, re]) => re.test(title))?.[0] ?? 'other', blocks: [] });
    } else {
      if (out.length === 0) out.push({ title: 'Introduction', kind: 'intro', blocks: [] });
      out.at(-1)!.blocks.push(b);
    }
  }
  const kept = out.reduce<Chapter[]>((kept, c) => {
    if (c.blocks.length === 0) return kept;
    const before = kept.at(-1);
    if (before && c.blocks.every((b) => b[0] === 'p' || b[0] === 'h') && wordsIn(c.blocks) < TOO_SHORT) before.blocks.push(['h', 2, c.title], ...c.blocks);
    else kept.push(c);
    return kept;
  }, []);
  return kept.flatMap((c) => (wordsIn(c.blocks) > TOO_LONG ? partsOf(c) : c));
}

function partsOf(chapter: Chapter): Chapter[] {
  const parts: Chapter[] = [{ ...chapter, blocks: [] }];
  for (const b of chapter.blocks) {
    const now = parts.at(-1)!;
    if (b[0] !== 'h' || b[1] !== 2) now.blocks.push(b);
    else if (now.blocks.length === 0 || wordsIn(now.blocks) < PART) now.blocks.push(b);
    else parts.push({ title: plain(b[2]).replace(/^[\d.]+\s*/, ''), within: chapter.title, kind: 'other', blocks: [] });
  }
  const last = parts.at(-1)!;
  if (parts.length > 1 && wordsIn(last.blocks) < PART) {
    parts.pop();
    parts.at(-1)!.blocks.push(['h', 2, last.title], ...last.blocks);
  }
  return parts;
}

export type Mark = 'i' | 'b' | 'sup' | 'sub';
export type Piece = { text: string; marks: Mark[] };

const SMALL: Record<'sup' | 'sub', [from: string, to: string]> = {
  sup: ['0123456789+-−–=()n', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁻⁼⁽⁾ⁿ'],
  sub: ['0123456789+-−–=()', '₀₁₂₃₄₅₆₇₈₉₊₋₋₋₌₍₎'],
};

/** Small raised or lowered signs where the alphabet has them. Otherwise the text stays, and the mark too. */
function small(text: string, mark: 'sup' | 'sub'): string | null {
  const [from, to] = SMALL[mark];
  const signs = [...text].map((c) => to[from.indexOf(c)]);
  return signs.every(Boolean) ? signs.join('') : null;
}

export function pieces(line: string): Piece[] {
  const open: Mark[] = [];
  const out: Piece[] = [];
  for (const part of line.split(/(<\/?(?:i|b|sup|sub)>)/)) {
    const tag = /^<(\/?)(\w+)>$/.exec(part);
    if (tag) {
      if (tag[1]) open.splice(open.lastIndexOf(tag[2] as Mark), 1);
      else open.push(tag[2] as Mark);
    } else if (part) {
      const text = unescape(part);
      const shift = open.find((m) => m === 'sup' || m === 'sub');
      const signs = shift && small(text, shift);
      const marks = signs ? open.filter((m) => m !== shift) : [...open];
      const last = out.at(-1);
      if (last && last.marks.join() === marks.join()) last.text += signs || text;
      else out.push({ text: signs || text, marks });
    }
  }
  return out;
}

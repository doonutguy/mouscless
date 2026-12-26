import type { SourceId } from '../library/sources.ts';
import type { Area } from '../pain.ts';
import type { Quality } from '../qualities.ts';

export const SHELVES = ['start', 'strength', 'engine', 'move', 'pain', 'sleep', 'food', 'women'] as const;
export type Shelf = (typeof SHELVES)[number];

/** Who the study looked at. An average of men says little about a woman, and the other way round. */
export type Who = 'men' | 'women' | 'both' | 'mostly men' | 'mostly women' | 'not said' | 'nobody';

/** How much weight the main answer can carry. Our judgement, from what the paper says about itself. */
export type Trust = 'strong' | 'medium' | 'weak' | 'opinion';

/**
 * One paper with our own explanation. Every fact in it comes from the paper itself.
 * Only `use` adds common sense of ours, such as when to see a doctor.
 */
export type Paper = {
  /** Its number in PubMed Central, and the name of its file in assets/papers. */
  id: string;
  shelf: Shelf;
  /** What it is about, in a few plain words. */
  name: string;
  /** 1 is a good first paper, 3 is heavy going. */
  level: 1 | 2 | 3;
  who: Who;
  trust: Trust;
  /** What to look out for while reading. */
  tip: string;
  /** Why they did it. */
  purpose: string;
  /** How they went about it, with the size of the study. */
  method: string;
  found: string;
  /** What it can't prove, and its weak points. */
  limits: string[];
  /** What it means in daily life. */
  use: string;
  words: [word: string, meaning: string][];
  /** When the app suggests it. */
  areas?: Area[];
  qualities?: Quality[];
  /** Its name in the list of sources behind the app's advice. */
  source?: SourceId;
};

/** A paper that is free to read online, but whose licence doesn't let the app carry its text. */
export type LinkedPaper = Omit<Paper, 'tip'> & {
  title: string;
  authors: string;
  journal: string;
  year: number;
  licence: string;
};

export type AnyPaper = Paper | LinkedPaper;

/** A piece of a paper's text, in the order of the original. Made by tools/add-paper.py. */
export type Block =
  | ['h', level: number, text: string]
  | ['p', text: string]
  | ['li', items: string[]]
  /** Without a file, the figure had to stay out: somebody else holds the rights to it. */
  | ['fig', file: string | null, width: number, height: number, label: string, caption: string]
  /** Without rows, the table only makes sense in colour. */
  | ['tab', label: string, caption: string, headRows: number, rows: string[][], foot: string];

export type PaperText = {
  id: string;
  version: string;
  title: string;
  authors: string[];
  journal: string;
  year: number;
  doi: string;
  licence: string;
  licenceUrl: string;
  blocks: Block[];
};

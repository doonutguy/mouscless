/**
 * Reads the nutrition table on a packet from the words a camera found. The
 * phone's text reader gives loose lines with their place in the picture, so the
 * table's rows and columns are put together again here. Knows French, English,
 * Italian, Spanish and German labels. Arabic letters can't be read, but labels
 * in Tunisia are printed in French too.
 */

import { believable } from './food.ts';

/** One piece of text and where it stood in the picture, in pixels. */
export type Seen = { text: string; x: number; y: number; width: number; height: number };

export type Label = {
  /** Per 100 g or 100 ml. Null when it wasn't found or can't be right. */
  kcal: number | null;
  protein_g: number | null;
  /** Weight of the whole pack, when it is printed near the table. */
  pack_g: number | null;
};

const KJ_PER_KCAL = 4.184;
const ENERGY = /[ée]ner|calor|brennwert|kcal/i;
const PROTEIN = /prot[ée]|eiwei/i;
const PER_100 = /100\s*(g|ml|gr)\b/i;
const PER_PORTION = /portion|serving|pot\b|bouteille|bottle|verre|glass|porzione|raci[óo]n|\bpar\s+(?!100)\d+\s*(g|ml)/i;
const PACK = /(?:poids net|net wt|net weight|contenu net|volume net|peso netto|\bnet)\D{0,12}(\d+(?:[.,]\d+)?)\s*(kg|g|gr|ml|cl|l)\b/i;
const TO_GRAMS: Record<string, number> = { kg: 1000, l: 1000, cl: 10, g: 1, gr: 1, ml: 1 };

type Piece = { value: number; unit: string; x: number };

export function readLabel(seen: Seen[]): Label {
  const rows = toRows(seen.filter((s) => s.text.trim()));
  const column = findColumn(rows);
  const energy = rows.flatMap((row, i) => (ENERGY.test(textOf(row)) ? [readEnergy(rows, i, column)] : [])).find((kcal) => kcal !== null) ?? null;
  const protein = rows.flatMap((row, i) => (PROTEIN.test(textOf(row)) ? [readProtein(rows, i, column)] : [])).find((g) => g !== null) ?? null;
  const fits = energy === null || protein === null || believable(energy, protein);
  const pack = rows.map((row) => PACK.exec(textOf(row))).find(Boolean);
  const pack_g = pack ? toNumber(pack[1]) * TO_GRAMS[pack[2].toLowerCase()] : null;
  return { kcal: energy, protein_g: fits ? protein : null, pack_g: pack_g && pack_g >= 5 && pack_g <= 5000 ? pack_g : null };
}

const middle = (s: Seen) => s.y + s.height / 2;
const textOf = (row: Seen[]) => row.map((s) => s.text).join(' ');

/** Lines whose middles are at about the same height belong to one row, also when the packet is held a little askew. */
function toRows(seen: Seen[]): Seen[][] {
  const rows: Seen[][] = [];
  for (const s of [...seen].sort((a, b) => middle(a) - middle(b))) {
    const row = rows.find((r) => r.some((o) => Math.abs(middle(o) - middle(s)) < Math.min(o.height, s.height) * 0.6));
    if (row) row.push(s);
    else rows.push([s]);
  }
  return rows.map((row) => row.sort((a, b) => a.x - b.x));
}

/** Where the "per 100 g" column stands, and whether a portion column stands beside it. */
function findColumn(rows: Seen[][]): { x: number; others: number[] } | null {
  for (const row of rows) {
    for (const s of row) {
      const at = PER_100.exec(s.text);
      if (!at) continue;
      const others = row.filter((o) => o !== s && (PER_PORTION.test(o.text) || /\d\s*(g|ml)\b/i.test(o.text))).map((o) => o.x + o.width / 2);
      return { x: placeOf(s, at.index + at[0].length / 2), others };
    }
  }
  return null;
}

/** About where a letter stands: letters are taken as equally wide. */
const placeOf = (s: Seen, letter: number) => s.x + (s.width * letter) / s.text.length;

/** Splits "245 kJ / 58 kcal" into its numbers. A letter O or l in a number is a misread 0 or 1. */
function piecesOf(row: Seen[]): Piece[] {
  return row.flatMap((s) =>
    [...s.text.matchAll(/(?<![\p{L}\d])([\dOo]+(?:\s?[.,]\s?[\dOo]+)?)\s*(kcal|kj|cal|g|mg|ml|%)?(?![\p{L}\d])/giu)]
      .filter((m) => /\d/.test(m[1]))
      .map((m) => ({ value: toNumber(m[1]), unit: (m[2] ?? '').toLowerCase(), x: placeOf(s, m.index + m[0].length / 2) })),
  );
}

const toNumber = (text: string) => Number(text.replace(/\s/g, '').replace(/[Oo]/g, '0').replace(',', '.'));

/** The number under "per 100 g". Without that heading the first one, because it nearly always comes first. */
function pick(pieces: Piece[], column: { x: number; others: number[] } | null): Piece | null {
  if (!column || pieces.length < 2 || column.others.length === 0) return pieces[0] ?? null;
  const near = (p: Piece) => {
    const own = Math.abs(p.x - column.x);
    return column.others.every((x) => own <= Math.abs(p.x - x)) ? own : own + 1e6;
  };
  return [...pieces].sort((a, b) => near(a) - near(b))[0];
}

function readEnergy(rows: Seen[][], i: number, column: { x: number; others: number[] } | null): number | null {
  // kJ and kcal often stand on two lines under one name.
  for (const row of [rows[i], [...rows[i], ...(rows[i + 1] && !PROTEIN.test(textOf(rows[i + 1])) ? rows[i + 1] : [])]]) {
    // "per 100 g" in the same line is a heading, not energy.
    const pieces = piecesOf(row).filter((p) => p.unit !== 'g' && p.unit !== 'ml' && p.unit !== '%' && p.unit !== 'mg');
    const kcal = pick(pieces.filter((p) => p.unit === 'kcal' || p.unit === 'cal'), column);
    const kj = pick(pieces.filter((p) => p.unit === 'kj'), column);
    if (kcal && ok(kcal.value, 900)) return kcal.value;
    // The two units check each other when the reader lost the letters.
    for (const a of pieces) {
      const b = pieces.find((p) => p !== a && p.value > 0 && Math.abs(a.value / p.value / KJ_PER_KCAL - 1) < 0.06);
      if (b && ok(b.value, 900)) return b.value;
    }
    if (kj && ok(kj.value, 3800)) return Math.round(kj.value / KJ_PER_KCAL);
    const bare = /kcal/i.test(textOf(row)) && !/kj/i.test(textOf(row)) ? pick(pieces, column) : null;
    if (bare && ok(bare.value, 900)) return bare.value;
  }
  return null;
}

function readProtein(rows: Seen[][], i: number, column: { x: number; others: number[] } | null): number | null {
  const pieces = piecesOf(rows[i]).filter((p) => p.unit === 'g' || p.unit === '');
  // A 9 at the end that stands alone is often a misread "g": "8,6 9".
  const real = pieces.filter((p, n) => !(p.unit === '' && p.value === 9 && n > 0 && p.x - pieces[n - 1].x < 3 * heightOf(rows[i])));
  const found = pick(real, column);
  return found && ok(found.value, 100) ? found.value : null;
}

const heightOf = (row: Seen[]) => Math.max(...row.map((s) => s.height));
const ok = (n: number, max: number) => Number.isFinite(n) && n >= 0 && n <= max;

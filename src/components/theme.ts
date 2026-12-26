import type { TrainingKind } from '@/lib/calories';

/** The app is always dark: numbers glow on near-black, in a gym or in bed. */
export const colors = {
  background: '#0A0A0C',
  card: '#17171B',
  field: '#26262C',
  text: '#F5F5F7',
  quiet: '#A3A3AE',
  line: '#2C2C33',
  accent: '#FF7A2E',
  accentDeep: '#E2431E',
  onAccent: '#1A0A02',
  protein: '#5AA9FF',
  body: '#B794FF',
  record: '#FFC83D',
  danger: '#FF8F85',
  parts: ['#F5F5F7', '#7C7C88', '#FF7A2E'],
};

/** Each kind of training keeps its own colour on every screen. */
export const KIND_COLOR: Record<TrainingKind, string> = {
  gym: '#FF7A2E',
  home: '#FFC83D',
  swim: '#45BDFF',
  run: '#B6EC4A',
  soccer: '#3FDDA0',
  other: '#B794FF',
};

/** A see-through wash of a colour, for the square behind an icon. */
export const wash = (hex: string) => `${hex}29`;

/** Android picks a weight by font name, not by fontWeight. */
export const FONT = {
  normal: 'Figtree_500Medium',
  bold: 'Figtree_700Bold',
  heavy: 'Figtree_800ExtraBold',
};

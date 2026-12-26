import type { TrainingKind } from '@/lib/calories';

/** The app is always dark, like a scoreboard: white and lime on green-black. */
export const colors = {
  background: '#101210',
  card: '#1B1E1A',
  field: '#2A2E28',
  text: '#FFFFFF',
  quiet: '#A1A79E',
  line: '#2F342D',
  accent: '#C6FF33',
  onAccent: '#11140B',
  danger: '#FF8F85',
  parts: ['#FFFFFF', '#7D8479', '#C6FF33'],
};

/** Each kind of training keeps its own colour on every screen. */
export const KIND_COLOR: Record<TrainingKind, string> = {
  gym: '#C6FF33',
  home: '#FFD23F',
  swim: '#45BDFF',
  run: '#FF8A3D',
  soccer: '#FFFFFF',
  climb: '#FF7DB4',
  other: '#C9A6FF',
};

/** A see-through wash of a colour, for the square behind an icon. */
export const wash = (hex: string) => `${hex}29`;

/** Android picks a weight by font name, not by fontWeight. */
export const FONT = {
  normal: 'Barlow_500Medium',
  bold: 'Barlow_700Bold',
  /** Narrow, for titles and big numbers. */
  score: 'BarlowCondensed_700Bold',
};

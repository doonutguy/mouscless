/**
 * The filmed 3D exercises: which muscles light up, and what that rests on.
 * An exercise without a film keeps its stick figure (moves.ts).
 */
import type { SourceId } from '../papers/sources.ts';

export type Clip = {
  /** Lit up in lime. */
  main: string;
  /** Lit up in orange. */
  help: string;
  /** Working muscles that were not measured. We know them from where they are attached. */
  unmeasured?: string;
  papers: SourceId[];
  /** A main muscle that lies under another one. Only then there is a see-through film too. */
  deep?: string;
  /** What the picture of a mistake shows. */
  wrong?: string;
};

export const CLIPS = {
  squat: {
    main: 'Front of the thigh, backside and inner thigh',
    help: 'Lower back, to keep you upright',
    unmeasured: 'lower back',
    papers: ['deepsquat'],
  },
  pushup: {
    main: 'Chest and triceps',
    help: 'Front of the shoulder, and the serratus on your ribs',
    unmeasured: 'front of the shoulder',
    papers: ['pushupwork'],
  },
  row: {
    main: 'Lats, middle trapezius and rhomboids',
    help: 'Biceps, rear shoulder, forearm, lower trapezius and teres major',
    unmeasured: 'rear shoulder, forearm, lower trapezius and teres major',
    papers: ['rowwork'],
    deep: 'The rhomboids pull your shoulder blade back. They lie under the trapezius, so you only see them from inside.',
  },
  rdl: {
    main: 'Hamstrings and backside',
    help: 'Lower back and inner thigh',
    unmeasured: 'inner thigh',
    papers: ['deadliftwork'],
  },
  pullup: {
    main: 'Lats, middle trapezius and rear shoulder',
    help: 'Biceps, rhomboids, teres major and forearm',
    unmeasured: 'rhomboids, teres major and forearm',
    papers: ['pullupwork'],
  },
} satisfies Record<string, Clip>;
export type ClipId = keyof typeof CLIPS;

/** The film for each exercise, and what is different in it. */
const FILMED: Record<string, { clip: ClipId; note?: string }> = {
  bodysquat: { clip: 'squat' },
  boxsquat: { clip: 'squat', note: 'Shown without the box. Touch yours lightly at the bottom.' },
  pushup: { clip: 'pushup' },
  dbrow: { clip: 'row' },
  dbrdl: { clip: 'rdl' },
  rdl: { clip: 'rdl', note: 'Shown with dumbbells. With a bar, your hips and back do the same.' },
  pullup: { clip: 'pullup' },
  negpullup: { clip: 'pullup', note: 'Shown as a whole pull-up. You only do the way down.' },
  bandpullup: { clip: 'pullup', note: 'Shown without the band.' },
};
export const filmOf = (exerciseId: string): { clip: ClipId; note?: string } | undefined =>
  Object.hasOwn(FILMED, exerciseId) ? FILMED[exerciseId] : undefined;
export const FILMED_IDS = Object.keys(FILMED);

import { Image, StyleSheet, View } from 'react-native';

import { filmOf } from '@/lib/library/clips';
import type { Exercise } from '@/lib/library/types';

import { Clip } from './clip';
import { CLIP_FILES } from './clip-files';
import { Figure, FigureThumb } from './figure';
import { colors } from './theme';

export const hasDemo = (e: Exercise) => e.move !== null || filmOf(e.id) !== undefined;

/** How an exercise looks: filmed in 3D where we have that, otherwise the stick figure. */
export function Demo({ exercise, size, behind, full }: {
  exercise: Exercise;
  /** Height of the picture. Without it, a film is as wide as its card. */
  size?: number;
  /** The colour it stands on. */
  behind?: string;
  /** With the muscles, slow motion and the proof. */
  full?: boolean;
}) {
  const film = filmOf(exercise.id);
  if (film) return <Clip key={exercise.id} id={film.clip} name={exercise.name} note={film.note} size={size} full={full} />;
  return exercise.move ? <Figure key={exercise.id} id={exercise.move} name={exercise.name} height={size} behind={behind} /> : null;
}

/** The small picture in a list. */
export function DemoThumb({ exercise, size = 60 }: { exercise: Exercise; size?: number }) {
  const film = filmOf(exercise.id);
  if (!film) return <FigureThumb id={exercise.move} size={size} />;
  return (
    <View style={[styles.thumb, { width: size, height: size }]}>
      <Image source={CLIP_FILES[film.clip].thumb} style={{ width: size, height: size }} />
    </View>
  );
}

const styles = StyleSheet.create({ thumb: { borderRadius: 14, overflow: 'hidden', backgroundColor: colors.field } });

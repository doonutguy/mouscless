import { Image, StyleSheet, View } from 'react-native';

import { filmOf } from '@/lib/library/clips';
import type { Exercise } from '@/lib/library/types';

import { Clip } from './clip';
import { CLIP_FILES } from './clip-files';
import { colors } from './theme';

/** How an exercise looks, filmed in 3D. */
export function Demo({ exercise, size, full }: {
  exercise: Exercise;
  /** Height of the picture. Without it, a film is as wide as its card. */
  size?: number;
  /** With the muscles, slow motion and the proof. */
  full?: boolean;
}) {
  const film = filmOf(exercise.id);
  return film ? <Clip key={exercise.id} id={film.clip} name={exercise.name} note={film.note} size={size} full={full} /> : null;
}

/** The small picture in a list. */
export function DemoThumb({ exercise, size = 60 }: { exercise: Exercise; size?: number }) {
  const film = filmOf(exercise.id);
  return (
    <View style={[styles.thumb, { width: size, height: size }]}>
      {film ? <Image source={CLIP_FILES[film.clip].thumb} style={{ width: size, height: size }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ thumb: { borderRadius: 14, overflow: 'hidden', backgroundColor: colors.field } });

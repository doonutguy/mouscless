import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { WorkoutSet } from '@/lib/db';
import { DRILLS } from '@/lib/drills';
import { amountOf } from '@/lib/library/dose';
import type { Exercise, Gear, Sport } from '@/lib/library/index';
import { SOURCES, type SourceId } from '@/lib/library/sources';
import { toDrill, type Reason } from '@/lib/library/swap';
import { trim } from '@/lib/numbers';
import { liftHint } from '@/lib/plan';
import { paperOfSource } from '@/lib/study/papers';

import { FigureThumb } from './figure';
import { Icon, type IconName } from './icon';
import { PaperRow } from './study';
import { colors } from './theme';
import { T } from './ui';

export const SPORT_LABEL: Record<Sport, string> = {
  gym: 'Gym',
  calis: 'Calisthenics',
  run: 'Running',
  jump: 'Jumps and speed',
  swim: 'Swimming',
  climb: 'Climbing',
  care: 'Mobility and care',
};
export const SPORT_ICON: Record<Sport, IconName> = {
  gym: 'gym', calis: 'calisthenics', run: 'run', jump: 'explosiveness', swim: 'swim', climb: 'strength', care: 'mobility',
};

export const LEVEL_LABEL = ['', 'For everyone', 'Easy to learn', 'Needs practice', 'Hard', 'Takes years'];

const GEAR_LABEL: Record<Gear, string> = {
  barbell: 'barbell', dumbbell: 'dumbbell or kettlebell', machine: 'machine', cable: 'cable machine', bench: 'bench', sled: 'sled', bike: 'bike',
  rower: 'rowing machine', pullbar: 'pull-up bar', dipbars: 'dip bars', step: 'step or sturdy chair', table: 'heavy table', band: 'band', rope: 'jump rope',
  ball: 'medicine ball', wheel: 'ab wheel', pool: 'pool', climbwall: 'climbing wall', space: 'some space',
};
export const describeGear = (e: Exercise) => (e.gear.length === 0 ? 'No equipment' : `Needs: ${e.gear.map((g) => GEAR_LABEL[g]).join(', ')}`);

export const REASON_LABEL: Record<Reason, string> = {
  hard: 'Too hard',
  tired: 'I’m tired',
  pain: 'It hurts',
  gear: 'No equipment',
  other: 'Something else',
};

/** What was lifted last time, and what to try now. Null without history. */
export function lastTime(e: Exercise, sets: WorkoutSet[]): string | null {
  const name = DRILLS[e.id]?.log?.name ?? e.name;
  const mine = sets.filter((s) => s.name.toLowerCase() === name.toLowerCase());
  const drill = toDrill(e);
  const lift = liftHint(sets, name, drill.log?.goalReps ?? 8, 'sets' in drill.dose ? drill.dose.sets : 3);
  if (lift) return `Last time you did ${trim(lift.weight_kg, 2)} kg × ${lift.reps}. ${lift.next > lift.weight_kg ? `Try ${trim(lift.next, 2)} kg.` : 'Stay there until every set is complete.'}`;
  const last = mine.at(-1);
  return last ? `Last time you did ${last.reps} reps.` : null;
}

export function ExerciseRow({ exercise, note, onPress }: { exercise: Exercise; note?: string; onPress?: () => void }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={exercise.name}
      onPress={onPress ?? (() => router.push({ pathname: '/exercise/[id]', params: { id: exercise.id } }))}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}>
      <FigureThumb id={exercise.move} />
      <View style={styles.fill}>
        <T bold>{exercise.name}</T>
        <T size="small" tone="quiet" numberOfLines={note ? undefined : 2}>{note ?? exercise.works}</T>
      </View>
      <Icon name="next" color={colors.quiet} size={20} />
    </Pressable>
  );
}

/** Numbered steps, or anything else with a mark in front. */
export function Steps({ steps }: { steps: string[] }) {
  return (
    <View style={styles.list}>
      {steps.map((s, i) => (
        <View key={s} style={styles.line}>
          <T bold tone="accent" style={styles.number}>{i + 1}</T>
          <T style={styles.fill}>{s}</T>
        </View>
      ))}
    </View>
  );
}

export function Mistakes({ exercise }: { exercise: Exercise }) {
  return (
    <View style={styles.mistakes}>
      {exercise.mistakes.map(([mistake, fix]) => (
        <View key={mistake}>
          <T bold tone="danger">{mistake}</T>
          <T>{fix}</T>
        </View>
      ))}
    </View>
  );
}

export function Amount({ exercise, last }: { exercise: Exercise; last?: string | null }) {
  const a = amountOf(exercise);
  return (
    <View style={styles.list}>
      <T size="title">{a.sets > 1 ? `${a.sets} × ${a.each}` : a.each}</T>
      {last ? <T bold tone="accent">{last}</T> : null}
      {a.rest ? <T>{`Rest ${a.rest} between sets.`}</T> : null}
      <T>{a.week}</T>
      <T>{a.stop}</T>
      <T>{a.more}</T>
    </View>
  );
}

export function Sources({ ids }: { ids: SourceId[] }) {
  const papers = ids.flatMap((id) => paperOfSource(id) ?? []);
  return (
    <>
      <T size="small" tone="quiet">
        {ids.length > 0 ? `Based on: ${ids.map((id) => SOURCES[id]).join('. ')}.` : 'Based on common coaching practice, not on one study.'}
      </T>
      {papers.map((p) => <PaperRow key={p.id} paper={p} note="Read this study" />)}
    </>
  );
}

export function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.list}>
      <T bold tone="accent">{label}</T>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64 },
  list: { gap: 8 },
  mistakes: { gap: 12 },
  line: { flexDirection: 'row', gap: 10 },
  number: { width: 16 },
});

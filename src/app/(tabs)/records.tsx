import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { IconTile, KindTile } from '@/components/icon';
import { describeSet, RECORD_LABEL } from '@/components/labels';
import { MuscleMap } from '@/components/muscle-map';
import { colors } from '@/components/theme';
import { Card, PageTitle, Row, Screen, Stat, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import type { TrainingKind } from '@/lib/calories';
import { formatDay, today } from '@/lib/dates';
import { listActivities, listSets, type Db } from '@/lib/db';
import { muscleWeek } from '@/lib/muscles';
import { formatPace, trim } from '@/lib/numbers';
import { distanceBests, findRecords, type RecordKind } from '@/lib/records';

async function load(db: Db) {
  const [sets, activities] = await Promise.all([listSets(db), listActivities(db)]);
  const { bests, recordSets } = findRecords(sets);
  const exercises = new Map(sets.map((s) => [s.exercise_id, s]));
  return {
    muscles: muscleWeek(sets, today()),
    exercises: [...bests]
      .map(([id, best]) => ({ id, best, name: exercises.get(id)!.name, bodyweight: exercises.get(id)!.bodyweight }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    latest: sets.filter((s) => recordSets.has(s.id)).slice(-5).reverse()
      .map((s) => ({ ...s, kinds: recordSets.get(s.id)! })),
    run: distanceBests(activities, 'run'),
    swim: distanceBests(activities, 'swim'),
  };
}

export default function Records() {
  const { data } = useLoad(load);
  const empty = data && data.exercises.length === 0 && !data.run && !data.swim;
  const [newest, ...older] = data?.latest ?? [];
  return (
    <Screen top>
      <PageTitle title="Records" />
      {empty ? <T tone="quiet">Log a set, or a run or swim with a distance, and your bests show up here.</T> : null}

      {newest ? (
        <Card bright>
          <Row>
            <View style={styles.fill}>
              <T bold tone="onAccent">Latest PR</T>
              <T size="heading" tone="onAccent">{newest.name}</T>
            </View>
            <IconTile name="records" color={colors.onAccent} size={56} />
          </Row>
          <T size="hero" tone="onAccent" maxFontSizeMultiplier={1.15} numberOfLines={1} adjustsFontSizeToFit>
            {describeSet(newest.weight_kg, newest.reps, newest.bodyweight)}
          </T>
          <T size="small" tone="onAccent">{`${newRecord(newest.kinds)} · ${formatDay(newest.day)}`}</T>
        </Card>
      ) : null}
      {older.length > 0 ? (
        <Card>
          <T size="heading">Before that</T>
          {older.map((s) => (
            <Row key={s.id} style={styles.stats}>
              <View style={styles.fill}>
                <T bold>{s.name}</T>
                <T size="small" tone="quiet">{newRecord(s.kinds)}</T>
              </View>
              <View style={styles.right}>
                <T bold tone="accent">{describeSet(s.weight_kg, s.reps, s.bodyweight)}</T>
                <T size="small" tone="quiet">{formatDay(s.day)}</T>
              </View>
            </Row>
          ))}
        </Card>
      ) : null}

      {data && data.muscles.total > 0 ? <MuscleMap week={data.muscles} /> : null}

      {data?.exercises.map(({ id, name, best, bodyweight }) => (
        <Bests key={id} name={name} icon={bodyweight ? 'home' : 'gym'}>
          {best.weight ? (
            <Stat label="Heaviest" value={describeSet(best.weight.weight_kg, best.weight.reps, bodyweight)} note={formatDay(best.weight.day)} style={styles.fill} />
          ) : null}
          {best.estimate ? (
            <Stat label="Could lift once (guess)" value={trim(best.estimate.value, 0)} unit="kg" note={formatDay(best.estimate.day)} style={styles.fill} />
          ) : null}
          {best.reps ? <Stat label="Most reps" value={String(best.reps.reps)} note={formatDay(best.reps.day)} style={styles.fill} /> : null}
        </Bests>
      ))}

      {data?.run ? (
        <Bests name="Running" icon="run">
          <Stat label="Longest" value={trim(data.run.longest.distance_km, 2)} unit="km" note={formatDay(data.run.longest.day)} style={styles.fill} />
          <Stat label="Fastest average" value={formatPace(data.run.fastest.minutes_per_km)} unit="/km" note={formatDay(data.run.fastest.day)} style={styles.fill} />
        </Bests>
      ) : null}
      {data?.swim ? (
        <Bests name="Swimming" icon="swim">
          <Stat label="Longest" value={trim(data.swim.longest.distance_km * 1000, 0)} unit="m" note={formatDay(data.swim.longest.day)} style={styles.fill} />
          <Stat label="Fastest average" value={formatPace(data.swim.fastest.minutes_per_km / 10)} unit="/100 m" note={formatDay(data.swim.fastest.day)} style={styles.fill} />
        </Bests>
      ) : null}
    </Screen>
  );
}

const newRecord = (kinds: RecordKind[]) => `New ${kinds.map((k) => RECORD_LABEL[k]).join(' and ')}`;

function Bests({ name, icon, children }: { name: string; icon: TrainingKind; children: ReactNode }) {
  return (
    <Card>
      <Row>
        <KindTile kind={icon} size={38} />
        <T size="heading" style={styles.fill}>{name}</T>
      </Row>
      <Row style={styles.stats}>{children}</Row>
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  right: { alignItems: 'flex-end' },
  stats: { alignItems: 'flex-start' },
});

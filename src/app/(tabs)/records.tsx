import { StyleSheet, View } from 'react-native';

import { describeSet, RECORD_LABEL } from '@/components/labels';
import { Card, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { formatDay } from '@/lib/dates';
import { listActivities, listSets, type Db } from '@/lib/db';
import { formatPace, trim } from '@/lib/numbers';
import { distanceBests, findRecords } from '@/lib/records';

async function load(db: Db) {
  const [sets, activities] = await Promise.all([listSets(db), listActivities(db)]);
  const { bests, recordSets } = findRecords(sets);
  const exercises = new Map(sets.map((s) => [s.exercise_id, s]));
  return {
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
  return (
    <Screen top>
      <T size="title" accessibilityRole="header">PRs</T>
      {empty ? <T tone="quiet">Log a set, or a run or swim with a distance, and your bests show up here.</T> : null}

      {data && data.latest.length > 0 ? (
        <Card>
          <T size="heading">Latest PRs</T>
          {data.latest.map((s) => (
            <View key={s.id}>
              <Row style={styles.between}>
                <T bold style={styles.fill}>{s.name}</T>
                <T bold tone="record">{describeSet(s.weight_kg, s.reps, s.bodyweight)}</T>
              </Row>
              <T size="small" tone="quiet">
                {`New ${s.kinds.map((k) => RECORD_LABEL[k]).join(' and ')} · ${formatDay(s.day)}`}
              </T>
            </View>
          ))}
        </Card>
      ) : null}

      {data?.exercises.map(({ id, name, best, bodyweight }) => (
        <Card key={id} style={styles.tight}>
          <T size="heading">{name}</T>
          {best.weight ? (
            <Line label="Heaviest" value={describeSet(best.weight.weight_kg, best.weight.reps, bodyweight)} day={best.weight.day} />
          ) : null}
          {best.estimate ? (
            <Line label="Could lift once (guess)" value={`${trim(best.estimate.value, 0)} kg`} day={best.estimate.day} />
          ) : null}
          {best.reps ? <Line label="Most reps" value={String(best.reps.reps)} day={best.reps.day} /> : null}
        </Card>
      ))}

      {data?.run ? (
        <Card style={styles.tight}>
          <T size="heading">Running</T>
          <Line label="Longest" value={`${trim(data.run.longest.distance_km, 2)} km`} day={data.run.longest.day} />
          <Line label="Fastest average" value={`${formatPace(data.run.fastest.minutes_per_km)} /km`} day={data.run.fastest.day} />
        </Card>
      ) : null}
      {data?.swim ? (
        <Card style={styles.tight}>
          <T size="heading">Swimming</T>
          <Line label="Longest" value={`${trim(data.swim.longest.distance_km * 1000, 0)} m`} day={data.swim.longest.day} />
          <Line label="Fastest average" value={`${formatPace(data.swim.fastest.minutes_per_km / 10)} /100 m`} day={data.swim.fastest.day} />
        </Card>
      ) : null}
    </Screen>
  );
}

function Line({ label, value, day }: { label: string; value: string; day: string }) {
  return (
    <Row style={styles.between}>
      <View style={styles.fill}>
        <T>{label}</T>
        <T size="small" tone="quiet">{formatDay(day)}</T>
      </View>
      <T bold>{value}</T>
    </Row>
  );
}

const styles = StyleSheet.create({
  between: { justifyContent: 'space-between' },
  fill: { flex: 1 },
  tight: { gap: 8 },
});

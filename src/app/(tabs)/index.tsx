import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { DiaryRow } from '@/components/diary-row';
import { useColors } from '@/components/theme';
import { Button, Card, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { dailyTarget, type Target } from '@/lib/calories';
import { today } from '@/lib/dates';
import { finishedTrainings, getOpenWorkout, getProfile, listDiaryForDay, listWeighIns, type Db } from '@/lib/db';

async function load(db: Db) {
  const day = today();
  const [profile, weighIns, entries, open] = await Promise.all([
    getProfile(db),
    listWeighIns(db),
    listDiaryForDay(db, day),
    getOpenWorkout(db),
  ]);
  const weight = weighIns.at(-1)?.weight_kg ?? null;
  const target =
    profile && weight ? dailyTarget(profile, weight, finishedTrainings(entries), Number(day.slice(0, 4))) : null;
  return { day, profile, weight, entries, open, target };
}

export default function Today() {
  const router = useRouter();
  const { data } = useLoad(load);
  if (!data) return <Screen top>{null}</Screen>;
  const { profile, weight, entries, open, target } = data;
  return (
    <Screen top>
      <Row style={styles.between}>
        <T size="title" accessibilityRole="header">Today</T>
        <Button label="About you" onPress={() => router.push('/settings')} />
      </Row>

      <Card>
        {!profile ? (
          <>
            <T size="heading">How much should you eat today?</T>
            <T tone="quiet">Add your age, height and goal, and the app works out a calorie target.</T>
            <Button label="Add my details" kind="main" onPress={() => router.push('/settings')} />
          </>
        ) : !weight ? (
          <>
            <T size="heading">One thing missing: your weight</T>
            <Button label="Add my weight" kind="main" onPress={() => router.navigate('/body')} />
          </>
        ) : !target ? (
          <T>The calorie formula is made for adults, so there is no target until the year you turn 18. Training and PRs work as normal.</T>
        ) : (
          <TargetView target={target} />
        )}
      </Card>

      <Card>
        <T size="heading">Training today</T>
        {entries.length === 0 ? (
          <T tone="quiet">Nothing logged yet.</T>
        ) : (
          <View>{entries.map((e) => <DiaryRow key={`${e.source}${e.id}`} entry={e} />)}</View>
        )}
        {open ? (
          <Button
            label="Continue workout"
            kind="main"
            onPress={() => router.push({ pathname: '/workout/[id]', params: { id: open.id } })}
          />
        ) : (
          <Button label="Log training" kind={target ? 'main' : 'plain'} onPress={() => router.navigate('/train')} />
        )}
      </Card>
    </Screen>
  );
}

const kcal = (n: number) => Math.round(n).toLocaleString('en-US');

function TargetView({ target }: { target: Target }) {
  const colors = useColors();
  const parts = [
    { label: 'Your body at rest', value: target.resting },
    { label: 'Everyday moving', value: target.movement },
    { label: 'Training', value: target.training },
  ];
  return (
    <>
      <View>
        <T tone="quiet">Calorie target, a close guess</T>
        {/* Rounded to 10 because the estimate is not finer than that. */}
        <T size="hero">{kcal(Math.round(target.target / 10) * 10)}</T>
      </View>
      <View style={styles.bar}>
        {parts.map((p, i) => (
          <View key={p.label} style={{ flex: p.value, backgroundColor: colors.parts[i] }} />
        ))}
      </View>
      <View style={styles.lines}>
        {parts.map((p, i) => (
          <Row key={p.label}>
            <View style={[styles.dot, { backgroundColor: colors.parts[i] }]} />
            <T style={styles.fill}>{p.label}</T>
            <T bold>{kcal(p.value)}</T>
          </Row>
        ))}
        {target.goal !== 0 ? (
          <Row>
            <View style={styles.dot} />
            <T style={styles.fill}>{target.goal > 0 ? 'Extra to gain muscle' : 'Less to lose fat'}</T>
            <T bold>{`${target.goal > 0 ? '+' : '−'}${kcal(Math.abs(target.goal))}`}</T>
          </Row>
        ) : null}
      </View>
      {target.raisedToResting ? (
        <T size="small" tone="quiet">Kept at what your body burns at rest. The app does not go lower.</T>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  between: { justifyContent: 'space-between' },
  fill: { flex: 1 },
  bar: { flexDirection: 'row', height: 20, gap: 2, borderRadius: 6, overflow: 'hidden' },
  lines: { gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 3 },
});

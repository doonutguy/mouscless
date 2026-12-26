import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { DiaryRow } from '@/components/diary-row';
import { kcal, roundTarget } from '@/components/labels';
import { useColors } from '@/components/theme';
import { Button, Card, Meter, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import type { Target } from '@/lib/calories';
import { today } from '@/lib/dates';
import { loadDayTarget } from '@/lib/day-target';
import { getOpenWorkout, listFoodEntries, type Db } from '@/lib/db';

async function load(db: Db) {
  const day = today();
  const [{ profile, weight, entries, target }, open, food] = await Promise.all([
    loadDayTarget(db, day),
    getOpenWorkout(db),
    listFoodEntries(db, day),
  ]);
  return { profile, weight, entries, open, target, eaten: food.reduce((sum, e) => sum + e.kcal, 0) };
}

export default function Today() {
  const router = useRouter();
  const { data } = useLoad(load);
  if (!data) return <Screen top>{null}</Screen>;
  const { profile, weight, entries, open, target, eaten } = data;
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
          <TargetView target={target} eaten={eaten} />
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

function TargetView({ target, eaten }: { target: Target; eaten: number }) {
  const router = useRouter();
  const aim = roundTarget(target.target);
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
        <T size="hero">{kcal(aim)}</T>
      </View>
      <Meter label="Eaten" value={eaten} goal={aim} text={`${kcal(eaten)} of ${kcal(aim)}`} />
      <Button label="Open food log" onPress={() => router.navigate('/food')} />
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
        {target.correction !== 0 ? (
          <Row>
            <View style={styles.dot} />
            <T style={styles.fill}>Learned from your weight trend</T>
            <T bold>{signed(target.correction)}</T>
          </Row>
        ) : null}
        {target.goal !== 0 ? (
          <Row>
            <View style={styles.dot} />
            <T style={styles.fill}>{target.goal > 0 ? 'Extra to gain muscle' : 'Less to lose fat'}</T>
            <T bold>{signed(target.goal)}</T>
          </Row>
        ) : null}
      </View>
      {target.raisedToResting ? (
        <T size="small" tone="quiet">Kept at what your body burns at rest. The app does not go lower.</T>
      ) : null}
    </>
  );
}

const signed = (n: number) => `${n > 0 ? '+' : '−'}${kcal(Math.abs(n))}`;

const styles = StyleSheet.create({
  between: { justifyContent: 'space-between' },
  fill: { flex: 1 },
  bar: { flexDirection: 'row', height: 20, gap: 2, borderRadius: 6, overflow: 'hidden' },
  lines: { gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 3 },
});

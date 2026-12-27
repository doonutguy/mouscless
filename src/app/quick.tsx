import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { describeSet, EFFORTS, KIND_LABEL } from '@/components/labels';
import { colors } from '@/components/theme';
import { Button, Card, Choice, DayPicker, Field, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import type { Effort } from '@/lib/calories';
import { today, type Day } from '@/lib/dates';
import { getOpenWorkout, type Db } from '@/lib/db';
import { parseInRange, trim } from '@/lib/numbers';
import { guessMinutes, readQuickLog, type Item, type LiftItem } from '@/lib/quick-log';
import { dayOfLog, lifts, listKnown, saveQuickLog, sports } from '@/lib/quick-log-db';

const load = async (db: Db) => ({ known: await listKnown(db), open: await getOpenWorkout(db) });

/** One line for a whole training. It shows what it understood before anything is saved. */
export default function QuickLogScreen() {
  const router = useRouter();
  const { db, data } = useLoad(load);
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<Day | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const [effort, setEffort] = useState<Effort>('moderate');
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { items, yesterday } = useMemo(() => readQuickLog(text, data?.known ?? []), [text, data]);
  if (!data) return <Screen>{null}</Screen>;
  const day = picked ?? dayOfLog(yesterday, today());
  const lifted = lifts(items);
  const good = items.filter((i) => i.kind !== 'problem');
  const joins = lifted.length > 0 && data.open?.day === day && day === today();
  const minutes = typed ?? String(guessMinutes(lifted.reduce((n, l) => n + l.sets.length, 0)));
  const asksTime = lifted.length > 0 && !joins;
  const asksEffort = asksTime || sports(items).some((s) => !s.effort);

  const save = async () => {
    const time = asksTime ? parseInRange(minutes, 1, 1440) : 1;
    if (time === null) return setProblem('Time should be from 1 to 1440 minutes.');
    setProblem(null);
    setSaving(true);
    try {
      await saveQuickLog(db, items, { day, today: today(), now: Date.now(), minutes: time, effort });
      router.back();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      footer={
        <Button
          label={items.length > good.length && good.length > 0 ? 'Save what I understood' : 'Save'}
          icon="check"
          kind="main"
          disabled={saving || good.length === 0}
          onPress={save}
        />
      }>
      <Field label="What did you do?" numeric={false} multiline autoFocus value={text} onChange={setText} placeholder="bench 60 kg 8 8 7, pull-ups 3x8, ran 5 km in 27 min" />
      <T size="small" tone="quiet">Too lazy to type? Tap the microphone on your keyboard and say it.</T>
      {items.length > 0 ? (
        <Card>
          <T size="heading">What I understood</T>
          {items.map((item, i) => <Understood key={i} item={item} />)}
        </Card>
      ) : null}
      {good.length > 0 ? (
        <Card>
          <DayPicker day={day} onChange={setPicked} />
          {joins ? <T>The sets go into the workout you have open.</T> : null}
          {asksTime ? <Field label="Time for the lifting" unit="minutes, my guess" value={minutes} onChange={setTyped} /> : null}
          {asksEffort ? <Choice label="How hard was it?" options={EFFORTS} value={effort} onChange={setEffort} /> : null}
          {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
        </Card>
      ) : null}
    </Screen>
  );
}

/** "60 kg × 8, 8, 7" when the weight stays the same. */
function describeSets({ sets, bodyweight }: LiftItem): string {
  const same = sets.every((s) => s.weight_kg === sets[0].weight_kg);
  if (!same) return sets.map((s) => describeSet(s.weight_kg, s.reps, Number(bodyweight))).join(', ');
  if (sets.every((s) => s.reps === sets[0].reps)) return `${sets.length} × ${describeSet(sets[0].weight_kg, sets[0].reps, Number(bodyweight))}`;
  return [describeSet(sets[0].weight_kg, sets[0].reps, Number(bodyweight)), ...sets.slice(1).map((s) => s.reps)].join(', ');
}

function Understood({ item }: { item: Item }) {
  if (item.kind === 'problem') {
    return (
      <View>
        <T bold tone="danger">{`“${item.text}”`}</T>
        <T size="small">{item.why}</T>
      </View>
    );
  }
  const lift = item.kind === 'lift';
  const amount = lift
    ? describeSets(item)
    : [item.distance_km === null ? null : item.sport === 'swim' ? `${trim(item.distance_km * 1000, 0)} m` : `${trim(item.distance_km, 2)} km`, `${trim(item.minutes)} min`].filter(Boolean).join(' in ');
  return (
    <Row>
      <View style={styles.fill}>
        <T bold>{lift ? item.name : KIND_LABEL[item.sport]}</T>
        <T>{amount}</T>
        {lift && item.remembered ? <T size="small" tone="quiet">You didn’t say a weight, so this is the one from last time.</T> : null}
      </View>
      <Icon name="check" color={colors.accent} />
    </Row>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

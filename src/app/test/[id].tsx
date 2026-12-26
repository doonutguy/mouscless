import { useKeepAwake } from 'expo-keep-awake';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { HoldCard } from '@/components/hold-card';
import { AREA_LABEL, describeResult } from '@/components/labels';
import { Button, Card, DayPicker, Field, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { formatDay, today } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { formatPace, parseInRange, trim } from '@/lib/numbers';
import { sorePlaces } from '@/lib/pain';
import { addResult, deleteResult, getPlan, listCheckIns, listSigns, listResults, loadPlanDay } from '@/lib/predator-db';
import { isLowDay } from '@/lib/plan';
import { holdOf } from '@/lib/signs';
import { findTest } from '@/lib/qualities';

const load = async (db: Db) => ({ results: await listResults(db), checkIns: await listCheckIns(db), plan: await getPlan(db), sleep: (await loadPlanDay(db, today())).sleep, hold: holdOf(await listSigns(db)) });

const HEALTH_ASKS = [
  'Chest pain or pressure, at rest or when you move',
  'Fainting, or getting dizzy when you train',
  'A known heart, lung or kidney disease',
  'Diabetes',
];

export default function TestScreen() {
  const test = findTest(useLocalSearchParams<{ id: string }>().id);
  const router = useRouter();
  const { db, data, reload } = useLoad(load);
  const [day, setDay] = useState(today);
  const [value, setValue] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [health, setHealth] = useState<'fine' | 'ask' | null>(null);
  const [saving, setSaving] = useState(false);
  if (!data || !test?.range) return <Screen>{null}</Screen>;

  const [low, high] = test.range;
  const input = test.typed ?? { label: 'Your result', unit: test.unit };
  const convert = test.convert ?? ((v: number) => v);
  const mine = data.results.filter((r) => r.test === test.id).reverse();
  const sore = sorePlaces(data.checkIns.find((c) => c.day === today()) ?? null).filter((a) => test.loads.includes(a));

  const careful = (data.plan?.easyOn ?? []).filter((a) => test.loads.includes(a));

  const tired =
    (test.allOut || test.quality === 'explosiveness') &&
    (data.sleep.care.tired.length > 0 || isLowDay(data.checkIns.find((c) => c.day === today()) ?? null));

  // An earlier result is already run, so only today's effort waits for the answer.
  const asks = test.allOut === true && day === today() && health !== 'fine' && !tired && !data.hold && sore.length === 0;

  const save = async () => {
    const number = parseInRange(value, low, high);
    if (number === null) return setProblem(`Type a number from ${trim(low)} to ${trim(high)}.`);
    setSaving(true);
    try {
      await addResult(db, { day, test: test.id, value: number });
      router.back();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen footer={sore.length > 0 || data.hold || (tired && day === today()) || asks ? undefined : <Button label="Save result" kind="main" disabled={saving} onPress={save} />}>
      <Stack.Screen options={{ title: test.name }} />
      {data.hold ? <HoldCard hold={data.hold} ending={{ db, onClear: reload }} /> : null}
      {sore.length > 0 ? (
        <Card>
          <T size="heading" tone="danger">Not today</T>
          <T>{`This test loads a place that hurts: ${sore.map((a) => AREA_LABEL[a].toLowerCase()).join(', ')}. You don’t race a car with a flat tire. Come back when the pain is 3 or less.`}</T>
        </Card>
      ) : null}
      {tired && sore.length === 0 && !data.hold ? (
        <Card>
          <T size="heading" tone="accent">Not today, you are tired</T>
          <T>A tired body is clumsy, and this test asks for everything. Sleep first. A result from an earlier day can still go in: pick that day below.</T>
        </Card>
      ) : null}
      {careful.length > 0 && sore.length === 0 && !data.hold ? (
        <Card>
          <T size="heading">{`Go easy on your ${careful.map((a) => AREA_LABEL[a].toLowerCase()).join(' and ')}`}</T>
          <T>This test asks a lot of it. Skipping is fine: the side stays a question mark, not a zero. If you do it, warm up well and stop when pain goes over 3.</T>
        </Card>
      ) : null}
      {asks ? (
        <Card>
          <T size="heading">{health === 'ask' ? 'Ask a doctor first' : 'Before you go all out: do you have one of these?'}</T>
          {health === 'ask' ? (
            <T>This test pushes your heart to its limit. A doctor can tell you if that is fine for you. Until then the side stays a question mark, not a zero. Chest pain right now? Call emergency services.</T>
          ) : (
            <>
              {HEALTH_ASKS.map((q) => <T key={q}>{`• ${q}`}</T>)}
              <Button label="None of these" onPress={() => setHealth('fine')} />
              <Button label="One or more" onPress={() => setHealth('ask')} />
            </>
          )}
        </Card>
      ) : null}
      <Card>
        <T size="heading">How to do it</T>
        {test.how.map((step, i) => (
          <View key={step} style={styles.step}>
            <T bold tone="accent" style={styles.number}>{i + 1}</T>
            <T style={styles.fill}>{step}</T>
          </View>
        ))}
        <T size="small" tone="quiet">
          {test.allOut
            ? 'This is an all-out effort. Ask a doctor first if you have a heart condition, get chest pain or have fainted. Stop at any sharp pain, chest pain or dizziness.'
            : 'Stop at any sharp pain.'}
        </T>
      </Card>
      {sore.length > 0 || data.hold ? null : (
        <Card>
          <DayPicker day={day} onChange={setDay} />
          {test.stopwatch ? <Stopwatch onStop={(s) => setValue(String(s))} /> : null}
          <Field label={input.label} unit={input.unit} value={value} onChange={setValue} />
          {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
        </Card>
      )}
      {mine.length > 0 ? (
        <Card>
          <T size="heading">Your results</T>
          {mine.map((r) => (
            <Row key={r.id}>
              <View style={styles.fill}>
                <T bold>{describeResult(test, convert(r.value))}</T>
                <T size="small" tone="quiet">{formatDay(r.day)}</T>
              </View>
              <DeleteResult
                onDelete={async () => {
                  await deleteResult(db, r.id);
                  await reload();
                }}
              />
            </Row>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

function DeleteResult({ onDelete }: { onDelete: () => Promise<void> }) {
  const [sure, setSure] = useState(false);
  return <Button label={sure ? 'Delete for good' : 'Delete'} kind="danger" onPress={() => (sure ? onDelete() : setSure(true))} />;
}

/** Counts up while you hold, then fills in the seconds. */
function Stopwatch({ onStop }: { onStop: (seconds: number) => void }) {
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const running = since !== null;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, [running]);

  const press = () => {
    const at = Date.now();
    if (since === null) {
      setNow(at);
      setSince(at);
    } else {
      onStop(Math.floor((at - since) / 1000));
      setSince(null);
    }
  };

  return (
    <Row style={styles.watch}>
      {running ? <Awake /> : null}
      <T size="hero" maxFontSizeMultiplier={1.15}>
        {formatPace(since === null ? 0 : Math.floor(Math.max(0, now - since) / 1000) / 60)}
      </T>
      <Button label={running ? 'Stop' : 'Start'} icon={running ? 'check' : 'play'} kind="main" style={styles.watchButton} onPress={press} />
    </Row>
  );
}

function Awake() {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  return null;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  step: { flexDirection: 'row', gap: 12 },
  number: { width: 16 },
  watch: { justifyContent: 'space-between' },
  watchButton: { minWidth: 120 },
});

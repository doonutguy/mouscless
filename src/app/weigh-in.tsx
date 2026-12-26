import { useRouter } from 'expo-router';
import { useState } from 'react';
import { BackHandler } from 'react-native';

import { HOW, MEASURE_LIMITS } from '@/components/labels';
import { Button, Card, Field, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { formatDay, today } from '@/lib/dates';
import { listWeighIns, saveMeasurement, type Db } from '@/lib/db';
import { parseInRange, trim } from '@/lib/numbers';
import { redrawWidget } from '@/widget/sync';

const load = async (db: Db) => ({ last: (await listWeighIns(db)).at(-1) ?? null });

/** A bigger jump than this since the last weigh-in is more likely a typing mistake. Ours. */
const ODD_JUMP = 0.07;

/** Opened from the home screen widget. It saves one number and goes back there. */
export default function WeighIn() {
  const router = useRouter();
  const { db, data } = useLoad(load);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [sure, setSure] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  if (!data) return <Screen>{null}</Screen>;
  const { last } = data;

  const save = async () => {
    const [min, max] = MEASURE_LIMITS.weight_kg;
    const kg = parseInRange(text, min, max);
    if (kg === null) return setProblem(`Weight should be between ${min} and ${max} kg.`);
    if (last && sure !== kg && Math.abs(kg - last.weight_kg) > last.weight_kg * ODD_JUMP) {
      setSure(kg);
      return setProblem(`That is ${trim(Math.abs(kg - last.weight_kg))} kg ${kg > last.weight_kg ? 'more' : 'less'} than last time. If it’s right, tap Save again.`);
    }
    setSaving(true);
    try {
      await saveMeasurement(db, { day: today(), weight_kg: kg });
      // The weight is saved, so a widget that can't be drawn is no reason to stay here.
      await redrawWidget().catch(() => undefined);
      router.back();
      BackHandler.exitApp();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen footer={<Button label="Save" kind="main" disabled={saving} onPress={save} />}>
      <Card>
        <Field label="Today’s weight" unit="kg" autoFocus value={text} placeholder={last ? trim(last.weight_kg) : undefined} onChange={setText} onSubmit={save} />
        {last ? <T tone="quiet">{`Last time: ${trim(last.weight_kg)} kg (${formatDay(last.day)})`}</T> : null}
        {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
        <T size="small" tone="quiet">{HOW.weight_kg}</T>
      </Card>
    </Screen>
  );
}

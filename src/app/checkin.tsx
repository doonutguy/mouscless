import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AREA_LABEL } from '@/components/labels';
import { colors } from '@/components/theme';
import { Button, Card, DayPicker, Field, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { today, type Day } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { parseInRange, trim } from '@/lib/numbers';
import { AREAS, PAIN_STOP, type Area, type CheckIn } from '@/lib/pain';
import { shouldAsk, type SignsAnswer } from '@/lib/signs';
import { listCheckIns, listSigns, saveCheckIn } from '@/lib/predator-db';

const load = async (db: Db) => ({ checkIns: await listCheckIns(db), signs: await listSigns(db) });

export default function CheckInScreen() {
  const { db, data } = useLoad(load);
  const [day, setDay] = useState(today);
  if (!data) return <Screen>{null}</Screen>;
  // Another day gets a fresh form, filled with what was saved for it.
  return <Form key={day} db={db} day={day} setDay={setDay} signs={data.signs} saved={data.checkIns.find((c) => c.day === day) ?? null} />;
}

function Form({ db, day, setDay, saved, signs }: { signs: SignsAnswer[]; db: Db; day: Day; setDay: (day: Day) => void; saved: CheckIn | null }) {
  const router = useRouter();
  // Already answered on the home screen widget, but not saved yet.
  const widget = useLocalSearchParams<{ energy?: string; sleep?: string }>();
  const answered = day === today() ? widget : {};
  const [energy, setEnergy] = useState<number | null>(saved?.energy ?? (answered.energy ? Number(answered.energy) : null));
  const [sleep, setSleep] = useState(saved?.sleep_hours == null ? (answered.sleep ?? '') : trim(saved.sleep_hours, 2));
  const [pains, setPains] = useState<Partial<Record<Area, number>>>(saved?.pains ?? {});
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const sore = AREAS.filter((a) => pains[a] !== undefined);

  const toggle = (area: Area) => {
    const { [area]: old, ...rest } = pains;
    setPains(old === undefined ? { ...rest, [area]: 3 } : rest);
  };

  const save = async () => {
    if (energy === null) return setProblem('Pick a number for your energy.');
    const hours = sleep.trim() ? parseInRange(sleep, 0, 24) : null;
    if (sleep.trim() && hours === null) return setProblem('Sleep should be from 0 to 24 hours.');
    setSaving(true);
    try {
      await saveCheckIn(db, { day, energy, sleep_hours: hours, pains });
      if (day === today() && shouldAsk(signs, pains, day)) router.replace('/signs');
      else router.back();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen footer={<Button label="Save" kind="main" disabled={saving} onPress={save} />}>
      <DayPicker day={day} onChange={setDay} />
      <Card>
        <T size="heading">How full is your battery?</T>
        <Scale label="Energy" from={0} value={energy} onChange={setEnergy} />
        <Row style={styles.between}>
          <T size="small" tone="quiet">0 is empty</T>
          <T size="small" tone="quiet">10 is full</T>
        </Row>
        <Field label="Your last long sleep, if you know it" unit="hours" placeholder="Optional" value={sleep} onChange={setSleep} />
      </Card>
      <Card>
        <T size="heading">Does anything hurt?</T>
        <T size="small" tone="quiet">Normal sore muscles after training don’t count.</T>
        <Row style={styles.wrap}>
          {AREAS.map((a) => {
            const on = pains[a] !== undefined;
            return (
              <Pressable
                key={a}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => toggle(a)}
                style={[styles.area, on && { backgroundColor: colors.text }]}>
                <T bold={on} style={on && { color: colors.background }}>{AREA_LABEL[a]}</T>
              </Pressable>
            );
          })}
        </Row>
        {sore.map((a) => (
          <View key={a} style={styles.pain}>
            <T bold>{`${AREA_LABEL[a]}, how bad?`}</T>
            <Scale label={`${AREA_LABEL[a]} pain`} from={1} value={pains[a] ?? null} onChange={(n) => setPains({ ...pains, [a]: n })} danger />
          </View>
        ))}
        {sore.length > 0 ? (
          <T size="small" tone="quiet">{`1 is hardly there, 10 is the worst you can imagine. From ${PAIN_STOP} up, today’s plan leaves out what loads it.`}</T>
        ) : null}
      </Card>
      {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
    </Screen>
  );
}

/** Numbers up to 10 in rows, big enough for a thumb. */
function Scale({ label, from, value, onChange, danger = false }: {
  label: string;
  from: number;
  value: number | null;
  onChange: (value: number) => void;
  danger?: boolean;
}) {
  return (
    <View style={styles.scale} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {Array.from({ length: 11 - from }, (_, i) => i + from).map((n) => {
        const on = n === value;
        const lit = danger && n >= PAIN_STOP ? colors.danger : colors.accent;
        return (
          <Pressable
            key={n}
            accessibilityRole="radio"
            accessibilityLabel={`${label} ${n}`}
            accessibilityState={{ checked: on }}
            onPress={() => onChange(n)}
            style={[styles.number, { flexBasis: from === 0 ? '15%' : '18%' }, on && { backgroundColor: lit }]}>
            <T size="title" maxFontSizeMultiplier={1.15} style={[styles.digit, on && { color: colors.onAccent }]}>{n}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  between: { justifyContent: 'space-between' },
  wrap: { flexWrap: 'wrap', gap: 8 },
  area: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.field },
  pain: { gap: 8, marginTop: 4 },
  scale: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  number: { flexGrow: 1, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.field },
  digit: { fontSize: 26, lineHeight: 32 },
});

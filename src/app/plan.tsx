import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FOCUS_LABEL } from '@/components/labels';
import { SessionRow } from '@/components/plan-card';
import { Bar, Button, Card, Choice, Row, Screen, T } from '@/components/ui';
import { colors } from '@/components/theme';
import { useLoad } from '@/components/use-load';
import { addDays, today, weekOf } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { DAY_COUNTS, planWeek, weekInfo, type DayCount, type Place, type PlanSettings } from '@/lib/plan';
import { getPlan, listTicks, savePlan } from '@/lib/predator-db';

const DAYS = DAY_COUNTS.map((n) => ({ value: String(n) as `${DayCount}`, label: String(n) }));
const PLACES: { value: Place; label: string }[] = [
  { value: 'gym', label: 'Gym' },
  { value: 'home', label: 'Home' },
];
const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const load = async (db: Db) => ({ plan: await getPlan(db), ticks: await listTicks(db, weekOf(today())[0]) });

export default function Plan() {
  const { db, data, reload } = useLoad(load);
  const [ahead, setAhead] = useState(0);
  const [editing, setEditing] = useState(false);
  if (!data) return <Screen>{null}</Screen>;
  const { plan, ticks } = data;
  if (!plan || editing) {
    return (
      <Setup
        plan={plan}
        onSave={async (p) => {
          await savePlan(db, p);
          await reload();
          setEditing(false);
        }}
      />
    );
  }
  const day = addDays(today(), ahead * 7);
  const info = weekInfo(plan, day);
  const focus = FOCUS_LABEL[info.focus];
  return (
    <Screen>
      <Card bright>
        <T bold tone="onAccent">{`Week ${info.week} of 4${ahead === 0 ? '' : ahead === 1 ? ', next week' : `, in ${ahead} weeks`}`}</T>
        <T size="title" tone="onAccent">{focus.label}</T>
        <T tone="onAccent">{info.easy ? 'Easy week. Do less, then take the tests that are due.' : focus.why}</T>
      </Card>
      <Row>
        <Button label="Week before" icon="back" disabled={ahead === 0} onPress={() => setAhead(ahead - 1)} style={styles.fill} />
        <Button label="Week after" icon="next" disabled={ahead === 11} onPress={() => setAhead(ahead + 1)} style={styles.fill} />
      </Row>
      <Card style={styles.week}>
        {planWeek(plan, day).map(({ day: d, session }, i) =>
          session ? (
            <SessionRow key={d} label={NAMES[i]} session={session} day={d} done={ticks.some((t) => t.day === d && t.session === session && t.done)} />
          ) : (
            <Row key={d} style={styles.rest}>
              <T bold tone="quiet" style={styles.name}>{NAMES[i]}</T>
              <T tone="quiet">Rest</T>
            </Row>
          ),
        )}
      </Card>
      <Card>
        <T size="heading">Why it takes turns</T>
        <T>Training everything at full power at once is like cooking 12 meals on one stove: they all come out half done. So one group gets the big flame for 4 weeks while the others simmer, and then they swap.</T>
        <View style={styles.blocks}>
          {(['strength', 'power', 'engine'] as const).map((f) => (
            <View key={f} style={styles.block}>
              <T size="small" bold={f === info.focus} tone={f === info.focus ? 'text' : 'quiet'}>{FOCUS_LABEL[f].label}</T>
              <Bar share={f === info.focus ? info.week / 4 : 0} color={colors.accent} ticks={4} />
            </View>
          ))}
        </View>
        <T size="small" tone="quiet">Playing soccer this week? Let the match replace the speed session or the hard intervals.</T>
      </Card>
      <Button label="Change my plan" onPress={() => setEditing(true)} />
    </Screen>
  );
}

function Setup({ plan, onSave }: { plan: PlanSettings | null; onSave: (plan: PlanSettings) => Promise<void> }) {
  const [days, setDays] = useState<`${DayCount}`>(plan ? `${plan.days}` : '4');
  const [place, setPlace] = useState<Place>(plan?.place ?? 'gym');
  const [saving, setSaving] = useState(false);
  const save = async (start_day: string) => {
    setSaving(true);
    try {
      await onSave({ start_day, days: Number(days) as DayCount, place });
    } finally {
      setSaving(false);
    }
  };
  return (
    <Screen>
      <Card>
        <Choice label="Training days a week" options={DAYS} value={days} onChange={setDays} />
        <Choice label="Where do you train?" options={PLACES} value={place} onChange={setPlace} />
        <T size="small" tone="quiet">Pick what you can do on a bad week. Four days you do beat six days you skip. New to training? Start with 3.</T>
        <Button label={plan ? 'Save' : 'Start my plan'} kind="main" disabled={saving} onPress={() => save(plan?.start_day ?? today())} />
        {plan ? <Button label="Save and start again from week 1" disabled={saving} onPress={() => save(today())} /> : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  week: { gap: 8 },
  name: { width: 42 },
  rest: { minHeight: 40, paddingHorizontal: 14, gap: 10 },
  blocks: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  block: { flex: 1, gap: 6 },
});

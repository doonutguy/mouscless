import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/components/theme';
import { Button, Card, Choice, Field, Row, Screen, T, Tick } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { daysText, WeekdayPicker } from '@/components/weekdays';
import { planReminders } from '@/devices/reminders';
import type { Db } from '@/lib/db';
import { parseInRange } from '@/lib/numbers';
import { deleteBlock, getSchedule, saveBlock } from '@/lib/shift-db';
import { clock, parseClock, type Block } from '@/lib/shifts';

type Draft = Omit<Block, 'id'> & { id: number | null };
const NEW: Draft = { id: null, name: '', minutes: 60, start_min: null, weekdays: [0, 1, 2, 3, 4, 5, 6], protected: false };

const load = async (db: Db) => ({ schedule: await getSchedule(db) });

export default function Blocks() {
  const router = useRouter();
  const { db, data, reload } = useLoad(load);
  const [editing, setEditing] = useState<Draft | null>(null);
  if (!data) return <Screen>{null}</Screen>;
  if (!data.schedule) {
    return (
      <Screen>
        <Card>
          <T>Add your work hours first. Then the app knows which hours are left.</T>
          <Button label="Add my work hours" kind="main" onPress={() => router.replace('/work-hours')} />
        </Card>
      </Screen>
    );
  }
  const done = async () => {
    await reload();
    setEditing(null);
    planReminders(db).catch(() => undefined);
  };
  if (editing) {
    const { id } = editing;
    return (
      <Form
        draft={editing}
        onCancel={() => setEditing(null)}
        onSave={async (b) => {
          await saveBlock(db, b);
          await done();
        }}
        onDelete={
          id === null
            ? undefined
            : async () => {
                await deleteBlock(db, id);
                await done();
              }
        }
      />
    );
  }
  const blocks = data.schedule.blocks ?? [];
  return (
    <Screen>
      <Card>
        <T size="heading">What else fills your day?</T>
        <T tone="quiet">A side job, a course, a call with someone you care about. The app packs the day like a suitcase: sleep and work go in first, then protected time, then training, then the rest. Sleep never gets squeezed.</T>
        {blocks.map((b) => (
          <View key={b.id} style={styles.entry}>
            <Row>
              <View style={styles.fill}>
                <T bold tone={b.protected ? 'accent' : 'text'}>{b.name}</T>
                <T size="small" tone="quiet">{`${b.minutes} min, ${b.start_min === null ? 'any time' : `around ${clock(b.start_min)}`}, ${daysText(b.weekdays)}${b.protected ? ', protected' : ''}`}</T>
              </View>
              <Button label="Change" accessibilityLabel={`Change ${b.name}`} onPress={() => setEditing(b)} />
            </Row>
          </View>
        ))}
        <Button label="Add a block" icon="add" kind="main" onPress={() => setEditing(NEW)} />
      </Card>
    </Screen>
  );
}

const WHEN = [
  { value: 'any', label: 'Any time' },
  { value: 'around', label: 'Around a time' },
] as const;

function Form({ draft, onSave, onCancel, onDelete }: { draft: Draft; onSave: (b: Draft) => Promise<void>; onCancel: () => void; onDelete?: () => Promise<void> }) {
  const [name, setName] = useState(draft.name);
  const [minutes, setMinutes] = useState(String(draft.minutes));
  const [when, setWhen] = useState<'any' | 'around'>(draft.start_min === null ? 'any' : 'around');
  const [start, setStart] = useState(draft.start_min === null ? '' : clock(draft.start_min));
  const [weekdays, setWeekdays] = useState(draft.weekdays);
  const [safe, setSafe] = useState(draft.protected);
  const [problem, setProblem] = useState<string | null>(null);
  const save = async () => {
    const length = parseInRange(minutes, 10, 720);
    const start_min = when === 'any' ? null : parseClock(start);
    if (!name.trim()) return setProblem('Give it a name.');
    if (length === null) return setProblem('It should take from 10 to 720 minutes.');
    if (when === 'around' && start_min === null) return setProblem('Type the time like 9:00 or 21:30.');
    if (weekdays.length === 0) return setProblem('Pick at least one day.');
    await onSave({ id: draft.id, name: name.trim(), minutes: Math.round(length), start_min, weekdays, protected: safe });
  };
  return (
    <Screen footer={<Button label="Save" kind="main" onPress={save} />}>
      <Card>
        <Field label="Name" numeric={false} placeholder="Side project" value={name} onChange={setName} />
        <Field label="How long" unit="minutes" value={minutes} onChange={setMinutes} />
        <Choice label="When" options={WHEN} value={when} onChange={setWhen} />
        {when === 'around' ? <Field label="Best time" numeric={false} placeholder="21:00" value={start} onChange={setStart} /> : null}
        {when === 'around' ? <T size="small" tone="quiet">When you sleep or work at that time, it moves to the nearest free spot.</T> : null}
        <WeekdayPicker days={weekdays} onChange={setWeekdays} />
        <Tick label="Protect this time" on={safe} onPress={() => setSafe(!safe)} />
        <T size="small" tone="quiet">Protected time gets its spot before training, and reminders stay quiet during it.</T>
        {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
        <Button label="Cancel" onPress={onCancel} />
        {onDelete ? <Button label="Remove this block" kind="danger" onPress={onDelete} /> : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  entry: { paddingBottom: 12, borderBottomWidth: 1, borderColor: colors.line },
});

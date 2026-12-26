import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { span } from '@/components/sleep';
import { colors } from '@/components/theme';
import { Button, Card, Choice, Field, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { planReminders } from '@/devices/reminders';
import { addDays, calendarDay, formatDay, type Day } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { parseInRange, trim } from '@/lib/numbers';
import { deleteWorkHours, getSchedule, saveSleepSettings, saveWorkHours } from '@/lib/shift-db';
import { clock, parseClock, USUAL_SLEEP, type SleepSettings, type WorkHours } from '@/lib/shifts';

const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const load = async (db: Db) => ({ schedule: await getSchedule(db) });

const daysText = (days: number[]) => (days.length === 7 ? 'every day' : days.map((d) => NAMES[d]).join(', '));

export default function WorkHoursScreen() {
  const router = useRouter();
  const { db, data, reload } = useLoad(load);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Day | null>(null);
  if (!data) return <Screen>{null}</Screen>;
  const { schedule } = data;
  const work = schedule?.work ?? [];
  // Work happens on real dates, so this is the date on the wall and not the diary day.
  const now = calendarDay(new Date());
  const changed = async () => {
    await reload();
    planReminders(db).catch(() => undefined);
  };
  if (adding || work.length === 0) {
    return (
      <AddHours
        now={now}
        last={work.at(-1) ?? null}
        onCancel={work.length > 0 ? () => setAdding(false) : undefined}
        onSave={async (w) => {
          await saveWorkHours(db, w);
          await changed();
          setAdding(false);
        }}
      />
    );
  }
  const current = work.findLast((w) => w.from_day <= now);
  return (
    <Screen>
      <Card>
        <T size="heading">Your work hours</T>
        {work.map((w) => (
          <View key={w.from_day} style={styles.entry}>
            <T bold tone={w === current ? 'accent' : 'text'}>{w === current ? (w.from_day === now ? 'From today' : `Now, since ${formatDay(w.from_day, now)}`) : `${w.from_day < now ? 'Earlier, from' : 'From'} ${formatDay(w.from_day, now)}`}</T>
            <T>{w.weekdays.length === 0 ? 'No work' : `${span({ start: w.start_min, end: w.end_min })}, ${daysText(w.weekdays)}`}</T>
            {removing === w.from_day ? (
              <Row>
                <Button label="Keep" onPress={() => setRemoving(null)} style={styles.fill} />
                <Button
                  label="Remove"
                  kind="danger"
                  style={styles.fill}
                  onPress={async () => {
                    await deleteWorkHours(db, w.from_day);
                    setRemoving(null);
                    await changed();
                  }}
                />
              </Row>
            ) : (
              <Button label="Remove" onPress={() => setRemoving(w.from_day)} />
            )}
          </View>
        ))}
        <Button label="Add a change of hours" icon="add" kind="main" onPress={() => setAdding(true)} />
        <T size="small" tone="quiet">For new hours, days off or a holiday. The hours before it stay until that date.</T>
      </Card>
      <SleepForm
        saved={schedule?.sleep ?? USUAL_SLEEP}
        onSave={async (s) => {
          await saveSleepSettings(db, s);
          await changed();
          router.dismissTo('/sleep');
        }}
      />
    </Screen>
  );
}

function AddHours({ now, last, onSave, onCancel }: { now: Day; last: WorkHours | null; onSave: (w: WorkHours) => Promise<void>; onCancel?: () => void }) {
  const [from, setFrom] = useState(now);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [days, setDays] = useState<number[]>(last?.weekdays ?? [0, 1, 2, 3, 4]);
  const [problem, setProblem] = useState<string | null>(null);
  const [from_min, to_min] = [parseClock(start), parseClock(end)];
  const save = async () => {
    if (days.length === 0) return onSave({ from_day: from, start_min: 0, end_min: 0, weekdays: [] });
    if (from_min === null || to_min === null) return setProblem('Type both times like 9:00 or 22:30.');
    if (from_min === to_min) return setProblem('Start and end can’t be the same.');
    const length = (to_min - from_min + 1440) % 1440;
    if (length > 16 * 60) return setProblem(`That is a shift of ${trim(length / 60)} hours. Check the two times.`);
    await onSave({ from_day: from, start_min: from_min, end_min: to_min, weekdays: days });
  };
  return (
    <Screen footer={<Button label="Save" kind="main" onPress={save} />}>
      <Card>
        <T size="heading">{last ? 'New hours' : 'When do you work?'}</T>
        <View style={styles.group}>
          <T size="small" tone="quiet">{last ? 'The first shift with these hours starts on' : 'Since'}</T>
          <Row>
            <Button label="" icon="back" accessibilityLabel="Day before" onPress={() => setFrom(addDays(from, -1))} />
            <T bold style={styles.date}>{formatDay(from, now)}</T>
            <Button label="" icon="next" accessibilityLabel="Day after" onPress={() => setFrom(addDays(from, 1))} />
          </Row>
        </View>
        <Row>
          <Field label="Start" placeholder="9:00" numeric={false} value={start} onChange={setStart} style={styles.fill} />
          <Field label="End" placeholder="17:00" numeric={false} value={end} onChange={setEnd} style={styles.fill} />
        </Row>
        {from_min !== null && to_min !== null && to_min < from_min ? <T size="small" tone="accent">Ends the next morning.</T> : null}
        <View style={styles.group}>
          <T size="small" tone="quiet">Days a shift starts</T>
          <Row style={styles.week}>
            {NAMES.map((name, i) => {
              const on = days.includes(i);
              return (
                <Pressable
                  key={name}
                  accessibilityRole="checkbox"
                  accessibilityLabel={name}
                  accessibilityState={{ checked: on }}
                  onPress={() => setDays(on ? days.filter((d) => d !== i) : [...days, i].sort((a, b) => a - b))}
                  style={[styles.weekday, on && { backgroundColor: colors.text }]}>
                  <T size="small" bold={on} maxFontSizeMultiplier={1.15} style={on && { color: colors.background }}>{name}</T>
                </Pressable>
              );
            })}
          </Row>
        </View>
        {days.length === 0 ? <T size="small" tone="quiet">No days means no work from that date on.</T> : null}
        {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
        {onCancel ? <Button label="Cancel" onPress={onCancel} /> : null}
      </Card>
    </Screen>
  );
}

const NIGHTS = [
  { value: 'before', label: 'In the afternoon, before the next shift' },
  { value: 'after', label: 'In the morning, right after work' },
] as const;

function SleepForm({ saved, onSave }: { saved: SleepSettings; onSave: (s: SleepSettings) => Promise<void> }) {
  const [need, setNeed] = useState(trim(saved.need_min / 60, 2));
  const [bed, setBed] = useState(clock(saved.bed_min));
  const [ready, setReady] = useState(String(saved.ready_min));
  const [home, setHome] = useState(String(saved.home_min));
  const [nights, setNights] = useState(saved.nights);
  const [problem, setProblem] = useState<string | null>(null);
  const save = async () => {
    const hours = parseInRange(need, 6, 10);
    const bed_min = parseClock(bed);
    const ready_min = parseInRange(ready, 15, 240);
    const home_min = parseInRange(home, 0, 180);
    if (hours === null) return setProblem('Sleep should be from 6 to 10 hours. Most adults need at least 7.');
    if (bed_min === null) return setProblem('Type the bedtime like 23:00 or 1:30.');
    if (ready_min === null) return setProblem('Getting ready should be from 15 to 240 minutes.');
    if (home_min === null) return setProblem('The trip home should be from 0 to 180 minutes.');
    await onSave({ need_min: Math.round(hours * 60), bed_min, ready_min: Math.round(ready_min), home_min: Math.round(home_min), nights });
  };
  return (
    <Card>
      <T size="heading">Your sleep</T>
      <Field label="Time in bed" unit="hours" value={need} onChange={setNeed} />
      <Field label="Bedtime you like on a free day" numeric={false} value={bed} onChange={setBed} />
      <Field label="From waking up to the start of work" unit="minutes" value={ready} onChange={setReady} />
      <Field label="Trip home from work, 0 if you work at home" unit="minutes" value={home} onChange={setHome} />
      <Choice label="Between two night shifts, sleep" options={NIGHTS} value={nights} onChange={setNights} />
      <T size="small" tone="quiet">Studies found both can work. The full 8 hours in bed matter most, so pick the one you can keep up. Night owls often do better in the afternoon.</T>
      {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
      <Button label="Save" kind="main" onPress={save} />
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  group: { gap: 6 },
  entry: { gap: 6, paddingBottom: 12, borderBottomWidth: 1, borderColor: colors.line },
  date: { flex: 1, textAlign: 'center' },
  week: { gap: 5 },
  weekday: { flex: 1, minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.field },
});

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Sources } from '@/components/proof';
import { DayLines, span, tiredText, trainingOn } from '@/components/sleep';
import { colors } from '@/components/theme';
import { Button, Card, Choice, Row, Screen, Stat, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { askForReminders, planReminders } from '@/devices/reminders';
import { addDays, calendarDay, formatDay, formatLongDay, today } from '@/lib/dates';
import type { Db } from '@/lib/db';
import type { SourceId } from '@/lib/library/sources';
import { trim } from '@/lib/numbers';
import { sessionLimit } from '@/lib/plan';
import { getPlan, listSigns } from '@/lib/predator-db';
import { getReminders, loadSleep, saveReminders } from '@/lib/shift-db';
import { holdOf } from '@/lib/signs';
import { anyReminder, clock, dayInOrder, dayTurn, GENTLE, hoursAhead, MOST_A_DAY, nightAhead, nightsNear, NO_REMINDERS, planDay, remindersFor, SERGEANT, sleepBefore, workOn, type DayPlan, type Reminder, type ReminderSettings, type Schedule, type WorkHours } from '@/lib/shifts';

const load = async (db: Db) => {
  const day = today();
  const [sleep, reminders, signs, training] = await Promise.all([loadSleep(db, day, addDays(day, -27)), getReminders(db), listSigns(db), getPlan(db)]);
  return { day, ...sleep, reminders, training, hold: holdOf(signs) !== null, emergency: !!holdOf(signs)?.emergency };
};

export default function SleepScreen() {
  const router = useRouter();
  const { db, data, reload } = useLoad(load);
  if (!data) return <Screen>{null}</Screen>;
  const { day, schedule, nights, care, reminders, training, hold, emergency } = data;
  if (!schedule) {
    return (
      <Screen>
        <Card>
          <T size="title">Plan sleep around work</T>
          <T>Tell the app when you work, and it finds the best hours to sleep and train, also when you change to night shifts.</T>
          <Button label="Add my work hours" kind="main" onPress={() => router.push('/work-hours')} />
        </Card>
      </Screen>
    );
  }
  const plan = planDay(schedule, day);
  const week = Array.from({ length: 7 }, (_, i) => planDay(schedule, addDays(day, i + 1)));
  // A change is only mentioned when there is something to do about it. Until then, today's hours count.
  const firstNight = nightAhead(schedule, day);
  // Further away, the list only says why a bedtime in it moves.
  const moves = firstNight ? undefined : week.find((p) => nightAhead(schedule, p.day));
  const newHours = firstNight ? null : hoursAhead(schedule, day);
  const after = addDays(day, 1);
  const tomorrow = remindersFor(schedule, emergency ? { ...reminders, desk: false } : reminders, [after], hold || trainingOn(training, after).rest || !training ? [] : [after], new Date(0), sessionLimit(training));
  return (
    <Screen>
      <Card bright>
        <T bold tone="onAccent">{plan.next.nap ? 'Next: a nap before work' : 'Your next sleep'}</T>
        <T size="title" tone="onAccent">{span(plan.next)}</T>
        <T tone="onAccent">
          {plan.next.nap
            ? 'Even without real sleep, lying down in the dark helps you through the first night.'
            : 'Dark, cool and quiet, with the phone away. Sleep is the charger, and this is when it plugs in best.'}
        </T>
      </Card>

      <Card>
        <T size="heading">{formatLongDay(day)}</T>
        {calendarDay(new Date()) !== day || dayTurn(schedule, day) < 0 ? (
          <T size="small" tone="quiet">{`Your day in this app began at ${clock(dayTurn(schedule, day))}${dayTurn(schedule, day) < 0 ? ' the evening before' : ''}, in the middle of your sleep, and not at midnight. So one shift, with its meals and training, stays on one day.`}</T>
        ) : null}
        <DayLines plan={plan} training={trainingOn(training, day)} hold={hold} />
        {care.tired.length > 0 ? <T tone="accent" bold>{tiredText(care)}</T> : null}
      </Card>

      {firstNight ? <ChangeCard schedule={schedule} first={planDay(schedule, firstNight)} /> : null}
      {newHours ? <NewHoursCard hours={newHours} /> : null}

      <Card>
        <T size="heading">The next days</T>
        {week.map((p) => (
          <View key={p.day} style={styles.day}>
            <T bold>{formatDay(p.day)}</T>
            {p.work.length === 0 && p.until === p.next.start && !p.next.nap ? <T size="small" tone="quiet">No work</T> : null}
            {dayInOrder(p, hold ? null : trainingOn(training, p.day)).map(({ text, sleep }) => (
              <T key={text} size="small" bold={sleep} tone={sleep ? 'accent' : 'quiet'}>{text}</T>
            ))}
          </View>
        ))}
        {moves ? <T size="small">{`From ${formatDay(moves.day)} bedtime moves later, step by step, to get you ready for the night shift after it. Until then nothing changes.`}</T> : null}
        <T size="small" tone="quiet">{`Each day runs from waking up to the next sleep.${week.some((p) => p.work.some((w) => w.night)) ? ' A night shift is listed on the day it ends.' : ''}`}</T>
      </Card>

      <Card>
        <T size="heading">How you sleep</T>
        <Row>
          <Stat label="Last sleep" value={care.last === null ? '–' : trim(care.last)} unit="h" style={styles.fill} />
          <Stat label="7 days" value={care.week === null ? '–' : trim(care.week)} unit="h" style={styles.fill} />
          <Stat label="28 days" value={care.month === null ? '–' : trim(care.month)} unit="h" style={styles.fill} />
        </Row>
        {nights.length < 4 ? (
          <T tone="quiet">Type your hours when you check in, or connect a watch. After 4 days you see an average here.</T>
        ) : care.month !== null && care.month < 7 ? (
          <T>Under 7 hours for weeks is like paying with a credit card: it works now and the bill comes later. Before you add training, add half an hour in bed.</T>
        ) : (
          <T tone="quiet">Most adults need 7 hours or more.</T>
        )}
        {care.last === null ? <Button label="Check in" icon="energy" onPress={() => router.push('/checkin')} /> : null}
      </Card>

      <ReminderCard db={db} saved={reminders} next={tomorrow} onSaved={reload} />
      {nightsNear(schedule, day) ? <NightCard /> : null}
      <Button label="My daily blocks" icon="timer" onPress={() => router.push('/blocks')} />
      <Button label="Change work and sleep hours" onPress={() => router.push('/work-hours')} />
    </Screen>
  );
}

const formatClock = (at: Date) => clock(at.getHours() * 60 + at.getMinutes());

function NewHoursCard({ hours }: { hours: WorkHours }) {
  const off = hours.weekdays.length === 0;
  return (
    <Card>
      <T size="heading">{`${off ? 'No work' : 'New work hours'} from ${formatDay(hours.from_day)}`}</T>
      <T>{off ? 'Your sleep and training times below already fit your free days.' : `You work ${span({ start: hours.start_min, end: hours.end_min })} then. Your sleep and training times below already fit that.`}</T>
    </Card>
  );
}

/** What to do in the days before the first night shift. */
function ChangeCard({ schedule, first }: { schedule: Schedule; first: DayPlan }) {
  const shift = first.work.find((w) => w.night)!;
  const start = addDays(first.day, shift.start < 0 ? -1 : 0);
  const { naps } = schedule.sleep;
  const steps = (naps ? [3, 2, 1] : [4, 3, 2, 1]).map((n) => addDays(first.day, -n)).filter((d) => d > today());
  return (
    <Card>
      <T size="heading">{`Night shift starts ${start === today() ? 'today' : formatDay(start)} at ${clock(shift.start)}`}</T>
      <T>Your body clock is like a big ship: it turns slowly, and later is easier than earlier. So go to bed a bit later each day before it starts.</T>
      {steps.map((d) => (
        <T key={d} tone="quiet">{`Wake up on ${formatDay(d)} at ${clock(sleepBefore(schedule, d).end)}, after going to bed at ${clock(sleepBefore(schedule, d).start)}${workOn(schedule, d).length > 0 ? '. Then work' : ''}`}</T>
      ))}
      <T>
        {naps
          ? `Then lie down from ${span(first.sleep)}, just before the first shift, even if you only doze. Keep training light around that night.`
          : `The last sleep is late on purpose, so you start the shift with a fuller battery and need no nap. After the shift, don’t wait: sleep ${span(first.next)}. Keep training light around that night.`}
      </T>
    </Card>
  );
}

const MODES = [
  { value: 'off', label: 'Off' },
  { value: 'gentle', label: 'Gentle' },
  { value: 'strict', label: 'Drill sergeant' },
] as const;
const PRESET = { off: NO_REMINDERS, gentle: GENTLE, strict: SERGEANT };
/** In the order they win a place, on a day without a night shift. */
const SWITCHES: { key: Exclude<keyof ReminderSettings, 'strict'>; label: string }[] = [
  { key: 'bed', label: 'Bedtime' },
  { key: 'train', label: 'Train, on days in your plan' },
  { key: 'blocks', label: 'Protected time' },
  { key: 'desk', label: 'Desk break, halfway through work' },
  { key: 'coffee', label: 'Last coffee' },
  { key: 'up', label: 'Wake up and check in' },
];
const SHORT: Record<Reminder['kind'], string> = { bed: 'bedtime', train: 'training', block: 'protected time', desk: 'desk break', coffee: 'last coffee', up: 'check-in' };

function ReminderCard({ db, saved, next, onSaved }: { db: Db; saved: ReminderSettings; /** Those of tomorrow, as an example. */ next: Reminder[]; onSaved: () => Promise<void> }) {
  const [blocked, setBlocked] = useState(false);
  const on = anyReminder(saved);
  const change = async (wanted: ReminderSettings) => {
    if (anyReminder(wanted) && !(await askForReminders())) return setBlocked(true);
    setBlocked(false);
    await saveReminders(db, wanted);
    await onSaved();
    await planReminders(db);
  };
  return (
    <Card>
      <T size="heading">Reminders</T>
      <Choice label="How strict?" options={MODES} value={!on ? 'off' : saved.strict ? 'strict' : 'gentle'} onChange={(m) => change(PRESET[m])} />
      {on ? (
        <>
          <T>{`At most ${MOST_A_DAY} a day. When more are on, the ones higher in this list go first. On night shifts, coffee goes before the desk break.`}</T>
          <T bold tone="accent">{`Tomorrow: ${next.length > 0 ? next.map((r) => `${formatClock(r.at)} ${r.name ?? SHORT[r.kind]}`).join(', ') : 'none'}`}</T>
          {SWITCHES.map(({ key, label }) => (
            <Pressable
              key={key}
              accessibilityRole="checkbox"
              accessibilityLabel={label}
              accessibilityState={{ checked: saved[key] }}
              onPress={() => change({ ...saved, [key]: !saved[key] })}
              style={[styles.toggle, saved[key] && { backgroundColor: colors.text }]}>
              <T bold={saved[key]} style={[styles.fill, saved[key] && { color: colors.background }]}>{label}</T>
              {saved[key] ? <Icon name="check" color={colors.background} size={22} /> : null}
            </Pressable>
          ))}
        </>
      ) : null}
      {blocked ? (
        <>
          <T tone="danger" accessibilityLiveRegion="polite">Android does not let this app show reminders. Allow notifications in the app settings.</T>
          <Button label="Open app settings" onPress={() => Linking.openSettings()} />
        </>
      ) : (
        <T size="small" tone="quiet">Silent during your planned sleep. They work without internet, and Android can be some minutes late, so keep your alarm clock for waking up. Open the app at least once a week, or they stop.</T>
      )}
    </Card>
  );
}

const READING: SourceId[] = ['nightsleep', 'nightfield', 'nighttime', 'nightguide', 'nightrisk', 'nightheart', 'nightsun', 'coffee', 'latehard', 'lateexercise', 'sleeploss'];

function NightCard() {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <T size="heading">Living with night shifts</T>
      <T bold>This week</T>
      <T>Light wakes you up like a second coffee: use bright light in the first half of the shift, and keep it dim on the way to bed. Eat your real meals before and after work, and only something small at night. Too sleepy to drive? Don’t. Take a 20-minute nap or a ride.</T>
      <T size="small" tone="quiet">The proof behind night-shift advice is thin, and few studies looked at younger night workers. If another rhythm works better for you, keep yours.</T>
      <T bold>For months</T>
      <T>Keep the same hours on every work day, and stay up late on days off, so your body doesn’t fly to another time zone each week. Years of night work are linked to heart disease, type 2 diabetes and probably some cancers. Sleep, food and training lower part of that risk, but not all of it. Tell your doctor that you work nights and get regular check-ups. Shift workers also have slightly less vitamin D, so ask if a blood test makes sense before you buy pills.</T>
      <T bold>When to get help</T>
      <T>If you still can’t sleep when you have the chance, or you nod off at work or at the wheel, see a doctor. Trouble from shift work is a known sleep disorder, and it can be treated.</T>
      <Button label={open ? 'Hide the studies' : 'Where this comes from'} onPress={() => setOpen(!open)} />
      {open ? <Sources ids={READING} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  toggle: { flexDirection: 'row', alignItems: 'center', minHeight: 50, paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.field },
  day: { gap: 2, paddingBottom: 10, borderBottomWidth: 1, borderColor: colors.line },
});

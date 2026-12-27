import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LineChart } from '@/components/line-chart';
import { ChangeCard } from '@/components/plan-changes';
import { colors } from '@/components/theme';
import { Bar, Button, Card, Choice, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { activeOn, canReview, liftHistory, weekCounts, type PlanChange } from '@/lib/adapt';
import { listChanges, markOpened, setChange } from '@/lib/adapt-db';
import { addDays, formatDay, today, weekOf } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { EXERCISES } from '@/lib/library/index';
import type { DayCount } from '@/lib/plan';
import { adaptPlan, getPlan, listSigns, loadReviewInput, savePlan } from '@/lib/predator-db';
import { holdOf } from '@/lib/signs';

async function load(db: Db) {
  await adaptPlan(db);
  const week = weekOf(today())[0];
  // The charts run up to today, the review only up to last Sunday.
  const [input, signs, changes] = await Promise.all([loadReviewInput(db, addDays(week, 7)), listSigns(db), listChanges(db)]);
  await markOpened(db, week);
  return { week, input, changes, hold: holdOf(signs) };
}

export default function Review() {
  const { db, data, reload } = useLoad(load);
  const [busy, setBusy] = useState(false);
  const [lift, setLift] = useState<string | null>(null);
  if (!data) return <Screen>{null}</Screen>;
  const { week, input, changes, hold } = data;
  if (!input) {
    return (
      <Screen>
        <T>Set up your training plan first. Then this page looks back every week and adapts it.</T>
      </Screen>
    );
  }
  const running = activeOn(changes, today());
  const now = changes.filter((c) => c.week === week || running.includes(c));
  const count = now.filter((c) => c.state === 'on').length;
  const asks = now.some((c) => c.state === 'asked');
  const past = changes.filter((c) => !now.includes(c) && c.state === 'on').reverse();
  const weeks = weekCounts({ ...input, week: addDays(week, 7) }, 6);
  const most = Math.max(1, ...weeks.map((w) => w.planned));
  const lifts = [...new Set(input.sets.map((s) => s.name))]
    .map((name) => ({ name, ...liftHistory(input.sets, name) }))
    .filter((l) => l.points.length >= 2)
    .sort((a, b) => b.points.length - a.points.length)
    .slice(0, 6);
  const shown = lifts.find((l) => l.name === lift) ?? lifts[0];
  const checkIns = input.checkIns;
  const swaps = [...new Set(input.swaps.map((s) => s.from_id))]
    .map((id) => ({ id, count: new Set(input.swaps.filter((s) => s.from_id === id).map((s) => s.day)).size }))
    .filter((s) => s.count >= 2 && EXERCISES[s.id])
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const set = async (c: PlanChange, state: PlanChange['state']) => {
    setBusy(true);
    try {
      if (c.kind === 'days' && state === 'on') {
        const plan = await getPlan(db);
        if (plan) await savePlan(db, { ...plan, days: Number(c.what) as DayCount });
      }
      await setChange(db, c, state);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Card bright>
        <T bold tone="onAccent">{`Week of ${formatDay(week)}`}</T>
        <T size="title" tone="onAccent">
          {hold ? 'Waiting for the doctor' : !canReview(input.plan, week) ? 'Still getting to know you' : count === 0 ? (asks ? 'One question' : 'Nothing to change') : `${count} ${count === 1 ? 'change' : 'changes'}`}
        </T>
        <T tone="onAccent">
          {hold
            ? 'The plan doesn’t adapt while hard training waits. First let someone look at it.'
            : !canReview(input.plan, week)
              ? 'After two weeks with your plan I start to adapt it. A tailor measures before cutting.'
              : count === 0 && !asks
                ? 'Nothing in your last weeks asks for a change, so the plan stays as it is. Don’t repair a car that drives well.'
                : 'Like a coach with a notebook, I looked at what you really did. Undo anything you don’t like.'}
        </T>
      </Card>
      {now.map((c) => <ChangeCard key={`${c.week}${c.kind}${c.what}`} change={c} busy={busy} onSet={(state) => set(c, state)} />)}

      <T size="title">How it is going</T>
      <Card>
        <T size="heading">Sessions done</T>
        {weeks.map((w) => (
          <View key={w.week} accessible accessibilityLabel={`Week of ${formatDay(w.week)}: ${w.done} of ${w.planned}`} style={styles.week}>
            <Row style={styles.between}>
              <T size="small" tone="quiet">{w.week === week ? 'This week' : formatDay(w.week)}</T>
              <T size="small" bold>{`${w.done} of ${w.planned}`}</T>
            </Row>
            <Bar share={w.done / most} color={colors.accent} ticks={most} />
          </View>
        ))}
        <T size="small" tone="quiet">Measured against the plan you have now.</T>
      </Card>
      <Card>
        <T size="heading">Your lifts</T>
        {shown ? (
          <>
            {lifts.length > 1 ? <Choice label="Exercise" options={lifts.map((l) => ({ value: l.name, label: l.name }))} value={shown.name} onChange={setLift} /> : null}
            <LineChart lines={[{ name: shown.name, color: colors.accent, points: shown.points }]} unit={shown.unit} />
            <T size="small" tone="quiet">{shown.unit === 'kg' ? 'The most you could probably lift once, worked out from your sets.' : 'Your best set of each workout.'}</T>
          </>
        ) : (
          <T tone="quiet">Log the same exercise in two workouts, and your line starts here.</T>
        )}
      </Card>
      <Card>
        <T size="heading">Energy and pain</T>
        {checkIns.length >= 2 ? (
          <>
            <LineChart
              lines={[
                { name: 'Energy', color: colors.accent, points: checkIns.map((c) => ({ day: c.day, value: c.energy })) },
                { name: 'Worst pain', color: colors.danger, points: checkIns.map((c) => ({ day: c.day, value: Math.max(0, ...Object.values(c.pains)) })) },
              ]}
              unit="of 10"
            />
            <T size="small" tone="quiet">You want the green line high and the red one low.</T>
          </>
        ) : (
          <T tone="quiet">Check in on two days to see your lines.</T>
        )}
      </Card>
      {swaps.length > 0 ? (
        <Card>
          <T size="heading">Swapped often</T>
          {swaps.map((s) => (
            <Row key={s.id} style={styles.between}>
              <T>{EXERCISES[s.id]!.name}</T>
              <T bold>{`${s.count}×`}</T>
            </Row>
          ))}
          <T size="small" tone="quiet">The reason you tap decides what happens. Too hard: we build you up. Pain: we go gentler. Tired: that was the day, not the exercise.</T>
        </Card>
      ) : null}
      {past.length > 0 ? <T size="title">Earlier changes</T> : null}
      {past.slice(0, 5).map((c) => <ChangeCard key={`${c.week}${c.kind}${c.what}`} change={c} past busy={busy} onSet={() => undefined} />)}
      <T size="small" tone="quiet">Studies show that adjusting your weights works about as well as a fixed plan. Changing exercises by a weekly review is my own idea, and so are the limits, such as the 4 weeks. Nobody has tested that. All of this happens on your phone.</T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  week: { gap: 4 },
  between: { justifyContent: 'space-between' },
});

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';

import { DrillList } from '@/components/drill-card';
import { HoldCard } from '@/components/hold-card';
import { AREA_LABEL, QUALITY } from '@/components/labels';
import { Button, Card, Screen, T } from '@/components/ui';
import { tiredText } from '@/components/sleep';
import { useLoad } from '@/components/use-load';
import { daysBetween, formatDay, today } from '@/lib/dates';
import { getOpenWorkout, listSets, startWorkout, type ActivityKind, type Db } from '@/lib/db';
import { isSession, SESSIONS, SWAP, type Drill } from '@/lib/drills';
import { safeSwaps, savesAs } from '@/lib/gentle';
import { trim } from '@/lib/numbers';
import { withSwaps } from '@/lib/library/swap';
import { clearSwaps, listSwaps } from '@/lib/library/swap-db';
import { PAIN_STOP, sorePlaces, type Area } from '@/lib/pain';
import { buildSession, hasLegWork, isDone, isLowDay, liftHint, speedNote, weekInfo, WEEKS_PER_BLOCK } from '@/lib/plan';
import { adaptPlan, loadPlanDay, tickSession, untickSession } from '@/lib/predator-db';

export default function SessionScreen() {
  const { key, day = today() } = useLocalSearchParams<{ key: string; day?: string }>();
  const router = useRouter();
  const load = useCallback(
    async (d: Db) => {
      await adaptPlan(d);
      const [planDay, sets, open, swaps] = await Promise.all([
        loadPlanDay(d, day),
        listSets(d),
        getOpenWorkout(d),
        isSession(key) ? listSwaps(d, day, key) : [],
      ]);
      return { ...planDay, sets, open, swaps };
    },
    [day, key],
  );
  const { db, data, reload } = useLoad(load);
  const [busy, setBusy] = useState(false);
  if (!data || !isSession(key)) return <Screen>{null}</Screen>;

  const session = SESSIONS[key];
  const { plan, checkIn, ticks, sets, open, recentRuns, recentSwims, diary, hold, sleep } = data;
  // While hard training waits, a saved swap could bring it back.
  const swaps = hold ? [] : data.swaps;
  const info = plan ? weekInfo(plan, day) : null;
  const place = plan?.place ?? 'gym';
  const planned = buildSession(key, day, { place, checkIn, easyWeek: info?.easy ?? false, recentRuns, recentSwims, easyOn: plan?.easyOn, longest: plan?.longest, jointsFirst: plan?.jointsFirst, hold: hold !== null, tired: sleep.care.tired.length > 0, legs: hasLegWork(plan, day, key), changes: data.changes });
  const built = { ...planned, ...withSwaps(planned, safeSwaps(swaps, planned.tired), sorePlaces(checkIn)), ...(hold?.emergency ? { drills: [], leftOut: [] } : {}) };
  const twin = hold ? undefined : SWAP[key];
  const saveAs = hold ? null : session.saveAs;
  const covered = isDone(key, day, ticks, diary);
  const tick = ticks.find((t) => t.day === day && t.session === key);
  const soreAreas = [...new Set(built.leftOut.flatMap((l) => l.areas))];

  const act = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } finally {
      setBusy(false);
    }
  };
  const setTick = (on: boolean) =>
    act(async () => {
      await (on ? tickSession(db, day, key) : untickSession(db, day, key));
      await reload();
    });
  const openWorkout = (id: number) => router.push({ pathname: '/workout/[id]', params: { id } });
  const start = () =>
    act(async () => {
      const id = await startWorkout(db, place, day, Date.now());
      await tickSession(db, day, key, { workout_id: id });
      openWorkout(id);
    });

  const swap = (d: Drill, more: { reason?: 'pain'; area?: Area } = {}) =>
    router.push({ pathname: '/swap/[id]', params: { id: d.id, day, session: key, place, taken: built.drills.map((x) => x.id).join(','), ...more } });

  const hint = (d: Drill) => {
    if (!d.log || !('sets' in d.dose)) return null;
    const lift = liftHint(sets, d.log.name, d.log.goalReps, d.dose.sets);
    if (!lift) return null;
    const last = `Last time ${trim(lift.weight_kg, 2)} kg × ${lift.reps}.`;
    return built.light ? `${last} Go lighter today.` : `${last} Try ${trim(lift.next, 2)} kg.`;
  };

  const action = (): ReactNode => {
    if (day > today()) return <T tone="quiet">{`Planned for ${formatDay(day)}`}</T>;
    if (tick?.workout_id) {
      const id = tick.workout_id;
      return (
        <Button
          label={tick.done ? 'See the workout' : 'Continue workout'}
          icon={tick.done ? 'check' : 'play'}
          kind="main"
          onPress={() => openWorkout(id)}
        />
      );
    }
    if (tick && saveAs === null) {
      return <Button label="Done. Tap to undo" icon="check" disabled={busy} onPress={() => setTick(false)} />;
    }
    if (tick) return <T bold tone="accent">Done, and saved in your diary.</T>;
    if (built.drills.length === 0) return undefined;
    switch (saveAs) {
      case null:
        return <Button label="Mark as done" icon="check" kind="main" disabled={busy} onPress={() => setTick(true)} />;
      case 'workout':
        return open ? (
          <Button label="Finish your open workout first" icon="play" onPress={() => openWorkout(open.id)} />
        ) : (
          <Button label="Start" icon="play" kind="main" disabled={busy} onPress={start} />
        );
      default:
        return (
          <Button
            label="Done, save it"
            icon="check"
            kind="main"
            onPress={() => router.push({ pathname: '/activity', params: { kind: savesAs(key, saveAs as ActivityKind, built.drills), session: key, day } })}
          />
        );
    }
  };

  return (
    <Screen footer={action()}>
      <Stack.Screen options={{ title: session.name }} />
      <T>{hold ? 'A gentle version while you wait for a doctor. A car with a warning light goes to the garage, not to the race.' : session.why}</T>
      <T size="small" tone="quiet">{`Trains ${session.trains.map((q) => QUALITY[q].label.toLowerCase()).join(', ')}`}</T>
      {covered && !tick ? <T bold tone="accent">You already trained for this today. It counts.</T> : null}
      {hold ? <HoldCard hold={hold} ending={{ db, onClear: reload }} /> : null}
      {!checkIn && day === today() ? (
        <Card>
          <T>Check in first. If you are tired or something hurts, the session adjusts.</T>
          <Button label="Check in" onPress={() => router.push('/checkin')} />
        </Card>
      ) : null}
      {built.light && !hold && key !== 'armor' ? (
        <Card>
          <T bold tone="accent">Lighter today</T>
          <T>
            {info?.easy
              ? 'This is your easy week, so there is less to do.'
              : data.changes.some((c) => c.kind === 'lighter') && !planned.tired
                ? 'Your battery was low these two weeks, so this week is easier. See “My weekly review”.'
              : sleep.care.tired.length > 0 && !isLowDay(checkIn)
                ? tiredText(sleep.care)
                : 'Your battery is low, so there is less to do. A tired body learns less and gets hurt more.'}
          </T>
          {planned.tired ? <T>Tired makes you clumsy more than weak. So no sprints, jumps, hard climbs or fast swims, and on heavy lifts stop while 3 or 4 good reps are left.</T> : null}
        </Card>
      ) : null}
      {key === 'speed' && !hold && !planned.noSpeed && info && plan ? (
        <T bold tone="accent">{planned.tired ? 'Easy pace only today. No sprints and no jumps.' : speedNote(info, daysBetween(plan.start_day, day) < WEEKS_PER_BLOCK * 7)}</T>
      ) : null}
      {planned.noSpeed ? (
        <Card>
          <T size="heading">No sprinting today</T>
          <T>Running fast and jumping are too rough for the spots you go easy on. What is left keeps you fit, but it does not train your top speed. That waits, like a race car waiting for new tires.</T>
        </Card>
      ) : null}
      {built.leftOut.length > 0 ? (
        <Card>
          <T size="heading" tone="danger">{`Protecting: ${soreAreas.map((a) => AREA_LABEL[a].toLowerCase()).join(', ')}`}</T>
          <T>{`Left out today, because the pain is ${PAIN_STOP} or more: ${built.leftOut.map((l) => l.drill.name.toLowerCase()).join(', ')}.`}</T>
          {tick
            ? null
            : built.leftOut.map((l) => (
                <Button key={l.drill.id} label={`Swap ${l.drill.name.toLowerCase()}`} onPress={() => swap(l.drill, { reason: 'pain', area: l.areas[0] })} />
              ))}
          <Button label="Pain and care" icon="care" onPress={() => router.push('/care')} />
        </Card>
      ) : null}
      {planned.kinder.length > 0 ? (
        <Card>
          <T size="heading">Kinder choices</T>
          {planned.kinder.map(({ from, to }) => (
            <T key={from.id}>{`${to.name} instead of ${from.name.toLowerCase()}`}</T>
          ))}
          {plan?.easyOn.includes('knee') ? (
            <T>{`Never put your whole weight on ${plan.kneeSide === 'both' ? 'one bent knee' : `your ${plan.kneeSide} leg with the knee bent`}: no one-leg squats or jumps. In a wall sit, keep your weight on both feet.`}</T>
          ) : null}
          <T size="small" tone="quiet">Pain up to 3 is fine while you train, if it is back to normal the next morning. If not, do less next time.</T>
        </Card>
      ) : null}
      {planned.adapted.length > 0 ? (
        <Card>
          <T size="heading">Changed for you</T>
          {planned.adapted.map(({ from, to }) => (
            <T key={from.id}>{from.id === to.id ? `${to.name}: one extra set` : `${to.name} instead of ${from.name.toLowerCase()}`}</T>
          ))}
          <Button label="See why, or undo it" onPress={() => router.push('/review')} />
        </Card>
      ) : null}
      {built.drills.length > 0 ? (
        <>
          <DrillList drills={built.drills} hint={hint} onSwap={tick || hold ? undefined : swap} />
          {swaps.length > 0 && !tick ? (
            <Button
              label="Undo swaps"
              disabled={busy}
              onPress={() =>
                act(async () => {
                  await clearSwaps(db, day, key);
                  await reload();
                })
              }
            />
          ) : null}
          <T size="small" tone="quiet">
            {saveAs === 'workout'
              ? 'Tap one to see how. Rest 2 to 3 minutes between heavy sets. Stop at any sharp pain.'
              : 'Tap one to see how. Stop at any sharp pain.'}
          </T>
        </>
      ) : (
        <T bold>{hold?.emergency ? 'No training now. Get help first.' : 'Nothing safe is left in this session today. Take a gentle walk or rest instead.'}</T>
      )}
      {twin && !covered && !tick ? (
        <Button label={`Swap for: ${SESSIONS[twin].name}`} onPress={() => router.replace({ pathname: '/session/[key]', params: { key: twin, day } })} />
      ) : null}
    </Screen>
  );
}

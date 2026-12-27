import { useKeepAwake } from 'expo-keep-awake';
import { Stack, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Vibration, View } from 'react-native';

import { BarLoad, WarmUp } from '@/components/bar-load';
import { DrillList } from '@/components/drill-card';
import { ExerciseRow } from '@/components/exercise';
import { describeSet, EFFORTS, KIND_LABEL, RECORD_LABEL } from '@/components/labels';
import { LiveHeart } from '@/components/live-heart';
import { colors } from '@/components/theme';
import { HeartBetween } from '@/components/track-numbers';
import { Button, Card, Choice, Field, Row, Screen, Stepper, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { askForBell, bellAllowed, onBellSet, setBell, stopBell } from '@/devices/rest-bell';
import type { Effort } from '@/lib/calories';
import { formatDay } from '@/lib/dates';
import { addExercise, addSet, deleteSet, deleteWorkout, finishWorkout, type Db, type Exercise, type WorkoutSet } from '@/lib/db';
import type { Drill } from '@/lib/drills';
import { byName, LIBRARY, searchLibrary, type Exercise as Guide } from '@/lib/library/index';
import { toDrill } from '@/lib/library/swap';
import { restAfter, type NextSet } from '@/lib/next-set';
import { formatPace, parseInRange, trim } from '@/lib/numbers';
import { loadWorkout } from '@/lib/workout-db';

/** An exercise to log sets for. It may not be in the diary yet. */
type Picked = Pick<Exercise, 'name' | 'bodyweight'>;
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export default function WorkoutScreen() {
  const params = useLocalSearchParams<{ id: string; pick?: string }>();
  const id = Number(params.id);
  const load = useCallback(async (d: Db) => ({ ...(await loadWorkout(d, id)), bell: await bellAllowed() }), [id]);
  const { db, data, reload } = useLoad(load);
  const router = useRouter();
  const [exercise, setExercise] = useState<Picked | null>(null);
  const [picking, setPicking] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  /** A longer rest, only for the set it was asked for. */
  const [longer, setLonger] = useState<{ after: number; seconds: number } | null>(null);

  // A set saved from the notification, while this screen was open or away.
  useEffect(() => onBellSet(() => void reload()), [reload]);

  // Coming back from Swap with a new exercise to log.
  useEffect(() => {
    if (!params.pick) return;
    const found = LIBRARY.find((e) => (toDrill(e).log?.name ?? e.name) === params.pick);
    // Any app or web page can open this screen with a link, so only names from the library are added.
    if (!found) return;
    addExercise(db, params.pick, found.bodyweight ?? false).then((e) => {
      setExercise(e);
      setPicking(false);
      return reload();
    });
  }, [db, params.pick, reload]);

  if (!data?.workout) return <Screen>{null}</Screen>;
  const { workout, sets, exercises, recordSets, drills, title, planned, next, bell } = data;
  const mine = sets.filter((s) => s.workout_id === id);
  const active = workout.minutes === null;
  const last = mine.at(-1);
  // After the last set of one exercise, the next one on the list is ready by itself.
  const current: Picked | null = exercise ?? (last ? (next && { name: next.name, bodyweight: Number(next.bodyweight) }) ?? last : null);

  const groups = new Map<number, WorkoutSet[]>();
  for (const s of mine) groups.set(s.exercise_id, [...(groups.get(s.exercise_id) ?? []), s]);

  const pick = (e: Picked) => {
    setExercise(e);
    setPicking(false);
  };

  const pickDrill = (d: Drill) => {
    if (d.log) pick({ name: d.log.name, bodyweight: Number(d.log.bodyweight) });
  };
  const isCurrent = (d: Drill) => d.log?.name.toLowerCase() === current?.name.toLowerCase();

  if (active && (picking || (!current && drills.length === 0))) {
    return (
      <ExercisePicker
        exercises={exercises}
        onPick={pick}
        onAdd={async (name, bodyweight) => {
          pick(await addExercise(db, name, bodyweight));
          await reload();
        }}
        onCancel={current || drills.length > 0 ? () => setPicking(false) : undefined}
      />
    );
  }

  const swap = (exerciseId: string) => {
    const inPlan = drills.some((d) => d.id === exerciseId);
    router.push({
      pathname: '/swap/[id]',
      params: {
        id: exerciseId,
        workout: id,
        place: workout.kind,
        taken: drills.map((d) => d.id).join(','),
        ...(planned && inPlan ? { day: planned.day, session: planned.session } : {}),
      },
    });
  };
  const guide = current && byName(current.name);
  const rest = last ? (longer?.after === last.id ? longer.seconds : restAfter(last.name, !!last.bodyweight)) : 0;
  const footer =
    active && !finishing && current ? (
      <SetForm
        // A new exercise gets a fresh form, filled from the last time it was done.
        key={current.name}
        exercise={current}
        previous={sets.filter((s) => same(s.name, current.name)).at(-1)}
        next={next && same(next.name, current.name) ? next : null}
        first={!mine.some((s) => same(s.name, current.name))}
        onChangeExercise={() => setPicking(true)}
        onSwap={guide ? () => swap(guide.id) : undefined}
        onGuide={guide ? () => router.push({ pathname: '/exercise/[id]', params: { id: guide.id } }) : undefined}
        onSave={async (weight_kg, reps) => {
          const { id: exercise_id } = await addExercise(db, current.name, !!current.bodyweight);
          await addSet(db, { workout_id: id, exercise_id, weight_kg, reps }, Date.now());
          setExercise(null);
          await reload();
          setBell(db, id).catch(() => undefined);
        }}
      />
    ) : undefined;

  return (
    <Screen footer={footer}>
      <Stack.Screen options={{ title: KIND_LABEL[workout.kind] }} />
      {/* With the bell the screen can go dark, which saves battery. */}
      {active && !bell ? <KeepAwake /> : null}
      {active ? <LiveHeart record /> : null}
      {active && last ? (
        <Card bright>
          <View style={styles.rest}>
            <RestClock key={rest} until={last.logged_at + rest * 1000} buzz={!bell} />
            {finishing ? null : <Button label="Finish" icon="check" onPress={() => setFinishing(true)} />}
          </View>
          {finishing ? null : (
            <Row>
              <Button
                label="+30 s"
                accessibilityLabel="Rest 30 seconds longer"
                onPress={() => {
                  // Once the rest is over, it counts from now.
                  const seconds = Math.max(rest, Math.ceil((Date.now() - last.logged_at) / 1000)) + 30;
                  setLonger({ after: last.id, seconds });
                  setBell(db, id, last.logged_at + seconds * 1000).catch(() => undefined);
                }}
              />
              {bell ? null : <Button label="Ring when rest is over" style={styles.fill} onPress={() => askForBell().then(() => setBell(db, id)).then(reload)} />}
            </Row>
          )}
          {next && !finishing ? <T bold tone="onAccent">{describeNext(next)}</T> : null}
          {!next && !finishing && drills.length > 0 ? <T bold tone="onAccent">Everything on the list is done.</T> : null}
        </Card>
      ) : (
        <T tone="quiet">{active ? (current ? 'Save your first set below.' : 'Tap an exercise to log its sets.') : formatDay(workout.day)}</T>
      )}

      {active && drills.length > 0 && !finishing ? (
        <Card>
          <T size="heading">{title}</T>
          <DrillList
            drills={drills}
            pickedId={drills.find((d) => d.log && isCurrent(d))?.id}
            onPick={pickDrill}
            onSwap={(d) => swap(d.id)}
            hint={(d) => {
              const count = d.log ? mine.filter((s) => s.name.toLowerCase() === d.log!.name.toLowerCase()).length : 0;
              return count > 0 ? `${count} ${count === 1 ? 'set' : 'sets'} saved` : null;
            }}
          />
          <Button label="Another exercise" icon="add" onPress={() => setPicking(true)} />
        </Card>
      ) : null}

      {finishing ? (
        <FinishForm
          minutes={workout.minutes ?? ((last?.logged_at ?? workout.started_at) - workout.started_at) / 60_000}
          effort={workout.effort ?? 'moderate'}
          done={!active}
          onCancel={() => setFinishing(false)}
          onSave={async (minutes, effort) => {
            await finishWorkout(db, id, minutes, effort);
            await stopBell().catch(() => undefined);
            if (active) return router.back();
            setFinishing(false);
            await reload();
          }}
        />
      ) : null}

      {!active ? (
        <T>{`${trim(workout.minutes!, 0)} minutes, ${EFFORTS.find((e) => e.value === workout.effort)!.label.toLowerCase()}`}</T>
      ) : null}
      {!active && !finishing ? <Button label="Change time or effort" onPress={() => setFinishing(true)} /> : null}

      {!active ? <HeartBetween from={workout.started_at} to={workout.started_at + workout.minutes! * 60_000} /> : null}

      {[...groups].reverse().map(([exerciseId, list]) => (
        <Card key={exerciseId} style={styles.sets}>
          <T size="heading">{list[0].name}</T>
          {list.map((s, i) => {
            const kinds = recordSets.get(s.id);
            return (
              <View key={s.id}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint="Shows a delete button"
                  onPress={() => setSelected(selected === s.id ? null : s.id)}
                  style={styles.set}>
                  <T tone="quiet" style={styles.number}>{i + 1}</T>
                  <T size="title" style={styles.score}>{describeSet(s.weight_kg, s.reps, s.bodyweight)}</T>
                  {kinds ? (
                    <T size="small" bold tone="accent" style={styles.record}>{`PR: ${kinds.map((k) => RECORD_LABEL[k]).join(', ')}`}</T>
                  ) : null}
                </Pressable>
                {selected === s.id ? (
                  <Button
                    label="Delete this set"
                    kind="danger"
                    onPress={async () => {
                      await deleteSet(db, s.id);
                      if (active) await stopBell().catch(() => undefined);
                      setSelected(null);
                      await reload();
                    }}
                  />
                ) : null}
              </View>
            );
          })}
        </Card>
      ))}

      {deleting ? (
        <Row>
          <Button label="Keep it" onPress={() => setDeleting(false)} style={styles.fill} />
          <Button
            label="Delete for good"
            kind="danger"
            style={styles.fill}
            onPress={async () => {
              await deleteWorkout(db, id);
              await stopBell().catch(() => undefined);
              router.back();
            }}
          />
        </Row>
      ) : (
        <Button label="Delete workout" kind="danger" onPress={() => setDeleting(true)} />
      )}
    </Screen>
  );
}

function KeepAwake() {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  return null;
}

const describeNext = (n: NextSet) => `${n.fresh ? `Next: ${n.name}` : n.name}, set ${n.set}${n.of ? ` of ${n.of}` : ''}`;

/** Counts down, and then up again to show how late it is. Without the bell, the open screen buzzes. */
function RestClock({ until, buzz }: { until: number; buzz: boolean }) {
  const [now, setNow] = useState(Date.now);
  const shown = useIsFocused();
  // Nobody sees it tick while another screen is on top.
  useEffect(() => {
    if (!shown) return;
    const tick = () => setNow(Date.now());
    const catchUp = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(catchUp);
      clearInterval(timer);
    };
  }, [shown]);
  useEffect(() => {
    const left = until - Date.now();
    const ring = buzz && left > 0 ? setTimeout(() => Vibration.vibrate([0, 300, 150, 300]), left) : undefined;
    return () => clearTimeout(ring);
  }, [until, buzz]);
  const left = Math.ceil((until - now) / 1000);
  return (
    <View>
      <T bold tone="onAccent">{left > 0 ? 'Rest' : 'Go. Rest ended'}</T>
      <T size="hero" tone="onAccent" maxFontSizeMultiplier={1.15} style={styles.clock}>{formatPace(Math.abs(left) / 60)}</T>
    </View>
  );
}

function SetForm({ exercise, previous, next, first, onSave, onChangeExercise, onSwap, onGuide }: {
  exercise: Picked;
  previous?: WorkoutSet;
  /** What the plan says for this set, if it says something. */
  next: NextSet | null;
  /** No set of it yet in this workout. */
  first: boolean;
  onSave: (weightKg: number, reps: number) => Promise<void>;
  onChangeExercise: () => void;
  /** Missing for exercises the library doesn't know. */
  onSwap?: () => void;
  onGuide?: () => void;
}) {
  const start = next?.goal ?? previous;
  const onBar = byName(exercise.name)?.gear.includes('barbell') ?? false;
  const [weight, setWeight] = useState(start ? trim(start.weight_kg, 2) : exercise.bodyweight ? '0' : '20');
  const [reps, setReps] = useState(start ? String(start.reps) : '8');
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const kg = parseInRange(weight, 0, 1000);
    const count = parseInRange(reps, 1, 1000);
    if (kg === null) return setProblem('Weight should be a number from 0 to 1000.');
    if (count === null || !Number.isInteger(count)) return setProblem('Reps should be a whole number, 1 or more.');
    setProblem(null);
    setSaving(true);
    try {
      await onSave(kg, count);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Row style={styles.between}>
        <View style={styles.fill}>
          <T size="title">{exercise.name}</T>
          {first && previous ? <T size="small" tone="quiet">{`Last time ${describeSet(previous.weight_kg, previous.reps, previous.bodyweight)}`}</T> : null}
        </View>
        {onGuide ? <Button label="How to" onPress={onGuide} /> : null}
        <Button label="Change" onPress={onChangeExercise} />
      </Row>
      <Stepper label={exercise.bodyweight ? 'Added weight' : 'Weight'} unit="kg" value={weight} onChange={setWeight} step={2.5} />
      {onBar ? <BarLoad kg={parseInRange(weight, 0, 1000)} /> : null}
      {onBar && first ? <WarmUp kg={parseInRange(weight, 0, 1000)} /> : null}
      <Stepper label="Reps" value={reps} onChange={setReps} step={1} />
      {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
      <Row>
        {onSwap ? <Button label="Can’t do it" onPress={onSwap} style={styles.saveSet} /> : null}
        <Button label="Save set" kind="main" disabled={saving} onPress={save} style={[styles.saveSet, styles.fill]} />
      </Row>
    </>
  );
}

function FinishForm({ minutes: before, effort: guess, done, onSave, onCancel }: {
  /** Counts to the last set, so forgetting to press Finish doesn't add hours. */
  minutes: number;
  effort: Effort;
  /** It was finished before, and only gets corrected. */
  done: boolean;
  onSave: (minutes: number, effort: Effort) => Promise<void>;
  onCancel: () => void;
}) {
  const [minutes, setMinutes] = useState(String(Math.max(1, Math.round(before))));
  const [effort, setEffort] = useState<Effort>(guess);
  const [problem, setProblem] = useState(false);
  return (
    <Card>
      <T size="heading">{done ? 'Time and effort' : 'Finish workout'}</T>
      <Field label="Time" unit="minutes" value={minutes} onChange={setMinutes} />
      <Choice label="How hard was it?" options={EFFORTS} value={effort} onChange={setEffort} />
      {problem ? <T tone="danger">Time should be from 1 to 1440 minutes.</T> : null}
      <Row>
        <Button label={done ? 'Leave it' : 'Keep training'} onPress={onCancel} style={styles.fill} />
        <Button
          label={done ? 'Save' : 'Save workout'}
          kind="main"
          style={styles.fill}
          onPress={async () => {
            const time = parseInRange(minutes, 1, 1440);
            if (time === null) return setProblem(true);
            await onSave(time, effort);
          }}
        />
      </Row>
    </Card>
  );
}

function ExercisePicker({ exercises, onPick, onAdd, onCancel }: {
  exercises: Exercise[];
  onPick: (e: Picked) => void;
  onAdd: (name: string, bodyweight: boolean) => Promise<void>;
  onCancel?: () => void;
}) {
  const [search, setSearch] = useState('');
  const wanted = search.trim().toLowerCase();
  const found = exercises.filter((e) => e.name.toLowerCase().includes(wanted));
  // Exercises from the library that were never logged before.
  const known = new Set(exercises.map((e) => e.name.toLowerCase()));
  const fresh = (wanted.length < 2 ? [] : searchLibrary(wanted, LIBRARY.filter((e) => toDrill(e).log && !known.has(toDrill(e).log!.name.toLowerCase())))).slice(0, 8);
  const add = (e: Guide) => onAdd(toDrill(e).log!.name, e.bodyweight);
  const isNew = wanted !== '' && !exercises.some((e) => e.name.toLowerCase() === wanted);
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Pick an exercise' }} />
      <Field label="Search, or type a new one" numeric={false} value={search} onChange={setSearch} />
      {fresh.length > 0 ? (
        <Card>
          <T size="small" tone="quiet">From the library</T>
          {fresh.map((e) => <ExerciseRow key={e.id} exercise={e} onPress={() => add(e)} />)}
        </Card>
      ) : null}
      {isNew ? (
        <Card>
          <T>{`Add “${search.trim()}”`}</T>
          <Row>
            <Button label="With weights" kind="main" onPress={() => onAdd(search, false)} style={styles.fill} />
            <Button label="Bodyweight" onPress={() => onAdd(search, true)} style={styles.fill} />
          </Row>
        </Card>
      ) : null}
      {found.length > 0 ? (
        <Card style={styles.list}>
          {found.map((e, i) => (
            <Pressable
              key={e.id}
              accessibilityRole="button"
              onPress={() => onPick(e)}
              style={[styles.option, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
              <T>{e.name}</T>
            </Pressable>
          ))}
        </Card>
      ) : null}
      {onCancel ? <Button label="Back to workout" onPress={onCancel} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  between: { justifyContent: 'space-between' },
  rest: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  clock: { fontSize: 104, lineHeight: 116 },
  score: { fontSize: 28 },
  sets: { gap: 4 },
  set: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  number: { width: 28, height: 28, lineHeight: 28, borderRadius: 14, textAlign: 'center', backgroundColor: colors.field, overflow: 'hidden' },
  record: { flex: 1, textAlign: 'right' },
  saveSet: { minHeight: 56 },
  list: { paddingVertical: 4, gap: 0 },
  option: { minHeight: 52, justifyContent: 'center' },
});

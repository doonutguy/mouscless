import { useKeepAwake } from 'expo-keep-awake';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { describeSet, EFFORTS, KIND_LABEL, RECORD_LABEL } from '@/components/labels';
import { LiveHeart } from '@/components/live-heart';
import { colors } from '@/components/theme';
import { HeartBetween } from '@/components/track-numbers';
import { Button, Card, Choice, Field, Row, Screen, Stepper, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import type { Effort } from '@/lib/calories';
import { formatDay } from '@/lib/dates';
import {
  addExercise,
  addSet,
  deleteSet,
  deleteWorkout,
  finishWorkout,
  getWorkout,
  listExercises,
  listSets,
  type Db,
  type Exercise,
  type WorkoutSet,
} from '@/lib/db';
import { formatPace, parseInRange, trim } from '@/lib/numbers';
import { findRecords } from '@/lib/records';

export default function WorkoutScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const load = useCallback(
    async (d: Db) => {
      const [workout, sets, exercises] = await Promise.all([getWorkout(d, id), listSets(d), listExercises(d)]);
      return { workout, sets, exercises, recordSets: findRecords(sets).recordSets };
    },
    [id],
  );
  const { db, data, reload } = useLoad(load);
  const router = useRouter();
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [picking, setPicking] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (!data?.workout) return <Screen>{null}</Screen>;
  const { workout, sets, exercises, recordSets } = data;
  const mine = sets.filter((s) => s.workout_id === id);
  const active = workout.minutes === null;
  const current = exercise ?? exercises.find((e) => e.id === mine.at(-1)?.exercise_id) ?? null;

  const groups = new Map<number, WorkoutSet[]>();
  for (const s of mine) groups.set(s.exercise_id, [...(groups.get(s.exercise_id) ?? []), s]);

  const pick = (e: Exercise) => {
    setExercise(e);
    setPicking(false);
  };

  if (active && (picking || !current)) {
    return (
      <ExercisePicker
        exercises={exercises}
        onPick={pick}
        onAdd={async (name, bodyweight) => {
          pick(await addExercise(db, name, bodyweight));
          await reload();
        }}
        onCancel={current ? () => setPicking(false) : undefined}
      />
    );
  }

  const last = mine.at(-1);
  const footer =
    active && !finishing && current ? (
      <SetForm
        // A new exercise gets a fresh form, filled from the last time it was done.
        key={current.id}
        exercise={current}
        previous={sets.filter((s) => s.exercise_id === current.id).at(-1)}
        onChangeExercise={() => setPicking(true)}
        onSave={async (weight_kg, reps) => {
          await addSet(db, { workout_id: id, exercise_id: current.id, weight_kg, reps }, Date.now());
          await reload();
        }}
      />
    ) : undefined;

  return (
    <Screen footer={footer}>
      <Stack.Screen options={{ title: KIND_LABEL[workout.kind] }} />
      {active ? <KeepAwake /> : null}
      {active ? <LiveHeart record /> : null}
      {active && last ? (
        <Card bright style={styles.rest}>
          <RestClock since={last.logged_at} />
          {finishing ? null : <Button label="Finish" icon="check" onPress={() => setFinishing(true)} />}
        </Card>
      ) : (
        <T tone="quiet">{active ? 'Save your first set below.' : formatDay(workout.day)}</T>
      )}

      {finishing ? (
        <FinishForm
          startedAt={workout.started_at}
          endedAt={last?.logged_at ?? workout.started_at}
          onCancel={() => setFinishing(false)}
          onSave={async (minutes, effort) => {
            await finishWorkout(db, id, minutes, effort);
            router.back();
          }}
        />
      ) : null}

      {!active ? (
        <T>{`${trim(workout.minutes!, 0)} minutes, ${EFFORTS.find((e) => e.value === workout.effort)!.label.toLowerCase()}`}</T>
      ) : null}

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

function RestClock({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <View>
      <T bold tone="onAccent">Resting for</T>
      <T size="hero" tone="onAccent" maxFontSizeMultiplier={1.15} style={styles.clock}>{formatPace(Math.max(0, now - since) / 60_000)}</T>
    </View>
  );
}

function SetForm({ exercise, previous, onSave, onChangeExercise }: {
  exercise: Exercise;
  previous?: WorkoutSet;
  onSave: (weightKg: number, reps: number) => Promise<void>;
  onChangeExercise: () => void;
}) {
  const [weight, setWeight] = useState(previous ? trim(previous.weight_kg, 2) : exercise.bodyweight ? '0' : '20');
  const [reps, setReps] = useState(previous ? String(previous.reps) : '8');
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
        <T size="title" style={styles.fill}>{exercise.name}</T>
        <Button label="Change" onPress={onChangeExercise} />
      </Row>
      <Stepper label={exercise.bodyweight ? 'Added weight' : 'Weight'} unit="kg" value={weight} onChange={setWeight} step={2.5} />
      <Stepper label="Reps" value={reps} onChange={setReps} step={1} />
      {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
      <Button label="Save set" kind="main" disabled={saving} onPress={save} style={styles.saveSet} />
    </>
  );
}

function FinishForm({ startedAt, endedAt, onSave, onCancel }: {
  startedAt: number;
  endedAt: number;
  onSave: (minutes: number, effort: Effort) => Promise<void>;
  onCancel: () => void;
}) {
  // Counts to the last set, so forgetting to press Finish doesn't add hours.
  const [minutes, setMinutes] = useState(String(Math.max(1, Math.round((endedAt - startedAt) / 60_000))));
  const [effort, setEffort] = useState<Effort>('moderate');
  const [problem, setProblem] = useState(false);
  return (
    <Card>
      <T size="heading">Finish workout</T>
      <Field label="Time" unit="minutes" value={minutes} onChange={setMinutes} />
      <Choice label="How hard was it?" options={EFFORTS} value={effort} onChange={setEffort} />
      {problem ? <T tone="danger">Time should be from 1 to 1440 minutes.</T> : null}
      <Row>
        <Button label="Keep training" onPress={onCancel} style={styles.fill} />
        <Button
          label="Save workout"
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
  onPick: (e: Exercise) => void;
  onAdd: (name: string, bodyweight: boolean) => Promise<void>;
  onCancel?: () => void;
}) {
  const [search, setSearch] = useState('');
  const wanted = search.trim().toLowerCase();
  const found = exercises.filter((e) => e.name.toLowerCase().includes(wanted));
  const isNew = wanted !== '' && !exercises.some((e) => e.name.toLowerCase() === wanted);
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Pick an exercise' }} />
      <Field label="Search, or type a new one" numeric={false} value={search} onChange={setSearch} />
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

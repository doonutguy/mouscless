import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet } from 'react-native';

import { EFFORTS, KIND_LABEL } from '@/components/labels';
import { TrackDetails } from '@/components/track-numbers';
import { Button, Card, Choice, DayPicker, Field, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import type { Effort } from '@/lib/calories';
import { formatDay, today, type Day } from '@/lib/dates';
import { addActivity, deleteActivity, listActivities, type ActivityKind, type Db } from '@/lib/db';
import type { SessionKey } from '@/lib/drills';
import { formatPace, parseInRange, trim } from '@/lib/numbers';
import { tickSession } from '@/lib/predator-db';

/** With an id this shows a saved activity. With a kind it adds a new one. */
export default function ActivityScreen() {
  const { id, kind, session, day } = useLocalSearchParams<{
    id?: string;
    kind?: ActivityKind;
    /** The planned session this completes, with its day. */
    session?: SessionKey;
    day?: Day;
  }>();
  return id ? <Saved id={Number(id)} /> : <Add kind={kind ?? 'other'} session={session} plannedDay={day} />;
}

function Add({ kind, session, plannedDay }: { kind: ActivityKind; session?: SessionKey; plannedDay?: Day }) {
  const router = useRouter();
  const { db } = useLoad(noLoad);
  const [day, setDay] = useState(plannedDay ?? today());
  const [minutes, setMinutes] = useState('');
  const [distance, setDistance] = useState('');
  const [effort, setEffort] = useState<Effort>('moderate');
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const swim = kind === 'swim';
  const hasDistance = swim || kind === 'run';

  const save = async () => {
    const time = parseInRange(minutes, 1, 1440);
    if (time === null) return setProblem('Type how many minutes it took.');
    const typed = distance.trim() ? parseInRange(distance, swim ? 25 : 0.1, swim ? 50_000 : 300) : null;
    if (distance.trim() && typed === null) {
      return setProblem(swim ? 'Distance should be 25 to 50,000 metres.' : 'Distance should be 0.1 to 300 km.');
    }
    setSaving(true);
    try {
      const id = await addActivity(db, {
        day,
        kind,
        minutes: time,
        effort,
        distance_km: typed === null ? null : swim ? typed / 1000 : typed,
      });
      if (session) await tickSession(db, plannedDay ?? day, session, { activity_id: id });
      router.back();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen footer={<Button label="Save" kind="main" disabled={saving} onPress={save} />}>
      <Stack.Screen options={{ title: KIND_LABEL[kind] }} />
      {swim || kind === 'climb' ? null : (
        <Button label="Track with GPS" icon="gps" onPress={() => router.replace({ pathname: '/track', params: { kind } })} />
      )}
      <Card>
        <DayPicker day={day} onChange={setDay} />
        <Row>
          <Field label="Time" unit="minutes" value={minutes} onChange={setMinutes} style={styles.fill} />
          {hasDistance ? (
            <Field label="Distance" unit={swim ? 'metres' : 'km'} placeholder="Optional" value={distance} onChange={setDistance} style={styles.fill} />
          ) : null}
        </Row>
        <Choice label="How hard was it?" options={EFFORTS} value={effort} onChange={setEffort} />
        {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
      </Card>
    </Screen>
  );
}

const noLoad = async () => null;

function Saved({ id }: { id: number }) {
  const router = useRouter();
  const load = useCallback(async (d: Db) => (await listActivities(d)).find((a) => a.id === id) ?? null, [id]);
  const { db, data } = useLoad(load);
  const [sure, setSure] = useState(false);
  if (!data) return <Screen>{null}</Screen>;
  const pace = data.distance_km ? data.minutes / data.distance_km : null;
  return (
    <Screen>
      <Stack.Screen options={{ title: KIND_LABEL[data.kind] }} />
      <Card>
        <T size="heading">{formatDay(data.day)}</T>
        <T>{`${trim(data.minutes)} minutes, ${EFFORTS.find((e) => e.value === data.effort)!.label.toLowerCase()}`}</T>
        {data.distance_km && pace ? (
          <T>
            {data.kind === 'swim'
              ? `${trim(data.distance_km * 1000, 0)} m, ${formatPace(pace / 10)} per 100 m`
              : `${trim(data.distance_km, 2)} km, ${formatPace(pace)} per km`}
          </T>
        ) : null}
        {sure ? (
          <Row>
            <Button label="Keep it" onPress={() => setSure(false)} style={styles.fill} />
            <Button
              label="Delete for good"
              kind="danger"
              style={styles.fill}
              onPress={async () => {
                await deleteActivity(db, id);
                router.back();
              }}
            />
          </Row>
        ) : (
          <Button label="Delete" kind="danger" onPress={() => setSure(true)} />
        )}
      </Card>
      <TrackDetails activityId={id} />
    </Screen>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

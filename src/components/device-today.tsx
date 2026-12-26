import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAfterSync } from '@/devices/sync';
import type { Effort } from '@/lib/calories';
import { addDays, dayOf, formatDay, today } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { addSessionToDiary, getOpenTrack, getSensor, listDeviceDays, listNewSessions, skipSession, type FoundSession } from '@/lib/device-db';
import { appName } from '@/lib/health-map';
import { trim } from '@/lib/numbers';

import { Sparkline } from './gauges';
import { KindTile } from './icon';
import { EFFORTS, kcal, KIND_LABEL } from './labels';
import { colors } from './theme';
import { Button, Card, Row, Stat, T } from './ui';
import { useLoad } from './use-load';

const load = async (db: Db) => {
  const [days, found, sensor, recording] = await Promise.all([
    listDeviceDays(db, addDays(today(), -6)),
    listNewSessions(db),
    getSensor(db),
    getOpenTrack(db),
  ]);
  return { days, found, sensor, recording };
};

/** What the watch and phone measured, on the Today screen. `onAdded` runs when a watch workout joins the diary. */
export function DeviceToday({ onAdded }: { onAdded: () => Promise<void> }) {
  const router = useRouter();
  const { db, data, reload } = useLoad(load);
  useAfterSync(useCallback(() => void reload(), [reload]));
  if (!data) return null;
  const { days, found, sensor, recording } = data;
  const now = days.find((d) => d.day === today());
  const steps = days.flatMap((d) => (d.steps === null ? [] : [d.steps]));
  return (
    <>
      {recording ? <Button label="Back to your recording" icon="play" kind="main" onPress={() => router.push('/track')} /> : null}
      {found.map((s) => (
        <Found
          key={s.uid}
          session={s}
          onAdd={async (effort) => {
            await addSessionToDiary(db, s, effort);
            await Promise.all([reload(), onAdded()]);
          }}
          onSkip={async () => {
            await skipSession(db, s.uid);
            await reload();
          }}
        />
      ))}
      {now ? (
        <Card>
          <Row style={styles.top}>
            <Stat label="Steps" value={now.steps === null ? '–' : kcal(now.steps)} style={styles.fill} />
            <Stat label="Last night" value={now.sleep_minutes === null ? '–' : formatHours(now.sleep_minutes)} style={styles.fill} />
            <Stat label="Resting heart" value={now.resting_bpm === null ? '–' : trim(now.resting_bpm, 0)} style={styles.fill} />
          </Row>
          <Row>
            <T size="small" tone="quiet" style={styles.fill}>{`From ${[...new Set(now.sources.map(appName))].join(', ')}`}</T>
            {steps.length > 1 ? <Sparkline values={steps} color={colors.accent} /> : null}
          </Row>
        </Card>
      ) : null}
      {days.length === 0 && !sensor ? (
        <Button label="Connect a watch or sensor" icon="watch" onPress={() => router.push('/devices')} />
      ) : null}
    </>
  );
}

export const formatHours = (minutes: number) => `${Math.floor(minutes / 60)}h ${String(Math.round(minutes % 60)).padStart(2, '0')}`;

function Found({ session, onAdd, onSkip }: { session: FoundSession; onAdd: (effort: Effort) => Promise<void>; onSkip: () => Promise<void> }) {
  const details = [
    formatDay(dayOf(new Date(session.started_at))),
    `${trim(session.minutes, 0)} min`,
    session.distance_km ? `${trim(session.distance_km, 2)} km` : null,
    session.avg_bpm ? `heart ${session.avg_bpm}` : null,
  ];
  return (
    <Card>
      <Row>
        <KindTile kind={session.kind} />
        <View style={styles.fill}>
          <T bold>{`${KIND_LABEL[session.kind]} from ${appName(session.source)}`}</T>
          <T size="small" tone="quiet">{details.filter(Boolean).join(' · ')}</T>
        </View>
      </Row>
      <T>How hard was it? Tap to add it.</T>
      <Row>
        {EFFORTS.map((e) => (
          <Button key={e.value} label={e.label} onPress={() => onAdd(e.value)} style={styles.fill} />
        ))}
      </Row>
      <Button label="Leave it out" onPress={onSkip} />
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { alignItems: 'flex-start' },
});

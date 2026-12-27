import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';

import { formatHours } from '@/components/device-today';
import { kcal } from '@/components/labels';
import { LiveHeart } from '@/components/live-heart';
import { Button, Card, Row, Screen, Stat, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { connectHealth, getHealthStatus, latestWeight, openHealthSettings, type HealthStatus, type ScaleWeight } from '@/devices/health-connect';
import { findSensors, stopFinding, useHeart } from '@/devices/heart-rate';
import { syncDevices } from '@/devices/sync';
import { addDays, dayOf, formatDay, today } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { getSensor, listDeviceDays, setSensor, type Sensor } from '@/lib/device-db';
import { appName } from '@/lib/health-map';
import { trim } from '@/lib/numbers';

const load = async (db: Db) => {
  const health = await getHealthStatus().catch((): HealthStatus => 'missing');
  return {
    days: await listDeviceDays(db, addDays(today(), -29)),
    sensor: await getSensor(db),
    health,
    weight: health === 'on' ? await latestWeight().catch(() => null) : null,
  };
};

export default function Devices() {
  const { db, data, reload } = useLoad(load);
  if (!data) return <Screen>{null}</Screen>;
  return (
    <Screen>
      <T tone="quiet">Everything here works without internet, and these readings are never sent anywhere.</T>
      <HealthCard db={db} status={data.health} days={data.days} weight={data.weight} reload={reload} />
      <SensorCard db={db} sensor={data.sensor} reload={reload} />
      <Card>
        <T size="heading">GPS</T>
        <T>Your phone measures distance, pace and top speed by itself. Go to Train, pick Run, Soccer or Other, then Track with GPS.</T>
        <T tone="quiet">Xiaomi phones like to put apps to sleep to save battery, and that can cut a run in half. In the app settings, open Battery saver and pick No restrictions.</T>
        <Button label="Open app settings" onPress={() => Linking.openSettings()} />
      </Card>
    </Screen>
  );
}

function HealthCard({ db, status, days, weight, reload }: {
  db: Db;
  status: HealthStatus;
  days: Awaited<ReturnType<typeof listDeviceDays>>;
  weight: ScaleWeight;
  reload: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const latest = days.at(-1);
  const sources = [...new Set(days.flatMap((d) => d.sources).map(appName))];

  const act = async (task: () => Promise<string | null>) => {
    setBusy(true);
    try {
      setMessage(await task());
      await reload();
    } catch {
      setMessage('That did not work. Try again, or open Health Connect.');
    } finally {
      setBusy(false);
    }
  };
  const read = async () => ((await syncDevices(db, true)) ? null : 'Health Connect did not answer. The app tries again by itself.');

  return (
    <Card>
      <T size="heading">Watch, band and scale</T>
      {status === 'on' ? (
        <>
          {latest ? (
            <>
              <Row style={{ alignItems: 'flex-start' }}>
                <Stat label="Steps" value={latest.steps === null ? '–' : kcal(latest.steps)} style={{ flex: 1 }} />
                <Stat label="Sleep" value={latest.sleep_minutes === null ? '–' : formatHours(latest.sleep_minutes)} style={{ flex: 1 }} />
                <Stat label="Resting heart" value={latest.resting_bpm === null ? '–' : trim(latest.resting_bpm, 0)} style={{ flex: 1 }} />
              </Row>
              <T size="small" tone="quiet">{`${formatDay(latest.day)}. Read from ${sources.join(', ')}.`}</T>
            </>
          ) : null}
          {weight === 'blocked' ? (
            <T>Weight is switched off for this app. Open Health Connect and allow it to let your scale in.</T>
          ) : weight ? (
            <Stat label="Last weigh-in shared" value={trim(weight.kg)} unit="kg" note={`${formatDay(dayOf(new Date(weight.at)))}, from ${appName(weight.source)}`} />
          ) : (
            <T>No weight has come in yet. Step on your scale, open its own app, and turn on Health Connect there. If that app has no such switch, type your weight under Body.</T>
          )}
          <T tone="quiet">For a Xiaomi band or watch: open Mi Fitness and look for Health Connect in its profile settings.</T>
          <Row>
            <Button label="Read now" disabled={busy} onPress={() => act(read)} style={{ flex: 1 }} />
            <Button label="Health Connect" onPress={openHealthSettings} style={{ flex: 1 }} />
          </Row>
        </>
      ) : status === 'off' ? (
        <>
          <T>Android has a shared health box called Health Connect. Your watch, band or scale puts numbers in, and this app reads them: steps, sleep, heart rate, weight and workouts.</T>
          <Button
            label="Connect"
            kind="main"
            disabled={busy}
            onPress={() =>
              act(async () => {
                if ((await connectHealth()) !== 'on') return 'Nothing was allowed, so nothing is read. You can also allow it inside Health Connect.';
                return read();
              })
            }
          />
          <Button label="Open Health Connect" onPress={openHealthSettings} />
        </>
      ) : (
        <T>{status === 'outdated' ? 'Health Connect needs an update from the Play Store first.' : 'This phone has no Health Connect. It comes with Android 14 and newer.'}</T>
      )}
      {message ? <T size="small" accessibilityLiveRegion="polite">{message}</T> : null}
    </Card>
  );
}

function SensorCard({ db, sensor, reload }: { db: Db; sensor: Sensor | null; reload: () => Promise<void> }) {
  const { status, found, problem } = useHeart();
  const finding = status === 'finding';
  useEffect(() => () => void stopFinding(), []);
  const pick = useCallback(
    async (s: Sensor | null) => {
      await stopFinding();
      await setSensor(db, s);
      await reload();
    },
    [db, reload],
  );
  return (
    <Card>
      <T size="heading">Live heart rate</T>
      {sensor ? (
        <>
          <LiveHeart key={sensor.id} />
          <T tone="quiet">{`${sensor.name} connects by itself when you train. Your average shows up afterwards.`}</T>
          <Button label="Forget this sensor" onPress={() => pick(null)} />
        </>
      ) : (
        <>
          <T>For a chest strap or armband, or a watch that can share its heart rate over Bluetooth. Put it on first: most only wake up on skin.</T>
          {found.map((s) => <Button key={s.id} label={s.name} icon="heart" onPress={() => pick(s)} />)}
          {finding ? (
            <T tone="quiet" accessibilityLiveRegion="polite">{found.length > 0 ? 'Tap yours.' : 'Looking around…'}</T>
          ) : null}
          <Button label={finding ? 'Stop looking' : 'Find a sensor'} kind={finding ? 'plain' : 'main'} onPress={finding ? stopFinding : findSensors} />
          {problem ? <T size="small" accessibilityLiveRegion="polite">{problem}</T> : null}
        </>
      )}
    </Card>
  );
}

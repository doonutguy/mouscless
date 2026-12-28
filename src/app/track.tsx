import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { EFFORTS, KIND_LABEL } from '@/components/labels';
import { LiveHeart } from '@/components/live-heart';
import { RouteShape } from '@/components/route-shape';
import { PickRunMusic, RunMusic } from '@/components/run-music';
import { Splits } from '@/components/track-numbers';
import { Button, Card, Choice, Row, Screen, Stat, T, Tick } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { gpsProblem, isGpsOn, mayUseGps, startGps, stopGps, warmUpGps } from '@/devices/gps';
import { mayShowRun } from '@/devices/run-display';
import { wasForgotten } from '@/devices/track-task';
import { useVoice } from '@/devices/voice';
import type { Effort } from '@/lib/calories';
import type { Db } from '@/lib/db';
import {
  deleteTrack,
  elapsedMs,
  getOpenTrack,
  hasSavedTrack,
  listTrackPoints,
  pauseTrack,
  resumeTrack,
  saveTrack,
  startTrack,
  type OpenTrack,
} from '@/lib/device-db';
import { formatPace, trim } from '@/lib/numbers';
import { emptyTrack, extendTrack, type TrackKind } from '@/lib/track';

/** The line grows by a few metres a second. Drawing all of it that often is a waste. */
const DRAW_EVERY_MS = 10_000;

const load = async (db: Db) => ({
  open: await getOpenTrack(db),
  first: !(await hasSavedTrack(db)),
  allowed: await mayUseGps(),
  shown: mayShowRun(),
});

/** Records a run, a match or a ride with the phone's GPS. */
export default function TrackScreen() {
  const { kind = 'run' } = useLocalSearchParams<{ kind?: TrackKind }>();
  const { db, data, reload } = useLoad(load);
  if (!data) return <Screen>{null}</Screen>;
  if (data.open) return <Recording key={data.open.id} db={db} open={data.open} reload={reload} />;
  return <Ready db={db} kind={kind} allowed={data.allowed} first={data.first} shown={data.shown} reload={reload} />;
}

/** Before the start: wakes GPS up, so the first metres count too. */
function Ready({ db, kind, allowed, first, shown, reload }: { db: Db; kind: TrackKind; allowed: boolean; first: boolean; shown: boolean; reload: () => Promise<void> }) {
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [voice, setVoice] = useVoice('run');
  // Not while another screen, like the playlists, is on top.
  useFocusEffect(useCallback(() => (allowed ? warmUpGps(setReady) : undefined), [allowed]));

  const act = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      const wrong = await gpsProblem();
      setProblem(wrong);
      if (!wrong) await task();
      await reload();
    } catch (e) {
      const track = await getOpenTrack(db);
      if (track) await deleteTrack(db, track.id);
      setProblem(`GPS did not start. ${e instanceof Error ? e.message : ''}`);
    } finally {
      setBusy(false);
    }
  };
  const start = () =>
    act(async () => {
      await startTrack(db, kind, Date.now());
      await startGps();
    });

  return (
    <Screen
      footer={
        allowed ? (
          <Button label="Start" icon="play" kind="main" disabled={busy} onPress={start} />
        ) : (
          <Button label="Turn on GPS" icon="gps" kind="main" disabled={busy} onPress={() => act(async () => {})} />
        )
      }>
      <Stack.Screen options={{ title: KIND_LABEL[kind] }} />
      <Card>
        <T size="title" tone={ready ? 'accent' : 'text'} accessibilityLiveRegion="polite">
          {ready ? 'GPS is ready' : allowed ? 'Looking for satellites' : 'Track it with GPS'}
        </T>
        <T>
          {allowed && !ready
            ? 'Stand under open sky for a moment. You can start now, but the first metres may be missed.'
            : 'Your phone measures distance, pace and top speed. It works without internet, but needs open sky.'}
        </T>
        <T tone="quiet">You can lock the screen and put the phone away while you move. Wake it up to see distance, time and speed on the lock screen.</T>
      </Card>
      {first ? (
        <Card>
          <T size="heading">Do this once</T>
          <T>Xiaomi phones put apps to sleep to save battery, and that can cut a run in half. In the app settings, open Battery saver and pick No restrictions. Then open Notifications and allow the lock screen, to see your numbers there.</T>
          <Button label="Open app settings" onPress={() => Linking.openSettings()} />
        </Card>
      ) : !shown ? (
        <Card>
          <T>Your phone hides notifications from this app, so your lock screen stays empty during a run. You can allow them in the app settings.</T>
          <Button label="Open app settings" onPress={() => Linking.openSettings()} />
        </Card>
      ) : null}
      {kind === 'run' ? <Tick label="Say each kilometre out loud" on={voice === true} onPress={() => setVoice(!voice)} /> : null}
      {kind === 'run' ? <PickRunMusic /> : null}
      <LiveHeart />
      {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
    </Screen>
  );
}

function Recording({ db, open, reload }: { db: Db; open: OpenTrack; reload: () => Promise<void> }) {
  const router = useRouter();
  const [track, setTrack] = useState(emptyTrack);
  const [route, setRoute] = useState<[number, number][]>([]);
  const [now, setNow] = useState(Date.now);
  const [effort, setEffort] = useState<Effort>('moderate');
  const [throwing, setThrowing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const paused = open.resumed_at === null;

  // The GPS task saves readings on its own, also with the screen off. This
  // screen picks up whatever is new, so it catches up after being away.
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let working = emptyTrack();
    let after = 0;
    let drawnAt = 0;
    const tick = async () => {
      try {
        const points = await listTrackPoints(db, open.id, after);
        if (points.length > 0) {
          after = points[points.length - 1].at;
          working = extendTrack(working, points, open.kind);
        }
      } catch {
        // The next tick tries again.
      }
      if (stopped) return;
      const at = Date.now();
      setTrack(working);
      setNow(at);
      if (paused || at - drawnAt >= DRAW_EVERY_MS) {
        drawnAt = at;
        setRoute(working.route);
      }
      if (paused) return;
      if (wasForgotten(open.id)) await reload();
      if (stopped) return;
      timer = setTimeout(tick, 1000);
    };
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [db, open.id, open.kind, paused, reload]);

  // After a crash or a restart the clock still runs, but GPS may not.
  const revive = useCallback(async () => {
    if (!paused && !(await isGpsOn())) await startGps();
  }, [paused]);
  useEffect(() => {
    revive().catch(() => setProblem('GPS stopped. Pause and go on to restart it.'));
  }, [revive]);

  const act = async (task: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await task();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const pause = () =>
    act(async () => {
      await pauseTrack(db, open.id, Date.now());
      await stopGps();
      await reload();
    });
  const goOn = () =>
    act(async () => {
      await startGps();
      await resumeTrack(db, open.id, Date.now());
      await reload();
    });
  const save = () =>
    act(async () => {
      const all = extendTrack(emptyTrack(), await listTrackPoints(db, open.id, 0), open.kind);
      await saveTrack(db, open, all, effort, Date.now());
      router.dismissTo('/');
    });
  const discard = () =>
    act(async () => {
      await stopGps();
      await deleteTrack(db, open.id);
      router.back();
    });

  const ms = elapsedMs(open, now);
  const km = track.metres / 1000;
  const speed = track.last?.speed ?? 0;
  // One lost reading is normal between buildings. Ten seconds is not.
  const lost = !paused && (!track.last || now - track.last.at > 10_000);

  return (
    <Screen
      footer={
        paused ? (
          <Row>
            <Button label="Go on" icon="play" disabled={busy} onPress={goOn} style={styles.fill} />
            <Button label="Save" icon="check" kind="main" disabled={busy} onPress={save} style={styles.fill} />
          </Row>
        ) : (
          <Button label="Pause or finish" kind="main" disabled={busy} onPress={pause} style={styles.big} />
        )
      }>
      <Stack.Screen options={{ title: KIND_LABEL[open.kind] }} />
      <View>
        <T tone="quiet">{paused ? 'Paused' : lost ? 'Looking for satellites. Go under open sky.' : 'Recording'}</T>
        <T size="hero" maxFontSizeMultiplier={1.15} style={styles.distance}>
          {km.toFixed(2)}
          <T size="title" tone="quiet"> km</T>
        </T>
      </View>
      {paused && wasForgotten(open.id) ? (
        <T>You had not moved for 45 minutes, so the recording paused by itself to save your battery.</T>
      ) : null}
      {paused ? (
        <Card>
          <Choice label="How hard was it?" options={EFFORTS} value={effort} onChange={setEffort} />
          {throwing ? (
            <Row>
              <Button label="Keep it" onPress={() => setThrowing(false)} style={styles.fill} />
              <Button label="Delete for good" kind="danger" disabled={busy} onPress={discard} style={styles.fill} />
            </Row>
          ) : (
            <Button label="Throw away" kind="danger" onPress={() => setThrowing(true)} />
          )}
        </Card>
      ) : null}
      <Card>
        <Row style={styles.top}>
          <Stat label="Time" value={formatClock(ms)} style={styles.fill} />
          <Stat label="Average pace" value={km >= 0.05 ? formatPace(ms / 60_000 / km) : '–'} unit="/km" style={styles.fill} />
        </Row>
        <Row style={styles.top}>
          <Stat label="Speed now" value={paused || lost ? '–' : trim(speed * 3.6)} unit="km/h" style={styles.fill} />
          <Stat label="Top speed" value={track.topSpeed === null ? '–' : trim(track.topSpeed * 3.6)} unit="km/h" style={styles.fill} />
        </Row>
      </Card>
      {open.kind === 'run' && !paused ? <RunMusic trackId={open.id} /> : null}
      <LiveHeart record={!paused} />
      {route.length > 1 || track.splits.length > 0 ? (
        <Card>
          <RouteShape route={route} />
          <Splits splits={track.splits} />
        </Card>
      ) : null}
      {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
    </Screen>
  );
}

/** 1:02:33, or 02:33 under an hour. */
function formatClock(ms: number): string {
  const s = Math.floor(ms / 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(s / 3600);
  return `${hours > 0 ? `${hours}:` : ''}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  big: { minHeight: 64 },
  top: { alignItems: 'flex-start' },
  distance: { fontSize: 108, lineHeight: 118 },
});

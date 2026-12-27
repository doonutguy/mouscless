import { useKeepAwake } from 'expo-keep-awake';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, Vibration, View } from 'react-native';

import { Figure } from '@/components/figure';
import { Bar, Button, Card, Row, Screen, T, Tick } from '@/components/ui';
import { colors } from '@/components/theme';
import { useLoad } from '@/components/use-load';
import { hush, say, useVoice } from '@/devices/voice';
import { today } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { isSession, SESSIONS, type Drill } from '@/lib/drills';
import { minutesOf, sayStep, stepsOf, type Step } from '@/lib/follow';
import { EXERCISES } from '@/lib/library/index';
import { listSwaps } from '@/lib/library/swap-db';
import { formatPace } from '@/lib/numbers';
import { loadPlanDay, tickSession } from '@/lib/predator-db';
import { sessionToday } from '@/lib/session-today';

/** Plays a routine step by step, so the phone can lie on the floor. */
export default function FollowScreen() {
  const { key, day = today() } = useLocalSearchParams<{ key: string; day?: string }>();
  const load = useCallback(
    async (d: Db): Promise<Drill[]> => {
      if (!isSession(key) || SESSIONS[key].saveAs !== null) return [];
      return sessionToday(key, day, await loadPlanDay(d, day), await listSwaps(d, day, key)).built.drills;
    },
    [day, key],
  );
  const { db, data } = useLoad(load);
  // Coming back to the app loads the list again. A routine that is going on keeps the one it began with.
  const [drills, setDrills] = useState<Drill[] | null>(null);
  if (data && !drills) setDrills(data);
  const steps = useMemo(() => stepsOf(drills ?? []), [drills]);
  if (!drills || !isSession(key)) return <Screen>{null}</Screen>;
  return (
    <>
      <Stack.Screen options={{ title: SESSIONS[key].name }} />
      {steps.length === 0 ? (
        <Screen><T bold>There is nothing to play here today. Go back to see why.</T></Screen>
      ) : (
        <Player steps={steps} onDone={() => tickSession(db, day, key)} />
      )}
    </>
  );
}

function Player({ steps, onDone }: { steps: Step[]; onDone: () => Promise<void> }) {
  const router = useRouter();
  const [at, setAt] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const [voice, setVoice] = useVoice('follow');
  const done = useRef(onDone);
  const step = at === null ? null : steps[at];
  const finished = at !== null && at >= steps.length;

  const go = (to: number) => {
    const next = steps[Math.max(0, to)];
    setAt(Math.max(0, to));
    if (next) {
      setLeft(next.seconds);
      setRunning(true);
      if (voice) say(sayStep(next));
      return;
    }
    setRunning(false);
    if (voice) say('Done. Well done.');
    done.current().catch(() => undefined);
  };
  const advance = useRef(go);
  useEffect(() => {
    advance.current = go;
  });

  useEffect(() => {
    if (!running || at === null) return;
    const timer = setTimeout(() => {
      if (left <= 1) {
        Vibration.vibrate(300);
        advance.current(at + 1);
      } else {
        if (left <= 4) Vibration.vibrate(60);
        setLeft(left - 1);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [running, at, left]);

  // Leaving the app or the screen stops the clock and the voice.
  useFocusEffect(useCallback(() => {
    const listener = AppState.addEventListener('change', (s) => {
      if (s !== 'background') return;
      setRunning(false);
      hush();
    });
    return () => {
      listener.remove();
      setRunning(false);
      hush();
    };
  }, []));

  if (at === null) {
    return (
      <Screen footer={<Button label="Play" icon="play" kind="main" onPress={() => go(0)} />}>
        <Card>
          <T size="title">{`About ${minutesOf(steps)} minutes`}</T>
          <T>Put the phone where you can see or hear it. It counts, says what comes next, and ticks the routine off at the end.</T>
          <Tick label="Say it out loud" on={voice === true} onPress={() => setVoice(!voice)} />
        </Card>
        <T tone="quiet">{[...new Set(steps.map((s) => s.drill.name))].join(', ')}</T>
      </Screen>
    );
  }
  if (finished || !step) {
    return (
      <Screen footer={<Button label="Close" icon="check" kind="main" onPress={() => router.back()} />}>
        <Card bright>
          <T size="page" tone="onAccent">Done</T>
          <T bold tone="onAccent">It is ticked off for today.</T>
        </Card>
      </Screen>
    );
  }
  const move = EXERCISES[step.drill.id]?.move;
  const working = step.kind === 'work';
  const line = [step.side, step.reps ? `${step.reps} reps` : null, step.sets > 1 ? `Set ${step.set} of ${step.sets}` : null].filter(Boolean).join(' · ');
  return (
    <Screen
      footer={
        <Row>
          <Button label="" icon="back" accessibilityLabel="Step before" onPress={() => go(at - 1)} />
          <Button
            label={running ? 'Pause' : 'Go on'}
            icon={running ? undefined : 'play'}
            kind="main"
            style={styles.fill}
            onPress={() => {
              if (running) hush();
              setRunning(!running);
            }}
          />
          <Button label="" icon="next" accessibilityLabel="Next step" onPress={() => go(at + 1)} />
        </Row>
      }>
      {running ? <Awake /> : null}
      <Bar share={at / steps.length} color={colors.accent} ticks={40} />
      <Card bright={working}>
        <T bold tone={working ? 'onAccent' : 'quiet'}>{working ? 'Go' : step.kind === 'rest' ? (step.seconds < 10 ? 'Switch' : 'Rest') : 'Get ready'}</T>
        <T size="hero" tone={working ? 'onAccent' : 'text'} maxFontSizeMultiplier={1.15} style={styles.clock}>{formatPace(left / 60)}</T>
        <T size="title" tone={working ? 'onAccent' : 'text'}>{step.drill.name}</T>
        {line ? <T bold tone={working ? 'onAccent' : 'quiet'}>{line}</T> : null}
      </Card>
      {move ? <Card><Figure key={move} id={move} name={step.drill.name} height={180} /></Card> : null}
      <T>{step.drill.how}</T>
      <T size="small" tone="quiet">Need longer? Tap Pause. Stop at any sharp pain.</T>
      <Tick label="Say it out loud" on={voice === true} onPress={() => setVoice(!voice)} />
    </Screen>
  );
}

function Awake() {
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  return null;
}

const styles = StyleSheet.create({ fill: { flex: 1 }, clock: { fontSize: 120, lineHeight: 130 } });

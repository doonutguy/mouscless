import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DiaryRow } from '@/components/diary-row';
import { DayBars } from '@/components/gauges';
import { Icon, KindTile } from '@/components/icon';
import { HoldCard } from '@/components/hold-card';
import { PlanCard } from '@/components/plan-card';
import { colors, KIND_COLOR } from '@/components/theme';
import { Button, Card, PageTitle, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { minutesByDay } from '@/components/week';
import { formatDay, today, weekOf } from '@/lib/dates';
import { getOpenWorkout, listDiary, listDiarySince, startWorkout, type Db, type DiaryEntry } from '@/lib/db';
import { trim } from '@/lib/numbers';
import { adaptPlan, loadPlanDay } from '@/lib/predator-db';

const PAGE = 30;
const SPORTS = [
  { kind: 'swim', label: 'Swim' },
  { kind: 'run', label: 'Run' },
  { kind: 'climb', label: 'Climb' },
  { kind: 'soccer', label: 'Soccer' },
  { kind: 'other', label: 'Other' },
] as const;

export default function Train() {
  const router = useRouter();
  const [limit, setLimit] = useState(PAGE);
  const load = useCallback(
    async (d: Db) => {
      const day = today();
      const week = weekOf(day);
      await adaptPlan(d);
      const [entries, open, recent, plan] = await Promise.all([
        listDiary(d, limit),
        getOpenWorkout(d),
        listDiarySince(d, week[0]),
        loadPlanDay(d, day),
      ]);
      return { day, entries, open, plan, week: minutesByDay(week, recent) };
    },
    [limit],
  );
  const { db, data } = useLoad(load);
  const [starting, setStarting] = useState(false);

  const start = async (kind: 'gym' | 'home') => {
    setStarting(true);
    try {
      const id = await startWorkout(db, kind, today(), Date.now());
      router.push({ pathname: '/workout/[id]', params: { id } });
    } finally {
      setStarting(false);
    }
  };

  const days = new Map<string, DiaryEntry[]>();
  for (const e of data?.entries ?? []) days.set(e.day, [...(days.get(e.day) ?? []), e]);
  const minutes = data?.week.reduce((sum, d) => sum + d.minutes, 0) ?? 0;
  const open = data?.open;

  return (
    <Screen top>
      <PageTitle title="Train" />
      {data?.plan.hold ? <HoldCard hold={data.plan.hold} /> : null}
      {data ? <PlanCard data={data.plan} day={data.day} /> : null}
      {open ? (
        <Start
          bright
          kind={open.kind}
          label="Continue workout"
          onPress={() => router.push({ pathname: '/workout/[id]', params: { id: open.id } })}
        />
      ) : (
        <Row>
          <Start bright kind="gym" label="Start gym" disabled={!data || starting} onPress={() => start('gym')} />
          <Start kind="home" label="Start home" disabled={!data || starting} onPress={() => start('home')} />
        </Row>
      )}
      <Row style={styles.sports}>
        {SPORTS.map(({ kind, label }) => (
          <Pressable
            key={kind}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/activity', params: { kind } })}
            style={({ pressed }) => [styles.sport, pressed && { backgroundColor: colors.field }]}>
            <KindTile kind={kind} />
            <T size="small" bold maxFontSizeMultiplier={1.15}>{label}</T>
          </Pressable>
        ))}
      </Row>

      <Row>
        <Button label="Exercise library" icon="gym" style={styles.half} onPress={() => router.push('/library')} />
        <Button label="Ask the coach" style={styles.half} onPress={() => router.push('/coach')} />
      </Row>
      <Button label="Study" icon="study" onPress={() => router.push('/study')} />

      {data && minutes > 0 ? (
        <Card>
          <View>
            <T tone="quiet">This week</T>
            <T size="hero" maxFontSizeMultiplier={1.15}>
              {trim(minutes, 0)}
              <T size="title" tone="quiet"> min</T>
            </T>
          </View>
          <View>
            <DayBars days={data.week} height={110} width={32} />
            <Row style={styles.names}>
              {data.week.map((d) => (
                <T key={d.day} size="small" tone="quiet" maxFontSizeMultiplier={1} style={styles.name}>{d.name}</T>
              ))}
            </Row>
          </View>
        </Card>
      ) : null}

      {data && data.entries.length === 0 ? (
        <T tone="quiet">Your training history will show up here.</T>
      ) : null}
      {[...days].map(([day, entries]) => (
        <View key={day} style={styles.day}>
          <T size="heading">{formatDay(day)}</T>
          {entries.map((e) => <DiaryRow key={`${e.source}${e.id}`} entry={e} />)}
        </View>
      ))}
      {data && data.entries.length === limit ? (
        <Button label="Show older" onPress={() => setLimit(limit + PAGE)} />
      ) : null}
    </Screen>
  );
}

/** A big card that starts or continues a workout. */
function Start({ kind, label, bright = false, disabled, onPress }: {
  kind: 'gym' | 'home';
  label: string;
  bright?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const ink = bright ? colors.onAccent : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.start, bright && { backgroundColor: colors.accent }, { opacity: pressed ? 0.85 : 1 }]}>
      <Icon name={kind} color={bright ? ink : KIND_COLOR[kind]} size={44} />
      <Row style={styles.startLine}>
        <T size="title" numberOfLines={1} adjustsFontSizeToFit style={[styles.startLabel, { color: ink }]}>{label}</T>
        <Icon name="play" color={ink} />
      </Row>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  start: {
    flex: 1,
    height: 136,
    padding: 16,
    justifyContent: 'space-between',
    borderRadius: 20,
    backgroundColor: colors.card,
  },
  half: { flexGrow: 1 },
  startLabel: { flex: 1, fontSize: 27, textTransform: 'uppercase' },
  startLine: { justifyContent: 'space-between', gap: 4 },
  sports: { gap: 8 },
  sport: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 20,
    backgroundColor: colors.card,
  },
  names: { justifyContent: 'space-between', gap: 0, marginTop: 6 },
  name: { width: 32, textAlign: 'center' },
  day: { gap: 10, marginTop: 8 },
});

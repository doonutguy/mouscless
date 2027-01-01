import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ClosedWorkout, closeOldWorkout } from '@/components/closed-workout';
import { DayGrid } from '@/components/day-grid';
import { DiaryRow } from '@/components/diary-row';
import { DayBars } from '@/components/gauges';
import { Icon, KindTile } from '@/components/icon';
import { HoldCard } from '@/components/hold-card';
import { PlanCard } from '@/components/plan-card';
import { colors, KIND_COLOR } from '@/components/theme';
import { Button, Card, PageTitle, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { minutesByDay } from '@/components/week';
import { countDays } from '@/lib/consistency';
import { formatDay, today, weekOf } from '@/lib/dates';
import { getOpenWorkout, listDiary, listDiarySince, startWorkout, type Db, type DiaryEntry } from '@/lib/db';
import { trim } from '@/lib/numbers';
import { adaptPlan, loadPlanDay } from '@/lib/predator-db';
import { loadCalendar } from '@/lib/progress-db';
import { listRepeatable, repeatWorkout, type Repeatable } from '@/lib/workout-db';

const PAGE = 30;
/** Weeks in the small calendar. */
const WEEKS = 13;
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
      const closed = await closeOldWorkout(d);
      await adaptPlan(d);
      const [entries, open, recent, plan, again, calendar] = await Promise.all([
        listDiary(d, limit),
        getOpenWorkout(d),
        listDiarySince(d, week[0]),
        loadPlanDay(d, day),
        listRepeatable(d),
        loadCalendar(d, WEEKS),
      ]);
      return { day, closed, entries, open, plan, again, calendar, week: minutesByDay(week, recent) };
    },
    [limit],
  );
  const { db, data, reload } = useLoad(load);
  const [starting, setStarting] = useState(false);

  const begin = async (create: () => Promise<number>) => {
    setStarting(true);
    try {
      const id = await create();
      router.push({ pathname: '/workout/[id]', params: { id } });
    } finally {
      setStarting(false);
    }
  };

  const start = (kind: 'gym' | 'home') => begin(() => startWorkout(db, kind, today(), Date.now()));
  const again = (w: Repeatable) => begin(() => repeatWorkout(db, w, today(), Date.now()));

  const days = new Map<string, DiaryEntry[]>();
  for (const e of data?.entries ?? []) days.set(e.day, [...(days.get(e.day) ?? []), e]);
  const minutes = data?.week.reduce((sum, d) => sum + d.minutes, 0) ?? 0;
  const open = data?.open;
  const counts = countDays(data?.calendar ?? []);

  return (
    <Screen top>
      <PageTitle title="Train" />
      {data?.closed ? <ClosedWorkout closed={data.closed} onSeen={reload} /> : null}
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
          {(data?.plan.plan?.place === 'home' ? (['home', 'gym'] as const) : (['gym', 'home'] as const)).map((kind, i) => (
            <Start key={kind} bright={i === 0} kind={kind} label={kind === 'gym' ? 'Start gym' : 'Start home'} disabled={!data || starting} onPress={() => start(kind)} />
          ))}
        </Row>
      )}
      <Button label="Say or type what you did" icon="add" onPress={() => router.push('/quick')} />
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

      {data && !open && !data.plan.hold && data.again.length > 0 ? (
        <Card>
          <T size="heading">Do it again</T>
          {data.again.map((w) => (
            <Row key={w.id}>
              <View style={styles.fill}>
                <T bold numberOfLines={2}>{w.names.join(', ')}</T>
                <T size="small" tone="quiet">{`${w.sets} ${w.sets === 1 ? 'set' : 'sets'} · ${formatDay(w.day)}`}</T>
              </View>
              <Button label="" icon="play" accessibilityLabel={`Do it again: ${w.names.join(', ')}`} disabled={starting} onPress={() => again(w)} />
            </Row>
          ))}
        </Card>
      ) : null}

      <Row>
        <Button label="Exercise library" icon="gym" style={styles.half} onPress={() => router.push('/library')} />
        <Button label="Ask the coach" style={styles.half} onPress={() => router.push('/coach')} />
      </Row>
      <Button label="Study" icon="study" onPress={() => router.push('/study')} />

      {data && counts.days > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`My progress. ${counts.trained} of ${counts.days} days trained`}
          onPress={() => router.push('/progress')}
          style={({ pressed }) => pressed && { opacity: 0.8 }}>
          <Card>
            <Row>
              <View style={styles.fill}>
                <T size="heading">My progress</T>
                <T size="small" tone="quiet">{`${counts.trained} of ${counts.days} ${counts.days === 1 ? 'day' : 'days'} trained. Tap for graphs.`}</T>
              </View>
              <Icon name="next" color={colors.quiet} />
            </Row>
            <DayGrid marks={data.calendar} />
          </Card>
        </Pressable>
      ) : null}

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
  fill: { flex: 1 },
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

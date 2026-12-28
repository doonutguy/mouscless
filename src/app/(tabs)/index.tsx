import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { BackupNudge } from '@/components/backup-nudge';
import { ClosedWorkout, closeOldWorkout } from '@/components/closed-workout';
import { DeviceToday } from '@/components/device-today';
import { DiaryRow } from '@/components/diary-row';
import { DayBars, Gauge, Sparkline } from '@/components/gauges';
import { Icon, IconTile, type IconName } from '@/components/icon';
import { describeSet, kcal, roundTarget } from '@/components/labels';
import { HoldCard } from '@/components/hold-card';
import { PerformanceMap } from '@/components/performance-map';
import { Sources } from '@/components/proof';
import { colors, FONT } from '@/components/theme';
import { SleepCard } from '@/components/sleep';
import { SwipePages } from '@/components/swipe-pages';
import { Bar, Button, Card, PageTitle, Row, Screen, T } from '@/components/ui';
import { UpdateWhenReady } from '@/components/update';
import { useLoad } from '@/components/use-load';
import { minutesByDay } from '@/components/week';
import { useAfterNewWeight } from '@/devices/sync';
import type { Target } from '@/lib/calories';
import { addDays, formatDay, formatLongDay, today, weekOf } from '@/lib/dates';
import { loadDayTarget } from '@/lib/day-target';
import { getOpenWorkout, listDiarySince, listFoodEntries, listSets, listWeighIns, type Db } from '@/lib/db';
import { proteinTarget } from '@/lib/food';
import { trim } from '@/lib/numbers';
import { sorePlaces } from '@/lib/pain';
import { isDone, planWeek } from '@/lib/plan';
import { adaptPlan, loadPlanDay, loadScoreInput } from '@/lib/predator-db';
import { predatorScore, QUALITIES, SIDES, sideScores, type PredatorScore } from '@/lib/qualities';
import { findRecords } from '@/lib/records';

async function load(db: Db) {
  const day = today();
  const week = weekOf(day);
  const closed = await closeOldWorkout(db);
  await adaptPlan(db);
  const [{ profile, weight, entries, target }, open, food, diary, weighIns, sets, planDay, scoreInput] = await Promise.all([
    loadDayTarget(db, day),
    getOpenWorkout(db),
    listFoodEntries(db, day),
    listDiarySince(db, week[0]),
    listWeighIns(db),
    listSets(db),
    loadPlanDay(db, day),
    loadScoreInput(db),
  ]);
  const { recordSets } = findRecords(sets);
  return {
    day,
    closed,
    profile,
    weight,
    entries,
    open,
    target,
    eaten: food.reduce((sum, e) => sum + e.kcal, 0),
    protein: food.reduce((sum, e) => sum + e.protein_g, 0),
    week: minutesByDay(week, diary),
    weights: weighIns.slice(-8).map((w) => w.weight_kg),
    planDay,
    predator: scoreInput && predatorScore(scoreInput, day),
    monthAgo: scoreInput && predatorScore(scoreInput, addDays(day, -30)),
    record: sets.findLast((s) => recordSets.has(s.id)) ?? null,
  };
}

export default function Today() {
  const router = useRouter();
  const { data, reload } = useLoad(load);
  useAfterNewWeight(reload);
  if (!data) return <Screen top>{null}</Screen>;
  const { day, closed, profile, weight, entries, open, target, eaten, protein, week, weights, record, planDay, predator, monthAgo } = data;
  const minutes = week.reduce((sum, d) => sum + d.minutes, 0);
  return (
    <Screen top>
      <PageTitle title="Today" above={formatLongDay(day)}>
        <Button label="About you" icon="person" onPress={() => router.push('/settings')} />
      </PageTitle>

      <UpdateWhenReady />
      {closed ? <ClosedWorkout closed={closed} onSeen={reload} /> : null}

      <Row style={styles.week}>
        {week.map((d) => {
          const now = d.day === day;
          return (
            <View key={d.day} accessible accessibilityLabel={`${formatDay(d.day)}: ${trim(d.minutes, 0)} minutes`} style={[styles.weekDay, now && styles.now]}>
              <View style={[styles.dayMark, d.minutes > 0 && styles.trained]} />
              <T size="small" tone={now ? 'text' : 'quiet'} maxFontSizeMultiplier={1}>{d.name}</T>
              <T maxFontSizeMultiplier={1} style={styles.date}>{Number(d.day.slice(8))}</T>
            </View>
          );
        })}
      </Row>

      <SwipePages
        names={['Calories', 'Performance']}
        second={<Performance now={predator} before={monthAgo} />}
        first={
          target ? (
            <Fuel aim={roundTarget(target.target)} eaten={eaten} />
          ) : (
            <Card>
              {!profile ? (
                <>
                  <T size="title">How much should you eat today?</T>
                  <T tone="quiet">Add your age, height and goal, and the app works out a calorie target.</T>
                  <Button label="Add my details" kind="main" onPress={() => router.push('/settings')} />
                  <Button label="I have a backup" onPress={() => router.push('/backup')} />
                </>
              ) : !weight ? (
                <>
                  <T size="title">One thing missing: your weight</T>
                  <Button label="Add my weight" kind="main" onPress={() => router.navigate('/body')} />
                </>
              ) : (
                <T>The calorie formula is made for adults, so there is no target until the year you turn 18. Training and PRs work as normal.</T>
              )}
            </Card>
          )
        }
      />

      <BackupNudge hasDiary={profile !== null} />

      {planDay.hold ? <HoldCard hold={planDay.hold} /> : null}
      <Predator day={day} planDay={planDay} score={predator} />

      <SleepCard {...planDay.sleep} day={day} plan={planDay.plan} hold={planDay.hold !== null} />

      <T size="heading" style={styles.section}>Training today</T>
      {entries.map((e) => <DiaryRow key={`${e.source}${e.id}`} entry={e} />)}
      {open ? (
        <Button
          label="Continue workout"
          icon="play"
          kind="main"
          onPress={() => router.push({ pathname: '/workout/[id]', params: { id: open.id } })}
        />
      ) : (
        <Button
          label={entries.length === 0 ? 'Log training' : 'Log more training'}
          icon="add"
          kind={target ? 'main' : 'plain'}
          onPress={() => router.navigate('/train')}
        />
      )}

      <Button label="Ask your coach" onPress={() => router.push('/coach')} />
      <Button label="Send my day to Claude" onPress={() => router.push('/report')} />

      <T size="heading" style={styles.section}>Your numbers</T>
      <DeviceToday onAdded={reload} />
      <Row style={styles.tiles}>
        <Tile
          title="This week"
          icon="train"
          color={colors.accent}
          value={trim(minutes, 0)}
          unit="min"
          picture={<View style={styles.picture}><DayBars days={week} height={36} width={7} /></View>}
          onPress={() => router.navigate('/train')}
        />
        <Tile
          title="Protein"
          icon="protein"
          color={colors.text}
          value={kcal(protein)}
          unit={weight && target ? `/ ${kcal(proteinTarget(weight, profile?.goal))} g` : 'g'}
          picture={weight && target ? <Bar share={protein / proteinTarget(weight, profile?.goal)} color={colors.text} ticks={20} /> : null}
          onPress={() => router.navigate('/food')}
        />
      </Row>
      <Row style={styles.tiles}>
        <Tile
          title="Weight"
          icon="weight"
          color={colors.text}
          value={weight ? trim(weight) : null}
          unit="kg"
          empty="No weigh-in yet"
          picture={weights.length > 1 ? <Sparkline values={weights} color={colors.accent} /> : null}
          onPress={() => router.navigate('/body')}
        />
        <Tile
          title={record ? record.name : 'Latest PR'}
          icon="records"
          bright={record !== null}
          value={record ? describeSet(record.weight_kg, record.reps, record.bodyweight) : null}
          empty="No PR yet"
          picture={record ? <T size="small" tone="onAccent">{`PR · ${formatDay(record.day)}`}</T> : null}
          onPress={() => router.navigate('/records')}
        />
      </Row>

      {target ? <TargetParts target={target} /> : null}
    </Screen>
  );
}

/** The twelve scores as one shape. Tapping it opens the full list. */
function Performance({ now, before }: { now: PredatorScore | null; before: PredatorScore | null }) {
  const router = useRouter();
  const size = Math.min(useWindowDimensions().width - 32, 380);
  const measured = now ? sideScores(now).filter((s) => s !== null).length : 0;
  const compared = before !== null && sideScores(before).some((s) => s !== null);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/predator')}
      style={({ pressed }) => [styles.map, pressed && { opacity: 0.8 }]}>
      <PerformanceMap now={now} before={before} size={size} />
      <T size="small" tone="quiet" style={styles.mapNote}>
        {measured < SIDES.length
          ? `${measured} of ${SIDES.length} sides tested. A ? is not a zero. Tap to test more.`
          : 'The full shape is 100 on every side.'}
        {compared ? ' The dashed line is you 30 days ago.' : ''}
      </T>
    </Pressable>
  );
}

/** The way into the scores, the check-in and today's session. */
function Predator({ day, planDay, score }: Pick<Awaited<ReturnType<typeof load>>, 'day' | 'planDay'> & { score: Awaited<ReturnType<typeof load>>['predator'] }) {
  const router = useRouter();
  const { plan, checkIn, ticks, diary, hold } = planDay;
  const session = (plan && planWeek(plan, day).find((d) => d.day === day)?.session) ?? 'armor';
  const done = isDone(session, day, ticks, diary);
  const sore = sorePlaces(checkIn);
  return (
    <Card>
      <Pressable accessibilityRole="button" onPress={() => router.push('/predator')} style={({ pressed }) => [styles.predator, pressed && { opacity: 0.8 }]}>
        <Row>
          <View style={styles.fill}>
            <T size="heading">Predator score</T>
            <T size="small" tone="quiet">{`${score?.measured ?? 0} of ${QUALITIES.length} qualities measured`}</T>
          </View>
          <T size="page">{score?.overall == null ? '–' : Math.round(score.overall)}</T>
          <Icon name="next" color={colors.quiet} />
        </Row>
      </Pressable>
      <Row>
        <Button
          label={checkIn ? 'Checked in' : 'Check in'}
          icon={checkIn ? 'check' : 'energy'}
          kind={checkIn ? 'plain' : 'main'}
          onPress={() => router.push('/checkin')}
          style={styles.fill}
        />
        <Button
          label={!plan ? 'Set up plan' : session === 'armor' || session === 'flow' || (hold && !done) ? 'Loosen up' : done ? 'Trained' : 'Train now'}
          icon={plan ? (done ? 'check' : 'play') : 'plan'}
          kind={checkIn && !done ? 'main' : 'plain'}
          onPress={() => (plan ? router.push({ pathname: '/session/[key]', params: { key: session, day } }) : router.push('/plan'))}
          style={styles.fill}
        />
      </Row>
      {plan?.easyOn.some((a) => a !== 'knee') ? (
        <Button label="2-minute desk break" icon="flexibility" onPress={() => router.push({ pathname: '/session/[key]', params: { key: 'desk', day } })} />
      ) : null}
      {sore.length > 0 ? <Button label="Pain and care" icon="care" onPress={() => router.push('/care')} /> : null}
    </Card>
  );
}

/** The day's calories as a gauge that fills up while eating. */
function Fuel({ aim, eaten }: { aim: number; eaten: number }) {
  const router = useRouter();
  const size = Math.min(useWindowDimensions().width - 72, 330);
  return (
    <View style={styles.fuel}>
      <View accessible accessibilityLabel={`${kcal(eaten)} of ${kcal(aim)} calories eaten`}>
        <Gauge share={eaten / aim} size={size}>
          <T tone="quiet">{eaten <= aim ? 'Calories left' : 'Calories over'}</T>
          <T size="hero" maxFontSizeMultiplier={1.15}>{kcal(Math.abs(aim - eaten))}</T>
          <T size="small" tone="quiet">{`${kcal(eaten)} of ${kcal(aim)} eaten`}</T>
        </Gauge>
      </View>
      <Button label="Open food log" icon="food" onPress={() => router.navigate('/food')} style={styles.fuelButton} />
    </View>
  );
}

function Tile({ title, icon, color = colors.accent, bright = false, value, unit, empty, picture, onPress }: {
  title: string;
  icon: IconName;
  color?: string;
  bright?: boolean;
  value: string | null;
  unit?: string;
  empty?: string;
  picture?: ReactNode;
  onPress: () => void;
}) {
  const tone = bright ? 'onAccent' : 'text';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.tile, bright && { backgroundColor: colors.accent }, pressed && { opacity: 0.8 }]}>
      <Row style={styles.tileTop}>
        <T bold tone={tone} numberOfLines={2} style={styles.fill}>{title}</T>
        <IconTile name={icon} color={bright ? colors.onAccent : color} size={38} />
      </Row>
      {picture}
      {value === null ? (
        <T size="small" tone="quiet">{empty}</T>
      ) : (
        <T size="title" tone={tone} numberOfLines={1} adjustsFontSizeToFit style={styles.score}>
          {value}
          {unit ? <T size="small" tone="quiet" bold>{` ${unit}`}</T> : null}
        </T>
      )}
    </Pressable>
  );
}

function TargetParts({ target }: { target: Target }) {
  const parts = [
    { label: 'Your body at rest', value: target.resting },
    { label: 'Everyday moving', value: target.movement },
    { label: 'Training', value: target.training },
  ];
  return (
    <Card>
      <View>
        <T tone="quiet">Calorie target, a close guess</T>
        <T size="title">{kcal(roundTarget(target.target))}</T>
      </View>
      <View style={styles.bar}>
        {parts.map((p, i) => (
          <View key={p.label} style={{ flex: p.value, backgroundColor: colors.parts[i] }} />
        ))}
      </View>
      <View style={styles.lines}>
        {parts.map((p, i) => <Part key={p.label} label={p.label} value={kcal(p.value)} color={colors.parts[i]} />)}
        {target.correction !== 0 ? <Part label="Learned from your weight trend" value={signed(target.correction)} /> : null}
        {target.goal !== 0 ? (
          <Part label={target.goal > 0 ? 'Extra to gain muscle' : 'Less to lose fat'} value={signed(target.goal)} />
        ) : null}
      </View>
      {target.tooLight ? (
        <T size="small">You are too light for your height to lose more, so nothing is taken off. Change your goal under About you.</T>
      ) : null}
      {target.raisedToResting ? (
        <T size="small" tone="quiet">Kept at what your body burns at rest. The app does not go lower.</T>
      ) : null}
      <Sources ids={['formula', 'burned', 'foodlog', ...(target.goal < 0 ? (['deficit'] as const) : target.goal > 0 ? (['surplus'] as const) : [])]} />
    </Card>
  );
}

function Part({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <Row>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <T style={styles.fill}>{label}</T>
      <T bold>{value}</T>
    </Row>
  );
}

const signed = (n: number) => `${n > 0 ? '+' : '−'}${kcal(Math.abs(n))}`;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  predator: { gap: 12 },
  map: { alignItems: 'center', gap: 2 },
  mapNote: { textAlign: 'center' },
  section: { marginTop: 10 },
  week: { gap: 6 },
  weekDay: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.card,
    backgroundColor: colors.card,
  },
  dayMark: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#444940' },
  trained: { backgroundColor: colors.accent },
  date: { fontFamily: FONT.score, fontSize: 24, lineHeight: 28 },
  now: { borderColor: colors.accent },
  fuel: { alignItems: 'center', paddingTop: 14 },
  fuelButton: { marginTop: 4 },
  tiles: { alignItems: 'stretch' },
  tile: {
    flex: 1,
    minHeight: 148,
    justifyContent: 'space-between',
    gap: 10,
    padding: 16,
    borderRadius: 20,
    backgroundColor: colors.card,
  },
  score: { fontSize: 34, lineHeight: 42 },
  tileTop: { alignItems: 'flex-start' },
  picture: { width: 76 },
  bar: { flexDirection: 'row', height: 16, gap: 3, borderRadius: 4, overflow: 'hidden' },
  lines: { gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 3 },
});

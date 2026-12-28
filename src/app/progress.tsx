import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DayGrid, DayGridKey } from '@/components/day-grid';
import { DiaryRow } from '@/components/diary-row';
import { GraphCard, hasLine, type Graph } from '@/components/graph-card';
import { KindTile } from '@/components/icon';
import { kcal, KIND_LABEL, QUALITY } from '@/components/labels';
import { colors } from '@/components/theme';
import { Bar, Button, Card, Choice, Row, Screen, Stat, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { WeekBars } from '@/components/week-bars';
import { mainLifts } from '@/lib/adapt';
import { calmDown, countDays, sumKinds, sumWeeks, type DayMark } from '@/lib/consistency';
import { addDays, formatDay, type Day } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { trim } from '@/lib/numbers';
import { loadProgress } from '@/lib/progress-db';
import { MIN_FOR_OVERALL, QUALITIES } from '@/lib/qualities';

/** Weeks to look back. */
const PERIODS = [
  { value: '13', label: '3 months' },
  { value: '26', label: '6 months' },
  { value: '52', label: '1 year' },
] as const;
type Period = (typeof PERIODS)[number]['value'];
type Data = Awaited<ReturnType<typeof loadProgress>>;

export default function Progress() {
  const router = useRouter();
  const [period, setPeriod] = useState<Period>('13');
  const { data } = useLoad(useCallback((db: Db) => loadProgress(db, Number(period)), [period]));
  if (!data) return <Screen>{null}</Screen>;
  const groups = graphsOf(data).map((g) => ({ ...g, graphs: g.graphs.filter(hasLine) }));
  const waiting = groups.filter((g) => g.graphs.length === 0);
  const kinds = sumKinds(data.entries, data.from, data.now);
  return (
    <Screen>
      <Choice options={PERIODS} value={period} onChange={setPeriod} />
      <Calendar data={data} />
      {kinds.length > 0 ? (
        <Card>
          <T size="heading">Training time</T>
          <WeekBars weeks={sumWeeks(data.marks)} />
          {kinds.map((k) => (
            <Row key={k.kind}>
              <KindTile kind={k.kind} size={38} />
              <View style={styles.kind}>
                <Row style={styles.between}>
                  <T bold>{KIND_LABEL[k.kind]}</T>
                  <T size="small" tone="quiet">{`${k.times}× · ${trim(k.minutes, 0)} min`}</T>
                </Row>
                <Bar share={k.minutes / kinds[0].minutes} color={colors.accent} ticks={30} />
              </View>
            </Row>
          ))}
        </Card>
      ) : null}
      {groups.filter((g) => g.graphs.length > 0).map((g) => <GraphCard key={g.title} title={g.title} graphs={g.graphs} />)}
      {waiting.length > 0 ? (
        <Card>
          <T size="heading">Graphs that still wait</T>
          <T tone="quiet">A line needs two points, like a string between two nails.</T>
          {waiting.map((g) => (
            <View key={g.title}>
              <T bold>{g.title}</T>
              <T size="small" tone="quiet">{g.needs}</T>
            </View>
          ))}
        </Card>
      ) : null}
      <Row>
        <Button label="Weight and tape" icon="body" onPress={() => router.navigate('/body')} style={styles.fill} />
        <Button label="Records" icon="records" onPress={() => router.navigate('/records')} style={styles.fill} />
      </Row>
      <Button label="My weekly review" onPress={() => router.push('/review')} />
    </Screen>
  );
}

function Calendar({ data }: { data: Data }) {
  const { marks, now, entries } = data;
  const [picked, setPicked] = useState<Day>(now);
  const { trained, rest, none, days, perWeek } = countDays(marks);
  // A shorter period may not hold the picked day any more.
  const mark = marks.find((m) => m.day === picked) ?? marks[marks.length - 1];
  const own = entries.filter((e) => e.day === mark.day);
  const begun = marks.find((m) => m.state !== 'before');
  return (
    <Card>
      <View accessible>
        <T tone="quiet">Days trained</T>
        <T size="hero" maxFontSizeMultiplier={1.15}>
          {trained}
          <T size="title" tone="quiet">{` of ${days}`}</T>
        </T>
        {begun && begun.day !== marks[0].day ? <T size="small" tone="quiet">{`Your diary began ${began(begun.day, now)}.`}</T> : null}
      </View>
      <Row style={styles.stats}>
        <Stat label="Rest days" value={String(rest)} style={styles.fill} />
        <Stat label="No training" value={String(none)} style={styles.fill} />
        <Stat label="Days a week" value={perWeek === null ? '–' : trim(perWeek, 1)} style={styles.fill} />
      </Row>
      <DayGrid marks={marks} picked={mark.day} onPick={setPicked} />
      <DayGridKey />
      <View style={styles.picked}>
        <Row>
          <Button label="" icon="back" accessibilityLabel="Day before" disabled={mark.day === marks[0].day} onPress={() => setPicked(addDays(mark.day, -1))} />
          <View style={styles.day} accessibilityLiveRegion="polite">
            <T bold>{formatDay(mark.day)}</T>
            <T size="small" tone="quiet" style={styles.center}>{describeDay(mark)}</T>
          </View>
          <Button label="" icon="next" accessibilityLabel="Day after" disabled={mark.day === now} onPress={() => setPicked(addDays(mark.day, 1))} />
        </Row>
        {own.map((e) => <DiaryRow key={`${e.source}${e.id}`} entry={e} />)}
      </View>
      {data.hasPlan ? <T size="small" tone="quiet">Rest days follow the plan you have now. Resting is part of training, so it is not a miss.</T> : <T size="small" tone="quiet">Set up a training plan, and its rest days get their own mark.</T>}
    </Card>
  );
}

const began = (day: Day, now: Day) => (day >= addDays(now, -1) ? formatDay(day, now).toLowerCase() : `on ${formatDay(day, now)}`);

function describeDay({ state, minutes, loose }: DayMark): string {
  const whole = Math.max(1, Math.round(minutes));
  const words = {
    trained: minutes > 0 ? `Trained for ${whole} ${whole === 1 ? 'minute' : 'minutes'}.` : 'Trained. No minutes noted.',
    rest: 'Rest day.',
    none: 'No training.',
    open: 'The day isn’t over yet.',
    before: 'Before your diary began.',
  }[state];
  return loose ? `${words} Joint work done.` : words;
}

const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/** Every graph, also the ones without enough points yet. `needs` says how to fill a group. */
function graphsOf(data: Data): { title: string; needs: string; graphs: Graph[] }[] {
  const one = (id: string, label: string, unit: string, points: { day: Day; value: number }[], note?: string): Graph => ({
    id, label, unit, note, lines: points.length > 0 ? [{ name: label, color: colors.accent, points }] : [],
  });
  const some = <V extends { day: Day }>(rows: V[], pick: (row: V) => number | null) =>
    rows.flatMap((r) => {
      const value = pick(r);
      return value === null ? [] : [{ day: r.day, value }];
    });
  /** Something that is noted every day. */
  const daily = (id: string, label: string, unit: string, all: { day: Day; value: number }[], note = ''): Graph => {
    const { points, weekly } = calmDown(all);
    return one(id, label, unit, points, `${note}${weekly ? ' Each point is the average of one week.' : ''}`.trim());
  };
  const energy = calmDown(data.checkIns.map((c) => ({ day: c.day, value: c.energy })));
  const pain = calmDown(data.checkIns.map((c) => ({ day: c.day, value: Math.max(0, ...Object.values(c.pains)) })));
  const { scores, sets, activities, topSpeeds, food, proteinAim, nights, checkIns, device } = data;
  const runs = activities.filter((a) => a.kind === 'run' && a.distance_km && a.minutes > 0);
  const swims = activities.filter((a) => a.kind === 'swim' && a.distance_km && a.minutes > 0);
  const kmh = 'Average speed of the whole run. Easy runs are meant to be slow, so look at the long line, not at one day.';
  const eaten = (values: number[], unit: string) => (values.length > 0 ? `${kcal(average(values))} ${unit} a day on average, over ${values.length} complete days.` : '');
  return [
    {
      title: 'Performance scores',
      needs: 'Do a test, or check in on 3 days of a week. A week later the line starts.',
      graphs: [
        one('overall', 'Predator score', 'of 100', some(scores, (s) => s.score.overall && Math.round(s.score.overall)), `The average of what you measured, from ${MIN_FOR_OVERALL} qualities on. A newly tested quality can move it too.`),
        ...QUALITIES.map((q) => {
          const score = (s: (typeof scores)[number]) => s.score.qualities.find((x) => x.quality === q)!.score;
          return one(q, QUALITY[q].label, 'of 100', some(scores, (s) => (score(s) === null ? null : Math.round(score(s)!))), QUALITY[q].what);
        }),
      ],
    },
    {
      title: 'Strength',
      needs: 'Log the same exercise in two workouts.',
      graphs: mainLifts(sets).map((l) => one(l.name, l.name, l.unit, l.points, l.unit === 'kg' ? 'The most you could probably lift once, worked out from your sets.' : 'Your best set of each workout.')),
    },
    {
      title: 'Running and swimming',
      needs: 'Log two runs or two swims with a distance.',
      graphs: [
        one('runkm', 'Run distance', 'km', some(runs, (r) => r.distance_km)),
        one('runspeed', 'Run speed', 'km/h', some(runs, (r) => (r.distance_km! / r.minutes) * 60), kmh),
        one('top', 'Top speed', 'km/h', topSpeeds, 'The fastest 3 seconds of each run with GPS.'),
        one('swimm', 'Swim distance', 'm', some(swims, (s) => s.distance_km! * 1000)),
        one('swimspeed', 'Swim speed', 'm a minute', some(swims, (s) => (s.distance_km! * 1000) / s.minutes)),
      ],
    },
    {
      title: 'Food',
      needs: 'Mark two days as complete in the food log. Half a day would look like a diet.',
      graphs: [
        daily('kcal', 'Calories', 'kcal', some(food, (f) => Math.round(f.kcal)), eaten(food.map((f) => f.kcal), 'kcal')),
        daily('protein', 'Protein', 'g', some(food, (f) => Math.round(f.protein)), `${eaten(food.map((f) => f.protein), 'g')}${proteinAim ? ` Your aim is about ${Math.round(proteinAim)} g.` : ''}`),
      ],
    },
    {
      title: 'Recovery',
      needs: 'Check in on two days, with your hours of sleep.',
      graphs: [
        daily('sleep', 'Sleep', 'hours', some(nights, (n) => n.hours), nights.length > 0 ? `${trim(average(nights.map((n) => n.hours)), 1)} hours on average, over ${nights.length} days.` : undefined),
        {
          id: 'feel', label: 'Energy and pain', unit: 'of 10', note: `You want the green line high and the red one low.${energy.weekly ? ' Each point is the average of one week.' : ''}`,
          lines: checkIns.length === 0 ? [] : [
            { name: 'Energy', color: colors.accent, points: energy.points },
            { name: 'Worst pain', color: colors.danger, points: pain.points },
          ],
        },
        daily('steps', 'Steps', 'steps', some(device.filter((d) => d.day < data.now), (d) => d.steps)),
        daily('heart', 'Resting heart rate', 'beats a minute', some(device, (d) => d.resting_bpm), 'Measured by your watch. Look at the long line, not at one day.'),
      ],
    },
  ];
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { textAlign: 'center' },
  between: { justifyContent: 'space-between' },
  stats: { alignItems: 'flex-start' },
  kind: { flex: 1, gap: 4 },
  picked: { gap: 4 },
  day: { flex: 1, alignItems: 'center' },
});

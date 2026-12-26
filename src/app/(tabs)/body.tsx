import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { describeGap, HOW, MEASURE_LABEL, PAIR } from '@/components/labels';
import { LineChart, type Line } from '@/components/line-chart';
import { Button, Card, Choice, Field, PageTitle, Row, Screen, Stat, T } from '@/components/ui';
import { colors } from '@/components/theme';
import { useLoad } from '@/components/use-load';
import { useAfterSync } from '@/devices/sync';
import { formatDay, today } from '@/lib/dates';
import { deleteMeasurement, listMeasurements, MEASURES, saveMeasurement, type Measure, type Measurement } from '@/lib/db';
import { parseInRange, trim } from '@/lib/numbers';
import { compareSides, PAIRS, pointsOf, sideOf, UNSIDED, type Pair } from '@/lib/sides';
import { weeklyChange } from '@/lib/trend';

const BLANK = Object.fromEntries(MEASURES.map((m) => [m, ''])) as Record<Measure, string>;
const LIMITS: Record<Measure, [number, number]> = {
  weight_kg: [25, 350],
  waist_cm: [30, 250],
  chest_cm: [30, 250],
  arm_cm: [10, 100],
  thigh_cm: [20, 150],
  arm_left_cm: [10, 100],
  arm_right_cm: [10, 100],
  thigh_left_cm: [20, 150],
  thigh_right_cm: [20, 150],
  calf_left_cm: [15, 100],
  calf_right_cm: [15, 100],
};

type Shown = 'weight_kg' | 'waist_cm' | 'chest_cm' | Pair;
const SINGLES = ['weight_kg', 'waist_cm', 'chest_cm'] as const;
const SHOWN: { value: Shown; label: string }[] = [
  ...SINGLES.map((m) => ({ value: m, label: MEASURE_LABEL[m].label })),
  ...PAIRS.map((p) => ({ value: p, label: PAIR[p].many })),
];
const isPair = (shown: Shown): shown is Pair => (PAIRS as readonly string[]).includes(shown);

export default function Body() {
  const { db, data, reload } = useLoad(listMeasurements);
  useAfterSync(useCallback(() => void reload(), [reload]));
  const [text, setText] = useState(BLANK);
  const [message, setMessage] = useState<string | null>(null);
  const [shown, setShown] = useState<Shown>('weight_kg');
  const [removing, setRemoving] = useState<string | null>(null);

  const save = async () => {
    const values = {} as Record<Measure, number | null>;
    for (const m of MEASURES) {
      values[m] = text[m].trim() ? parseInRange(text[m], ...LIMITS[m]) : null;
      if (text[m].trim() && values[m] === null) {
        setMessage(`${MEASURE_LABEL[m].label} should be between ${LIMITS[m][0]} and ${LIMITS[m][1]} ${MEASURE_LABEL[m].unit}.`);
        return;
      }
    }
    if (MEASURES.every((m) => values[m] === null)) {
      setMessage('Fill in at least one number.');
      return;
    }
    await saveMeasurement(db, { day: today(), ...values });
    setText(BLANK);
    setMessage('Saved.');
    await reload();
  };

  const field = (m: Measure) => (
    <Field
      key={m}
      label={MEASURE_LABEL[m].label}
      unit={MEASURE_LABEL[m].unit}
      value={text[m]}
      onChange={(value) => setText({ ...text, [m]: value })}
      style={styles.fill}
    />
  );

  const rows = data ?? [];
  const weighIns = rows.flatMap((r) => (r.weight_kg === null ? [] : [{ day: r.day, weight_kg: r.weight_kg }]));

  return (
    <Screen top>
      <PageTitle title="Body" />
      {rows.length > 0 ? (
        <Card>
          <Choice options={SHOWN} value={shown} onChange={setShown} />
          {isPair(shown) ? <Sides rows={rows} pair={shown} /> : <Single rows={rows} measure={shown} />}
          {shown === 'weight_kg' && weighIns.length > 0 ? <WeightTrend change={weeklyChange(weighIns, today())} /> : null}
        </Card>
      ) : null}

      <Card>
        <T size="heading">Add today's numbers</T>
        <View style={styles.pair}>
          <Row>{SINGLES.map(field)}</Row>
          {SINGLES.map((m) => (
            <T key={m} size="small" tone="quiet">
              <T size="small" bold>{`${MEASURE_LABEL[m].label}: `}</T>
              {HOW[m]}
            </T>
          ))}
        </View>
        {PAIRS.map((p) => (
          <View key={p} style={styles.pair}>
            <Row>{field(sideOf(p, 'left'))}{field(sideOf(p, 'right'))}</Row>
            <T size="small" tone="quiet">{PAIR[p].how}</T>
          </View>
        ))}
        <T size="small" tone="quiet">The tape should touch the skin without squeezing it. Use the same spot on both sides.</T>
        <Button label="Save" kind="main" onPress={save} />
        {message ? <T size="small" accessibilityLiveRegion="polite">{message}</T> : null}
      </Card>

      {rows.length > 0 ? (
        <Card>
          <T size="heading">Latest entries</T>
          {rows.slice(-10).reverse().map((r) => (
            <Row key={r.day}>
              <View style={styles.fill}>
                <T bold>{formatDay(r.day)}</T>
                <T size="small" tone="quiet">{describe(r)}</T>
              </View>
              {removing === r.day ? (
                <Button
                  label="Delete it"
                  kind="danger"
                  onPress={async () => {
                    await deleteMeasurement(db, r.day);
                    setRemoving(null);
                    await reload();
                  }}
                />
              ) : (
                <Button label="Delete" onPress={() => setRemoving(r.day)} />
              )}
            </Row>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

function Single({ rows, measure }: { rows: Measurement[]; measure: Measure }) {
  const points = pointsOf(rows, measure);
  const { label, unit } = MEASURE_LABEL[measure];
  if (points.length === 0) return <T tone="quiet">{`No ${label.toLowerCase()} saved yet.`}</T>;
  return (
    <>
      <T size="hero" maxFontSizeMultiplier={1.15}>
        {trim(points[points.length - 1].value)}
        <T size="title" tone="quiet">{` ${unit}`}</T>
      </T>
      {points.length > 1 ? <LineChart lines={[{ name: label, color: colors.accent, points }]} unit={unit} /> : null}
    </>
  );
}

function WeightTrend({ change }: { change: number | null }) {
  return (
    <T tone="quiet">
      {change === null
        ? 'Weigh in at least 4 times over 2 weeks to see where your weight is heading.'
        : Math.abs(change) < 0.05
          ? 'Steady over the last 4 weeks.'
          : `${change > 0 ? 'Up' : 'Down'} about ${trim(Math.abs(change), 1)} kg a week over the last 4 weeks.`}
    </T>
  );
}

function Sides({ rows, pair }: { rows: Measurement[]; pair: Pair }) {
  const lines: Line[] = [
    { name: 'Left', color: colors.text, points: pointsOf(rows, sideOf(pair, 'left')) },
    { name: 'Right', color: colors.accent, points: pointsOf(rows, sideOf(pair, 'right')) },
    { name: 'Side not noted', color: colors.quiet, points: pointsOf(rows, UNSIDED[pair]) },
  ].filter((l) => l.points.length > 0);
  if (lines.length === 0) return <T tone="quiet">{`No ${PAIR[pair].many.toLowerCase()} saved yet.`}</T>;
  const newest = (name: string) => lines.find((l) => l.name === name)?.points.at(-1);
  const left = newest('Left');
  const right = newest('Right');
  const days = new Set(lines.flatMap((l) => l.points.map((p) => p.day)));
  return (
    <>
      <Row>
        {lines.filter((l) => l.name !== 'Side not noted' || (!left && !right)).map((l) => {
          const { day, value } = l.points[l.points.length - 1];
          return <Stat key={l.name} label={l.name} value={trim(value)} unit="cm" note={formatDay(day)} style={styles.fill} />;
        })}
      </Row>
      <T>
        {left && right && left.day === right.day
          ? describeGap(compareSides(left.value, right.value), pair)
          : 'Measure left and right on the same day to compare them.'}
      </T>
      {days.size > 1 ? <LineChart lines={lines} unit="cm" /> : null}
    </>
  );
}

function describe(r: Measurement): string {
  return MEASURES.flatMap((m) =>
    r[m] === null ? [] : [`${MEASURE_LABEL[m].label} ${trim(r[m])} ${MEASURE_LABEL[m].unit}`],
  ).join(' · ');
}

const styles = StyleSheet.create({ fill: { flex: 1 }, pair: { gap: 6 } });

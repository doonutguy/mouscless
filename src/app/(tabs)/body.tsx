import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MEASURE_LABEL } from '@/components/labels';
import { LineChart } from '@/components/line-chart';
import { TabScreen } from '@/components/tab-bar';
import { colors } from '@/components/theme';
import { Button, Card, Choice, Field, PageTitle, Row, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { formatDay, today } from '@/lib/dates';
import { deleteMeasurement, listMeasurements, MEASURES, saveMeasurement, type Measure, type Measurement } from '@/lib/db';
import { parseInRange, trim } from '@/lib/numbers';
import { weeklyChange } from '@/lib/trend';

const BLANK: Record<Measure, string> = { weight_kg: '', waist_cm: '', chest_cm: '', arm_cm: '', thigh_cm: '' };
const LIMITS: Record<Measure, [number, number]> = {
  weight_kg: [25, 350],
  waist_cm: [30, 250],
  chest_cm: [30, 250],
  arm_cm: [10, 100],
  thigh_cm: [20, 150],
};

export default function Body() {
  const { db, data, reload } = useLoad(listMeasurements);
  const [text, setText] = useState(BLANK);
  const [message, setMessage] = useState<string | null>(null);
  const [shown, setShown] = useState<Measure>('weight_kg');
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
  const points = rows.flatMap((r) => (r[shown] === null ? [] : [{ day: r.day, value: r[shown] }]));
  const weighIns = rows.flatMap((r) => (r.weight_kg === null ? [] : [{ day: r.day, weight_kg: r.weight_kg }]));
  const change = weeklyChange(weighIns, today());
  const { label, unit } = MEASURE_LABEL[shown];

  return (
    <TabScreen>
      <PageTitle title="Body" />
      {rows.length > 0 ? (
        <Card>
          <Choice options={MEASURES.map((m) => ({ value: m, label: MEASURE_LABEL[m].label }))} value={shown} onChange={setShown} />
          {points.length > 0 ? (
            <T size="hero" maxFontSizeMultiplier={1.15}>
              {trim(points[points.length - 1].value)}
              <T size="title" tone="quiet">{` ${unit}`}</T>
            </T>
          ) : (
            <T tone="quiet">{`No ${label.toLowerCase()} saved yet.`}</T>
          )}
          {points.length > 1 ? <LineChart points={points} unit={unit} color={colors.body} /> : null}
          {shown === 'weight_kg' && points.length > 0 ? (
            <T tone="quiet">
              {change === null
                ? 'Weigh in at least 4 times over 2 weeks to see where your weight is heading.'
                : Math.abs(change) < 0.05
                  ? 'Steady over the last 4 weeks.'
                  : `${change > 0 ? 'Up' : 'Down'} about ${trim(Math.abs(change), 1)} kg a week over the last 4 weeks.`}
            </T>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <T size="heading">Add today's numbers</T>
        <Row>{field('weight_kg')}{field('waist_cm')}</Row>
        <Row>{field('chest_cm')}{field('arm_cm')}{field('thigh_cm')}</Row>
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
    </TabScreen>
  );
}

function describe(r: Measurement): string {
  return MEASURES.flatMap((m) =>
    r[m] === null ? [] : [`${MEASURE_LABEL[m].label} ${trim(r[m])} ${MEASURE_LABEL[m].unit}`],
  ).join(' · ');
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

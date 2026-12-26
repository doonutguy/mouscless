import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Polyline, Stop } from 'react-native-svg';

import { daysBetween, formatDay, type Day } from '@/lib/dates';
import { trim } from '@/lib/numbers';

import { useGradientId } from './edge-fade';
import { colors } from './theme';
import { Row, T } from './ui';

const HEIGHT = 170;
const EDGE = 10;

export type Line = { name: string; color: string; points: { day: Day; value: number }[] };

/** One or more measurements over time, with days spaced as they really were. Every line needs a point. */
export function LineChart({ lines, unit }: { lines: Line[]; unit: string }) {
  const id = useGradientId();
  const [width, setWidth] = useState(0);
  const points = lines.flatMap((l) => l.points).sort((a, b) => a.day.localeCompare(b.day));
  const first = points[0];
  const last = points[points.length - 1];
  const values = points.map((p) => p.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = daysBetween(first.day, last.day) || 1;
  const x = (day: Day) => EDGE + (daysBetween(first.day, day) / span) * (width - 2 * EDGE);
  const y = (value: number) =>
    high === low ? HEIGHT / 2 : EDGE + ((high - value) / (high - low)) * (HEIGHT - 2 * EDGE);
  const single = lines.length === 1;
  const spoken = lines.map(({ name, points: own }) => `${name} from ${trim(own[0].value)} to ${trim(own[own.length - 1].value)} ${unit}`);
  return (
    <View
      accessible
      accessibilityLabel={`${spoken.join(', ')}, lowest ${trim(low)}, highest ${trim(high)}`}>
      <T size="small" tone="quiet">{high === low ? `${trim(high)} ${unit}` : `Highest ${trim(high)} ${unit}`}</T>
      <View style={styles.plot} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.accent} stopOpacity={0.45} />
                <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {lines.map(({ name, color, points: own }) => {
              const line = own.map((p) => `${x(p.day)},${y(p.value)}`);
              const end = own[own.length - 1];
              return (
                <G key={name}>
                  {single ? (
                    <Path d={`M ${line.join(' L ')} L ${x(last.day)},${HEIGHT} L ${x(first.day)},${HEIGHT} Z`} fill={`url(#${id})`} />
                  ) : null}
                  <Polyline points={line.join(' ')} fill="none" stroke={color} strokeWidth={4} strokeLinejoin="round" />
                  <Circle cx={x(end.day)} cy={y(end.value)} r={7} fill={color} stroke={colors.card} strokeWidth={3} />
                </G>
              );
            })}
          </Svg>
        ) : null}
      </View>
      {high === low ? null : <T size="small" tone="quiet">{`Lowest ${trim(low)} ${unit}`}</T>}
      <Row style={styles.ends}>
        <T size="small" tone="quiet">{formatDay(first.day)}</T>
        <T size="small" tone="quiet">{formatDay(last.day)}</T>
      </Row>
      {single ? null : (
        <Row style={styles.names}>
          {lines.map((l) => (
            <Row key={l.name} style={styles.name}>
              <View style={[styles.dot, { backgroundColor: l.color }]} />
              <T size="small">{l.name}</T>
            </Row>
          ))}
        </Row>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { height: HEIGHT },
  ends: { justifyContent: 'space-between' },
  names: { flexWrap: 'wrap', marginTop: 10, columnGap: 18, rowGap: 6 },
  name: { gap: 8 },
  dot: { width: 12, height: 12, borderRadius: 6 },
});

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Polyline, Stop } from 'react-native-svg';

import { daysBetween, formatDay, type Day } from '@/lib/dates';
import { trim } from '@/lib/numbers';

import { useGradientId } from './edge-fade';
import { colors } from './theme';
import { Row, T } from './ui';

const HEIGHT = 170;
const EDGE = 10;

/** One measurement over time, with days spaced as they really were. */
export function LineChart({ points, unit }: { points: { day: Day; value: number }[]; unit: string }) {
  const id = useGradientId();
  const [width, setWidth] = useState(0);
  const first = points[0];
  const last = points[points.length - 1];
  const values = points.map((p) => p.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = daysBetween(first.day, last.day) || 1;
  const x = (day: Day) => EDGE + (daysBetween(first.day, day) / span) * (width - 2 * EDGE);
  const y = (value: number) =>
    high === low ? HEIGHT / 2 : EDGE + ((high - value) / (high - low)) * (HEIGHT - 2 * EDGE);
  const line = points.map((p) => `${x(p.day)},${y(p.value)}`);
  return (
    <View
      accessible
      accessibilityLabel={`From ${trim(first.value)} to ${trim(last.value)} ${unit}, lowest ${trim(low)}, highest ${trim(high)}`}>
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
            <Path d={`M ${line.join(' L ')} L ${x(last.day)},${HEIGHT} L ${x(first.day)},${HEIGHT} Z`} fill={`url(#${id})`} />
            <Polyline
              points={line.join(' ')}
              fill="none"
              stroke={colors.accent}
              strokeWidth={4}
              strokeLinejoin="round"
            />
            <Circle cx={x(last.day)} cy={y(last.value)} r={7} fill={colors.accent} stroke={colors.card} strokeWidth={3} />
          </Svg>
        ) : null}
      </View>
      {high === low ? null : <T size="small" tone="quiet">{`Lowest ${trim(low)} ${unit}`}</T>}
      <Row style={styles.ends}>
        <T size="small" tone="quiet">{formatDay(first.day)}</T>
        <T size="small" tone="quiet">{formatDay(last.day)}</T>
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { height: HEIGHT },
  ends: { justifyContent: 'space-between' },
});

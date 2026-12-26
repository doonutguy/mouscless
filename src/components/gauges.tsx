import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Polyline } from 'react-native-svg';

import { colors, KIND_COLOR } from './theme';
import type { TrainingKind } from '@/lib/calories';

/** A point on a circle. Angles are in degrees, clockwise from the top. */
function point(center: number, radius: number, angle: number): string {
  const a = ((angle - 90) * Math.PI) / 180;
  return `${center + radius * Math.cos(a)} ${center + radius * Math.sin(a)}`;
}

function arc(center: number, radius: number, from: number, to: number): string {
  return `M ${point(center, radius, from)} A ${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${point(center, radius, to)}`;
}

const clamp = (share: number) => Math.min(1, Math.max(0, share));

const SPREAD = 220;
const TICKS = 45;

/** A speedometer made of ticks that light up from left to right. */
export function Gauge({ share, size, children }: { share: number; size: number; children: ReactNode }) {
  const outer = size / 2 - 3;
  const inner = outer - 34;
  const lit = Math.round(clamp(share) * TICKS);
  const height = size / 2 + outer * Math.sin(((SPREAD / 2 - 90) * Math.PI) / 180) + 4;
  return (
    <View style={{ width: size, height }}>
      <Svg width={size} height={height}>
        {Array.from({ length: TICKS }, (_, i) => {
          const angle = -SPREAD / 2 + (i * SPREAD) / (TICKS - 1);
          return (
            <Path
              key={i}
              d={`M ${point(size / 2, inner, angle)} L ${point(size / 2, outer, angle)}`}
              stroke={i < lit ? colors.accent : colors.field}
              strokeWidth={6}
            />
          );
        })}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.middle, styles.low]}>{children}</View>
    </View>
  );
}

/** Rings inside each other, the first one outside. */
export function Rings({ rings, size, children }: { rings: { share: number; color: string }[]; size: number; children: ReactNode }) {
  const width = 18;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        {rings.map(({ share, color }, i) => {
          const radius = size / 2 - width / 2 - i * (width + 6);
          return [
            <Circle key={`${color}-off`} cx={size / 2} cy={size / 2} r={radius} stroke={color} strokeOpacity={0.16} strokeWidth={width} fill="none" />,
            share >= 1 ? (
              <Circle key={color} cx={size / 2} cy={size / 2} r={radius} stroke={color} strokeWidth={width} fill="none" />
            ) : share > 0 ? (
              <Path key={color} d={arc(size / 2, radius, 0, Math.max(0.1, share * 360))} stroke={color} strokeWidth={width} fill="none" />
            ) : null,
          ];
        })}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.middle]}>{children}</View>
    </View>
  );
}

/** The last few values as a small line. The newest one is lit. */
export function Sparkline({ values, color }: { values: number[]; color: string }) {
  const [w, h, edge] = [76, 36, 5];
  const low = Math.min(...values);
  const span = Math.max(...values) - low;
  const points = values.map((v, i) => [
    edge + (i / Math.max(1, values.length - 1)) * (w - 2 * edge),
    span === 0 ? h / 2 : edge + (1 - (v - low) / span) * (h - 2 * edge),
  ]);
  const last = points[points.length - 1];
  return (
    <Svg width={w} height={h}>
      <Polyline points={points.map((p) => p.join(',')).join(' ')} fill="none" stroke="#6B7267" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx={last[0]} cy={last[1]} r={5} fill={color} />
    </Svg>
  );
}

export type DayMinutes = { day: string; parts: { kind: TrainingKind; minutes: number }[] };

/** Training minutes for each day, stacked by kind. */
export function DayBars({ days, height, width }: { days: DayMinutes[]; height: number; width: number }) {
  const totals = days.map((d) => d.parts.reduce((sum, p) => sum + p.minutes, 0));
  // An hour fills the chart, so one short session doesn't look like a big one.
  const most = Math.max(60, ...totals);
  return (
    <View style={[styles.bars, { height }]}>
      {days.map((d, i) => (
        <View key={d.day} style={[styles.bar, { width, borderRadius: Math.min(6, width / 3), height: Math.max(6, (totals[i] / most) * height) }]}>
          {d.parts.map((p, j) => (
            <View key={j} style={{ flex: p.minutes, backgroundColor: KIND_COLOR[p.kind] }} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: 'center', justifyContent: 'center' },
  low: { paddingTop: 44 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  bar: { overflow: 'hidden', backgroundColor: colors.field },
});

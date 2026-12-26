import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';

import { SIDES, sideScores, type PredatorScore } from '@/lib/qualities';

import { colors } from './theme';
import { T } from './ui';

const LABEL_WIDTH = 92;
const LABEL_HEIGHT = 50;
/** A thin sliver would vanish, so even a 0 keeps a little length. */
const LEAST = 0.04;

/** Six sides around a circle, like a player card. An untested side has a "?", not a zero. */
export function PerformanceMap({ now, before, size }: { now: PredatorScore | null; before: PredatorScore | null; size: number }) {
  const scores = now ? sideScores(now) : SIDES.map(() => null);
  const old = before ? sideScores(before) : SIDES.map(() => null);
  const radius = Math.min(size / 2 - LABEL_WIDTH * 0.62, 112);
  const [cx, cy] = [size / 2, radius + LABEL_HEIGHT + 6];
  const at = (i: number, share: number): [number, number] => {
    const angle = (i / SIDES.length) * 2 * Math.PI - Math.PI / 2;
    return [cx + radius * share * Math.cos(angle), cy + radius * share * Math.sin(angle)];
  };
  // Next to an untested side the shape goes back to the middle, so no line is drawn across a side nobody knows.
  const shape = (values: (number | null)[]) =>
    values.every((v) => v === null) ? '' : values.map((v, i) => (v === null ? `${cx},${cy}` : at(i, Math.max(LEAST, v / 100)).join(','))).join(' ');
  const [lit, faint] = [shape(scores), shape(old)];
  return (
    <View
      accessible
      accessibilityLabel={`Performance map. ${SIDES.map((s, i) => `${s.label} ${scores[i] === null ? 'not tested' : Math.round(scores[i])}`).join(', ')}`}
      style={{ width: size, height: cy + radius + LABEL_HEIGHT + 6 }}>
      <Svg width={size} height={cy + radius + LABEL_HEIGHT + 6}>
        {[0.25, 0.5, 0.75, 1].map((ring) => (
          <Polygon
            key={ring}
            points={SIDES.map((_, i) => at(i, ring).join(',')).join(' ')}
            fill={ring === 1 ? colors.card : 'none'}
            stroke={colors.line}
            strokeWidth={ring === 1 ? 2 : 1}
          />
        ))}
        {SIDES.map((s, i) => {
          const [x, y] = at(i, 1);
          return <Line key={s.id} x1={cx} y1={cy} x2={x} y2={y} stroke={colors.line} strokeWidth={1} strokeDasharray={scores[i] === null ? '3 5' : undefined} />;
        })}
        {faint ? <Polygon points={faint} fill="none" stroke={colors.quiet} strokeWidth={2} strokeDasharray="5 5" /> : null}
        {lit ? (
          <Polygon points={lit} fill={colors.accent} fillOpacity={0.28} stroke={colors.accent} strokeWidth={3} strokeLinejoin="round" />
        ) : null}
        {scores.map((v, i) => {
          if (v === null) return null;
          const [x, y] = at(i, Math.max(LEAST, v / 100));
          return <Circle key={SIDES[i].id} cx={x} cy={y} r={5} fill={colors.accent} stroke={colors.background} strokeWidth={2} />;
        })}
      </Svg>
      {SIDES.map((s, i) => {
        const [x, y] = at(i, 1);
        const upright = i % 3 === 0;
        const left = upright ? x - LABEL_WIDTH / 2 : x > cx ? Math.min(x + 4, size - LABEL_WIDTH) : Math.max(x - LABEL_WIDTH - 4, 0);
        const top = i === 0 ? y - LABEL_HEIGHT - 4 : i === 3 ? y + 4 : y - LABEL_HEIGHT / 2;
        return (
          <View key={s.id} style={[styles.label, { left, top }]}>
            <T size="title" tone={scores[i] === null ? 'quiet' : 'text'} maxFontSizeMultiplier={1} style={styles.number}>
              {scores[i] === null ? '?' : Math.round(scores[i])}
            </T>
            <T size="small" tone="quiet" maxFontSizeMultiplier={1}>{s.label}</T>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { position: 'absolute', width: LABEL_WIDTH, height: LABEL_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  number: { fontSize: 28, lineHeight: 30 },
});

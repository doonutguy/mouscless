import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { countDays, monthNames, type DayMark } from '@/lib/consistency';
import type { Day } from '@/lib/dates';

import { colors } from './theme';
import { Row, T } from './ui';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** From a short training to a long one. */
const SHADE = ['#5C7A1E', '#83AE25', '#A6D82B', colors.accent];
const BEFORE = '#222620';
/** Room for the names of the days. */
const LEFT = 34;
/** The most weeks next to each other. More go on a new line, so a square stays big enough to see. */
const COLUMNS = 27;

/** A square with round corners. All squares of one colour are one path, which is far quicker to draw than hundreds of shapes. */
function square(x: number, y: number, size: number): string {
  const r = size * 0.22;
  const side = size - 2 * r;
  const corner = (dx: number, dy: number) => `a${r},${r} 0 0 1 ${dx},${dy}`;
  return `M${x + r},${y}h${side}${corner(r, r)}v${side}${corner(-r, r)}h${-side}${corner(-r, -r)}v${-side}${corner(r, -r)}z`;
}

const colorOf = (m: DayMark) => (m.state === 'trained' ? SHADE[m.level - 1] : m.state === 'before' ? BEFORE : colors.field);

/** One square for each day: a column is a week, from Monday down to Sunday. The marks begin on a Monday. */
export function DayGrid({ marks, picked, onPick }: { marks: DayMark[]; picked?: Day; onPick?: (day: Day) => void }) {
  const weeks = Math.ceil(marks.length / 7);
  const lines = Math.ceil(weeks / COLUMNS);
  const columns = Math.ceil(weeks / lines);
  return (
    <View style={styles.lines}>
      {Array.from({ length: lines }, (_, i) => (
        <Line key={i} marks={marks.slice(i * columns * 7, (i + 1) * columns * 7)} columns={columns} picked={picked} onPick={onPick} />
      ))}
    </View>
  );
}

function Line({ marks, columns, picked, onPick }: { marks: DayMark[]; columns: number; picked?: Day; onPick?: (day: Day) => void }) {
  const [width, setWidth] = useState(0);
  const step = (width - LEFT) / columns;
  const gap = Math.max(2, step * 0.14);
  const size = step - gap;
  const at = (i: number) => [Math.floor(i / 7) * step, (i % 7) * step];
  const paths = new Map<string, string>();
  marks.forEach((m, i) => {
    const [x, y] = at(i);
    paths.set(colorOf(m), (paths.get(colorOf(m)) ?? '') + square(x, y, size));
  });
  const ring = (i: number, color: string) => {
    const [x, y] = at(i);
    return <Rect x={x + 1} y={y + 1} width={size - 2} height={size - 2} rx={size * 0.2} fill="none" stroke={color} strokeWidth={2} />;
  };
  const open = marks.findIndex((m) => m.state === 'open');
  const chosen = marks.findIndex((m) => m.day === picked);
  const { trained, rest, none } = countDays(marks);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityLabel={`Calendar: ${trained} days trained, ${rest} rest days, ${none} days without training`}>
      {width > 0 ? (
        <>
          <View style={styles.months}>
            {monthNames(marks[0].day, columns, Math.ceil(32 / step)).map(({ column, month }) => (
              <T key={column} size="small" tone="quiet" maxFontSizeMultiplier={1} style={[styles.month, { left: LEFT + column * step }]}>{MONTHS[month - 1]}</T>
            ))}
          </View>
          <Row style={styles.body}>
            <View style={{ width: LEFT, height: 7 * step - gap }}>
              {['Mon', 'Wed', 'Fri', 'Sun'].map((name, i) => (
                <T key={name} size="small" tone="quiet" maxFontSizeMultiplier={1} style={[styles.weekday, { top: i * 2 * step + size / 2 - 8 }]}>{name}</T>
              ))}
            </View>
            <View
              onStartShouldSetResponder={() => onPick !== undefined}
              onResponderRelease={(e) => {
                const { locationX, locationY } = e.nativeEvent;
                const row = Math.min(6, Math.max(0, Math.floor(locationY / step)));
                const mark = marks[Math.max(0, Math.floor(locationX / step)) * 7 + row];
                if (mark) onPick?.(mark.day);
              }}>
              <Svg width={width - LEFT} height={7 * step - gap} pointerEvents="none">
                {[...paths].map(([color, d]) => <Path key={color} d={d} fill={color} />)}
                {marks.map((m, i) => {
                  if (m.state !== 'rest') return null;
                  const [x, y] = at(i);
                  return <Circle key={m.day} cx={x + size / 2} cy={y + size / 2} r={size * 0.17} fill={colors.quiet} />;
                })}
                {open >= 0 ? ring(open, colors.accent) : null}
                {chosen >= 0 ? ring(chosen, colors.text) : null}
              </Svg>
            </View>
          </Row>
        </>
      ) : null}
    </View>
  );
}

/** What the squares mean. */
export function DayGridKey() {
  return (
    <Row style={styles.key}>
      <Row style={styles.name}>
        {SHADE.map((color) => <View key={color} style={[styles.sample, { backgroundColor: color }]} />)}
        <T size="small">Trained, brighter is longer</T>
      </Row>
      <Row style={styles.name}>
        <View style={[styles.sample, styles.rest]}><View style={styles.dot} /></View>
        <T size="small">Rest day</T>
      </Row>
      <Row style={styles.name}>
        <View style={styles.sample} />
        <T size="small">No training</T>
      </Row>
    </Row>
  );
}

const styles = StyleSheet.create({
  lines: { gap: 16 },
  months: { height: 22 },
  month: { position: 'absolute' },
  body: { gap: 0, alignItems: 'flex-start' },
  weekday: { position: 'absolute', fontSize: 12, lineHeight: 16 },
  key: { flexWrap: 'wrap', columnGap: 16, rowGap: 6 },
  name: { gap: 6 },
  sample: { width: 14, height: 14, borderRadius: 3, backgroundColor: colors.field },
  rest: { alignItems: 'center', justifyContent: 'center' },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.quiet },
});

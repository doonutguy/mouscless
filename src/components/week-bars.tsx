import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { WeekSum } from '@/lib/consistency';
import { formatDay } from '@/lib/dates';
import { trim } from '@/lib/numbers';

import { colors } from './theme';
import { Row, T } from './ui';

const HEIGHT = 130;

/** Training minutes of each week. A tap on a bar says what it stands for. */
export function WeekBars({ weeks }: { weeks: WeekSum[] }) {
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const most = Math.max(60, ...weeks.map((w) => w.minutes));
  const step = width / weeks.length;
  const bar = Math.min(28, step - 2);
  const chosen = Math.max(0, weeks.findIndex((w) => w.week === (picked ?? weeks[weeks.length - 1].week)));
  const { week, minutes, days } = weeks[chosen];
  /** Round on top, flat on the ground. */
  const shape = (value: number, i: number) => {
    const h = Math.max(3, (value / most) * HEIGHT);
    const r = Math.min(4, bar / 2, h);
    return `M${i * step + (step - bar) / 2},${HEIGHT}v${r - h}a${r},${r} 0 0 1 ${r},${-r}h${bar - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${h - r}z`;
  };
  return (
    <View>
      <T>
        <T bold>{chosen === weeks.length - 1 ? 'This week' : `Week of ${formatDay(week)}`}</T>
        {`: ${trim(minutes, 0)} min on ${days} ${days === 1 ? 'day' : 'days'}`}
      </T>
      <View
        accessible
        accessibilityLabel={`Minutes each week, the newest last: ${weeks.map((w) => trim(w.minutes, 0)).join(', ')}`}
        style={styles.plot}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderRelease={(e) => setPicked(weeks[Math.min(weeks.length - 1, Math.max(0, Math.floor(e.nativeEvent.locationX / step)))].week)}>
        {width > 0 ? (
          <Svg width={width} height={HEIGHT} pointerEvents="none">
            <Path d={weeks.map((w, i) => (w.minutes > 0 ? '' : shape(0, i))).join('')} fill={colors.field} />
            <Path d={weeks.map((w, i) => (w.minutes > 0 && i !== chosen ? shape(w.minutes, i) : '')).join('')} fill={colors.accent} fillOpacity={0.55} />
            {minutes > 0 ? <Path d={shape(minutes, chosen)} fill={colors.accent} /> : null}
          </Svg>
        ) : null}
      </View>
      <Row style={styles.ends}>
        <T size="small" tone="quiet">{formatDay(weeks[0].week)}</T>
        <T size="small" tone="quiet">This week</T>
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { height: HEIGHT, marginTop: 14 },
  ends: { justifyContent: 'space-between', marginTop: 6 },
});

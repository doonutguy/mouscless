import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { colors } from './theme';

const HEIGHT = 200;
const EDGE = 12;

/** The shape of the route. No map behind it: a map would need the internet. */
export function RouteShape({ route }: { route: [lat: number, lon: number][] }) {
  const [width, setWidth] = useState(0);
  if (route.length < 2) return null;
  const lats = route.map((p) => p[0]);
  // A degree of longitude gets shorter away from the equator.
  const squeeze = Math.cos((lats[0] * Math.PI) / 180);
  const xs = route.map((p) => p[1] * squeeze);
  const [left, right, bottom, top] = [Math.min(...xs), Math.max(...xs), Math.min(...lats), Math.max(...lats)];
  const scale = Math.min((width - 2 * EDGE) / (right - left || 1e-6), (HEIGHT - 2 * EDGE) / (top - bottom || 1e-6));
  const points = route.map((_, i) => [
    width / 2 + (xs[i] - (left + right) / 2) * scale,
    HEIGHT / 2 - (lats[i] - (top + bottom) / 2) * scale,
  ]);
  const [first, last] = [points[0], points[points.length - 1]];
  return (
    <View accessible accessibilityLabel="The shape of your route" style={{ height: HEIGHT }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={HEIGHT}>
          <Polyline points={points.map((p) => p.join(',')).join(' ')} fill="none" stroke={colors.accent} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
          <Circle cx={first[0]} cy={first[1]} r={6} fill={colors.text} />
          <Circle cx={last[0]} cy={last[1]} r={7} fill={colors.accent} stroke={colors.card} strokeWidth={3} />
        </Svg>
      ) : null}
    </View>
  );
}

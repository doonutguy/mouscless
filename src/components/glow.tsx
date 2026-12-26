import { useId } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { colors } from './theme';

/** On the web, gradients on one page share their names, so each needs its own. */
export function useGradientId() {
  return `g${useId().replace(/\W/g, '')}`;
}

/** A soft light behind whatever is drawn on top of it. */
export function Glow({ color = colors.accentDeep, strength = 0.38, style }: { color?: string; strength?: number; style?: StyleProp<ViewStyle> }) {
  const id = useGradientId();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={color} stopOpacity={strength} />
            <Stop offset="0.55" stopColor={color} stopOpacity={strength * 0.3} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** Fills its parent with a colour that runs from the top left to the bottom right. */
export function Gradient({ from, to }: { from: string; to: string }) {
  const id = useGradientId();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** Lets scrolling content melt into the edge of the screen. */
export function EdgeFade({ edge, height }: { edge: 'top' | 'bottom'; height: number }) {
  const id = useGradientId();
  const top = edge === 'top';
  return (
    <View pointerEvents="none" style={[styles.edge, { height }, top ? { top: 0 } : { bottom: 0 }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1={top ? '0' : '1'} x2="0" y2={top ? '1' : '0'}>
            <Stop offset="0" stopColor={colors.background} stopOpacity={1} />
            <Stop offset="0.5" stopColor={colors.background} stopOpacity={0.85} />
            <Stop offset="1" stopColor={colors.background} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ edge: { position: 'absolute', left: 0, right: 0 } });

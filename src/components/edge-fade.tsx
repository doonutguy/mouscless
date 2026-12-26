import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors } from './theme';

/** On the web, gradients on one page share their names, so each needs its own. */
export function useGradientId() {
  return `g${useId().replace(/\W/g, '')}`;
}

/** Lets scrolling content melt away under the phone's status bar. */
export function EdgeFade({ height }: { height: number }) {
  const id = useGradientId();
  return (
    <View pointerEvents="none" style={[styles.edge, { height }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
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

const styles = StyleSheet.create({ edge: { position: 'absolute', top: 0, left: 0, right: 0 } });

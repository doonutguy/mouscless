import { Pressable, StyleSheet, View } from 'react-native';

import { describeLoad, loadBar, warmUp } from '@/lib/bar';
import { trim } from '@/lib/numbers';

import { useBar } from './bar-store';
import { colors } from './theme';
import { T } from './ui';

/** Bigger plates are taller, as on a real bar. */
const HEIGHT: Record<number, number> = { 25: 34, 20: 31, 15: 28, 10: 24, 5: 19, 2.5: 15, 1.25: 11 };

/** Which plates go on each side. A tap changes the bar. */
export function BarLoad({ kg }: { kg: number | null }) {
  const [bar, change] = useBar();
  if (kg === null) return null;
  const load = loadBar(kg, bar);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${describeLoad(load, bar)}. ${bar} kg bar`} accessibilityHint="Changes the bar" onPress={change} style={styles.row}>
      <View style={styles.bar}>
        <View style={styles.sleeve} />
        {load?.side.map((p, i) => <View key={i} style={[styles.plate, { height: HEIGHT[p], width: p >= 10 ? 9 : 6 }]} />)}
        <View style={styles.end} />
      </View>
      <T size="small" bold style={styles.fill}>{describeLoad(load, bar)}</T>
      <T size="small" tone="quiet">{`${bar} kg bar`}</T>
    </Pressable>
  );
}

export function WarmUp({ kg }: { kg: number | null }) {
  const [bar] = useBar();
  const sets = kg === null ? [] : warmUp(kg, bar);
  if (sets.length === 0) return null;
  return <T size="small" tone="quiet">{`Warm up with ${sets.map((s) => `${s.reps} × ${trim(s.kg, 2)} kg`).join(', then ')}. Don’t save those.`}</T>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 36 },
  sleeve: { width: 16, height: 5, borderRadius: 2, backgroundColor: colors.quiet },
  plate: { borderRadius: 2, backgroundColor: colors.accent },
  end: { width: 8, height: 5, borderRadius: 2, backgroundColor: colors.quiet },
});

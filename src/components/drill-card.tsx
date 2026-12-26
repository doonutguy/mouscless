import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Drill } from '@/lib/drills';

import { Icon } from './icon';
import { describeDose } from './labels';
import { colors } from './theme';
import { T } from './ui';

/** Exercises in a list. Tapping one shows or hides how to do it. */
export function DrillList({ drills, hint, onPick, pickedId }: {
  drills: Drill[];
  /** A line under the name, such as what to lift. */
  hint?: (drill: Drill) => string | null;
  /** When given, tapping picks the exercise instead of opening it. */
  onPick?: (drill: Drill) => void;
  pickedId?: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <View style={styles.list}>
      {drills.map((d) => {
        const note = hint?.(d);
        const shown = open === d.id || pickedId === d.id;
        const still = onPick !== undefined && !d.log;
        return (
          <Pressable
            key={d.id}
            accessibilityRole="button"
            accessibilityState={onPick ? { selected: pickedId === d.id } : { expanded: shown }}
            onPress={() => (onPick && !still ? onPick(d) : setOpen(open === d.id ? null : d.id))}
            style={({ pressed }) => [styles.drill, pickedId === d.id && styles.picked, pressed && { opacity: 0.8 }]}>
            <View style={styles.line}>
              <T bold style={styles.fill}>{d.name}</T>
              <T bold tone="accent" style={styles.dose}>{describeDose(d.dose)}</T>
              {onPick ? null : <Icon name="next" color={colors.quiet} size={20} />}
            </View>
            {note ? <T size="small" bold>{note}</T> : null}
            {shown ? <T size="small" tone="quiet">{d.how}</T> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { gap: 8 },
  drill: { minHeight: 56, justifyContent: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, borderWidth: 2, borderColor: colors.field, backgroundColor: colors.field },
  picked: { borderColor: colors.accent },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dose: { flexShrink: 1, textAlign: 'right' },
});

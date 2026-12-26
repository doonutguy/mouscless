import { Pressable, StyleSheet } from 'react-native';

import { colors } from './theme';
import { Row, T } from './ui';

const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const daysText = (days: number[]) => (days.length === 7 ? 'every day' : days.map((d) => NAMES[d]).join(', '));

/** 0 is Monday. */
export function WeekdayPicker({ days, onChange }: { days: number[]; onChange: (days: number[]) => void }) {
  return (
    <Row style={styles.week}>
      {NAMES.map((name, i) => {
        const on = days.includes(i);
        return (
          <Pressable
            key={name}
            accessibilityRole="checkbox"
            accessibilityLabel={name}
            accessibilityState={{ checked: on }}
            onPress={() => onChange(on ? days.filter((d) => d !== i) : [...days, i].sort((a, b) => a - b))}
            style={[styles.weekday, on && { backgroundColor: colors.text }]}>
            <T size="small" bold={on} maxFontSizeMultiplier={1.15} style={on && { color: colors.background }}>{name}</T>
          </Pressable>
        );
      })}
    </Row>
  );
}

const styles = StyleSheet.create({
  week: { gap: 5 },
  weekday: { flex: 1, minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.field },
});

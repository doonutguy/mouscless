import { Pressable, StyleSheet } from 'react-native';

import { AVOIDS, describeWarning, warningsFor, type Avoid } from '@/lib/avoid';
import { setAvoided, type Db } from '@/lib/db';

import { colors } from './theme';
import { Card, Row, T } from './ui';

/** Picked on the phone and kept on the phone. */
export function AvoidCard({ db, avoid, onChange }: { db: Db; avoid: ReadonlySet<Avoid>; onChange: () => Promise<void> }) {
  return (
    <Card>
      <T size="heading">Foods I avoid</T>
      <T tone="quiet">Tap what you don’t eat. It stays out of recipes and meal ideas, and the food log warns you about it.</T>
      <Row style={styles.chips}>
        {AVOIDS.map(({ value, label }) => {
          const on = avoid.has(value);
          return (
            <Pressable
              key={value}
              accessibilityRole="checkbox"
              accessibilityLabel={`Avoid ${label.toLowerCase()}`}
              accessibilityState={{ checked: on }}
              onPress={async () => {
                await setAvoided(db, value, !on);
                await onChange();
              }}
              style={[styles.chip, { backgroundColor: on ? colors.danger : colors.field }]}>
              <T bold={on} tone={on ? 'onAccent' : 'text'}>{label}</T>
            </Pressable>
          );
        })}
      </Row>
      <T size="small" tone="quiet">The app goes by names and a public database, so it can miss something. With an allergy, always read the packet.</T>
    </Card>
  );
}

/** Shows nothing when there is nothing to warn about. */
export function FoodWarnings({ food, avoid }: { food: { name: string; contains?: string | null }; avoid: ReadonlySet<Avoid> }) {
  const warnings = warningsFor(food, avoid);
  if (warnings.length === 0) return null;
  return <T size="small" tone="danger">{warnings.map(describeWarning).join(' · ')}</T>;
}

const styles = StyleSheet.create({
  chips: { flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 48, borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center' },
});

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FoodWarnings } from '@/components/avoid-card';
import { kcal } from '@/components/labels';
import { Sources } from '@/components/proof';
import { colors } from '@/components/theme';
import { Button, Card, Choice, Field, Row, Screen, Stat, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import type { Avoid } from '@/lib/avoid';
import { formatDay, today } from '@/lib/dates';
import { addFoodEntry, getAvoided, type Db } from '@/lib/db';
import { countDish, describePlate, NO_EXTRAS, nameMeal, PLATES, searchDishes, type Dish, type Extras, type Plate } from '@/lib/dishes';

const load = (db: Db) => getAvoided(db);

const EXTRAS: { key: keyof Extras; label: string; note: string }[] = [
  { key: 'meat', label: 'Extra meat', note: 'A piece the size of your palm' },
  { key: 'oil', label: 'Extra oil', note: 'A tablespoon, for a glossy or oily plate' },
  { key: 'bread', label: 'Bread', note: 'A quarter of a baguette' },
];
const MOST = 5;

/** For food someone else cooked and nobody weighed. */
export default function HomeFood() {
  const day = useLocalSearchParams<{ day?: string }>().day ?? today();
  const router = useRouter();
  const { db, data: avoid } = useLoad(load);
  const [dish, setDish] = useState<Dish | null>(null);
  const [search, setSearch] = useState('');
  if (!avoid) return <Screen>{null}</Screen>;

  if (dish) {
    return (
      <PlateForm
        dish={dish}
        day={day}
        avoid={avoid}
        onCancel={() => setDish(null)}
        onSave={async (name, food) => {
          await addFoodEntry(db, { day, food_id: null, name, amount: 1, unit: 'portion', ...food });
          router.back();
        }}
      />
    );
  }
  const dishes = searchDishes(search);
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Home cooking' }} />
      <T tone="quiet">No scale needed. Pick the dish, then the size of your plate.</T>
      <Field label="Search a dish" numeric={false} value={search} onChange={setSearch} />
      {dishes.length > 0 ? (
        <Card style={styles.list}>
          {dishes.map((d, i) => (
            <Pressable
              key={d.id}
              accessibilityRole="button"
              onPress={() => setDish(d)}
              style={[styles.option, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
              <T style={styles.fill}>{d.name}</T>
              <T size="small" tone="quiet">{`about ${roughly(countDish(d, 'normal', NO_EXTRAS).kcal)}`}</T>
            </Pressable>
          ))}
        </Card>
      ) : (
        <T>That dish isn't here. Pick the one that looks most like it, or add it as a new food.</T>
      )}
      <Button label="Other food" onPress={() => router.replace({ pathname: '/add-food', params: { day } })} />
    </Screen>
  );
}

/** An estimate by eye doesn't deserve exact digits. */
const roughly = (n: number) => kcal(Math.round(n / 10) * 10);

function PlateForm({ dish, day, avoid, onSave, onCancel }: {
  dish: Dish;
  day: string;
  avoid: ReadonlySet<Avoid>;
  onSave: (name: string, food: { kcal: number; protein_g: number }) => Promise<void>;
  onCancel: () => void;
}) {
  const [plate, setPlate] = useState<Plate>('normal');
  const [extras, setExtras] = useState<Extras>(NO_EXTRAS);
  const [saving, setSaving] = useState(false);
  const total = countDish(dish, plate, extras);

  const save = async () => {
    setSaving(true);
    try {
      await onSave(nameMeal(dish, plate, extras), total);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen footer={<Button label={`Add to ${formatDay(day).toLowerCase()}`} kind="main" disabled={saving} onPress={save} />}>
      <Stack.Screen options={{ title: 'Your plate' }} />
      <Card>
        <T size="heading">{dish.name}</T>
        <FoodWarnings food={{ name: dish.name }} avoid={avoid} />
        <Choice label="Your plate was" options={PLATES} value={plate} onChange={setPlate} />
        <T size="small" tone="quiet">{`That is about ${describePlate(dish, plate)}.`}</T>
        {EXTRAS.map(({ key, label, note }) => (
          <Row key={key}>
            <View style={styles.fill}>
              <T>{label}</T>
              <T size="small" tone="quiet">{note}</T>
            </View>
            <Button
              label="−"
              accessibilityLabel={`Less: ${label}`}
              disabled={extras[key] === 0}
              onPress={() => setExtras({ ...extras, [key]: extras[key] - 1 })}
              style={styles.step}
            />
            <T size="title" style={styles.count}>{extras[key]}</T>
            <Button
              label="+"
              accessibilityLabel={`More: ${label}`}
              disabled={extras[key] === MOST}
              onPress={() => setExtras({ ...extras, [key]: extras[key] + 1 })}
              style={styles.step}
            />
          </Row>
        ))}
        <Row>
          <Stat label="Calories, about" value={roughly(total.kcal)} style={styles.fill} />
          <Stat label="Protein, about" value={kcal(total.protein_g)} unit="g" style={styles.fill} />
        </Row>
      </Card>
      <Card>
        <T tone="quiet">A guess by eye is often more than a quarter off. Judge your plates the same way each time, and your weight trend can still correct your target.</T>
        <Sources ids={['plateguess', 'simplelog']} />
      </Card>
      <Button label="Other dish" onPress={onCancel} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { paddingVertical: 4, gap: 0 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8 },
  step: { minWidth: 56 },
  count: { minWidth: 28, textAlign: 'center' },
});

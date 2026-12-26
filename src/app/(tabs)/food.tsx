import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { describeAmount, kcal, roundTarget } from '@/components/labels';
import { useColors } from '@/components/theme';
import { Button, Card, DayPicker, Meter, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import type { Correction } from '@/lib/correction';
import { addDays, today } from '@/lib/dates';
import { loadDayTarget } from '@/lib/day-target';
import { copyFoodEntries, deleteFoodEntry, isFullDay, listFoodEntries, setFullDay, type Db } from '@/lib/db';
import { proteinTarget } from '@/lib/food';

export default function FoodScreen() {
  const router = useRouter();
  const colors = useColors();
  // Null follows the calendar, so the tab doesn't stay on yesterday overnight.
  const [picked, setPicked] = useState<string | null>(null);
  const load = useCallback(
    async (d: Db) => {
      const day = picked ?? today();
      const [{ target, correction, weight }, entries, before, full] = await Promise.all([
        loadDayTarget(d, day),
        listFoodEntries(d, day),
        listFoodEntries(d, addDays(day, -1)),
        isFullDay(d, day),
      ]);
      return { day, target, correction, weight, entries, before, full };
    },
    [picked],
  );
  const { db, data, reload } = useLoad(load);
  const [selected, setSelected] = useState<number | null>(null);
  const [copying, setCopying] = useState(false);
  if (!data) return <Screen top>{null}</Screen>;

  const { day, target, correction, weight, entries, before, full } = data;
  const eaten = entries.reduce((sum, e) => sum + e.kcal, 0);
  const protein = entries.reduce((sum, e) => sum + e.protein_g, 0);
  const aim = target ? roundTarget(target.target) : null;
  const left = aim === null ? null : aim - eaten;

  return (
    <Screen top>
      <T size="title" accessibilityRole="header">Food</T>
      <Card>
        <DayPicker day={day} onChange={(d) => setPicked(d === today() ? null : d)} />
        <View>
          <T tone="quiet">{left === null ? 'Calories eaten' : left >= 0 ? 'Calories left' : 'Calories over'}</T>
          <T size="hero">{kcal(left === null ? eaten : Math.abs(left))}</T>
        </View>
        {aim !== null ? <Meter label="Calories" value={eaten} goal={aim} text={`${kcal(eaten)} of ${kcal(aim)}`} /> : null}
        {target && weight ? (
          <Meter label="Protein" value={protein} goal={proteinTarget(weight)} text={`${kcal(protein)} of about ${kcal(proteinTarget(weight))} g`} />
        ) : (
          <T tone="quiet">{`${kcal(protein)} g protein`}</T>
        )}
        <Button label="Add food" kind="main" onPress={() => router.push({ pathname: '/add-food', params: { day } })} />
      </Card>

      {entries.length > 0 ? (
        <Card style={styles.list}>
          {entries.map((e, i) => (
            <View key={e.id} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }}>
              <Pressable
                accessibilityRole="button"
                accessibilityHint="Shows a delete button"
                onPress={() => setSelected(selected === e.id ? null : e.id)}
                style={styles.entry}>
                <View style={styles.fill}>
                  <T>{e.name}</T>
                  <T size="small" tone="quiet">{`${describeAmount(e.amount, e.unit)} · ${kcal(e.protein_g)} g protein`}</T>
                </View>
                <T bold>{kcal(e.kcal)}</T>
              </Pressable>
              {selected === e.id ? (
                <Button
                  label="Delete this food"
                  kind="danger"
                  style={styles.remove}
                  onPress={async () => {
                    await deleteFoodEntry(db, e.id);
                    setSelected(null);
                    await reload();
                  }}
                />
              ) : null}
            </View>
          ))}
        </Card>
      ) : before.length > 0 ? (
        <Button
          label="Same as the day before"
          disabled={copying}
          onPress={async () => {
            setCopying(true);
            try {
              await copyFoodEntries(db, addDays(day, -1), day);
              await reload();
            } finally {
              setCopying(false);
            }
          }}
        />
      ) : null}

      {entries.length > 0 ? (
        <Card>
          <T size="heading">{full ? 'This day is complete' : 'Is that everything you ate?'}</T>
          <T tone="quiet">
            {full
              ? 'It helps the app learn what your body really burns.'
              : 'Only mark a day complete when nothing is missing. A forgotten meal would make your target too low.'}
          </T>
          <Button
            label={full ? 'Something is missing' : 'Yes, day complete'}
            onPress={async () => {
              await setFullDay(db, day, !full);
              await reload();
            }}
          />
        </Card>
      ) : null}

      {target && correction ? <CorrectionCard correction={correction} /> : null}
    </Screen>
  );
}

function CorrectionCard({ correction: c }: { correction: Correction }) {
  return (
    <Card>
      <T size="heading">Your real burn</T>
      {c.ready ? (
        <T>
          {c.kcal === 0
            ? 'Your food and weight agree with the formula, so the target stays as it is.'
            : `Your food and weight show you burn about ${kcal(Math.abs(c.kcal))} calories a day ${c.kcal > 0 ? 'more' : 'less'} than the formula says. The target already includes that.`}
        </T>
      ) : (
        <>
          <T tone="quiet">The target is still a formula's guess. Your own numbers will correct it.</T>
          <Meter label="Complete food days" value={c.fullDays} goal={c.needDays} text={`${c.fullDays} of ${c.needDays}`} />
          {c.needWeighIns ? <T>Also weigh in at least 4 times, spread over 2 weeks or more.</T> : null}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { paddingVertical: 4, gap: 0 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
  remove: { marginBottom: 12 },
});

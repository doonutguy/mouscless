import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Rings } from '@/components/gauges';
import { describeAmount, kcal, roundTarget } from '@/components/labels';
import { Sources } from '@/components/proof';
import { colors } from '@/components/theme';
import { Button, Card, DayPicker, Meter, PageTitle, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import type { Correction } from '@/lib/correction';
import { addDays, today } from '@/lib/dates';
import { loadDayTarget } from '@/lib/day-target';
import { copyFoodEntries, deleteFoodEntry, isFullDay, listFoodEntries, setFullDay, type Db } from '@/lib/db';
import { proteinTarget } from '@/lib/food';

export default function FoodScreen() {
  const router = useRouter();
  // Null follows the calendar, so the tab doesn't stay on yesterday overnight.
  const [picked, setPicked] = useState<string | null>(null);
  const load = useCallback(
    async (d: Db) => {
      const day = picked ?? today();
      const [{ profile, target, correction, weight }, entries, before, full] = await Promise.all([
        loadDayTarget(d, day),
        listFoodEntries(d, day),
        listFoodEntries(d, addDays(day, -1)),
        isFullDay(d, day),
      ]);
      return { day, profile, target, correction, weight, entries, before, full };
    },
    [picked],
  );
  const { db, data, reload } = useLoad(load);
  const [selected, setSelected] = useState<number | null>(null);
  const [copying, setCopying] = useState(false);
  if (!data) return <Screen top>{null}</Screen>;

  const { day, profile, target, correction, weight, entries, before, full } = data;
  const eaten = entries.reduce((sum, e) => sum + e.kcal, 0);
  const protein = entries.reduce((sum, e) => sum + e.protein_g, 0);
  const aim = target ? roundTarget(target.target) : null;

  return (
    <Screen top>
      <PageTitle title="Food" />
      <DayPicker day={day} onChange={(d) => setPicked(d === today() ? null : d)} />
      <Card>
        {aim !== null && weight ? (
          <>
            <View style={styles.rings}>
              <Rings
                size={236}
                rings={[
                  { share: eaten / aim, color: colors.accent },
                  { share: protein / proteinTarget(weight, profile?.goal), color: colors.text },
                ]}>
                <T size="hero" maxFontSizeMultiplier={1} style={styles.left}>{kcal(Math.abs(aim - eaten))}</T>
                <T size="small" tone="quiet">{eaten <= aim ? 'Calories left' : 'Calories over'}</T>
              </Rings>
            </View>
            <Row>
              <Key color={colors.accent} label="Calories" text={`${kcal(eaten)} of ${kcal(aim)}`} />
              <Key color={colors.text} label="Protein" text={`${kcal(protein)} of about ${kcal(proteinTarget(weight, profile?.goal))} g`} />
            </Row>
            <Sources ids={profile?.goal === 'lose' ? ['proteinstand', 'protein'] : ['protein', 'proteinstand']} />
          </>
        ) : (
          <View>
            <T tone="quiet">Calories eaten</T>
            <T size="hero" maxFontSizeMultiplier={1.15}>{kcal(eaten)}</T>
            <T tone="quiet">{`${kcal(protein)} g protein`}</T>
          </View>
        )}
        <Row>
          <Button label="Add food" icon="add" kind="main" onPress={() => router.push({ pathname: '/add-food', params: { day } })} style={styles.fill} />
          <Button label="Home cooking" icon="home" onPress={() => router.push({ pathname: '/home-food', params: { day } })} style={styles.fill} />
        </Row>
        <Button label="What can I cook?" onPress={() => router.push('/recipes')} />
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
                <T size="title">{kcal(e.kcal)}</T>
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

/** Says in words what one ring shows. */
function Key({ color, label, text }: { color: string; label: string; text: string }) {
  return (
    <Row style={styles.fill}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <View style={styles.fill}>
        <T size="small" tone="quiet">{label}</T>
        <T size="small" bold>{text}</T>
      </View>
    </Row>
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
  rings: { alignItems: 'center', paddingVertical: 6 },
  left: { fontSize: 62, lineHeight: 72 },
  dot: { width: 12, height: 12, borderRadius: 3 },
  list: { paddingVertical: 4, gap: 0 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
  remove: { marginBottom: 12 },
});

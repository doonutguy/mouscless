import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BarcodeScanner } from '@/components/barcode-scanner';
import { describeAmount, kcal, PERS, UNITS } from '@/components/labels';
import { useColors } from '@/components/theme';
import { Button, Card, Choice, Field, Row, Screen, Stepper, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { lookUpBarcode } from '@/lib/barcode';
import { formatDay, today } from '@/lib/dates';
import { addFoodEntry, deleteFood, getLastAmount, listFoods, saveFood, type Db } from '@/lib/db';
import { nutritionOf, unitsFor, type Food, type FoodDraft, type Per, type Unit } from '@/lib/food';
import { parseInRange, trim } from '@/lib/numbers';

const BLANK: FoodDraft = { name: '', per: '100g', kcal: null, protein_g: null, portion_g: null, barcode: null };

type Step =
  | { at: 'pick' }
  | { at: 'scan' }
  | { at: 'edit'; draft: FoodDraft; note?: string }
  | { at: 'amount'; food: Food; last: { amount: number; unit: Unit } | null };

export default function AddFood() {
  const day = useLocalSearchParams<{ day?: string }>().day ?? today();
  const router = useRouter();
  const { db, data: foods, reload } = useLoad(listFoods);
  const [step, setStep] = useState<Step>({ at: 'pick' });
  if (!foods) return <Screen>{null}</Screen>;

  const choose = async (food: Food) => setStep({ at: 'amount', food, last: await getLastAmount(db, food.id) });

  if (step.at === 'scan') {
    return (
      <BarcodeScanner
        onCancel={() => setStep({ at: 'pick' })}
        onCode={async (barcode) => {
          const known = foods.find((f) => f.barcode === barcode);
          if (known) return choose(known);
          const blank = { ...BLANK, barcode };
          try {
            const draft = await lookUpBarcode(barcode);
            setStep(
              draft
                ? { at: 'edit', draft, note: 'Strangers typed these numbers in, so check them against the label.' }
                : { at: 'edit', draft: blank, note: 'This barcode is not in the database. Copy the numbers from the label once, and the app will remember them.' },
            );
          } catch {
            setStep({ at: 'edit', draft: blank, note: 'The food database did not answer. Check your internet, or copy the numbers from the label.' });
          }
        }}
      />
    );
  }
  if (step.at === 'edit') {
    return (
      <EditFood
        db={db}
        draft={step.draft}
        note={step.note}
        onSaved={async (food) => {
          await reload();
          await choose(food);
        }}
        onDeleted={async () => {
          await reload();
          setStep({ at: 'pick' });
        }}
        onCancel={() => {
          const food = foods.find((f) => f.id === step.draft.id);
          if (food) choose(food);
          else setStep({ at: 'pick' });
        }}
      />
    );
  }
  if (step.at === 'amount') {
    const { food, last } = step;
    return (
      <AmountForm
        food={food}
        last={last}
        day={day}
        onEdit={() => setStep({ at: 'edit', draft: food })}
        onCancel={() => setStep({ at: 'pick' })}
        onSave={async (amount, unit) => {
          await addFoodEntry(db, { day, food_id: food.id, name: food.name, amount, unit, ...nutritionOf(food, amount, unit) });
          router.back();
        }}
      />
    );
  }
  return <Picker foods={foods} onPick={choose} onScan={() => setStep({ at: 'scan' })} onNew={(name) => setStep({ at: 'edit', draft: { ...BLANK, name } })} />;
}

function Picker({ foods, onPick, onScan, onNew }: {
  foods: Food[];
  onScan: () => void;
  onPick: (food: Food) => void;
  onNew: (name: string) => void;
}) {
  const colors = useColors();
  const [search, setSearch] = useState('');
  const words = search.trim().toLowerCase().split(/\s+/);
  const found = foods.filter((f) => words.every((w) => f.name.toLowerCase().includes(w)));
  const isNew = !foods.some((f) => f.name.toLowerCase() === search.trim().toLowerCase());
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Add food' }} />
      <Field label="Search your foods" numeric={false} value={search} onChange={setSearch} />
      <Button label="Scan a barcode" onPress={onScan} />
      {isNew ? (
        <Button label={search.trim() ? `Add “${search.trim()}” as a new food` : 'New food or meal'} onPress={() => onNew(search.trim())} />
      ) : null}
      {found.length > 0 ? (
        <Card style={styles.list}>
          {found.map((f, i) => (
            <Pressable
              key={f.id}
              accessibilityRole="button"
              onPress={() => onPick(f)}
              style={[styles.option, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
              <T style={styles.fill}>{f.name}</T>
              <T size="small" tone="quiet">{`${kcal(f.kcal)} per ${f.per === '100g' ? '100 g' : 'portion'}`}</T>
            </Pressable>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

function AmountForm({ food, last, day, onSave, onEdit, onCancel }: {
  food: Food;
  last: { amount: number; unit: Unit } | null;
  day: string;
  onSave: (amount: number, unit: Unit) => Promise<void>;
  onEdit: () => void;
  onCancel: () => void;
}) {
  const units = unitsFor(food);
  // The food may have been changed since, so the last unit may be gone.
  const start = last && units.includes(last.unit) ? last : { amount: units[0] === 'g' ? 100 : 1, unit: units[0] };
  const [unit, setUnit] = useState<Unit>(start.unit);
  const [text, setText] = useState(trim(start.amount, 2));
  const [problem, setProblem] = useState(false);
  const [saving, setSaving] = useState(false);
  const max = unit === 'g' ? 5000 : 50;
  const amount = parseInRange(text, 0.1, max);
  const total = nutritionOf(food, amount ?? 0, unit);

  const save = async () => {
    if (amount === null) return setProblem(true);
    setSaving(true);
    try {
      await onSave(amount, unit);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen footer={<Button label={`Add to ${formatDay(day).toLowerCase()}`} kind="main" disabled={saving} onPress={save} />}>
      <Stack.Screen options={{ title: 'How much?' }} />
      <Card>
        <T size="heading">{food.name}</T>
        {units.length > 1 ? (
          <Choice
            options={UNITS.filter((u) => units.includes(u.value))}
            value={unit}
            onChange={(u) => {
              setUnit(u);
              setText(u === 'g' ? trim(food.portion_g ?? 100, 0) : '1');
            }}
          />
        ) : null}
        <Stepper
          label={unit === 'g' ? 'Weight' : 'Portions'}
          unit={unit === 'g' ? 'g' : undefined}
          value={text}
          onChange={setText}
          step={unit === 'g' ? 10 : 0.5}
        />
        {unit === 'portion' && food.portion_g ? (
          <T size="small" tone="quiet">{`One portion is about ${describeAmount(food.portion_g, 'g')}.`}</T>
        ) : null}
        <Row>
          <Total label="Calories" value={kcal(total.kcal)} />
          <Total label="Protein" value={`${trim(total.protein_g)} g`} />
        </Row>
        {problem && amount === null ? (
          <T tone="danger" accessibilityLiveRegion="polite">{`Type an amount up to ${kcal(max)}.`}</T>
        ) : null}
      </Card>
      <Row>
        <Button label="Other food" onPress={onCancel} style={styles.fill} />
        <Button label="Fix its numbers" onPress={onEdit} style={styles.fill} />
      </Row>
    </Screen>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fill}>
      <T size="small" tone="quiet">{label}</T>
      <T size="title">{value}</T>
    </View>
  );
}

function EditFood({ db, draft, note, onSaved, onDeleted, onCancel }: {
  db: Db;
  draft: FoodDraft;
  note?: string;
  onSaved: (food: Food) => Promise<void>;
  onDeleted: () => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(draft.name);
  const [per, setPer] = useState<Per>(draft.per);
  const [calories, setCalories] = useState(draft.kcal === null ? '' : trim(draft.kcal));
  const [protein, setProtein] = useState(draft.protein_g === null ? '' : trim(draft.protein_g));
  const [portion, setPortion] = useState(draft.portion_g ? trim(draft.portion_g) : '');
  const [problem, setProblem] = useState<string | null>(null);
  const [sure, setSure] = useState(false);

  const save = async () => {
    const max = per === '100g' ? 900 : 5000;
    const maxProtein = per === '100g' ? 100 : 500;
    const energy = parseInRange(calories, 0, max);
    const grams = protein.trim() ? parseInRange(protein, 0, maxProtein) : 0;
    const weight = per === '100g' && portion.trim() ? parseInRange(portion, 1, 5000) : null;
    if (!name.trim()) return setProblem('Give the food a name.');
    if (energy === null) return setProblem(`Calories should be a number from 0 to ${max}. Labels call them kcal.`);
    if (grams === null) return setProblem(`Protein should be from 0 to ${maxProtein} g.`);
    if (per === '100g' && portion.trim() && weight === null) return setProblem('One portion should be from 1 to 5000 g.');
    const saved = await saveFood(db, { id: draft.id, barcode: draft.barcode, name, per, kcal: energy, protein_g: grams, portion_g: weight });
    if (!saved) return setProblem('You already have a food with this name.');
    await onSaved(saved);
  };

  return (
    <Screen footer={<Button label="Save food" kind="main" onPress={save} />}>
      <Stack.Screen options={{ title: draft.id !== undefined ? 'Fix food' : 'New food' }} />
      <Card>
        {note ? <T>{note}</T> : null}
        <Field label="Name" numeric={false} value={name} onChange={setName} />
        <Choice label="The numbers are for" options={PERS} value={per} onChange={setPer} />
        <Row>
          <Field label="Calories" unit="kcal" value={calories} onChange={setCalories} style={styles.fill} />
          <Field label="Protein" unit="g" value={protein} onChange={setProtein} style={styles.fill} />
        </Row>
        {per === '100g' ? (
          <Field label="One portion weighs" unit="g" placeholder="Optional" value={portion} onChange={setPortion} />
        ) : null}
        {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
        {draft.id !== undefined ? <T size="small" tone="quiet">Changes count from now on. Food you already logged stays as it was.</T> : null}
      </Card>
      <Row>
        <Button label="Cancel" onPress={onCancel} style={styles.fill} />
        {draft.id !== undefined ? (
          <Button
            label={sure ? 'Delete for good' : 'Delete food'}
            kind="danger"
            style={styles.fill}
            onPress={async () => {
              if (!sure) return setSure(true);
              await deleteFood(db, draft.id!);
              await onDeleted();
            }}
          />
        ) : null}
      </Row>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { paddingVertical: 4, gap: 0 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8 },
});

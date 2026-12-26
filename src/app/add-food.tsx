import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FoodWarnings } from '@/components/avoid-card';
import { BarcodeScanner } from '@/components/barcode-scanner';
import { describeAmount, kcal, PERS, UNITS } from '@/components/labels';
import { colors } from '@/components/theme';
import { Button, Card, Choice, Field, Row, Screen, Stat, Stepper, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import type { Avoid } from '@/lib/avoid';
import { lookUpBarcode } from '@/lib/barcode';
import { formatDay, today } from '@/lib/dates';
import {
  addFoodEntry,
  addWaitingBarcode,
  deleteFood,
  getAvoided,
  getLastAmount,
  listFoods,
  listWaitingBarcodes,
  removeWaitingBarcode,
  saveFood,
  type Db,
} from '@/lib/db';
import { nutritionOf, unitsFor, type Food, type FoodDraft, type Per, type Unit } from '@/lib/food';
import { searchBook, type BookFood } from '@/lib/food-book';
import bookData from '@/lib/food-book.json';
import { parseInRange, trim } from '@/lib/numbers';

const BOOK = bookData as BookFood[];
const CHECK_LABEL = 'Strangers typed these numbers in, so check them against the label.';

const BLANK: FoodDraft = { name: '', per: '100g', kcal: null, protein_g: null, portion_g: null, barcode: null, contains: null };

const load = async (db: Db) => ({ foods: await listFoods(db), avoid: await getAvoided(db) });

type Step =
  | { at: 'pick' }
  | { at: 'scan' }
  | { at: 'edit'; draft: FoodDraft; note?: string }
  | { at: 'amount'; food: Food; last: { amount: number; unit: Unit } | null };

export default function AddFood() {
  const day = useLocalSearchParams<{ day?: string }>().day ?? today();
  const router = useRouter();
  const { db, data, reload } = useLoad(load);
  const [step, setStep] = useState<Step>({ at: 'pick' });
  const [found, setFound] = useState<FoodDraft[]>([]);

  // Packets scanned without internet are tried again each time this screen opens.
  useEffect(() => {
    let open = true;
    (async () => {
      for (const barcode of await listWaitingBarcodes(db)) {
        const draft = await lookUpBarcode(barcode);
        if (!open) return;
        if (draft) setFound((all) => [...all, draft]);
        else await removeWaitingBarcode(db, barcode);
      }
    })().catch(() => {
      // Still offline. They stay in the queue for next time.
    });
    return () => {
      open = false;
    };
  }, [db]);
  if (!data) return <Screen>{null}</Screen>;
  const { foods, avoid } = data;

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
                ? { at: 'edit', draft, note: CHECK_LABEL }
                : { at: 'edit', draft: blank, note: 'This barcode is not in the database. Copy the numbers from the label once, and the app will remember them.' },
            );
          } catch {
            await addWaitingBarcode(db, barcode);
            setStep({
              at: 'edit',
              draft: blank,
              note: 'No answer from the internet. Copy the numbers from the label now, or cancel, and the app looks this packet up when you are back online.',
            });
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
        avoid={avoid}
        note={step.note}
        onSaved={async (food) => {
          if (food.barcode) await removeWaitingBarcode(db, food.barcode);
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
        avoid={avoid}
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
  return (
    <Picker
      foods={foods}
      avoid={avoid}
      found={found.filter((d) => !foods.some((f) => f.barcode === d.barcode))}
      onFound={(draft) => setStep({ at: 'edit', draft, note: CHECK_LABEL })}
      onBook={async ([name, energy, protein]) => {
        const food = await saveFood(db, { ...BLANK, name, kcal: energy, protein_g: protein });
        await reload();
        if (food) await choose(food);
      }}
      onPick={choose}
      onScan={() => setStep({ at: 'scan' })}
      onNew={(name) => setStep({ at: 'edit', draft: { ...BLANK, name } })}
    />
  );
}

function Picker({ foods, avoid, found: scanned, onFound, onBook, onPick, onScan, onNew }: {
  foods: Food[];
  avoid: ReadonlySet<Avoid>;
  /** Packets scanned earlier without internet, and looked up since. */
  found: FoodDraft[];
  onFound: (draft: FoodDraft) => void;
  onBook: (food: BookFood) => void;
  onScan: () => void;
  onPick: (food: Food) => void;
  onNew: (name: string) => void;
}) {
  const [search, setSearch] = useState('');
  const words = search.trim().toLowerCase().split(/\s+/);
  const found = foods.filter((f) => words.every((w) => f.name.toLowerCase().includes(w)));
  const isNew = !foods.some((f) => f.name.toLowerCase() === search.trim().toLowerCase());
  const book = searchBook(BOOK, search, 25).filter(([name]) => !foods.some((f) => f.name.toLowerCase() === name.toLowerCase()));
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Add food' }} />
      <Field label="Search your foods" numeric={false} value={search} onChange={setSearch} />
      <Button label="Scan a barcode" icon="scan" onPress={onScan} />
      {scanned.length > 0 ? (
        <Card>
          <T size="heading">Found since your last scan</T>
          {scanned.map((d) => <Button key={d.barcode} label={d.name || `Packet ${d.barcode}`} onPress={() => onFound(d)} />)}
        </Card>
      ) : null}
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
              <View style={styles.fill}>
                <T>{f.name}</T>
                <FoodWarnings food={f} avoid={avoid} />
              </View>
              <T size="small" tone="quiet">{`${kcal(f.kcal)} per ${f.per === '100g' ? '100 g' : 'portion'}`}</T>
            </Pressable>
          ))}
        </Card>
      ) : null}
      {book.length > 0 ? (
        <>
          <T size="heading">From the food book</T>
          <Card style={styles.list}>
            {book.map((food, i) => (
              <Pressable
                key={food[0]}
                accessibilityRole="button"
                onPress={() => onBook(food)}
                style={[styles.option, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
                <View style={styles.fill}>
                  <T>{food[0]}</T>
                  <FoodWarnings food={{ name: food[0] }} avoid={avoid} />
                </View>
                <T size="small" tone="quiet">{`${kcal(food[1])} per 100 g`}</T>
              </Pressable>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function AmountForm({ food, avoid, last, day, onSave, onEdit, onCancel }: {
  food: Food;
  avoid: ReadonlySet<Avoid>;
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
        <FoodWarnings food={food} avoid={avoid} />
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
          <Stat label="Calories" value={kcal(total.kcal)} style={styles.fill} />
          <Stat label="Protein" value={trim(total.protein_g)} unit="g" style={styles.fill} />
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

function EditFood({ db, draft, avoid, note, onSaved, onDeleted, onCancel }: {
  db: Db;
  draft: FoodDraft;
  avoid: ReadonlySet<Avoid>;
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
    const saved = await saveFood(db, { id: draft.id, barcode: draft.barcode, contains: draft.contains, name, per, kcal: energy, protein_g: grams, portion_g: weight });
    if (!saved) return setProblem('You already have a food with this name.');
    await onSaved(saved);
  };

  return (
    <Screen footer={<Button label="Save food" kind="main" onPress={save} />}>
      <Stack.Screen options={{ title: draft.id !== undefined ? 'Fix food' : 'New food' }} />
      <Card>
        {note ? <T>{note}</T> : null}
        <FoodWarnings food={{ name, contains: draft.contains }} avoid={avoid} />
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

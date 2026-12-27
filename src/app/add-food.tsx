import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FoodWarnings } from '@/components/avoid-card';
import { BarcodeScanner } from '@/components/barcode-scanner';
import { describeAmount, kcal, PERS, UNITS } from '@/components/labels';
import { LabelCamera } from '@/components/label-camera';
import { colors } from '@/components/theme';
import { Button, Card, Choice, Field, Row, Screen, Stat, Stepper, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { canReadLabels } from '@/devices/label';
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
import { nutritionOf, quickAmounts, unitsFor, type Food, type FoodDraft, type Per, type Unit } from '@/lib/food';
import { searchBook, type BookFood } from '@/lib/food-book';
import bookData from '@/lib/food-book.json';
import { parseInRange, trim } from '@/lib/numbers';
import { packToDraft, searchPacks, type Pack } from '@/lib/packs';
import packData from '@/lib/packs.json';

const BOOK = bookData as BookFood[];
const PACKS = packData as Pack[];
const CHECK_LABEL = 'Strangers typed these numbers in, so check them against the label.';
const NEW_PACKET = 'This packet is new. Read its label once, and the app remembers it.';

const BLANK: FoodDraft = { name: '', per: '100g', kcal: null, protein_g: null, portion_g: null, barcode: null, contains: null, pack_g: null };

const load = async (db: Db) => ({ foods: await listFoods(db), avoid: await getAvoided(db) });

type Step =
  | { at: 'pick' }
  | { at: 'scan' }
  | { at: 'label'; draft: FoodDraft; note?: string }
  | { at: 'edit'; draft: FoodDraft; note?: string }
  | { at: 'amount'; food: Food; last: { amount: number; unit: Unit } | null; note?: string };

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

  const choose = async (food: Food, note?: string) => setStep({ at: 'amount', food, last: await getLastAmount(db, food.id), note });

  /** Goes straight to "how much" when every number is known. */
  const useFound = async (draft: FoodDraft) => {
    const { name, kcal: energy, protein_g, barcode } = draft;
    if (!name || energy === null || protein_g === null) return setStep({ at: 'edit', draft, note: CHECK_LABEL });
    const full = { ...draft, kcal: energy, protein_g };
    // Flavours often share one name, so the second gets the end of its barcode.
    const food = (await saveFood(db, full)) ?? (await saveFood(db, { ...full, name: `${name} (${barcode?.slice(-4)})` }));
    if (!food) return setStep({ at: 'edit', draft, note: CHECK_LABEL });
    if (barcode) await removeWaitingBarcode(db, barcode);
    await reload();
    await choose(food, CHECK_LABEL);
  };

  const askLabel = (draft: FoodDraft, note: string) => setStep({ at: canReadLabels ? 'label' : 'edit', draft, note });

  if (step.at === 'scan') {
    return (
      <BarcodeScanner
        onCancel={() => setStep({ at: 'pick' })}
        onCode={async (barcode) => {
          const known = foods.find((f) => f.barcode === barcode);
          if (known) return choose(known);
          const inApp = PACKS.find((p) => p[0] === barcode);
          if (inApp) return useFound(packToDraft(inApp));
          const blank = { ...BLANK, barcode };
          try {
            const draft = await lookUpBarcode(barcode);
            if (draft && draft.kcal !== null) await useFound(draft);
            else askLabel({ ...blank, ...draft }, NEW_PACKET);
          } catch {
            await addWaitingBarcode(db, barcode);
            askLabel(blank, `${NEW_PACKET} Or go back, and the app looks it up when you are online again.`);
          }
        }}
      />
    );
  }
  if (step.at === 'label') {
    const { draft } = step;
    return (
      <LabelCamera
        note={step.note}
        onRead={(label) =>
          setStep({
            at: 'edit',
            draft: { ...draft, per: '100g', kcal: label.kcal ?? draft.kcal, protein_g: label.protein_g ?? draft.protein_g, pack_g: draft.pack_g ?? label.pack_g },
            note: 'Read from the label. Compare it with the packet, because a camera can misread a digit.',
          })
        }
        onType={() => setStep({ at: 'edit', draft, note: 'Copy the numbers from the label.' })}
        onCancel={() => setStep({ at: 'pick' })}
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
        onLabel={canReadLabels ? (draft) => setStep({ at: 'label', draft }) : undefined}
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
    const { food, last, note } = step;
    return (
      <AmountForm
        food={food}
        note={note}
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
      onFound={useFound}
      onHome={() => router.replace({ pathname: '/home-food', params: { day } })}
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

function Picker({ foods, avoid, found: scanned, onFound, onHome, onBook, onPick, onScan, onNew }: {
  foods: Food[];
  avoid: ReadonlySet<Avoid>;
  /** Packets scanned earlier without internet, and looked up since. */
  found: FoodDraft[];
  onFound: (draft: FoodDraft) => void;
  onHome: () => void;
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
  const packs = searchPacks(PACKS, search, 15).filter((p) => !foods.some((f) => f.barcode === p[0]));
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Add food' }} />
      <Field label="Search your foods" numeric={false} value={search} onChange={setSearch} />
      <Button label="Scan a barcode" icon="scan" onPress={onScan} />
      <Button label="Home cooking" icon="home" onPress={onHome} />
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
      {packs.length > 0 ? (
        <>
          <T size="heading">Sold in Tunisia</T>
          <Card style={styles.list}>
            {packs.map((pack, i) => (
              <Pressable
                key={pack[0]}
                accessibilityRole="button"
                onPress={() => onFound(packToDraft(pack))}
                style={[styles.option, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
                <View style={styles.fill}>
                  <T>{pack[4] ? `${pack[1]}, ${trim(pack[4], 0)} g` : pack[1]}</T>
                  <FoodWarnings food={{ name: pack[1], contains: pack[5] }} avoid={avoid} />
                </View>
                <T size="small" tone="quiet">{`${kcal(pack[2])} per 100 g`}</T>
              </Pressable>
            ))}
          </Card>
          <T size="small" tone="quiet">From Open Food Facts, under the Open Database License.</T>
        </>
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

function AmountForm({ food, note, avoid, last, day, onSave, onEdit, onCancel }: {
  food: Food;
  note?: string;
  avoid: ReadonlySet<Avoid>;
  last: { amount: number; unit: Unit } | null;
  day: string;
  onSave: (amount: number, unit: Unit) => Promise<void>;
  onEdit: () => void;
  onCancel: () => void;
}) {
  const units = unitsFor(food);
  // The food may have been changed since, so the last unit may be gone.
  const start = last && units.includes(last.unit) ? last : { amount: units[0] === 'g' ? (food.pack_g && food.pack_g <= ONE_SITTING_G ? food.pack_g : 100) : 1, unit: units[0] };
  const [unit, setUnit] = useState<Unit>(start.unit);
  const [text, setText] = useState(trim(start.amount, 2));
  const [problem, setProblem] = useState(false);
  const [saving, setSaving] = useState(false);
  const max = unit === 'g' ? 5000 : 50;
  const amount = parseInRange(text, 0.1, max);
  const total = nutritionOf(food, amount ?? 0, unit);
  const quick = quickAmounts(food).map((q) => ({ value: trim(q.grams, 0), label: q.label }));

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
        {note ? <T size="small" tone="quiet">{`${kcal(food.kcal)} kcal and ${trim(food.protein_g)} g protein per 100 g. ${note}`}</T> : null}
        {quick.length > 0 ? (
          <Choice
            label="How much did you have?"
            options={quick}
            value={unit === 'g' ? text : null}
            onChange={(grams) => {
              setUnit('g');
              setText(grams);
            }}
          />
        ) : null}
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

function EditFood({ db, draft, avoid, note, onLabel, onSaved, onDeleted, onCancel }: {
  db: Db;
  draft: FoodDraft;
  avoid: ReadonlySet<Avoid>;
  note?: string;
  /** Opens the camera, with what is typed so far. */
  onLabel?: (draft: FoodDraft) => void;
  onSaved: (food: Food) => Promise<void>;
  onDeleted: () => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(draft.name);
  const [per, setPer] = useState<Per>(draft.per);
  const [calories, setCalories] = useState(draft.kcal === null ? '' : trim(draft.kcal));
  const [protein, setProtein] = useState(draft.protein_g === null ? '' : trim(draft.protein_g));
  const [portion, setPortion] = useState(draft.portion_g ? trim(draft.portion_g) : '');
  const [pack, setPack] = useState(draft.pack_g ? trim(draft.pack_g) : '');
  const [problem, setProblem] = useState<string | null>(null);
  const [sure, setSure] = useState(false);

  const save = async () => {
    const max = per === '100g' ? 900 : 5000;
    const maxProtein = per === '100g' ? 100 : 500;
    const energy = parseInRange(calories, 0, max);
    const grams = protein.trim() ? parseInRange(protein, 0, maxProtein) : 0;
    const weight = per === '100g' && portion.trim() ? parseInRange(portion, 1, 5000) : null;
    const packWeight = per === '100g' && pack.trim() ? parseInRange(pack, 1, 5000) : null;
    if (!name.trim()) return setProblem('Give the food a name.');
    if (energy === null) return setProblem(`Calories should be a number from 0 to ${max}. Labels call them kcal.`);
    if (grams === null) return setProblem(`Protein should be from 0 to ${maxProtein} g.`);
    if (per === '100g' && portion.trim() && weight === null) return setProblem('One portion should be from 1 to 5000 g.');
    if (per === '100g' && pack.trim() && packWeight === null) return setProblem('The whole pack should be from 1 to 5000 g.');
    const saved = await saveFood(db, { id: draft.id, barcode: draft.barcode, contains: draft.contains, name, per, kcal: energy, protein_g: grams, portion_g: weight, pack_g: packWeight });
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
          <Row>
            <Field label="Whole pack" unit="g or ml" placeholder="Optional" value={pack} onChange={setPack} style={styles.fill} />
            <Field label="One portion" unit="g" placeholder="Optional" value={portion} onChange={setPortion} style={styles.fill} />
          </Row>
        ) : null}
        {onLabel ? (
          <Button
            label="Read the label"
            icon="scan"
            onPress={() => onLabel({ ...draft, name, pack_g: parseInRange(pack, 1, 5000), portion_g: parseInRange(portion, 1, 5000) })}
          />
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

/** A pack up to this size is probably eaten or drunk in one go. */
const ONE_SITTING_G = 350;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { paddingVertical: 4, gap: 0 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8 },
});

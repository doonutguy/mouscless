import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AvoidCard } from '@/components/avoid-card';
import { kcal, roundTarget } from '@/components/labels';
import { colors } from '@/components/theme';
import { Button, Card, Choice, Row, Screen, Stat, Stepper, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { HIDDEN } from '@/lib/avoid';
import { today } from '@/lib/dates';
import { loadDayTarget } from '@/lib/day-target';
import { addFoodEntry, getKitchen, listFoodEntries, setIngredient, type Db, type Shelf } from '@/lib/db';
import { INGREDIENTS, SHELVES, type Ingredient } from '@/lib/ingredients';
import { parseInRange, trim } from '@/lib/numbers';
import { isOut, suggestRecipes, type Idea, type Kitchen } from '@/lib/recipes';

async function load(db: Db) {
  const day = today();
  const [{ target }, kitchen, food] = await Promise.all([loadDayTarget(db, day), getKitchen(db), listFoodEntries(db, day)]);
  const eaten = food.reduce((sum, e) => sum + e.kcal, 0);
  return { kitchen, left: target ? roundTarget(target.target) - eaten : null };
}

type Meal = Idea['recipe']['meal'];
const MEALS: { value: Meal; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'main', label: 'Meal' },
  { value: 'snack', label: 'Snack' },
];

const lower = (key: Ingredient) => INGREDIENTS[key][0].toLowerCase();

export default function Recipes() {
  const { db, data, reload } = useLoad(load);
  const [meal, setMeal] = useState<Meal>('main');
  const [stocking, setStocking] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  if (!data) return <Screen>{null}</Screen>;
  const { kitchen, left } = data;

  if (stocking || kitchen.have.size === 0) {
    return (
      <KitchenShelves
        db={db}
        kitchen={kitchen}
        onAvoid={async () => {
          setStocking(true);
          await reload();
        }}
        onChange={async (key, state) => {
          setStocking(true);
          await setIngredient(db, key, state);
          await reload();
        }}
        onDone={() => setStocking(false)}
      />
    );
  }

  const ideas = suggestRecipes(kitchen, left).filter((i) => i.recipe.meal === meal);
  const chosen = ideas.find((i) => i.recipe.name === open);
  if (chosen) return <RecipePage db={db} idea={chosen} avoid={kitchen.avoid} onBack={() => setOpen(null)} />;

  const ready = ideas.filter((i) => i.missing.length === 0);
  const almost = ideas.filter((i) => i.missing.length > 0 && i.missing.length <= 2);
  return (
    <Screen>
      <Stack.Screen options={{ title: 'What can I cook?' }} />
      <Button label={`My kitchen: ${kitchen.have.size} ingredients`} onPress={() => setStocking(true)} />
      <Choice options={MEALS} value={meal} onChange={setMeal} />
      {left !== null ? <T tone="quiet">{left > 0 ? `You have ${kcal(left)} calories left today.` : 'You have reached your calories for today.'}</T> : null}
      <T size="heading">You can make this now</T>
      {ready.length > 0 ? (
        <IdeaList ideas={ready} onOpen={setOpen} />
      ) : (
        <T tone="quiet">Nothing with exactly what you have. Look below, or add more ingredients to your kitchen.</T>
      )}
      {almost.length > 0 ? (
        <>
          <T size="heading">Only one or two things missing</T>
          <IdeaList ideas={almost} onOpen={setOpen} />
        </>
      ) : null}
    </Screen>
  );
}

function IdeaList({ ideas, onOpen }: { ideas: Idea[]; onOpen: (name: string) => void }) {
  return (
    <Card style={styles.list}>
      {ideas.map((i, n) => (
        <Pressable
          key={i.recipe.name}
          accessibilityRole="button"
          onPress={() => onOpen(i.recipe.name)}
          style={[styles.option, n > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
          <View style={styles.fill}>
            <T bold>{i.recipe.name}</T>
            <T size="small" tone="quiet">
              {i.missing.length > 0 ? `Needs ${i.missing.map(lower).join(' and ')}` : `${i.recipe.minutes} min · ${kcal(i.protein_g)} g protein${i.pricey === 0 ? ' · low cost' : ''}`}
            </T>
          </View>
          <T size="title">{kcal(i.kcal)}</T>
        </Pressable>
      ))}
    </Card>
  );
}

function RecipePage({ db, idea, avoid, onBack }: { db: Db; idea: Idea; avoid: Kitchen['avoid']; onBack: () => void }) {
  const router = useRouter();
  const [text, setText] = useState('1');
  const [saving, setSaving] = useState(false);
  const portions = parseInRange(text, 0.1, 20);
  const { recipe, uses, missing } = idea;
  const hidden = HIDDEN.filter((h) => avoid.has(h.what) && uses.some((u) => u.key === h.ingredient));

  const eat = async () => {
    if (portions === null) return;
    setSaving(true);
    try {
      await addFoodEntry(db, {
        day: today(),
        food_id: null,
        name: recipe.name,
        amount: portions,
        unit: 'portion',
        kcal: idea.kcal * portions,
        protein_g: idea.protein_g * portions,
      });
      router.back();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen footer={<Button label="I ate this" icon="check" kind="main" disabled={saving || portions === null} onPress={eat} />}>
      <Stack.Screen options={{ title: 'Recipe' }} />
      <T size="title">{recipe.name}</T>
      <Card>
        <Row>
          <Stat label="Calories" value={kcal(idea.kcal * (portions ?? 0))} style={styles.fill} />
          <Stat label="Protein" value={trim(idea.protein_g * (portions ?? 0), 0)} unit="g" style={styles.fill} />
          <Stat label="Time" value={String(recipe.minutes)} unit="min" style={styles.fill} />
        </Row>
        <Stepper label="Portions" value={text} onChange={setText} step={0.5} />
      </Card>
      <Card>
        <T size="heading">You need</T>
        {uses.map((u) => (
          <Row key={u.key}>
            <T style={styles.fill} tone={missing.includes(u.key) ? 'danger' : 'text'}>
              {`${INGREDIENTS[u.key][0]}${missing.includes(u.key) ? ' (missing)' : ''}`}
            </T>
            <T bold>{`${trim(u.grams * (portions ?? 1), 0)} ${u.key === 'milk' ? 'ml' : 'g'}`}</T>
          </Row>
        ))}
        {recipe.also ? <T tone="quiet">{`To taste: ${recipe.also}.`}</T> : null}
        <T size="small" tone="quiet">Weights are before cooking: raw meat, dry rice and pasta.</T>
        {hidden.map((h) => <T key={h.ingredient} size="small" tone="quiet">{`${h.note} Check the packet.`}</T>)}
      </Card>
      <Card>
        <T size="heading">How to make it</T>
        {recipe.steps.map((s, i) => (
          <Row key={s} style={styles.step}>
            <T bold tone="accent">{i + 1}</T>
            <T style={styles.fill}>{s}</T>
          </Row>
        ))}
      </Card>
      <Button label="Other recipes" onPress={onBack} />
    </Screen>
  );
}

function KitchenShelves({ db, kitchen, onAvoid, onChange, onDone }: {
  db: Db;
  kitchen: Kitchen;
  onAvoid: () => Promise<void>;
  onChange: (key: Ingredient, state: Shelf | null) => Promise<void>;
  onDone: () => void;
}) {
  const [mode, setMode] = useState<Shelf>('have');
  return (
    <Screen footer={<Button label="Show recipes" kind="main" disabled={kitchen.have.size === 0} onPress={onDone} />}>
      <Stack.Screen options={{ title: 'My kitchen' }} />
      <Choice
        options={[{ value: 'have', label: 'I have this' }, { value: 'never', label: 'I never eat this' }]}
        value={mode}
        onChange={setMode}
      />
      <T tone="quiet">
        {mode === 'have'
          ? 'Tap everything you have at home.'
          : 'Tap foods to keep out of your recipes. With an allergy, always read the packet too.'}
      </T>
      {mode === 'never' ? <AvoidCard db={db} avoid={kitchen.avoid} onChange={onAvoid} /> : null}
      {SHELVES.map((shelf) => (
        <Card key={shelf.name}>
          <T size="heading">{shelf.name}</T>
          <Row style={styles.chips}>
            {(Object.keys(shelf.items) as Ingredient[]).map((key) => {
              const out = isOut(kitchen, key);
              const on = mode === 'have' ? kitchen.have.has(key) && !out : out;
              const other = mode === 'have' ? out : !on && kitchen.have.has(key);
              // Out because of a group like nuts, so only the group can bring it back.
              const locked = out && !kitchen.never.has(key);
              return (
                <Pressable
                  key={key}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on, disabled: locked }}
                  disabled={locked}
                  onPress={() => onChange(key, on ? null : mode)}
                  style={[styles.chip, { backgroundColor: on ? (mode === 'have' ? colors.accent : colors.danger) : colors.field, opacity: other ? 0.45 : 1 }]}>
                  <T bold={on} tone={on ? 'onAccent' : 'text'}>{INGREDIENTS[key][0]}</T>
                </Pressable>
              );
            })}
          </Row>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  list: { paddingVertical: 4, gap: 0 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
  step: { alignItems: 'flex-start' },
  chips: { flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 48, borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center' },
});

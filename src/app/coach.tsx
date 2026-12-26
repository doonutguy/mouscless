import { Stack } from 'expo-router';
import { useState } from 'react';

import { roundTarget } from '@/components/labels';
import { Button, Card, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { ADULT_AGE } from '@/lib/calories';
import { proteinCheck, strengthCheck, weekCheck, weightCheck, whatToEat, type Answer } from '@/lib/coach';
import { addDays, today } from '@/lib/dates';
import { loadDayTarget } from '@/lib/day-target';
import { getKitchen, listDiarySince, listFoodSince, listSets, listWeighIns, type Db } from '@/lib/db';
import { proteinTarget } from '@/lib/food';
import { suggestRecipes } from '@/lib/recipes';
import { weeklyChange } from '@/lib/trend';

async function load(db: Db) {
  const now = today();
  const [{ profile, weight, target }, kitchen, food, diary, weighIns, sets] = await Promise.all([
    loadDayTarget(db, now),
    getKitchen(db),
    listFoodSince(db, addDays(now, -7)),
    listDiarySince(db, addDays(now, -14)),
    listWeighIns(db),
    listSets(db),
  ]);
  const eaten = food.filter((e) => e.day === now);
  const protein = target && weight ? proteinTarget(weight) : null;
  const kcalLeft = target ? roundTarget(target.target) - eaten.reduce((sum, e) => sum + e.kcal, 0) : null;
  const proteinLeft = protein === null ? null : protein - eaten.reduce((sum, e) => sum + e.protein_g, 0);
  const adult = !profile || Number(now.slice(0, 4)) - profile.birth_year >= ADULT_AGE;
  return [
    { question: 'What should I eat now?', answer: whatToEat(kcalLeft, proteinLeft, suggestRecipes(kitchen, kcalLeft)) },
    { question: 'Do I get enough protein?', answer: proteinCheck(food, protein, now) },
    { question: 'Is my weight on course?', answer: weightCheck(profile?.goal ?? null, adult, weight, weeklyChange(weighIns, now)) },
    { question: 'How was my training week?', answer: weekCheck(diary, now) },
    { question: 'Am I getting stronger?', answer: strengthCheck(sets, now) },
  ] satisfies { question: string; answer: Answer }[];
}

export default function Coach() {
  const { data } = useLoad(load);
  const [asked, setAsked] = useState(0);
  if (!data) return <Screen>{null}</Screen>;
  const { answer } = data[asked];
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Coach' }} />
      <Card>
        <T tone="accent" bold>{data[asked].question}</T>
        <T size="title" accessibilityLiveRegion="polite">{answer.title}</T>
        <T>{answer.text}</T>
        <T size="small" tone="quiet">{`Based on: ${answer.used}.`}</T>
      </Card>
      {data.map((d, i) => (i === asked ? null : <Button key={d.question} label={d.question} onPress={() => setAsked(i)} />))}
      <T size="small" tone="quiet">
        This coach follows fixed rules on your phone. It needs no internet and sends nothing. It can be wrong, and it is not a doctor.
      </T>
    </Screen>
  );
}

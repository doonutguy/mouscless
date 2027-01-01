import { Stack } from 'expo-router';
import { useState } from 'react';

import { AskCoach } from '@/components/ask-coach';
import { roundTarget } from '@/components/labels';
import { Button, Card, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { ADULT_AGE } from '@/lib/calories';
import { proteinCheck, strengthCheck, weekCheck, weightCheck, whatToEat, type Answer } from '@/lib/coach';
import { addDays, today } from '@/lib/dates';
import { loadDayTarget } from '@/lib/day-target';
import { getKitchen, listDiarySince, listFoodSince, listSets, listWeighIns, type Db } from '@/lib/db';
import { proteinTarget } from '@/lib/food';
import { gearFor } from '@/lib/home';
import { ROUGH_WHEN_TIRED, roughFor } from '@/lib/gentle';
import { sorePlaces } from '@/lib/pain';
import { isLowDay } from '@/lib/plan';
import { loadPlanDay } from '@/lib/predator-db';
import { suggestRecipes } from '@/lib/recipes';
import { losingForLong, weeklyChange } from '@/lib/trend';

async function load(db: Db) {
  const now = today();
  const [{ profile, weight, target }, kitchen, food, diary, weighIns, sets, { plan, checkIn, sleep }] = await Promise.all([
    loadDayTarget(db, now),
    getKitchen(db),
    listFoodSince(db, addDays(now, -7)),
    listDiarySince(db, addDays(now, -14)),
    listWeighIns(db),
    listSets(db),
    loadPlanDay(db, now),
  ]);
  const eaten = food.filter((e) => e.day === now);
  const protein = target && weight ? proteinTarget(weight, profile?.goal) : null;
  const kcalLeft = target ? roundTarget(target.target) - eaten.reduce((sum, e) => sum + e.kcal, 0) : null;
  const proteinLeft = protein === null ? null : protein - eaten.reduce((sum, e) => sum + e.protein_g, 0);
  const adult = !profile || Number(now.slice(0, 4)) - profile.birth_year >= ADULT_AGE;
  const answers = [
    { question: 'What should I eat now?', answer: whatToEat(kcalLeft, proteinLeft, suggestRecipes(kitchen, kcalLeft)) },
    { question: 'Do I get enough protein?', answer: proteinCheck(food, protein, now) },
    { question: 'Is my weight on course?', answer: weightCheck(profile?.goal ?? null, adult, weight, weeklyChange(weighIns, now), { tooLight: target?.tooLight, longDiet: losingForLong(weighIns, now) }) },
    { question: 'How was my training week?', answer: weekCheck(diary, now) },
    { question: 'Am I getting stronger?', answer: strengthCheck(sets, now) },
  ] satisfies { question: string; answer: Answer }[];
  const tired = isLowDay(checkIn) || sleep.care.tired.length > 0;
  return { answers, sets, place: plan?.place ?? ('gym' as const), gear: plan ? gearFor('upper', plan.gear) : undefined, sore: sorePlaces(checkIn), avoid: [...roughFor(plan?.easyOn ?? []), ...(tired ? ROUGH_WHEN_TIRED : [])] };
}

export default function Coach() {
  const { data } = useLoad(load);
  const [asked, setAsked] = useState<number | null>(null);
  if (!data) return <Screen>{null}</Screen>;
  const { answers } = data;
  const open = asked === null ? null : answers[asked];
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Coach' }} />
      <AskCoach sets={data.sets} place={data.place} gear={data.gear} sore={data.sore} avoid={data.avoid} />
      <T size="heading">About your diary</T>
      {open ? (
        <Card>
          <T tone="accent" bold>{open.question}</T>
          <T size="title" accessibilityLiveRegion="polite">{open.answer.title}</T>
          <T>{open.answer.text}</T>
          <T size="small" tone="quiet">{`Based on: ${open.answer.used}.`}</T>
        </Card>
      ) : null}
      {answers.map((d, i) => (i === asked ? null : <Button key={d.question} label={d.question} onPress={() => setAsked(i)} />))}
      <T size="small" tone="quiet">
        This coach follows fixed rules and a library on your phone. It needs no internet and sends nothing. It can be wrong, and it is not a doctor.
      </T>
    </Screen>
  );
}

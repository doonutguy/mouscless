import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { BodyCredit } from '@/components/clip';
import { Demo, hasDemo } from '@/components/demo';
import { Amount, describeGear, ExerciseRow, lastTime, LEVEL_LABEL, Mistakes, SPORT_LABEL, Steps } from '@/components/exercise';
import { AREA_LABEL } from '@/components/labels';
import { Sources } from '@/components/proof';
import { Button, Card, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { listSets, type Db } from '@/lib/db';
import { amountOf } from '@/lib/library/dose';
import { filmOf } from '@/lib/library/clips';
import { easierThan, EXERCISES, goesWith, harderThan } from '@/lib/library/index';
import { getPlan } from '@/lib/predator-db';

async function load(db: Db) {
  const [sets, plan] = await Promise.all([listSets(db), getPlan(db)]);
  return { sets, place: plan?.place ?? ('gym' as const) };
}

export default function ExerciseScreen() {
  const exercise = EXERCISES[useLocalSearchParams<{ id: string }>().id];
  const router = useRouter();
  const { data } = useLoad(load);
  if (!exercise) return <Screen><T>This exercise is not in the library.</T></Screen>;
  if (!data) return <Screen>{null}</Screen>;

  const [easier, harder] = [easierThan(exercise), harderThan(exercise)];
  const pair = goesWith(exercise, data.place);
  return (
    <Screen
      footer={
        exercise.kind === 'warm' ? undefined : (
          <Button label="Can’t do it? Swap it" icon="mobility" onPress={() => router.push({ pathname: '/swap/[id]', params: { id: exercise.id } })} />
        )
      }>
      <Stack.Screen options={{ title: exercise.name }} />
      <Card>
        {hasDemo(exercise) ? <Demo exercise={exercise} full /> : <T tone="quiet">No drawing for this one. It is too small to show with a stick figure.</T>}
      </Card>
      <T>{exercise.works}</T>
      <T size="small" tone="quiet">{`${SPORT_LABEL[exercise.sport]} · ${LEVEL_LABEL[exercise.level]} · ${describeGear(exercise)}`}</T>
      <Card>
        <T size="heading">How to do it</T>
        <Steps steps={exercise.how} />
      </Card>
      <Card>
        <T size="heading">Common mistakes</T>
        <Mistakes exercise={exercise} />
        {exercise.loads.length > 0 ? (
          <T size="small" tone="quiet">{`Works these joints: ${exercise.loads.map((a) => AREA_LABEL[a].toLowerCase()).join(', ')}. Stop at any sharp pain.`}</T>
        ) : null}
      </Card>
      <Card>
        <T size="heading">How much</T>
        <Amount exercise={exercise} last={lastTime(exercise, data.sets)} />
        <Sources ids={amountOf(exercise).sources} />
      </Card>
      {pair.list.length > 0 ? (
        <Card>
          <T size="heading">Goes well with</T>
          <T>{pair.why}</T>
          {pair.list.map((e) => <ExerciseRow key={e.id} exercise={e} />)}
        </Card>
      ) : null}
      {easier.length > 0 ? (
        <Card>
          <T size="heading">Easier</T>
          {easier.map((e) => <ExerciseRow key={e.id} exercise={e} />)}
        </Card>
      ) : null}
      {harder.length > 0 ? (
        <Card>
          <T size="heading">Next step up</T>
          {harder.map((e) => <ExerciseRow key={e.id} exercise={e} />)}
        </Card>
      ) : null}
      <T size="small" tone="quiet">{`Written for healthy adults. No coach or physio has checked these guides${filmOf(exercise.id) ? ' or films' : ''}.`}</T>
      {filmOf(exercise.id) ? <BodyCredit /> : null}
    </Screen>
  );
}

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { AvoidCard } from '@/components/avoid-card';
import { Button, Card, Choice, Field, Row, Screen, T } from '@/components/ui';
import { UpdateCard } from '@/components/update';
import { WidgetCard } from '@/components/widget-card';
import { useLoad } from '@/components/use-load';
import { tooLightToLose, type Goal, type Movement, type Profile, type Sex } from '@/lib/calories';
import { today } from '@/lib/dates';
import { getAvoided, getProfile, listWeighIns, saveProfile, type Db } from '@/lib/db';
import { parseInRange, trim } from '@/lib/numbers';

const SEXES: { value: Sex; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
];
const MOVEMENTS: { value: Movement; label: string }[] = [
  { value: 'low', label: 'Mostly sitting' },
  { value: 'medium', label: 'On my feet a lot' },
  { value: 'high', label: 'Physical work' },
];
const GOALS: { value: Goal; label: string }[] = [
  { value: 'gain', label: 'Gain muscle' },
  { value: 'keep', label: 'Stay the same' },
  { value: 'lose', label: 'Lose fat' },
];

// Wrapped so that "loaded, but no profile yet" differs from "still loading".
const load = async (db: Db) => ({ profile: await getProfile(db), avoid: await getAvoided(db), weight: (await listWeighIns(db)).at(-1)?.weight_kg ?? null });

export default function Settings() {
  const { db, data, reload } = useLoad(load);
  const router = useRouter();
  if (!data) return <Screen>{null}</Screen>;
  return (
    <Screen>
      <Button label="Work and sleep hours" icon="bed" onPress={() => router.push('/work-hours')} />
      <ProfileForm key={JSON.stringify(data.profile)} db={db} profile={data.profile} weight={data.weight} />
      <AvoidCard db={db} avoid={data.avoid} onChange={reload} />
      <Button label="Devices" icon="watch" onPress={() => router.push('/devices')} />
      <WidgetCard />
      <Button label="The proof behind the advice" onPress={() => router.push('/proof')} />
      <Button label="Backup" icon="lock" onPress={() => router.push('/backup')} />
      <Button label="How the app works" onPress={() => router.push('/guide')} />
      <UpdateCard />
    </Screen>
  );
}

function ProfileForm({ db, profile, weight }: { db: Db; profile: Profile | null; weight: number | null }) {
  const router = useRouter();
  const [birthYear, setBirthYear] = useState(profile ? String(profile.birth_year) : '');
  const [height, setHeight] = useState(profile ? trim(profile.height_cm) : '');
  const [sex, setSex] = useState<Sex | null>(profile?.sex ?? null);
  const [movement, setMovement] = useState<Movement>(profile?.movement ?? 'low');
  const [goal, setGoal] = useState<Goal>(profile?.goal ?? 'keep');
  const [problem, setProblem] = useState<string | null>(null);

  const save = async () => {
    const year = Number(today().slice(0, 4));
    const birth = parseInRange(birthYear, year - 110, year - 5);
    const cm = parseInRange(height, 100, 250);
    if (birth === null || !Number.isInteger(birth)) return setProblem('Type the year you were born, such as 1998.');
    if (cm === null) return setProblem('Height should be from 100 to 250 cm.');
    if (sex === null) return setProblem('Pick male or female. The calorie formula has one version for each.');
    if (goal === 'lose' && weight !== null && tooLightToLose(cm, weight)) {
      return setProblem('For your height you are already light, so losing more is not healthy. Pick another goal.');
    }
    await saveProfile(db, { birth_year: birth, height_cm: cm, sex, movement, goal });
    router.back();
  };

  return (
    <Card>
      <Row>
        <Field label="Year of birth" value={birthYear} onChange={setBirthYear} style={styles.fill} />
        <Field label="Height" unit="cm" value={height} onChange={setHeight} style={styles.fill} />
      </Row>
      <Choice label="Formula to use" options={SEXES} value={sex} onChange={setSex} />
      <Choice label="A normal day, without training" options={MOVEMENTS} value={movement} onChange={setMovement} />
      <Choice label="Goal" options={GOALS} value={goal} onChange={setGoal} />
      {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
      <Button label="Save" kind="main" onPress={save} />
    </Card>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

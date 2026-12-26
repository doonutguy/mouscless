import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DrillList } from '@/components/drill-card';
import { HoldCard } from '@/components/hold-card';
import { AREA_LABEL } from '@/components/labels';
import { PainNote, WarningSigns } from '@/components/pain-note';
import { PaperRow } from '@/components/study';
import { Button, Card, Choice, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { addDays, today } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { CARE, DRILLS } from '@/lib/drills';
import { GENTLE_AREAS, HABITS, type GentleArea } from '@/lib/gentle';
import { CALM } from '@/lib/plan';
import { AREAS, PAIN_HIGH, PAIN_STOP, type Area } from '@/lib/pain';
import { holdOf } from '@/lib/signs';
import { listCheckIns, listSigns } from '@/lib/predator-db';
import { papersFor } from '@/lib/study/papers';

const load = async (db: Db) => ({ checkIns: await listCheckIns(db), hold: holdOf(await listSigns(db)) });
const OPTIONS = AREAS.map((a) => ({ value: a, label: AREA_LABEL[a] }));

export default function Care() {
  const router = useRouter();
  const { db, data: loaded, reload } = useLoad(load);
  const [picked, setPicked] = useState<Area | null>(null);
  if (!loaded) return <Screen>{null}</Screen>;
  const { checkIns: data, hold } = loaded;
  const day = today();
  // An old number says nothing about today, so only the last 2 days count.
  const latest = data.filter((c) => c.day >= addDays(day, -1) && c.day <= day).at(-1);
  const worst = latest ? AREAS.reduce((a, b) => ((latest.pains[b] ?? 0) > (latest.pains[a] ?? 0) ? b : a)) : 'back';
  const area = picked ?? worst;
  const level = latest ? (latest.pains[area] ?? 0) : null;
  const name = AREA_LABEL[area].toLowerCase();
  const papers = papersFor({ area });
  return (
    <Screen>
      {hold ? <HoldCard hold={hold} ending={{ db, onClear: reload }} /> : <Button label="A weak or numb arm or leg?" onPress={() => router.push('/signs')} />}
      <PainNote checkIns={data} day={day} />
      <Card>
        <Choice label="Where?" options={OPTIONS} value={area} onChange={setPicked} />
        {level === null ? (
          <>
            <T>Check in first, so the app knows how careful to be.</T>
            <Button label="Check in" kind="main" onPress={() => router.push('/checkin')} />
          </>
        ) : (
          <Row style={styles.between}>
            <T>{level === 0 ? 'No pain at your last check-in' : `Pain at your last check-in`}</T>
            {level > 0 ? <T size="title" tone={level >= PAIN_STOP ? 'danger' : 'text'}>{`${level} / 10`}</T> : null}
          </Row>
        )}
      </Card>
      {level === null || hold?.emergency ? null : level >= PAIN_HIGH ? (
        <Card>
          <T size="heading">{`Rest your ${name}`}</T>
          <T>No exercises for it now. Keep moving gently in ways that don’t hurt, and let someone look at it.</T>
        </Card>
      ) : (
        <Card>
          <T size="heading">{level > 0 ? 'Gentle care' : 'Keep it strong'}</T>
          <T size="small" tone="quiet">
            {level >= PAIN_STOP
              ? `Try only what doesn’t raise the pain. Use half the sets. If your ${name} is worse tomorrow morning, stop.`
              : 'Pain should stay at 3 or less while you do them, and be back to normal by the next morning. If not, do less.'}
          </T>
          <DrillList drills={CARE[area].filter((id) => !hold || CALM.includes(id)).map((id) => DRILLS[id])} />
        </Card>
      )}
      {(GENTLE_AREAS as readonly Area[]).includes(area) ? (
        <Card>
          <T size="heading">The rest of the day</T>
          {HABITS[area as GentleArea].map((habit) => <T key={habit}>{habit}</T>)}
          {area !== 'back' && area !== 'neck' ? null : <Button label="Take a 2-minute desk break" onPress={() => router.push({ pathname: '/session/[key]', params: { key: 'desk', day } })} />}
          <T size="small" tone="quiet">Often sore? Set the plan to go easy on it, so it picks kinder exercises every day.</T>
          <Button label="Open my plan" icon="plan" onPress={() => router.push('/plan')} />
        </Card>
      ) : null}
      {papers.length > 0 ? (
        <Card>
          <T size="heading">Read about it</T>
          {papers.map((p) => <PaperRow key={p.id} paper={p} />)}
        </Card>
      ) : null}
      <WarningSigns />
      <View>
        <T size="small" tone="quiet">These exercises make healthy areas stronger and often help everyday aches. They are not a diagnosis or a cure.</T>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ between: { justifyContent: 'space-between' } });

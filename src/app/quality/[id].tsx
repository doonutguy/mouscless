import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { DrillList } from '@/components/drill-card';
import { describeResult, QUALITY } from '@/components/labels';
import { SessionRow } from '@/components/plan-card';
import { colors } from '@/components/theme';
import { PaperRow } from '@/components/study';
import { Bar, Button, Card, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { formatDay, today } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { ARMOR, DRILLS, SESSIONS, type SessionKey } from '@/lib/drills';
import { getPlan, loadScoreInput } from '@/lib/predator-db';
import { FRESH_DAYS, MIN_CHECK_INS, predatorScore, testsOf, type Quality } from '@/lib/qualities';
import { papersFor } from '@/lib/study/papers';

async function load(db: Db) {
  const [input, plan] = await Promise.all([loadScoreInput(db), getPlan(db)]);
  return { home: plan?.place === 'home' && !plan.gear.includes('barbell'), input, score: input && predatorScore(input, today()) };
}

export default function QualityScreen() {
  const { id } = useLocalSearchParams<{ id: Quality }>();
  const router = useRouter();
  const { data } = useLoad(load);
  if (!data || !QUALITY[id]) return <Screen>{null}</Screen>;
  const { label, what } = QUALITY[id];
  const result = data.score?.qualities.find((q) => q.quality === id);
  const feelings = result?.parts.filter((p) => !p.test) ?? [];
  const painBased = id === 'neck' || id === 'back' || id === 'joints';
  const sessions = (Object.keys(SESSIONS) as SessionKey[]).filter((k) => k !== 'armor' && SESSIONS[k].trains.includes(id));
  const daily = id in ARMOR ? ARMOR[id as keyof typeof ARMOR].map((d) => DRILLS[d]) : [];
  const papers = papersFor({ quality: id });
  return (
    <Screen>
      <Stack.Screen options={{ title: label }} />
      <Card>
        <Row style={styles.between}>
          <T size="hero" maxFontSizeMultiplier={1.15}>{result?.score == null ? '–' : Math.round(result.score)}</T>
          <T tone="quiet">of 100</T>
        </Row>
        <Bar share={(result?.score ?? 0) / 100} color={colors.accent} ticks={40} />
        <T>{what}</T>
        {id === 'stamina' || id === 'endurance' ? (
          <T size="small" tone="quiet">Running and swimming are scored apart. The better one counts.</T>
        ) : null}
        {id === 'strength' && data.home ? (
          <T size="small" tone="quiet">{`These three tests need a barbell. Without one, old results stop counting after ${FRESH_DAYS} days and this score goes empty. That doesn’t mean you got weaker: it means nobody measured. Your push-ups and pull-ups count under Calisthenics.`}</T>
        ) : null}
        {painBased ? (
          <T size="small" tone="quiet">Pain sets the ceiling. If it hurts, the score can’t be higher than your pain-free part.</T>
        ) : null}
      </Card>

      {painBased || id === 'energy' ? (
        <Card>
          {feelings.map((p) => (
            <Row key={p.label} style={styles.between}>
              <T style={styles.fill}>{p.label}</T>
              <T size="title">{Math.round(p.score)}</T>
            </Row>
          ))}
          {feelings.length === 0 ? <T tone="quiet">{`Do ${MIN_CHECK_INS} check-ins within a week to get a score.`}</T> : null}
          <Button label="Check in" kind={feelings.length === 0 ? 'main' : 'plain'} onPress={() => router.push('/checkin')} />
          {painBased ? <Button label="Pain and care" icon="care" onPress={() => router.push('/care')} /> : null}
        </Card>
      ) : null}

      {testsOf(id).map((test) => {
        const part = result?.parts.find((p) => p.test?.id === test.id);
        const hundred = data.input ? describeResult(test, test.marks[data.input.sex][1]) : null;
        return (
          <Card key={test.id}>
            <Row style={styles.between}>
              <T size="heading" style={styles.fill}>{test.name}</T>
              {part ? <T size="title">{Math.round(part.score)}</T> : null}
            </Row>
            {part ? <Bar share={part.score / 100} color={colors.accent} ticks={40} /> : null}
            <View>
              <T>{part ? `${describeResult(test, part.value!)} · ${formatDay(part.day!)}` : `No result in the last ${FRESH_DAYS} days`}</T>
              {hundred ? <T size="small" tone="quiet">{`100 is ${hundred}`}</T> : null}
            </View>
            {test.from === 'typed' ? (
              <Button
                label={part ? 'Test again' : 'Take the test'}
                kind={part ? 'plain' : 'main'}
                onPress={() => router.push({ pathname: '/test/[id]', params: { id: test.id } })}
              />
            ) : (
              <>
                <T size="small" tone="quiet">{test.how[0]}</T>
                <Button label="Go to Train" icon="train" onPress={() => router.navigate('/train')} />
              </>
            )}
          </Card>
        );
      })}

      {sessions.length > 0 ? (
        <Card>
          <T size="heading">Sessions that train it</T>
          {sessions.map((s) => <SessionRow key={s} session={s} day={today()} done={false} />)}
        </Card>
      ) : null}
      {daily.length > 0 ? (
        <Card>
          <T size="heading">In your daily armor</T>
          <DrillList drills={daily} />
        </Card>
      ) : null}
      {papers.length > 0 ? (
        <Card>
          <T size="heading">Read about it</T>
          {papers.map((p) => <PaperRow key={p.id} paper={p} />)}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 }, between: { justifyContent: 'space-between' } });

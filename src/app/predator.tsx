import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Gauge } from '@/components/gauges';
import { IconTile } from '@/components/icon';
import { QUALITY } from '@/components/labels';
import { PainNote } from '@/components/pain-note';
import { colors } from '@/components/theme';
import { Bar, Button, Card, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { today } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { loadScoreInput } from '@/lib/predator-db';
import { FRESH_DAYS, MIN_CHECK_INS, MIN_FOR_OVERALL, predatorScore, QUALITIES, type QualityScore } from '@/lib/qualities';

async function load(db: Db) {
  const day = today();
  const input = await loadScoreInput(db);
  return { day, input, score: input && predatorScore(input, day) };
}

const FROM_CHECK_INS = ['neck', 'back', 'joints', 'energy'];

export default function Predator() {
  const router = useRouter();
  const width = useWindowDimensions().width;
  const { data } = useLoad(load);
  if (!data) return <Screen>{null}</Screen>;
  const { day, input, score } = data;
  if (!input || !score) {
    return (
      <Screen>
        <Card>
          <T size="title">First, a few details</T>
          <T tone="quiet">The marks for 100 are different for men and women, so the app needs your details to score you.</T>
          <Button label="Add my details" kind="main" onPress={() => router.push('/settings')} />
        </Card>
      </Screen>
    );
  }
  const scored = score.qualities.filter((q) => q.score !== null);
  const weakest = scored.length > 1 ? scored.reduce((a, b) => (b.score! < a.score! ? b : a)) : null;
  return (
    <Screen>
      <View style={styles.top}>
        <Gauge share={(score.overall ?? 0) / 100} size={Math.min(width - 72, 330)}>
          <T tone="quiet">Predator score</T>
          <T size="hero" maxFontSizeMultiplier={1.15}>{score.overall === null ? '–' : Math.round(score.overall)}</T>
          <T size="small" tone="quiet">{`${score.measured} of ${QUALITIES.length} measured`}</T>
        </Gauge>
      </View>
      {score.overall === null ? (
        <T tone="quiet" style={styles.center}>{`Measure ${MIN_FOR_OVERALL} qualities to get one overall score. Tap any of them to start.`}</T>
      ) : null}
      <PainNote checkIns={input.checkIns} day={day} />
      {weakest ? (
        <Card bright>
          <T bold tone="onAccent">Your weakest link</T>
          <T size="title" tone="onAccent">{QUALITY[weakest.quality].label}</T>
          <T tone="onAccent">A chain breaks at its weakest ring, so points are easiest to win here.</T>
        </Card>
      ) : null}
      {QUALITIES.map((id) => (
        <QualityRow key={id} score={score.qualities.find((q) => q.quality === id)!} />
      ))}
      <T size="small" tone="quiet">
        {`100 is a very fit amateur, not a world record. Results count for ${FRESH_DAYS} days, then you test again. No test, no score. Where 100 sits is our own choice, partly based on published numbers. It is a target, not a medical grade.`}
      </T>
    </Screen>
  );
}

function QualityRow({ score }: { score: QualityScore }) {
  const router = useRouter();
  const { label, icon } = QUALITY[score.quality];
  const missing = FROM_CHECK_INS.includes(score.quality) ? `Needs ${MIN_CHECK_INS} check-ins in a week` : 'Not tested';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${score.score === null ? missing : `${Math.round(score.score)} of 100`}`}
      onPress={() => router.push({ pathname: '/quality/[id]', params: { id: score.quality } })}
      style={({ pressed }) => [styles.quality, pressed && { backgroundColor: colors.field }]}>
      <IconTile name={icon} color={score.score === null ? colors.quiet : colors.accent} />
      <View style={styles.words}>
        <Row style={styles.between}>
          <T bold>{label}</T>
          {score.score === null ? <T size="small" tone="quiet">{missing}</T> : <T size="title">{Math.round(score.score)}</T>}
        </Row>
        {score.score === null ? null : <Bar share={score.score / 100} color={colors.accent} ticks={30} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center' },
  center: { textAlign: 'center' },
  words: { flex: 1, gap: 4 },
  between: { justifyContent: 'space-between' },
  quality: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 76, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 20, backgroundColor: colors.card },
});

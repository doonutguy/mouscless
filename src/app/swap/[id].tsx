import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { REASON_LABEL } from '@/components/exercise';
import { DemoThumb } from '@/components/demo';
import { AREA_LABEL } from '@/components/labels';
import { Button, Card, Choice, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { today } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { isSession } from '@/lib/drills';
import { gearFor } from '@/lib/home';
import { ROUGH_WHEN_TIRED, roughFor } from '@/lib/gentle';
import { doseOf } from '@/lib/library/dose';
import { EXERCISES } from '@/lib/library/index';
import { findSwaps, REASONS, toDrill, type Reason } from '@/lib/library/swap';
import { saveSwap } from '@/lib/library/swap-db';
import { AREAS, sorePlaces, type Area } from '@/lib/pain';
import { isLowDay } from '@/lib/plan';
import { loadPlanDay } from '@/lib/predator-db';

/**
 * Finds a replacement. With a day and session it goes into that plan, with a
 * workout it also becomes the exercise to log. Without them it just looks.
 */
export default function SwapScreen() {
  const params = useLocalSearchParams<{ id: string; day?: string; session?: string; workout?: string; reason?: Reason; area?: Area; taken?: string; place?: 'gym' | 'home' }>();
  const router = useRouter();
  const day = params.day ?? today();
  const load = useCallback((d: Db) => loadPlanDay(d, day), [day]);
  const { db, data } = useLoad(load);
  const [reason, setReason] = useState<Reason | null>(params.reason ?? null);
  const [area, setArea] = useState<Area | null>(params.area ?? null);
  const [busy, setBusy] = useState(false);

  const from = EXERCISES[params.id];
  if (!from) return <Screen><T>This exercise is not in the library.</T></Screen>;
  if (!data) return <Screen>{null}</Screen>;

  const tired = isLowDay(data.checkIn) || data.sleep.care.tired.length > 0;
  const known = sorePlaces(data.checkIn);
  const sore = [...new Set([...known, ...(reason === 'pain' && area ? [area] : [])])];
  const ready = reason !== null && (reason !== 'pain' || area !== null || from.loads.some((a) => known.includes(a)));
  const found = ready
    ? findSwaps(from, { reason, where: params.place ?? data.plan?.place ?? 'gym', gear: data.plan ? gearFor(params.session === 'calis' ? 'calis' : 'upper', data.plan.gear) : undefined, sore, taken: params.taken?.split(','), avoid: [...roughFor(data.plan?.easyOn ?? []), ...(tired ? ROUGH_WHEN_TIRED : [])] })
    : [];
  const inSession = params.session !== undefined && isSession(params.session);

  const use = async (id: string) => {
    const to = EXERCISES[id]!;
    if (!inSession && !params.workout) return router.push({ pathname: '/exercise/[id]', params: { id } });
    setBusy(true);
    try {
      if (inSession) await saveSwap(db, day, params.session as Parameters<typeof saveSwap>[2], { from_id: from.id, to_id: id, reason: reason! });
      const log = toDrill(to).log;
      if (params.workout) {
        router.dismissTo({ pathname: '/workout/[id]', params: { id: params.workout, ...(log ? { pick: log.name } : {}) } });
      } else router.back();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Swap' }} />
      <T size="title">{from.name}</T>
      <Choice label="What is wrong with it today?" options={REASONS.map((value) => ({ value, label: REASON_LABEL[value] }))} value={reason} onChange={setReason} />
      {reason === 'pain' ? (
        <>
          <Choice label="Where does it hurt?" options={AREAS.map((value) => ({ value, label: AREA_LABEL[value] }))} value={area} onChange={setArea} />
          <T size="small" tone="quiet">Sharp, strong or growing pain is a reason to stop for today and let a doctor or physio look at it.</T>
        </>
      ) : null}
      {reason === 'hard' && ready ? <T>Failing a set is information, not a verdict. You found out where your edge is today.</T> : null}
      {found[0]?.different ? <T>Everything like it loads the sore spot. These train something else and leave it alone.</T> : null}
      {found.map(({ exercise, why }, i) => {
        const dose = doseOf(exercise);
        return (
          <Card key={exercise.id}>
            <Row>
              <DemoThumb exercise={exercise} size={76} />
              <View style={styles.fill}>
                <T size="heading">{exercise.name}</T>
                <T size="small" bold tone="accent">{'minutes' in dose ? `${dose.minutes} min` : `${dose.sets} × ${dose.each}`}</T>
              </View>
            </Row>
            <T>{why}</T>
            <Row>
              {inSession || params.workout ? (
                <Button label="Use this" kind={i === 0 ? 'main' : 'plain'} disabled={busy} style={styles.fill} onPress={() => use(exercise.id)} />
              ) : null}
              <Button label="How to" style={styles.fill} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: exercise.id } })} />
            </Row>
          </Card>
        );
      })}
      {ready && found.length === 0 ? (
        <Card>
          <T size="heading">No good swap today</T>
          <T>
            {reason === 'hard'
              ? 'This is already the easiest version I know. Do fewer reps, use less weight or take a longer rest.'
              : 'I found nothing similar that fits. Skip it today. One missed exercise changes nothing.'}
          </T>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

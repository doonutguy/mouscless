import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { describeWhy, PaperRow, SHELF_LABEL } from '@/components/study';
import { usePlaces } from '@/components/study-progress';
import { colors } from '@/components/theme';
import { Card, Choice, Meter, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { addDays, today } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { weekInfo } from '@/lib/plan';
import { getPlan, listCheckIns } from '@/lib/predator-db';
import { getSchedule } from '@/lib/shift-db';
import { nightOn } from '@/lib/shifts';
import { ALL, isTired, onShelf, placesOf, suggestPapers, type Suggestion } from '@/lib/study/papers';
import { SHELVES } from '@/lib/study/types';

/** An older check-in says little about you now. */
const CHECK_IN_DAYS = 14;
/** Night shifts count from this many days before the first one. */
const NIGHTS_AHEAD = 14;

async function load(db: Db) {
  const day = today();
  const [plan, checkIns, schedule] = await Promise.all([getPlan(db), listCheckIns(db), getSchedule(db)]);
  const checkIn = checkIns.filter((c) => c.day > addDays(day, -CHECK_IN_DAYS) && c.day <= day).at(-1) ?? null;
  const nights = !!schedule && Array.from({ length: NIGHTS_AHEAD }, (_, i) => addDays(day, i)).some((d) => nightOn(schedule, d));
  return { places: placesOf(checkIn, plan?.easyOn), nights, tired: isTired(checkIn), focus: plan && weekInfo(plan, day).focus };
}

const SIDES = [{ value: 'me', label: 'Training and body' }, { value: 'women', label: 'Female body' }] as const;

export default function Study() {
  const places = usePlaces();
  const { data } = useLoad(load);
  const [side, setSide] = useState<(typeof SIDES)[number]['value']>('me');
  if (!data || !places) return <Screen>{null}</Screen>;
  const read = ALL.filter((p) => places[p.id]?.done).length;
  const [next, ...more] = suggestPapers({ ...data, done: (id) => !!places[id]?.done });
  return (
    <Screen>
      <Choice options={SIDES} value={side} onChange={setSide} />
      {side === 'women' ? (
        <>
          <Card>
            <T>For a long time, sports science mostly studied men. These papers are about women: muscle, iron, food, the cycle, the pill and pregnancy.</T>
            <T bold>An average describes a group, never one woman. If you read this for somebody close to you, let the papers give you better questions. She has the answers.</T>
          </Card>
          <Card>{onShelf('women').map((p) => <PaperRow key={p.id} paper={p} />)}</Card>
        </>
      ) : (
        <>
          {next ? <Next {...next} /> : null}
          {more.length > 0 ? (
            <Card>
              <T size="heading">Fits you right now</T>
              {more.map(({ paper, why }) => <PaperRow key={paper.id} paper={paper} note={describeWhy(why)} />)}
            </Card>
          ) : null}
          <Meter label="Papers read" value={read} goal={ALL.length} text={`${read} of ${ALL.length}`} />
          {SHELVES.filter((s) => s !== 'women').map((shelf) => (
            <Card key={shelf}>
              <T size="heading">{SHELF_LABEL[shelf]}</T>
              {onShelf(shelf).map((p) => <PaperRow key={p.id} paper={p} />)}
            </Card>
          ))}
        </>
      )}
      <View style={styles.notes}>
        <T size="small" tone="quiet">Real research papers, stored on your phone. The ones marked “needs internet” open in the browser, because their licence doesn’t let an app carry them.</T>
        <T size="small" tone="quiet">They help you understand your body. They can’t examine it, so pain that stays belongs with a doctor or physio.</T>
      </View>
    </Screen>
  );
}

function Next({ paper, why }: Suggestion) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Read next: ${paper.name}`}
      onPress={() => router.push({ pathname: '/study/[id]', params: { id: paper.id } })}
      style={({ pressed }) => pressed && { opacity: 0.85 }}>
      <Card bright>
        <T bold tone="onAccent">Read next</T>
        <T size="page" tone="onAccent">{paper.name}</T>
        <Row>
          <T tone="onAccent" style={styles.fill}>{describeWhy(why)}</T>
          <Icon name="next" color={colors.onAccent} />
        </Row>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 }, notes: { gap: 8 } });

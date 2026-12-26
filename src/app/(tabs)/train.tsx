import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DiaryRow } from '@/components/diary-row';
import { Button, Card, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { formatDay, today } from '@/lib/dates';
import { getOpenWorkout, listDiary, startWorkout, type Db, type DiaryEntry } from '@/lib/db';

const PAGE = 30;

export default function Train() {
  const router = useRouter();
  const [limit, setLimit] = useState(PAGE);
  const load = useCallback(
    async (d: Db) => ({ entries: await listDiary(d, limit), open: await getOpenWorkout(d) }),
    [limit],
  );
  const { db, data } = useLoad(load);
  const [starting, setStarting] = useState(false);

  const start = async (kind: 'gym' | 'home') => {
    setStarting(true);
    try {
      const id = await startWorkout(db, kind, today(), Date.now());
      router.push({ pathname: '/workout/[id]', params: { id } });
    } finally {
      setStarting(false);
    }
  };

  const days = new Map<string, DiaryEntry[]>();
  for (const e of data?.entries ?? []) days.set(e.day, [...(days.get(e.day) ?? []), e]);

  return (
    <Screen top>
      <T size="title" accessibilityRole="header">Train</T>
      <Card>
        {data?.open ? (
          <Button
            label="Continue workout"
            kind="main"
            onPress={() => router.push({ pathname: '/workout/[id]', params: { id: data.open!.id } })}
          />
        ) : (
          <Row>
            <Button label="Start gym" kind="main" disabled={!data || starting} onPress={() => start('gym')} style={styles.fill} />
            <Button label="Start home" disabled={!data || starting} onPress={() => start('home')} style={styles.fill} />
          </Row>
        )}
        <Row>
          {(['swim', 'run', 'soccer', 'other'] as const).map((kind) => (
            <Button
              key={kind}
              label={{ swim: 'Swim', run: 'Run', soccer: 'Soccer', other: 'Other' }[kind]}
              onPress={() => router.push({ pathname: '/activity', params: { kind } })}
              style={styles.sport}
            />
          ))}
        </Row>
      </Card>
      {data && data.entries.length === 0 ? (
        <T tone="quiet">Your training history will show up here.</T>
      ) : null}
      {[...days].map(([day, entries]) => (
        <Card key={day} style={styles.day}>
          <T size="heading" style={styles.dayName}>{formatDay(day)}</T>
          <View>{entries.map((e) => <DiaryRow key={`${e.source}${e.id}`} entry={e} />)}</View>
        </Card>
      ))}
      {data && data.entries.length === limit ? (
        <Button label="Show older" onPress={() => setLimit(limit + PAGE)} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sport: { flex: 1, paddingHorizontal: 4 },
  day: { paddingBottom: 4, gap: 0 },
  dayName: { paddingBottom: 8 },
});

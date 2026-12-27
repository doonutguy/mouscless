import Storage from 'expo-sqlite/kv-store';
import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { stopBell } from '@/devices/rest-bell';
import { formatDay } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { trim } from '@/lib/numbers';
import { closeForgotten, type Closed } from '@/lib/workout-db';

import { Button, Card, Row, T } from './ui';

const KEY = 'closed-workout';

/** Closes a forgotten workout, and remembers to say so until somebody has seen it. */
export async function closeOldWorkout(db: Db): Promise<Closed | null> {
  const closed = await closeForgotten(db, Date.now());
  if (closed) {
    await stopBell().catch(() => undefined);
    await Storage.setItemAsync(KEY, JSON.stringify(closed)).catch(() => undefined);
    return closed;
  }
  const saved = await Storage.getItemAsync(KEY).catch(() => null);
  return saved ? (JSON.parse(saved) as Closed) : null;
}

export function ClosedWorkout({ closed, onSeen }: { closed: Closed; onSeen: () => void }) {
  const router = useRouter();
  const seen = () => Storage.removeItemAsync(KEY).catch(() => undefined);
  return (
    <Card>
      <T size="heading">I closed your workout for you</T>
      <T>{`${formatDay(closed.day)}: ${trim(closed.minutes, 0)} minutes until your last set, saved as medium effort.`}</T>
      <Row>
        <Button
          label="Change it"
          style={styles.fill}
          onPress={() => {
            void seen();
            router.push({ pathname: '/workout/[id]', params: { id: closed.id } });
          }}
        />
        <Button label="Fine" icon="check" style={styles.fill} onPress={() => void seen().then(onSeen)} />
      </Row>
    </Card>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

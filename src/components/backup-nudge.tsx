import Storage from 'expo-sqlite/kv-store';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { canSaveOutside, useBackup } from '@/devices/backup';
import { backupNeeds, formatWhen } from '@/lib/backup';

import { Button, Card, Row, T } from './ui';

const KEY = 'backup-later';
const LATER = 3 * 86_400_000;

/** On Today, and only while the diary has no fresh copy outside the phone. */
export function BackupNudge({ hasDiary }: { hasDiary: boolean }) {
  const router = useRouter();
  const backup = useBackup();
  // Quiet until the phone has answered.
  const [until, setUntil] = useState(Infinity);
  useEffect(() => void Storage.getItemAsync(KEY).then((saved) => setUntil(Number(saved) || 0), () => setUntil(0)), []);
  // The clock is only read to compare days, so a slightly old one does no harm.
  const [now] = useState(() => Date.now());
  const need = backup && canSaveOutside ? backupNeeds(backup.copies, now, hasDiary) : null;
  if (!need || until > now) return null;
  const at = backup?.copies.diary?.at;
  const later = () => {
    setUntil(Infinity);
    Storage.setItemAsync(KEY, String(Date.now() + LATER)).catch(() => undefined);
  };
  return (
    <Card>
      <T size="heading">{need === 'setup' ? 'Your diary has no spare key' : 'Your backup has stopped'}</T>
      <T>
        {need === 'setup'
          ? 'It lives only on this phone. Pick a place in Google Drive once, and the app keeps a copy there by itself.'
          : `${at ? `The last good copy is from ${formatWhen(at)}.` : 'No copy got through yet.'} Take a look, it takes a minute.`}
      </T>
      <Row>
        <Button label="Later" onPress={later} style={styles.fill} />
        <Button label={need === 'setup' ? 'Set up backup' : 'Look at it'} onPress={() => router.push('/backup')} style={styles.fill} />
      </Row>
    </Card>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

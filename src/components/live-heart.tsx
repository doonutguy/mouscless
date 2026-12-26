import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { listenToSensor, useHeart } from '@/devices/heart-rate';
import { getProfile, type Db } from '@/lib/db';
import { addHeartReading, getSensor } from '@/lib/device-db';
import { likelyMaxHeart } from '@/lib/heart';

import { Icon } from './icon';
import { colors } from './theme';
import { Row, T } from './ui';
import { useLoad } from './use-load';

const load = async (db: Db) => ({ sensor: await getSensor(db), profile: await getProfile(db) });

/**
 * The heartbeat from the saved sensor. Shows nothing without one. With `record`
 * the readings are kept, for the average after training.
 */
export function LiveHeart({ record = false }: { record?: boolean }) {
  const { db, data } = useLoad(load);
  const { bpm, problem } = useHeart();
  const sensor = data?.sensor;
  useEffect(() => {
    if (!sensor) return;
    return listenToSensor(sensor, (value) => {
      if (record) addHeartReading(db, value, Date.now()).catch(() => {});
    });
  }, [db, sensor, record]);
  if (!sensor) return null;
  const age = data.profile ? new Date().getFullYear() - data.profile.birth_year : null;
  return (
    <Row style={styles.row}>
      <Icon name="heart" color={bpm === null ? colors.quiet : colors.accent} size={30} />
      {bpm === null ? (
        <T tone="quiet" style={styles.fill}>{problem ?? `Looking for ${sensor.name}…`}</T>
      ) : (
        <View accessible accessibilityLabel={`Heart rate ${bpm}`} style={styles.reading}>
          <T size="title">{bpm}<T size="body" tone="quiet" bold> bpm</T></T>
          {age ? <T size="small" tone="quiet">{`About ${Math.round((bpm / likelyMaxHeart(age)) * 100)}% of your likely max`}</T> : null}
        </View>
      )}
    </Row>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 60, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, backgroundColor: colors.card },
  reading: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fill: { flex: 1 },
});

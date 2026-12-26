import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Db } from '@/lib/db';
import { getHeartSummary, getSavedTrack, type HeartSummary } from '@/lib/device-db';
import { formatPace, trim } from '@/lib/numbers';

import { RouteShape } from './route-shape';
import { Card, Row, Stat, T } from './ui';
import { useLoad } from './use-load';

/** Average and highest heart rate between two moments. Nothing when no sensor was on. */
export function HeartBetween({ from, to }: { from: number; to: number }) {
  const load = useCallback((db: Db) => getHeartSummary(db, from, to), [from, to]);
  const { data } = useLoad(load);
  return data ? <Card><HeartStats heart={data} /></Card> : null;
}

export function HeartStats({ heart }: { heart: HeartSummary }) {
  return (
    <Row style={styles.top}>
      <Stat label="Average heart rate" value={String(heart.average)} unit="bpm" style={styles.fill} />
      <Stat label="Highest" value={String(heart.highest)} unit="bpm" style={styles.fill} />
    </Row>
  );
}

export function Splits({ splits }: { splits: number[] }) {
  if (splits.length === 0) return null;
  const fastest = Math.min(...splits);
  return (
    <View style={styles.splits}>
      <T size="heading">Each kilometre</T>
      {splits.map((ms, i) => (
        <Row key={i} style={styles.between}>
          <T tone="quiet">{`Km ${i + 1}`}</T>
          <T bold tone={ms === fastest && splits.length > 1 ? 'accent' : 'text'}>{formatPace(ms / 60_000)}</T>
        </Row>
      ))}
    </View>
  );
}

/** What GPS and a heart rate sensor recorded for an activity, if they did. */
export function TrackDetails({ activityId }: { activityId: number }) {
  const load = useCallback(
    async (db: Db) => {
      const track = await getSavedTrack(db, activityId);
      return { track, heart: track && (await getHeartSummary(db, track.started_at, track.ended_at)) };
    },
    [activityId],
  );
  const { data } = useLoad(load);
  if (!data?.track) return null;
  const { track, heart } = data;
  return (
    <Card>
      <RouteShape route={track.route} />
      {track.top_kmh ? <Stat label="Top speed" value={trim(track.top_kmh)} unit="km/h" /> : null}
      {heart ? <HeartStats heart={heart} /> : null}
      <Splits splits={track.splits} />
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { alignItems: 'flex-start' },
  between: { justifyContent: 'space-between' },
  splits: { gap: 8 },
});

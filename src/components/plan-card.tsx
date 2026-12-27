import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Day } from '@/lib/dates';
import { SESSIONS, type SessionKey } from '@/lib/drills';
import { isDone, planWeek, weekInfo } from '@/lib/plan';
import type { loadPlanDay } from '@/lib/predator-db';

import { Icon, IconTile, type IconName } from './icon';
import { NewReview } from './plan-changes';
import { FOCUS_LABEL } from './labels';
import { colors, KIND_COLOR } from './theme';
import { Button, Card, Row, T } from './ui';

export type PlanDay = Awaited<ReturnType<typeof loadPlanDay>>;

/** Today's part of the plan: the session and the daily armor. */
export function PlanCard({ data, day }: { data: PlanDay; day: Day }) {
  const router = useRouter();
  const { plan, ticks, diary } = data;
  if (!plan) {
    return (
      <Card>
        <T size="title">Your training plan</T>
        <T tone="quiet">Running, swimming, climbing, calisthenics and weights take turns, so your whole body grows and not only your bench press. It works without internet.</T>
        <Button label="Set up my plan" icon="plan" kind="main" onPress={() => router.push('/plan')} />
      </Card>
    );
  }
  const session = planWeek(plan, day).find((d) => d.day === day)?.session ?? null;
  const info = weekInfo(plan, day);
  return (
    <Card>
      <Row style={styles.top}>
        <View style={styles.fill}>
          <T size="small" tone="quiet">{`${FOCUS_LABEL[info.focus].label} · week ${info.week} of 4${info.easy ? ', easy' : ''}`}</T>
          <T size="heading">Today’s plan</T>
        </View>
        <Button label="Week" icon="plan" onPress={() => router.push('/plan')} />
      </Row>
      {session ? (
        <SessionRow session={session} day={day} done={isDone(session, day, ticks, diary)} />
      ) : (
        <T>Rest day. Muscles grow while you rest, like bread rising after the kneading.</T>
      )}
      {data.news > 0 ? <NewReview /> : null}
      {session === 'flow' ? null : <SessionRow session="armor" day={day} done={isDone('armor', day, ticks, diary)} />}
    </Card>
  );
}

/** Each kind of day keeps its sport's icon and colour, so a mixed week looks mixed. */
const LOOK: Record<SessionKey, { icon: IconName; color: string }> = {
  lower: { icon: 'gym', color: KIND_COLOR.gym },
  upper: { icon: 'gym', color: KIND_COLOR.gym },
  calis: { icon: 'calisthenics', color: KIND_COLOR.home },
  climb: { icon: 'climb', color: KIND_COLOR.climb },
  speed: { icon: 'speed', color: KIND_COLOR.run },
  intervals: { icon: 'run', color: KIND_COLOR.run },
  long: { icon: 'run', color: KIND_COLOR.run },
  swimhard: { icon: 'swim', color: KIND_COLOR.swim },
  swimeasy: { icon: 'swim', color: KIND_COLOR.swim },
  flow: { icon: 'flexibility', color: KIND_COLOR.other },
  armor: { icon: 'joints', color: KIND_COLOR.other },
  desk: { icon: 'flexibility', color: KIND_COLOR.other },
};

export function SessionRow({ session, day, done, label }: { session: SessionKey; day: Day; done: boolean; label?: string }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label ? `${label}: ` : ''}${SESSIONS[session].name}${done ? ', done' : ''}`}
      onPress={() => router.push({ pathname: '/session/[key]', params: { key: session, day } })}
      style={({ pressed }) => [styles.session, pressed && { opacity: 0.8 }]}>
      {label ? <T bold tone="quiet" style={styles.label}>{label}</T> : null}
      <IconTile name={LOOK[session].icon} color={LOOK[session].color} size={36} />
      <T bold style={styles.fill}>{SESSIONS[session].name}</T>
      <Icon name={done ? 'check' : 'next'} color={done ? colors.accent : colors.quiet} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { justifyContent: 'space-between' },
  label: { width: 36 },
  session: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.field },
});

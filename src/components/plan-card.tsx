import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Day } from '@/lib/dates';
import { SESSIONS, type SessionKey } from '@/lib/drills';
import { planWeek, weekInfo } from '@/lib/plan';
import type { loadPlanDay } from '@/lib/predator-db';

import { Icon } from './icon';
import { FOCUS_LABEL } from './labels';
import { colors } from './theme';
import { Button, Card, Row, T } from './ui';

export type PlanDay = Awaited<ReturnType<typeof loadPlanDay>>;

/** Today's part of the plan: the session and the daily armor. */
export function PlanCard({ data, day }: { data: PlanDay; day: Day }) {
  const router = useRouter();
  const { plan, ticks } = data;
  if (!plan) {
    return (
      <Card>
        <T size="title">Your training plan</T>
        <T tone="quiet">A week of training that takes turns: strong, fast, then tireless. It works without internet.</T>
        <Button label="Set up my plan" icon="plan" kind="main" onPress={() => router.push('/plan')} />
      </Card>
    );
  }
  const session = planWeek(plan, day).find((d) => d.day === day)?.session ?? null;
  const info = weekInfo(plan, day);
  const isDone = (key: SessionKey) => ticks.some((t) => t.day === day && t.session === key && t.done);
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
        <SessionRow session={session} day={day} done={isDone(session)} />
      ) : (
        <T>Rest day. Muscles grow while you rest, like bread rising after the kneading.</T>
      )}
      <SessionRow session="armor" day={day} done={isDone('armor')} />
    </Card>
  );
}

export function SessionRow({ session, day, done, label }: { session: SessionKey; day: Day; done: boolean; label?: string }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label ? `${label}: ` : ''}${SESSIONS[session].name}${done ? ', done' : ''}`}
      onPress={() => router.push({ pathname: '/session/[key]', params: { key: session, day } })}
      style={({ pressed }) => [styles.session, pressed && { opacity: 0.8 }]}>
      {label ? <T bold tone="quiet" style={styles.label}>{label}</T> : null}
      <T bold style={styles.fill}>{SESSIONS[session].name}</T>
      <Icon name={done ? 'check' : 'next'} color={done ? colors.accent : colors.quiet} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { justifyContent: 'space-between' },
  label: { width: 42 },
  session: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.field },
});

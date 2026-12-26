import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { Day } from '@/lib/dates';
import { trim } from '@/lib/numbers';
import { clock, planDay, type DayPlan, type Schedule, type SleepCare, type Span } from '@/lib/shifts';

import { Icon, type IconName } from './icon';
import { colors } from './theme';
import { Button, Card, Row, T } from './ui';

export const span = ({ start, end }: Span) => `${clock(start)} to ${clock(end)}`;

/** Why today is lighter, in one or two sentences. */
export function tiredText({ tired, last, week }: SleepCare): string {
  if (tired.includes('first night')) return 'You have been up for a long time around this first night shift, so there is less to do. No records and no sprints today.';
  if (tired.includes('short')) return `You slept ${trim(last ?? 0)} hours. That is a phone at 40 percent, so there is less to do. No records and no sprints today.`;
  return `You slept ${trim(week ?? 0)} hours a day this week. Small debts add up, so there is less to do until you catch up.`;
}

const TRAIN_LABEL = { before: 'Train before work', after: 'Train after work', free: 'Train' };

function trainText(plan: DayPlan): string {
  if (!plan.train) return 'No good gap, rest';
  return span(plan.train);
}

export function Line({ icon, label, value, color = colors.text }: { icon: IconName; label: string; value: string; color?: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`}>
      <Row>
        <Icon name={icon} color={color} size={22} />
        <T tone="quiet" numberOfLines={2} style={styles.label}>{label}</T>
        <T bold style={styles.value}>{value}</T>
      </Row>
    </View>
  );
}

/** Hard training close to bed costs sleep, easy training doesn't. */
export function hardText({ train, hardUntil }: DayPlan): string | null {
  if (!train || hardUntil === null) return null;
  return hardUntil - train.start < 30
    ? 'Bed is close, so train easy today: technique, a light swim or jog, mobility.'
    : `Finish hard training by ${clock(hardUntil)}. Your engine needs about 4 hours to cool down before bed. Easy training can go on longer.`;
}

/** The day as a list of times, in the order they happen. */
export function DayLines({ plan, hold }: { plan: DayPlan; /** Hard training waits for a doctor. */ hold: boolean }) {
  const straightOn = plan.until < plan.next.start;
  const lines: { at: number; line: Parameters<typeof Line>[0] }[] = [
    ...plan.work.map((w) => ({ at: w.start, line: { icon: 'work' as const, label: 'Work', value: span(w) } })),
    ...(plan.nap ? [{ at: plan.nap.start, line: { icon: 'bed' as const, label: 'Short sleep', value: span(plan.nap), color: colors.accent } }] : []),
    {
      at: plan.train?.start ?? plan.sleep.end,
      line: {
        icon: 'train',
        label: plan.train && !hold ? TRAIN_LABEL[plan.train.when] : 'Train',
        value: hold ? 'See a doctor first' : trainText(plan),
        color: colors.accent,
      },
    },
    ...plan.blocks.map(({ block, at }) => ({
      at: at?.start ?? plan.until - 1,
      line: {
        icon: block.protected ? ('lock' as const) : ('timer' as const),
        label: block.name,
        value: !at ? 'No room today' : at.end - at.start < block.minutes ? `${span(at)}, shorter` : span(at),
      },
    })),
    ...(plan.coffee !== null && plan.coffee > plan.sleep.end ? [{ at: plan.coffee, line: { icon: 'coffee' as const, label: 'Last coffee', value: clock(plan.coffee) } }] : []),
    ...(straightOn ? [{ at: plan.until, line: { icon: 'work' as const, label: 'First night shift', value: clock(plan.until) } }] : []),
    { at: plan.next.start, line: { icon: 'bed', label: plan.next.nap ? 'Nap before work' : 'Sleep', value: span(plan.next), color: colors.accent } },
  ];
  const hard = hold ? null : hardText(plan);
  return (
    <>
      {lines.sort((a, b) => a.at - b.at).map(({ line }, i) => <Line key={i} {...line} />)}
      {hard ? <T size="small" tone="quiet">{hard}</T> : null}
    </>
  );
}

/** On the first screen: today's times, or the way to set them up. */
export function SleepCard({ schedule, care, day, hold }: { schedule: Schedule | null; care: SleepCare; day: Day; hold: boolean }) {
  const router = useRouter();
  if (!schedule) {
    return (
      <Card>
        <T size="heading">Sleep and work</T>
        <T tone="quiet">Add your work hours, also for night shifts, and see when to sleep, train and stop drinking coffee.</T>
        <Button label="Add my work hours" icon="bed" onPress={() => router.push('/work-hours')} />
      </Card>
    );
  }
  return (
    <Card>
      <T size="heading">Sleep and work</T>
      <DayLines plan={planDay(schedule, day)} hold={hold} />
      {care.tired.length > 0 ? <T size="small" tone="accent">{tiredText(care)}</T> : null}
      <Button label="Sleep plan" icon="bed" onPress={() => router.push('/sleep')} />
    </Card>
  );
}

const styles = StyleSheet.create({ label: { width: 140 }, value: { flex: 1, textAlign: 'right' } });

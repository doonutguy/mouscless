import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { PROOF, type PlanChange } from '@/lib/adapt';
import { formatDay } from '@/lib/dates';
import { EXERCISES } from '@/lib/library/index';
import { trim } from '@/lib/numbers';
import type { Area } from '@/lib/pain';

import { AREA_LABEL } from './labels';
import { Sources } from './proof';
import { Button, Card, Row, T } from './ui';

const nameOf = (id: string | null) => (id && EXERCISES[id]?.name) || 'This exercise';
const low = (id: string | null) => nameOf(id).toLowerCase();
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

/** What changed, and the reason in plain words. */
export function describeChange(c: PlanChange): { title: string; why: string } {
  switch (c.kind) {
    case 'spare':
      return {
        title: `${nameOf(c.to_id)} instead of ${low(c.what)}`,
        why: `You swapped ${low(c.what)} ${times(c.seen)} because it hurt. Pain is a warning light, so we take the smoother road for 4 weeks and don’t push harder. If it still hurts by then, let a doctor or physio look.`,
      };
    case 'gentle':
      return {
        title: `Going easy on your ${AREA_LABEL[c.what as Area].toLowerCase()}`,
        why: `It hurt 4 or more on ${c.seen} days in the past two weeks. The plan picks kinder exercises for 4 weeks. Still sore after that, or getting worse? Let a doctor or physio look.`,
      };
    case 'lighter':
      return {
        title: 'An easier week',
        why: `Your energy was ${trim(c.seen)} out of 10 on average these two weeks. A phone at 30 percent needs the charger, not more apps, so there are fewer sets this week. Tired for weeks without a reason? Ask a doctor.`,
      };
    case 'build':
      return {
        title: `${nameOf(c.to_id)} instead of ${low(c.what)}, with one extra set`,
        why: `${nameOf(c.what)} was too hard ${times(c.seen)}. So you train the weak link with the version you can do, like lower steps on the same ladder. After 4 weeks ${low(c.what)} comes back and you try again.`,
      };
    case 'gear':
      return { title: `${nameOf(c.to_id)} instead of ${low(c.what)}`, why: `The equipment for ${low(c.what)} was missing ${times(c.seen)}. This one works with what you have.` };
    case 'like':
      return { title: `${nameOf(c.to_id)} instead of ${low(c.what)}`, why: `You swapped ${low(c.what)} ${times(c.seen)} and kept picking this one. The exercise you do beats the one you skip. Now stay with it, because changing all the time may slow you down.` };
    case 'more':
      return { title: `One extra set of ${low(c.what)}`, why: `Your best stood still over your last ${c.seen} workouts with it. More sets help in general. That one more gets a stuck wheel rolling is my guess, so we try it for 4 weeks. Take the weight the session suggests, too.` };
    case 'days':
      return { title: `Train ${c.what} days a week?`, why: `You missed ${c.seen} sessions in 3 weeks. A small plan you finish beats a big one you don’t, and even one strength session a week keeps your strength. You can go back under “Change my plan” any time.` };
  }
}

export function ChangeCard({ change, past = false, busy, onSet }: { change: PlanChange; past?: boolean; busy: boolean; onSet: (state: PlanChange['state']) => void }) {
  const { title, why } = describeChange(change);
  return (
    <Card>
      <T size="heading" tone={change.state === 'off' ? 'quiet' : 'accent'}>{title}</T>
      <T>{why}</T>
      <Sources ids={PROOF[change.kind]} />
      {past ? null : change.state === 'asked' ? (
        <Row>
          <Button label="Yes, do that" kind="main" disabled={busy} onPress={() => onSet('on')} style={styles.fill} />
          <Button label="No, keep it" disabled={busy} onPress={() => onSet('off')} style={styles.fill} />
        </Row>
      ) : change.state === 'on' ? (
        change.kind === 'days' ? null : (
          <>
            <T size="small" tone="quiet">{change.until ? `Until ${formatDay(change.until)}.` : 'Until you undo it.'}</T>
            <Button label="Undo this change" icon="back" disabled={busy} onPress={() => onSet('off')} />
          </>
        )
      ) : change.kind === 'days' ? (
        <T size="small" tone="quiet">You kept your days.</T>
      ) : (
        <Button label="Put it back" disabled={busy} onPress={() => onSet('on')} />
      )}
    </Card>
  );
}

/** One line on the plan card, only while there is something you haven't seen. */
export function NewReview() {
  const router = useRouter();
  return (
    <Button
      label="Your plan adapted. See why"
      kind="main"
      onPress={() => router.push('/review')}
    />
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

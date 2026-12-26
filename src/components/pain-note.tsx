import { StyleSheet, View } from 'react-native';

import { AREAS, painAdvice, type CheckIn, type PainAdvice } from '@/lib/pain';
import type { Day } from '@/lib/dates';

import { AREA_LABEL } from './labels';
import { Card, T } from './ui';

const REASON: Record<PainAdvice, string> = {
  high: 'hurts a lot. Rest it, and have a doctor or physio look at it if it isn’t clearly better tomorrow.',
  worse: 'is hurting more than last week. See a doctor or physio.',
  lasting: 'has been hurting for three weeks or more. See a doctor or physio.',
};

/** Areas that need a person to look at them. Shows nothing when there are none. */
export function PainNote({ checkIns, day }: { checkIns: CheckIn[]; day: Day }) {
  const lines = AREAS.flatMap((area) => {
    const advice = painAdvice(area, checkIns, day);
    return advice ? [{ area, text: `Your ${AREA_LABEL[area].toLowerCase()} ${REASON[advice]}` }] : [];
  });
  if (lines.length === 0) return null;
  return (
    <Card>
      <T size="heading" tone="danger">Get this looked at</T>
      {lines.map((l) => <T key={l.area}>{l.text}</T>)}
      <T size="small" tone="quiet">An app is like a smoke alarm. It can tell you something is wrong, but not what is burning.</T>
    </Card>
  );
}

const EMERGENCY = [
  'Numbness around your genitals or bottom, less feeling during sex, or trouble peeing, pooping or holding it in',
  'Pain, tingling, weakness or numbness in both legs',
  'New weakness or numbness in your face, an arm or a leg, slurred speech or double vision',
  'Chest pain, fainting, or being badly out of breath when you should have recovered',
  'Neck or back pain after a bad fall or a crash',
];
const SOON = [
  'A fever, or feeling unwell, along with the pain',
  'Pain that starts suddenly and strongly, or gets worse fast',
  'Pain that wakes you at night or doesn’t ease with rest',
  'A joint that is very swollen, hot, locked, or gives way',
  'Weight loss you can’t explain',
  'Pain that isn’t better after a few weeks',
];

/** Warning signs, from NHS advice on back and neck pain, plus a few of our own. */
export function WarningSigns() {
  return (
    <Card>
      <T size="heading" tone="danger">Call an emergency number now if you have</T>
      <Points items={EMERGENCY} />
      <T size="heading">See a doctor soon if you have</T>
      <Points items={SOON} />
    </Card>
  );
}

function Points({ items }: { items: string[] }) {
  return (
    <View style={styles.points}>
      {items.map((text) => (
        <View key={text} style={styles.point}>
          <T tone="quiet">•</T>
          <T style={styles.fill}>{text}</T>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  points: { gap: 8 },
  point: { flexDirection: 'row', gap: 10 },
});

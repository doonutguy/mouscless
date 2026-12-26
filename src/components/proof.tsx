import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import type { Rule } from '@/lib/papers/rules';
import { GRADES, nameOf, paperOf, type Grade, type Paper, type SourceId } from '@/lib/papers/sources';
import { findPaper, isLinked } from '@/lib/study/papers';

import { colors } from './theme';
import { Button, Card, Row, T } from './ui';

const LEVEL: Record<Grade, number> = { strong: 3, moderate: 2, weak: 1, opinion: 0 };

/** Three dots, filled for how sure the science is, with the words next to them. */
export function GradeMark({ grade }: { grade: Grade }) {
  return (
    <Row style={styles.mark}>
      <Row style={styles.dots}>
        {[1, 2, 3].map((n) => <View key={n} style={[styles.dot, { backgroundColor: n <= LEVEL[grade] ? colors.accent : colors.line }]} />)}
      </Row>
      <T size="small" bold>{GRADES[grade].name}</T>
    </Row>
  );
}

/** Goes under advice. A tap shows what the papers found. */
export function Sources({ ids }: { ids: readonly SourceId[] }) {
  const router = useRouter();
  if (ids.length === 0) return <T size="small" tone="quiet">Based on common coaching practice, not on one study.</T>;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/proof', params: { ids: ids.join(',') } })}
      style={styles.link}>
      <T size="small" tone="quiet">
        {`Based on: ${ids.map((id) => nameOf(paperOf(id))).join('; ')}. `}
        <T size="small" tone="accent" bold>See the proof</T>
      </T>
    </Pressable>
  );
}

const KIND: Record<Paper['kind'], string> = {
  guideline: 'Guideline',
  review: 'Review of many studies',
  trial: 'Experiment',
  study: 'Study',
  opinion: 'What experts agree on',
};

export function PaperCard({ paper }: { paper: Paper }) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const mine = paper.pmcid ? findPaper(paper.pmcid) : undefined;
  const open = () => Linking.openURL(paper.url).then(() => setFailed(false), () => setFailed(true));
  return (
    <Card>
      <View>
        <T size="small" tone="quiet">{`${KIND[paper.kind]}, ${paper.journal}`}</T>
        <T size="heading">{nameOf(paper)}</T>
      </View>
      <GradeMark grade={paper.grade} />
      <T>{paper.finding}</T>
      <T tone="quiet">{`Keep in mind: ${paper.limit}`}</T>
      <T size="small" tone="quiet">{paper.title}</T>
      {mine ? <Button label={isLinked(mine) ? 'Explained in Study' : 'Read it in Study'} icon="study" onPress={() => router.push({ pathname: '/study/[id]', params: { id: mine.id } })} /> : null}
      <Button label="Open the paper online" onPress={open} />
      {failed ? <T size="small" tone="danger">{`I couldn’t open it. The address is ${paper.url}`}</T> : null}
    </Card>
  );
}

export function RuleCard({ rule }: { rule: Rule }) {
  return (
    <Card>
      <T bold>{rule.advice}</T>
      <GradeMark grade={rule.grade} />
      {rule.but ? <T tone="quiet">{rule.but}</T> : null}
      <Sources ids={rule.papers} />
    </Card>
  );
}

const styles = StyleSheet.create({
  mark: { gap: 10 },
  dots: { gap: 4 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  link: { minHeight: 48, justifyContent: 'center' },
});

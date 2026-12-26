import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { FlipCard } from '@/components/flip-card';
import { WHO_LABEL, Words } from '@/components/study';
import { savePlace } from '@/components/study-progress';
import { colors } from '@/components/theme';
import { Bar, Button, Row, Screen, T } from '@/components/ui';
import { today } from '@/lib/dates';
import { GRADES } from '@/lib/papers/sources';
import { findPaper } from '@/lib/study/papers';
import type { AnyPaper } from '@/lib/study/types';

function cardsOf(paper: AnyPaper): { question: string; answer: ReactNode }[] {
  return [
    { question: 'Why did they do it?', answer: <T style={styles.answer}>{paper.purpose}</T> },
    {
      question: 'How did they find out?',
      answer: (
        <>
          <T style={styles.answer}>{paper.method}</T>
          <T tone="quiet">{`Who was studied? ${WHO_LABEL[paper.who]}.`}</T>
        </>
      ),
    },
    {
      question: 'What came out?',
      answer: (
        <>
          <T style={styles.answer}>{paper.found}</T>
          <T tone="quiet">{`How sure is it? ${GRADES[paper.trust].name}. ${GRADES[paper.trust].text}`}</T>
        </>
      ),
    },
    {
      question: 'What can’t it prove?',
      answer: (
        <>
          {paper.limits.map((l) => (
            <View key={l} style={styles.limit}>
              <View style={styles.dot} />
              <T style={styles.fill}>{l}</T>
            </View>
          ))}
          {paper.shelf === 'women' ? <T bold>It describes groups. One woman can be quite different, and that is normal.</T> : null}
        </>
      ),
    },
    { question: 'What does it mean in daily life?', answer: <T style={styles.answer}>{paper.use}</T> },
    { question: 'What do the hard words mean?', answer: <Words paper={paper} /> },
  ];
}

export default function Cards() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const paper = findPaper(id);
  if (!paper) return <Screen>{null}</Screen>;
  const cards = cardsOf(paper);
  const last = at === cards.length - 1;
  const go = (to: number) => {
    setAt(to);
    setOpen(false);
  };
  const finish = () => {
    savePlace(id, { done: today(), chapter: 0 });
    router.dismissTo('/study');
  };
  return (
    <Screen
      key={at}
      footer={
        <Row>
          <Button label="" icon="back" accessibilityLabel="Card before" disabled={at === 0} onPress={() => go(at - 1)} />
          <Button label={last ? 'I’ve got it' : 'Next card'} kind={open ? 'main' : 'plain'} style={styles.fill} onPress={() => (last ? finish() : go(at + 1))} />
        </Row>
      }>
      <Stack.Screen options={{ title: `Card ${at + 1} of ${cards.length}` }} />
      <Bar share={(at + 1) / cards.length} color={colors.accent} ticks={cards.length} />
      <T bold>{paper.name}</T>
      <FlipCard question={cards[at].question} open={open} onFlip={() => setOpen(!open)}>{cards[at].answer}</FlipCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  answer: { fontSize: 18, lineHeight: 27 },
  limit: { flexDirection: 'row', gap: 12 },
  dot: { width: 6, height: 6, borderRadius: 2, marginTop: 8, backgroundColor: colors.accent },
});

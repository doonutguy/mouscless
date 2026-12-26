import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BlockView, CHAPTER_HINT, Words } from '@/components/study';
import { savePlace, usePlaces } from '@/components/study-progress';
import { colors } from '@/components/theme';
import { Bar, Button, Card, Row, Screen, T } from '@/components/ui';
import { findPaper } from '@/lib/study/papers';
import { chaptersOf } from '@/lib/study/text';
import { TEXTS } from '@/lib/study/texts';

/** One chapter at a time, so there is always an end in sight. */
export default function Read() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const places = usePlaces();
  const insets = useSafeAreaInsets();
  const [words, setWords] = useState(false);
  const chapters = useMemo(() => (TEXTS[id] ? chaptersOf(TEXTS[id]().blocks) : []), [id]);
  const paper = findPaper(id);
  if (!paper || !places || chapters.length === 0) return <Screen>{null}</Screen>;
  const at = Math.min(places[id]?.chapter ?? 0, chapters.length - 1);
  const chapter = chapters[at];
  const last = at === chapters.length - 1;
  const hint = CHAPTER_HINT[chapter.kind];
  const go = (to: number) => savePlace(id, { chapter: to });
  return (
    <>
      <Screen
        // A new chapter starts at the top.
        key={at}
        footer={
          <Row>
            <Button label="" icon="back" accessibilityLabel="Part before" disabled={at === 0} onPress={() => go(at - 1)} />
            <Button label="Words" onPress={() => setWords(true)} style={styles.fill} />
            <Button
              label={last ? 'Flip cards' : 'Next part'}
              kind="main"
              style={styles.wide}
              onPress={() => (last ? router.replace({ pathname: '/study/cards/[id]', params: { id } }) : go(at + 1))}
            />
          </Row>
        }>
        <Stack.Screen options={{ title: `${at + 1} of ${chapters.length}` }} />
        <Bar share={(at + 1) / chapters.length} color={colors.accent} ticks={chapters.length} />
        <View>
          {chapter.within ? <T bold tone="accent">{chapter.within}</T> : null}
          <T size="page" accessibilityRole="header" accessibilityLabel={chapter.title}>{chapter.title}</T>
        </View>
        {hint ? <Card><T>{hint}</T></Card> : null}
        {chapter.blocks.map((b, i) => <BlockView key={i} block={b} />)}
      </Screen>
      <Modal visible={words} transparent animationType="slide" onRequestClose={() => setWords(false)}>
        <View style={styles.back}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
            <T size="title">Words in this paper</T>
            <ScrollView><Words paper={paper} /></ScrollView>
            <Button label="Back to the text" kind="main" onPress={() => setWords(false)} />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  wide: { flex: 2 },
  back: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#000000A6' },
  sheet: { maxHeight: '85%', borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: colors.card, padding: 18, gap: 16 },
});

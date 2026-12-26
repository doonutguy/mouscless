import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type TextStyle } from 'react-native';

import type { AnyPaper, Block, Shelf, Trust, Who } from '@/lib/study/types';
import { isLinked, type Why } from '@/lib/study/papers';
import { pieces, plain, type ChapterKind, type Mark } from '@/lib/study/text';
import { FIGURES } from '@/lib/study/texts';

import { Icon } from './icon';
import { AREA_LABEL, FOCUS_LABEL } from './labels';
import { usePlaces } from './study-progress';
import { colors, FONT } from './theme';
import { Button, T } from './ui';

export const SHELF_LABEL: Record<Shelf, string> = {
  start: 'Start here',
  strength: 'Strength and muscle',
  engine: 'Heart, lungs and speed',
  move: 'Moving freely',
  pain: 'Joints, back and neck',
  sleep: 'Sleep and night work',
  food: 'Food',
  women: 'Female body',
};

export const LEVEL_LABEL = ['', 'Good first paper', 'Takes some effort', 'Heavy going'];

export const WHO_LABEL: Record<Who, string> = {
  men: 'Only men',
  women: 'Only women',
  both: 'Women and men',
  'mostly men': 'Mostly men',
  'mostly women': 'Mostly women',
  'not said': 'The paper doesn’t say how many women and men',
  nobody: 'Nobody was tested',
};

export const TRUST_LABEL: Record<Trust, { label: string; what: string }> = {
  strong: { label: 'Strong proof', what: 'Many good studies point the same way.' },
  medium: { label: 'Fair proof', what: 'A good clue, but not the last word.' },
  weak: { label: 'Thin proof', what: 'A first hint. The next study could say something else.' },
  opinion: { label: 'Expert opinion', what: 'People who know the subject share their view. It was not tested.' },
};

export function describeWhy(why: Why): string {
  if ('first' in why) return 'Teaches you how to read all the others';
  if ('next' in why) return 'The easiest one you haven’t read yet';
  if ('area' in why) return `${AREA_LABEL[why.area]}: it hurt at your last check-in`;
  if ('tired' in why) return 'You were short of sleep or energy at your last check-in';
  return `Your plan is in its block for ${FOCUS_LABEL[why.focus].label.toLowerCase()}`;
}

/** What a chapter is for, before the difficult words start. */
export const CHAPTER_HINT: Record<ChapterKind, string | null> = {
  abstract: 'The whole paper in one minute, like the trailer of a film. Don’t worry if half of it is unclear. Come back to it at the end.',
  intro: 'Why they did it. Look for the last paragraph: that is usually where the question is.',
  method: 'The recipe. Look for who took part, how many and for how long. On your first read you can skip the statistics.',
  result: 'What came out, without opinions yet. Look at the figures and tables first, then read.',
  talk: 'What the authors think it means. Here they are allowed an opinion, so read with a raised eyebrow.',
  end: 'The answer in a few lines. Does it promise more than the results showed?',
  other: null,
};

/** One paper in a list. `note` replaces the line below its name. */
export function PaperRow({ paper, note }: { paper: AnyPaper; note?: string }) {
  const router = useRouter();
  const place = usePlaces()?.[paper.id];
  const state = place?.done ? 'Read' : place?.chapter ? 'Started' : null;
  const line = [state, note ?? LEVEL_LABEL[paper.level], !note && isLinked(paper) && 'needs internet'].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={paper.name}
      onPress={() => router.push({ pathname: '/study/[id]', params: { id: paper.id } })}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}>
      <View style={styles.fill}>
        <T bold>{paper.name}</T>
        <T size="small" tone="quiet">{line}</T>
      </View>
      <Icon name={place?.done ? 'check' : 'next'} color={place?.done ? colors.accent : colors.quiet} size={20} />
    </Pressable>
  );
}

const MARK: Record<Mark, TextStyle> = {
  i: { fontStyle: 'italic' },
  b: { fontFamily: FONT.bold },
  sup: { fontSize: 11 },
  sub: { fontSize: 11 },
};

/** A line of a paper, with its bold, slanted and small parts. */
function Rich({ text, style, small = false }: { text: string; style?: TextStyle; small?: boolean }) {
  return (
    <T selectable size={small ? 'small' : 'body'} style={[!small && styles.reading, style]}>
      {pieces(text).map((p, i) => (p.marks.length > 0 ? <Text key={i} style={p.marks.map((m) => MARK[m])}>{p.text}</Text> : p.text))}
    </T>
  );
}

function Figure({ file, width, height, label, caption }: { file: string | null; width: number; height: number; label: string; caption: string }) {
  const screen = useWindowDimensions().width;
  const [large, setLarge] = useState(false);
  const wide = (screen - 32) * (large ? 2.4 : 1);
  return (
    <View style={styles.part}>
      {file ? (
        <ScrollView horizontal scrollEnabled={large} style={styles.paper} showsHorizontalScrollIndicator={large}>
          <Pressable accessibilityRole="imagebutton" accessibilityLabel={`${label || 'Figure'}. Tap to make it ${large ? 'smaller' : 'larger'}.`} onPress={() => setLarge(!large)}>
            <Image source={FIGURES[file]} style={{ width: wide, height: (wide * height) / width }} resizeMode="contain" />
          </Pressable>
        </ScrollView>
      ) : (
        <T size="small" tone="quiet" style={styles.missing}>This figure builds on somebody else’s work, so it was left out. You can see it in the original.</T>
      )}
      <T size="small" bold>{[label, file && (large ? 'Slide it sideways. Tap to make it smaller.' : 'Tap to make it larger.')].filter(Boolean).join('  ·  ')}</T>
      {caption ? <Rich small text={caption} style={{ color: colors.quiet }} /> : null}
    </View>
  );
}

const FIRST_ROWS = 8;

function Table({ label, caption, head, rows, foot }: { label: string; caption: string; head: number; rows: string[][]; foot: string }) {
  const [all, setAll] = useState(false);
  const columns = rows[0]?.length ?? 0;
  // A box with a single column is a list of key points, not a table.
  if (columns === 1) {
    return (
      <View style={[styles.part, styles.box]}>
        {label || caption ? <T size="small" bold>{[label, caption].filter(Boolean).join('  ·  ')}</T> : null}
        {rows.map((r, i) => <Rich key={i} text={r[0]} />)}
      </View>
    );
  }
  const widths = Array.from({ length: columns }, (_, x) => {
    const longest = Math.max(...rows.map((r) => r[x].replace(/<[^>]+>/g, '').length));
    return longest > 120 ? 250 : longest > 40 ? 170 : longest > 14 ? 120 : 84;
  });
  const shown = all ? rows : rows.slice(0, head + FIRST_ROWS);
  return (
    <View style={styles.part}>
      <T size="small" bold>{[label, columns > 2 && 'Slide it sideways'].filter(Boolean).join('  ·  ')}</T>
      {caption ? <Rich small text={caption} style={{ color: colors.quiet }} /> : null}
      {columns === 0 ? <T size="small" tone="quiet" style={styles.missing}>This table only makes sense with its colours. You can see it in the original.</T> : (
        <ScrollView horizontal style={styles.table}>
          <View>
            {shown.map((r, y) => (
              <View key={y} style={[styles.line, y < head && { backgroundColor: colors.field }]}>
                {r.map((cell, x) => (
                  <View key={x} style={{ width: widths[x] }}>
                    {cell ? <Rich small text={cell} style={y < head ? { fontFamily: FONT.bold } : undefined} /> : null}
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      )}
      {shown.length < rows.length ? <Button label={`Show all ${rows.length - head} rows`} onPress={() => setAll(true)} /> : null}
      {foot ? <Rich small text={foot} style={{ color: colors.quiet }} /> : null}
    </View>
  );
}

export function BlockView({ block }: { block: Block }) {
  switch (block[0]) {
    case 'h':
      return <T size={block[1] <= 2 ? 'title' : 'heading'} accessibilityRole="header" style={styles.header}>{plain(block[2])}</T>;
    case 'p':
      return <Rich text={block[1]} />;
    case 'li':
      return (
        <View style={styles.list}>
          {block[1].map((item, i) => (
            <View key={i} style={styles.item}>
              <View style={styles.dot} />
              <View style={styles.fill}><Rich text={item} /></View>
            </View>
          ))}
        </View>
      );
    case 'fig':
      return <Figure file={block[1]} width={block[2]} height={block[3]} label={block[4]} caption={block[5]} />;
    case 'tab':
      return <Table label={block[1]} caption={block[2]} head={block[3]} rows={block[4]} foot={block[5]} />;
  }
}

export function Words({ paper }: { paper: AnyPaper }) {
  return (
    <View style={styles.words}>
      {paper.words.map(([word, meaning]) => (
        <View key={word}>
          <T bold>{word}</T>
          <T>{meaning}</T>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  reading: { fontSize: 17, lineHeight: 26 },
  header: { marginTop: 12 },
  part: { gap: 8, marginVertical: 8 },
  paper: { borderRadius: 12, backgroundColor: '#FFFFFF' },
  missing: { borderRadius: 12, backgroundColor: colors.card, padding: 16 },
  box: { borderRadius: 20, backgroundColor: colors.card, padding: 18, gap: 14 },
  table: { borderRadius: 12, backgroundColor: colors.card },
  line: { flexDirection: 'row', gap: 14, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  list: { gap: 8 },
  item: { flexDirection: 'row', gap: 12 },
  dot: { width: 6, height: 6, borderRadius: 2, marginTop: 10, backgroundColor: colors.accent },
  words: { gap: 14 },
});

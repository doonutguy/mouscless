import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { DiaryEntry } from '@/lib/db';

import { Icon, KindTile } from './icon';
import { describeEntry, KIND_LABEL } from './labels';
import { colors } from './theme';
import { T } from './ui';

export function DiaryRow({ entry }: { entry: DiaryEntry }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.push(
          entry.source === 'workout'
            ? { pathname: '/workout/[id]', params: { id: entry.id } }
            : { pathname: '/activity', params: { id: entry.id } },
        )
      }
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.field }]}>
      <KindTile kind={entry.kind} />
      <View style={styles.words}>
        <T bold>{KIND_LABEL[entry.kind]}</T>
        <T size="small" tone={entry.minutes === null ? 'accent' : 'quiet'}>{describeEntry(entry)}</T>
      </View>
      <Icon name="next" color={colors.quiet} size={22} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 72,
    paddingHorizontal: 14,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  words: { flex: 1 },
});

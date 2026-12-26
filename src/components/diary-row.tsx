import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { DiaryEntry } from '@/lib/db';

import { describeEntry, KIND_LABEL } from './labels';
import { useColors } from './theme';
import { T } from './ui';

export function DiaryRow({ entry }: { entry: DiaryEntry }) {
  const router = useRouter();
  const colors = useColors();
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
      style={[styles.row, { borderColor: colors.line }]}>
      <View style={styles.words}>
        <T bold>{KIND_LABEL[entry.kind]}</T>
        <T size="small" tone={entry.minutes === null ? 'accent' : 'quiet'}>{describeEntry(entry)}</T>
      </View>
      <T tone="quiet">›</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  words: { flex: 1 },
});

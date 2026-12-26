import { useRoute, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { nextNote, type Note } from '@/lib/notes/notes';

import { HERE, markSeen, useSeen } from './seen-notes';
import { colors } from './theme';
import { Button, Card, Row, T } from './ui';

/** The first note of this screen that wasn't read yet. */
export function HowTo() {
  const screen = useRoute().name;
  const seen = useSeen();
  const router = useRouter();
  const next = seen && nextNote(HERE, screen, seen);
  if (!next) return null;
  const { note, place, of } = next;
  return (
    <Card style={styles.note}>
      <View>
        <T size="small" bold tone="accent">{of > 1 ? `How it works, ${place} of ${of}` : 'How it works'}</T>
        <T size="heading">{note.title}</T>
      </View>
      <NoteText note={note} />
      <Row>
        <Button label="All notes" onPress={() => router.push('/guide')} style={styles.fill} />
        <Button label="Got it" icon="check" onPress={() => markSeen(note.id)} style={styles.fill} />
      </Row>
    </Card>
  );
}

export function NoteText({ note }: { note: Note }) {
  return (
    <>
      <T>{note.text}</T>
      <View style={styles.steps}>
        {note.steps.map((step) => (
          <View key={step} style={styles.step}>
            <View style={styles.dot} />
            <T style={styles.fill}>{step}</T>
          </View>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  note: { borderWidth: 2, borderColor: colors.accent },
  steps: { gap: 8 },
  step: { flexDirection: 'row', gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 7, backgroundColor: colors.accent },
});

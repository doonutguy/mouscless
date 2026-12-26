import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { NoteText } from '@/components/how-to';
import { hideAll, HERE, showAll, useSeen } from '@/components/seen-notes';
import { colors } from '@/components/theme';
import { Button, Card, Row, Screen, T } from '@/components/ui';
import { GROUPS } from '@/lib/notes/notes';

/** Every how-to note, to read again. */
export default function Guide() {
  const router = useRouter();
  const seen = useSeen();
  const [open, setOpen] = useState<string | null>(null);
  const waiting = seen ? HERE.filter((n) => n.screens.length > 0 && !seen.has(n.id)).length : 0;
  return (
    <Screen>
      <T>Every part of the app in a few plain sentences. Tap one to read it.</T>
      {GROUPS.map((group) => {
        const notes = HERE.filter((n) => n.group === group);
        if (notes.length === 0) return null;
        return (
          <Card key={group} style={styles.group}>
            <T size="heading" style={styles.name}>{group}</T>
            {notes.map((n, i) => {
              const on = open === n.id;
              return (
                <View key={n.id} style={i > 0 && styles.line}>
                  <Pressable
                    accessibilityRole="button"
                    aria-expanded={on}
                    onPress={() => setOpen(on ? null : n.id)}
                    style={styles.title}>
                    <T bold tone={on ? 'accent' : 'text'} style={styles.fill}>{n.title}</T>
                    <T size="title" tone="quiet">{on ? '−' : '+'}</T>
                  </Pressable>
                  {on ? (
                    <View style={styles.note}>
                      <NoteText note={n} />
                      {n.open ? <Button label="Take me there" icon="next" onPress={() => router.navigate(n.open as Href)} /> : null}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </Card>
        );
      })}
      <Card>
        <T size="heading">Notes on the screens</T>
        <T tone="quiet">
          {waiting > 0
            ? `${waiting} ${waiting === 1 ? 'note is' : 'notes are'} still waiting on the screens they belong to. Each one shows until you tap “Got it”.`
            : 'You have read or hidden them all. A new feature still brings its own note, once.'}
        </T>
        <Row>
          <Button label="Show them again" onPress={showAll} style={styles.fill} />
          <Button label="Hide them all" disabled={waiting === 0} onPress={hideAll} style={styles.fill} />
        </Row>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  group: { gap: 0, paddingVertical: 12 },
  name: { paddingVertical: 6 },
  line: { borderTopWidth: 1, borderColor: colors.line },
  title: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingVertical: 6 },
  note: { gap: 14, paddingBottom: 16 },
});

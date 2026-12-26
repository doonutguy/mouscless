import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet } from 'react-native';

import { colors } from './theme';
import { T } from './ui';

const HALF_TURN = 170;

/** A card with a question on the front and the answer on the back. */
export function FlipCard({ question, open, onFlip, children }: { question: string; open: boolean; onFlip: () => void; children: ReactNode }) {
  // -1 and 1 stand on edge, where nobody can see the sides being swapped.
  const [turn] = useState(() => new Animated.Value(0));
  const [still, setStill] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill, () => undefined);
  }, []);
  const move = (toValue: number, easing: (t: number) => number) =>
    Animated.timing(turn, { toValue, duration: HALF_TURN, easing, useNativeDriver: true });
  const flip = () => {
    if (still) return onFlip();
    move(1, Easing.in(Easing.quad)).start(({ finished }) => {
      if (!finished) return;
      onFlip();
      turn.setValue(-1);
      move(0, Easing.out(Easing.quad)).start();
    });
  };
  const rotateY = turn.interpolate({ inputRange: [-1, 1], outputRange: ['-90deg', '90deg'] });
  return (
    <Animated.View style={{ transform: [{ perspective: 1200 }, { rotateY }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={open ? undefined : `${question} Tap to see the answer.`}
        accessibilityHint={open ? 'Turns the card back' : undefined}
        onPress={flip}
        style={[styles.card, !open && styles.front]}>
        {open ? (
          <>
            <T bold tone="accent">{question}</T>
            {children}
          </>
        ) : (
          <>
            <T size="page" tone="onAccent">{question}</T>
            <T tone="onAccent">Say it in your own words first. Then tap to turn the card.</T>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 380, borderRadius: 20, padding: 22, gap: 14, backgroundColor: colors.card },
  front: { justifyContent: 'space-between', backgroundColor: colors.accent },
});

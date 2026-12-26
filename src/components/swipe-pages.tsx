import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { colors } from './theme';
import { T } from './ui';

const EDGE = 16;

/**
 * Two pages side by side. The second one waits on both sides of the first, so
 * a swipe to the left and a swipe to the right both reach it.
 */
export function SwipePages({ names, first, second }: { names: [string, string]; first: ReactNode; second: ReactNode }) {
  const { width } = useWindowDimensions();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [place, setPlace] = useState(1);
  const page = place === 1 ? 0 : 1;
  const pages = [second, first, second];
  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => setPlace(Math.round(e.nativeEvent.contentOffset.x / width));
  return (
    <View style={styles.all}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {names.map((name, i) => {
          const on = page === i;
          return (
            <Pressable
              key={name}
              accessibilityRole="tab"
              accessibilityLabel={name}
              aria-selected={on}
              onPress={() => {
                if (!on) scroller.current?.scrollTo({ x: width * (i === 0 ? 1 : 2), animated: true });
              }}
              style={styles.tab}>
              <T bold tone={on ? 'text' : 'quiet'}>{name}</T>
              <View style={[styles.mark, on && { backgroundColor: colors.accent }]} />
            </Pressable>
          );
        })}
      </View>
      <ScrollView
        // A turned or folded phone gets a new width, so it starts at the middle again.
        key={width}
        ref={scroller}
        horizontal
        pagingEnabled
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: width, y: 0 }}
        // Only the browser needs this: it ignores contentOffset. On a phone, a late
        // layout could pull the page back in the middle of a swipe.
        onLayout={Platform.OS === 'web' ? () => scroller.current?.scrollTo({ x: width * place, animated: false }) : undefined}
        // No scrollEventThrottle: Android drops the last event with it, so a quick
        // swipe could show the map while the app still thinks it shows the calories.
        onScroll={settle}
        onMomentumScrollEnd={settle}
        style={{ width, marginHorizontal: -EDGE }}>
        {pages.map((content, i) => (
          <View
            key={i}
            aria-hidden={i !== place}
            importantForAccessibility={i === place ? 'auto' : 'no-hide-descendants'}
            style={[styles.page, { width }]}>
            {content}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 6 },
  tabs: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  tab: { minHeight: 48, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', gap: 6 },
  mark: { width: 28, height: 4, borderRadius: 2, backgroundColor: colors.field },
  page: { paddingHorizontal: EDGE, justifyContent: 'center' },
});

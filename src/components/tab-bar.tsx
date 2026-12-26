import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EdgeFade } from './glow';
import { Icon, type IconName } from './icon';
import { colors, FONT, wash } from './theme';
import { Screen, T } from './ui';

const HEIGHT = 68;
const MARGIN = 12;
const SPACE = HEIGHT + MARGIN * 2;

const ICON: Record<string, IconName> = { index: 'today', train: 'train', food: 'food', records: 'records', body: 'body' };

/** A screen with the tab bar floating over its end. */
export function TabScreen({ children }: { children: ReactNode }) {
  return <Screen top bottom={SPACE}>{children}</Screen>;
}

/** A bar that floats over the screen. */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={styles.place}>
      <EdgeFade edge="bottom" height={SPACE + insets.bottom} />
      <View style={[styles.bar, { marginBottom: insets.bottom + MARGIN }]}>
        {state.routes.map((route, i) => {
          const on = state.index === i;
          const title = descriptors[route.key].options.title ?? route.name;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={title}
              accessibilityState={{ selected: on }}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!on && !event.defaultPrevented) navigateToTab(route.key);
              }}
              style={[styles.tab, on && { backgroundColor: wash(colors.accent) }]}>
              <Icon name={ICON[route.name]} color={on ? colors.accent : colors.quiet} size={24} />
              <T maxFontSizeMultiplier={1.15} style={[styles.label, { color: on ? colors.accent : colors.quiet }]}>{title}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' },
  bar: {
    flexDirection: 'row',
    height: HEIGHT,
    marginHorizontal: 16,
    padding: 6,
    borderRadius: HEIGHT / 2,
    borderWidth: 1,
    borderColor: '#3A3A43',
    backgroundColor: '#1E1E23F2',
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 28 },
  label: { fontFamily: FONT.bold, fontSize: 12, lineHeight: 16 },
});

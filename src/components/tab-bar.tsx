import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from './icon';
import { colors, FONT } from './theme';
import { T } from './ui';

const ICON: Record<string, IconName> = { index: 'today', train: 'train', food: 'food', records: 'records', body: 'body' };

export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]}>
      {state.routes.map((route, i) => {
        const on = state.index === i;
        const title = descriptors[route.key].options.title ?? route.name;
        const color = on ? colors.accent : colors.quiet;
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
            style={[styles.tab, on && { borderColor: colors.accent }]}>
            <Icon name={ICON[route.name]} color={color} />
            <T maxFontSizeMultiplier={1.15} style={[styles.label, { color }]}>{title}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', paddingHorizontal: 8, backgroundColor: '#171A16' },
  tab: { flex: 1, height: 68, alignItems: 'center', justifyContent: 'center', gap: 3, borderTopWidth: 3, borderColor: 'transparent' },
  label: { fontFamily: FONT.bold, fontSize: 13, lineHeight: 17 },
});

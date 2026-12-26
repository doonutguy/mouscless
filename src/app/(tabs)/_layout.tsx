import { Tabs } from 'expo-router/js-tabs';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors } from '@/components/theme';

const icon = (name: SymbolViewProps['name']) =>
  function TabIcon({ color }: { color: SymbolViewProps['tintColor'] }) {
    return <SymbolView name={name} tintColor={color} size={24} />;
  };

export default function TabsLayout() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.quiet,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line, height: 64 + insets.bottom, paddingTop: 4 },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: icon({ ios: 'sun.max', android: 'today', web: 'today' }) }} />
      <Tabs.Screen name="train" options={{ title: 'Train', tabBarIcon: icon({ ios: 'dumbbell', android: 'fitness_center', web: 'fitness_center' }) }} />
      <Tabs.Screen name="food" options={{ title: 'Food', tabBarIcon: icon({ ios: 'fork.knife', android: 'restaurant', web: 'restaurant' }) }} />
      <Tabs.Screen name="records" options={{ title: 'PRs', tabBarIcon: icon({ ios: 'trophy', android: 'trophy', web: 'trophy' }) }} />
      <Tabs.Screen name="body" options={{ title: 'Body', tabBarIcon: icon({ ios: 'ruler', android: 'straighten', web: 'straighten' }) }} />
    </Tabs>
  );
}

import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { useColors } from '@/components/theme';
import { Button, Card, Screen, T } from '@/components/ui';
import { migrate } from '@/lib/db';

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <Screen top>
      <Card>
        <T size="heading">Something broke</T>
        <T>What you already saved is still on your phone.</T>
        <T size="small" tone="quiet">{error.message}</T>
        <Button label="Try again" kind="main" onPress={retry} />
      </Card>
    </Screen>
  );
}

export default function RootLayout() {
  const dark = useColorScheme() === 'dark';
  const colors = useColors();
  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider
      value={{
        ...base,
        colors: { ...base.colors, primary: colors.accent, background: colors.background, card: colors.background, text: colors.text, border: colors.line },
      }}>
      <SQLiteProvider databaseName="mouscless.db" onInit={migrate}>
        <Stack screenOptions={{ headerShadowVisible: false }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="workout/[id]" options={{ title: 'Workout' }} />
          <Stack.Screen name="activity" options={{ title: 'Activity' }} />
          <Stack.Screen name="add-food" options={{ title: 'Add food' }} />
          <Stack.Screen name="settings" options={{ title: 'About you' }} />
        </Stack>
      </SQLiteProvider>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}

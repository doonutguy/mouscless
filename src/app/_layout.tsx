import { Figtree_500Medium, Figtree_700Bold, Figtree_800ExtraBold } from '@expo-google-fonts/figtree';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

import { colors, FONT } from '@/components/theme';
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

const THEME = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, primary: colors.accent, background: colors.background, card: colors.background, text: colors.text, border: colors.line },
};

export default function RootLayout() {
  const [ready, failed] = useFonts({ Figtree_500Medium, Figtree_700Bold, Figtree_800ExtraBold });
  // If the font can't load, the phone's own font takes over.
  if (!ready && !failed) return null;
  return (
    <ThemeProvider value={THEME}>
      <SQLiteProvider databaseName="mouscless.db" onInit={migrate}>
        <Stack screenOptions={{ headerShadowVisible: false, headerTitleStyle: { fontFamily: FONT.bold, fontSize: 20 } }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="workout/[id]" options={{ title: 'Workout' }} />
          <Stack.Screen name="activity" options={{ title: 'Activity' }} />
          <Stack.Screen name="add-food" options={{ title: 'Add food' }} />
          <Stack.Screen name="settings" options={{ title: 'About you' }} />
        </Stack>
      </SQLiteProvider>
      <StatusBar style="light" />
    </ThemeProvider>
  );
}

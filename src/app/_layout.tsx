import { Barlow_500Medium, Barlow_700Bold } from '@expo-google-fonts/barlow';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';

import { HowTo } from '@/components/how-to';
import { colors, FONT } from '@/components/theme';
import { TopSlot } from '@/components/top-slot';
import { Button, Card, Screen, T } from '@/components/ui';
import { BackupSync } from '@/devices/backup';
import { Reminders } from '@/devices/reminders';
import { DeviceSync } from '@/devices/sync';
import { WidgetSync } from '@/widget/sync';
import { prepareDiary } from '@/widget/diary';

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

/** A screen opened from the widget gets the tabs behind it, so there is a way back. */
export const unstable_settings = { anchor: '(tabs)' };

const THEME = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, primary: colors.accent, background: colors.background, card: colors.background, text: colors.text, border: colors.line },
};

const HOW_TO = <HowTo />;
/** Puts the how-to notes at the top of each screen. */
const withNotes = ({ children }: { children: ReactNode }) => <TopSlot value={HOW_TO}>{children}</TopSlot>;

export default function RootLayout() {
  const [ready, failed] = useFonts({ Barlow_500Medium, Barlow_700Bold, BarlowCondensed_700Bold });
  // If the font can't load, the phone's own font takes over.
  if (!ready && !failed) return null;
  return (
    <ThemeProvider value={THEME}>
      <SQLiteProvider databaseName="mouscless.db" onInit={prepareDiary}>
        <DeviceSync />
        <WidgetSync />
        <BackupSync />
        <Stack screenLayout={withNotes} screenOptions={{ headerShadowVisible: false, headerTitleStyle: { fontFamily: FONT.score, fontSize: 28 } }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="guide" options={{ title: 'How it works' }} />
          <Stack.Screen name="workout/[id]" options={{ title: 'Workout' }} />
          <Stack.Screen name="activity" options={{ title: 'Activity' }} />
          <Stack.Screen name="track" options={{ title: 'GPS' }} />
          <Stack.Screen name="music" options={{ title: 'Running music' }} />
          <Stack.Screen name="devices" options={{ title: 'Devices' }} />
          <Stack.Screen name="add-food" options={{ title: 'Add food' }} />
          <Stack.Screen name="home-food" options={{ title: 'Home cooking' }} />
          <Stack.Screen name="predator" options={{ title: 'Predator' }} />
          <Stack.Screen name="quality/[id]" options={{ title: '' }} />
          <Stack.Screen name="signs" options={{ title: 'Weak or numb?' }} />
          <Stack.Screen name="test/[id]" options={{ title: '' }} />
          <Stack.Screen name="session/[key]" options={{ title: '' }} />
          <Stack.Screen name="follow/[key]" options={{ title: '' }} />
          <Stack.Screen name="quick" options={{ title: 'What did you do?' }} />
          <Stack.Screen name="plan" options={{ title: 'My plan' }} />
          <Stack.Screen name="review" options={{ title: 'My weekly review' }} />
          <Stack.Screen name="progress" options={{ title: 'My progress' }} />
          <Stack.Screen name="checkin" options={{ title: 'Check in' }} />
          <Stack.Screen name="weigh-in" options={{ title: 'Weight' }} />
          <Stack.Screen name="care" options={{ title: 'Pain and care' }} />
          <Stack.Screen name="recipes" options={{ title: 'What can I cook?' }} />
          <Stack.Screen name="coach" options={{ title: 'Coach' }} />
          <Stack.Screen name="library" options={{ title: 'Exercise library' }} />
          <Stack.Screen name="exercise/[id]" options={{ title: '' }} />
          <Stack.Screen name="swap/[id]" options={{ title: 'Swap' }} />
          <Stack.Screen name="study/index" options={{ title: 'Study' }} />
          <Stack.Screen name="study/[id]" options={{ title: '' }} />
          <Stack.Screen name="study/read/[id]" options={{ title: '' }} />
          <Stack.Screen name="study/cards/[id]" options={{ title: '' }} />
          <Stack.Screen name="proof" options={{ title: 'The proof' }} />
          <Stack.Screen name="report" options={{ title: 'Daily report' }} />
          <Stack.Screen name="sleep" options={{ title: 'Sleep and work' }} />
          <Stack.Screen name="blocks" options={{ title: 'Daily blocks' }} />
          <Stack.Screen name="work-hours" options={{ title: 'Work hours' }} />
          <Stack.Screen name="backup" options={{ title: 'Backup' }} />
          <Stack.Screen name="settings" options={{ title: 'About you' }} />
        </Stack>
        <Reminders />
      </SQLiteProvider>
      <StatusBar style="light" />
    </ThemeProvider>
  );
}

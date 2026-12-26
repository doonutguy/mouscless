import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { addWidget, isWidgetAdded } from '@/widget/sync';

import { Button, Card, T } from './ui';

export function WidgetCard() {
  const [added, setAdded] = useState<boolean | null>(null);
  const [asked, setAsked] = useState(false);
  useFocusEffect(
    useCallback(() => {
      const look = () => void isWidgetAdded().then(setAdded, () => setAdded(false));
      look();
      const listener = AppState.addEventListener('change', (s) => {
        if (s === 'active') look();
      });
      return () => listener.remove();
    }, []),
  );
  if (Platform.OS !== 'android' || added === null) return null;
  return (
    <Card>
      <T size="heading">Home screen widget</T>
      {added ? (
        <T>It’s on your home screen. If taps on it do nothing, open your phone’s settings, then Apps, Mouscless, and turn on Autostart.</T>
      ) : (
        <>
          <T>Check in, tick off training and add food without opening the app.</T>
          <Button
            label="Add the widget"
            icon="add"
            onPress={async () => {
              await addWidget().catch(() => false);
              setAsked(true);
            }}
          />
          {asked ? (
            <T size="small" tone="quiet">
              Nothing happened? Hold an empty spot on your home screen, tap Widgets, and look for Mouscless.
            </T>
          ) : null}
        </>
      )}
    </Card>
  );
}

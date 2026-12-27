import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { getWidgetInfo, requestPinWidget, requestWidgetUpdate } from 'react-native-android-widget';

import { loadDaily } from '@/lib/daily';

import { DailyWidget } from './daily-widget';
import { openDiary } from './diary';
import { readDraft } from './draft';

/** Also the name in app.json. A new name would make widgets already on a home screen disappear. */
const NAME = 'Daily';

/** Shows on the home screen what was changed in the app. */
export async function redrawWidget() {
  if (Platform.OS !== 'android' || !(await isWidgetAdded())) return;
  const daily = await loadDaily(await openDiary(), await readDraft());
  await requestWidgetUpdate({ widgetName: NAME, renderWidget: (size) => DailyWidget({ daily, size }) });
}

export async function isWidgetAdded(): Promise<boolean> {
  return Platform.OS === 'android' && (await getWidgetInfo(NAME)).length > 0;
}

/** Android shows its own question. False when this home screen can't do that. */
export function addWidget(): Promise<boolean> {
  return requestPinWidget({ widgetName: NAME });
}

/** Redraws the widget when the app opens and when it is left. */
export function WidgetSync() {
  useEffect(() => {
    // The app works without its widget, and the next redraw is never more than an hour away.
    const redraw = () => void redrawWidget().catch(() => undefined);
    // The first screen goes first.
    const timer = setTimeout(redraw, 2000);
    const listener = AppState.addEventListener('change', (s) => {
      if (s === 'background') redraw();
    });
    return () => {
      clearTimeout(timer);
      listener.remove();
    };
  }, []);
  return null;
}

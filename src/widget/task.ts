import { Platform } from 'react-native';

import { answer, loadDaily, readTap, type Question } from '@/lib/daily';
import type { Db } from '@/lib/db';

import { DailyWidget, WidgetProblem } from './daily-widget';
import { openDiary } from './diary';
import { keepDraft, readDraft } from './draft';

/** So the phone doesn't call for training that is done. Loaded late, because it brings the screens along. */
function replanReminders(db: Db) {
  const { planReminders } = require('@/devices/reminders') as typeof import('@/devices/reminders');
  planReminders(db).catch(() => undefined);
}

/** The hourly refresh also reaches people who never open the app. Loaded late, for the same reason. */
async function saveCopies(db: Db) {
  const { saveDueCopies } = require('@/devices/backup') as typeof import('@/devices/backup');
  await saveDueCopies(db).catch(() => undefined);
}

type Task = import('react-native-android-widget').WidgetTaskHandlerProps;

/** Android calls this for a tap, once an hour, after a restart and after an update. No screen is open. */
async function handle({ widgetInfo, widgetAction, clickActionData, renderWidget }: Task) {
  if (widgetAction === 'WIDGET_DELETED') return;
  try {
    const db = await openDiary();
    let draft = await readDraft();
    let ask: Question | undefined;
    const tap = widgetAction === 'WIDGET_CLICK' ? readTap(clickActionData) : null;
    if (tap) {
      ({ draft, ask } = await answer(db, draft, tap));
      await keepDraft(draft);
      if (tap.do === 'tick') replanReminders(db);
    }
    renderWidget(DailyWidget({ daily: await loadDaily(db, draft, ask), size: widgetInfo }));
    if (widgetAction === 'WIDGET_UPDATE') await saveCopies(db);
  } catch {
    renderWidget(WidgetProblem());
  }
}

if (Platform.OS === 'android') {
  // Two quick taps wait for each other, so the second one sees what the first one saved.
  let last: Promise<void> = Promise.resolve();
  const { registerWidgetTaskHandler } = require('react-native-android-widget') as typeof import('react-native-android-widget');
  registerWidgetTaskHandler((task) => (last = last.then(() => handle(task))));
}

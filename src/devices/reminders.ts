/**
 * Reminders the phone shows by itself, without internet. Android can be some
 * minutes late with them, to save battery.
 */
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { addDays, today } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { isDone, planWeek, sessionLimit } from '@/lib/plan';
import { loadPlanDay } from '@/lib/predator-db';
import { getReminders, getSchedule } from '@/lib/shift-db';
import { anyReminder, remindersFor, type Reminder } from '@/lib/shifts';

import { REST_BELL } from './rest-bell';

/** Planned again each time the app opens. After this many days without opening it, they stop. */
const DAYS_AHEAD = 7;

type Words = { title: string; body: string };
const URL: Record<Reminder['kind'], Href> = { up: '/checkin', train: '/', coffee: '/sleep', bed: '/sleep', lights: '/sleep', stand: '/session/desk', block: '/sleep' };
const GENTLE: Record<Reminder['kind'], Words> = {
  up: { title: 'Good morning, whatever the clock says', body: 'Check in, so today’s training fits how you feel.' },
  train: { title: 'A good time to train', body: 'Your session is ready. If something hurts, check in first and it adjusts.' },
  coffee: { title: 'Last call for coffee', body: 'From now on, coffee takes away from your sleep.' },
  bed: { title: 'Time to slow down', body: 'Bed in about 45 minutes. Dim the lights and make the room dark and cool.' },
  lights: { title: 'Bedtime', body: 'Put the phone away. See you after your sleep.' },
  stand: { title: 'Stand up for 2 minutes', body: 'Your back and neck like a change. Tap for the moves.' },
  block: { title: 'Starts in 5 minutes', body: 'This time is protected. Training and reminders wait.' },
};
/** Strict about showing up, never about pushing through pain. */
const STRICT: Record<Reminder['kind'], Words> = {
  up: { title: 'Up. Feet on the floor.', body: 'Check in now. Then light, water, food.' },
  train: { title: 'Training time. No debate.', body: 'Do today’s session, no more. Pain means check in and take the gentle version. That is an order too.' },
  coffee: { title: 'Last coffee. Then the bar is closed.', body: 'Anything after this steals your sleep.' },
  bed: { title: '45 minutes to bed. Wrap it up.', body: 'Log your food, dim the lights, screens down.' },
  lights: { title: 'Lights out. Now.', body: 'Phone away. Sleep is part of the training.' },
  stand: { title: 'On your feet. 2 minutes.', body: 'That chair is not your friend. Tap for the moves.' },
  block: { title: 'In 5 minutes. Be there.', body: 'This time is protected. Everything else waits.' },
};

export async function remindersAllowed(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}

export async function askForReminders(): Promise<boolean> {
  // Android only asks once there is a channel to show them in.
  await addChannels();
  return (await Notifications.requestPermissionsAsync()).granted;
}

async function addChannels() {
  const importance = Notifications.AndroidImportance.DEFAULT;
  await Notifications.setNotificationChannelAsync('sleep', { name: 'Sleep, coffee and training', importance });
  // High puts a banner on top of other apps.
  await Notifications.setNotificationChannelAsync('strict', { name: 'Drill sergeant', importance: Notifications.AndroidImportance.HIGH });
  await Notifications.setNotificationChannelAsync('stand', { name: 'Stand up at work', importance });
}

let running: Promise<void> = Promise.resolve();

/** Replaces everything planned before. Calls wait for each other, so none are planned twice. */
export function planReminders(db: Db): Promise<void> {
  running = running.catch(() => undefined).then(() => replan(db));
  return running;
}

/**
 * What this run of the app handed to Android, by name. Null until then: Android
 * forgets reminders when an app is force-stopped, so each start plans all of them.
 */
let handed: Map<string, number> | null = null;

/** All of them, but not the bell of a workout that is going on. */
async function cancelReminders() {
  for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (identifier !== REST_BELL) await Notifications.cancelScheduledNotificationAsync(identifier);
  }
}

async function replan(db: Db) {
  const [schedule, want] = await Promise.all([getSchedule(db), getReminders(db)]);
  if (!schedule || !anyReminder(want) || !(await remindersAllowed())) {
    await cancelReminders();
    handed = null;
    return;
  }
  await addChannels();
  const days = Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today(), i));
  const { plan, ticks, diary, hold } = await loadPlanDay(db, today());
  const trainDays = days.filter((day) => {
    // Nobody gets sent to training while they wait for a doctor.
    if (hold) return false;
    const session = plan && planWeek(plan, day).find((d) => d.day === day)?.session;
    return session && !isDone(session, day, ticks, diary);
  });
  const wanted = hold?.emergency ? { ...want, stand_min: 0 } : want;
  if (!handed) await cancelReminders();
  const before = handed ?? new Map<string, number>();
  // Only filled in again at the end, so a failure halfway starts over next time.
  handed = null;
  const now = new Map<string, number>();
  for (const r of remindersFor(schedule, wanted, days, trainDays, new Date(), sessionLimit(plan))) {
    const name = [r.kind, r.at.getTime(), want.strict, r.name].join(' ');
    now.set(name, r.at.getTime());
    if (before.has(name)) continue;
    const words = (want.strict ? STRICT : GENTLE)[r.kind];
    await Notifications.scheduleNotificationAsync({
      identifier: name,
      content: { ...words, title: r.name ? `${r.name}: ${words.title.toLowerCase()}` : words.title, data: { url: URL[r.kind] } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: r.at,
        channelId: want.strict ? 'strict' : r.kind === 'stand' ? 'stand' : 'sleep',
      },
    });
  }
  for (const [name, at] of before) {
    if (!now.has(name) && at > Date.now()) await Notifications.cancelScheduledNotificationAsync(name);
  }
  handed = now;
}

Notifications.setNotificationHandler({
  handleNotification: async ({ request }) => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: request.identifier === REST_BELL, shouldSetBadge: false }),
});

const EVERY_MS = 30 * 60_000;
let last = 0;

/** Keeps the reminders going and opens the right screen when one is tapped. */
export function Reminders() {
  const db: Db = useSQLiteContext();
  const tapped = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const plan = () => {
      if (Date.now() - last < EVERY_MS) return;
      last = Date.now();
      // Without reminders the app still works, so a failure here stays quiet.
      planReminders(db).catch(() => undefined);
    };
    // The first screen goes first: this can be a hundred small jobs.
    const timer = setTimeout(plan, 3000);
    const listener = AppState.addEventListener('change', (s) => {
      if (s === 'active') plan();
    });
    return () => {
      clearTimeout(timer);
      listener.remove();
    };
  }, [db]);
  useEffect(() => {
    // The button on the rest bell saves a set without opening anything.
    if (tapped?.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const url = tapped.notification.request.content.data?.url;
    if (typeof url !== 'string') return;
    Notifications.clearLastNotificationResponse();
    router.push(url as Href);
  }, [tapped]);
  return null;
}

/**
 * Rings when the rest is over, and saves the next set with one tap, also from
 * the lock screen. The phone's own alarm does the waiting, so nothing of the
 * app runs meanwhile and the screen may go dark. It needs no internet.
 */
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { describeSet } from '@/components/labels';
import type { Db } from '@/lib/db';
import { restAfter, type NextSet } from '@/lib/next-set';
import { loadWorkout, logFromBell, type BellSet } from '@/lib/workout-db';
import { openDiary } from '@/widget/diary';

/** Always the same name, so a new bell takes the place of the old one. */
export const REST_BELL = 'rest-bell';
const TASK = 'rest-bell-button';
const CATEGORY = 'rest_bell';
const DID_IT = 'did-it';

const listeners = new Set<() => void>();
/** Tells an open workout that a set came in from the notification. */
export function onBellSet(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const bellAllowed = async () => Platform.OS === 'android' && (await Notifications.getPermissionsAsync()).granted;

export async function askForBell(): Promise<boolean> {
  // Android only asks once there is a channel to show them in.
  await addChannel();
  return (await Notifications.requestPermissionsAsync()).granted;
}

const addChannel = () =>
  Notifications.setNotificationChannelAsync(REST_BELL, {
    name: 'Rest between sets',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 300, 150, 300],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });

const place = (n: NextSet) => (n.of ? `Set ${n.set} of ${n.of}` : `Set ${n.set}`);
const score = ({ goal, bodyweight }: NextSet) => goal && describeSet(goal.weight_kg, goal.reps, Number(bodyweight));

/** Rings `at` this moment. Without a next set it stays quiet. */
export async function setBell(db: Db, workout: number, at?: number) {
  if (!(await bellAllowed())) return;
  const { sets, next } = await loadWorkout(db, workout);
  const last = sets.filter((s) => s.workout_id === workout).at(-1);
  await stopBell();
  if (!last || !next) return;
  const ring = at ?? last.logged_at + restAfter(last.name, last.bodyweight !== 0) * 1000;
  if (ring <= Date.now()) return;
  const { goal } = next;
  if (goal) {
    await Notifications.setNotificationCategoryAsync(CATEGORY, [
      { identifier: DID_IT, buttonTitle: `Did it: ${score(next)}`, options: { opensAppToForeground: false } },
    ]);
  }
  await addChannel();
  const set: BellSet | null = goal && { workout, after: last.id, name: next.name, bodyweight: next.bodyweight, kg: goal.weight_kg, reps: goal.reps };
  await Notifications.scheduleNotificationAsync({
    identifier: REST_BELL,
    content: {
      title: next.fresh ? `Next: ${next.name}` : 'Rest is over',
      body: [next.fresh ? null : next.name, score(next), place(next)].filter(Boolean).join(' · '),
      sound: true,
      data: { url: `/workout/${workout}`, set: set && JSON.stringify(set) },
      ...(goal ? { categoryIdentifier: CATEGORY } : {}),
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: ring, channelId: REST_BELL },
  });
}

export async function stopBell() {
  if (Platform.OS !== 'android') return;
  await Notifications.cancelScheduledNotificationAsync(REST_BELL);
  await Notifications.dismissNotificationAsync(REST_BELL);
}

let running: Promise<void> = Promise.resolve();

/** Android can report one tap to both the open app and the task below. Only the first one counts. */
function answer(response: Notifications.NotificationResponse) {
  if (response.actionIdentifier !== DID_IT) return running;
  running = running.then(() => save(response)).catch(() => undefined);
  return running;
}

async function save({ notification }: Notifications.NotificationResponse) {
  const { set } = notification.request.content.data ?? {};
  if (typeof set !== 'string') return;
  const bell: BellSet = JSON.parse(set);
  const db = await openDiary();
  if (!(await logFromBell(db, bell, Date.now()))) return;
  await setBell(db, bell.workout);
  if ((await loadWorkout(db, bell.workout)).next === null) {
    await Notifications.scheduleNotificationAsync({
      identifier: REST_BELL,
      content: { title: 'That was the last set', body: 'Tap to finish the workout.', data: { url: `/workout/${bell.workout}` } },
      trigger: { channelId: REST_BELL },
    });
  }
  listeners.forEach((l) => l());
}

if (Platform.OS === 'android') {
  Notifications.addNotificationResponseReceivedListener(answer);
  // For a tap while the app is closed.
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(TASK, async ({ data }) => {
    if (data && 'actionIdentifier' in data) await answer(data);
  });
  Notifications.registerTaskAsync(TASK).catch(() => undefined);
}

import { requireOptionalNativeModule } from 'expo';

import type { RunNumbers } from '@/lib/run-display';

type Native = {
  show(task: string, numbers: RunNumbers): boolean;
  isAllowed(): boolean;
  clear(): void;
};

/** Android only. Missing in the browser version. */
const native = requireOptionalNativeModule<Native>('RunDisplay');

/** Puts the numbers in the notification of the GPS recording, which is also on the lock screen. False when there is none yet. */
export const showRun = (task: string, numbers: RunNumbers) => native?.show(task, numbers) ?? false;

export const clearRun = () => native?.clear();

/** Whether the phone lets the app show notifications. */
export const mayShowRun = () => native?.isAllowed() ?? true;

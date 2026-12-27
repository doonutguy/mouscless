import { requireOptionalNativeModule } from 'expo';

type Native = {
  isMetered(): boolean;
  rebuild(patch: string, target: string, size: number): Promise<void>;
};

/** Android only. Missing in the browser version. */
const native = requireOptionalNativeModule<Native>('SmallUpdate');

/** True when the internet comes out of a data plan. */
export const isMetered = () => native?.isMetered() ?? false;

/** Makes the new install file at `target` out of the installed app and a patch. Throws when they don't fit. */
export async function rebuild(patch: string, target: string, size: number) {
  if (!native) throw new Error('This works in the Android app only.');
  await native.rebuild(patch, target, size);
}

import { requireOptionalNativeModule } from 'expo';
import { File } from 'expo-file-system';

import { readLabel, type Label, type Seen } from '@/lib/label';

/** Android only. Missing in the browser version, where labels are typed. */
const native = requireOptionalNativeModule<{ read(uri: string): Promise<Seen[]> }>('LabelReader');

export const canReadLabels = native !== null;

/** Works without internet: the picture is read on the phone and sent nowhere. */
export async function readLabelPicture(uri: string): Promise<Label> {
  if (!native) throw new Error('This version cannot read pictures.');
  return readLabel(await native.read(uri));
}

/** The camera leaves its picture in a temporary folder. */
export function throwAway(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // Android clears that folder by itself.
  }
}

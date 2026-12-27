import * as Application from 'expo-application';
import { Directory, File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import { useFocusEffect } from 'expo-router';
import Storage from 'expo-sqlite/kv-store';
import { useCallback, useSyncExternalStore } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';

import { isMetered, rebuild } from '@/devices/small-update';
import { findUpdate, isLookDue, megabytes, patchFor, patchUrl, readUpdate, shouldAskFirst, updateUrl, type Patch, type Update } from '@/lib/update';

import { colors } from './theme';
import { Bar, Button, Card, Row, T } from './ui';

const BUILD = Number(Application.nativeBuildVersion) || 0;
/** What the last quiet look found, so a restart of the app needs no internet to know. */
const LAST_LOOK = 'update-last-look';
const FLAG_GRANT_READ_URI_PERMISSION = 1;

type State = {
  update: Update | null;
  /** From 0 to 1 while the install file comes in. */
  progress: number | null;
  checking: boolean;
  message: string | null;
  /** Set when the small download didn't work, so only the whole app is left. */
  whole: boolean;
  /** Waiting for a yes to a big download on mobile data. */
  asking: boolean;
};

// Kept outside the screens, so a download carries on when you leave one.
let state: State = { update: null, progress: null, checking: false, message: null, whole: false, asking: false };
let lastLook: number | null = null;
const listeners = new Set<() => void>();

function set(change: Partial<State>) {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
}

function useUpdate() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}

/** Says nothing when it fails, so the app is the same with no internet. */
async function checkQuietly() {
  if (Platform.OS !== 'android' || state.checking || state.progress !== null) return;
  if (lastLook === null) lastLook = await recallLook();
  const before = lastLook;
  if (!isLookDue(before, Date.now(), isMetered())) return;
  lastLook = Date.now();
  try {
    const update = await findUpdate(BUILD);
    if (update && state.progress === null) set({ update });
    await rememberLook(update);
  } catch {
    // Try again the next time Today or the app is opened.
    lastLook = before;
  }
}

async function recallLook(): Promise<number> {
  try {
    const { at, update } = JSON.parse((await Storage.getItemAsync(LAST_LOOK)) ?? '');
    const found = update && readUpdate(update);
    if (found && found.build > BUILD && !state.update) set({ update: found });
    return Number(at) || 0;
  } catch {
    return 0;
  }
}

const rememberLook = (update: Update | null) => Storage.setItemAsync(LAST_LOOK, JSON.stringify({ at: Date.now(), update })).catch(() => {});

async function check() {
  set({ checking: true, message: null });
  try {
    const update = await findUpdate(BUILD);
    set({ update, message: update ? null : 'You have the newest version.' });
    lastLook = Date.now();
    await rememberLook(update);
  } catch {
    set({ message: "Can't check right now. Is the internet on? Everything else in the app works without it." });
  } finally {
    set({ checking: false });
  }
}

/** What will be downloaded: the small patch if there is one for this build, or the whole app. */
const patchToUse = (update: Update) => (state.whole ? null : patchFor(update, BUILD));

async function install(update: Update, sure = false) {
  const patch = patchToUse(update);
  if (!sure && shouldAskFirst((patch ?? update).size, isMetered()) && !(await isHere(update))) {
    set({ asking: true, message: null });
    return;
  }
  set({ progress: 0, message: null, asking: false });
  try {
    const file = await download(update, patch);
    set({ progress: null });
    // Android shows its own question. Saying yes closes the app and swaps it.
    await startActivityAsync('android.intent.action.VIEW', {
      data: file.contentUri,
      type: 'application/vnd.android.package-archive',
      flags: FLAG_GRANT_READ_URI_PERMISSION,
    });
    // Still running, so it wasn't installed.
    set({ message: 'Not updated yet. Tap Update to try again.' });
  } catch (e) {
    if (e instanceof PatchFailed) {
      set({ whole: true, message: `The small update did not fit this phone. Nothing in the app changed. The whole app is ${megabytes(update.size)}, so tap Update again when that is fine.` });
    } else {
      set({ message: 'The update did not come through in one piece. Nothing in the app changed. Try again when the internet is steady.' });
    }
  } finally {
    set({ progress: null });
  }
}

/** The patch arrived, but what it made isn't the new version. */
class PatchFailed extends Error {}

const FOLDER = new Directory(Paths.cache, 'update');
const installFile = (update: Update) => new File(FOLDER, `mouscless-${update.build}.apk`);

/** Already here, for example when Android's question was closed by accident. */
async function isHere(update: Update) {
  const file = installFile(update);
  return file.exists && (await isWhole(file, update));
}

async function download(update: Update, patch: Patch | null): Promise<File> {
  const folder = FOLDER;
  const file = installFile(update);
  if (await isHere(update)) return file;
  // Older install files are of no use any more.
  if (folder.exists) folder.delete();
  folder.create({ intermediates: true });
  if (patch) {
    const part = new File(folder, 'small.patch');
    await fetchFile(patchUrl(update, patch), part, patch.size);
    // Cut off on the way is bad internet, not a bad patch.
    if (part.size !== patch.size) throw new Error('The download is damaged.');
    try {
      await rebuild(part.uri, file.uri, update.size);
      if (!(await isWhole(file, update))) throw new Error('The result is not the new version.');
    } catch (e) {
      if (file.exists) file.delete();
      throw new PatchFailed(e instanceof Error ? e.message : String(e));
    }
    part.delete();
    return file;
  }
  await fetchFile(updateUrl(update), file, update.size);
  if (!(await isWhole(file, update))) {
    file.delete();
    throw new Error('The download is damaged.');
  }
  return file;
}

async function fetchFile(url: string, file: File, size: number) {
  await File.downloadFileAsync(url, file, {
    idempotent: true,
    onProgress: ({ bytesWritten }) => {
      const progress = Math.min(1, bytesWritten / size);
      // One redraw per hundredth is plenty.
      if (progress - (state.progress ?? 0) >= 0.01) set({ progress });
    },
  });
}

/** A damaged file can have the right size. Android would only call it "invalid". */
async function isWhole(file: File, update: Update) {
  return file.size === update.size && (await file.digest('SHA-256')) === update.sha256;
}

/** On Today, and only when there is something to install. */
export function UpdateWhenReady() {
  const { update } = useUpdate();
  useFocusEffect(
    useCallback(() => {
      checkQuietly();
      // Coming back to the app after a while doesn't count as opening the screen.
      const watch = AppState.addEventListener('change', (now) => {
        if (now === 'active') checkQuietly();
      });
      return () => watch.remove();
    }, []),
  );
  return update ? <UpdateCard /> : null;
}

export function UpdateCard() {
  const { update, progress, checking, message, asking } = useUpdate();
  if (Platform.OS !== 'android') return null;
  const size = update ? (patchToUse(update) ?? update).size : 0;
  return (
    <Card>
      <Row>
        <T size="heading" style={styles.fill}>App version</T>
        <T tone="quiet">{`${Application.nativeApplicationVersion} (${BUILD})`}</T>
      </Row>
      {/* Above the button, because this card is last on its screen and the answer would be out of sight below it. */}
      {message ? <T size="small" accessibilityLiveRegion="polite">{message}</T> : null}
      {update ? (
        <>
          <T bold tone="accent">{`Version ${update.version} (${update.build}) is ready`}</T>
          {update.notes.map((note) => <T key={note}>{note}</T>)}
          {progress === null && asking ? (
            <>
              <T bold>{`You are on mobile data. This takes ${megabytes(size)} of your plan.`}</T>
              <Row>
                <Button label="Wait for Wi-Fi" onPress={() => set({ asking: false })} style={styles.fill} />
                <Button label="Use my data" onPress={() => install(update, true)} style={styles.fill} />
              </Row>
            </>
          ) : progress === null ? (
            <Button label="Update" icon="update" kind="main" onPress={() => install(update)} />
          ) : (
            <View style={styles.progress}>
              <Bar share={progress} color={colors.accent} ticks={40} />
              <T size="small" tone="quiet">{`Downloading, ${Math.round(progress * 100)}% of ${megabytes(size).replace('about ', '')}`}</T>
            </View>
          )}
          {progress === null && !asking ? <T size="small" tone="quiet">{`Downloads ${megabytes(size)}.`}</T> : null}
          <T size="small" tone="quiet">Android asks you to confirm, then the app closes for a moment. Your diary stays.</T>
        </>
      ) : (
        <Button label={checking ? 'Checking…' : 'Check for updates'} icon="update" disabled={checking} onPress={check} />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  progress: { gap: 8 },
});

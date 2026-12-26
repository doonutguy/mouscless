import * as Application from 'expo-application';
import { Directory, File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import { useFocusEffect } from 'expo-router';
import { useCallback, useSyncExternalStore } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';

import { findUpdate, updateUrl, type Update } from '@/lib/update';

import { colors } from './theme';
import { Bar, Button, Card, Row, T } from './ui';

const BUILD = Number(Application.nativeBuildVersion) || 0;
const QUIET_CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
const FLAG_GRANT_READ_URI_PERMISSION = 1;

type State = {
  update: Update | null;
  /** From 0 to 1 while the install file comes in. */
  progress: number | null;
  checking: boolean;
  message: string | null;
};

// Kept outside the screens, so a download carries on when you leave one.
let state: State = { update: null, progress: null, checking: false, message: null };
let lastQuietCheck = 0;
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
  if (Date.now() - lastQuietCheck < QUIET_CHECK_EVERY_MS) return;
  lastQuietCheck = Date.now();
  try {
    const update = await findUpdate(BUILD);
    if (update && state.progress === null) set({ update });
  } catch {
    // Try again the next time Today or the app is opened.
    lastQuietCheck = 0;
  }
}

async function check() {
  set({ checking: true, message: null });
  try {
    const update = await findUpdate(BUILD);
    set({ update, message: update ? null : 'You have the newest version.' });
  } catch {
    set({ message: "Can't check right now. Is the internet on? Everything else in the app works without it." });
  } finally {
    set({ checking: false });
  }
}

async function install(update: Update) {
  set({ progress: 0, message: null });
  try {
    const file = await download(update);
    set({ progress: null });
    // Android shows its own question. Saying yes closes the app and swaps it.
    await startActivityAsync('android.intent.action.VIEW', {
      data: file.contentUri,
      type: 'application/vnd.android.package-archive',
      flags: FLAG_GRANT_READ_URI_PERMISSION,
    });
    // Still running, so it wasn't installed.
    set({ message: 'Not updated yet. Tap Update to try again.' });
  } catch {
    set({ message: 'The update did not come through in one piece. Nothing in the app changed. Try again when the internet is steady.' });
  } finally {
    set({ progress: null });
  }
}

async function download(update: Update): Promise<File> {
  const folder = new Directory(Paths.cache, 'update');
  const file = new File(folder, `mouscless-${update.build}.apk`);
  // Already here, for example when Android's question was closed by accident.
  if (file.exists && (await isWhole(file, update))) return file;
  // Older install files are of no use any more.
  if (folder.exists) folder.delete();
  folder.create({ intermediates: true });
  await File.downloadFileAsync(updateUrl(update), file, {
    idempotent: true,
    onProgress: ({ bytesWritten }) => {
      const progress = Math.min(1, bytesWritten / update.size);
      // One redraw per hundredth is plenty.
      if (progress - (state.progress ?? 0) >= 0.01) set({ progress });
    },
  });
  if (!(await isWhole(file, update))) {
    file.delete();
    throw new Error('The download is damaged.');
  }
  return file;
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
  const { update, progress, checking, message } = useUpdate();
  if (Platform.OS !== 'android') return null;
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
          {progress === null ? (
            <Button label="Update" icon="update" kind="main" onPress={() => install(update)} />
          ) : (
            <View style={styles.progress}>
              <Bar share={progress} color={colors.accent} ticks={40} />
              <T size="small" tone="quiet">{`Downloading, ${Math.round(progress * 100)}% of ${Math.round(update.size / 1e6)} MB`}</T>
            </View>
          )}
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

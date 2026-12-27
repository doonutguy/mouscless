/**
 * Copies of the diary outside the phone. The person picks a place once, for
 * example in Google Drive, and Android lets the app write to that one file from
 * then on. Drive's own app does the uploading, also later when there is no
 * internet now, and keeps older versions of the file for a while.
 */
import { requireOptionalNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { isDue, isLate, readCopies, type Copies, type Copy, type CopyKind } from '@/lib/backup';
import { exportBackup, readBackup, restoreBackup, type Backup, type Db, type Kept } from '@/lib/db';
import { numbersSheets } from '@/lib/numbers-file';
import { xlsxFiles } from '@/lib/xlsx';
import { openDiary } from '@/widget/diary';

import { isMetered } from './small-update';

type Picked = { uri: string; owner: string | null; name: string | null };
type Native = {
  create(name: string, mime: string): Promise<Picked | null>;
  pick(): Promise<Picked | null>;
  writeText(uri: string, text: string, known: string | null): Promise<string>;
  writeZip(uri: string, files: Record<string, string>, known: string | null): Promise<string>;
  fingerprint(uri: string): Promise<string>;
  readText(uri: string): Promise<{ text: string; packed: boolean }>;
  mayWrite(uri: string): boolean;
  letGo(uri: string): void;
};

/** Android only. Missing in the browser version. */
const native = requireOptionalNativeModule<Native>('OutsideFile');
export const canSaveOutside = native !== null;

const KEY = 'backup';
/** Small settings that live beside the diary and belong in a copy of everything. */
const KEPT = ['seen-notes', 'study', 'bar-kg', 'voice-follow', 'voice-run'];
const FILES: Record<CopyKind, { name: string; mime: string }> = {
  diary: { name: 'mouscless-backup.json.gz', mime: 'application/gzip' },
  numbers: { name: 'mouscless-numbers.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
};
/** A file that was just written can take a moment to show up in Drive. */
const LOOKS = [0, 1500, 4000];

type State = { copies: Copies; saving: CopyKind | null };
/** Null until the phone has answered. */
let state: State | null = null;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

let loading: Promise<State> | null = null;
function load(): Promise<State> {
  loading ??= Storage.getItemAsync(KEY)
    .catch(() => null)
    .then((saved) => {
      set({ copies: readCopies(saved), saving: null });
      return state!;
    });
  return loading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void load();
  return () => void listeners.delete(listener);
}
export const useBackup = () => useSyncExternalStore(subscribe, () => state, () => state);

async function keep(kind: CopyKind, copy: Copy) {
  const copies = { ...(await load(), state!).copies, [kind]: copy };
  set({ ...state!, copies });
  await Storage.setItemAsync(KEY, JSON.stringify(copies)).catch(() => undefined);
}

async function readKept(): Promise<Kept> {
  const kept: Kept = {};
  for (const key of KEPT) {
    const value = await Storage.getItemAsync(key).catch(() => null);
    if (value !== null) kept[key] = value;
  }
  return kept;
}

/** Everything the app knows, as one text. */
export const wholeDiary = async (db: Db) => exportBackup(db, await readKept());

const print = (uri: string) => native!.fingerprint(uri).catch(() => null);

async function isThere(uri: string, expected: string) {
  for (const wait of LOOKS) {
    if (wait > 0) await new Promise((done) => setTimeout(done, wait));
    if ((await print(uri)) === expected) return true;
  }
  return false;
}

async function save(db: Db, kind: CopyKind) {
  let copy = state!.copies[kind];
  if (!native || !copy) return;
  if (!native.mayWrite(copy.uri)) return keep(kind, { ...copy, problem: 'gone' });
  set({ ...state!, saving: kind });
  const at = Date.now();
  try {
    if (copy.waiting && (await print(copy.uri)) === copy.waiting.print) {
      copy = { ...copy, at: copy.waiting.at, print: copy.waiting.print, waiting: undefined };
    }
    const written =
      kind === 'diary'
        ? await native.writeText(copy.uri, await wholeDiary(db), copy.print)
        : await native.writeZip(copy.uri, xlsxFiles(await numbersSheets(db)), copy.print);
    // Written down first, because Android can stop the app at any moment now.
    copy = { ...copy, print: null, waiting: { at, print: written }, triedAt: at, problem: undefined };
    await keep(kind, copy);
    if (await isThere(copy.uri, written)) copy = { ...copy, at, print: written, waiting: undefined };
    await keep(kind, copy);
  } catch {
    // No internet, no room in Drive, or the file was deleted. The older copy, if any, still counts.
    await keep(kind, { ...copy, triedAt: at, problem: 'failed' });
  } finally {
    set({ ...state!, saving: null });
  }
}

/** One at a time, also when the widget and the app both want to. */
let last: Promise<unknown> = Promise.resolve();
function inTurn<V>(task: () => Promise<V>): Promise<V> {
  const mine = last.then(task);
  last = mine.catch(() => undefined);
  return mine;
}

/** Makes the copies whose time has come. Costs nearly nothing when there are none. */
export function saveDueCopies(db: Db, when = isDue): Promise<void> {
  return inTurn(async () => {
    if (!native) return;
    await load();
    const metered = isMetered();
    for (const kind of ['diary', 'numbers'] as const) {
      if (when(kind, state!.copies[kind], Date.now(), metered)) await save(db, kind);
    }
  });
}

export const saveNow = (db: Db, kind: CopyKind) => inTurn(() => load().then(() => save(db, kind)));

async function useFile(db: Db, kind: CopyKind, file: Picked | null) {
  if (!file) return;
  const old = (await load(), state!).copies[kind];
  if (old && old.uri !== file.uri) native!.letGo(old.uri);
  await keep(kind, { uri: file.uri, owner: file.owner, since: Date.now(), at: null, print: null });
  await saveNow(db, kind);
}

/** Asks where to put a new file, and writes the first copy into it. */
export const choosePlace = async (db: Db, kind: CopyKind) => useFile(db, kind, await native!.create(FILES[kind].name, FILES[kind].mime));

/** For the spreadsheet that is already in Drive, after a move to a new phone. */
export async function chooseOldNumbers(db: Db) {
  const file = await native!.pick();
  // Its content gets replaced, so it must not be somebody's tax return.
  if (file && !/^mouscless-numbers.*\.xlsx$/.test(file.name ?? '')) throw new Error('That is another file. Pick the one called mouscless-numbers.');
  await useFile(db, 'numbers', file);
}

// Getting it back

export type Found = { backup: Backup; file: Picked | null };

/** Null when nothing was picked. Nothing changes yet. */
export async function findBackup(): Promise<Found | null> {
  if (!native) {
    const choice = await File.pickFileAsync();
    return choice.canceled ? null : { backup: readBackup(await choice.result.text()), file: null };
  }
  const file = await native.pick();
  if (!file) return null;
  const { text, packed } = await native.readText(file.uri);
  const backup = readBackup(text);
  // Only the file the app made by itself is written to again. One saved by hand stays as it is.
  return { backup, file: packed && native.mayWrite(file.uri) ? file : null };
}

const undoFile = () => new File(Paths.document, 'before-restore.json');

async function putBack(db: Db, backup: Backup) {
  await restoreBackup(db, backup);
  for (const key of KEPT) {
    const value = backup.kept?.[key];
    if (value !== undefined) await Storage.setItemAsync(key, value).catch(() => undefined);
  }
}

/** Replaces the diary. What was there before is kept on the phone for `undoRestore`. */
export function restoreFound(db: Db, { backup, file }: Found): Promise<void> {
  return inTurn(async () => {
    const before = await wholeDiary(db);
    const undo = undoFile();
    undo.create({ overwrite: true });
    undo.write(before);
    await putBack(db, backup);
    await load();
    // On a new phone. The app and this file are the same now, so it goes on from here.
    const { diary } = state!.copies;
    if (file && (!diary || diary.problem === 'gone')) await keep('diary', { uri: file.uri, owner: file.owner, since: Date.now(), at: Date.now(), print: null });
  });
}

export function undoRestore(db: Db): Promise<void> {
  return inTurn(async () => {
    const undo = undoFile();
    await putBack(db, readBackup(await undo.text()));
    undo.delete();
  });
}

/** Leaving the app is the best moment: the day's entries are in, and nobody is waiting for the screen. */
export function BackupSync() {
  useEffect(() => {
    const run = (when: typeof isDue) => void openDiary().then((db) => saveDueCopies(db, when)).catch(() => undefined);
    // The first screen goes first.
    const timer = setTimeout(() => run(isLate), 10_000);
    const listener = AppState.addEventListener('change', (s) => {
      if (s === 'background') run(isDue);
    });
    return () => {
      clearTimeout(timer);
      listener.remove();
    };
  }, []);
  return null;
}

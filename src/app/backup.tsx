import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { forgetBar } from '@/components/bar-store';
import { rereadSeen } from '@/components/seen-notes';
import { rereadPlaces } from '@/components/study-progress';
import { Button, Card, Row, Screen, T } from '@/components/ui';
import { canSaveOutside, chooseOldNumbers, choosePlace, findBackup, restoreFound, saveNow, undoRestore, useBackup, wholeDiary, type Found } from '@/devices/backup';
import { planReminders } from '@/devices/reminders';
import { formatWhen, placeOf, type Copy, type CopyKind } from '@/lib/backup';
import { today } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { redrawWidget } from '@/widget/sync';

/** Runs a task and keeps what went wrong, in words, for the card it belongs to. */
function useAttempt() {
  const [message, setMessage] = useState<string | null>(null);
  const attempt = async (task: () => Promise<string | void>) => {
    setMessage(null);
    try {
      setMessage((await task()) ?? null);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    }
  };
  return [message, attempt] as const;
}

export default function BackupScreen() {
  const db: Db = useSQLiteContext();
  const backup = useBackup();
  if (!backup) return <Screen>{null}</Screen>;
  const { copies, saving } = backup;
  return (
    <Screen>
      {canSaveOutside ? (
        <>
          <CopyCard db={db} kind="diary" copy={copies.diary} saving={saving === 'diary'} />
          <CopyCard db={db} kind="numbers" copy={copies.numbers} saving={saving === 'numbers'} />
        </>
      ) : null}
      <RestoreCard db={db} />
      <ByHandCard db={db} />
    </Screen>
  );
}

const WORDS: Record<CopyKind, { title: string; why: string; folder: string }> = {
  diary: {
    title: 'Automatic backup',
    why: 'Pick a place once. From then on the app puts a fresh copy there about once a day, by itself. If this phone dies, that file brings everything back.',
    folder: 'Backup',
  },
  numbers: {
    title: 'My numbers',
    why: 'A spreadsheet of your training, records, weight, food and scores, one line for every day. It opens in Google Sheets, so you can make graphs of it.',
    folder: 'My numbers',
  },
};

function CopyCard({ db, kind, copy, saving }: { db: Db; kind: CopyKind; copy: Copy | undefined; saving: boolean }) {
  const [message, attempt] = useAttempt();
  const { title, why, folder } = WORDS[kind];
  const choose = () => attempt(() => choosePlace(db, kind));
  const place = copy && placeOf(copy.owner);
  return (
    <Card>
      <T size="heading">{title}</T>
      {!copy ? (
        <>
          <T>{why}</T>
          <T size="small" tone="quiet">{`Android opens its file screen. Tap the three lines at the top left, then Drive, My Drive, Mouscless and ${folder}. Then tap Save.`}</T>
        </>
      ) : (
        <>
          {saving ? (
            <T>Saving…</T>
          ) : copy.problem === 'gone' ? (
            <T tone="danger">The app may not write to this file any more. Choose the place again.</T>
          ) : copy.at ? (
            <T bold tone="accent">{`Saved: ${formatWhen(copy.at)}, ${place!.onPhone ? 'on' : 'in'} ${place!.name}`}</T>
          ) : null}
          {!saving && copy.problem === 'failed' ? (
            <T tone="danger">The last try did not work. Is the internet on, and is there room in Google Drive? The app tries again by itself.</T>
          ) : null}
          {!saving && copy.waiting && !copy.problem ? <T size="small">{`Handed over to ${place!.name}, but I could not see it there yet. I look again next time.`}</T> : null}
          {place!.onPhone ? (
            <T tone="danger">This file is on the phone itself, so it goes down with the phone. Choose Google Drive instead.</T>
          ) : place!.name === 'Google Drive' ? (
            <T size="small" tone="quiet">Without internet, Google Drive sends it later by itself.</T>
          ) : null}
        </>
      )}
      {message ? <T size="small" accessibilityLiveRegion="polite">{message}</T> : null}
      {!copy ? (
        <>
          <Button label={kind === 'diary' ? 'Choose the place' : 'Make the spreadsheet'} kind={kind === 'diary' ? 'main' : 'plain'} onPress={choose} />
          {kind === 'numbers' ? <Button label="I have one already" onPress={() => attempt(() => chooseOldNumbers(db))} /> : null}
        </>
      ) : (
        <Row>
          <Button label="Other place" onPress={choose} disabled={saving} style={styles.fill} />
          <Button label="Save now" onPress={() => attempt(() => saveNow(db, kind))} disabled={saving || copy.problem === 'gone'} style={styles.fill} />
        </Row>
      )}
    </Card>
  );
}

function RestoreCard({ db }: { db: Db }) {
  const [message, attempt] = useAttempt();
  const [found, setFound] = useState<Found | null>(null);
  const [done, setDone] = useState(false);

  const refresh = async () => {
    forgetBar();
    await Promise.all([rereadSeen(), rereadPlaces()]);
    // Extras. The diary is back whether they work or not.
    planReminders(db).catch(() => undefined);
    redrawWidget().catch(() => undefined);
  };
  const pick = () => attempt(async () => setFound(await findBackup()));
  const restore = () =>
    attempt(async () => {
      if (!found) return;
      await restoreFound(db, found);
      setFound(null);
      setDone(true);
      await refresh();
      return 'Your diary is back.';
    });
  const undo = () =>
    attempt(async () => {
      await undoRestore(db);
      setDone(false);
      await refresh();
      return 'Undone. The app is as it was before.';
    });

  const tables = found?.backup.tables;
  return (
    <Card>
      <T size="heading">Get my diary back</T>
      {tables ? (
        <>
          <T>{`This backup has ${tables.workouts.length} workouts, ${tables.activities.length} other activities, ${tables.measurements.length} days of body numbers and ${tables.food_entries.length} food entries. It replaces everything in the app now.`}</T>
          <Row>
            <Button label="Cancel" onPress={() => setFound(null)} style={styles.fill} />
            <Button label="Replace all" kind="danger" onPress={restore} style={styles.fill} />
          </Row>
        </>
      ) : (
        <>
          <T>For a new phone, or when something went wrong. Pick the file called mouscless-backup in Google Drive.</T>
          <Button label="Pick my backup" onPress={pick} />
        </>
      )}
      {message ? <T bold accessibilityLiveRegion="polite">{message}</T> : null}
      {done ? <Button label="Undo" onPress={undo} /> : null}
    </Card>
  );
}

function ByHandCard({ db }: { db: Db }) {
  const [message, attempt] = useAttempt();
  const share = () =>
    attempt(async () => {
      const file = new File(Paths.cache, `mouscless-${today()}.json`);
      file.create({ overwrite: true });
      file.write(await wholeDiary(db));
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save your backup' });
    });
  return (
    <Card>
      <T size="heading">One copy by hand</T>
      <T tone="quiet">Send a copy anywhere, for example before you try something new. It has your weight, pain and food in it, so only share it with yourself.</T>
      <Button label="Save a copy" onPress={share} />
      {message ? <T size="small" accessibilityLiveRegion="polite">{message}</T> : null}
    </Card>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

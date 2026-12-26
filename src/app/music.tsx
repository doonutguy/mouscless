import { getStringAsync, setStringAsync } from 'expo-clipboard';
import { useState } from 'react';
import { Linking, StyleSheet } from 'react-native';

import { openPlaylist, searchSpotify } from '@/components/open-spotify';
import { LEVEL_LABEL } from '@/components/run-music';
import { Button, Card, Field, Row, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { appIdentity, REDIRECT_URI, spotify, spotifyProblem } from '@/devices/spotify';
import type { Db } from '@/lib/db';
import { formatPace } from '@/lib/numbers';
import { getClientId, getPlaylists, isClientId, LEVEL_BPM, LEVELS, readPlaylistLink, setClientId, setPlaylist, usualSpeed, type Level } from '@/lib/run-music';

const load = async (db: Db) => ({ playlists: await getPlaylists(db), usual: await usualSpeed(db), clientId: await getClientId(db) });

/** One Spotify playlist for each running speed. */
export default function Music() {
  const { db, data, reload } = useLoad(load);
  if (!data) return <Screen>{null}</Screen>;
  return (
    <Screen>
      <Card>
        <T size="heading">How to add a playlist</T>
        <T>Tap Find in Spotify and pick a playlist you like. There, tap Share, then Copy link. Come back and tap Paste link.</T>
        <T tone="quiet">To hear it without internet, download the playlist in Spotify first. That needs Spotify Premium.</T>
      </Card>
      {LEVELS.map((level) => (
        <PlaylistCard key={level} db={db} level={level} link={data.playlists[level]} reload={reload} />
      ))}
      <AutoCard db={db} clientId={data.clientId} reload={reload} />
      <T tone="quiet">
        {`Easy and fast are compared with your usual pace, now ${formatPace(1000 / data.usual / 60)} per kilometre. It follows your last runs of 1 km or more.`}
      </T>
    </Screen>
  );
}

function PlaylistCard({ db, level, link, reload }: { db: Db; level: Level; link?: string; reload: () => Promise<void> }) {
  const [problem, setProblem] = useState<string | null>(null);
  const paste = async () => {
    const found = readPlaylistLink(await getStringAsync().catch(() => ''));
    if (!found) return setProblem('No Spotify playlist was copied. In Spotify, open the playlist, tap Share, then Copy link.');
    await setPlaylist(db, level, found);
    setProblem(null);
    await reload();
  };
  const open = async (task: Promise<boolean>) => setProblem((await task) ? null : 'Spotify could not be opened. Is it installed?');
  return (
    <Card>
      <T size="heading">{LEVEL_LABEL[level]}</T>
      <T tone={link ? 'accent' : 'quiet'} accessibilityLiveRegion="polite">
        {link ? 'Playlist saved' : `Look for about ${LEVEL_BPM[level]} beats per minute`}
      </T>
      <Row>
        {link ? (
          <Button label="Try it" icon="play" onPress={() => open(openPlaylist(link))} style={styles.fill} />
        ) : (
          <Button label="Find in Spotify" onPress={() => open(searchSpotify(level))} style={styles.fill} />
        )}
        <Button label="Paste link" onPress={paste} style={styles.fill} />
      </Row>
      {link ? (
        <Button
          label="Remove"
          onPress={async () => {
            await setPlaylist(db, level, null);
            await reload();
          }}
        />
      ) : null}
      {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
    </Card>
  );
}

/** Lets the app switch Spotify by itself, which Spotify only allows after a one-time registration. */
function AutoCard({ db, clientId, reload }: { db: Db; clientId: string | null; reload: () => Promise<void> }) {
  const [id, setId] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  if (clientId) {
    return (
      <Card>
        <T size="heading">Switching by itself is on</T>
        <T>Before a run, tap Easy, Steady or Fast to start the music. Then Spotify changes playlist when your speed changes, also with the screen off. If you pause the music, it stays paused.</T>
        <T tone="quiet">Start the music while you still have internet. Spotify may refuse the connection without it.</T>
        <Button
          label="Turn off"
          onPress={async () => {
            await setClientId(db, null);
            await reload();
          }}
        />
      </Card>
    );
  }
  const app = appIdentity();
  const copy = async (what: string, text: string) => {
    await setStringAsync(text);
    setNote(`${what} copied.`);
  };
  const connect = async () => {
    const clean = id.trim();
    if (!isClientId(clean)) return setNote('A Client ID has 32 letters and numbers. Copy it from your app in the dashboard.');
    setBusy(true);
    try {
      await spotify.connect(clean, true);
      await setClientId(db, clean);
      setNote(null);
      await reload();
    } catch (e) {
      setNote(spotifyProblem(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <T size="heading">Let Spotify switch by itself</T>
      <T>You need Spotify Premium, and Spotify has to know this app first. You do this once, in about ten minutes.</T>
      <T>1. Open the dashboard, log in and tap Create app. Any name and description will do.</T>
      <Button label="Open Spotify dashboard" onPress={() => Linking.openURL('https://developer.spotify.com/dashboard')} />
      <T>2. Copy these three into it: the redirect address, and under Android packages the app name and fingerprint. Then save.</T>
      <Button label="Copy redirect address" onPress={() => copy('Redirect address', REDIRECT_URI)} />
      {app ? (
        <Row>
          <Button label="Copy app name" onPress={() => copy('App name', app.packageName)} style={styles.fill} />
          <Button label="Copy fingerprint" onPress={() => copy('Fingerprint', app.fingerprint)} style={styles.fill} />
        </Row>
      ) : null}
      <T>3. Copy the Client ID from the dashboard and paste it here. Leave the Client secret alone.</T>
      <Field label="Client ID" value={id} onChange={setId} numeric={false} />
      <Button label="Connect" kind="main" disabled={busy} onPress={connect} />
      {note ? <T accessibilityLiveRegion="polite">{note}</T> : null}
    </Card>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

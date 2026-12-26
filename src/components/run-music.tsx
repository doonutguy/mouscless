import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { spotify, spotifyProblem } from '@/devices/spotify';
import type { Db } from '@/lib/db';
import { listTrackPoints } from '@/lib/device-db';
import { chooseMusic, getClientId, getPlaylists, LEVELS, levelFor, musicNow, playLevel, runningSpeed, usualSpeed, WINDOW_MS, type Level } from '@/lib/run-music';

import { openPlaylist } from './open-spotify';
import { Button, Card, Row, T } from './ui';
import { useLoad } from './use-load';

export const LEVEL_LABEL: Record<Level, string> = { easy: 'Easy', steady: 'Steady', fast: 'Fast' };

const NOT_OPENED = 'Spotify could not be opened. Is it installed?';
const LOOK_EVERY_MS = 3000;

const load = async (db: Db) => ({ playlists: await getPlaylists(db), usual: await usualSpeed(db), clientId: await getClientId(db) });

/** Starts the music by itself when Spotify allows it, and opens Spotify when not. Returns what is wrong. */
async function start(clientId: string | null, link: string, level: Level): Promise<string | null> {
  let problem: string | null = null;
  if (clientId) {
    try {
      await playLevel(spotify, clientId, link, level, Date.now(), true);
      return null;
    } catch (e) {
      problem = `${spotifyProblem(e)} Press play in Spotify yourself this time.`;
    }
  }
  if (!(await openPlaylist(link))) return NOT_OPENED;
  chooseMusic(level, Date.now());
  return problem;
}

/** Before a run: pick the music by how you want to run. */
export function PickRunMusic() {
  const { data } = useLoad(load);
  const router = useRouter();
  const [now, setNow] = useState(() => musicNow(Date.now()));
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!data) return null;
  const ready = LEVELS.filter((l) => data.playlists[l]);
  const pick = async (level: Level) => {
    setBusy(true);
    setProblem(await start(data.clientId, data.playlists[level]!, level));
    setNow(musicNow(Date.now()));
    setBusy(false);
  };
  return (
    <Card>
      <T size="heading">Music for this run</T>
      <T tone="quiet">
        {ready.length > 0
          ? data.clientId
            ? 'How do you want to start? After that, the music follows your speed by itself.'
            : 'How do you want to run? Your playlist opens in Spotify. Press play there and come back.'
          : 'Give each speed its own Spotify playlist, so a fast run never gets a calm song.'}
      </T>
      {ready.length > 0 ? (
        <Row>
          {ready.map((l) => (
            <Button key={l} label={LEVEL_LABEL[l]} icon={l === now ? 'check' : undefined} disabled={busy} onPress={() => pick(l)} style={styles.fill} />
          ))}
        </Row>
      ) : null}
      <Button label={ready.length > 0 ? 'Change playlists' : 'Choose playlists'} icon="music" onPress={() => router.push('/music')} />
      {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
    </Card>
  );
}

/** During a run: offers the right playlist once the speed no longer fits the music. */
export function RunMusic({ trackId }: { trackId: number }) {
  const { db, data } = useLoad(load);
  const [level, setLevel] = useState<Level | null>(null);
  const [music, setMusic] = useState(() => musicNow(Date.now()));
  const [problem, setProblem] = useState<string | null>(null);
  const usual = data?.usual;

  useEffect(() => {
    if (!usual) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = async () => {
      try {
        const now = Date.now();
        const speed = runningSpeed(await listTrackPoints(db, trackId, now - WINDOW_MS), now);
        if (!stopped) {
          setLevel((before) => (speed === null ? null : levelFor(speed, usual, before)));
          setMusic(musicNow(now));
        }
      } catch {
        // The next look tries again.
      }
      if (!stopped) timer = setTimeout(look, LOOK_EVERY_MS);
    };
    look();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [db, trackId, usual]);

  const link = level && data?.playlists[level];
  if (!data || !level || !link || level === music) return problem ? <T tone="quiet">{problem}</T> : null;
  const change = async () => {
    setProblem(await start(data.clientId, link, level));
    setMusic(musicNow(Date.now()));
  };
  const name = LEVEL_LABEL[level].toLowerCase();
  return (
    <Card>
      <T size="heading" accessibilityLiveRegion="polite">{`Your speed is ${name} now`}</T>
      {music ? <T tone="quiet">{data.clientId ? `Still ${LEVEL_LABEL[music].toLowerCase()} music. It changes by itself soon, or tap to change now.` : `You picked ${LEVEL_LABEL[music].toLowerCase()} music.`}</T> : null}
      <Button label={data.clientId ? `Play ${name} music` : `Open ${name} music`} icon="music" kind="main" onPress={change} />
      {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
    </Card>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

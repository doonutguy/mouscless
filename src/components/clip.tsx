import { useIsFocused } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, Image, Linking, Pressable, StyleSheet, View } from 'react-native';

import { CLIPS, type Clip as About, type ClipId } from '@/lib/library/clips';

import { CLIP_FILES } from './clip-files';
import { Sources } from './proof';
import { colors } from './theme';
import { Choice, Row, T, Tick } from './ui';

/** The two colours of the working muscles in the films. */
const MAIN = colors.accent;
const HELP = '#FF9A2E';
const SLOW = 0.4;

type View3 = 'outside' | 'inside' | 'wrong';

/** A filmed exercise, playing round and round without sound. `full` adds the muscles, slow motion and the proof. */
export function Clip({ id, name, note, size, full = false }: { id: ClipId; name: string; note?: string; size?: number; full?: boolean }) {
  const about: About = CLIPS[id];
  const files = CLIP_FILES[id];
  const [view, setView] = useState<View3>('outside');
  const [paused, setPaused] = useState(false);
  const [slow, setSlow] = useState(false);
  const [still, setStill] = useState<boolean | null>(null);
  const seen = useIsSeen();
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill, () => setStill(false));
  }, []);

  const views: { value: View3; label: string }[] = [
    { value: 'outside', label: 'Do this' },
    ...(files.inside ? [{ value: 'inside' as const, label: 'See inside' }] : []),
    ...(files.wrong ? [{ value: 'wrong' as const, label: 'Not this' }] : []),
  ];
  const picture = view === 'wrong' ? files.wrong! : view === 'inside' ? files.insideStill! : files.still;
  const film = view === 'wrong' || still !== false ? null : view === 'inside' ? files.inside! : files.film;
  const [mainTitle, helpTitle] = about.stretch ? ['Gets longer', 'Also gets longer'] : ['Main work', 'Helping'];
  const label = view === 'wrong' ? `Common mistake in ${name}. ${about.wrong}` : `${name}${view === 'inside' ? ', seen from inside' : ''}. ${mainTitle}: ${about.main}`;
  const frame = [styles.frame, size ? { width: size } : null];
  return (
    <View style={styles.box}>
      {views.length > 1 ? <Choice options={views} value={view} onChange={setView} /> : null}
      {film ? (
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel={`Film of ${label}`}
          accessibilityHint={paused ? 'Plays it' : 'Pauses it'}
          onPress={() => setPaused(!paused)}
          style={frame}>
          <Image source={picture} style={styles.fill} />
          {seen ? <Film key={film} source={film} paused={paused} slow={slow} /> : null}
        </Pressable>
      ) : (
        <View accessible accessibilityRole="image" accessibilityLabel={label} style={frame}>
          <Image source={picture} style={styles.fill} />
        </View>
      )}
      {view === 'wrong' ? <T bold tone="danger">{about.wrong}</T> : null}
      {film && !full ? <T size="small" tone="quiet" style={styles.note}>{paused ? 'Tap to play' : 'Tap to pause'}</T> : null}
      {note ? <T size="small" tone="quiet">{note}</T> : null}
      {full && view !== 'wrong' ? (
        <>
          {film ? <Tick label="Slow motion" on={slow} onPress={() => setSlow(!slow)} /> : null}
          <Muscles color={MAIN} title={mainTitle} text={about.main} />
          {about.help ? <Muscles color={HELP} title={helpTitle} text={about.help} /> : null}
          {view === 'inside' && about.deep ? <T>{about.deep}</T> : null}
          {about.papers.length > 0 ? (
            <Sources ids={about.papers} />
          ) : (
            <T size="small" tone="quiet">Known from anatomy: where each muscle is attached shows what it moves. We have no study that measured it in this exercise.</T>
          )}
          {about.unmeasured ? <T size="small" tone="quiet">{`Known from anatomy, not measured there: ${about.unmeasured}.`}</T> : null}
        </>
      ) : null}
    </View>
  );
}

/** False under another screen, and while the app is in the background or the phone is locked. */
function useIsSeen() {
  const focused = useIsFocused();
  const [open, setOpen] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const watch = AppState.addEventListener('change', (now) => setOpen(now !== 'background'));
    return () => watch.remove();
  }, []);
  return focused && open;
}

/** Only there while somebody can see it: a paused player still costs battery. */
function Film({ source, paused, slow }: { source: number; paused: boolean; slow: boolean }) {
  const player = useVideoPlayer(source, (p) => {
    p.loop = true;
    p.muted = true;
    // The films have no sound, so your music goes on, and they don't keep the screen awake.
    p.audioMixingMode = 'mixWithOthers';
    p.keepScreenOnWhilePlaying = false;
  });
  useEffect(() => {
    player.playbackRate = slow ? SLOW : 1;
  }, [player, slow]);
  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [player, paused]);
  return <VideoView player={player} nativeControls={false} surfaceType="textureView" contentFit="cover" style={styles.film} pointerEvents="none" />;
}

function Muscles({ color, title, text }: { color: string; title: string; text: string }) {
  return (
    <Row style={styles.muscles}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <T style={styles.words}><T bold>{`${title}: `}</T>{text}</T>
    </Row>
  );
}

/** The licence of the 3D body asks for this wherever it is shown. */
export function BodyCredit() {
  const open = (url: string) => () => void Linking.openURL(url).catch(() => {});
  return (
    <T size="small" tone="quiet">
      {'3D body: '}
      <T size="small" tone="quiet" accessibilityRole="link" onPress={open('https://www.z-anatomy.com')}>Z-Anatomy</T>
      {', built on BodyParts3D, © The Database Center for Life Science ('}
      <T size="small" tone="quiet" accessibilityRole="link" onPress={open('https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en')}>CC BY-SA 2.1 Japan</T>
      {'). We gave it joints, a skin and colours. The films may be shared under '}
      <T size="small" tone="quiet" accessibilityRole="link" onPress={open('https://creativecommons.org/licenses/by-sa/4.0/')}>CC BY-SA 4.0</T>
      {'.'}
    </T>
  );
}

const styles = StyleSheet.create({
  box: { gap: 12 },
  frame: { width: '100%', aspectRatio: 1, borderRadius: 18, overflow: 'hidden', alignSelf: 'center', backgroundColor: '#0C0F0D' },
  fill: { width: '100%', height: '100%' },
  film: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  note: { textAlign: 'center' },
  muscles: { alignItems: 'flex-start', gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 6, marginTop: 6 },
  words: { flex: 1 },
});

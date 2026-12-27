import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { draw, poseAt, viewOf, type Move, type Pose } from '@/lib/library/figure';
import { MOVES, type MoveId } from '@/lib/library/moves';

import { colors } from './theme';
import { Choice, T } from './ui';

const FRAME_MS = 33;
const DEFAULT_SECONDS = 2.8;

/** One pose of the stick figure. */
function Still({ move, pose, height, bad = false, behind }: { move: Move; pose: Pose; height: number; bad?: boolean; behind: string }) {
  const view = viewOf(move);
  const ink = { near: bad ? colors.danger : colors.text, far: '#7D8479', gear: colors.accent, faint: '#4A5347', gap: behind };
  return (
    <Svg width="100%" height={height} viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}>
      {draw(move, pose).map((s, i) =>
        s.kind === 'limb' ? (
          <Path key={i} d={s.d} stroke={ink[s.tone]} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ) : (
          <Circle key={i} cx={s.at[0]} cy={s.at[1]} r={s.r} fill={s.hollow ? 'none' : ink[s.tone]} stroke={ink[s.tone]} strokeWidth={s.hollow ? 1.6 : 0} />
        ),
      )}
    </Svg>
  );
}

/** The most telling moment, for a small picture in a list. */
export function FigureThumb({ id, size = 60 }: { id: MoveId | null; size?: number }) {
  return (
    <View style={[styles.thumb, { width: size, height: size }]}>
      {id ? <Still move={MOVES[id]} pose={MOVES[id].poses[Math.min(1, MOVES[id].poses.length - 1)]} height={size - 12} behind={colors.field} /> : null}
    </View>
  );
}

/** The moving preview. Stands still for people who turned animations off on their phone. */
export function Figure({ id, name, height = 210, behind = colors.card }: {
  id: MoveId;
  name: string;
  height?: number;
  /** The colour it stands on. */
  behind?: string;
}) {
  const move: Move = MOVES[id];
  const [still, setStill] = useState<boolean | null>(null);
  const [paused, setPaused] = useState(false);
  const [wrong, setWrong] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill, () => setStill(false));
  }, []);

  const moving = still === false && !wrong && move.poses.length > 1;
  return (
    <View style={styles.box}>
      {move.wrong ? (
        <Choice
          options={[{ value: 'right', label: 'Do this' }, { value: 'wrong', label: 'Not this' }]}
          value={wrong ? 'wrong' : 'right'}
          onChange={(v) => setWrong(v === 'wrong')}
        />
      ) : null}
      {wrong && move.wrong ? (
        <View accessible accessibilityRole="image" accessibilityLabel={`Common mistake in ${name}. ${move.wrong.text}`}>
          <Still move={move} pose={move.wrong.pose} height={height} bad behind={behind} />
          <T bold tone="danger">{move.wrong.text}</T>
        </View>
      ) : moving ? (
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel={`Moving drawing of ${name}`}
          accessibilityHint={paused ? 'Plays it' : 'Pauses it'}
          onPress={() => setPaused(!paused)}>
          <Moving move={move} height={height} paused={paused} behind={behind} />
          <T size="small" tone="quiet" style={styles.note}>{paused ? 'Tap to play' : 'Tap to pause'}</T>
        </Pressable>
      ) : (
        <View style={styles.row} accessible accessibilityRole="image" accessibilityLabel={`Drawing of ${name}`}>
          {move.poses.slice(0, 2).map((pose, i) => (
            <View key={i} style={styles.fill}>
              <Still move={move} pose={pose} height={height} behind={behind} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function Moving({ move, height, paused, behind }: { move: Move; height: number; paused: boolean; behind: string }) {
  const [at, setAt] = useState(0);
  // A screen under another one stays alive, and would go on drawing for nobody.
  const seen = useIsFocused();
  useEffect(() => {
    if (paused || !seen) return;
    const round = (move.time ?? DEFAULT_SECONDS) * 1000;
    let before = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const step = (now - before) / round;
      before = now;
      setAt((a) => (a + step) % 1);
    }, FRAME_MS);
    return () => clearInterval(timer);
  }, [move, paused, seen]);
  return <Still move={move} pose={poseAt(move, at)} height={height} behind={behind} />;
}

const styles = StyleSheet.create({
  box: { gap: 12 },
  fill: { flex: 1 },
  row: { flexDirection: 'row', gap: 8 },
  note: { textAlign: 'center' },
  thumb: { borderRadius: 14, backgroundColor: colors.field, justifyContent: 'center', paddingHorizontal: 4 },
});

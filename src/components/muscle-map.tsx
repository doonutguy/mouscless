import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { trim } from '@/lib/numbers';
import { GOAL_SETS, levelOf, MUSCLES, type Level, type Muscle, type MuscleWeek } from '@/lib/muscles';

import { Sources } from './proof';
import { colors } from './theme';
import { Card, Row, T } from './ui';

const SHADE: Record<Level, string> = { 0: '#343932', 1: '#56701F', 2: '#8FB92A', 3: colors.accent };
const LEGEND: [Level, string][] = [[0, 'None'], [1, '1 to 4'], [2, '5 to 9'], [3, '10 or more']];

/** Our own drawing. Only the left half is written down, the right one is its mirror. The middle is x = 50. */
const FRONT: [Muscle | null, string][] = [
  ['shoulders', 'M31 38 Q21 39 20 51 L27 54 Q29 45 36 40 Z'],
  ['chest', 'M49 41 L37 40 Q30 46 29 55 Q35 63 49 60 Z'],
  ['biceps', 'M19.5 54 L26.5 57 L24 76 L17 74 Z'],
  [null, 'M16.5 77 L23.5 79 L19.5 100 L14 99 Z'],
  ['abs', 'M49 63 Q40 65 35 62 L37 92 L49 100 Z'],
  ['quads', 'M35 97 L48.5 105 L46.5 146 L36.5 146 Q29 118 35 97 Z'],
  [null, 'M36.5 151 L46 151 L44 192 L38 192 Q34 168 36.5 151 Z'],
];
const BACK: [Muscle | null, string][] = [
  ['shoulders', 'M31 38 Q21 39 20 51 L27 54 Q29 45 36 40 Z'],
  ['back', 'M49 34 L37 40 Q30 46 29 56 L37 77 L49 74 Z'],
  ['triceps', 'M19.5 54 L26.5 57 L24 76 L17 74 Z'],
  [null, 'M16.5 77 L23.5 79 L19.5 100 L14 99 Z'],
  ['lowback', 'M49 77 L37.5 80 L36 92 L49 95 Z'],
  ['glutes', 'M49 98 L35.5 95 Q30 108 35 116 Q42 120 49 115 Z'],
  ['hams', 'M34 119 Q41 123 48 119 L46 148 L37 148 Q33 134 34 119 Z'],
  ['calves', 'M36.5 152 L46 152 Q47 170 43.5 190 L38.5 190 Q33.5 170 36.5 152 Z'],
];

function Body({ parts, sets, name }: { parts: typeof FRONT; sets: MuscleWeek['sets']; name: string }) {
  const half = parts.map(([m, d], i) => <Path key={i} d={d} fill={m ? SHADE[levelOf(sets[m])] : SHADE[0]} />);
  return (
    <View style={styles.body}>
      <Svg width={132} height={264} viewBox="0 0 100 200">
        <Circle cx={50} cy={18} r={11} fill={SHADE[0]} />
        <G>{half}</G>
        <G transform="translate(100 0) scale(-1 1)">{half}</G>
      </Svg>
      <T size="small" tone="quiet">{name}</T>
    </View>
  );
}

export function MuscleMap({ week }: { week: MuscleWeek }) {
  const list = (Object.keys(MUSCLES) as Muscle[]).sort((a, b) => week.sets[b] - week.sets[a]);
  const trained = list.filter((m) => week.sets[m] > 0);
  const none = list.filter((m) => week.sets[m] === 0);
  return (
    <Card>
      <View>
        <T size="heading">Muscles, last 7 days</T>
        <T size="small" tone="quiet">{`Sets per muscle. Helpers count half. About ${GOAL_SETS} a week is a good aim for size.`}</T>
      </View>
      <Row style={styles.bodies}>
        <Body parts={FRONT} sets={week.sets} name="Front" />
        <Body parts={BACK} sets={week.sets} name="Back" />
      </Row>
      <Row style={styles.legend}>
        {LEGEND.map(([level, label]) => (
          <Row key={level} style={styles.key}>
            <View style={[styles.dot, { backgroundColor: SHADE[level] }]} />
            <T size="small">{label}</T>
          </Row>
        ))}
      </Row>
      <T>{trained.map((m) => `${MUSCLES[m]} ${trim(week.sets[m])}`).join(', ')}</T>
      {none.length > 0 && trained.length > 0 ? <T tone="quiet">{`No sets yet: ${none.map((m) => MUSCLES[m].toLowerCase()).join(', ')}`}</T> : null}
      <T size="small" tone="quiet">Runs, soccer and swims train muscles too, but they have no sets to count.</T>
      {week.unknown.length > 0 ? <T size="small" tone="quiet">{`Not counted, because I don’t know what it trains: ${week.unknown.join(', ')}`}</T> : null}
      <Sources ids={['volume', 'acsm']} />
    </Card>
  );
}

const styles = StyleSheet.create({
  bodies: { justifyContent: 'space-evenly' },
  body: { alignItems: 'center', gap: 4 },
  legend: { flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  key: { gap: 6 },
  dot: { width: 14, height: 14, borderRadius: 4 },
});

import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import type { TrainingKind } from '@/lib/calories';

import { colors, KIND_COLOR, wash } from './theme';

type Names = Exclude<SymbolViewProps['name'], string>;
const both = (android: Names['android'], ios: Names['ios']): Names => ({ android, web: android, ios });

const ICONS = {
  today: both('today', 'sun.max'),
  train: both('fitness_center', 'dumbbell'),
  food: both('restaurant', 'fork.knife'),
  records: both('trophy', 'trophy'),
  body: both('straighten', 'ruler'),
  person: both('person', 'person'),
  add: both('add', 'plus'),
  scan: both('barcode_scanner', 'barcode.viewfinder'),
  next: both('chevron_right', 'chevron.right'),
  back: both('chevron_left', 'chevron.left'),
  check: both('check', 'checkmark'),
  play: both('play_arrow', 'play.fill'),
  update: both('system_update', 'arrow.down.circle'),
  timer: both('timer', 'timer'),
  protein: both('egg_alt', 'fork.knife'),
  weight: both('monitor_weight', 'scalemass'),
  gym: both('fitness_center', 'dumbbell'),
  home: both('home', 'house'),
  swim: both('pool', 'figure.pool.swim'),
  run: both('directions_run', 'figure.run'),
  soccer: both('sports_soccer', 'soccerball'),
  climb: both('landscape', 'mountain.2'),
  other: both('bolt', 'bolt'),
  strength: both('exercise', 'dumbbell'),
  explosiveness: both('bolt', 'bolt'),
  speed: both('speed', 'speedometer'),
  stamina: both('local_fire_department', 'flame'),
  endurance: both('route', 'point.topleft.down.to.point.bottomright.curvepath'),
  calisthenics: both('sports_gymnastics', 'figure.gymnastics'),
  mobility: both('sync', 'arrow.triangle.2.circlepath'),
  flexibility: both('sports_martial_arts', 'figure.flexibility'),
  neck: both('face', 'face.smiling'),
  spine: both('accessibility_new', 'figure.stand'),
  joints: both('hub', 'circle.hexagongrid'),
  energy: both('battery_charging_full', 'battery.100'),
  plan: both('calendar_month', 'calendar'),
  care: both('healing', 'bandage'),
  heart: both('favorite', 'heart.fill'),
  lock: both('lock', 'lock'),
  bed: both('bedtime', 'moon.zzz'),
  work: both('work', 'briefcase'),
  coffee: both('coffee', 'cup.and.saucer'),
  watch: both('watch', 'applewatch'),
  gps: both('my_location', 'location'),
  study: both('menu_book', 'book'),
  music: both('music_note', 'music.note'),
};
export type IconName = keyof typeof ICONS;

export function Icon({ name, color = colors.text, size = 24 }: { name: IconName; color?: string; size?: number }) {
  return <SymbolView name={ICONS[name]} tintColor={color} size={size} />;
}

/** An icon on a square tinted with its own colour. */
export function IconTile({ name, color, size = 44 }: { name: IconName; color: string; size?: number }) {
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: 12, backgroundColor: wash(color) }]}>
      <Icon name={name} color={color} size={size * 0.55} />
    </View>
  );
}

export function KindTile({ kind, size }: { kind: TrainingKind; size?: number }) {
  return <IconTile name={kind} color={KIND_COLOR[kind]} size={size} />;
}

const styles = StyleSheet.create({ tile: { alignItems: 'center', justifyContent: 'center' } });

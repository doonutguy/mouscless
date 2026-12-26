import { HeaderHeightContext } from 'expo-router/react-navigation';
import { Children, useContext, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { addDays, formatDay, today, type Day } from '@/lib/dates';

import { EdgeFade } from './edge-fade';
import { Icon, type IconName } from './icon';
import { colors, FONT } from './theme';
import { TopSlot } from './top-slot';

/** Android's smallest comfortable size for a finger is 48. */
const TOUCH = 50;

type Tone = 'text' | 'quiet' | 'accent' | 'danger' | 'onAccent';
type Size = 'hero' | 'page' | 'title' | 'heading' | 'body' | 'small';

export function T({ size = 'body', tone = 'text', bold, style, ...rest }: TextProps & { size?: Size; tone?: Tone; bold?: boolean }) {
  return <Text {...rest} style={[type[size], bold && type.bold, { color: colors[tone] }, style]} />;
}

/** `top` is for screens without a header. */
export function Screen({ children, top = false, footer }: { children: ReactNode; top?: boolean; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  const slot = useContext(TopSlot);
  // The top slot goes under the page title, and waits until the screen has loaded.
  const parts = Children.toArray(children);
  const titles = top ? 1 : 0;
  return (
    // Android draws the keyboard on top of the app, so the app has to make room.
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.screen,
          { paddingTop: top ? insets.top + 16 : 16, paddingBottom: footer ? 24 : insets.bottom + 32 },
        ]}>
        {parts.slice(0, titles)}
        {parts.length > 0 ? slot : null}
        {parts.slice(titles)}
      </ScrollView>
      {top ? <EdgeFade height={insets.top + 12} /> : null}
      {footer ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

/** `bright` is for the one thing on a screen that matters most. Its text needs the onAccent tone. */
export function Card({ children, bright = false, style }: { children: ReactNode; bright?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, bright && { backgroundColor: colors.accent }, style]}>{children}</View>;
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function Button({ label, icon, accessibilityLabel, onPress, kind = 'plain', disabled, style }: {
  /** Can be empty when there is an icon and an accessibilityLabel. */
  label: string;
  icon?: IconName;
  accessibilityLabel?: string;
  onPress: () => void;
  kind?: 'main' | 'plain' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const main = kind === 'main';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: colors.line }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: main ? colors.accent : colors.field, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}>
      {icon ? <Icon name={icon} color={main ? colors.onAccent : colors.text} size={22} /> : null}
      {label ? (
        <T bold tone={main ? 'onAccent' : kind === 'danger' ? 'danger' : 'text'} style={[styles.center, main && styles.mainLabel]}>
          {label}
        </T>
      ) : null}
    </Pressable>
  );
}

export function Choice<V extends string>({ label, options, value, onChange }: {
  label?: string;
  options: readonly { value: V; label: string }[];
  value: V | null;
  onChange: (value: V) => void;
}) {
  return (
    <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {label ? <T size="small" tone="quiet">{label}</T> : null}
      <Row style={styles.wrap}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => onChange(o.value)}
              style={[styles.choice, { backgroundColor: on ? colors.text : colors.field }]}>
              <Text style={[type.body, on && type.bold, { color: on ? colors.background : colors.text }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </Row>
    </View>
  );
}

export function Field({ label, unit, value, onChange, numeric = true, multiline = false, autoFocus, style, placeholder, inputStyle, onSubmit }: {
  label: string;
  unit?: string;
  value: string;
  onChange: (text: string) => void;
  numeric?: boolean;
  multiline?: boolean;
  /** Opens the keyboard straight away. */
  autoFocus?: boolean;
  style?: StyleProp<ViewStyle>;
  placeholder?: string;
  inputStyle?: StyleProp<TextStyle>;
  /** The Enter key on the keyboard. */
  onSubmit?: () => void;
}) {
  return (
    <View style={[styles.group, style]}>
      <T size="small" tone="quiet">{unit ? `${label} (${unit})` : label}</T>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        inputMode={numeric ? 'decimal' : 'text'}
        selectTextOnFocus={numeric}
        multiline={multiline}
        autoFocus={autoFocus}
        placeholder={placeholder}
        onSubmitEditing={onSubmit}
        placeholderTextColor={colors.quiet}
        style={[type.body, styles.input, { backgroundColor: colors.field, color: colors.text }, multiline && styles.lines, inputStyle]}
      />
    </View>
  );
}

export function Stepper({ label, unit, value, onChange, step }: {
  label: string;
  unit?: string;
  value: string;
  onChange: (text: string) => void;
  step: number;
}) {
  const move = (by: number) => {
    const now = Number(value.replace(',', '.')) || 0;
    onChange(String(Number(Math.max(0, now + by).toFixed(2))));
  };
  return (
    <Row style={styles.stepper}>
      <Button label={`−${step}`} onPress={() => move(-step)} style={styles.stepButton} />
      <Field label={label} unit={unit} value={value} onChange={onChange} style={styles.fill} inputStyle={styles.stepInput} />
      <Button label={`+${step}`} onPress={() => move(step)} style={styles.stepButton} />
    </Row>
  );
}

export function DayPicker({ day, onChange }: { day: Day; onChange: (day: Day) => void }) {
  return (
    <Row>
      <Button label="" icon="back" accessibilityLabel="Day before" onPress={() => onChange(addDays(day, -1))} />
      <T bold style={[styles.fill, styles.center]}>{formatDay(day)}</T>
      <Button label="" icon="next" accessibilityLabel="Day after" disabled={day >= today()} onPress={() => onChange(addDays(day, 1))} />
    </Row>
  );
}

/** A row of ticks that light up. Past the goal they all stay lit. */
export function Bar({ share, color, ticks }: { share: number; color: string; ticks: number }) {
  return (
    <View style={styles.ticks}>
      {Array.from({ length: ticks }, (_, i) => (
        <View key={i} style={[styles.tick, { backgroundColor: i < Math.round(share * ticks) ? color : colors.field }]} />
      ))}
    </View>
  );
}

/** How far along something is. */
export function Meter({ label, value, goal, text }: { label: string; value: number; goal: number; text: string }) {
  return (
    <View style={styles.group} accessible accessibilityLabel={`${label}: ${text}`}>
      <Row style={styles.between}>
        <T size="small" tone="quiet">{label}</T>
        <T size="small" bold>{text}</T>
      </Row>
      <Bar share={value / goal} color={colors.accent} ticks={40} />
    </View>
  );
}

/** The name at the top of a tab, with room for something on the right. */
export function PageTitle({ title, above, children }: { title: string; above?: string; children?: ReactNode }) {
  return (
    <Row style={styles.between}>
      <View style={styles.fill}>
        {above ? <T bold tone="accent">{above}</T> : null}
        <T size="page" accessibilityRole="header" accessibilityLabel={title}>{title}</T>
      </View>
      {children}
    </Row>
  );
}

/** One number with a name above it and, sometimes, a note below. */
export function Stat({ label, value, unit, note, style }: { label: string; value: string; unit?: string; note?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <T size="small" tone="quiet">{label}</T>
      <T size="title">
        {value}
        {unit ? <T size="body" tone="quiet" bold>{` ${unit}`}</T> : null}
      </T>
      {note ? <T size="small" tone="quiet">{note}</T> : null}
    </View>
  );
}

const type = StyleSheet.create({
  hero: { fontFamily: FONT.score, fontSize: 84, lineHeight: 100, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  page: { fontFamily: FONT.score, fontSize: 44, lineHeight: 48, textTransform: 'uppercase' },
  title: { fontFamily: FONT.score, fontSize: 32, lineHeight: 36 },
  heading: { fontFamily: FONT.bold, fontSize: 19, lineHeight: 25 },
  body: { fontFamily: FONT.normal, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: FONT.normal, fontSize: 15, lineHeight: 20 },
  bold: { fontFamily: FONT.bold },
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  screen: { paddingHorizontal: 16, gap: 14 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: colors.card,
  },
  card: { borderRadius: 20, backgroundColor: colors.card, padding: 18, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  between: { justifyContent: 'space-between' },
  ticks: { flexDirection: 'row', gap: 3, height: 16 },
  tick: { flex: 1, borderRadius: 1.5 },
  wrap: { flexWrap: 'wrap', gap: 8 },
  group: { gap: 6 },
  button: {
    flexDirection: 'row',
    gap: 8,
    minHeight: TOUCH,
    borderRadius: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  center: { textAlign: 'center' },
  mainLabel: { fontFamily: FONT.score, fontSize: 21, lineHeight: 26, textTransform: 'uppercase' },
  choice: { flexGrow: 1, minHeight: TOUCH, borderRadius: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: TOUCH, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  lines: { minHeight: 96, textAlignVertical: 'top' },
  stepper: { alignItems: 'flex-end' },
  stepButton: { width: 72, minHeight: 58 },
  stepInput: { fontFamily: FONT.score, minHeight: 58, fontSize: 34, lineHeight: 40, textAlign: 'center' },
});

/** One line that can be ticked on and off. */
export function Tick({ label, on, locked = false, onPress }: { label: string; on: boolean; locked?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: on, disabled: locked }}
      disabled={locked}
      onPress={onPress}
      style={[tick.line, on && { backgroundColor: colors.text }]}>
      <T bold={on} style={[tick.label, on && { color: colors.background }]}>{label}</T>
      {on ? <Icon name="check" color={colors.background} size={22} /> : null}
    </Pressable>
  );
}

const tick = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 50, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.field },
  label: { flex: 1 },
});

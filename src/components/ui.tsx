import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext, type ReactNode } from 'react';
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

import { useColors } from './theme';

/** 48 is Android's smallest comfortable size for a finger. */
const TOUCH = 48;

type Tone = 'text' | 'quiet' | 'accent' | 'record' | 'danger' | 'onAccent';
type Size = 'hero' | 'title' | 'heading' | 'body' | 'small';

export function T({ size = 'body', tone = 'text', bold, style, ...rest }: TextProps & { size?: Size; tone?: Tone; bold?: boolean }) {
  const colors = useColors();
  return <Text {...rest} style={[type[size], bold && type.bold, { color: colors[tone] }, style]} />;
}

export function Screen({ children, top = false, footer }: { children: ReactNode; top?: boolean; footer?: ReactNode }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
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
        {children}
      </ScrollView>
      {footer ? (
        <View style={[styles.footer, { backgroundColor: colors.card, borderColor: colors.line, paddingBottom: insets.bottom + 12 }]}>
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  return <View style={[styles.card, { backgroundColor: colors.card }, style]}>{children}</View>;
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function Button({ label, accessibilityLabel, onPress, kind = 'plain', disabled, style }: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  kind?: 'main' | 'plain' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useColors();
  const main = kind === 'main';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: colors.line }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: main ? colors.accent : colors.field, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}>
      <T bold tone={main ? 'onAccent' : kind === 'danger' ? 'danger' : 'text'} style={styles.center}>
        {label}
      </T>
    </Pressable>
  );
}

export function Choice<V extends string>({ label, options, value, onChange }: {
  label?: string;
  options: readonly { value: V; label: string }[];
  value: V | null;
  onChange: (value: V) => void;
}) {
  const colors = useColors();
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
              <Text style={[type.body, on && type.bold, { color: on ? colors.card : colors.text }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </Row>
    </View>
  );
}

export function Field({ label, unit, value, onChange, numeric = true, style, placeholder, inputStyle }: {
  label: string;
  unit?: string;
  value: string;
  onChange: (text: string) => void;
  numeric?: boolean;
  style?: StyleProp<ViewStyle>;
  placeholder?: string;
  inputStyle?: StyleProp<TextStyle>;
}) {
  const colors = useColors();
  return (
    <View style={[styles.group, style]}>
      <T size="small" tone="quiet">{unit ? `${label} (${unit})` : label}</T>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        inputMode={numeric ? 'decimal' : 'text'}
        selectTextOnFocus={numeric}
        placeholder={placeholder}
        placeholderTextColor={colors.quiet}
        style={[type.body, styles.input, { backgroundColor: colors.field, color: colors.text }, inputStyle]}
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
      <Button label="‹" accessibilityLabel="Day before" onPress={() => onChange(addDays(day, -1))} />
      <T bold style={[styles.fill, styles.center]}>{formatDay(day)}</T>
      <Button label="›" accessibilityLabel="Day after" disabled={day >= today()} onPress={() => onChange(addDays(day, 1))} />
    </Row>
  );
}

/** How far along something is. Past the goal the bar stays full. */
export function Meter({ label, value, goal, text }: { label: string; value: number; goal: number; text: string }) {
  const colors = useColors();
  const share = Math.min(1, Math.max(0, value / goal));
  return (
    <View style={styles.group} accessible accessibilityLabel={`${label}: ${text}`}>
      <Row style={styles.between}>
        <T size="small" tone="quiet">{label}</T>
        <T size="small" bold>{text}</T>
      </Row>
      <View style={[styles.track, { backgroundColor: colors.field }]}>
        <View style={{ width: `${share * 100}%`, backgroundColor: colors.accent }} />
      </View>
    </View>
  );
}

const type = StyleSheet.create({
  hero: { fontSize: 60, lineHeight: 66, fontWeight: '800', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.5 },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 22 },
  small: { fontSize: 14, lineHeight: 20 },
  bold: { fontWeight: '700' },
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  screen: { paddingHorizontal: 16, gap: 16 },
  footer: { paddingHorizontal: 16, paddingTop: 12, gap: 12, borderTopWidth: StyleSheet.hairlineWidth },
  card: { borderRadius: 16, padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  between: { justifyContent: 'space-between' },
  track: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden' },
  wrap: { flexWrap: 'wrap', gap: 8 },
  group: { gap: 6 },
  button: { minHeight: TOUCH, borderRadius: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  center: { textAlign: 'center' },
  choice: { minHeight: TOUCH, borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center' },
  input: { minHeight: TOUCH, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  stepper: { alignItems: 'flex-end' },
  stepButton: { width: 72, minHeight: 56 },
  stepInput: { minHeight: 56, fontSize: 24, lineHeight: 30, fontWeight: '700', textAlign: 'center' },
});

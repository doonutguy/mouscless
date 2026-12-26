// The React Compiler would add hooks, and a widget is drawn without React.
'use no memo';

import type { ReactNode } from 'react';
import { FlexWidget, TextWidget, type ColorProp, type TextWidgetStyle } from 'react-native-android-widget';

import { AREA_LABEL, kcal, roundTarget } from '@/components/labels';
import { colors, FONT } from '@/components/theme';
import { writeTap, type Daily, type Item, type Tap } from '@/lib/daily';
import { formatLongDay } from '@/lib/dates';
import { SESSIONS } from '@/lib/drills';
import { trim } from '@/lib/numbers';
import type { Area } from '@/lib/pain';

const ITEM_LABEL: Record<Item, string> = { checkin: 'Check-in', sleep: 'Sleep', weight: 'Weight', train: 'Training', food: 'Food' };
/** The word is ours. The number is what gets saved, on the app's scale from 0 to 10. */
const ENERGY = [[1, 'Empty'], [3, 'Low'], [5, 'Okay'], [7, 'Good'], [9, 'Great']] as const;
const HOURS = [4, 5, 6, 7, 8, 9];

/** Below this height the names of the items go, and then the calories. The answers always keep room for a thumb. */
const ROOM_FOR_NAMES = 200;
const ROOM_FOR_HEADER = 145;

type Press = { tap: Tap } | { open: string };
const press = (p: Press) =>
  'tap' in p
    ? { clickAction: 'TAP', clickActionData: writeTap(p.tap) }
    : { clickAction: 'OPEN_URI', clickActionData: { uri: `mouscless://${p.open}` } };

const paint = (color: string) => color as ColorProp;

/** The widget can't grow with the phone's text size, so the text stays as it is. */
function Say({ text, size = 15, color = colors.text, font = FONT.normal, style }: {
  text: string;
  size?: number;
  color?: string;
  font?: string;
  style?: TextWidgetStyle;
}) {
  return (
    <TextWidget
      text={text}
      maxLines={1}
      truncate="END"
      allowFontScaling={false}
      style={{ fontSize: size, fontFamily: font, color: paint(color), ...style }}
    />
  );
}

function Answer({ label, note, press: p, spoken, share = 1 }: { label: string; note?: string; press: Press; spoken?: string; share?: number }) {
  return (
    <FlexWidget
      {...press(p)}
      accessibilityLabel={spoken ?? (note ? `${label}, ${note}` : label)}
      style={{
        flex: share,
        width: 0,
        height: 'match_parent',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 4,
        borderRadius: 12,
        backgroundColor: paint(colors.field),
      }}>
      <Say text={label} size={21} font={FONT.score} />
      {note ? <Say text={note} size={13} color={colors.quiet} /> : null}
    </FlexWidget>
  );
}

type Asked = { title: string; skip?: 'sleep' | 'weight'; answers: (ReactNode | null)[] };

function sorePlaces(pains: NonNullable<Daily['lastPains']>) {
  return Object.entries(pains).map(([area, level]) => `${AREA_LABEL[area as Area]} ${level}`);
}

function ask(daily: Daily): Asked {
  const { day, question, energy, sleep, lastPains, lastWeight, training, food } = daily;
  switch (question) {
    case 'energy':
      return {
        title: 'How full is your battery?',
        answers: ENERGY.map(([value, word]) => (
          <Answer key={value} label={String(value)} note={word} spoken={`Energy ${value}, ${word}`} press={{ tap: { do: 'energy', value } }} />
        )),
      };
    case 'pain': {
      const known = [energy === null ? null : `energy=${energy}`, sleep === null ? null : `sleep=${sleep}`].filter(Boolean).join('&');
      const sore = lastPains ? sorePlaces(lastPains) : [];
      return {
        title: 'Does anything hurt?',
        answers: [
          <Answer key="no" label="No" spoken="Nothing hurts" press={{ tap: { do: 'pain', pains: {} } }} />,
          lastPains ? (
            <Answer
              key="same"
              share={2}
              label="Same as last"
              note={sore.length > 3 ? `${sore.length} sore spots` : sore.join(', ')}
              spoken={`Same as last time: ${sore.join(', ')}`}
              press={{ tap: { do: 'pain', pains: lastPains } }}
            />
          ) : null,
          <Answer key="yes" label={lastPains ? 'Other' : 'Yes'} note="Say where" press={{ open: `checkin?${known}` }} />,
        ],
      };
    }
    case 'signs':
      return {
        title: 'Anything weak or numb too?',
        answers: [<Answer key="look" label="Answer it" note="Before you train" press={{ open: 'signs' }} />],
      };
    case 'sleep':
      return {
        title: 'Hours of sleep?',
        skip: 'sleep',
        answers: HOURS.map((hours, i) => {
          const label = i === 0 ? `${hours}−` : i === HOURS.length - 1 ? `${hours}+` : String(hours);
          return <Answer key={hours} label={label} spoken={`Slept ${hours} hours`} press={{ tap: { do: 'sleep', hours } }} />;
        }),
      };
    case 'weight':
      return {
        title: 'What do you weigh today?',
        skip: 'weight',
        answers: [
          <Answer
            key="type"
            label={lastWeight?.day === day ? 'Fix it' : 'Type it'}
            note={lastWeight ? `Last: ${trim(lastWeight.weight_kg)} kg` : undefined}
            press={{ open: 'weigh-in' }}
          />,
        ],
      };
    case 'train': {
      if (!training) return { title: 'No plan yet', answers: [<Answer key="plan" label="Set up a plan" press={{ open: 'plan' }} />] };
      const { session, done, ticked, gentle } = training;
      const name = gentle ? 'the gentle version' : SESSIONS[session].name;
      const saveAs = gentle ? null : SESSIONS[session].saveAs;
      const link = `session/${session}?day=${day}`;
      const answers = [<Answer key="see" label={saveAs === 'workout' && !done ? 'Start' : 'Show me'} press={{ open: link }} />];
      if (ticked) answers.push(<Answer key="undo" label="Undo" press={{ tap: { do: 'tick', day, session, done: false } }} />);
      else if (!done && saveAs === null) answers.push(<Answer key="done" label="Done" press={{ tap: { do: 'tick', day, session, done: true } }} />);
      else if (!done && saveAs !== 'workout') {
        answers.push(<Answer key="done" label="Done" note="How long, how hard" press={{ open: `activity?kind=${saveAs}&session=${session}&day=${day}` }} />);
      }
      return { title: done ? 'Training is done' : `Today: ${name}`, answers };
    }
    case 'food':
      if (food.full) {
        return { title: 'Your food is complete', answers: [<Answer key="more" label="No, I ate more" press={{ tap: { do: 'full', day, full: false } }} />] };
      }
      return food.entries === 0
        ? { title: 'No food in the log yet', answers: [<Answer key="add" label="Add food" press={{ open: 'add-food' }} />] }
        : {
            title: 'Is that everything you ate?',
            answers: [
              <Answer key="yes" label="Yes, all of it" press={{ tap: { do: 'full', day, full: true } }} />,
              <Answer key="see" label="Let me look" press={{ open: 'food' }} />,
            ],
          };
    case 'nothing':
      return { title: 'All done for today', answers: [<Answer key="open" label="See my day" press={{ open: '' }} />] };
  }
}

function Header({ day, food }: Daily) {
  const aim = food.target === null ? null : roundTarget(food.target);
  const left = aim === null ? null : aim - food.eaten;
  return (
    <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', height: 42 }}>
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'mouscless://' }}
        accessibilityLabel="Open Mouscless"
        style={{ flex: 1, width: 0, height: 'match_parent', justifyContent: 'center' }}>
        <Say text={formatLongDay(day)} size={13} color={colors.accent} font={FONT.bold} style={{ lineHeight: 15 }} />
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <Say text={kcal(left === null ? food.eaten : Math.abs(left))} size={28} font={FONT.score} style={{ lineHeight: 28 }} />
          <Say text={left === null ? ' kcal eaten' : left >= 0 ? ' kcal left' : ' kcal over'} size={14} color={colors.quiet} style={{ marginBottom: 2 }} />
        </FlexWidget>
      </FlexWidget>
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'mouscless://add-food' }}
        accessibilityLabel="Add food"
        style={{ height: 'match_parent', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 12, backgroundColor: paint(colors.accent) }}>
        <Say text="+ FOOD" size={20} font={FONT.score} color={colors.onAccent} />
      </FlexWidget>
    </FlexWidget>
  );
}

const ITEM_OF: Partial<Record<Daily['question'], Item>> = { energy: 'checkin', pain: 'checkin', signs: 'checkin', sleep: 'sleep', weight: 'weight', train: 'train', food: 'food' };

const lit = (done: boolean, now: boolean) => paint(done ? colors.accent : now ? colors.text : colors.field);

/** What is done. Tapping one goes back to its question. */
function Items({ daily: { items, question }, names }: { daily: Daily; names: boolean }) {
  if (!names) {
    return (
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', height: 5, flexGap: 6 }}>
        {items.map(({ item, done }) => (
          <FlexWidget key={item} style={{ flex: 1, width: 0, height: 5, borderRadius: 2, backgroundColor: lit(done, ITEM_OF[question] === item) }} />
        ))}
      </FlexWidget>
    );
  }
  return (
    <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', height: 34, flexGap: 6 }}>
      {items.map(({ item, done, skipped }) => {
        const now = ITEM_OF[question] === item;
        return (
          <FlexWidget
            key={item}
            {...press({ tap: { do: 'ask', item } })}
            accessibilityLabel={`${ITEM_LABEL[item]}, ${done ? 'done' : skipped ? 'skipped' : 'not done'}`}
            style={{ flex: 1, width: 0, height: 'match_parent', alignItems: 'center', justifyContent: 'flex-end' }}>
            <FlexWidget style={{ width: 'match_parent', height: 5, borderRadius: 2, marginBottom: 5, backgroundColor: lit(done, now) }} />
            <Say text={ITEM_LABEL[item]} size={13} font={now ? FONT.bold : FONT.normal} color={done ? colors.accent : now ? colors.text : colors.quiet} style={{ marginBottom: 3 }} />
          </FlexWidget>
        );
      })}
    </FlexWidget>
  );
}

function Frame({ children, spoken, tight = false }: { children: ReactNode; spoken: string; tight?: boolean }) {
  return (
    <FlexWidget accessibilityLabel={spoken} style={{ width: 'match_parent', height: 'match_parent', padding: tight ? 10 : 12, flexGap: tight ? 6 : 8, borderRadius: 24, backgroundColor: paint(colors.background) }}>
      {children}
    </FlexWidget>
  );
}

export function DailyWidget({ daily, size }: { daily: Daily; size: { height: number } }) {
  const { title, skip, answers } = ask(daily);
  const names = size.height >= ROOM_FOR_NAMES;
  return (
    <Frame tight={!names} spoken={`${title} ${daily.items.filter((i) => i.done).length} of ${daily.items.length} done`}>
      {size.height >= ROOM_FOR_HEADER ? <Header {...daily} /> : null}
      {names ? null : <Items daily={daily} names={false} />}
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', height: 26 }}>
        <Say text={title} size={16} font={FONT.bold} style={{ width: skip ? 'wrap_content' : 'match_parent' }} />
        {skip ? <FlexWidget style={{ flex: 1, width: 0, height: 1 }} /> : null}
        {skip ? (
          <FlexWidget
            {...press({ tap: { do: 'skip', item: skip } })}
            accessibilityLabel={`Skip ${skip} today`}
            style={{ height: 'match_parent', justifyContent: 'center', paddingHorizontal: 12 }}>
            <Say text="Skip" size={15} color={colors.quiet} />
          </FlexWidget>
        ) : null}
      </FlexWidget>
      <FlexWidget style={{ flex: 1, height: 0, flexDirection: 'row', width: 'match_parent', flexGap: 6 }}>{answers}</FlexWidget>
      {names ? <Items daily={daily} names /> : null}
    </Frame>
  );
}

/** Better than an old picture that looks as if the tap was saved. */
export function WidgetProblem() {
  return (
    <Frame spoken="That didn’t work">
      <Say text="That didn’t work" size={16} font={FONT.bold} />
      <FlexWidget style={{ flex: 1, height: 0, flexDirection: 'row', width: 'match_parent' }}>
        <Answer label="Open the app" press={{ open: '' }} />
      </FlexWidget>
    </Frame>
  );
}

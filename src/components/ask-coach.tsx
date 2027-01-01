import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { ask, EXAMPLES, exercisesOf, type Context, type Focus, type Reply } from '@/lib/ask';
import type { WorkoutSet } from '@/lib/db';
import { amountOf } from '@/lib/library/dose';
import { easierThan, EXERCISES, goesWith, harderThan, type Exercise, type Gear } from '@/lib/library/index';
import { findSwaps } from '@/lib/library/swap';
import { CARE } from '@/lib/drills';
import type { Area } from '@/lib/pain';

import { Amount, ExerciseRow, lastTime, Mistakes, Steps } from './exercise';
import { Demo } from './demo';
import { AREA_LABEL } from './labels';
import { Sources } from './proof';
import { Button, Card, Field, T } from './ui';

type Props = {
  sets: WorkoutSet[];
  place: 'gym' | 'home';
  /** What there is at home. */
  gear?: Gear[];
  /** Exercises the plan leaves out, because it goes easy on a spot. */
  avoid?: string[];
  /** Areas from today's check-in that hurt too much. */
  sore: Area[];
};

/** The question box. Answers come from the library on the phone. */
export function AskCoach({ sets, place, gear, sore, avoid }: Props) {
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState<{ question: string; reply: Reply } | null>(null);
  const [last, setLast] = useState<Context['last']>(null);

  const send = (question: string) => {
    if (question.trim() === '') return;
    const reply = ask(question, { last, where: place, gear });
    if (reply.kind === 'exercise') setLast(reply.exercise);
    setAnswer({ question: question.trim(), reply });
    setText('');
  };

  return (
    <>
      <Field label="Ask me about training" numeric={false} value={text} onChange={setText} placeholder="How do I do a pull-up?" onSubmit={() => send(text)} />
      <Button label="Ask" kind="main" disabled={text.trim() === ''} onPress={() => send(text)} />
      {answer ? (
        <Card>
          <T bold tone="accent">{answer.question}</T>
          <Answer reply={answer.reply} sets={sets} place={place} gear={gear} sore={sore} avoid={avoid} onAsk={send} />
        </Card>
      ) : (
        <Card>
          <T size="small" tone="quiet">For example</T>
          {EXAMPLES.slice(0, 4).map((q) => <Button key={q} label={q} onPress={() => send(q)} />)}
        </Card>
      )}
    </>
  );
}

function Answer({ reply, sets, place, gear, sore, avoid, onAsk }: Props & { reply: Reply; onAsk: (question: string) => void }) {
  const router = useRouter();
  switch (reply.kind) {
    case 'urgent':
      return (
        <>
          <T size="title" tone="danger">Stop training now</T>
          <T>Chest pain, fainting, trouble breathing, or an arm, leg or face that goes numb can be an emergency. Call your emergency number, 112 in Europe and on most mobile phones, or let someone near you call. I am an app and can’t judge this.</T>
        </>
      );
    case 'pain':
      return (
        <>
          <T size="title">{`Sore ${AREA_LABEL[reply.area].toLowerCase()}`}</T>
          <T>I can’t tell you what it is. Leave out what makes it worse today, and keep the rest of you moving. If the pain is light, these gentle exercises are a start. If it is strong, growing, from a fall, or still there after three weeks, let a doctor or physio look at it.</T>
          {CARE[reply.area].flatMap((id) => EXERCISES[id] ?? []).map((e) => <ExerciseRow key={e.id} exercise={e} />)}
          <Button label="Pain and care" icon="care" onPress={() => router.push('/care')} />
        </>
      );
    case 'topic':
      return (
        <>
          <T size="title">{reply.topic.title}</T>
          <T>{reply.topic.text}</T>
          {exercisesOf(reply.topic).map((e) => <ExerciseRow key={e.id} exercise={e} />)}
          <Sources ids={reply.topic.sources} />
        </>
      );
    case 'list':
      return (
        <>
          <T size="title">{reply.title}</T>
          {reply.list.map((e) => <ExerciseRow key={e.id} exercise={e} />)}
        </>
      );
    case 'unknown':
      return (
        <>
          <T size="title">I don’t know that one</T>
          <T>I only know what is stored on your phone, and I won’t make something up. Try it in other words, or name an exercise.</T>
          {reply.topics.map((x) => <Button key={x.id} label={x.title} onPress={() => onAsk(x.ask.reduce((a, b) => (b.length > a.length ? b : a)))} />)}
          {reply.exercises.map((e) => <ExerciseRow key={e.id} exercise={e} />)}
          <Button label="Open the exercise library" icon="gym" onPress={() => router.push('/library')} />
        </>
      );
    case 'exercise':
      return <AboutExercise reply={reply} sets={sets} place={place} gear={gear} sore={sore} avoid={avoid} onAsk={onAsk} />;
  }
}

const FOLLOW_UPS: [Focus, string][] = [
  ['amount', 'How much of it?'],
  ['mistakes', 'What are the common mistakes?'],
  ['pair', 'What goes well with it?'],
  ['swap', 'Swap it for something else'],
];

function AboutExercise({ reply, sets, place, gear, sore, avoid, onAsk }: Props & { reply: Extract<Reply, { kind: 'exercise' }>; onAsk: (question: string) => void }) {
  const router = useRouter();
  const { exercise: e, focus, unknownName } = reply;
  const rows = (list: Exercise[], none: string) => (list.length > 0 ? list.map((x) => <ExerciseRow key={x.id} exercise={x} />) : <T>{none}</T>);

  const body = (): ReactNode => {
    switch (focus) {
      case 'how':
        return <Steps steps={e.how} />;
      case 'mistakes':
        return <Mistakes exercise={e} />;
      case 'amount':
        return (
          <>
            <Amount exercise={e} last={lastTime(e, sets)} />
            <Sources ids={amountOf(e).sources} />
          </>
        );
      case 'pair': {
        const { why, list } = goesWith(e, place, gear);
        return <><T>{why}</T>{rows(list, 'Do it first. It is a warm-up.')}</>;
      }
      case 'easier':
        return rows(easierThan(e), 'This is already the easiest version I know. Do fewer reps or use less weight.');
      case 'harder':
        return rows(harderThan(e), 'I know no harder version. Add weight, reps or a slower way down.');
      case 'swap': {
        const found = findSwaps(e, { reason: reply.reason ?? 'other', where: place, gear, sore: [...new Set([...sore, ...reply.sore])], avoid });
        return (
          <>
            <T>
              {found.length === 0
                ? 'I found nothing similar that fits. Skip it today, or do fewer reps with less weight.'
                : found[0].different
                  ? 'Everything like it loads the sore spot. These train something else and leave it alone:'
                  : reply.reason === 'hard'
                    ? 'No problem, that is how you find your edge. Try one of these:'
                    : 'Try one of these instead:'}
            </T>
            {found.map((s) => <ExerciseRow key={s.exercise.id} exercise={s.exercise} note={s.why} />)}
            {reply.reason === 'pain' ? <T size="small" tone="quiet">Strong or growing pain is for a doctor or physio, not for an app.</T> : null}
          </>
        );
      }
    }
  };

  return (
    <>
      {unknownName ? <T bold tone="danger">{`I don’t know “${unknownName}”. The closest thing I know:`}</T> : null}
      <T size="title">{e.name}</T>
      {focus === 'how' || focus === 'mistakes' ? <Demo exercise={e} size={220} /> : null}
      {body()}
      <View style={{ gap: 8 }}>
        {FOLLOW_UPS.filter(([f]) => f !== focus).map(([f, q]) => <Button key={f} label={q} onPress={() => onAsk(q)} />)}
        <Button label="Full guide" kind="main" onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })} />
      </View>
    </>
  );
}

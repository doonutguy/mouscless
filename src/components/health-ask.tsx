import type { ReactNode } from 'react';

import { Button, Card, T } from './ui';

export type Health = 'fine' | 'ask' | null;

const ASKS = [
  'Chest pain or pressure, at rest or when you move',
  'Fainting, or getting dizzy when you train',
  'A known heart, lung or kidney disease',
  'Diabetes',
];

/**
 * Asked before hard effort, because the risk depends on how hard someone is
 * about to train (Riebe and others, MSSE 2015). The answer is not stored.
 */
export function HealthAsk({ title, health, onAnswer, children }: {
  title: string;
  health: Health;
  onAnswer: (health: 'fine' | 'ask') => void;
  /** What to do after a yes. */
  children: ReactNode;
}) {
  return (
    <Card>
      <T size="heading">{health === 'ask' ? 'Ask a doctor first' : title}</T>
      {health === 'ask' ? (
        <>
          {children}
          <T>Chest pain right now? Call emergency services.</T>
        </>
      ) : (
        <>
          {ASKS.map((q) => <T key={q}>{`• ${q}`}</T>)}
          <Button label="None of these" onPress={() => onAnswer('fine')} />
          <Button label="One or more" onPress={() => onAnswer('ask')} />
        </>
      )}
    </Card>
  );
}

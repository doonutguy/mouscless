import { useRouter } from 'expo-router';
import { useState } from 'react';

import type { Db } from '@/lib/db';
import { formatDay } from '@/lib/dates';
import { planReminders } from '@/devices/reminders';
import { clearSigns, removeSigns } from '@/lib/predator-db';
import { SIGNS, type Hold } from '@/lib/signs';

import { Button, Card, T } from './ui';

/** Hard training is paused, why, and how it ends. */
export function HoldCard({ hold, ending }: {
  hold: Hold;
  /** Leave it out for the short version, which links to the whole one. */
  ending?: { db: Db; onClear: () => Promise<unknown> };
}) {
  const router = useRouter();
  const [sure, setSure] = useState(false);
  return (
    <Card>
      <T size="heading" tone="danger">{hold.emergency ? 'Get medical help now' : 'See a doctor first'}</T>
      {hold.emergency ? (
        <T bold>Call an emergency number or go to an emergency department now. Don’t drive yourself. These signs can’t wait.</T>
      ) : (
        <T>Weakness or numbness can mean that a nerve is squeezed. See a doctor this week. Until then the plan has only gentle training: no heavy weights, jumps, sprints or hard sessions.</T>
      )}
      {!ending ? (
        <Button label="Read more" icon="care" onPress={() => router.push('/signs')} />
      ) : (
        <>
          {hold.signs.map((s) => <T key={s} tone="quiet">{`• ${SIGNS[s]}`}</T>)}
          <T size="small" tone="quiet">{`First noted: ${formatDay(hold.since)}. If it gets worse, spreads to both legs, or you notice numbness around your bottom or trouble with the toilet, call an emergency number right away.`}</T>
          {sure ? (
            <>
              <T bold>Did a doctor or physio look at it and say you can train?</T>
              <Button
                label="Yes, they said I can train"
                onPress={async () => {
                  await clearSigns(ending.db);
                  planReminders(ending.db).catch(() => undefined);
                  await ending.onClear();
                }}
              />
              <Button label="Not yet" onPress={() => setSure(false)} />
            </>
          ) : (
            <>
              <Button label="A doctor has looked at it" onPress={() => setSure(true)} />
              {hold.emergency ? null : (
                <Button
                  label="It is only a sore tendon, muscle or joint"
                  onPress={async () => {
                    await removeSigns(ending.db);
                    planReminders(ending.db).catch(() => undefined);
                    await ending.onClear();
                  }}
                />
              )}
            </>
          )}
        </>
      )}
    </Card>
  );
}

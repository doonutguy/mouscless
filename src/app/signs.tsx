import { useRouter } from 'expo-router';
import { useState } from 'react';

import { HoldCard } from '@/components/hold-card';
import { Button, Card, Screen, T, Tick } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { planReminders } from '@/devices/reminders';
import { today } from '@/lib/dates';
import { listSigns, saveSigns } from '@/lib/predator-db';
import { holdOf, SIGN_IDS, SIGNS, type Sign } from '@/lib/signs';

export default function Signs() {
  const router = useRouter();
  const { db, data, reload } = useLoad(listSigns);
  const [picked, setPicked] = useState<Sign[]>([]);
  const [saving, setSaving] = useState(false);
  if (!data) return <Screen>{null}</Screen>;
  const hold = holdOf(data);
  const save = async (signs: Sign[]) => {
    setSaving(true);
    try {
      await saveSigns(db, today(), signs);
      planReminders(db).catch(() => undefined);
      if (signs.length === 0) return router.back();
      setPicked([]);
      await reload();
    } finally {
      setSaving(false);
    }
  };
  return (
    <Screen>
      {hold ? <HoldCard hold={hold} ending={{ db, onClear: reload }} /> : null}
      <Card>
        <T size="heading">{hold ? 'Is there something new?' : 'Along with the pain, do you have one of these?'}</T>
        <T tone="quiet">A sore tendon, muscle or joint that only hurts or gives in when you load it is not meant here. For that, set the plan to go easy on the spot.</T>
        {SIGN_IDS.filter((s) => !hold?.signs.includes(s)).map((s) => (
          <Tick key={s} label={SIGNS[s]} on={picked.includes(s)} onPress={() => setPicked(picked.includes(s) ? picked.filter((x) => x !== s) : [...picked, s])} />
        ))}
        {picked.length > 0 ? (
          <Button label="Save" kind="main" disabled={saving} onPress={() => save(picked)} />
        ) : hold ? null : (
          <Button label="None of these" kind="main" disabled={saving} onPress={() => save([])} />
        )}
      </Card>
      <T size="small" tone="quiet">The app can’t find out what is wrong. It only knows when it should step back and let a person look.</T>
    </Screen>
  );
}

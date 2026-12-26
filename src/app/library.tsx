import { useRouter } from 'expo-router';
import { useState } from 'react';

import { ExerciseRow, SPORT_LABEL } from '@/components/exercise';
import { Button, Card, Choice, Field, Screen, T } from '@/components/ui';
import { LIBRARY, searchLibrary, SPORTS, type Sport } from '@/lib/library/index';

const PAGE = 25;
const OPTIONS = [{ value: 'all' as const, label: 'All' }, ...SPORTS.map((s) => ({ value: s, label: SPORT_LABEL[s] }))];

export default function Library() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [sport, setSport] = useState<Sport | 'all'>('all');
  const [shown, setShown] = useState(PAGE);
  const found = searchLibrary(search, sport === 'all' ? LIBRARY : LIBRARY.filter((e) => e.sport === sport));
  return (
    <Screen>
      <Field label={`Search ${LIBRARY.length} exercises`} numeric={false} value={search} onChange={(v) => { setSearch(v); setShown(PAGE); }} placeholder="Name or body part" />
      <Choice options={OPTIONS} value={sport} onChange={(v) => { setSport(v); setShown(PAGE); }} />
      {found.length > 0 ? (
        <Card>{found.slice(0, shown).map((e) => <ExerciseRow key={e.id} exercise={e} />)}</Card>
      ) : (
        <Card>
          <T>{`Nothing here for “${search.trim()}”.`}</T>
          <Button label="Ask the coach" onPress={() => router.push('/coach')} />
        </Card>
      )}
      {found.length > shown ? <Button label={`Show more (${found.length - shown})`} onPress={() => setShown(shown + PAGE)} /> : null}
      <Button label="The proof behind the advice" onPress={() => router.push('/proof')} />
      <T size="small" tone="quiet">All of this is stored on your phone, so it works without internet.</T>
    </Screen>
  );
}

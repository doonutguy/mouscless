import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { GradeMark, PaperCard, RuleCard, Sources } from '@/components/proof';
import { Card, Choice, Screen, T } from '@/components/ui';
import { RULES } from '@/lib/papers/rules';
import { AREAS, GRADES, isSource, PAPERS, paperOf, type Area, type Grade, type SourceId } from '@/lib/papers/sources';

const OPTIONS = (Object.keys(AREAS) as Area[]).map((value) => ({ value, label: AREAS[value] }));
const NAMED = new Set(RULES.flatMap((r) => r.papers));
const OTHERS = (Object.keys(PAPERS) as SourceId[]).filter((id) => !NAMED.has(id));
const ONLINE = 'This text is stored on your phone. Only the full papers need internet.';

/** All advice with its papers, or only the papers named in `ids`. */
export default function Proof() {
  const { ids } = useLocalSearchParams<{ ids?: string }>();
  const [area, setArea] = useState<Area>('strength');
  if (ids) {
    return (
      <Screen>
        {ids.split(',').filter(isSource).map((id) => <PaperCard key={id} paper={paperOf(id)} />)}
        <T size="small" tone="quiet">{ONLINE}</T>
      </Screen>
    );
  }
  const more = OTHERS.filter((id) => paperOf(id).area === area);
  return (
    <Screen>
      <T>{`The main advice in this app, and how sure science is about it. It rests on ${Object.keys(PAPERS).length} papers and guidelines.`}</T>
      <Choice options={OPTIONS} value={area} onChange={setArea} />
      {RULES.filter((r) => r.area === area).map((r) => <RuleCard key={r.advice} rule={r} />)}
      {more.length > 0 ? (
        <Card>
          <T size="heading">More papers on this</T>
          <Sources ids={more} />
        </Card>
      ) : null}
      <Card>
        <T size="heading">What the dots mean</T>
        {(Object.keys(GRADES) as Grade[]).map((g) => (
          <View key={g}>
            <GradeMark grade={g} />
            <T size="small" tone="quiet">{GRADES[g].text}</T>
          </View>
        ))}
      </Card>
      <T size="small" tone="quiet">{`Studies talk about groups of people, not about you. Pain that lasts, grows or worries you belongs with a doctor or physio. ${ONLINE}`}</T>
    </Screen>
  );
}

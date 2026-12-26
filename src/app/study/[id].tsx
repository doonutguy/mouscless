import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';

import { GradeMark } from '@/components/proof';
import { LEVEL_LABEL, WHO_LABEL } from '@/components/study';
import { usePlaces } from '@/components/study-progress';
import { Button, Card, Screen, T } from '@/components/ui';
import { GRADES } from '@/lib/papers/sources';
import { findPaper, isLinked } from '@/lib/study/papers';
import { chaptersOf, plain, readingMinutes } from '@/lib/study/text';
import { TEXTS } from '@/lib/study/texts';

/** The first page of a paper: what it is, how much it can be trusted, and whose work it is. */
export default function PaperScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const places = usePlaces();
  const paper = findPaper(id);
  if (!paper || !places) return <Screen>{null}</Screen>;
  const linked = isLinked(paper);
  const text = linked ? null : TEXTS[id]();
  const { title, journal, year, licence } = linked ? paper : text!;
  const authors = linked ? paper.authors : text!.authors.join(', ');
  const chapters = text ? chaptersOf(text.blocks) : [];
  const place = places[id];
  const started = !!place?.chapter && !place.done;
  const original = () => Linking.openURL(`https://pmc.ncbi.nlm.nih.gov/articles/${id}/`);
  const cards = () => router.push({ pathname: '/study/cards/[id]', params: { id } });
  return (
    <Screen
      footer={
        <>
          {linked ? <Button label="Open the paper" kind="main" onPress={original} /> : (
            <Button label={started ? 'Keep reading' : 'Start reading'} kind="main" onPress={() => router.push({ pathname: '/study/read/[id]', params: { id } })} />
          )}
          <Button label="Go to the explanation" onPress={cards} />
        </>
      }>
      <Stack.Screen options={{ title: '' }} />
      <T size="page" accessibilityRole="header" accessibilityLabel={paper.name}>{paper.name}</T>
      <T tone="quiet">
        {[LEVEL_LABEL[paper.level], text ? `about ${readingMinutes(text.blocks)} min in ${chapters.length} parts` : 'needs internet'].join(' · ')}
      </T>
      <Card>
        <View>
          <T bold tone="accent">Who was studied?</T>
          <T>{`${WHO_LABEL[paper.who]}.`}</T>
        </View>
        <View>
          <T bold tone="accent">How sure is it?</T>
          <GradeMark grade={paper.trust} />
          <T>{GRADES[paper.trust].text}</T>
        </View>
        {'tip' in paper ? (
          <View>
            <T bold tone="accent">While you read</T>
            <T>{paper.tip}</T>
          </View>
        ) : (
          <View>
            <T bold tone="accent">Why it isn’t stored in the app</T>
            <T>It is free to read, but its licence sets conditions an app can’t be sure to meet. The explanation is ours and works offline.</T>
          </View>
        )}
      </Card>
      <Card>
        <T size="heading">The real thing</T>
        <T bold>{plain(title)}</T>
        <T>{authors}</T>
        <T tone="quiet">{`${plain(journal)}, ${year}`}</T>
        {text ? (
          <>
            <T size="small" tone="quiet">
              {`© the authors. Licence: ${licence}. Changed for the phone: the layout is new, and the list of sources, the extras and some figures were left out. The authors have nothing to do with this app.`}
            </T>
            <T size="small" tone="quiet">From the open collection of PubMed Central, US National Library of Medicine. This copy may not be the newest version.</T>
            <Button label="Open the original" onPress={original} />
            <Button label="Read the licence" onPress={() => Linking.openURL(text.licenceUrl)} />
          </>
        ) : <T size="small" tone="quiet">{`Licence: ${licence}.`}</T>}
      </Card>
      <T size="small" tone="quiet" style={styles.end}>How sure it is, and the explanation, are this app’s own words. They were written with an AI and not checked by a doctor.</T>
    </Screen>
  );
}

const styles = StyleSheet.create({ end: { marginTop: 4 } });

import { useCallback, useState } from 'react';

import { copyAndOpenClaude } from '@/components/open-claude';
import { Button, Card, DayPicker, Field, Screen, T } from '@/components/ui';
import { useLoad } from '@/components/use-load';
import { today, type Day } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { COACH_INSTRUCTIONS, writeReport, type ReportData } from '@/lib/report';
import { loadReport, saveQuestion } from '@/lib/report-db';

export default function ReportScreen() {
  const [day, setDay] = useState(today);
  const load = useCallback((db: Db) => loadReport(db, day), [day]);
  const { db, data } = useLoad(load);
  if (!data) return <Screen>{null}</Screen>;
  return <Report key={data.day} db={db} data={data} setDay={setDay} />;
}

function Report({ db, data, setDay }: { db: Db; data: ReportData; setDay: (day: Day) => void }) {
  const [question, setQuestion] = useState(data.question);
  const [message, setMessage] = useState<string | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  const report = writeReport({ ...data, question });

  const type = (text: string) => {
    setQuestion(text);
    // Saved while typing, so a question from this afternoon is still here tonight.
    saveQuestion(db, data.day, text);
  };
  const send = async (text: string, where: string) => setMessage(await copyAndOpenClaude(text, where));

  return (
    <Screen
      footer={
        <>
          {message ? <T size="small" accessibilityLiveRegion="polite">{message}</T> : null}
          <Button label="Copy and open Claude" icon="next" kind="main" onPress={() => send(report, 'a chat inside your coach project')} />
        </>
      }>
      <DayPicker day={data.day} onChange={setDay} />
      <Card>
        <Field
          label="What do you want to ask?"
          placeholder="Type it when you think of it, also without internet"
          value={question}
          onChange={type}
          numeric={false}
          multiline
        />
        <T size="small" tone="quiet">Leave it empty and the report asks what went well and what to do tomorrow.</T>
      </Card>
      <Card>
        <T size="heading">First time?</T>
        <T>In Claude, make a project called Predator Coach and paste these instructions into it. Then your coach knows your goal before you say a word.</T>
        <Button label="Copy the instructions" onPress={() => send(COACH_INSTRUCTIONS, 'the instructions of your coach project')} />
        <Button label={showSetup ? 'Hide the instructions' : 'Read the instructions'} onPress={() => setShowSetup(!showSetup)} />
        {showSetup ? <T size="small" selectable>{COACH_INSTRUCTIONS}</T> : null}
      </Card>
      <Card>
        <T size="heading">What your coach will read</T>
        <T size="small" tone="quiet">This stays on your phone until you paste it into Claude yourself. Your running routes are never in it.</T>
        <T size="small" selectable>{report}</T>
      </Card>
    </Screen>
  );
}

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { HealthAsk, type Health } from '@/components/health-ask';
import { FOCUS_LABEL } from '@/components/labels';
import { SessionRow } from '@/components/plan-card';
import { Sources } from '@/components/proof';
import { Bar, Button, Card, Choice, Row, Screen, T, Tick } from '@/components/ui';
import { colors } from '@/components/theme';
import { useLoad } from '@/components/use-load';
import { addDays, today, weekOf } from '@/lib/dates';
import type { Db } from '@/lib/db';
import { GENTLE_AREAS, type GentleArea } from '@/lib/gentle';
import { HOME_GEAR, type HomeGear } from '@/lib/home';
import type { Area } from '@/lib/pain';
import { DAY_COUNTS, HEART_GOAL, heartWeek, isDone, legDays, LONGEST, planWeek, SPORTS, weekInfo, type DayCount, type KneeSide, type Longest, type Place, type PlanSettings, type Sport } from '@/lib/plan';
import { adaptPlan, loadPlanDay, savePlan } from '@/lib/predator-db';

const DAYS = DAY_COUNTS.map((n) => ({ value: String(n) as `${DayCount}`, label: String(n) }));
const PLACES: { value: Place; label: string }[] = [
  { value: 'gym', label: 'Gym' },
  { value: 'home', label: 'Home' },
];
const GEAR_LABEL: Record<HomeGear, string> = {
  table: 'A heavy table that can’t tip', band: 'Resistance bands', handles: 'Push-up handles', pullbar: 'Pull-up bar', dipbars: 'Dip bars',
  dumbbell: 'Dumbbells or a kettlebell', bench: 'Bench', barbell: 'Barbell', rack: 'Rack with safety bars', bike: 'Exercise bike', park: 'Bars in a park nearby',
};
const LENGTHS = LONGEST.map((n) => ({ value: `${n}` as `${Longest}`, label: `${n} min` }));
const SIDES: { value: KneeSide; label: string }[] = [
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
  { value: 'both', label: 'Both' },
];
const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const SPORT_LABEL: Record<Sport, string> = { run: 'Running and jogging', swim: 'Swimming', calis: 'Calisthenics', climb: 'Climbing' };
const EASY_LABEL: Record<GentleArea, string> = { knee: 'Knees', back: 'Lower back', neck: 'Neck', elbow: 'Elbows', wrist: 'Wrists', ankle: 'Ankles and feet' };
/** Each pair does the same job in the plan, so one of the two has to stay. */
const PAIR_OF: Record<Sport, Sport> = { run: 'swim', swim: 'run', calis: 'climb', climb: 'calis' };

const load = async (db: Db) => {
  await adaptPlan(db);
  return loadPlanDay(db, today());
};

export default function Plan() {
  const router = useRouter();
  const { db, data, reload } = useLoad(load);
  const [ahead, setAhead] = useState(0);
  const [editing, setEditing] = useState(false);
  if (!data) return <Screen>{null}</Screen>;
  const { plan, ticks, diary } = data;
  if (!plan || editing) {
    return (
      <Setup
        plan={data.settings}
        onSave={async (p) => {
          await savePlan(db, p);
          await reload();
          setEditing(false);
        }}
      />
    );
  }
  const day = addDays(today(), ahead * 7);
  const info = weekInfo(plan, day);
  const heart = heartWeek(plan, day, data.recentRuns, data.recentSwims);
  const legs = data.hold ? [] : legDays(plan, day);
  const focus = FOCUS_LABEL[info.focus];
  return (
    <Screen>
      <Card bright>
        <T bold tone="onAccent">{`Week ${info.week} of 4${ahead === 0 ? '' : ahead === 1 ? ', next week' : `, in ${ahead} weeks`}`}</T>
        <T size="title" tone="onAccent">{focus.label}</T>
        <T tone="onAccent">{info.easy ? 'Easy week. Do less, then take the tests that are due.' : focus.why}</T>
      </Card>
      <Row>
        <Button label="Week before" icon="back" disabled={ahead === 0} onPress={() => setAhead(ahead - 1)} style={styles.fill} />
        <Button label="Week after" icon="next" disabled={ahead === 11} onPress={() => setAhead(ahead + 1)} style={styles.fill} />
      </Row>
      <Card style={styles.week}>
        {planWeek(plan, day).map(({ day: d, session }, i) =>
          session ? (
            <SessionRow key={d} label={NAMES[i]} session={session} day={d} done={isDone(session, d, ticks, diary)} />
          ) : (
            <Row key={d} style={styles.rest}>
              <T bold tone="quiet" style={styles.name}>{NAMES[i]}</T>
              <T tone="quiet">Rest</T>
            </Row>
          ),
        )}
      </Card>
      <Card>
        <T size="heading">Heart minutes</T>
        <T>{`This week’s plan gives your heart about ${heart.planned} easy minutes. A hard minute counts for two. The World Health Organization asks for at least ${HEART_GOAL}.`}</T>
        {heart.walks ? <T bold tone="accent">{`Fill it up with ${heart.walks.days} brisk walks of ${heart.walks.minutes} minutes, on the other days.`}</T> : null}
        {heart.walks ? <T size="small" tone="quiet">Brisk means you can talk but not sing. Two short walks count as one long one, and soccer counts too.</T> : null}
      </Card>
      {legs.length > 0 ? (
        <Card>
          <T size="heading">Slow leg work for your knees</T>
          <T>{`On ${legs.map((d) => NAMES[weekOf(d).indexOf(d)]).join(', ')}. A tendon is like a rope that learns to hold more: load it slowly, then leave it alone for a day.`}</T>
          <T size="small" tone="quiet">Experts say to give it at least 12 weeks. Getting worse, or no better by then? Let a physio look.</T>
        </Card>
      ) : null}
      <Card>
        <T size="heading">Why it takes turns</T>
        <T>Training everything at full power at once is like cooking 12 meals on one stove: they all come out half done. So one group gets the big flame for 4 weeks while the others simmer, and then they swap. Weights never get more than two days a week, and Sunday is for loosening up.</T>
        <View style={styles.blocks}>
          {(['strength', 'power', 'engine'] as const).map((f) => (
            <View key={f} style={styles.block}>
              <T size="small" bold={f === info.focus} tone={f === info.focus ? 'text' : 'quiet'}>{FOCUS_LABEL[f].label}</T>
              <Bar share={f === info.focus ? info.week / 4 : 0} color={colors.accent} ticks={4} />
            </View>
          ))}
        </View>
        <T size="small" tone="quiet">The order and the easy fourth week are our own choice. Coaches like easy weeks for getting rid of tiredness, but nobody has proven that they make you stronger.</T>
        <T size="small" tone="quiet">Playing soccer this week? Let the match replace the speed session or a hard run or swim. Log it, and the app ticks that day off.</T>
      </Card>
      <Button label="My weekly review" onPress={() => router.push('/review')} />
      <Button label="Change my plan" onPress={() => setEditing(true)} />
    </Screen>
  );
}

function Setup({ plan, onSave }: { plan: PlanSettings | null; onSave: (plan: PlanSettings) => Promise<void> }) {
  const [days, setDays] = useState<`${DayCount}`>(plan ? `${plan.days}` : '4');
  const [place, setPlace] = useState<Place>(plan?.place ?? 'gym');
  const [gear, setGear] = useState<HomeGear[]>(plan?.gear ?? []);
  const [sports, setSports] = useState<Sport[]>(plan?.sports ?? [...SPORTS]);
  const [easyOn, setEasyOn] = useState<Area[]>(plan?.easyOn ?? []);
  const [longest, setLongest] = useState<`${Longest}`>(`${plan?.longest ?? 120}`);
  const [kneeSide, setKneeSide] = useState<KneeSide>(plan?.kneeSide ?? 'both');
  const [jointsFirst, setJointsFirst] = useState(plan?.jointsFirst ?? false);
  const [health, setHealth] = useState<Health>(null);
  const [saving, setSaving] = useState(false);
  const save = async (start_day: string) => {
    setSaving(true);
    try {
      await onSave({ start_day, days: Number(days) as DayCount, place, gear, sports, easyOn, kneeSide, longest: Number(longest) as Longest, jointsFirst });
    } finally {
      setSaving(false);
    }
  };
  return (
    <Screen>
      <Card>
        <Choice label="Training days a week" options={DAYS} value={days} onChange={setDays} />
        <Choice label="Where do you lift?" options={PLACES} value={place} onChange={setPlace} />
        {place === 'home' ? (
          <View style={styles.sports}>
            <T size="small" tone="quiet">What do you have? Nothing is fine too.</T>
            {HOME_GEAR.map((g) => {
              const on = gear.includes(g);
              return <Tick key={g} label={GEAR_LABEL[g]} on={on} onPress={() => setGear(HOME_GEAR.filter((x) => (x === g ? !on : gear.includes(x))))} />;
            })}
            <T size="small" tone="quiet">Without weights, a backpack with books or water bottles does the job. Tick something new the day you buy it, and the plan changes with you. Bars in a park are used on Calisthenics day.</T>
            <T size="small" tone="quiet">Honest: muscles can grow as well with light weights as with heavy ones, if the last reps are hard. Your strongest single lift grows more with heavy ones.</T>
            <Sources ids={['loads', 'bandwork', 'bodysquats']} />
          </View>
        ) : null}
        <View style={styles.sports}>
          <T size="small" tone="quiet">What else do you do?</T>
          {SPORTS.map((s) => {
            const on = sports.includes(s);
            const needed = on && !sports.includes(PAIR_OF[s]);
            return <Tick key={s} label={SPORT_LABEL[s]} on={on} locked={needed} onPress={() => setSports(SPORTS.filter((x) => (x === s ? !on : sports.includes(x))))} />;
          })}
          <T size="small" tone="quiet">The plan needs running or swimming for your heart, and calisthenics or climbing for body control.</T>
        </View>
        <Choice label="Your longest session" options={LENGTHS} value={longest} onChange={setLongest} />
        <View style={styles.sports}>
          <T size="small" tone="quiet">What matters first?</T>
          <Tick label="Joints that don’t hurt" on={jointsFirst} onPress={() => setJointsFirst(!jointsFirst)} />
          <T size="small" tone="quiet">Doubles the daily work for your neck, back and joints, to about 15 minutes.</T>
        </View>
        <View style={styles.sports}>
          <T size="small" tone="quiet">Go easy on</T>
          {GENTLE_AREAS.map((a) => {
            const on = easyOn.includes(a);
            return <Tick key={a} label={EASY_LABEL[a]} on={on} onPress={() => setEasyOn(on ? easyOn.filter((x) => x !== a) : [...easyOn, a])} />;
          })}
          {easyOn.includes('knee') ? <Choice label="Which knee?" options={SIDES} value={kneeSide} onChange={setKneeSide} /> : null}
          <T size="small" tone="quiet">For spots that hurt often. The plan then picks kinder exercises. It is not a treatment: pain that stays for weeks or gets worse needs a doctor or physio.</T>
        </View>
        <T size="small" tone="quiet">Pick what you can do on a bad week. Four days you do beat six days you skip. New to training? Start with 3.</T>
      </Card>
      {health === 'fine' ? null : (
        <HealthAsk title="The plan has hard days. Do you have one of these?" health={health} onAnswer={setHealth}>
          <T>Hard running and heavy weights may be fine for you, but a doctor should say so, not an app. Easy walks are a good start until then.</T>
          <Button label="A doctor said hard training is fine" onPress={() => setHealth('fine')} />
        </HealthAsk>
      )}
      {health === 'fine' ? (
        <>
          <Button label={plan ? 'Save' : 'Start my plan'} kind="main" disabled={saving} onPress={() => save(plan?.start_day ?? today())} />
          {plan ? <Button label="Save and start again from week 1" disabled={saving} onPress={() => save(today())} /> : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  week: { gap: 8 },
  sports: { gap: 8 },
  name: { width: 36 },
  rest: { minHeight: 40, paddingHorizontal: 14, gap: 10 },
  blocks: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  block: { flex: 1, gap: 6 },
});

/**
 * The diary as a spreadsheet, for graphs. It is only for reading: the app never
 * reads it back. Pain, health questions and GPS routes stay out, because a
 * spreadsheet is something people show to others.
 */
import type { Effort, TrainingKind } from './calories.ts';
import { addDays, daysBetween, today, weekOf, type Day } from './dates.ts';
import { listDiarySince, listFoodSince, listFullDays, listMeasurements, listSets, MEASURES, type Db, type Measure } from './db.ts';
import { listDeviceDays } from './device-db.ts';
import { listCheckIns, listResults, loadScoreInput } from './predator-db.ts';
import { findTest, predatorScore, QUALITIES, SIDES, sideScores } from './qualities.ts';
import { estimatedMax, findRecords } from './records.ts';
import type { Cell, Sheet } from './xlsx.ts';

/** Before every real entry. */
const START: Day = '2000-01-01';
/** One mistyped year must not make a sheet of ten thousand empty days. */
const MOST_DAYS = 3650;

const KIND: Record<TrainingKind, string> = { gym: 'Gym', home: 'Home workout', run: 'Run', swim: 'Swim', soccer: 'Soccer', climb: 'Climbing', other: 'Other' };
const EFFORT: Record<Effort, string> = { easy: 'Easy', moderate: 'Medium', hard: 'Hard' };
const MEASURE: Record<Measure, string> = {
  weight_kg: 'Weight kg', waist_cm: 'Waist cm', chest_cm: 'Chest cm', arm_cm: 'Arm cm', thigh_cm: 'Thigh cm',
  arm_left_cm: 'Left arm cm', arm_right_cm: 'Right arm cm', thigh_left_cm: 'Left thigh cm', thigh_right_cm: 'Right thigh cm',
  calf_left_cm: 'Left calf cm', calf_right_cm: 'Right calf cm',
};

const capital = (word: string) => word[0].toUpperCase() + word.slice(1);
const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
/** Empty, not 0, when there is nothing to average. */
const average = (numbers: (number | null)[]) => {
  const known = numbers.filter((n) => n !== null);
  return known.length > 0 ? sum(known) / known.length : null;
};
const byDay = <R extends { day: Day }>(rows: R[]) => {
  const days = new Map<Day, R[]>();
  for (const r of rows) days.set(r.day, [...(days.get(r.day) ?? []), r]);
  return days;
};

export async function numbersSheets(db: Db, now: Day = today()): Promise<Sheet[]> {
  const [diary, sets, food, full, body, checkIns, devices, results, scoreInput] = await Promise.all([
    listDiarySince(db, START),
    listSets(db),
    listFoodSince(db, START),
    listFullDays(db, START),
    listMeasurements(db),
    listCheckIns(db),
    listDeviceDays(db, START),
    listResults(db),
    loadScoreInput(db),
  ]);
  // Unfinished workouts have no minutes yet.
  const training = diary.filter((e) => e.minutes !== null);
  const all = [training, sets, food, body, checkIns, devices].flatMap((rows) => rows.map((r) => r.day)).filter((d) => d <= now);
  const first = all.reduce((a, b) => (b < a ? b : a), now);
  const start = daysBetween(first, now) > MOST_DAYS ? addDays(now, -MOST_DAYS) : first;

  const [trainingOn, setsOn, foodOn, bodyOn, checkInOn, deviceOn, fullOn] = [
    byDay(training), byDay(sets), byDay(food), byDay(body), byDay(checkIns), byDay(devices), new Set(full.map((f) => f.day)),
  ];
  const days = Array.from({ length: daysBetween(start, now) + 1 }, (_, i) => {
    const day = addDays(start, i);
    const trained = trainingOn.get(day) ?? [];
    const lifted = setsOn.get(day) ?? [];
    const eaten = foodOn.get(day) ?? [];
    const [checkIn] = checkInOn.get(day) ?? [];
    const [device] = deviceOn.get(day) ?? [];
    return {
      day,
      trained: trained.length > 0 ? 1 : 0,
      minutes: sum(trained.map((t) => t.minutes ?? 0)),
      what: [...new Set(trained.map((t) => KIND[t.kind]))].join(', '),
      sets: lifted.length,
      lifted: sum(lifted.map((s) => s.weight_kg * s.reps)),
      run: sum(trained.filter((t) => t.kind === 'run').map((t) => t.distance_km ?? 0)),
      kcal: eaten.length > 0 ? sum(eaten.map((e) => e.kcal)) : null,
      protein: eaten.length > 0 ? sum(eaten.map((e) => e.protein_g)) : null,
      full: fullOn.has(day) ? 1 : 0,
      weight: bodyOn.get(day)?.[0].weight_kg ?? null,
      energy: checkIn?.energy ?? null,
      sleep: checkIn?.sleep_hours ?? (device?.sleep_minutes != null ? device.sleep_minutes / 60 : null),
      steps: device?.steps ?? null,
      heart: device?.resting_bpm ?? null,
    };
  });

  const weeks = [];
  const onDay = new Map(days.map((d) => [d.day, d]));
  for (let monday = weekOf(start)[0]; monday <= now; monday = addDays(monday, 7)) {
    const sunday = addDays(monday, 6);
    const end = sunday < now ? sunday : now;
    const week = weekOf(monday).flatMap((d) => onDay.get(d) ?? []);
    weeks.push({ monday, end, days: week, score: scoreInput && predatorScore(scoreInput, end) });
  }

  const { recordSets, bests } = findRecords(sets);
  const names = new Map(sets.map((s) => [s.exercise_id, s.name]));
  const date = (day: Day): Cell => ({ day });
  const day = { title: 'Day', width: 12 };

  return [
    {
      name: 'Read me',
      columns: [{ title: 'Sheet', width: 16 }, { title: 'What is in it', width: 90 }],
      rows: [
        ['Days', 'One line for every day, also the days without training. Best for graphs. Trained is 1 or 0.'],
        ['Weeks', 'One line for every week, from Monday: how many days you trained, how much, and your averages.'],
        ['Performance', 'Your scores from 0 to 100 at the end of every week. Empty means not measured, not zero.'],
        ['Training', 'Every workout, run, swim, match and climb.'],
        ['Sets', 'Every set you lifted. PR says that it was a record.'],
        ['Records', 'Your best of every exercise.'],
        ['Tests', 'Every test result you typed.'],
        ['Body', 'Weight and tape measure.'],
        ['Food', 'Everything you logged.'],
        ['', ''],
        ['Good to know', 'The app writes this file again about once a day, so what you type in here gets lost. Make a copy to draw your own graphs.'],
        ['Last written', date(now)],
      ],
    },
    {
      name: 'Days',
      columns: [day, { title: 'Trained' }, { title: 'Minutes' }, { title: 'What', width: 22 }, { title: 'Sets' }, { title: 'Kg lifted' }, { title: 'Km run' }, { title: 'Calories' }, { title: 'Protein g' }, { title: 'All food logged', width: 15 }, { title: 'Weight kg' }, { title: 'Energy 0-10' }, { title: 'Sleep hours' }, { title: 'Steps' }, { title: 'Resting heart rate', width: 18 }],
      rows: days.map((d) => [date(d.day), d.trained, d.minutes, d.what || null, d.sets, d.lifted, d.run, d.kcal, d.protein, d.full, d.weight, d.energy, d.sleep, d.steps, d.heart]),
    },
    {
      name: 'Weeks',
      columns: [{ title: 'Week from', width: 12 }, { title: 'Days trained' }, { title: 'Minutes' }, { title: 'Sets' }, { title: 'Kg lifted' }, { title: 'Km run' }, { title: 'Average weight kg', width: 18 }, { title: 'Average calories, full days', width: 26 }, { title: 'Average energy', width: 15 }, { title: 'Average sleep', width: 14 }],
      rows: weeks.map((w) => [
        date(w.monday), sum(w.days.map((d) => d.trained)), sum(w.days.map((d) => d.minutes)), sum(w.days.map((d) => d.sets)), sum(w.days.map((d) => d.lifted)), sum(w.days.map((d) => d.run)),
        average(w.days.map((d) => d.weight)), average(w.days.map((d) => (d.full ? d.kcal : null))), average(w.days.map((d) => d.energy)), average(w.days.map((d) => d.sleep)),
      ]),
    },
    {
      name: 'Performance',
      columns: [day, { title: 'Predator score', width: 15 }, ...SIDES.map((s) => ({ title: `Map: ${s.label}`, width: 16 })), ...QUALITIES.map((q) => ({ title: capital(q) }))],
      rows: weeks.flatMap(({ end, score }) =>
        score && score.measured > 0 ? [[date(end), score.overall, ...sideScores(score), ...QUALITIES.map((q) => score.qualities.find((s) => s.quality === q)?.score ?? null)]] : [],
      ),
    },
    {
      name: 'Training',
      columns: [day, { title: 'What', width: 16 }, { title: 'Minutes' }, { title: 'Effort' }, { title: 'Km' }, { title: 'Minutes per km', width: 15 }, { title: 'Sets' }],
      rows: training.map((e) => [date(e.day), KIND[e.kind], e.minutes, e.effort && EFFORT[e.effort], e.distance_km, e.distance_km && e.minutes ? e.minutes / e.distance_km : null, e.source === 'workout' ? e.set_count : null]),
    },
    {
      name: 'Sets',
      columns: [day, { title: 'Exercise', width: 26 }, { title: 'Kg' }, { title: 'Reps' }, { title: 'Could lift once, a guess', width: 23 }, { title: 'PR' }],
      rows: sets.map((s) => [date(s.day), s.name, s.weight_kg, s.reps, s.bodyweight ? null : estimatedMax(s.weight_kg, s.reps), recordSets.has(s.id) ? 'PR' : null]),
    },
    {
      name: 'Records',
      columns: [{ title: 'Exercise', width: 26 }, { title: 'Heaviest kg' }, { title: 'On', width: 12 }, { title: 'Could lift once, a guess', width: 23 }, { title: 'On', width: 12 }, { title: 'Most reps, no weight', width: 20 }, { title: 'On', width: 12 }],
      rows: [...bests].map(([id, b]) => [names.get(id) ?? '', ...[b.weight, b.estimate, b.reps].flatMap((best): Cell[] => (best ? [best.value, date(best.day)] : [null, null]))]),
    },
    {
      name: 'Tests',
      columns: [day, { title: 'Test', width: 30 }, { title: 'Result' }, { title: 'Unit', width: 16 }],
      rows: results.map((r) => {
        const test = findTest(r.test);
        return [date(r.day), test?.name ?? r.test, r.value, test?.typed?.unit ?? test?.unit ?? null];
      }),
    },
    {
      name: 'Body',
      columns: [day, ...MEASURES.map((m) => ({ title: MEASURE[m], width: 15 }))],
      rows: body.map((b) => [date(b.day), ...MEASURES.map((m) => b[m])]),
    },
    {
      name: 'Food',
      columns: [day, { title: 'Food', width: 36 }, { title: 'Amount' }, { title: 'Unit' }, { title: 'Calories' }, { title: 'Protein g' }],
      rows: food.map((f) => [date(f.day), f.name, f.amount, f.unit === 'g' ? 'g' : 'portions', f.kcal, f.protein_g]),
    },
  ];
}

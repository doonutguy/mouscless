/** Storage for the daily report: the questions typed for the coach, and everything the report is made from. */
import { addDays, type Day } from './dates.ts';
import { loadDayTarget } from './day-target.ts';
import type { Db } from './db.ts';
import { getAvoided, isFullDay, listDiarySince, listFoodEntries, listMeasurements, listSets, listWeighIns } from './db.ts';
import { getHeartSummary, getSavedTrack, listDeviceDays } from './device-db.ts';
import { proteinTarget } from './food.ts';
import { listCheckIns, loadScoreInput } from './predator-db.ts';
import { predatorScore } from './qualities.ts';
import { findRecords } from './records.ts';
import type { ReportData, ReportEntry } from './report.ts';
import { getSchedule } from './shift-db.ts';
import { shiftWords } from './shifts.ts';
import { weeklyChange } from './trend.ts';

/** Runs on every start, so it doesn't matter which version came before. */
export async function createReportTables(db: Db) {
  await db.execAsync('CREATE TABLE IF NOT EXISTS coach_questions (day TEXT PRIMARY KEY, question TEXT NOT NULL);');
}

export async function getQuestion(db: Db, day: Day) {
  const row = await db.getFirstAsync<{ question: string }>('SELECT question FROM coach_questions WHERE day = ?', [day]);
  return row?.question ?? '';
}

export async function saveQuestion(db: Db, day: Day, question: string) {
  if (question.trim()) await db.runAsync('INSERT OR REPLACE INTO coach_questions (day, question) VALUES (?, ?)', [day, question]);
  else await db.runAsync('DELETE FROM coach_questions WHERE day = ?', [day]);
}

export async function loadReport(db: Db, day: Day): Promise<ReportData> {
  const [{ profile, weight, target, entries }, diary, sets, food, fullDay, weighIns, measurements, checkIns, deviceDays, scoreInput, question, schedule, avoid] =
    await Promise.all([
      loadDayTarget(db, day),
      listDiarySince(db, addDays(day, -6)),
      listSets(db),
      listFoodEntries(db, day),
      isFullDay(db, day),
      listWeighIns(db),
      listMeasurements(db),
      listCheckIns(db),
      listDeviceDays(db, day),
      loadScoreInput(db),
      getQuestion(db, day),
      getSchedule(db),
      getAvoided(db),
    ]);
  const { recordSets } = findRecords(sets);
  const withDetails: ReportEntry[] = [];
  for (const e of entries) {
    const workout = e.source === 'workout';
    // Only the top speed and the times are used. Where it happened stays on the phone.
    const track = workout ? null : await getSavedTrack(db, e.id);
    withDetails.push({
      ...e,
      sets: workout ? sets.filter((s) => s.workout_id === e.id).map((s) => ({ ...s, record: recordSets.has(s.id) })) : [],
      top_kmh: track?.top_kmh ?? null,
      heart: track && (await getHeartSummary(db, track.started_at, track.ended_at)),
    });
  }
  const weighIn = weighIns.findLast((w) => w.day <= day);
  return {
    day,
    profile,
    avoid,
    weight: weighIn ? { day: weighIn.day, kg: weighIn.weight_kg } : null,
    weightChange: weeklyChange(weighIns, day),
    checkIn: checkIns.find((c) => c.day === day) ?? null,
    device: deviceDays.find((d) => d.day === day) ?? null,
    entries: withDetails,
    earlier: diary.filter((e) => e.day < day),
    food,
    fullDay,
    kcalTarget: target && Math.round(target.target / 10) * 10,
    proteinTarget: target && weight ? proteinTarget(weight, profile?.goal) : null,
    measured: measurements.find((m) => m.day === day) ?? null,
    score: scoreInput && predatorScore(scoreInput, day),
    question,
    shift: schedule ? shiftWords(schedule, day) : [],
  };
}

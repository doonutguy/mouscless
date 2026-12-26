import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { addDays, dayOf, setDayTurns, timeOn } from '../src/lib/dates.ts';
import * as store from '../src/lib/db.ts';
import { saveDeviceDay } from '../src/lib/device-db.ts';
import { SESSIONS, type SessionKey } from '../src/lib/drills.ts';
import { ROUGH_WHEN_TIRED, safeSwaps } from '../src/lib/gentle.ts';
import { EXERCISES } from '../src/lib/library/index.ts';
import type { Area } from '../src/lib/pain.ts';
import { buildSession } from '../src/lib/plan.ts';
import { loadPlanDay, saveCheckIn } from '../src/lib/predator-db.ts';
import { loadReport } from '../src/lib/report-db.ts';
import { writeReport } from '../src/lib/report.ts';
import * as shiftDb from '../src/lib/shift-db.ts';
import { clock, GENTLE, NO_REMINDERS, parseClock, planDay, remindersFor, SERGEANT, sleepCare, sleepWindow, USUAL_SLEEP, type Schedule, type Span } from '../src/lib/shifts.ts';
import { openTestDb } from './helpers.ts';

afterEach(() => setDayTurns(null));

const WEEKDAYS = [0, 1, 2, 3, 4];
/** Late shifts, then nights from Monday 8 June, then days from Monday 22 June. An invented worker. */
const WORK: Schedule['work'] = [
  { from_day: '2026-05-01', start_min: 13 * 60, end_min: 21 * 60, weekdays: WEEKDAYS },
  { from_day: '2026-06-08', start_min: 23 * 60, end_min: 7 * 60, weekdays: WEEKDAYS },
  { from_day: '2026-06-22', start_min: 8 * 60, end_min: 16 * 60, weekdays: WEEKDAYS },
];
const worker: Schedule = { work: WORK, sleep: USUAL_SLEEP };
const text = (s: Span | null) => (s ? `${clock(s.start)}-${clock(s.end)}` : null);

test('a night shift belongs to the day it ends on, with the sleep before it', () => {
  const p = planDay(worker, '2026-06-10');
  assert.deepEqual(p.work.map(text), ['23:00-07:00']);
  assert.equal(p.work[0].start, -60);
  assert.equal(text(p.sleep), '13:45-21:45');
  assert.equal(text(p.next), '13:45-21:45');
  assert.equal(text(p.train), '08:00-11:45');
  assert.equal(p.train?.when, 'after');
  // Bed at 13:45: hard training ends 4 hours before, easy training 2.
  assert.equal(clock(p.hardUntil!), '09:45');
  assert.equal(planDay(worker, '2026-05-13').hardUntil, null);
  assert.equal(clock(p.coffee!), '04:45');
  const early = planDay({ ...worker, sleep: { ...USUAL_SLEEP, nights: 'after' } }, '2026-06-10');
  assert.equal(text(early.sleep), '08:00-16:00');
  assert.equal(early.train?.when, 'before');
  // No trip home: training or bed can start half an hour earlier.
  assert.equal(text(planDay({ ...worker, sleep: { ...USUAL_SLEEP, home_min: 0 } }, '2026-06-10').train), '07:30-11:45');
});

test('bedtime moves later before the first night, and the first night starts with a nap', () => {
  assert.equal(text(planDay(worker, '2026-06-03').sleep), '23:00-07:00');
  assert.deepEqual(['2026-06-06', '2026-06-07', '2026-06-08'].map((d) => text(planDay(worker, d).sleep)), ['00:00-08:00', '01:00-09:00', '02:00-10:00']);
  const first = planDay(worker, '2026-06-09');
  assert.equal(first.change, 'first night');
  assert.equal(first.sleep.nap, true);
  assert.equal(text(first.sleep), '20:15-21:45');
  // Days off between nights stay late.
  assert.equal(planDay(worker, '2026-06-13').change, 'last night');
  assert.equal(text(planDay(worker, '2026-06-13').nap), '08:00-11:00');
  assert.equal(text(planDay(worker, '2026-06-14').sleep), '04:00-12:00');
  // Back to days: work decides when to get up.
  assert.equal(text(planDay(worker, '2026-06-22').sleep), '22:45-06:45');
});

const BLOCKS: Schedule['blocks'] = [
  { id: 1, name: 'Side project', minutes: 240, start_min: null, weekdays: [0, 1, 2, 3, 4, 5, 6], protected: false },
  { id: 2, name: 'Choir', minutes: 60, start_min: 19 * 60, weekdays: [0, 1, 2, 3, 4, 5, 6], protected: true },
];

test('without naps, the last sleep before the first night ends late, and the next one starts soon after work', () => {
  const s: Schedule = { ...worker, sleep: { ...USUAL_SLEEP, naps: false } };
  assert.deepEqual(['2026-06-05', '2026-06-06', '2026-06-07', '2026-06-08'].map((d) => text(planDay(s, d).sleep)), ['01:00-09:00', '03:00-11:00', '05:00-13:00', '07:00-15:00']);
  const before = planDay(s, '2026-06-08');
  assert.equal(before.until, 23 * 60);
  assert.equal(text(before.next), '08:00-17:00');
  assert.equal(planDay(s, '2026-06-09').sleep.start, planDay(s, '2026-06-09').sleep.end);
  // The bed reminder of the evening before the shift would be a whole night early.
  assert.deepEqual(remindersFor(s, { ...NO_REMINDERS, bed: true }, ['2026-06-08'], [], timeOn('2026-06-08', 0)), []);
  assert.equal(text(planDay(s, '2026-06-13').nap), '08:00-14:00');
});

test('protected time keeps its spot, and the rest moves', () => {
  const p = planDay({ ...worker, blocks: BLOCKS }, '2026-05-13');
  assert.deepEqual(p.blocks.map((b) => [b.block.name, text(b.at)]), [['Choir', '21:30-22:30'], ['Side project', '09:30-12:30']]);
  const free = planDay({ ...worker, blocks: BLOCKS }, '2026-05-16');
  assert.equal(text(free.blocks[0].at), '19:00-20:00');
  const list = remindersFor({ ...worker, blocks: BLOCKS }, SERGEANT, ['2026-05-16'], ['2026-05-16'], timeOn('2026-05-16', 0));
  assert.deepEqual(list.find((r) => r.kind === 'block'), { at: timeOn('2026-05-16', 18 * 60 + 55), kind: 'block', name: 'Choir' });
});

test('the plan never overlaps, for many kinds of work', () => {
  const hours = [[0, 480], [180, 720], [300, 840], [540, 1020], [870, 1350], [1080, 120], [1140, 420], [1320, 360], [1410, 450], [1200, 480]];
  for (const [start_min, end_min] of hours) {
    for (const weekdays of [WEEKDAYS, [0, 1, 2, 3, 4, 5, 6], [1, 4], [5, 6]]) {
      for (const nights of ['before', 'after'] as const) {
        for (const bed_min of [21 * 60, 60, 11 * 60]) for (const naps of [true, false]) {
          const s: Schedule = {
            blocks: BLOCKS,
            work: [WORK[0], { from_day: '2026-06-10', start_min, end_min, weekdays }, WORK[2]],
            sleep: { ...USUAL_SLEEP, nights, bed_min, naps },
          };
          for (let day = '2026-06-01'; day < '2026-06-30'; day = addDays(day, 1)) {
            const p = planDay(s, day);
            const name = `${day} ${text({ start: start_min, end: end_min })} ${weekdays} ${nights} ${clock(bed_min)} naps ${naps}`;
            assert.ok(p.sleep.end >= p.sleep.start, `${name}: sleep runs backwards`);
            for (const w of p.work) {
              assert.ok(p.sleep.end <= w.start, `${name}: asleep at work`);
              assert.ok(p.next.start >= w.end, `${name}: in bed before work ends`);
              if (p.train) assert.ok(p.train.end <= w.start || p.train.start >= w.end, `${name}: training at work`);
            }
            if (p.train) assert.ok(p.train.start >= p.sleep.end && p.train.end <= p.next.start, `${name}: training in bed`);
            const placed = p.blocks.flatMap((b) => (b.at ? [b.at] : []));
            const fixed = [p.sleep, ...p.work, p.next, ...(p.nap ? [p.nap] : [])];
            for (const [i, b] of placed.entries()) {
              assert.ok([...fixed, ...placed.slice(i + 1)].every((x) => b.end <= x.start || b.start >= x.end), `${name}: a block overlaps`);
              if (p.train) assert.ok(b.end <= p.train.start || b.start >= p.train.end, `${name}: training in a block`);
            }
            const without = planDay({ ...s, blocks: [] }, day);
            assert.deepEqual([p.sleep, p.next, p.nap], [without.sleep, without.next, without.nap], `${name}: a block changed the sleep`);
            const { from, to } = sleepWindow(s, day);
            assert.ok(from < to, `${name}: empty window`);
          }
        }
      }
    }
  }
});

test('the diary day follows the sleep, and every moment has one day', async () => {
  const db = await openTestDb();
  assert.equal(dayOf(new Date(2026, 5, 10, 1)), '2026-06-10');
  for (const w of WORK) await shiftDb.saveWorkHours(db, w);
  // One waking day of a night worker: up in the evening, shift, training, bed.
  for (const at of [timeOn('2026-06-09', 21.75 * 60), timeOn('2026-06-10', 180), timeOn('2026-06-10', 9 * 60), timeOn('2026-06-10', 13.5 * 60)]) {
    assert.equal(dayOf(at), '2026-06-10', at.toString());
  }
  assert.equal(dayOf(timeOn('2026-06-10', 21.75 * 60)), '2026-06-11');
  // A late shift: a snack at one at night still belongs to the evening.
  assert.equal(dayOf(timeOn('2026-05-13', 60)), '2026-05-12');
  // Hour by hour through both changes, the day never jumps back or skips one.
  let before = dayOf(timeOn('2026-05-25', 0));
  for (let t = 0; t < 45 * 24; t++) {
    const now = dayOf(timeOn('2026-05-25', t * 60));
    assert.ok(now === before || now === addDays(before, 1), `${before} then ${now}`);
    before = now;
  }
});

test('short sleep makes training lighter', () => {
  const nights = (hours: number[]) => hours.map((h, i) => ({ day: addDays('2026-06-03', -i), hours: h }));
  assert.deepEqual(sleepCare(nights([4.5, 8, 8, 8]), '2026-06-03', null).tired, ['short']);
  assert.deepEqual(sleepCare(nights([7, 5.5, 5, 5.5]), '2026-06-03', null).tired, ['week']);
  assert.deepEqual(sleepCare(nights([7, 5.5, 5]), '2026-06-03', null).tired, []);
  assert.deepEqual(sleepCare([], '2026-06-09', worker).tired, ['first night']);
  assert.deepEqual(sleepCare(nights([8, 8]), '2026-06-03', worker), { last: 8, week: null, month: null, tired: [] });
  const options = { place: 'gym' as const, checkIn: null, easyWeek: false, recentRuns: [] };
  assert.equal(buildSession('lower', '2026-06-03', options).light, false);
  assert.equal(buildSession('lower', '2026-06-03', { ...options, tired: true }).light, true);
});

test('a tired day has nothing where a clumsy moment hurts', () => {
  const low = { day: '2026-06-03', energy: 2, sleep_hours: null, pains: {} };
  for (const extra of [{ tired: true, checkIn: null }, { tired: false, checkIn: low }]) {
    for (const place of ['gym', 'home'] as const) {
      for (const easyOn of [[], ['knee'], ['back'], ['ankle'], ['wrist']] as Area[][]) {
        for (const key of Object.keys(SESSIONS) as SessionKey[]) {
          for (let i = 0; i < 14; i++) {
            const { drills } = buildSession(key, addDays('2026-06-01', i), { place, easyWeek: false, recentRuns: [], easyOn, ...extra });
            assert.ok(drills.length > 0, `${key} is empty`);
            for (const d of drills) {
              assert.ok(!ROUGH_WHEN_TIRED.includes(d.id), `${key} has ${d.id}`);
              if (EXERCISES[d.id]?.gear.includes('pool')) assert.match(d.how, /only in a pool with a lifeguard/);
              assert.doesNotMatch(d.how, /In the sea,/);
            }
          }
        }
      }
    }
  }
  // An easy week alone is planned, not tired: the jumps stay.
  const easy = buildSession('speed', '2026-06-03', { place: 'gym', checkIn: null, easyWeek: true, recentRuns: [] });
  assert.ok(easy.drills.some((d) => d.id === 'jumps'));
  assert.deepEqual(safeSwaps([{ to_id: 'hillsprints' }, { to_id: 'goblet' }], true), [{ to_id: 'goblet' }]);
});

test('sore knees get the calm warm-up on a speed day', () => {
  const ids = buildSession('speed', '2026-06-03', { place: 'gym', checkIn: null, easyWeek: false, recentRuns: [], easyOn: ['knee'] }).drills.map((d) => d.id);
  assert.ok(ids.includes('warmup') && !ids.includes('runwarmup'));
});

test('typed sleep wins from the watch', async () => {
  const db = await openTestDb();
  const watch = (day: string, sleep_minutes: number) => saveDeviceDay(db, { day, steps: null, sleep_minutes, resting_bpm: null, sources: [] });
  await watch('2026-06-02', 240);
  await watch('2026-06-03', 240);
  await saveCheckIn(db, { day: '2026-06-02', energy: 7, sleep_hours: 8, pains: {} });
  await saveCheckIn(db, { day: '2026-06-03', energy: 7, sleep_hours: null, pains: {} });
  assert.deepEqual((await shiftDb.listNights(db, '2026-06-01')).map((n) => ({ ...n })), [{ day: '2026-06-02', hours: 8 }, { day: '2026-06-03', hours: 4 }]);
  assert.deepEqual((await loadPlanDay(db, '2026-06-03')).sleep.care.tired, ['short']);
});

test('reminders follow the shift', () => {
  const now = timeOn('2026-06-09', 22 * 60);
  const list = remindersFor(worker, { ...GENTLE, stand_min: 60 }, ['2026-06-10'], [], now);
  assert.equal(list.filter((r) => r.kind === 'stand').length, 7);
  assert.deepEqual(list[0], { at: timeOn('2026-06-10', 0), kind: 'stand' });
  assert.deepEqual(list.at(-1), { at: timeOn('2026-06-10', 13 * 60), kind: 'bed' });
  assert.deepEqual(remindersFor(worker, { ...NO_REMINDERS, stand_min: 30 }, ['2026-06-13', '2026-06-14'], [], timeOn('2026-06-13', 7 * 60)), []);

  // The strict set, on a day with training to do and one without. Nothing rings during any sleep.
  const days = Array.from({ length: 30 }, (_, i) => addDays('2026-06-01', i));
  const strict = remindersFor(worker, SERGEANT, days, ['2026-06-10'], timeOn('2026-06-01', 0));
  assert.deepEqual(strict.filter((r) => r.kind === 'train').map((r) => r.at), [timeOn('2026-06-10', 8 * 60)]);
  for (const day of days) {
    const { sleep, nap } = planDay(worker, day);
    for (const s of nap ? [sleep, nap] : [sleep]) {
      assert.deepEqual(strict.filter((r) => r.at > timeOn(day, s.start) && r.at < timeOn(day, s.end)), [], day);
    }
  }
});

test('work hours survive a backup, and restoring one sets the day again', async () => {
  const db = await openTestDb();
  for (const w of WORK) await shiftDb.saveWorkHours(db, w);
  await shiftDb.saveSleepSettings(db, { need_min: 510, bed_min: 60, ready_min: 60, home_min: 0, nights: 'after', naps: false });
  await shiftDb.saveBlock(db, { id: null, name: 'Course', minutes: 60, start_min: null, weekdays: [1, 3], protected: true });
  await shiftDb.saveReminders(db, { ...SERGEANT, stand_min: 45 });
  const saved = await shiftDb.getSchedule(db);
  const file = await store.exportBackup(db);
  const report = writeReport(await loadReport(db, '2026-06-10'));
  assert.match(report, /Work: 23:00 to 07:00 \(night shift\)/);

  const other = await openTestDb();
  assert.equal(dayOf(timeOn('2026-06-09', 22 * 60)), '2026-06-09');
  await store.restoreBackup(other, store.readBackup(file));
  assert.deepEqual(await shiftDb.getSchedule(other), saved);
  assert.deepEqual(await shiftDb.getReminders(other), { ...SERGEANT, stand_min: 45 });
  assert.equal(dayOf(timeOn('2026-06-09', 22 * 60)), '2026-06-10');
});

test('times can be typed in several ways', () => {
  assert.deepEqual(['22:00', '7', '7.30', '0730', '24:00', '9:7', 'x', ''].map(parseClock), [1320, 420, 450, 450, null, null, null, null]);
});

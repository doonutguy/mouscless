/** Storage for work hours, sleep settings and reminders. */
import { setDayTurns, type Day } from './dates.ts';
import type { Db } from './db.ts';
import { type Block, dayTurn, NO_REMINDERS, sleepCare, USUAL_SLEEP, type Night, type ReminderSettings, type Schedule, type SleepSettings, type WorkHours } from './shifts.ts';

/** Runs on every start, so it doesn't matter which version came before. */
export async function createShiftTables(db: Db) {
  await db.execAsync(`
    -- Times are minutes after midnight. Each row counts until the next one starts.
    CREATE TABLE IF NOT EXISTS work_hours (
      from_day TEXT PRIMARY KEY,
      start_min INTEGER NOT NULL,
      end_min INTEGER NOT NULL,
      weekdays TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sleep_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      need_min INTEGER NOT NULL,
      bed_min INTEGER NOT NULL,
      ready_min INTEGER NOT NULL,
      home_min INTEGER NOT NULL,
      nights TEXT NOT NULL,
      naps INTEGER NOT NULL DEFAULT 1,
      remind_up INTEGER NOT NULL DEFAULT 0,
      remind_train INTEGER NOT NULL DEFAULT 0,
      remind_bed INTEGER NOT NULL DEFAULT 0,
      remind_coffee INTEGER NOT NULL DEFAULT 0,
      remind_blocks INTEGER NOT NULL DEFAULT 0,
      remind_stand_min INTEGER NOT NULL DEFAULT 0,
      remind_strict INTEGER NOT NULL DEFAULT 0
    );
    -- Things that take time on certain days. No start means any time is fine.
    CREATE TABLE IF NOT EXISTS day_blocks (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      minutes INTEGER NOT NULL,
      start_min INTEGER,
      weekdays TEXT NOT NULL,
      protected INTEGER NOT NULL DEFAULT 0
    );
  `);
}

/** For backups. */
export const SHIFT_TABLES = {
  work_hours: ['from_day', 'start_min', 'end_min', 'weekdays'],
  sleep_settings: ['id', 'need_min', 'bed_min', 'ready_min', 'home_min', 'nights', 'naps', 'remind_up', 'remind_train', 'remind_bed', 'remind_coffee', 'remind_blocks', 'remind_stand_min', 'remind_strict'],
  day_blocks: ['id', 'name', 'minutes', 'start_min', 'weekdays', 'protected'],
} as const;

/** Null until it is set up. */
export async function getSchedule(db: Db): Promise<Schedule | null> {
  const [sleep, rows, blocks] = await Promise.all([
    db.getFirstAsync<Omit<SleepSettings, 'naps'> & { naps: number }>('SELECT need_min, bed_min, ready_min, home_min, nights, naps FROM sleep_settings WHERE id = 1', []),
    db.getAllAsync<Omit<WorkHours, 'weekdays'> & { weekdays: string }>('SELECT * FROM work_hours ORDER BY from_day', []),
    db.getAllAsync<Omit<Block, 'weekdays' | 'protected'> & { weekdays: string; protected: number }>('SELECT * FROM day_blocks ORDER BY id', []),
  ]);
  if (!sleep) return null;
  const days = (text: string) => (text ? text.split(',').map(Number) : []);
  return {
    sleep: { ...sleep, naps: !!sleep.naps },
    work: rows.map((r) => ({ ...r, weekdays: days(r.weekdays) })),
    blocks: blocks.map((b) => ({ ...b, weekdays: days(b.weekdays), protected: !!b.protected })),
  };
}

/** Makes "today" follow the work hours. Needed on every start and after every change. */
export async function applySchedule(db: Db) {
  const schedule = await getSchedule(db);
  if (!schedule) return setDayTurns(null);
  const known = new Map<Day, number>();
  setDayTurns((day) => {
    const turn = known.get(day) ?? dayTurn(schedule, day);
    known.set(day, turn);
    return turn;
  });
}

export async function saveSleepSettings(db: Db, s: SleepSettings) {
  await db.runAsync(
    `INSERT INTO sleep_settings (id, need_min, bed_min, ready_min, home_min, nights, naps) VALUES (1, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET need_min = excluded.need_min, bed_min = excluded.bed_min,
     ready_min = excluded.ready_min, home_min = excluded.home_min, nights = excluded.nights, naps = excluded.naps`,
    [s.need_min, s.bed_min, s.ready_min, s.home_min, s.nights, Number(s.naps)],
  );
  await applySchedule(db);
}

export async function saveWorkHours(db: Db, w: WorkHours) {
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT OR REPLACE INTO work_hours (from_day, start_min, end_min, weekdays) VALUES (?, ?, ?, ?)', [
      w.from_day,
      w.start_min,
      w.end_min,
      w.weekdays.join(','),
    ]);
    const { need_min, bed_min, ready_min, home_min, nights } = USUAL_SLEEP;
    await db.runAsync('INSERT OR IGNORE INTO sleep_settings (id, need_min, bed_min, ready_min, home_min, nights) VALUES (1, ?, ?, ?, ?, ?)', [
      need_min,
      bed_min,
      ready_min,
      home_min,
      nights,
    ]);
  });
  await applySchedule(db);
}

export async function deleteWorkHours(db: Db, from_day: Day) {
  await db.runAsync('DELETE FROM work_hours WHERE from_day = ?', [from_day]);
  await applySchedule(db);
}

export async function saveBlock(db: Db, b: Omit<Block, 'id'> & { id: number | null }) {
  await db.runAsync('INSERT OR REPLACE INTO day_blocks (id, name, minutes, start_min, weekdays, protected) VALUES (?, ?, ?, ?, ?, ?)', [
    b.id,
    b.name,
    b.minutes,
    b.start_min,
    b.weekdays.join(','),
    Number(b.protected),
  ]);
}

export async function deleteBlock(db: Db, id: number) {
  await db.runAsync('DELETE FROM day_blocks WHERE id = ?', [id]);
}

/** `remind_stand_min` held minutes up to 0.11. Any number but 0 now means one desk break. */
export async function getReminders(db: Db): Promise<ReminderSettings> {
  const row = await db.getFirstAsync<Record<keyof ReminderSettings, number>>(
    `SELECT remind_up AS up, remind_train AS train, remind_coffee AS coffee, remind_bed AS bed, remind_blocks AS blocks,
     remind_stand_min AS desk, remind_strict AS strict FROM sleep_settings WHERE id = 1`,
    [],
  );
  if (!row) return NO_REMINDERS;
  return { up: !!row.up, train: !!row.train, coffee: !!row.coffee, bed: !!row.bed, blocks: !!row.blocks, desk: !!row.desk, strict: !!row.strict };
}

export async function saveReminders(db: Db, r: ReminderSettings) {
  await db.runAsync(
    `UPDATE sleep_settings SET remind_up = ?, remind_train = ?, remind_coffee = ?, remind_bed = ?, remind_blocks = ?,
     remind_stand_min = ?, remind_strict = ? WHERE id = 1`,
    [Number(r.up), Number(r.train), Number(r.coffee), Number(r.bed), Number(r.blocks), Number(r.desk), Number(r.strict)],
  );
}

/** Hours slept for each day, oldest first. A typed number wins from the watch. */
export function listNights(db: Db, since: Day) {
  return db.getAllAsync<Night>(
    `SELECT day, COALESCE(MAX(typed), MAX(watch)) AS hours FROM (
       SELECT day, sleep_hours AS typed, NULL AS watch FROM checkins
       UNION ALL SELECT day, NULL, sleep_minutes / 60.0 FROM device_days
     ) WHERE day >= ? GROUP BY day HAVING hours IS NOT NULL ORDER BY day`,
    [since],
  );
}

export async function loadSleep(db: Db, day: Day, since: Day) {
  const [schedule, nights] = await Promise.all([getSchedule(db), listNights(db, since)]);
  return { schedule, nights, care: sleepCare(nights, day, schedule) };
}

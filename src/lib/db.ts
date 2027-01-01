import type { Avoid } from './avoid.ts';
import type { Effort, Profile, Training, TrainingKind } from './calories.ts';
import type { EatenDay } from './correction.ts';
import type { Day } from './dates.ts';
import { createDeviceTables, DEVICE_TABLES } from './device-db.ts';
import type { Food, Unit } from './food.ts';
import { addPredator } from './predator-db.ts';
import type { Ingredient } from './ingredients.ts';
import { ADAPT_TABLES, createAdaptTables } from './adapt-db.ts';
import { addSwaps } from './library/swap-db.ts';
import type { Kitchen } from './recipes.ts';
import type { LoggedSet } from './records.ts';
import { createRepeatTable } from './repeat-table.ts';
import { createReportTables } from './report-db.ts';
import { createMusicTables, MUSIC_TABLES } from './run-music.ts';
import { applySchedule, createShiftTables, SHIFT_TABLES } from './shift-db.ts';
import { STARTER_FOODS } from './starter-foods.ts';
import type { WeighIn } from './trend.ts';

type Value = string | number | null;

/** The part of expo-sqlite the app uses. Tests pass Node's SQLite instead. */
export type Db = {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: Value[]): Promise<{ lastInsertRowId: number; changes: number }>;
  getAllAsync<T>(sql: string, params: Value[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params: Value[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
};

/** 4 is the predator training system, 5 is recipes and offline use, 6 is devices, 7 is left and right measurements, 8 is swapped exercises, 9 is climbing and the sports in the plan, 10 is the questions for the daily report, 11 is going easy on sore spots and waiting for a doctor, 12 is work hours and sleep, 13 is foods to avoid, 15 is running music, 16 is the weight of a whole pack, 17 is doing a workout again, 18 is the weekly plan review. */
const SCHEMA_VERSION = 19;

const STARTER_EXERCISES: [name: string, bodyweight: 0 | 1][] = [
  ['Back squat', 0],
  ['Bench press', 0],
  ['Deadlift', 0],
  ['Overhead press', 0],
  ['Barbell row', 0],
  ['Romanian deadlift', 0],
  ['Leg press', 0],
  ['Lat pulldown', 0],
  ['Dumbbell curl', 0],
  ['Pull-up', 1],
  ['Push-up', 1],
  ['Dip', 1],
  ['Bodyweight squat', 1],
  ['Sit-up', 1],
];

export async function migrate(db: Db): Promise<void> {
  // With a write-ahead log, saving is one short append instead of rewriting parts
  // of the file twice. During a run that happens every second. NORMAL can lose the
  // last moments when the phone itself dies, but never damages the diary.
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  const version = row?.user_version ?? 0;
  await db.withTransactionAsync(async () => {
    if (version < 1) await createDiary(db);
    if (version < 2) await createFoodLog(db);
    if (version < 3) await addBarcodes(db);
    if (version < 5) await fixStarterSteak(db);
    // These run on every start, so it doesn't matter which build was here before.
    await addPredator(db);
    await addKitchen(db);
    await createDeviceTables(db);
    await addSides(db);
    await addSwaps(db);
    await addSports(db);
    await createReportTables(db);
    await createMusicTables(db);
    await createShiftTables(db);
    await addAvoided(db);
    await createRepeatTable(db);
    await addPackWeight(db);
    await createAdaptTables(db);
    if (version < SCHEMA_VERSION) await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION};`);
  });
  await applySchedule(db);
}

async function createDiary(db: Db) {
  await db.execAsync(`
    CREATE TABLE profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      birth_year INTEGER NOT NULL,
      sex TEXT NOT NULL CHECK (sex IN ('male', 'female')),
      height_cm REAL NOT NULL,
      movement TEXT NOT NULL CHECK (movement IN ('low', 'medium', 'high')),
      goal TEXT NOT NULL CHECK (goal IN ('lose', 'keep', 'gain'))
    );
    CREATE TABLE exercises (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      bodyweight INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE workouts (
      id INTEGER PRIMARY KEY,
      day TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('gym', 'home')),
      started_at INTEGER NOT NULL,
      minutes REAL,
      effort TEXT CHECK (effort IN ('easy', 'moderate', 'hard'))
    );
    CREATE TABLE sets (
      id INTEGER PRIMARY KEY,
      workout_id INTEGER NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
      exercise_id INTEGER NOT NULL REFERENCES exercises(id),
      weight_kg REAL NOT NULL,
      reps INTEGER NOT NULL,
      logged_at INTEGER NOT NULL
    );
    CREATE INDEX sets_by_workout ON sets(workout_id);
    CREATE TABLE activities (
      id INTEGER PRIMARY KEY,
      day TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('swim', 'run', 'soccer', 'other')),
      minutes REAL NOT NULL,
      effort TEXT NOT NULL CHECK (effort IN ('easy', 'moderate', 'hard')),
      distance_km REAL
    );
    CREATE TABLE measurements (
      day TEXT PRIMARY KEY,
      weight_kg REAL,
      waist_cm REAL,
      chest_cm REAL,
      arm_cm REAL,
      thigh_cm REAL
    );
  `);
  for (const [name, bodyweight] of STARTER_EXERCISES) {
    await db.runAsync('INSERT INTO exercises (name, bodyweight) VALUES (?, ?)', [name, bodyweight]);
  }
}

async function createFoodLog(db: Db) {
  await db.execAsync(`
    CREATE TABLE foods (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      per TEXT NOT NULL CHECK (per IN ('100g', 'portion')),
      kcal REAL NOT NULL,
      protein_g REAL NOT NULL,
      portion_g REAL
    );
    -- Calories are copied in, so fixing a food later doesn't rewrite old days.
    CREATE TABLE food_entries (
      id INTEGER PRIMARY KEY,
      day TEXT NOT NULL,
      food_id INTEGER REFERENCES foods(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      amount REAL NOT NULL,
      unit TEXT NOT NULL CHECK (unit IN ('g', 'portion')),
      kcal REAL NOT NULL,
      protein_g REAL NOT NULL
    );
    CREATE INDEX food_entries_by_day ON food_entries(day);
    CREATE INDEX food_entries_by_food ON food_entries(food_id);
    CREATE TABLE full_days (day TEXT PRIMARY KEY);
  `);
  for (const [name, kcal, protein, piece] of STARTER_FOODS) {
    await db.runAsync("INSERT INTO foods (name, per, kcal, protein_g, portion_g) VALUES (?, '100g', ?, ?, ?)", [
      name,
      kcal,
      protein,
      piece,
    ]);
  }
}

async function addBarcodes(db: Db) {
  await db.execAsync(`
    ALTER TABLE foods ADD COLUMN barcode TEXT;
    CREATE UNIQUE INDEX foods_by_barcode ON foods(barcode);
  `);
}

/** The starter steak had the numbers of a much fattier cut. A changed one is left alone. */
async function fixStarterSteak(db: Db) {
  await db.runAsync('UPDATE foods SET kcal = 183, protein_g = 30.6 WHERE name = ? AND kcal = 257', ['Beef steak, sirloin, cooked']);
}

/** The old single arm and thigh numbers stay as they are, because nobody knows which side they were. */
async function addSides(db: Db) {
  const there = (await db.getAllAsync<{ name: string }>('PRAGMA table_info(measurements)', [])).map((c) => c.name);
  for (const column of SIDED) {
    if (!there.includes(column)) await db.execAsync(`ALTER TABLE measurements ADD COLUMN ${column} REAL;`);
  }
}

/**
 * New sports go in a column of their own. The list of kinds is fixed in the old
 * table, and rebuilding that table would put real diaries at risk.
 */
async function addSports(db: Db) {
  for (const [table, column] of [['activities', 'sport'], ['plan_settings', 'sports'], ['plan_settings', 'easy_on'], ['plan_settings', 'knee_side'], ['plan_settings', 'longest'], ['plan_settings', 'joints_first'], ['plan_settings', 'gear']]) {
    const there = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`, []);
    if (!there.some((c) => c.name === column)) await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column} TEXT;`);
  }
}

async function addAvoided(db: Db) {
  await db.execAsync('CREATE TABLE IF NOT EXISTS avoided (what TEXT PRIMARY KEY);');
  const there = await db.getAllAsync<{ name: string }>('PRAGMA table_info(foods)', []);
  if (!there.some((c) => c.name === 'contains')) await db.execAsync('ALTER TABLE foods ADD COLUMN contains TEXT;');
}

async function addPackWeight(db: Db) {
  const there = await db.getAllAsync<{ name: string }>('PRAGMA table_info(foods)', []);
  if (!there.some((c) => c.name === 'pack_g')) await db.execAsync('ALTER TABLE foods ADD COLUMN pack_g REAL;');
}

async function addKitchen(db: Db) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS kitchen (
      ingredient TEXT PRIMARY KEY,
      state TEXT NOT NULL CHECK (state IN ('have', 'never'))
    );
    -- Scanned without internet, to look up later.
    CREATE TABLE IF NOT EXISTS waiting_barcodes (barcode TEXT PRIMARY KEY);
  `);
}

// Profile

export function getProfile(db: Db) {
  return db.getFirstAsync<Profile>(
    'SELECT birth_year, sex, height_cm, movement, goal FROM profile WHERE id = 1',
    [],
  );
}

export async function saveProfile(db: Db, p: Profile) {
  await db.runAsync(
    `INSERT OR REPLACE INTO profile (id, birth_year, sex, height_cm, movement, goal)
     VALUES (1, ?, ?, ?, ?, ?)`,
    [p.birth_year, p.sex, p.height_cm, p.movement, p.goal],
  );
}

// Exercises and workouts

export type Exercise = { id: number; name: string; bodyweight: number };

/** Most recently used first, then by name. */
export function listExercises(db: Db) {
  return db.getAllAsync<Exercise>(
    `SELECT e.id, e.name, e.bodyweight FROM exercises e
     LEFT JOIN sets s ON s.exercise_id = e.id
     GROUP BY e.id ORDER BY MAX(s.id) IS NULL, MAX(s.id) DESC, e.name`,
    [],
  );
}

/** Returns the existing exercise when the name is already there. */
export async function addExercise(db: Db, name: string, bodyweight: boolean): Promise<Exercise> {
  await db.runAsync('INSERT OR IGNORE INTO exercises (name, bodyweight) VALUES (?, ?)', [
    name.trim(),
    bodyweight ? 1 : 0,
  ]);
  const exercise = await db.getFirstAsync<Exercise>(
    'SELECT id, name, bodyweight FROM exercises WHERE name = ?',
    [name.trim()],
  );
  if (!exercise) throw new Error('The exercise was not saved');
  return exercise;
}

export type Workout = {
  id: number;
  day: Day;
  kind: 'gym' | 'home';
  started_at: number;
  minutes: number | null;
  effort: Effort | null;
};

export async function startWorkout(db: Db, kind: 'gym' | 'home', day: Day, now: number) {
  const result = await db.runAsync('INSERT INTO workouts (day, kind, started_at) VALUES (?, ?, ?)', [
    day,
    kind,
    now,
  ]);
  return result.lastInsertRowId;
}

export function getWorkout(db: Db, id: number) {
  return db.getFirstAsync<Workout>('SELECT * FROM workouts WHERE id = ?', [id]);
}

export function getOpenWorkout(db: Db) {
  return db.getFirstAsync<Workout>(
    'SELECT * FROM workouts WHERE minutes IS NULL ORDER BY id DESC LIMIT 1',
    [],
  );
}

export async function finishWorkout(db: Db, id: number, minutes: number, effort: Effort) {
  await db.runAsync('UPDATE workouts SET minutes = ?, effort = ? WHERE id = ?', [minutes, effort, id]);
}

export async function deleteWorkout(db: Db, id: number) {
  await db.runAsync('DELETE FROM workouts WHERE id = ?', [id]);
}

export type WorkoutSet = LoggedSet & { name: string; logged_at: number; workout_id: number };

/** Every set, oldest first, which is the order PRs are worked out in. */
export function listSets(db: Db) {
  return db.getAllAsync<WorkoutSet>(
    `SELECT s.id, s.workout_id, s.exercise_id, s.weight_kg, s.reps, s.logged_at,
            e.name, e.bodyweight, w.day
     FROM sets s JOIN exercises e ON e.id = s.exercise_id JOIN workouts w ON w.id = s.workout_id
     ORDER BY s.id`,
    [],
  );
}

export async function addSet(
  db: Db,
  set: { workout_id: number; exercise_id: number; weight_kg: number; reps: number },
  now: number,
) {
  const result = await db.runAsync(
    'INSERT INTO sets (workout_id, exercise_id, weight_kg, reps, logged_at) VALUES (?, ?, ?, ?, ?)',
    [set.workout_id, set.exercise_id, set.weight_kg, set.reps, now],
  );
  return result.lastInsertRowId;
}

export async function deleteSet(db: Db, id: number) {
  await db.runAsync('DELETE FROM sets WHERE id = ?', [id]);
}

// Other activities

export type ActivityKind = Exclude<TrainingKind, 'gym' | 'home'>;
export type Activity = {
  id: number;
  day: Day;
  kind: ActivityKind;
  minutes: number;
  effort: Effort;
  distance_km: number | null;
};

export async function addActivity(db: Db, a: Omit<Activity, 'id'>) {
  const result = await db.runAsync(
    'INSERT INTO activities (day, kind, sport, minutes, effort, distance_km) VALUES (?, ?, ?, ?, ?, ?)',
    [a.day, a.kind === 'climb' ? 'other' : a.kind, a.kind === 'climb' ? a.kind : null, a.minutes, a.effort, a.distance_km],
  );
  return result.lastInsertRowId;
}

export async function deleteActivity(db: Db, id: number) {
  await db.runAsync('DELETE FROM activities WHERE id = ?', [id]);
}

export function listActivities(db: Db) {
  return db.getAllAsync<Activity>(
    'SELECT id, day, COALESCE(sport, kind) AS kind, minutes, effort, distance_km FROM activities ORDER BY day, id',
    [],
  );
}

// The diary: workouts and activities together

export type DiaryEntry = {
  source: 'workout' | 'activity';
  id: number;
  day: Day;
  kind: TrainingKind;
  minutes: number | null;
  effort: Effort | null;
  distance_km: number | null;
  set_count: number;
};

const DIARY = `
  SELECT 'workout' AS source, w.id, w.day, w.kind, w.minutes, w.effort, NULL AS distance_km,
         (SELECT COUNT(*) FROM sets s WHERE s.workout_id = w.id) AS set_count
  FROM workouts w
  UNION ALL
  SELECT 'activity', id, day, COALESCE(sport, kind), minutes, effort, distance_km, 0 FROM activities`;

export function listDiary(db: Db, limit: number) {
  return db.getAllAsync<DiaryEntry>(`${DIARY} ORDER BY day DESC, source, id DESC LIMIT ?`, [limit]);
}

export function listDiaryForDay(db: Db, day: Day) {
  return db.getAllAsync<DiaryEntry>(`SELECT * FROM (${DIARY}) WHERE day = ? ORDER BY source, id`, [day]);
}

export function listDiarySince(db: Db, day: Day) {
  return db.getAllAsync<DiaryEntry>(`SELECT * FROM (${DIARY}) WHERE day >= ? ORDER BY day`, [day]);
}

/** Only finished entries count towards calories. */
export function finishedTrainings(entries: DiaryEntry[]): Training[] {
  return entries.flatMap((e) =>
    e.minutes !== null && e.effort !== null
      ? [{ kind: e.kind, minutes: e.minutes, effort: e.effort, distance_km: e.distance_km }]
      : [],
  );
}

// Food

/** Eaten most recently first, then by name. */
export function listFoods(db: Db) {
  return db.getAllAsync<Food>(
    `SELECT f.id, f.name, f.per, f.kcal, f.protein_g, f.portion_g, f.barcode, f.contains, f.pack_g FROM foods f
     LEFT JOIN food_entries e ON e.food_id = f.id
     GROUP BY f.id ORDER BY MAX(e.id) IS NULL, MAX(e.id) DESC, f.name`,
    [],
  );
}

/** Adds a food, or changes it when it has an id. Null when another food has the name. */
export async function saveFood(db: Db, food: Omit<Food, 'id'> & { id?: number }): Promise<Food | null> {
  const name = food.name.trim();
  const other = await db.getFirstAsync<{ id: number }>('SELECT id FROM foods WHERE name = ?', [name]);
  if (other && other.id !== food.id) return null;
  const values = [name, food.per, food.kcal, food.protein_g, food.portion_g, food.barcode, food.contains ?? null, food.pack_g ?? null];
  if (food.id !== undefined) {
    await db.runAsync('UPDATE foods SET name = ?, per = ?, kcal = ?, protein_g = ?, portion_g = ?, barcode = ?, contains = ?, pack_g = ? WHERE id = ?', [
      ...values,
      food.id,
    ]);
    return { ...food, name, id: food.id };
  }
  const result = await db.runAsync(
    'INSERT INTO foods (name, per, kcal, protein_g, portion_g, barcode, contains, pack_g) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    values,
  );
  return { ...food, name, id: result.lastInsertRowId };
}

/** Days it was eaten on keep their entries. */
export async function deleteFood(db: Db, id: number) {
  await db.runAsync('DELETE FROM foods WHERE id = ?', [id]);
}

export type FoodEntry = {
  id: number;
  day: Day;
  food_id: number | null;
  name: string;
  amount: number;
  unit: Unit;
  kcal: number;
  protein_g: number;
};

export function listFoodEntries(db: Db, day: Day) {
  return db.getAllAsync<FoodEntry>('SELECT * FROM food_entries WHERE day = ? ORDER BY id', [day]);
}

/** How much was eaten last time, to fill in the form. */
export function getLastAmount(db: Db, foodId: number) {
  return db.getFirstAsync<{ amount: number; unit: Unit }>(
    'SELECT amount, unit FROM food_entries WHERE food_id = ? ORDER BY id DESC LIMIT 1',
    [foodId],
  );
}

export async function addFoodEntry(db: Db, e: Omit<FoodEntry, 'id'>) {
  await db.runAsync(
    'INSERT INTO food_entries (day, food_id, name, amount, unit, kcal, protein_g) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [e.day, e.food_id, e.name, e.amount, e.unit, e.kcal, e.protein_g],
  );
}

export async function deleteFoodEntry(db: Db, id: number) {
  await db.runAsync('DELETE FROM food_entries WHERE id = ?', [id]);
}

export async function copyFoodEntries(db: Db, from: Day, to: Day) {
  await db.runAsync(
    `INSERT INTO food_entries (day, food_id, name, amount, unit, kcal, protein_g)
     SELECT ?, food_id, name, amount, unit, kcal, protein_g FROM food_entries WHERE day = ? ORDER BY id`,
    [to, from],
  );
}

/** A full day has everything that was eaten. Only full days can correct the calorie target. */
export async function setFullDay(db: Db, day: Day, full: boolean) {
  await db.runAsync(
    full ? 'INSERT OR IGNORE INTO full_days (day) VALUES (?)' : 'DELETE FROM full_days WHERE day = ?',
    [day],
  );
}

export async function isFullDay(db: Db, day: Day) {
  return (await db.getFirstAsync('SELECT day FROM full_days WHERE day = ?', [day])) !== null;
}

/** Calories on each full day. A full day whose food was deleted is left out. */
export function listFullDays(db: Db, since: Day) {
  return db.getAllAsync<EatenDay>(
    `SELECT f.day, SUM(e.kcal) AS kcal FROM full_days f JOIN food_entries e ON e.day = f.day
     WHERE f.day >= ? GROUP BY f.day ORDER BY f.day`,
    [since],
  );
}

export function listFoodSince(db: Db, day: Day) {
  return db.getAllAsync<FoodEntry>('SELECT * FROM food_entries WHERE day >= ? ORDER BY day, id', [day]);
}

// Kitchen

export async function getAvoided(db: Db): Promise<Set<Avoid>> {
  return new Set((await db.getAllAsync<{ what: Avoid }>('SELECT what FROM avoided', [])).map((r) => r.what));
}

export async function setAvoided(db: Db, what: Avoid, avoid: boolean) {
  await db.runAsync(avoid ? 'INSERT OR IGNORE INTO avoided (what) VALUES (?)' : 'DELETE FROM avoided WHERE what = ?', [what]);
}

export type Shelf = 'have' | 'never';

export async function getKitchen(db: Db): Promise<Kitchen> {
  const rows = await db.getAllAsync<{ ingredient: Ingredient; state: Shelf }>('SELECT ingredient, state FROM kitchen', []);
  const pick = (state: Shelf) => new Set(rows.filter((r) => r.state === state).map((r) => r.ingredient));
  return { have: pick('have'), never: pick('never'), avoid: await getAvoided(db) };
}

export async function setIngredient(db: Db, ingredient: Ingredient, state: Shelf | null) {
  if (state) await db.runAsync('INSERT OR REPLACE INTO kitchen (ingredient, state) VALUES (?, ?)', [ingredient, state]);
  else await db.runAsync('DELETE FROM kitchen WHERE ingredient = ?', [ingredient]);
}

// Barcodes scanned without internet

export async function listWaitingBarcodes(db: Db) {
  return (await db.getAllAsync<{ barcode: string }>('SELECT barcode FROM waiting_barcodes', [])).map((r) => r.barcode);
}

export async function addWaitingBarcode(db: Db, barcode: string) {
  await db.runAsync('INSERT OR IGNORE INTO waiting_barcodes (barcode) VALUES (?)', [barcode]);
}

export async function removeWaitingBarcode(db: Db, barcode: string) {
  await db.runAsync('DELETE FROM waiting_barcodes WHERE barcode = ?', [barcode]);
}

// Body measurements

const SIDED = ['arm_left_cm', 'arm_right_cm', 'thigh_left_cm', 'thigh_right_cm', 'calf_left_cm', 'calf_right_cm'] as const;
export const MEASURES = ['weight_kg', 'waist_cm', 'chest_cm', 'arm_cm', 'thigh_cm', ...SIDED] as const;
export type Measure = (typeof MEASURES)[number];
export type Measurement = { day: Day } & Record<Measure, number | null>;

/** Saves one day. Values left empty keep what was saved earlier that day. */
export async function saveMeasurement(db: Db, m: { day: Day } & Partial<Measurement>) {
  await db.runAsync(
    `INSERT INTO measurements (day, ${MEASURES.join(', ')}) VALUES (?, ${MEASURES.map(() => '?').join(', ')})
     ON CONFLICT(day) DO UPDATE SET
     ${MEASURES.map((c) => `${c} = COALESCE(excluded.${c}, ${c})`).join(', ')}`,
    [m.day, ...MEASURES.map((c) => m[c] ?? null)],
  );
}

export async function deleteMeasurement(db: Db, day: Day) {
  await db.runAsync('DELETE FROM measurements WHERE day = ?', [day]);
}

export function listMeasurements(db: Db) {
  return db.getAllAsync<Measurement>('SELECT * FROM measurements ORDER BY day', []);
}

export function listWeighIns(db: Db) {
  return db.getAllAsync<WeighIn>(
    'SELECT day, weight_kg FROM measurements WHERE weight_kg IS NOT NULL ORDER BY day',
    [],
  );
}

// Backup

/** Parents before children, so rows can go back in this order. */
const TABLES = {
  profile: ['id', 'birth_year', 'sex', 'height_cm', 'movement', 'goal'],
  exercises: ['id', 'name', 'bodyweight'],
  workouts: ['id', 'day', 'kind', 'started_at', 'minutes', 'effort'],
  sets: ['id', 'workout_id', 'exercise_id', 'weight_kg', 'reps', 'logged_at'],
  repeats: ['workout_id', 'from_id'],
  activities: ['id', 'day', 'kind', 'minutes', 'effort', 'distance_km', 'sport'],
  measurements: ['day', ...MEASURES],
  foods: ['id', 'name', 'per', 'kcal', 'protein_g', 'portion_g', 'barcode', 'contains', 'pack_g'],
  food_entries: ['id', 'day', 'food_id', 'name', 'amount', 'unit', 'kcal', 'protein_g'],
  full_days: ['day'],
  checkins: ['day', 'energy', 'sleep_hours'],
  pains: ['day', 'area', 'level'],
  body_signs: ['day', 'signs', 'cleared'],
  test_results: ['id', 'day', 'test', 'value'],
  plan_settings: ['id', 'start_day', 'days', 'place', 'sports', 'easy_on', 'knee_side', 'longest', 'joints_first', 'gear'],
  plan_done: ['day', 'session', 'workout_id', 'activity_id'],
  kitchen: ['ingredient', 'state'],
  waiting_barcodes: ['barcode'],
  swaps: ['day', 'session', 'from_id', 'to_id', 'reason'],
  coach_questions: ['day', 'question'],
  avoided: ['what'],
  ...ADAPT_TABLES,
  ...DEVICE_TABLES,
  ...MUSIC_TABLES,
  ...SHIFT_TABLES,
} as const;
type TableName = keyof typeof TABLES;
const TABLE_NAMES = Object.keys(TABLES) as TableName[];
/** Added in version 2. Older backups don't have them. */
const FOOD_TABLES: TableName[] = ['foods', 'food_entries', 'full_days'];
/** Added later. A backup without them restores them empty. */
const NEWER_TABLES: TableName[] = ['checkins', 'pains', 'body_signs', 'test_results', 'plan_settings', 'plan_done', 'kitchen', 'waiting_barcodes', 'swaps', 'coach_questions', 'run_playlists', 'spotify_setup', 'repeats',
  ...(Object.keys(ADAPT_TABLES) as (keyof typeof ADAPT_TABLES)[]),
  ...(Object.keys(DEVICE_TABLES) as (keyof typeof DEVICE_TABLES)[]),
  ...(Object.keys(SHIFT_TABLES) as (keyof typeof SHIFT_TABLES)[])];

type Row = Record<string, Value>;
/** Small settings kept beside the diary, such as which notes were read. */
export type Kept = Record<string, string>;
export type Backup = { app: 'mouscless'; version: number; tables: Record<TableName, Row[]>; kept?: Kept };

/** The phone is still in use while a copy is made. After this many tries, a later moment is better. */
const EXPORT_TRIES = 5;

export async function exportBackup(db: Db, kept?: Kept): Promise<string> {
  const changes = async () => (await db.getFirstAsync<{ n: number }>('SELECT total_changes() AS n', []))?.n;
  for (let i = 0; i < EXPORT_TRIES; i++) {
    const before = await changes();
    const tables = {} as Backup['tables'];
    for (const name of TABLE_NAMES) {
      tables[name] = await db.getAllAsync<Row>(`SELECT ${TABLES[name].join(', ')} FROM ${name}`, []);
    }
    // A set saved halfway would be in the copy without its workout, and such a copy can't be restored.
    if ((await changes()) !== before) continue;
    const backup: Backup = { app: 'mouscless', version: SCHEMA_VERSION, tables, ...(kept ? { kept } : {}) };
    return JSON.stringify(backup);
  }
  throw new Error('The diary is busy right now. Try again in a moment.');
}

export function readBackup(text: string): Backup {
  let data: Partial<Backup> | null;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a Mouscless backup.');
  }
  if (data?.app !== 'mouscless' || typeof data.version !== 'number' || !data.tables) {
    throw new Error('This file is not a Mouscless backup.');
  }
  if (data.version > SCHEMA_VERSION) {
    throw new Error('This backup was made by a newer version of the app. Update the app first.');
  }
  if (data.version < 2) {
    for (const name of FOOD_TABLES) data.tables[name] = [];
    data.tables.foods = STARTER_FOODS.map(([name, kcal, protein_g, portion_g], i) => ({
      id: i + 1,
      name,
      per: '100g',
      kcal,
      protein_g,
      portion_g,
      barcode: null,
    }));
  }
  // A file with none of the old tables is still refused below.
  for (const name of NEWER_TABLES) data.tables[name] ??= [];
  // A backup from before this setting must not bring avoided foods back, so the
  // table stays missing and restoring leaves the setting alone.
  if (!TABLE_NAMES.every((name) => (name === 'avoided' && !data.tables?.[name]) || Array.isArray(data.tables?.[name]))) {
    throw new Error('This file is not a Mouscless backup.');
  }
  // Extras. A copy with damaged ones is still a good diary.
  const kept = data.kept && typeof data.kept === 'object' ? Object.entries(data.kept).filter(([, v]) => typeof v === 'string') : null;
  if (kept) data.kept = Object.fromEntries(kept);
  else delete data.kept;
  return data as Backup;
}

/** Replaces everything the backup knows about. If any row is bad, nothing changes. */
export async function restoreBackup(db: Db, backup: Backup): Promise<void> {
  await db.withTransactionAsync(async () => {
    const names = TABLE_NAMES.filter((name) => backup.tables[name]);
    for (const name of [...names].reverse()) await db.runAsync(`DELETE FROM ${name}`, []);
    for (const name of names) {
      const columns = TABLES[name];
      const sql = `INSERT INTO ${name} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`;
      for (const row of backup.tables[name]) {
        await db.runAsync(sql, columns.map((c) => row[c] ?? null));
      }
    }
  });
  await applySchedule(db);
}

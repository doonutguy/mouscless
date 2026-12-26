PRAGMA foreign_keys = OFF;
BEGIN TRANSACTION;
CREATE TABLE activities (
        id INTEGER PRIMARY KEY,
        day TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('swim', 'run', 'soccer', 'other')),
        minutes REAL NOT NULL,
        effort TEXT NOT NULL CHECK (effort IN ('easy', 'moderate', 'hard')),
        distance_km REAL
      );
INSERT INTO "activities" VALUES(1,'2026-12-25','run',30.0,'easy',5.0);
INSERT INTO "activities" VALUES(2,'2026-12-25','soccer',90.0,'hard',NULL);
CREATE TABLE exercises (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL UNIQUE COLLATE NOCASE,
        bodyweight INTEGER NOT NULL DEFAULT 0
      );
INSERT INTO "exercises" VALUES(1,'Back squat',0);
INSERT INTO "exercises" VALUES(2,'Bench press',0);
INSERT INTO "exercises" VALUES(3,'Deadlift',0);
INSERT INTO "exercises" VALUES(4,'Overhead press',0);
INSERT INTO "exercises" VALUES(5,'Barbell row',0);
INSERT INTO "exercises" VALUES(6,'Romanian deadlift',0);
INSERT INTO "exercises" VALUES(7,'Leg press',0);
INSERT INTO "exercises" VALUES(8,'Lat pulldown',0);
INSERT INTO "exercises" VALUES(9,'Dumbbell curl',0);
INSERT INTO "exercises" VALUES(10,'Pull-up',1);
INSERT INTO "exercises" VALUES(11,'Push-up',1);
INSERT INTO "exercises" VALUES(12,'Dip',1);
INSERT INTO "exercises" VALUES(13,'Bodyweight squat',1);
INSERT INTO "exercises" VALUES(14,'Sit-up',1);
INSERT INTO "exercises" VALUES(15,'Zercher squat',0);
CREATE TABLE measurements (
        day TEXT PRIMARY KEY,
        weight_kg REAL,
        waist_cm REAL,
        chest_cm REAL,
        arm_cm REAL,
        thigh_cm REAL
      );
INSERT INTO "measurements" VALUES('2026-12-20',80.4,84.0,NULL,NULL,NULL);
INSERT INTO "measurements" VALUES('2026-12-25',80.9,84.0,NULL,NULL,NULL);
CREATE TABLE profile (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        birth_year INTEGER NOT NULL,
        sex TEXT NOT NULL CHECK (sex IN ('male', 'female')),
        height_cm REAL NOT NULL,
        movement TEXT NOT NULL CHECK (movement IN ('low', 'medium', 'high')),
        goal TEXT NOT NULL CHECK (goal IN ('lose', 'keep', 'gain'))
      );
INSERT INTO "profile" VALUES(1,1998,'male',180.0,'low','gain');
CREATE TABLE sets (
        id INTEGER PRIMARY KEY,
        workout_id INTEGER NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
        exercise_id INTEGER NOT NULL REFERENCES exercises(id),
        weight_kg REAL NOT NULL,
        reps INTEGER NOT NULL,
        logged_at INTEGER NOT NULL
      );
INSERT INTO "sets" VALUES(1,1,1,100.0,5,1782300100000);
INSERT INTO "sets" VALUES(2,1,15,62.5,8,1782300200000);
INSERT INTO "sets" VALUES(3,2,15,40.0,12,1782390100000);
CREATE TABLE workouts (
        id INTEGER PRIMARY KEY,
        day TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('gym', 'home')),
        started_at INTEGER NOT NULL,
        minutes REAL,
        effort TEXT CHECK (effort IN ('easy', 'moderate', 'hard'))
      );
INSERT INTO "workouts" VALUES(1,'2026-12-24','gym',1782300000000,55.0,'hard');
INSERT INTO "workouts" VALUES(2,'2026-12-25','home',1782390000000,NULL,NULL);
CREATE INDEX sets_by_workout ON sets(workout_id);
COMMIT;
PRAGMA user_version = 1;

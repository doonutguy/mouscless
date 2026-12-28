PRAGMA foreign_keys = OFF;
BEGIN TRANSACTION;
CREATE TABLE activities (
      id INTEGER PRIMARY KEY,
      day TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('swim', 'run', 'soccer', 'other')),
      minutes REAL NOT NULL,
      effort TEXT NOT NULL CHECK (effort IN ('easy', 'moderate', 'hard')),
      distance_km REAL
    , sport TEXT);
INSERT INTO "activities" VALUES(1,'2026-12-25','run',30.0,'easy',5.0,NULL);
INSERT INTO "activities" VALUES(2,'2026-12-25','other',90.0,'hard',NULL,'climb');
CREATE TABLE avoided (what TEXT PRIMARY KEY);
INSERT INTO "avoided" VALUES('pork');
CREATE TABLE body_signs (
      day TEXT PRIMARY KEY,
      signs TEXT NOT NULL,
      cleared TEXT
    );
INSERT INTO "body_signs" VALUES('2026-12-20','',NULL);
CREATE TABLE checkins (
      day TEXT PRIMARY KEY,
      energy INTEGER NOT NULL CHECK (energy BETWEEN 0 AND 10),
      sleep_hours REAL
    );
INSERT INTO "checkins" VALUES('2026-12-25',7,7.5);
CREATE TABLE coach_questions (day TEXT PRIMARY KEY, question TEXT NOT NULL);
INSERT INTO "coach_questions" VALUES('2026-12-25','How do I run faster?');
CREATE TABLE day_blocks (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      minutes INTEGER NOT NULL,
      start_min INTEGER,
      weekdays TEXT NOT NULL,
      protected INTEGER NOT NULL DEFAULT 0
    );
INSERT INTO "day_blocks" VALUES(1,'Course',45,1200,'1,3',1);
CREATE TABLE device_days (
      day TEXT PRIMARY KEY,
      steps INTEGER,
      sleep_minutes REAL,
      resting_bpm REAL,
      -- Which apps the readings came from, as a JSON list of Android package names.
      sources TEXT NOT NULL
    );
INSERT INTO "device_days" VALUES('2026-12-25',9000,450.0,58.0,'["com.xiaomi.wearable"]');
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
INSERT INTO "food_entries" VALUES(1,'2026-12-25',5,'Beef steak, sirloin, cooked',200.0,'g',514.0,50.0);
CREATE TABLE foods (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      per TEXT NOT NULL CHECK (per IN ('100g', 'portion')),
      kcal REAL NOT NULL,
      protein_g REAL NOT NULL,
      portion_g REAL
    , barcode TEXT, contains TEXT, pack_g REAL);
INSERT INTO "foods" VALUES(1,'Chicken breast, cooked','100g',165.0,31.0,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(2,'Chicken thigh, cooked','100g',179.0,24.8,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(3,'Turkey breast, cooked','100g',136.0,29.5,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(4,'Beef mince, 20% fat, cooked','100g',272.0,27.0,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(5,'Beef steak, sirloin, cooked','100g',183.0,30.6,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(6,'Lamb mince, cooked','100g',283.0,24.8,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(7,'Salmon, cooked','100g',206.0,22.1,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(8,'Cod, cooked','100g',105.0,22.8,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(9,'Tuna, canned in water','100g',86.0,19.4,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(10,'Tuna, canned in oil','100g',198.0,29.1,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(11,'Sardines, canned in oil','100g',208.0,24.6,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(12,'Shrimp, cooked','100g',99.0,24.0,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(13,'Egg, boiled','100g',155.0,12.6,50.0,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(14,'Egg, fried','100g',196.0,13.6,46.0,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(15,'Egg white','100g',52.0,10.9,33.0,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(16,'Milk, whole','100g',61.0,3.2,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(17,'Milk, skimmed','100g',34.0,3.4,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(18,'Greek yogurt, fat free','100g',59.0,10.2,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(19,'Greek yogurt, whole milk','100g',97.0,9.0,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(20,'Yogurt, plain','100g',61.0,3.5,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(21,'Cottage cheese','100g',98.0,11.1,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(22,'Cheddar','100g',403.0,22.9,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(23,'Mozzarella','100g',299.0,22.2,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(24,'Feta','100g',265.0,14.2,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(25,'White rice, cooked','100g',130.0,2.7,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(26,'Brown rice, cooked','100g',123.0,2.7,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(27,'Pasta, cooked','100g',158.0,5.8,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(28,'Couscous, cooked','100g',112.0,3.8,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(29,'Bulgur, cooked','100g',83.0,3.1,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(30,'Quinoa, cooked','100g',120.0,4.4,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(31,'Oats, dry','100g',379.0,13.2,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(32,'White bread','100g',266.0,8.9,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(33,'Wholemeal bread','100g',252.0,12.5,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(34,'Pita bread','100g',275.0,9.1,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(35,'Flour tortilla','100g',306.0,8.2,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(36,'Potato, boiled','100g',87.0,1.9,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(37,'Potato, baked','100g',93.0,2.5,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(38,'Sweet potato, baked','100g',90.0,2.0,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(39,'French fries','100g',312.0,3.4,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(40,'Lentils, cooked','100g',116.0,9.0,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(41,'Chickpeas, canned','100g',139.0,7.1,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(42,'Black beans, cooked','100g',132.0,8.9,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(43,'Kidney beans, cooked','100g',127.0,8.7,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(44,'Hummus','100g',237.0,7.8,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(45,'Falafel','100g',333.0,13.3,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(46,'Tofu, firm','100g',144.0,17.3,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(47,'Almonds','100g',579.0,21.2,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(48,'Walnuts','100g',654.0,15.2,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(49,'Cashews','100g',553.0,18.2,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(50,'Peanuts, roasted','100g',587.0,24.4,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(51,'Peanut butter','100g',598.0,22.2,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(52,'Olive oil','100g',884.0,0.0,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(53,'Butter','100g',717.0,0.9,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(54,'Mayonnaise','100g',680.0,1.0,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(55,'Honey','100g',304.0,0.3,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(56,'Sugar','100g',387.0,0.0,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(57,'Jam','100g',278.0,0.4,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(58,'Banana','100g',89.0,1.1,118.0,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(59,'Apple','100g',52.0,0.3,182.0,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(60,'Blueberries','100g',57.0,0.7,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(61,'Grapes','100g',69.0,0.7,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(62,'Dates','100g',277.0,1.8,24.0,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(63,'Avocado','100g',160.0,2.0,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(64,'Tomato','100g',18.0,0.9,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(65,'Cucumber','100g',15.0,0.7,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(66,'Carrot','100g',41.0,0.9,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(67,'Onion','100g',40.0,1.1,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(68,'Broccoli, cooked','100g',35.0,2.4,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(69,'Spinach','100g',23.0,2.9,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(70,'Red pepper','100g',26.0,1.0,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(71,'Lettuce','100g',15.0,1.4,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(72,'Mushrooms','100g',22.0,3.1,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(73,'Dark chocolate','100g',598.0,7.8,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(74,'Potato crisps','100g',560.0,6.7,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(75,'Vanilla ice cream','100g',207.0,3.5,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(76,'Cheese pizza','100g',268.0,10.4,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(77,'Hamburger','100g',263.0,13.3,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(78,'Croissant','100g',406.0,8.2,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(79,'Whey protein powder','100g',352.0,78.1,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(80,'Orange juice','100g',49.0,0.7,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(81,'Cola','100g',42.0,0.0,NULL,NULL,NULL,NULL);
INSERT INTO "foods" VALUES(82,'Mars','100g',450.0,4.0,NULL,'5000159407236','nuts?',51.0);
CREATE TABLE found_sessions (
      uid TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      minutes REAL NOT NULL,
      distance_km REAL,
      avg_bpm REAL,
      source TEXT NOT NULL,
      state TEXT NOT NULL CHECK (state IN ('new', 'added', 'skipped'))
    );
CREATE TABLE full_days (day TEXT PRIMARY KEY);
INSERT INTO "full_days" VALUES('2026-12-25');
CREATE TABLE heart_minutes (
      minute INTEGER PRIMARY KEY,
      total INTEGER NOT NULL,
      readings INTEGER NOT NULL,
      highest INTEGER NOT NULL
    );
INSERT INTO "heart_minutes" VALUES(29706500,120,1,120);
CREATE TABLE kitchen (
      ingredient TEXT PRIMARY KEY,
      state TEXT NOT NULL CHECK (state IN ('have', 'never'))
    );
INSERT INTO "kitchen" VALUES('chicken','have');
CREATE TABLE measurements (
      day TEXT PRIMARY KEY,
      weight_kg REAL,
      waist_cm REAL,
      chest_cm REAL,
      arm_cm REAL,
      thigh_cm REAL
    , arm_left_cm REAL, arm_right_cm REAL, thigh_left_cm REAL, thigh_right_cm REAL, calf_left_cm REAL, calf_right_cm REAL);
INSERT INTO "measurements" VALUES('2026-12-20',80.4,84.0,NULL,NULL,NULL,35.5,36.0,NULL,NULL,NULL,NULL);
INSERT INTO "measurements" VALUES('2026-12-25',80.9,84.0,NULL,NULL,NULL,35.5,36.0,NULL,NULL,NULL,NULL);
CREATE TABLE pains (
      day TEXT NOT NULL REFERENCES checkins(day) ON DELETE CASCADE,
      area TEXT NOT NULL,
      level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 10),
      PRIMARY KEY (day, area)
    );
INSERT INTO "pains" VALUES('2026-12-25','neck',3);
CREATE TABLE plan_changes (
      week TEXT NOT NULL,
      kind TEXT NOT NULL,
      what TEXT NOT NULL,
      to_id TEXT,
      until TEXT,
      seen REAL NOT NULL,
      state TEXT NOT NULL,
      PRIMARY KEY (week, kind, what)
    );
INSERT INTO "plan_changes" VALUES('2026-12-21','swap','pullup','row','2027-01-18',3.0,'on');
CREATE TABLE plan_done (
      day TEXT NOT NULL,
      session TEXT NOT NULL,
      workout_id INTEGER REFERENCES workouts(id) ON DELETE CASCADE,
      activity_id INTEGER REFERENCES activities(id) ON DELETE CASCADE,
      PRIMARY KEY (day, session)
    );
INSERT INTO "plan_done" VALUES('2026-12-24','strength',1,NULL);
CREATE TABLE plan_reviews (
      week TEXT PRIMARY KEY,
      opened INTEGER NOT NULL DEFAULT 0
    );
INSERT INTO "plan_reviews" VALUES('2026-12-21',1);
CREATE TABLE plan_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      start_day TEXT NOT NULL,
      days INTEGER NOT NULL,
      place TEXT NOT NULL
    , sports TEXT, easy_on TEXT, knee_side TEXT, longest TEXT, joints_first TEXT);
INSERT INTO "plan_settings" VALUES(1,'2026-12-25',4,'gym','run,climb','knee,wrist','left','60','1');
CREATE TABLE profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      birth_year INTEGER NOT NULL,
      sex TEXT NOT NULL CHECK (sex IN ('male', 'female')),
      height_cm REAL NOT NULL,
      movement TEXT NOT NULL CHECK (movement IN ('low', 'medium', 'high')),
      goal TEXT NOT NULL CHECK (goal IN ('lose', 'keep', 'gain'))
    );
INSERT INTO "profile" VALUES(1,1998,'male',180.0,'low','gain');
CREATE TABLE repeats (
      workout_id INTEGER PRIMARY KEY REFERENCES workouts(id) ON DELETE CASCADE,
      from_id INTEGER NOT NULL REFERENCES workouts(id) ON DELETE CASCADE
    );
INSERT INTO "repeats" VALUES(2,1);
CREATE TABLE run_playlists (level TEXT PRIMARY KEY CHECK (level IN ('easy', 'steady', 'fast')), link TEXT NOT NULL);
INSERT INTO "run_playlists" VALUES('easy','https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M');
CREATE TABLE seen_weights (uid TEXT PRIMARY KEY);
CREATE TABLE sensors (id TEXT PRIMARY KEY, name TEXT NOT NULL);
INSERT INTO "sensors" VALUES('AA:BB','Strap');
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
CREATE TABLE sleep_settings (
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
INSERT INTO "sleep_settings" VALUES(1,480,1380,60,30,'after',0,0,0,0,0,0,0,0);
CREATE TABLE spotify_setup (id INTEGER PRIMARY KEY CHECK (id = 1), client_id TEXT NOT NULL);
INSERT INTO "spotify_setup" VALUES(1,'0123456789abcdef0123456789abcdef');
CREATE TABLE swaps (
      day TEXT NOT NULL,
      session TEXT NOT NULL,
      from_id TEXT NOT NULL,
      to_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      PRIMARY KEY (day, session, from_id)
    );
INSERT INTO "swaps" VALUES('2026-12-25','calis','pullup','row','sore');
CREATE TABLE test_results (
      id INTEGER PRIMARY KEY,
      day TEXT NOT NULL,
      test TEXT NOT NULL,
      value REAL NOT NULL
    );
INSERT INTO "test_results" VALUES(1,'2026-12-25','plank',90.0);
CREATE TABLE track_points (
      track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
      at INTEGER NOT NULL,
      segment INTEGER NOT NULL,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      accuracy REAL,
      speed REAL,
      PRIMARY KEY (track_id, at)
    );
CREATE TABLE tracks (
      id INTEGER PRIMARY KEY,
      kind TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      -- Time before the last pause, and when it last went on. Null while paused.
      active_ms INTEGER NOT NULL DEFAULT 0,
      resumed_at INTEGER,
      segment INTEGER NOT NULL DEFAULT 0,
      -- Filled in when the track is saved.
      activity_id INTEGER UNIQUE REFERENCES activities(id) ON DELETE CASCADE,
      ended_at INTEGER,
      top_kmh REAL,
      splits TEXT,
      route TEXT
    );
INSERT INTO "tracks" VALUES(1,'run',1782380000000,0,NULL,0,1,1782381800000,21.5,'[]','[]');
CREATE TABLE waiting_barcodes (barcode TEXT PRIMARY KEY);
INSERT INTO "waiting_barcodes" VALUES('3017620422003');
CREATE TABLE work_hours (
      from_day TEXT PRIMARY KEY,
      start_min INTEGER NOT NULL,
      end_min INTEGER NOT NULL,
      weekdays TEXT NOT NULL
    );
INSERT INTO "work_hours" VALUES('2026-12-01',540,1020,'0,1,2,3,4');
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
CREATE INDEX food_entries_by_day ON food_entries(day);
CREATE INDEX food_entries_by_food ON food_entries(food_id);
CREATE UNIQUE INDEX foods_by_barcode ON foods(barcode);
COMMIT;
PRAGMA user_version = 18;

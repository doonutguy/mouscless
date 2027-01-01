/**
 * The how-to notes. Each one shows once, at the top of the screens it names,
 * and stays readable in the guide. Keep them short: what it is, a comparison
 * from everyday life, and where to tap.
 *
 * Words in “these quotes” are names on real buttons and headings. A test looks
 * them up in the screens, so a renamed button can't leave a wrong note behind.
 */

/** Features that may not be in this build yet. See plugins/built-features.js. */
export type Feature = 'sleep' | 'signs' | 'gentle' | 'avoid' | 'gpsready' | 'scale';

export const GROUPS = ['The start', 'Training', 'Scores', 'Pain and recovery', 'Food', 'Body', 'Sleep and work', 'Devices', 'Coach', 'Study', 'Your data'] as const;
export type Group = (typeof GROUPS)[number];

export type Note = {
  id: string;
  group: Group;
  title: string;
  /** What it is and what it is like. */
  text: string;
  /** What to do, one tap per line. */
  steps: string[];
  /** Route names that show it, in the order of this file. None: only in the guide. */
  screens: string[];
  /** Where the guide's button goes. Left out for screens that need something picked first. */
  open?: string;
  needs?: Feature;
};

export const NOTES: Note[] = [
  // The start
  {
    id: 'today', group: 'The start', title: 'Today is your dashboard', screens: ['index'], open: '/',
    text: 'Like the dashboard of a car: one look tells you how much fuel is left and what comes next. A bright dot above a day means you trained.',
    steps: ['Start with “Check in”, then do the session next to it.', 'Tap any tile to see more about it.'],
  },
  {
    id: 'map', group: 'The start', title: 'Your performance map', screens: ['index'], open: '/',
    text: 'Think of a player card in a soccer game: six sides, and a bigger shape is a fitter you. A ? is a side you have not tested yet, not a zero.',
    steps: ['On Today, swipe the calories sideways, or tap “Performance” above them.', 'Tap the map to see and test what is behind it.', 'The dashed line is you 30 days ago.'],
  },
  {
    id: 'offline', group: 'The start', title: 'What works without internet', screens: [],
    text: 'Nearly everything. The app is like a notebook in your pocket, not a phone call. Your diary, the plan, the exercise library, recipes, the coach and GPS all live on the phone.',
    steps: ['Internet is only needed to look up a barcode and to get a new version.', 'Claude needs it too, but you can write your question first and send it later.'],
  },

  // Training
  {
    id: 'train', group: 'Training', title: 'All training starts here', screens: ['train'], open: '/train',
    text: 'This is your locker room. Pick what you are about to do, or write down what you already did.',
    steps: ['Weights: “Start gym” or “Start home”.', 'Everything else: tap the sport.', 'No idea what to do? Follow “Today’s plan”.'],
  },
  {
    id: 'plan', group: 'Training', title: 'How your plan works', screens: ['plan'], open: '/plan',
    text: 'A farmer doesn’t work every field at once. Your plan gives 4 weeks to strength, 4 to speed and jumps, and 4 to heart and lungs, and the other two only get watered. Then it starts again.',
    steps: ['First come a few health questions, like the check before a flight.', 'Every fourth week is easy, so you shake off tiredness. Look ahead with “Week after”.', 'Life changed? Tap “Change my plan”.'],
  },
  {
    id: 'homegear', group: 'Training', title: 'Training at home', screens: ['plan'], open: '/plan',
    text: 'Like cooking with what is in the fridge. Tell me what you have at home, even nothing, and the plan makes every strength day from that. A backpack full of books is your first dumbbell.',
    steps: ['Tap “Change my plan” and pick “Home”.', 'Tick what you have. Bought something new? Tick it the same day.', 'Tick “Bars in a park nearby” and Calisthenics day goes there.'],
  },
  {
    id: 'review', group: 'Training', title: 'A plan that adapts', screens: ['review'], open: '/review',
    text: 'Like a tailor who takes in your suit while you get fitter. Once a week I look at your workouts, swaps, pain and energy, and change the plan in small steps.',
    steps: ['Swapping an exercise? Tap the honest reason. “Too hard” builds you up, “It hurts” goes gentler.', 'Don’t like a change? Tap “Undo this change”.', 'Check in most days, or I am guessing.'],
  },
  {
    id: 'progress', group: 'Training', title: 'Your days as a wall of lights', screens: ['progress'], open: '/progress',
    text: 'Each square is one day, and a column is a week. A day you trained lights up, and more minutes shine brighter. A small dot is a rest day of your plan. There is no streak to lose: a garden doesn’t die from one day without water.',
    steps: ['Tap a square to see what you did that day.', 'Pick “3 months”, “6 months” or “1 year” at the top. All the graphs follow.', 'You also get here from “My progress” on Train.'],
  },
  {
    id: 'gentle', group: 'Training', title: 'Go easy on a sore spot', screens: ['plan'], open: '/plan', needs: 'gentle',
    text: 'Like taking the smooth road because one tire is weak: you still get there. Tick a spot that hurts often, and the plan picks kinder exercises for it every day.',
    steps: ['Tap “Change my plan”, then look for “Go easy on”.', 'Tick “Joints that don’t hurt” to double the daily joint work.', 'This is not a treatment. Pain that stays needs a doctor or physio.'],
  },
  {
    id: 'session', group: 'Training', title: 'A session that adapts', screens: ['session/[key]'],
    text: 'Like a good waiter, it asks how you are before it serves. Tired? You get less. Something hurts? Exercises that load it are left out.',
    steps: ['Tap an exercise to see how to do it.', 'Can’t do one? Tap “Swap”.', 'Trained on your own today? 15 minutes or more of a matching sport ticks it off.'],
  },
  {
    id: 'armor', group: 'Training', title: 'Daily armor', screens: [], open: '/session/armor',
    text: 'A few minutes for neck, back and joints. It is like brushing your teeth: one day does almost nothing, a hundred days do a lot.',
    steps: ['You find it under “Today’s plan” on Train.', 'Tap “Mark as done” when you finish.'],
  },
  {
    id: 'workout', group: 'Training', title: 'Write down each set', screens: ['workout/[id]'],
    text: 'A set is one round without stopping, and reps are how often you did the move. The app fills in your last numbers, like a friend who remembers.',
    steps: ['Do the set, fix the numbers, tap “Save set”. The rest clock starts by itself.', 'Tap “Ring when rest is over” once. Then you can lock the phone, and save the next set from the notification.', 'All done? Tap “Finish”. Forgot it? The app closes it for you.'],
  },
  {
    id: 'quick', group: 'Training', title: 'One line for a whole training', screens: ['quick'], open: '/quick',
    text: 'Like telling a friend what you did, while the friend writes it down. It works without internet, and it never makes up a number you didn’t say.',
    steps: ['On Train, tap “Say or type what you did”.', 'Look at “What I understood” before you save.', 'Say “yesterday” and it goes to yesterday.'],
  },
  {
    id: 'follow', group: 'Training', title: 'A routine that plays itself', screens: ['follow/[key]'],
    text: 'Like a video lesson, but made from your own list for today. The phone counts and talks, you only move.',
    steps: ['Open a loosening-up routine and tap “Play it”.', 'Lay the phone down. “Say it out loud” switches the voice on or off.', 'At the end it ticks the routine off by itself.'],
  },
  {
    id: 'muscles', group: 'Training', title: 'Which muscles got their share', screens: ['records'], open: '/records',
    text: 'Like watering plants: the bright ones had enough this week, the dark ones are still dry. It is about sets, not about how sore or rested you are.',
    steps: ['Look at “Muscles, last 7 days” on Records.', 'Dark for weeks? Pick an exercise for it next time.'],
  },
  {
    id: 'activity', group: 'Training', title: 'Log a sport', screens: ['activity'],
    text: 'Time and effort are enough. Your body burns more when you train, like a car on a hill, so your calories for that day go up by themselves.',
    steps: ['Medium means you can still talk, but not sing.', 'Outdoors? “Track with GPS” measures it for you.'],
  },
  {
    id: 'gps', group: 'Training', title: 'Track with GPS', screens: ['track'], open: '/track',
    text: 'Your phone listens to satellites, like a sailor looking at the stars. It draws your route and measures distance, pace and top speed, without internet.',
    steps: ['Go outside, tap “Start” and put the phone away. You can lock the screen, and wake it up for your numbers.', 'Pace is minutes per kilometre, so a lower number is faster.', 'Tap “Pause or finish” to stop and save.'],
  },
  {
    id: 'gpsready', group: 'Training', title: 'Give GPS a moment', screens: ['track'], open: '/track', needs: 'gpsready',
    text: 'GPS is like your eyes in a dark room: it needs a moment before it sees well. Start too soon and the first metres can go missing.',
    steps: ['Stand under open sky and wait for “GPS is ready”.', 'Then tap “Start”.'],
  },
  {
    id: 'music', group: 'Training', title: 'Music that follows your speed', screens: ['music'], open: '/music',
    text: 'The app is a DJ with three crates of records: easy, steady and fast. You fill each crate with one Spotify playlist. It can’t hear how fast a song is, so choose well.',
    steps: ['Copy a playlist link in Spotify, then tap “Paste link” here.', 'Before a run, tap “Easy”, “Steady” or “Fast” to start the music.', 'With Spotify Premium, “Let Spotify switch by itself” changes it while you run.'],
  },
  {
    id: 'records', group: 'Training', title: 'Your records', screens: ['records'], open: '/records',
    text: 'PR means personal record: you beat the old you. It is the pencil mark on the door frame that shows how much you grew. The app finds them for you.',
    steps: ['A PR is more weight, more reps, or a stronger set.', '“Could lift once (guess)” is worked out from your sets. You don’t have to try it.', 'The first set of an exercise is the starting line, not a PR.'],
  },
  {
    id: 'library', group: 'Training', title: 'The exercise library', screens: ['library'], open: '/library',
    text: 'An encyclopedia of moves that lives on your phone. Every page has the steps and the usual mistakes, and a 3D film that lights up the muscles at work.',
    steps: ['Search a name or a body part, like “knee”.', 'Tap a sport to see only that one.'],
  },
  {
    id: 'exercise', group: 'Training', title: 'Reading an exercise page', screens: ['exercise/[id]'],
    text: 'Read it like a recipe: first the steps, then what usually goes wrong, then how much. The end of the page is a ladder, with easier and harder versions.',
    steps: ['“3 × 8” means 3 rounds of 8.', 'In a 3D film, lime muscles do the main work and orange ones help.', 'Too hard today? Tap “Can’t do it? Swap it”.'],
  },
  {
    id: 'swap', group: 'Training', title: 'Swap an exercise', screens: ['swap/[id]'],
    text: 'No milk for the pancakes? Use yoghurt. A swap trains nearly the same thing in another way, so a bad day doesn’t become a lost day.',
    steps: ['Say what is wrong: too hard, tired, it hurts, or no equipment.', 'In a session, tap “Use this” on the one you like.', 'Changed your mind? “Undo swaps” is in the session.'],
  },

  // Scores
  {
    id: 'predator', group: 'Scores', title: 'The predator score', screens: ['predator'], open: '/predator',
    text: 'A school report with 12 subjects, from strength to energy, each from 0 to 100. 100 is a very fit amateur, not a world champion. The app never guesses: no test, no score.',
    steps: ['Test 6 of the 12 to get one overall score.', 'Work on “Your weakest link” first. Points are easiest there.', 'Results count for 90 days, then you test again.'],
  },
  {
    id: 'quality', group: 'Scores', title: 'One score, up close', screens: ['quality/[id]'],
    text: 'Here you see what the score is made of, like opening the lid of a clock. Some parts come from tests, some from your training diary, and some from your check-ins.',
    steps: ['Tap “Take the test” when you feel fresh.', 'Below it are the sessions that raise this score.'],
  },
  {
    id: 'test', group: 'Scores', title: 'How to test yourself', screens: ['test/[id]'],
    text: 'A test is a photo of today, not a judgement. Do it the same way each time, or you compare apples with pears.',
    steps: ['Answer the health questions honestly, then warm up and follow the steps.', 'The easy week of your plan is the best time.', 'Something hurts? Skip the test. The score can wait.'],
  },

  // Pain and recovery
  {
    id: 'checkin', group: 'Pain and recovery', title: 'The daily check-in', screens: ['checkin'], open: '/checkin',
    text: 'A pilot walks around the plane before every flight. This is your walk-around: 20 seconds, and today’s training fits how you really are.',
    steps: ['Energy 3 or less, or under 5 hours of sleep, makes the session lighter.', 'Pain of 4 or more leaves out what loads that spot.', '3 check-ins in a week give you scores for energy, neck, back and joints.'],
  },
  {
    id: 'care', group: 'Pain and recovery', title: 'Pain and care', screens: ['care'], open: '/care',
    text: 'Pain is like the oil light in a car: don’t panic, but don’t tape it over. Here are gentle exercises for the spot you pick. The app can’t tell you what is wrong.',
    steps: ['Pain 7 or more: rest it, no exercises.', 'Strong, growing or still there after 3 weeks: see a doctor or physio.', 'Read the warning signs once, so you know them.'],
  },
  {
    // Not on the screen itself: nothing should stand in front of that question.
    id: 'signs', group: 'Pain and recovery', title: 'Weak or numb?', screens: [], open: '/signs', needs: 'signs',
    text: 'Pain is a loud alarm. Weakness or numbness is a quiet one, and sometimes more serious, because a nerve can be squeezed like a garden hose under a foot.',
    steps: ['When your back or neck hurts, the app asks about it after a check-in.', 'If you tick one, hard training waits until a doctor has looked at it.', 'A tendon that is only sore when you load it is not meant.'],
  },
  {
    id: 'desk', group: 'Pain and recovery', title: 'The 2-minute desk break', screens: [], open: '/session/desk', needs: 'gentle',
    text: 'A door that never moves gets rusty hinges. Four small moves for your neck and back undo some of the sitting, right beside your chair.',
    steps: ['Tap “2-minute desk break” on Today.', 'A few times a day beats one long stretch.'],
  },

  // Food
  {
    id: 'food', group: 'Food', title: 'Your fuel for the day', screens: ['food'], open: '/food',
    text: 'Calories are money for the day: you get an amount, and every meal spends some. Training earns you extra. Protein is the bricks your muscles are built with.',
    steps: ['The big number is what you have left today.', 'The lime ring is calories, the white one is protein.', 'Ate the same as yesterday? Tap “Same as the day before”.'],
  },
  {
    id: 'realburn', group: 'Food', title: 'How the target learns', screens: ['food'], open: '/food',
    text: 'The first target is a guess, like a jacket bought by size. Then the app acts like a tailor: it compares what you ate with what the scale did, and makes the target fit you.',
    steps: ['Logged every bite? Tap “Yes, day complete”. If not, leave it.', 'It needs at least 10 complete days and 4 weigh-ins over 2 weeks.'],
  },
  {
    id: 'addfood', group: 'Food', title: 'Add what you ate', screens: ['add-food'], open: '/add-food',
    text: 'It is like a shopping list that remembers. The first time takes a moment, after that your foods are on top.',
    steps: ['Search first. The food book works without internet.', 'A packet? Tap “Scan a barcode”. The app knows many already. For a new one, take a picture of its label once.', 'Something of your own? Tap “New food or meal”.'],
  },
  {
    id: 'homefood', group: 'Food', title: 'When someone else cooked', screens: ['home-food'], open: '/home-food',
    text: 'You can’t weigh your mum’s couscous, but you can see the plate. It is like guessing a person’s height: never exact, close enough if you always look the same way.',
    steps: ['Pick the dish and how big your plate was.', 'Tap + for extra meat, oil or bread. Oil counts most.', 'The app adds it all up.'],
  },
  {
    id: 'recipes', group: 'Food', title: 'What can I cook?', screens: ['recipes'], open: '/recipes',
    text: 'Open your fridge to the app, and it plays cook: it shows what you can make with what you have, and what fits the calories you have left.',
    steps: ['Tick everything you have at home, once.', 'Pick a recipe and set the portions.', 'Tap “I ate this” and it is in your food log.'],
  },
  {
    id: 'avoid', group: 'Food', title: 'Foods I avoid', screens: ['settings'], open: '/settings', needs: 'avoid',
    text: 'A doorman for your kitchen. Tick what you don’t eat, and it stays out of your recipes. The food log warns you when something seems to contain it.',
    steps: ['Find “Foods I avoid” in “About you”.', 'It can miss things. With an allergy, always read the packet.'],
  },

  // Body
  {
    id: 'widget', group: 'The start', title: 'Your day on the home screen', screens: ['weigh-in'], open: '/settings',
    text: 'Like a sticky note on the fridge that asks one question at a time. Tap the answer and the next one comes. The app can stay closed.',
    steps: ['Under “About you”, tap “Add the widget”.', 'A lime bar means done, a dark one is still missing.', 'Only your weight, new pain and food open a small screen.'],
  },
  {
    id: 'body', group: 'Body', title: 'Weight and tape measure', screens: ['body'], open: '/body',
    text: 'Your weight jumps up and down like waves, mostly from water. The trend is the tide, and the tide is what counts. So don’t worry about one day.',
    steps: ['Weigh in the morning, before you eat.', 'Fill in only what you measured. The rest can stay empty.', 'Measure left and right on the same day to compare them.'],
  },

  // Sleep and work
  {
    id: 'sleep', group: 'Sleep and work', title: 'Your sleep plan', screens: ['sleep'], open: '/sleep', needs: 'sleep',
    text: 'Sleep is the charger and work is the thing that moves the socket. The app looks at your work hours and finds the best time to sleep, to train and for the last coffee.',
    steps: ['The bright block is your next sleep.', 'You get one good time to train. Another moment in the window is fine too.', 'A body clock turns slowly, like a big ship. Before new hours, follow the steps for the days before.'],
  },
  {
    id: 'dayturn', group: 'Sleep and work', title: 'When your day begins', screens: ['sleep'], open: '/sleep', needs: 'sleep',
    text: 'For most people a new page starts at midnight. If you are still up then, that would tear your day in half. So your page turns in the middle of your sleep, when nothing happens.',
    steps: ['A meal at 2 at night still counts for the same day.', 'Work that runs past midnight stays in one piece.', 'Without work hours, the day turns at midnight.'],
  },
  {
    id: 'reminders', group: 'Sleep and work', title: 'Reminders', screens: ['sleep'], open: '/sleep', needs: 'sleep',
    text: 'You choose the voice: a kind friend or a drill sergeant. Both are quiet while you should be asleep, and neither tells you to train through pain.',
    steps: ['Pick “Gentle” or “Drill sergeant”, then switch single ones on or off. You get at most 3 a day.', 'Android can be late, so keep your alarm clock.', 'Open the app once a week, or they stop.'],
  },
  {
    id: 'workhours', group: 'Sleep and work', title: 'Your work hours', screens: ['work-hours'], open: '/work-hours', needs: 'sleep',
    text: 'It works like a train timetable: the old one is valid until the date the new one starts. So you can type a change of shift long before it happens.',
    steps: ['New hours, days off or a holiday? “Add a change of hours”.', 'Then set how long you want to sleep.', 'Between night shifts you can sleep right after work or in the afternoon. Pick what you can keep up.'],
  },
  {
    id: 'blocks', group: 'Sleep and work', title: 'Your daily blocks', screens: ['blocks'], open: '/blocks', needs: 'sleep',
    text: 'Like packing a suitcase: the big things go in first. Sleep and work are already in, and here you add what else needs a place, such as a side job or a call.',
    steps: ['Tap “Add a block” and say how long it takes.', '“Protect this time” gives it a spot before training, and keeps reminders quiet.'],
  },

  // Devices
  {
    id: 'devices', group: 'Devices', title: 'Connect a watch or scale', screens: ['devices'], open: '/devices',
    text: 'Android has a shared mailbox called Health Connect. Your watch or scale puts numbers in, and this app only reads them. Both sides need the key.',
    steps: ['Tap “Connect” and allow what you want to share.', 'Then switch on Health Connect in the app of your watch or scale.', 'No such switch there? Type your weight under Body.'],
  },
  {
    id: 'scale', group: 'Devices', title: 'Did my scale get through?', screens: ['devices'], open: '/devices', needs: 'scale',
    text: 'Like checking if a letter arrived. This screen shows the last weight that came in, with its day and the app that sent it.',
    steps: ['Look for “Last weigh-in shared”.', 'A weight you typed yourself always wins over the scale.'],
  },
  {
    id: 'heart', group: 'Devices', title: 'Live heart rate', screens: [], open: '/devices',
    text: 'Your heart rate is the rev counter of your engine: it shows how hard you work, even when the speed is the same. You need a chest strap, an armband or a watch that shares it.',
    steps: ['Put it on first. Most only wake up on skin.', 'Tap “Find a sensor” and pick yours.', 'The percentage of your maximum is an estimate, and can be off by 10 beats or more.'],
  },

  // Coach
  {
    id: 'coach', group: 'Coach', title: 'The coach on your phone', screens: ['coach'], open: '/coach',
    text: 'This coach is a librarian, not a mind reader. It finds the right page in the library or your diary very fast, and says so when it doesn’t know.',
    steps: ['Ask short questions, with the name of an exercise in them.', 'Below are questions about your own food, weight and training.', 'It works without internet and sends nothing.'],
  },
  {
    id: 'report', group: 'Coach', title: 'Send your day to Claude', screens: ['report'], open: '/report',
    text: 'The coach on your phone is the librarian. Claude is the one you can really talk to. This writes your day as a letter, and you are the postman: it goes nowhere until you paste it.',
    steps: ['First time only: “Copy the instructions” into a project in Claude.', 'Type your question whenever you think of it. It is kept.', 'Tap “Copy and open Claude”, then paste.'],
  },

  {
    id: 'proof', group: 'Coach', title: 'The proof', screens: ['proof'], open: '/proof',
    text: 'Like the list of ingredients on a packet: it shows what the advice in this app is made of. The dots say how sure science is, and it is not always sure.',
    steps: ['Pick a topic at the top.', 'Tap “See the proof” under any advice to read what the papers found.', 'Only “Open the paper online” needs internet.'],
  },

  // Study
  {
    id: 'study', group: 'Study', title: 'A gym for your head', screens: ['study/index'], open: '/study',
    text: 'These are real research papers, the same ones doctors and coaches read. The app picks the next one from what hurts, your plan and your work hours, like a librarian who knows you.',
    steps: ['Begin with the bright card, “Read next”.', 'Tap “Female body” for papers about women.', 'Most work without internet. The others say so.'],
  },
  {
    id: 'paper', group: 'Study', title: 'Before you start a paper', screens: ['study/[id]'],
    text: 'This is the back of the book. It tells you who was studied, how sure the answer is, and what to look out for.',
    steps: ['Tap “Start reading”. Your place is kept, so you can stop any time.', 'Short on time? “Go to the explanation” has the main points.'],
  },
  {
    id: 'reading', group: 'Study', title: 'Reading in small bites', screens: ['study/read/[id]'],
    text: 'Nobody eats a whole pizza in one bite. A paper is cut into slices, and each one says first what it is for.',
    steps: ['Stuck on a term? Tap “Words”.', 'Tap a figure to make it larger, and slide wide tables sideways.', 'After the last part come the flip cards.'],
  },
  {
    id: 'cards', group: 'Study', title: 'Turn the cards', screens: ['study/cards/[id]'],
    text: 'Remembering is a muscle too. If you answer in your own words before you look, it sticks better than reading it twice.',
    steps: ['Say your answer, then tap the card to turn it.', 'After the last card, “I’ve got it” ticks off the paper.'],
  },

  // Your data
  {
    id: 'settings', group: 'Your data', title: 'About you', screens: ['settings'], open: '/settings',
    text: 'These are the ingredients of your calorie target. A wrong height is like salt in place of sugar: everything after it is off.',
    steps: ['“A normal day, without training” means without your sport. The app adds that itself.', 'Change your goal here when you want to gain, lose or stay.'],
  },
  {
    id: 'backup', group: 'Your data', title: 'Never lose your diary', screens: ['backup'], open: '/backup',
    text: 'Your diary lives on this phone, like a paper notebook. Lose the phone and the notebook is gone. A backup is a photocopy in another house, and the app makes a fresh one about once a day.',
    steps: ['Tap “Choose the place” once and pick Google Drive.', 'New phone? Install the app, come here and tap “Pick my backup”.', '“My numbers” is a spreadsheet of your training, for graphs.'],
  },
  {
    id: 'updates', group: 'Your data', title: 'New versions', screens: [], open: '/settings',
    text: 'It is like changing the tires, not the car: the app gets better, and your diary stays inside.',
    steps: ['When a new version is ready, Today shows an “Update” button. It only downloads what changed, and on mobile data it asks before anything big.', 'Look for yourself with “Check for updates” in “About you”.', 'Never remove the app to update it. Your diary would go with it.'],
  },
];

export type Built = Partial<Record<Feature, boolean>>;

/** The notes about things this build really has. */
export const notesIn = (built: Built): Note[] => NOTES.filter((n) => !n.needs || built[n.needs] === true);

/** What a screen still has to say, and where it is in its own row of notes. */
export function nextNote(notes: Note[], screen: string, seen: ReadonlySet<string>): { note: Note; place: number; of: number } | null {
  const here = notes.filter((n) => n.screens.includes(screen));
  const at = here.findIndex((n) => !seen.has(n.id));
  return at === -1 ? null : { note: here[at], place: at + 1, of: here.length };
}

/** What was saved on the phone. Anything unreadable counts as nothing seen. */
export function readSeen(saved: string | null): Set<string> {
  try {
    const ids: unknown = JSON.parse(saved ?? '[]');
    return new Set(Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

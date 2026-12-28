# Mouscless

A training and food diary for your phone. It covers:

- Gym and home workouts, with a rest clock and automatic PRs
- A bell when the rest is over. Its button saves the next set from the lock screen, without opening the app
- The plates for each side of the bar, warm-up sets, and the next exercise ready by itself
- One typed or spoken line for a whole training ("bench 60 kg 8 8 7, ran 5 km in 27 min"), read by fixed rules on the phone
- An old workout again with one tap, and a forgotten one closed for you
- GPS runs with the screen off. Wake the phone and the lock screen shows distance, time, average and top speed
- Daily routines that play themselves, with a clock and a voice, and a voice that says each kilometre of a run
- A calendar of the days you trained, rested or didn't train, with graphs of your training time, scores, lifts, runs, swims, food and sleep
- A picture of which muscles got enough sets in the last 7 days
- A short how-to note the first time each screen opens, and all of them to read again under **About you > How the app works**
- Swimming, running, soccer and other activities
- Weight and body measurements, with a trend line, and left and right side by side for arms, thighs and calves
- A food log with calories and protein, everyday foods built in, a barcode scanner, and your own foods and meals
- A score from 0 to 100 for twelve qualities, from strength to top speed, that comes only from tests, logged training and check-ins
- A 12-week training plan that mixes weights, running, swimming, calisthenics and climbing, with a short daily routine for neck, back and joints and a day to loosen up
- A "go easy on" switch for knees, lower back and neck, that picks kinder exercises, and a 2-minute desk break
- A question about weakness and numbness when your back or neck hurts. Hard training waits until a doctor has looked at it
- A performance map: six sides drawn from the twelve scores, one swipe from the calories
- A pain check that leaves out exercises for a sore area and says when to see a professional
- Recipes from what is in your kitchen, that fit the calories you have left
- Foods you avoid (nuts, pork, alcohol) stay out of recipes and get a warning in the food log. It is a preference, not allergy protection
- A library of 160 exercises for gym, calisthenics, running, jumping, swimming, climbing and mobility, each with a 3D film that lights up the muscles at work, the common mistakes and how much to do.
- A swap button for an exercise that is too hard, hurts, or needs something you don't have
- A study section with real research papers to read without internet, flip cards that explain each one, and suggestions from your check-ins and plan. One part is about the female body.
- A coach on the phone that answers typed questions from that library and from your diary, with fixed rules, and says when it doesn't know
- A daily report with your own question, to copy and paste into a coach project in the Claude app
- A home screen widget for the daily things: check-in, sleep, weight, training and food, one question at a time
- A sleep plan around your work hours, also for night shifts and changes of shift: when to sleep, train and have the last coffee, with optional reminders, from gentle to drill sergeant
- Daily blocks, such as a side job or a call: they get a spot around sleep, work and training, and a protected one is never moved for training
- A day that follows your sleep instead of midnight, so one night shift with its meals and training stays on one day
- A backup that makes itself about once a day in a place you pick, such as Google Drive, and brings everything back on a new phone
- Your numbers as a spreadsheet next to it, one line for every day, for your own graphs
- A daily calorie target that follows your training and learns from your weight trend

Built with Expo SDK 58 for Android first, sized for the Xiaomi 13. The diary is stored on the phone, and the app has no server. Scanning a barcode sends its number, and nothing else from your diary, to [Open Food Facts](https://world.openfoodfacts.org). The daily report is only copied to the clipboard when you tap the button, and it goes nowhere until you paste it. Looking for an update asks GitHub for the newest version number and sends nothing from your diary. Android's own backup may copy it to your Google account, but only encrypted with your screen lock. Usage reports from Google's barcode reader are switched off. Under **About you > Backup** you pick one file, for example in Google Drive. The app may write to that file only, and the app that owns the place does the uploading. The backup is not encrypted, so keep it somewhere only you can open.

## Get it on your phone

Open the [latest release](https://github.com/doonutguy/mouscless/releases/latest) on the phone and download `mouscless.apk`. After that, new versions show up on **Today** with an Update button. You can also look for one under **About you > App version**. Android asks you to confirm each update, and your diary stays. The button downloads only the difference to the version on the phone (`.github/make-patch.py` makes it, `modules/small-update` puts it together), for people who have one of the last three versions. Everyone else gets the whole app.

## Publish a new version

Every push to the default branch becomes a release once the tests pass and the app has opened on a simulated phone. That release is what the update button offers. Other branches only build a file to try, under **Actions**. GitHub sets the build number. Raise `version` in `app.json` and `package.json` when people should notice the change. For a big version, write its news in `whats-new/<version>.txt`, one line each. Without that file the button shows the titles of the last changes.

Releases are signed with the app's own key, which is the GitHub secret `SIGNING_KEY`. `.github/signing/sign.sh` explains the files around it. A phone that has such a release takes no update signed with anything else, so if the key is lost, nobody can update that app again: save a backup, install a new copy and restore. The files under **Actions** still have the old test key and don't fit over a release.

`.github/measure` compares how heavy two versions are on one simulated phone: starting, scrolling, recording a run and refreshing the widget. The **How heavy is the app** workflow runs it, and its table is on the run's page. It can't measure battery, only the work that uses it.

The build stops when the install file has a permission, or a part other apps can open, that is not in `.github/app-can.txt`. If a new feature needs one, add it there.

## Work on it

Needs Node 22.18 or newer.

```sh
npm install
npm start          # scan the code with the Expo Go app
npm run typecheck
npm test
```

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/app` | Screens. Each file is one screen. |
| `src/components` | Shared buttons, fields, colours and the chart |
| `modules/outside-file` | One file outside the app, picked in Android's own file screen. The backup and the spreadsheet use it, see `src/devices/backup.ts`. |
| `modules/spotify-remote` | The line to the Spotify app, for running music. |
| `src/devices` | Health Connect, Bluetooth and GPS. The `.web.ts` files are stand-ins for the browser. |
| `src/lib` | Storage, PR rules, calorie sums, starter foods. No screen code. |
| `src/lib/library` | The exercise library: guides, films, doses, swaps, articles and their sources |
| `src/lib/study` | The study section: our explanations, suggestions, and how a paper is cut into parts |
| `assets/clips` | The 3D exercise films, put there by `tools/add-clip.py` |
| `assets/papers` | The papers themselves, made by `tools/add-paper.py` |
| `src/widget` | The home screen widget. Its rules are in `src/lib/daily.ts`. |
| `patches` | A small change to the widget library, so Xiaomi phones let it open a screen |
| `src/lib/notes` | The how-to notes. A new screen needs one, and a test says so. A note for a feature on another branch names it in `plugins/built-features.js` and stays hidden until that code is in the build. |
| `tests` | Tests for `src/lib` |

## How the numbers work

The calorie target is resting burn (Mifflin-St Jeor), plus everyday movement, plus logged training, plus or minus the goal. Losing fat takes off 17.5% of the day's burn, 500 calories at most, and nothing below a body mass index of 18.5. Training intensity comes from the [2024 Adult Compendium of Physical Activities](https://pacompendium.com). One resting share is taken off each session so the same hour isn't counted twice. Once there are enough complete food days and weigh-ins, the target is corrected by what you really burned: calories eaten, minus the energy stored as weight. The more weigh-ins there are, the more the correction is trusted, up to 500 calories either way. The rules are in `src/lib/correction.ts`. These are estimates for adults, not medical advice. Sources and our own assumptions are marked in `src/lib/calories.ts`.

The starter foods use USDA FoodData Central values (SR Legacy, public domain).

The marks for each quality score are in `src/lib/qualities.ts`, with a source or a note that they are our own. A result counts for 90 days. For neck, back and joints, pain sets the highest score you can get. The plan is in `src/lib/plan.ts` and the exercises in `src/lib/drills.ts`. The pain limits in `src/lib/pain.ts` are ours, and stricter than the ones used in rehab studies, because nobody is watching. They are not a diagnosis.

The papers in the study section belong to their authors. Only papers under CC BY or CC0 are stored, taken from PubMed Central's open data set, and each one shows its authors, its licence and what was changed. The others are a link with our own explanation. To add one, run `python3 tools/add-paper.py PMC1234567`: it checks the licence, stops if it isn't free enough, and writes the text and the figures. Then read the paper and add its explanation to `src/lib/study`. The tests say what is missing. No doctor has checked the explanations.

The sleep plan is in `src/lib/shifts.ts`. A diary day begins in the middle of the planned sleep before it, and has the date that most of the waking hours fall on. Without work hours it begins at midnight. The studies behind the plan are listed in the app. The exact minutes are ours.

The exercise library is our own text and our own films. Doses and articles name the study or guideline they rest on (`sources.ts`), or say that they are common coaching practice. No coach or physio has checked them.

The 3D films were made in Blender. The body is [Z-Anatomy](https://www.z-anatomy.com) (CC BY-SA 4.0), built on BodyParts3D, © The Database Center for Life Science ([CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en)). We gave it joints, a skin and colours, and worked out the movements ourselves. So everything in `assets/clips` is under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) too, and each page with a film names the source. Which muscles light up is in `src/lib/library/clips.ts`, with the studies that measured them. Where nobody has measured an exercise, the page says that we know it from anatomy. To add a film, run `python3 tools/add-clip.py <folder>` and describe it in that file. A film has no sound, stops when you leave the screen, and is a still picture for people who turned animations off.

The coach matches words (`src/lib/ask.ts`). It is not an AI model, and nothing leaves the phone.

The widget saves a check-in only once both energy and pain are answered, because energy alone would say that nothing hurts. It is drawn again after each tap, when you leave the app, and once an hour.

A PR is a heavier weight, a higher estimated one-rep max (Epley, up to 12 reps), or more bodyweight reps. The first set of an exercise is the starting point, not a PR.

Running music plays the Spotify playlist you chose for your speed. With a Client ID from Spotify's dashboard the app switches it during the run, through Spotify's own library in `modules/spotify-remote`. Without one, a button opens the playlist. Spotify gives new apps no tempo data, so the app can't check a song's beat. The 150, 165 and 180 beats per minute it suggests, and where easy and fast begin, are our own choices in `src/lib/run-music.ts`.

GPS distance leaves out readings vaguer than 25 metres, moves under 5 metres and impossible jumps. A top speed must hold for three readings in a row, about 3 seconds. The limits are our own, in `src/lib/track.ts`. The percentage of your likely highest heart rate uses Tanaka's formula, which can be off by 10 beats or more.

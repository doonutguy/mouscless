# Mouscless

A training diary for your phone. Version one covers:

- Gym and home workouts, with a rest clock and automatic PRs
- Swimming, running, soccer and other activities
- Weight and body measurements, with a trend line
- A daily calorie target that follows your training

Built with Expo SDK 58 for Android first, sized for the Xiaomi 13. The diary is stored on the phone, and the app has no server. Android's own backup may copy it to your Google account. Use **About you > Backup** to save a copy.

## Get it on your phone

Every push builds an install file. Open the repository's **Actions** tab, pick the latest **Android app** run, and download `mouscless-apk`.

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
| `src/lib` | Storage, PR rules, calorie sums. No screen code. |
| `tests` | Tests for `src/lib` |

## How the numbers work

The calorie target is resting burn (Mifflin-St Jeor), plus everyday movement, plus logged training, plus or minus the goal. Training intensity comes from the [2024 Adult Compendium of Physical Activities](https://pacompendium.com). One resting share is taken off each session so the same hour isn't counted twice. These are estimates for adults, not medical advice. Sources and our own assumptions are marked in `src/lib/calories.ts`.

A PR is a heavier weight, a higher estimated one-rep max (Epley, up to 12 reps), or more bodyweight reps. The first set of an exercise is the starting point, not a PR.

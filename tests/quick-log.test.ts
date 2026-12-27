import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readQuickLog, type Item } from '../src/lib/quick-log.ts';

const KNOWN = [
  { name: 'Bench press', bodyweight: 0, last_kg: 60 },
  { name: 'Back squat', bodyweight: 0, last_kg: null },
  { name: 'Pull-up', bodyweight: 1, last_kg: 0 },
  { name: 'Garage row', bodyweight: 0, last_kg: 30 },
];
const short = (i: Item) =>
  i.kind === 'lift' ? `${i.name} ${i.sets.map((s) => `${s.weight_kg}x${s.reps}`).join(' ')}${i.remembered ? ' ?' : ''}`
  : i.kind === 'sport' ? `${i.sport} ${i.minutes} min ${i.distance_km ?? '-'} ${i.effort ?? '-'}` : `! ${i.why}`;
const read = (text: string) => readQuickLog(text, KNOWN).items.map(short);

const SAME: [string, string[]][] = [
  ['bench 60 kg 8 8 7', ['Bench press 60x8 60x8 60x7']],
  ['bench 60 8 8 7', ['Bench press 60x8 60x8 60x7']],
  ['Bench press 3x8 at 60', ['Bench press 60x8 60x8 60x8']],
  ['bench 3x8 60kg', ['Bench press 60x8 60x8 60x8']],
  ['bench 60x8x3', ['Bench press 60x8 60x8 60x8']],
  ['bench 60 x 8', ['Bench press 60x8']],
  ['bench 60 kg x 8 x 3', ['Bench press 60x8 60x8 60x8']],
  ['bench 62,5 kg 8,8,7', ['Bench press 62.5x8 62.5x8 62.5x7']],
  ['bench 82.5 5 5 5', ['Bench press 82.5x5 82.5x5 82.5x5']],
  ['I did three sets of eight bench press with sixty two kilos', ['Bench press 62x8 62x8 62x8']],
  ['squat a hundred kilos 5 sets of 5', ['Back squat 100x5 100x5 100x5 100x5 100x5']],
  ['squat 100 for 5', ['Back squat 100x5']],
  ['bench 135 lbs 3x5', ['Bench press 61.23x5 61.23x5 61.23x5']],
  ['bench 3x8', ['Bench press 60x8 60x8 60x8 ?']],
  ['squat 3x8', ['! What weight? Try “60 kg 3x8”.']],
  ['pull ups 8, 7, 6', ['Pull-up 0x8 0x7 0x6']],
  ['pull-ups 3x8 with 10 kg', ['Pull-up 10x8 10x8 10x8']],
  ['push ups eight eight seven', ['Push-up 0x8 0x8 0x7']],
  ['garage rows 40 kg 10 10', ['Garage row 40x10 40x10']],
  ['ran 5 km in 27 min', ['run 27 min 5 -']],
  ['5k run 27:30 hard', ['run 27.5 min 5 hard']],
  ['easy run 1 hour 10 minutes', ['run 70 min - easy']],
  ['run 1h10', ['run 70 min - -']],
  ['swam 1000 m in 25 minutes', ['swim 25 min 1 -']],
  ['played soccer for 90 minutes, hard', ['soccer 90 min - hard']],
  ['walked half an hour', ['other 30 min - -']],
  ['ran 5 km', ['! How long did it take? Add the minutes.']],
  ['bench 60 kg 8 8 7, pull-ups 3x8, ran 5 km in 27 min', ['Bench press 60x8 60x8 60x7', 'Pull-up 0x8 0x8 0x8', 'run 27 min 5 -']],
  ['bench 60 3x8 then squat 80 3x5 and pull ups 5 5', ['Bench press 60x8 60x8 60x8', 'Back squat 80x5 80x5 80x5', 'Pull-up 0x5 0x5']],
  ['bench 60 kg, 3 sets of 8\nran 20 min', ['Bench press 60x8 60x8 60x8', 'run 20 min - -']],
  ['bench', ['! How many reps? Try “3x8”.']],
  ['plank 45 seconds', ['! I don’t know this exercise. Check the spelling, or log it by hand.']],
  ['wobble thing 3x8', ['! I don’t know this exercise. Check the spelling, or log it by hand.']],
  ['one-arm dumbbell row 20 kg 3x10', ['One-arm dumbbell row 20x10 20x10 20x10']],
  ['bench 3x8x9000', ['! That weight can’t be right.']],
  ['bench 80 kilos 5 reps 3 sets', ['Bench press 80x5 80x5 80x5']],
  ['bench 60 kg 8, 65 kg 5', ['Bench press 60x8 65x5']],
  ['bench 3x8 60 kg, 2x5 65 kg', ['Bench press 60x8 60x8 60x8 65x5 65x5']],
  ['garage 40 kg 8', ['Garage row 40x8']],
  ['jogged 2 miles in 20 min', ['run 20 min 3.218 -']],
  ['', []],
];

test('reads what people type and say', () => {
  for (const [text, want] of SAME) assert.deepEqual(read(text), want, text);
});

test('knows yesterday', () => {
  const log = readQuickLog('yesterday I ran 30 minutes', KNOWN);
  assert.equal(log.yesterday, true);
  assert.deepEqual(log.items.map(short), ['run 30 min - -']);
});

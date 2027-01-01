import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays } from '../src/lib/dates.ts';
import * as store from '../src/lib/db.ts';
import { DRILLS, type SessionKey } from '../src/lib/drills.ts';
import { AT_HOME, atHome, bodyHint, canGetHarder, gearFor, HOME_GEAR, type HomeGear } from '../src/lib/home.ts';
import { EXERCISES, possible } from '../src/lib/library/index.ts';
import { findSwaps, toDrill } from '../src/lib/library/swap.ts';
import type { Area } from '../src/lib/pain.ts';
import { buildSession, type PlanSettings } from '../src/lib/plan.ts';
import { getPlan, savePlan } from '../src/lib/predator-db.ts';
import { openTestDb } from './helpers.ts';

// An odd and an even week, because two lifts take turns.
const DAYS = ['2026-01-05', '2026-01-12'];
const STRENGTH: SessionKey[] = ['lower', 'upper', 'calis'];
const SPOTS: Area[][] = [[], ['knee'], ['back'], ['wrist'], ['elbow'], ['knee', 'back', 'neck', 'wrist', 'elbow', 'ankle']];
const at = (key: SessionKey, gear: HomeGear[], more: Partial<Parameters<typeof buildSession>[2]> = {}, day = DAYS[0]) =>
  buildSession(key, day, { place: 'home', gear, checkIn: null, easyWeek: false, recentRuns: [], ...more }).drills;
const ids = (...args: Parameters<typeof at>) => at(...args).map((d) => d.id);
const patterns = (list: string[]) => new Set(list.map((id) => EXERCISES[id]!.pattern));
/** A band or a light thing in the care work is explained in its text. */
const FREE = ['turnout', 'wrists'];

test('a home session never asks for something you don’t have', () => {
  const sets: HomeGear[][] = [[], ['park'], ['table'], ['band'], ['dumbbell'], ['barbell'], ['barbell', 'bench'], ['pullbar', 'dipbars'], [...HOME_GEAR]];
  for (const gear of sets) {
    for (const key of STRENGTH) {
      for (const easyOn of SPOTS) {
        for (const day of DAYS) {
          for (const tired of [false, true]) {
            const list = ids(key, gear, { easyOn, tired, legs: easyOn.includes('knee') }, day);
            assert.equal(new Set(list).size, list.length);
            for (const id of list) {
              assert.ok(FREE.includes(id) || possible(EXERCISES[id]!, 'home', gearFor(key, gear)), `${id} with ${gear} on ${key}`);
            }
          }
        }
      }
    }
  }
});

test('with nothing at all, every strength day is still a whole one', () => {
  for (const day of DAYS) {
    for (const easyOn of SPOTS) {
      const more = { easyOn };
      const real = (key: SessionKey) => at(key, [], more, day).filter((d) => d.log || d.id === 'wallsit' || d.id === 'plank' || d.id === 'deadbug').map((d) => d.id);
      assert.ok(real('lower').length >= 3, `legs ${easyOn}: ${real('lower')}`);
      assert.ok(real('upper').length >= 4, `upper ${easyOn}: ${real('upper')}`);
      assert.ok(real('calis').length >= 4, `calis ${easyOn}: ${real('calis')}`);
      const upper = patterns(real('upper'));
      assert.ok(upper.has('row') || upper.has('pull'), `no pull with ${easyOn}`);
    }
  }
});

test('park bars are for the calisthenics day only', () => {
  assert.ok(ids('calis', ['park']).includes('pullup') && ids('calis', ['park']).includes('dip'));
  assert.ok(!ids('upper', ['park']).includes('pullup'));
  assert.ok(!ids('calis', []).some((id) => ['pullup', 'dip', 'scappull'].includes(id)));
});

test('better equipment gives the better exercise', () => {
  assert.equal(atHome('squat', [], []), 'packsquat');
  assert.equal(atHome('squat', gearFor('lower', ['dumbbell']), []), 'goblet');
  // No rack, no bar over your neck.
  assert.equal(atHome('squat', gearFor('lower', ['barbell', 'bench']), []), 'packsquat');
  assert.equal(atHome('bench', gearFor('upper', ['barbell', 'bench']), []), 'pushup');
  assert.equal(atHome('squat', gearFor('lower', ['barbell', 'rack']), []), 'squat');
  assert.equal(atHome('pullup', gearFor('upper', ['band']), []), 'bandpulldown');
});

test('sore wrists never carry weight while bent back at home', () => {
  for (const gear of [[], ['band'], ['handles'], ['dumbbell']] as HomeGear[][]) {
    for (const key of ['upper', 'calis'] as const) {
      const list = ids(key, gear, { easyOn: ['wrist'] });
      for (const bad of ['pushup', 'closepushup', 'packpushup', 'pike', 'inclinepushup']) assert.ok(!list.includes(bad), `${bad} with ${gear}`);
    }
  }
});

test('the gym plan does not change with what is at home', () => {
  const gym = (gear: HomeGear[]) => ids('upper', gear, { place: 'gym' });
  assert.deepEqual(gym([...HOME_GEAR]), gym([]));
  assert.ok(gym([]).includes('bench') && gym([]).includes('pullup'));
});

test('every home exercise exists and has a next step or a weight to add', () => {
  for (const [from, options] of Object.entries(AT_HOME)) {
    assert.ok(DRILLS[from]);
    for (const id of options) {
      const { log } = toDrill(EXERCISES[id]!);
      if (log?.bodyweight) assert.ok(canGetHarder(id), `${id} can't get harder`);
    }
  }
});

test('reps grow first, then the exercise gets harder', () => {
  const sets = (reps: number[], weight_kg = 0) => reps.map((r) => ({ workout_id: 1, name: 'Push-up', weight_kg, reps: r }));
  const hint = (list: ReturnType<typeof sets>) => bodyHint(list, { id: 'pushup' }, { name: 'push-up', goalReps: 15 }, 3);
  assert.equal(hint([]), null);
  assert.equal(hint(sets([15, 15, 15], 5)), null);
  assert.match(hint(sets([15, 15, 12]))!.next, /one more rep/);
  assert.match(hint(sets([15, 15]))!.next, /one more rep/);
  assert.match(hint(sets([15, 16, 15]))!.next, /backpack/);
});

test('a swap at home offers only what you have', () => {
  const swaps = (gear: HomeGear[], reason: 'gear' | 'hard' | 'other') => findSwaps(EXERCISES.pullup!, { reason, where: 'home', sore: [], gear: gearFor('calis', gear) }).map((s) => s.exercise);
  for (const reason of ['gear', 'hard', 'other'] as const) {
    const found = swaps(['band'], reason);
    assert.ok(found.length > 0);
    for (const e of found) assert.ok(possible(e, 'home', ['band']), e.id);
  }
  // The bar at the park is taken or broken: no other exercise on a bar.
  for (const e of swaps(['park'], 'gear')) assert.ok(!e.gear.includes('pullbar'), e.id);
});

test('the equipment is saved, and an old home plan keeps its table', async () => {
  const db = await openTestDb();
  const plan: PlanSettings = { start_day: addDays(DAYS[0], 0), days: 4, place: 'home', gear: ['band', 'park'], sports: ['run', 'calis'], easyOn: [], kneeSide: 'both', longest: 60, jointsFirst: false };
  await savePlan(db, plan);
  assert.deepEqual(await getPlan(db), plan);
  await savePlan(db, { ...plan, gear: [] });
  assert.deepEqual((await getPlan(db))!.gear, []);
  await db.execAsync('UPDATE plan_settings SET gear = NULL');
  assert.deepEqual((await getPlan(db))!.gear, ['table']);
  await db.execAsync("UPDATE plan_settings SET place = 'gym'");
  assert.deepEqual((await getPlan(db))!.gear, []);
  const fresh = await openTestDb();
  await savePlan(db, plan);
  await store.restoreBackup(fresh, store.readBackup(await store.exportBackup(db)));
  assert.deepEqual(await getPlan(fresh), plan);
});

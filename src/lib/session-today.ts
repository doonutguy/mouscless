/**
 * The exercises of a planned session as they are today: with pain, tiredness,
 * sore spots, a pause for a doctor and the chosen swaps in them. Every screen
 * and the rest bell ask here, so none of them can be less careful than another.
 */
import type { Day } from './dates.ts';
import type { SessionKey } from './drills.ts';
import { safeSwaps } from './gentle.ts';
import { withSwaps, type SavedSwap } from './library/swap.ts';
import { sorePlaces } from './pain.ts';
import { buildSession, hasLegWork, weekInfo, type Place } from './plan.ts';
import type { loadPlanDay } from './predator-db.ts';

export type PlanDay = Awaited<ReturnType<typeof loadPlanDay>>;

export function sessionToday(key: SessionKey, day: Day, data: PlanDay, saved: SavedSwap[], place: Place = data.plan?.place ?? 'gym') {
  const { plan, checkIn, hold, sleep, recentRuns, recentSwims } = data;
  // While hard training waits, a saved swap could bring it back.
  const swaps = hold ? [] : saved;
  const info = plan ? weekInfo(plan, day) : null;
  const planned = buildSession(key, day, {
    place,
    gear: plan?.gear,
    checkIn,
    easyWeek: info?.easy ?? false,
    recentRuns,
    recentSwims,
    easyOn: plan?.easyOn,
    longest: plan?.longest,
    jointsFirst: plan?.jointsFirst,
    hold: hold !== null,
    tired: sleep.care.tired.length > 0,
    legs: hasLegWork(plan, day, key),
    changes: data.changes,
  });
  const built = {
    ...planned,
    ...withSwaps(planned, safeSwaps(swaps, planned.tired), sorePlaces(checkIn)),
    ...(hold?.emergency ? { drills: [], leftOut: [] } : {}),
  };
  return { info, place, planned, built, swaps };
}

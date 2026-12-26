import type { Goal } from './calories.ts';
import type { DiaryEntry, FoodEntry, WorkoutSet } from './db.ts';
import { addDays, type Day } from './dates.ts';
import type { Idea } from './recipes.ts';
import { estimatedMax } from './records.ts';

/**
 * The coach on the phone. It follows fixed rules, works without internet, and
 * sends nothing anywhere. Every answer says which entries it used.
 *
 * Cut-offs marked "ours" are judgement calls, not measured facts.
 */
export type Answer = { title: string; text: string; used: string };

const round = (n: number, to = 10) => (Math.round(n / to) * to).toLocaleString('en-US');
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function whatToEat(kcalLeft: number | null, proteinLeft: number | null, ideas: Idea[]): Answer {
  if (kcalLeft === null || proteinLeft === null) {
    return {
      title: 'I need your details first',
      text: 'Fill in About you and add your weight. Without a calorie target I would be guessing.',
      used: 'Nothing yet',
    };
  }
  const used = 'Your target, the food you logged today and your kitchen';
  // Ours: below this there is no room for another real meal.
  if (kcalLeft < 150) {
    return {
      title: kcalLeft < 0 ? 'You are over today, and that is fine' : 'You are nearly there',
      text: 'One day changes very little. Eat if you are hungry, pick something with protein, and carry on as normal tomorrow. Do not skip meals to make up for it.',
      used,
    };
  }
  const need = proteinLeft > 0 ? ` and about ${round(proteinLeft, 5)} g of protein` : '. Your protein is done for today';
  const ready = ideas.filter((i) => i.missing.length === 0 && i.kcal <= kcalLeft).slice(0, 3);
  return {
    title: `${round(kcalLeft)} calories left`,
    text: `You have room for ${round(kcalLeft)} calories${need}. ${
      ready.length > 0
        ? `With what is in your kitchen you could make: ${ready.map((i) => i.recipe.name.toLowerCase()).join(', ')}.`
        : 'Tell the app what is in your kitchen and I can name meals that fit.'
    }`,
    used,
  };
}

export function proteinCheck(foodByDay: Pick<FoodEntry, 'day' | 'protein_g'>[], target: number | null, now: Day): Answer {
  const start = addDays(now, -7);
  const days = new Map<Day, number>();
  // Today isn't over, so it would drag the average down.
  for (const e of foodByDay) if (e.day >= start && e.day < now) days.set(e.day, (days.get(e.day) ?? 0) + e.protein_g);
  if (target === null || days.size < 3) {
    return {
      title: 'Not enough food days yet',
      text: `I need your weight and at least 3 logged days from the past week. I have ${count(days.size, 'day')}.`,
      used: 'Food from the past 7 days',
    };
  }
  const average = [...days.values()].reduce((a, b) => a + b, 0) / days.size;
  const used = `Food from ${count(days.size, 'logged day')} in the past week`;
  if (average >= target * 0.9) {
    return { title: 'Your protein is on point', text: `You average ${round(average, 1)} g a day, and about ${round(target, 5)} g is plenty. More would not build more muscle.`, used };
  }
  return {
    title: 'You need more protein',
    text: `You average ${round(average, 1)} g a day and need about ${round(target, 5)} g. That gap of ${round(target - average, 5)} g is roughly ${count(Math.max(1, Math.round((target - average) / 25)), 'extra palm', 'extra palms')} of chicken, fish or tofu, spread over the day.`,
    used,
  };
}

/** Signs of eating far too little for a long time, from the Olympic committee's statement on it (2023). */
const LOW_FUEL = 'Tired all the time, often ill, less sex drive or missed periods? Then eat more and see a doctor.';

/** Sensible weekly change as a share of body weight. Ours, within common sports nutrition advice. */
const PACE: Record<Goal, [low: number, high: number]> = {
  lose: [-0.01, -0.0025],
  keep: [-0.002, 0.002],
  gain: [0.001, 0.005],
};

export function weightCheck(goal: Goal | null, adult: boolean, weight: number | null, change: number | null, flags: { tooLight?: boolean; longDiet?: boolean } = {}): Answer {
  const used = 'Weigh-ins from the past 4 weeks';
  if (!adult) {
    return { title: 'No weight goals before 18', text: 'A growing body should gain weight. Train, eat well and sleep, and ask a doctor if something worries you.', used: 'Your year of birth' };
  }
  if (goal === 'lose' && flags.tooLight) {
    return { title: 'You are too light to lose weight', text: `For your height you are already under a healthy weight, so the app takes nothing off your calories. Pick “Stay the same” or “Gain muscle” under About you. ${LOW_FUEL}`, used: 'Your height and last weigh-in' };
  }
  if (goal === 'lose' && flags.longDiet) {
    return { title: 'Time for a pause', text: `You have been losing weight for about 12 weeks. Pick “Stay the same” under About you for 2 weeks or more, then carry on if you still want to. Even a racing car needs a pit stop. ${LOW_FUEL}`, used: 'Weigh-ins from the past 12 weeks' };
  }
  if (goal === null || weight === null || change === null) {
    return { title: 'I need more weigh-ins', text: 'Weigh in at least 4 times over 2 weeks or more. One weigh-in is mostly water and luck.', used };
  }
  const [low, high] = PACE[goal].map((share) => share * weight);
  const pace = Math.abs(change) < 0.05 ? 'Your weight is steady' : `You are ${change > 0 ? 'gaining' : 'losing'} about ${Math.abs(change).toFixed(1)} kg a week`;
  if (change >= low && change <= high) return { title: 'Right on course', text: `${pace}. That fits your goal, so change nothing.`, used };
  if (change < low) {
    return {
      title: goal === 'lose' ? 'That is too fast' : 'You are eating too little',
      text: `${pace}. ${goal === 'lose' ? `Losing this fast costs muscle and energy. ${LOW_FUEL}` : 'Your goal needs more food than this.'} Eat at least up to your calorie target every day, then look again in 2 weeks.`,
      used,
    };
  }
  return {
    title: goal === 'gain' ? 'A bit too fast' : 'You are eating a little too much',
    text: `${pace}. ${goal === 'gain' ? 'Past this speed the extra is mostly fat.' : 'That does not fit your goal yet.'} Stay closer to your calorie target and mark complete food days, so the app can correct it. People usually write down less than they eat, so look for forgotten snacks first.`,
    used,
  };
}

export function weekCheck(entries: Pick<DiaryEntry, 'day' | 'minutes'>[], now: Day): Answer {
  const used = 'Finished training from the past 14 days';
  const done = entries.filter((e) => e.minutes !== null && e.day <= now);
  const last = done.filter((e) => e.day > addDays(now, -7));
  const before = done.filter((e) => e.day <= addDays(now, -7) && e.day > addDays(now, -14));
  const minutes = (list: typeof done) => list.reduce((sum, e) => sum + e.minutes!, 0);
  const [a, b] = [minutes(last), minutes(before)];
  if (last.length === 0) {
    return { title: 'No training in the past week', text: 'Start small: 20 easy minutes today beats a perfect plan next week.', used };
  }
  const days = new Set(last.map((e) => e.day)).size;
  const facts = `${count(last.length, 'session')} on ${count(days, 'day')}, ${round(a, 1)} minutes in all`;
  if (days === 7) return { title: 'You never took a day off', text: `${facts}. Muscle is built while you rest, so make one day a week easy or free.`, used };
  // Ours. Only worth saying when there was a real week to compare with.
  if (b >= 60 && a > b * 1.5) {
    return { title: 'A big jump', text: `${facts}, against ${round(b, 1)} the week before. Hold this level for a week before you add more, so your joints and tendons can catch up.`, used };
  }
  return { title: 'Good week', text: `${facts}${b > 0 ? `, against ${round(b, 1)} the week before` : ''}. Keep it going.`, used };
}

export function strengthCheck(sets: Pick<WorkoutSet, 'day' | 'name' | 'bodyweight' | 'weight_kg' | 'reps'>[], now: Day): Answer {
  const used = 'Your best sets from the past 8 weeks';
  const [middle, start] = [addDays(now, -28), addDays(now, -56)];
  const best = new Map<string, { now: number; then: number }>();
  for (const s of sets) {
    const max = s.bodyweight ? null : estimatedMax(s.weight_kg, s.reps);
    if (max === null || s.day <= start || s.day > now) continue;
    const b = best.get(s.name) ?? { now: 0, then: 0 };
    if (s.day > middle) b.now = Math.max(b.now, max);
    else b.then = Math.max(b.then, max);
    best.set(s.name, b);
  }
  const both = [...best].filter(([, b]) => b.now > 0 && b.then > 0).map(([name, b]) => ({ name, change: b.now / b.then - 1 }));
  if (both.length === 0) {
    return { title: 'Too early to tell', text: 'I compare the last 4 weeks with the 4 before, so I need the same lift logged in both. Sets of 12 reps or fewer count.', used };
  }
  const percent = (x: number) => `${x > 0 ? '+' : '−'}${Math.abs(x * 100).toFixed(0)}%`;
  const list = both.sort((x, y) => y.change - x.change).slice(0, 4).map((b) => `${b.name} ${Math.abs(b.change) < 0.005 ? 'the same' : percent(b.change)}`).join(', ');
  const average = both.reduce((sum, b) => sum + b.change, 0) / both.length;
  if (average > 0.01) return { title: 'You are getting stronger', text: `${list}. What you do works, so keep adding a little weight or one more rep.`, used };
  if (average < -0.03) return { title: 'Your strength dipped', text: `${list}. Usual reasons are short sleep, too little food or no easy week. Fix those before you push harder.`, used };
  return { title: 'Holding steady', text: `${list}. To move up, try one more rep per set each week before you add weight.`, used };
}

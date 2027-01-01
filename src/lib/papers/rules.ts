/** The main advice in the app, with the papers it rests on. `grade` is about the advice, so it can be lower than that of its papers. */
import type { Area, Grade, SourceId } from './sources.ts';

export type Rule = {
  area: Area;
  advice: string;
  grade: Grade;
  papers: SourceId[];
  /** What is our own choice, or not known. */
  but?: string;
};

export const RULES: Rule[] = [
  { area: 'strength', advice: 'Lift heavy for 2 or 3 sets, at least twice a week, and stop with a few good reps left.', grade: 'strong', papers: ['acsm', 'failure', 'volume'] },
  { area: 'strength', advice: 'No gym? Use your own body, bands or a full backpack, make it harder step by step, and stop only when the last reps are hard.', grade: 'moderate', papers: ['loads', 'failure', 'bandwork', 'bodysquats', 'pushupbench'], but: 'For your heaviest single lift, heavy weights work better. The studies with light weights went on until nothing was left. Stopping just before that is our choice. We found no study that tested a backpack.' },
  { area: 'strength', advice: 'Rest 2 to 3 minutes between heavy sets.', grade: 'weak', papers: ['rest'], but: 'More than a minute seems enough for muscle size. Longer rests help you lift the same weight again.' },
  { area: 'strength', advice: 'Before a heavy barbell exercise, do 6 reps with 40 percent and 6 with 80 percent of your weight.', grade: 'weak', papers: ['warmsets'], but: 'Only the squat and the bench press were tested. We use it for the other barbell exercises too.' },
  { area: 'strength', advice: 'Push one thing for 4 weeks and keep the others alive with one or two sessions a week.', grade: 'weak', papers: ['keep', 'mix'], but: 'Keeping strength with one session is well supported. The order of the 4-week blocks is our choice, and no study tested it.' },
  { area: 'strength', advice: 'Take an easier week every fourth week.', grade: 'opinion', papers: ['deload', 'weekoff'], but: 'Easier means fewer sets. A whole week off made people slightly less strong.' },
  { area: 'strength', advice: 'Look back once a week and change the plan in small steps, by what you did and how you felt.', grade: 'weak', papers: ['adjust', 'feeling', 'variety'], but: 'Adjusting the weights works about as well as a fixed plan. Changing exercises by a weekly review is our own idea, and nobody tested it.' },
  { area: 'strength', advice: 'Lifting and cardio go together. Jump and sprint when you are fresh.', grade: 'moderate', papers: ['mix'] },

  { area: 'stamina', advice: 'Don’t run more than a tenth further than your longest run of the past 30 days.', grade: 'moderate', papers: ['spike'] },
  { area: 'stamina', advice: 'Keep most endurance training easy and do one hard session, such as 4 × 4 minutes.', grade: 'moderate', papers: ['easyrun', 'intervals'], but: 'The 4 × 4 study trained three times a week. Once a week helps less.' },
  { area: 'stamina', advice: 'Do slow hamstring lowers to protect your hamstrings.', grade: 'strong', papers: ['nordic'] },
  { area: 'stamina', advice: 'If you land hard, take slightly more and smaller steps.', grade: 'moderate', papers: ['cadence'] },
  { area: 'stamina', advice: 'Never swim alone, and get into cold water slowly.', grade: 'moderate', papers: ['coldwater'] },
  { area: 'stamina', advice: 'Go easy on sharply bent fingers when you climb, and train shoulders and elbows too.', grade: 'weak', papers: ['climber'] },

  { area: 'joints', advice: 'Pain up to 3 out of 10 is fine during care exercises, if it is back to normal the next morning.', grade: 'moderate', papers: ['painok', 'tendonsteps'], but: 'The next-morning check is common practice among physios. A fresh injury is a different story.' },
  { area: 'joints', advice: 'A sore knee tendon needs slow, heavier leg training with rest days, for at least 12 weeks.', grade: 'moderate', papers: ['tendonsteps', 'tendondose', 'kneetendon'], but: 'Let a doctor or physio check first that it really is the tendon.' },
  { area: 'joints', advice: 'Keep moving with long-lasting back pain. Strength, walking and other exercise all help a bit.', grade: 'moderate', papers: ['backmove', 'backstrong', 'backwalk'] },
  { area: 'joints', advice: 'There is no perfect posture. Change position often.', grade: 'moderate', papers: ['posture', 'deskbreak'] },
  { area: 'joints', advice: 'Train your neck and shoulders if your neck gets sore at a desk.', grade: 'moderate', papers: ['neckstrong', 'neckhour'] },
  { area: 'joints', advice: 'Practise balance to protect your ankles.', grade: 'moderate', papers: ['ankle'] },

  { area: 'moving', advice: 'Stretch each muscle for about 10 minutes a week, divided as you like.', grade: 'strong', papers: ['stretch'] },
  { area: 'moving', advice: 'Lifting through the full range makes you flexible too.', grade: 'strong', papers: ['range'] },
  { area: 'moving', advice: 'Hold stretches for less than a minute right before you lift or sprint.', grade: 'moderate', papers: ['warmup'] },
  { area: 'moving', advice: 'Skip the cold bath after strength training if you want bigger muscles.', grade: 'weak', papers: ['cold', 'sore'] },

  { area: 'food', advice: 'Eat about 1.6 g of protein a day for each kilo you weigh. A bit more helps while you lose weight.', grade: 'strong', papers: ['protein', 'proteinstand'] },
  { area: 'food', advice: 'Treat the calorie target as a first guess, and let your weight trend correct it.', grade: 'strong', papers: ['formula', 'burned', 'foodlog'], but: 'How the app corrects it is our own sum.' },
  { area: 'food', advice: 'When nobody weighed the food, log your best guess instead of nothing.', grade: 'weak', papers: ['plateguess', 'simplelog'], but: 'What lies on a normal plate in the app is our own estimate.' },
  { area: 'food', advice: 'Lose weight slowly, and never eat far too little for long.', grade: 'moderate', papers: ['deficit', 'lowfuel'] },
  { area: 'food', advice: 'To build muscle, eat only a little more than you burn.', grade: 'weak', papers: ['surplus', 'gainpace'] },
  { area: 'food', advice: 'Creatine, 3 to 5 g a day, is the one supplement with solid proof.', grade: 'strong', papers: ['creatine'], but: 'You don’t need it. Ask your doctor first if you have a kidney problem or take medicine.' },

  { area: 'sleep', advice: 'After a short night, leave out sprints, hard climbing and records.', grade: 'moderate', papers: ['sleeploss'], but: 'The studies show that skill drops. That this makes climbing and open water riskier is our conclusion.' },
  { area: 'sleep', advice: 'Between night shifts, plan 8 hours in bed. The afternoon and evening work well.', grade: 'moderate', papers: ['nighttime', 'nightsleep', 'nightfield'] },
  { area: 'sleep', advice: 'Have your last coffee about 9 hours before bed.', grade: 'moderate', papers: ['coffee'] },
  { area: 'sleep', advice: 'Finish hard training about 4 hours before bed. Easy training later is fine.', grade: 'moderate', papers: ['latehard', 'lateexercise'], but: 'Neither study looked at night workers.' },
  { area: 'sleep', advice: 'Eat your main meals by day, and keep it small at night.', grade: 'weak', papers: ['nightfood', 'nightguide'] },
  { area: 'sleep', advice: 'If you work nights for a long time, get regular check-ups.', grade: 'moderate', papers: ['nightrisk', 'nightheart', 'nightsun'] },

  { area: 'tests', advice: 'Move for 150 minutes a week or more, plus strength on two days.', grade: 'strong', papers: ['who'] },
  { area: 'tests', advice: 'After a fever or a real infection, wait 5 to 7 days after you feel well, then start easy.', grade: 'opinion', papers: ['illness'] },
  { area: 'tests', advice: 'Read your scores as a rough map, not as a medical test.', grade: 'moderate', papers: ['twelvemin', 'liftnorms'], but: 'Where 100 sits is our choice. For most of the scores there are no good numbers for the general public.' },
  { area: 'tests', advice: 'Train to music if you like it, and pick training you enjoy.', grade: 'moderate', papers: ['music', 'motivation'] },
];

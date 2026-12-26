/**
 * Health and training of women. Most sports science was done on men, so these papers fill a gap.
 * Averages in them describe groups, never one woman.
 */
import type { LinkedPaper, Paper } from './types.ts';

export const WOMEN_PAPERS: Paper[] = [
  {
    id: 'PMC11869894', shelf: 'women', name: 'Do women build muscle like men?', level: 2, who: 'both', trust: 'strong',
    tip: 'Two words decide this paper: absolute (how many grams) and relative (how many percent). Watch which one each sentence is about.',
    purpose: 'Men have about ten times as much testosterone. Many people think women can therefore hardly build muscle. The authors checked it.',
    method: 'They put 29 studies into one sum. In each one, women and men aged 18 to 45 did the same strength training, for 6 to 24 weeks, and their muscles were measured before and after.',
    found: 'In percent, women and men grew the same. Men gained slightly more in total, because they started with more muscle. It is like two savings accounts with the same interest: the fuller one grows by more coins, but both grow just as well.',
    limits: ['Only 6 of the 29 studies were with people who already trained. For advanced lifters it is less sure.', 'What happens in the different kinds of muscle fibres comes from only 170 people and is shaky.', 'It is about muscle size, not about strength.', 'Three of the authors earn money in the fitness world. They say so openly.'],
    use: 'A woman doesn’t need a special “women’s programme” to build muscle. The authors say the plan should follow her goals and what she likes, not her sex.',
    words: [['Absolute', 'Counted in real size, such as centimetres or grams.'], ['Relative', 'Counted in percent of where you started.'], ['Moderator', 'Something that could change the result, such as training experience.'], ['Posterior probability', 'How sure the sum is, in percent, that a difference points in one direction.'], ['Estradiol', 'The main oestrogen. It may help muscle too.']],
  },
  {
    id: 'PMC4596414', shelf: 'women', name: 'Iron and the female athlete', level: 1, who: 'women', trust: 'weak',
    tip: 'Read the part about the three stages first. It shows why someone can be low on iron long before a normal blood count looks wrong.',
    purpose: 'Women lose iron with every period, and hard training costs some too. Pills can upset the stomach. The authors looked at whether food can do the job.',
    method: 'Three researchers read the studies on iron from food in active women and wrote down what they found. There is no big sum at the end, because the studies are few, small and all different.',
    found: 'Depending on where the line is drawn, about 18 to 57 percent of female athletes have low iron stores. The body takes up iron from meat best, up to 40 percent of it, and from plants only 2 to 20 percent. Vitamin C helps. Tea, coffee and calcium get in the way. Whether iron from food makes athletes faster is not clear.',
    limits: ['Some of the studies had fewer than ten women in a group.', 'Every study draws the line for “low” somewhere else. That is why the numbers are so far apart.', 'It is from 2015, so newer studies are missing.', 'It is the authors’ own reading of the studies, not a sum.'],
    use: 'Tired for weeks, or heavy periods? A doctor can check iron with a simple blood test. Don’t take iron pills on a guess, because too much iron harms. With food: lentils or meat together with peppers or an orange, and tea or coffee not with the meal but some time after it.',
    words: [['Ferritin', 'The iron store in the body. The pantry, not the plate.'], ['Haemoglobin', 'The part of the blood that carries oxygen. It needs iron.'], ['Anaemia', 'Too little haemoglobin. The last stage, when the pantry has been empty for a while.'], ['Haem and non-haem iron', 'Iron from meat and fish, and iron from plants. The body takes up the first more easily.'], ['Bioavailability', 'How much of what you eat really arrives in the body.']],
  },
  {
    id: 'PMC7146210', shelf: 'women', name: 'When the body gets too little fuel', level: 2, who: 'both', trust: 'moderate',
    tip: 'Notice how often the authors say that measuring this is difficult. That is honest, and it is the weak spot of the whole field.',
    purpose: 'Some people train a lot and eat too little for it, often without noticing. The authors collected what that does to health and sport.',
    method: 'They read the studies from 2017 to 2019 about eating enough for training, and updated their older review. Most of these studies looked at athletes at one single moment.',
    found: 'If too little energy is left after training, the body saves. It turns down what it doesn’t need today: periods can become irregular or stop, bones can get weaker, and performance can suffer. In the studies, 22 to 58 percent of athletes were short of energy. Men are affected too, but have been studied much less.',
    limits: ['Most studies are a photo, not a film. They can’t show what came first.', 'Eating and training were often written down by the athletes themselves, and people forget things.', 'Most of them are athletes who train hard. For someone who trains twice a week, the numbers don’t fit.', 'There is no simple test that says yes or no.'],
    use: 'A missing period in someone who trains is a warning light, not a sign of being fit. It deserves a doctor. Pregnancy and other causes are possible too. Eating enough is part of training. If food and weight become a constant worry, talking to a professional helps.',
    words: [['Energy availability', 'What is left for the body after training. Your pay after the rent.'], ['RED-S', 'Relative energy deficiency in sport: everything that goes wrong when the fuel is short for long.'], ['Female athlete triad', 'Three things that hang together: too little energy, missing periods and weak bones.'], ['Fat-free mass', 'Everything in the body that isn’t fat.'], ['Cross-sectional study', 'A look at one single moment.']],
  },
  {
    id: 'PMC7497427', shelf: 'women', name: 'Does the cycle change performance?', level: 3, who: 'women', trust: 'weak',
    tip: 'Many videos promise a training plan for each week of the cycle. Look for the sentence about general guidelines at the end of the abstract.',
    purpose: 'Hormones rise and fall during the month. The authors wanted to know whether strength and stamina do the same.',
    method: 'They put 78 studies with 1,193 women into the review. The women were 18 to 40, had regular cycles and used no hormones. They were tested in different weeks of the cycle, and the results were compared.',
    found: 'On average, performance was a tiny bit lower in the first days of the period. So tiny that most women wouldn’t notice it. With only the better studies, almost nothing was left. The authors say there is no general rule, and each woman should go by how she feels.',
    limits: ['Only 8 percent of the studies were of high quality.', 'Many only counted days to guess the week of the cycle. That is often wrong without a blood or urine test.', 'About 14 women took part in the average study.', 'An average of nearly zero can hide women who feel a lot and women who feel nothing.', 'It says nothing about irregular cycles or the pill.'],
    use: 'Nobody has to follow a “cycle plan”. Someone who feels strong on day 2 can lift heavy. Someone with cramps can take it easy. Asking “how do you feel today?” beats any calendar.',
    words: [['Eumenorrheic', 'With a regular, healthy cycle.'], ['Follicular phase', 'The first part, from the period until the egg is released.'], ['Ovulation', 'The moment the egg is released.'], ['Luteal phase', 'The second part, after ovulation until the next period.'], ['Oestrogen and progesterone', 'The two hormones that rise and fall during the cycle.'], ['Credible interval (CrI)', 'The range in which the true answer probably lies.']],
  },
  {
    id: 'PMC7497464', shelf: 'women', name: 'The pill and performance', level: 3, who: 'women', trust: 'weak',
    tip: 'It makes two comparisons: women with the pill against women without it, and the same women on pill days against break days. Keep them apart.',
    purpose: 'In one survey, about half of elite female athletes used hormonal contraception, mostly the pill. Nobody could say clearly what that does to sport.',
    method: 'They put 42 studies with 590 women into one review. Most compared one group on the pill with another group that didn’t take it.',
    found: 'Women on the pill did very slightly worse on average, so slightly that it hardly matters in real life. Pill days and break days were the same. The authors say there is no reason to advise for or against the pill because of sport.',
    limits: ['The two groups were different women. Anything else that differs between them could be the reason.', 'Only one study decided by lot who got the pill, with 7 women in each group.', '83 percent of the studies were not of high quality.', 'There are many kinds of pills, and they were thrown into one pot.', 'It is about pills only, not about the coil, implant or injection.'],
    use: 'Sport is a poor reason to start or stop the pill. Preventing pregnancy, cramps, side effects and her own wishes weigh much more. It is her decision, together with a doctor.',
    words: [['Endogenous', 'Made by the body itself.'], ['Exogenous', 'Coming from outside, such as from a pill.'], ['Withdrawal bleed', 'The bleeding in the break from the pill. It isn’t a real period.'], ['Pseudo-phase', 'The weeks of the pill packet. “Pseudo”, because the body’s own cycle is asleep.'], ['Between-group and within-group', 'Comparing different people, or the same people at different times.']],
  },
  {
    id: 'PMC11755451', shelf: 'women', name: 'Period pain and exercise', level: 1, who: 'women', trust: 'weak',
    tip: 'This is a scoping review. It draws a map of what has been studied. It doesn’t measure how well it works.',
    purpose: 'Between 50 and 90 percent of women who menstruate know period pain. Many want something besides painkillers. The authors looked at which kinds of exercise have been tried.',
    method: 'They searched four databases and found only 9 papers that fitted, with 875 women. More than half looked at students in their twenties.',
    found: 'Cardio such as walking, swimming or cycling was tried most often. Yoga, stretching and core strength were tried too. Most of the studies aimed at less pain, and the authors find the first signs promising. They could not say which kind or how much works best.',
    limits: ['9 papers are very few, and one of them is only a guideline.', 'Each study did something else, so they can’t be compared.', 'Only one was about pain caused by an illness such as endometriosis.', 'The authors themselves found odd numbers in one study: women far past menopause.'],
    use: 'Gentle movement is worth a try if it feels good, and rest is just as fine. Pain that stops her from living her day, gets worse, or doesn’t get better with normal painkillers belongs with a doctor. According to this paper, it takes 7 to 10 years on average until endometriosis is found. So take the pain seriously and believe her.',
    words: [['Dysmenorrhea', 'The medical word for period pain.'], ['Primary', 'Pain without another illness behind it.'], ['Secondary', 'Pain that comes from an illness, such as endometriosis.'], ['Endometriosis', 'Tissue like the lining of the womb grows in other places and hurts.'], ['Endorphins', 'The body’s own painkillers.'], ['Scoping review', 'A map of the research: what is there, and where are the holes?']],
  },
  {
    id: 'PMC9288689', shelf: 'women', name: 'Moving during pregnancy', level: 2, who: 'women', trust: 'weak',
    tip: 'Table 4 is quick to read: it lists for each study whether something changed. Count the “No changes”.',
    purpose: 'Many pregnant women hear little about sport from their doctors and look it up on the internet. The authors collected what the newest experiments show.',
    method: 'They searched four databases for experiments from 2017 to 2022, in which pregnant women were put into groups by lot. 20 were left, with 20 to 1,023 women each.',
    found: '11 of the 20 found something good, such as less back pain, less weight gain or fewer cases of pregnancy diabetes. The others mostly found no difference. The authors recommend moderate exercise during the whole pregnancy, and mention the usual advice of at least 150 minutes a week.',
    limits: ['The authors rated most of the proof as low or very low quality.', 'The exercise was different in every study: water, weights, walking, even an app.', 'They only searched five years and only papers that are free to read.', 'The women in such studies are usually healthy. For a pregnancy with problems, other rules count.'],
    use: 'For most healthy pregnancies, moderate movement is a good thing. “Moderate” means she can still talk. But she should ask her doctor or midwife first, and stop and call them with bleeding, pain, dizziness or fluid.',
    words: [['RCT', 'Randomised controlled trial: groups by lot, one of them without the training.'], ['Gestation', 'The time of the pregnancy, counted in weeks.'], ['Gestational diabetes', 'High blood sugar that starts in pregnancy.'], ['Pre-eclampsia', 'A dangerous rise of blood pressure in pregnancy.'], ['GRADE', 'A school mark for proof, from very low to high.'], ['Postpartum', 'The time after the birth.']],
  },
];

export const WOMEN_LINKS: LinkedPaper[] = [
  {
    id: 'PMC8329328', shelf: 'women', name: 'Why women tear this knee ligament more', level: 2, who: 'women', trust: 'opinion',
    title: 'Why Female Athletes Injure Their ACL’s More Frequently? What can we do to mitigate their risk?', authors: 'Silvers-Granelli', journal: 'International Journal of Sports Physical Therapy', year: 2021, licence: 'CC BY-NC-SA 4.0',
    purpose: 'The front cross ligament in the knee tears more often in women who play sport. The author asks why, and what helps.',
    method: 'One expert who has worked on this for years sums up the research and gives an opinion. It is an editorial, not a study.',
    found: 'At the same sport, women tear it several times as often. Special warm-ups with strength, jumping and landing cut these injuries by 55 to 88 percent in the studies named there. Done less than once a week, they did almost nothing. The author adds that it isn’t only the body: girls often get worse coaching, equipment and care.',
    limits: ['One person chose the studies, and has worked on such warm-ups for years.', 'The numbers come from many different sports and ages, so the range is wide.', 'It explains possible reasons. It doesn’t prove which one counts most.'],
    use: 'For soccer or basketball: a warm-up with strength, balance and soft landings, more than once a week and all season long. The paper on the FIFA 11+ warm-up in this app shows one way to do it.',
    words: [['ACL', 'Anterior cruciate ligament. A strong rope in the middle of the knee that holds it when you turn.'], ['Neuromuscular training', 'Teaching muscles and nerves to react well together.'], ['Knee valgus', 'The knee falling inwards.'], ['Compliance', 'Whether people really do the programme.']],
  },
];

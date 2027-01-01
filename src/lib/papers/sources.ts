/**
 * Every study and guideline behind the app's advice, opened and read before it
 * was added here. Add a paper only after checking that it says what `finding`
 * claims. `finding` and `limit` are our own words.
 */

/** How sure the science is about the finding, not how good the paper is. */
export const GRADES = {
  strong: { name: 'Strong proof', text: 'Many good studies agree.' },
  moderate: { name: 'Fair proof', text: 'Several studies point the same way, but the size of the effect is not certain.' },
  weak: { name: 'Thin proof', text: 'Few, small or mixed studies. It could still change.' },
  opinion: { name: 'Expert opinion', text: 'Experienced people agree, but nobody has tested it well.' },
} as const;
export type Grade = keyof typeof GRADES;

export const AREAS = {
  strength: 'Strength',
  stamina: 'Stamina',
  joints: 'Joints',
  moving: 'Moving',
  food: 'Food',
  sleep: 'Sleep',
  tests: 'Health',
} as const;
export type Area = keyof typeof AREAS;

export type Paper = {
  area: Area;
  title: string;
  /** First author, or the organisation. */
  by: string;
  year: number;
  journal: string;
  kind: 'guideline' | 'review' | 'trial' | 'study' | 'opinion';
  grade: Grade;
  finding: string;
  /** What the paper can't tell you. */
  limit: string;
  url: string;
  /** PubMed Central number, when the whole paper is free to read there. */
  pmcid?: string;
  /** Only papers with a licence that allows it may be copied into the app. */
  licence?: 'CC BY' | 'CC BY-NC' | 'CC BY-NC-ND';
  /** A good first read for someone without a science background. */
  read?: true;
};

const doi = (id: string) => `https://doi.org/${id}`;

export const PAPERS = {
  // Strength and muscle
  acsm: {
    area: 'strength', title: 'Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults: An Overview of Reviews',
    by: 'American College of Sports Medicine', year: 2026, journal: 'Medicine & Science in Sports & Exercise', kind: 'guideline', grade: 'strong',
    finding: 'For strength: heavy weights, 2 or 3 sets, at least twice a week, early in the session. For muscle size: 10 or more sets a week. Going until you can’t lift any more is not needed.',
    limit: 'It pools 137 reviews of healthy adults. It says little about people with sore joints.',
    url: doi('10.1249/MSS.0000000000003897'), pmcid: 'PMC12965823', licence: 'CC BY-NC-ND',
  },
  volume: {
    area: 'strength', title: 'The resistance training dose response: meta-regressions exploring the effects of weekly volume and frequency on muscle hypertrophy and strength gains',
    by: 'Pelland', year: 2026, journal: 'Sports Medicine', kind: 'review', grade: 'moderate',
    finding: 'More weekly sets build more muscle, but every extra set adds a bit less. For strength the extra sets run out of use sooner.',
    limit: 'The 67 studies tested mostly young men, 25 years old on average.',
    url: 'https://sponet.de/sponet/Record/4097139?lng=en',
  },
  loads: {
    area: 'strength', title: 'Resistance Training Load Effects on Muscle Hypertrophy and Strength Gain: Systematic Review and Network Meta-analysis',
    by: 'Lopez', year: 2021, journal: 'Medicine & Science in Sports & Exercise', kind: 'review', grade: 'moderate',
    finding: 'Muscles grew about the same with light, medium and heavy weights. Strength in one heavy lift grew more with medium and heavy ones.',
    limit: '28 studies, most of them of low quality, with 747 healthy adults. In all of them, people went on until they couldn’t lift any more.',
    url: doi('10.1249/MSS.0000000000002585'), pmcid: 'PMC8126497', licence: 'CC BY-NC-ND',
  },
  bandwork: {
    area: 'strength', title: 'Effects of training with elastic resistance versus conventional resistance on muscular strength: A systematic review and meta-analysis',
    by: 'Lopes', year: 2019, journal: 'SAGE Open Medicine', kind: 'review', grade: 'weak',
    finding: 'Training with elastic bands made people about as much stronger as machines and dumbbells did.',
    limit: 'Only eight small studies, with very different groups of people.',
    url: doi('10.1177/2050312119831116'), pmcid: 'PMC6383082', licence: 'CC BY-NC',
  },
  bodysquats: {
    area: 'strength', title: 'Effects of progressive body-weight versus barbell back squat training on strength, hypertrophy and body fat among sedentary young women',
    by: 'Wei', year: 2023, journal: 'Scientific Reports', kind: 'trial', grade: 'weak',
    finding: 'In 6 weeks, squats without weight that got harder step by step made legs about as strong and thick as squats with a barbell.',
    limit: 'Only 13 young women who didn’t train before, so a real difference could be missed. The hardest steps were on one leg.',
    url: doi('10.1038/s41598-023-40319-x'), pmcid: 'PMC10439966', licence: 'CC BY',
  },
  pushupbench: {
    area: 'strength', title: 'Low-load bench press and push-up induce similar muscle hypertrophy and strength gain',
    by: 'Kikuchi', year: 2017, journal: 'Journal of Exercise Science & Fitness', kind: 'trial', grade: 'weak',
    finding: 'After 8 weeks, push-ups grew chest, triceps and bench press strength about as much as a light bench press did.',
    limit: 'Only 18 young men. Both were light: push-ups were made easier, for example on the knees, to match 40 percent of the best bench press.',
    url: doi('10.1016/j.jesf.2017.06.003'), pmcid: 'PMC5812864', licence: 'CC BY-NC-ND',
  },
  failure: {
    area: 'strength', title: 'Exploring the Dose-Response Relationship Between Estimated Resistance Training Proximity to Failure, Strength Gain, and Muscle Hypertrophy: A Series of Meta-Regressions',
    by: 'Robinson', year: 2024, journal: 'Sports Medicine', kind: 'review', grade: 'moderate',
    finding: 'Strength grows about the same whether you stop early or late in a set. Muscle size grows a little more when you stop closer to your limit.',
    limit: 'How close people were to their limit was estimated from the descriptions of the studies.',
    url: doi('10.1007/s40279-024-02069-2'),
  },
  rest: {
    area: 'strength', title: 'Give it a rest: a systematic review with Bayesian meta-analysis on the effect of inter-set rest interval duration on muscle hypertrophy',
    by: 'Singer', year: 2024, journal: 'Frontiers in Sports and Active Living', kind: 'review', grade: 'weak',
    finding: 'Resting longer than a minute between sets may give a little more muscle. Past 90 seconds there was no clear extra.',
    limit: 'Only nine studies, and the difference is small.',
    url: doi('10.3389/fspor.2024.1429789'), licence: 'CC BY',
  },
  warmsets: {
    area: 'strength', title: 'The Role of Specific Warm-up during Bench Press and Squat Exercises: A Novel Approach',
    by: 'Ribeiro', year: 2020, journal: 'International Journal of Environmental Research and Public Health', kind: 'trial', grade: 'weak',
    finding: 'A set of 6 at 80 percent of the training weight prepared people best for squats. For the bench press, 6 at 40 percent and then 6 at 80 percent did. Only the light set was the worst choice.',
    limit: '40 trained young men, two exercises, and small differences.',
    url: doi('10.3390/ijerph17186882'), pmcid: 'PMC7558980', licence: 'CC BY',
  },
  // Which muscles light up in the 3D films (library/clips.ts)
  deepsquat: {
    area: 'strength', title: 'Effects of squat training with different depths on lower limb muscle volumes',
    by: 'Kubo', year: 2019, journal: 'European Journal of Applied Physiology', kind: 'trial', grade: 'weak',
    finding: 'After 10 weeks of full squats the front of the thigh, the backside and the inner thigh had grown. The hamstrings and the long muscle down the front of the thigh had not.',
    limit: '17 young men, with a barbell. Full and half squats were compared, bodyweight squats were not.',
    url: doi('10.1007/s00421-019-04181-y'),
  },
  pushupwork: {
    area: 'strength', title: 'Shoulder electromyography activity during push-up variations: a scoping review',
    by: 'Kowalski', year: 2021, journal: 'Shoulder & Elbow', kind: 'review', grade: 'moderate',
    finding: 'In 30 studies the triceps and the chest worked hardest in a normal push-up. The serratus, on the side of the ribs, works too.',
    limit: 'It measured the electrical signal of five muscles, not growth. The front of the shoulder was not one of them.',
    url: doi('10.1177/17585732211019373'), pmcid: 'PMC9121296', licence: 'CC BY-NC',
  },
  rowwork: {
    area: 'strength', title: 'Variations in muscle activation levels during traditional latissimus dorsi weight training exercises: An experimental study',
    by: 'Lehman', year: 2004, journal: 'Dynamic Medicine', kind: 'study', grade: 'weak',
    finding: 'A seated row worked the middle trapezius and rhomboids harder than a pulldown, and the lats at least as much.',
    limit: '12 young men held a cable row still for 10 seconds. A dumbbell row was not measured.',
    url: doi('10.1186/1476-5918-3-4'), pmcid: 'PMC449729',
  },
  deadliftwork: {
    area: 'strength', title: 'Electromyographic activity in deadlift exercise and its variants. A systematic review',
    by: 'Martín-Fuentes', year: 2020, journal: 'PLOS ONE', kind: 'review', grade: 'weak',
    finding: 'Deadlifts with nearly straight knees, like the Romanian one, work the back of the thighs hardest. The normal deadlift does more for the front of the thighs and the lower back.',
    limit: 'Of its 19 studies only two tested the Romanian deadlift, and they measured in different ways.',
    url: doi('10.1371/journal.pone.0229507'), pmcid: 'PMC7046193', licence: 'CC BY',
  },
  pullupwork: {
    area: 'strength', title: 'Electromyographical Comparison of a Traditional, Suspension Device, and Towel Pull-Up',
    by: 'Snarr', year: 2017, journal: 'Journal of Human Kinetics', kind: 'study', grade: 'weak',
    finding: 'In a normal pull-up the lats, the middle trapezius and the back of the shoulder all worked hard, and the biceps less.',
    limit: 'Only 15 trained people and four muscles. The signal of the shoulder differed a lot from person to person.',
    url: doi('10.1515/hukin-2017-0068'), pmcid: 'PMC5548150',
  },
  benchwork: {
    area: 'strength', title: 'A systematic review of surface electromyography analyses of the bench press movement task',
    by: 'Stastny', year: 2017, journal: 'PLOS ONE', kind: 'review', grade: 'moderate',
    finding: 'In 14 studies the chest and the triceps worked about equally hard in a bench press, and clearly harder than the front of the shoulder.',
    limit: 'It is about the flat barbell bench press. The studies measured in different ways.',
    url: doi('10.1371/journal.pone.0171632'), pmcid: 'PMC5295722', licence: 'CC BY',
  },
  inclinework: {
    area: 'strength', title: 'Effect of Five Bench Inclinations on the Electromyographic Activity of the Pectoralis Major, Anterior Deltoid, and Triceps Brachii during the Bench Press Exercise',
    by: 'Rodríguez-Ridao', year: 2020, journal: 'International Journal of Environmental Research and Public Health', kind: 'study', grade: 'weak',
    finding: 'The upper chest worked hardest with the bench tilted up 30 degrees. Steeper than 45 degrees, the front of the shoulder took over from the chest.',
    limit: '30 trained adults, one session, a medium weight. It measured the signal, not growth.',
    url: doi('10.3390/ijerph17197339'), pmcid: 'PMC7579505', licence: 'CC BY',
  },
  presswork: {
    area: 'strength', title: 'Front vs Back and Barbell vs Machine Overhead Press: An Electromyographic Analysis and Implications For Resistance Training',
    by: 'Coratella', year: 2022, journal: 'Frontiers in Physiology', kind: 'study', grade: 'weak',
    finding: 'It compared overhead presses in front of and behind the head. In front, the chest helps more. Behind, the side and back of the shoulder work more.',
    limit: 'Only 8 competitive bodybuilders. It compared versions of the press, not which muscle works hardest.',
    url: doi('10.3389/fphys.2022.825880'), pmcid: 'PMC9354811', licence: 'CC BY',
  },
  lateralwork: {
    area: 'strength', title: 'An Electromyographic Analysis of Lateral Raise Variations and Frontal Raise in Competitive Bodybuilders',
    by: 'Coratella', year: 2020, journal: 'International Journal of Environmental Research and Public Health', kind: 'study', grade: 'weak',
    finding: 'The side of the shoulder worked harder in a lateral raise with a normal grip than in a front raise or with bent elbows.',
    limit: 'Only 10 competitive bodybuilders, in one session.',
    url: doi('10.3390/ijerph17176015'), pmcid: 'PMC7503819', licence: 'CC BY',
  },
  dipwork: {
    area: 'strength', title: 'Bench, Bar, and Ring Dips: Do Kinematics and Muscle Activity Differ?',
    by: 'McKenzie', year: 2022, journal: 'International Journal of Environmental Research and Public Health', kind: 'study', grade: 'weak',
    finding: 'Dips between bars made the muscles peak higher than dips on a bench, which mostly hit the triceps and bend the shoulder further back.',
    limit: '13 experienced men, four repetitions each.',
    url: doi('10.3390/ijerph192013211'), pmcid: 'PMC9603242', licence: 'CC BY',
  },
  curlwork: {
    area: 'strength', title: 'Biceps Brachii and Brachioradialis Excitation in Biceps Curl Exercise: Different Handgrips, Different Synergy',
    by: 'Coratella', year: 2023, journal: 'Sports', kind: 'study', grade: 'weak',
    finding: 'With the palms up, the biceps and the big forearm muscle worked harder than with the palms facing each other or down.',
    limit: 'Only 10 competitive bodybuilders. The deeper elbow bender, the brachialis, was not measured.',
    url: doi('10.3390/sports11030064'), pmcid: 'PMC10054060', licence: 'CC BY',
  },
  pullapartwork: {
    area: 'joints', title: 'Band Pull-Apart Exercise: Effects of Movement Direction and Hand Position on Shoulder Muscle Activity',
    by: 'Fukunaga', year: 2022, journal: 'International Journal of Sports Physical Therapy', kind: 'study', grade: 'weak',
    finding: 'Pulling a band apart works the back of the shoulder, all three parts of the trapezius and the infraspinatus. Turning your palms changes which of them works more.',
    limit: 'Only 10 healthy men and a medium band. The rhomboids were not measured.',
    url: doi('10.26603/001c.33026'), pmcid: 'PMC8975561', licence: 'CC BY-NC',
  },
  squatkinds: {
    area: 'strength', title: 'The Activation of Gluteal, Thigh, and Lower Back Muscles in Different Squat Variations Performed by Competitive Bodybuilders: Implications for Resistance Training',
    by: 'Coratella', year: 2021, journal: 'International Journal of Environmental Research and Public Health', kind: 'study', grade: 'weak',
    finding: 'With the bar in front, the backside and part of the lower back worked harder on the way down than in back squats. The long muscle down the front of the thigh worked harder on the way up.',
    limit: 'Only 10 competitive bodybuilders. It measured the signal, not growth.',
    url: doi('10.3390/ijerph18020772'), pmcid: 'PMC7831128', licence: 'CC BY',
  },
  splitsquatwork: {
    area: 'strength', title: 'Muscle Activity in Single- vs. Double-Leg Squats',
    by: 'DeForest', year: 2014, journal: 'International Journal of Exercise Science', kind: 'study', grade: 'weak',
    finding: 'A split squat with half the weight worked the thigh and the backside about as hard as a back squat. Only one of the hamstrings worked less.',
    limit: 'Only 9 trained men.',
    url: doi('10.70252/MXVZ7653'), pmcid: 'PMC4831851',
  },
  splitsquathip: {
    area: 'strength', title: 'Rear Leg-derived Moment Contributes to Resistance Against Hip Extension in Bulgarian Split Squats',
    by: 'Arakawa', year: 2025, journal: 'International Journal of Exercise Science', kind: 'study', grade: 'weak',
    finding: 'In a Bulgarian split squat the back leg adds load to the hip of the front leg, even when your body stays upright.',
    limit: 'Only 9 trained men, without weights. It measured forces, not muscles.',
    url: doi('10.70252/NEXQ5666'), pmcid: 'PMC12408075',
  },
  onelegwork: {
    area: 'strength', title: 'Electromyographic activity in the gluteus medius, gluteus maximus, biceps femoris, vastus lateralis, vastus medialis and rectus femoris during the Monopodal Squat, Forward Lunge and Lateral Step-Up exercises',
    by: 'Muyor', year: 2020, journal: 'PLOS ONE', kind: 'study', grade: 'weak',
    finding: 'In one-leg squats, lunges and step-ups the front of the thigh worked hardest, then the side of the hip and the backside. The one-leg squat was the hardest of the three.',
    limit: '20 active people. The step-up went sideways, not forward.',
    url: doi('10.1371/journal.pone.0230841'), pmcid: 'PMC7112217', licence: 'CC BY',
  },
  stepdownwork: {
    area: 'joints', title: 'An exploration of the differences in hip strength, gluteus medius activity, and trunk, pelvis, and lower-limb biomechanics during different functional tasks',
    by: 'Sinsurin', year: 2020, journal: 'International Biomechanics', kind: 'study', grade: 'weak',
    finding: 'The side of the hip works harder when you step down from a step than when you walk. It keeps your pelvis level.',
    limit: '20 healthy people. The side of the hip was the only muscle it measured.',
    url: doi('10.1080/23335432.2020.1728381'), pmcid: 'PMC8130717', licence: 'CC BY',
  },
  legpresswork: {
    area: 'strength', title: 'Evaluation of the Lower Limb Muscles’ Electromyographic Activity during the Leg Press Exercise and Its Variants: A Systematic Review',
    by: 'Martín-Fuentes', year: 2020, journal: 'International Journal of Environmental Research and Public Health', kind: 'review', grade: 'moderate',
    finding: 'The front of the thigh works hardest in a leg press, and more so the deeper your knees bend.',
    limit: 'The studies placed the feet and the seat in different ways, so small changes could not be judged.',
    url: doi('10.3390/ijerph17134626'), pmcid: 'PMC7369968', licence: 'CC BY',
  },
  legextgrowth: {
    area: 'strength', title: 'Drop-Set Training Elicits Differential Increases in Non-Uniform Hypertrophy of the Quadriceps in Leg Extension Exercise',
    by: 'Varović', year: 2021, journal: 'Sports', kind: 'trial', grade: 'weak',
    finding: 'After 8 weeks of leg extensions the front of the thigh had grown, also the long muscle down the middle.',
    limit: '16 active young men. Two of the four parts of the thigh were measured.',
    url: doi('10.3390/sports9090119'), pmcid: 'PMC8473065', licence: 'CC BY',
  },
  legcurlgrowth: {
    area: 'strength', title: 'Greater Hamstrings Muscle Hypertrophy but Similar Damage Protection after Training at Long versus Short Muscle Lengths',
    by: 'Maeo', year: 2021, journal: 'Medicine & Science in Sports & Exercise', kind: 'trial', grade: 'moderate',
    finding: 'After 12 weeks of leg curls the hamstrings had grown on a scan: 14 percent when seated and 9 percent when lying down.',
    limit: '20 healthy adults who trained each leg in another position.',
    url: doi('10.1249/MSS.0000000000002523'), pmcid: 'PMC7969179', licence: 'CC BY-NC-ND',
  },
  calfgrowth: {
    area: 'strength', title: 'Triceps surae muscle hypertrophy is greater after standing versus seated calf-raise training',
    by: 'Kinoshita', year: 2023, journal: 'Frontiers in Physiology', kind: 'trial', grade: 'moderate',
    finding: 'After 12 weeks the big calf muscle had grown about 10 percent with calf raises on a straight leg, and almost nothing when seated. The deep calf muscle grew a little in both.',
    limit: '14 untrained adults, measured with a scan.',
    url: doi('10.3389/fphys.2023.1272106'), pmcid: 'PMC10753835', licence: 'CC BY',
  },
  bridgework: {
    area: 'strength', title: 'Supine Bridge Exercise: A Narrative Review of the Literature (Part I)',
    by: 'Colonna', year: 2025, journal: 'Cureus', kind: 'review', grade: 'weak',
    finding: 'A bridge on one leg works the backside almost twice as hard as one on two legs. With the feet closer to you the backside does more and the hamstrings less.',
    limit: 'The authors chose the studies themselves instead of searching for all of them.',
    url: doi('10.7759/cureus.80349'), pmcid: 'PMC11981018', licence: 'CC BY',
  },
  glutegrowth: {
    area: 'strength', title: 'The impact of resistance training on gluteus maximus hypertrophy: a systematic review and meta-analysis',
    by: 'Krause Neto', year: 2025, journal: 'Frontiers in Physiology', kind: 'review', grade: 'moderate',
    finding: 'In most of 12 studies the backside grew, for example with hip thrusts, deep squats and leg presses. If it is your main goal, the authors put the hip thrust first.',
    limit: 'Very different exercises and programs. Two of the 12 studies come from a research group that had other papers withdrawn.',
    url: doi('10.3389/fphys.2025.1542334'), pmcid: 'PMC12018462', licence: 'CC BY',
  },
  nordicwork: {
    area: 'strength', title: 'Cross-sectional Study of EMG and EMG Rise During Fast and Slow Hamstring Exercises',
    by: 'Krommes', year: 2021, journal: 'International Journal of Sports Physical Therapy', kind: 'study', grade: 'weak',
    finding: 'The slow hamstring lower switched the hamstrings on faster and harder than leg curls did.',
    limit: '23 active men, and only one of the hamstrings was measured.',
    url: doi('10.26603/001c.25364'), pmcid: 'PMC8329323',
  },
  swingwork: {
    area: 'strength', title: 'Medio-Lateral Hamstring Muscle Activity in Unilateral vs. Bilateral Strength Exercises in Female Team Handball Players – A Cross-Sectional Study',
    by: 'Sørensen', year: 2021, journal: 'International Journal of Sports Physical Therapy', kind: 'study', grade: 'weak',
    finding: 'Kettlebell swings, Romanian deadlifts and hip thrusts all made the hamstrings work hard. Swings and deadlifts did more for the inner one.',
    limit: '21 female handball players. Only the hamstrings were measured.',
    url: doi('10.26603/001c.24150'), pmcid: 'PMC8168984',
  },
  backextwork: {
    area: 'strength', title: 'Posterior muscle chain activity during various extension exercises: an observational study',
    by: 'De Ridder', year: 2013, journal: 'BMC Musculoskeletal Disorders', kind: 'study', grade: 'weak',
    finding: 'When people lifted their upper body, the back muscles worked hardest and the backside less.',
    limit: '14 healthy people with a medium weight. People with back pain were not tested.',
    url: doi('10.1186/1471-2474-14-204'), pmcid: 'PMC3716991', licence: 'CC BY',
  },
  corework: {
    area: 'strength', title: 'Muscle Activation Among Supine, Prone, and Side Position Exercises With and Without a Swiss Ball',
    by: 'Escamilla', year: 2016, journal: 'Sports Health', kind: 'study', grade: 'weak',
    finding: 'Planks and crunches worked the front of the belly most. Side planks did more for the side of the belly and the lower back.',
    limit: '18 people, in one session.',
    url: doi('10.1177/1941738116653931'), pmcid: 'PMC4922527',
  },
  rolloutwork: {
    area: 'strength', title: 'Core Muscle Activation in Suspension Training Exercises',
    by: 'Cugliari', year: 2017, journal: 'Journal of Human Kinetics', kind: 'study', grade: 'weak',
    finding: 'Of four hard belly exercises, rolling out with the arms worked the front and the side of the belly the most.',
    limit: '17 active men who rolled out in hanging straps. A wheel was not measured.',
    url: doi('10.1515/hukin-2017-0023'), pmcid: 'PMC5384053',
  },
  birddogwork: {
    area: 'joints', title: 'Perceived exertion, postural control, and muscle recruitment in three different quadruped exercises performed by healthy women',
    by: 'Clemente', year: 2022, journal: 'Frontiers in Physiology', kind: 'study', grade: 'weak',
    finding: 'With the opposite arm and leg stretched out, both sides of the back worked at a medium level and more evenly than in the other versions.',
    limit: '30 healthy women who didn’t train. The backside was not measured.',
    url: doi('10.3389/fphys.2022.948469'), pmcid: 'PMC9473345', licence: 'CC BY',
  },
  chintuckwork: {
    area: 'joints', title: 'The Importance of Optimal Gaze Direction on Deep Neck Flexor Activation in Chronic Neck Pain',
    by: 'Lee', year: 2020, journal: 'Healthcare', kind: 'study', grade: 'weak',
    finding: 'A small nod works the deep muscles in front of the neck. Looking straight ahead or only a little down keeps the big neck muscles calm.',
    limit: '28 people with long-lasting neck pain, measured with ultrasound while lying down.',
    url: doi('10.3390/healthcare8040449'), pmcid: 'PMC7712906', licence: 'CC BY',
  },
  turnoutwork: {
    area: 'joints', title: 'Regional Electromyography of the Infraspinatus and Supraspinatus Muscles During Standing Isometric External Rotation Exercises',
    by: 'Whittaker', year: 2022, journal: 'Sports Health', kind: 'study', grade: 'weak',
    finding: 'Turning the arm out works the infraspinatus, a small muscle behind the shoulder. With the elbow at your side its upper part works harder than with the arm raised forward.',
    limit: '20 healthy people who pushed without moving, measured with fine wires.',
    url: doi('10.1177/19417381211043849'), pmcid: 'PMC9460097', licence: 'CC BY-NC-ND',
  },
  carrywork: {
    area: 'strength', title: 'The Quantification of Muscle Activation During the Loaded Carry Movement Pattern',
    by: 'Ellestad', year: 2024, journal: 'International Journal of Exercise Science', kind: 'study', grade: 'weak',
    finding: 'Walking with a weight in each hand worked the belly and the lower back harder than standing still with the same weights.',
    limit: 'Healthy students, about 25 kg in each hand. Grip and shoulders were not measured.',
    url: doi('10.70252/NWUE9985'), pmcid: 'PMC11042841',
  },
  carryhip: {
    area: 'strength', title: 'The Gluteus Medius Vs. Thigh Muscles Strength Ratio and Their Relation to Electromyography Amplitude During a Farmer’s Walk Exercise',
    by: 'Stastny', year: 2015, journal: 'Journal of Human Kinetics', kind: 'study', grade: 'weak',
    finding: 'The side of the hip works in a farmer’s walk, and harder in people whose hips are weak compared with their thighs.',
    limit: '16 trained men.',
    url: doi('10.1515/hukin-2015-0016'), pmcid: 'PMC4415828', licence: 'CC BY',
  },
  bikework: {
    area: 'stamina', title: 'Quadriceps and hamstring muscle activity during cycling as measured with intramuscular electromyography',
    by: 'da Silva', year: 2016, journal: 'European Journal of Applied Physiology', kind: 'study', grade: 'weak',
    finding: 'The front of the thigh pushes the pedal down first, and the hamstrings follow in the lower half of the push.',
    limit: 'Only 9 cyclists, measured with fine needles. The backside and the calves were not measured.',
    url: doi('10.1007/s00421-016-3428-5'), pmcid: 'PMC4983295', licence: 'CC BY',
  },
  walkwork: {
    area: 'moving', title: 'Muscle contributions to support and progression over a range of walking speeds',
    by: 'Liu', year: 2008, journal: 'Journal of Biomechanics', kind: 'study', grade: 'weak',
    finding: 'The calves, thighs, hamstrings and the muscles around the hip carry you and move you forward. Most of them work more the faster you walk.',
    limit: 'A computer model of 8 people, not a direct measurement.',
    url: doi('10.1016/j.jbiomech.2008.07.031'), pmcid: 'PMC4423744',
  },
  runwork: {
    area: 'stamina', title: 'Muscle contributions to propulsion and support during running',
    by: 'Hamner', year: 2010, journal: 'Journal of Biomechanics', kind: 'study', grade: 'weak',
    finding: 'When the foot lands, the front of the thigh catches you. After that the two calf muscles push you on.',
    limit: 'A computer model of one man at one speed, not a direct measurement.',
    url: doi('10.1016/j.jbiomech.2010.06.025'), pmcid: 'PMC2973845',
  },
  sprintwork: {
    area: 'stamina', title: 'Sprint Acceleration Mechanics: The Major Role of Hamstrings in Horizontal Force Production',
    by: 'Morin', year: 2015, journal: 'Frontiers in Physiology', kind: 'study', grade: 'weak',
    finding: 'The people who pushed themselves forward the hardest were those who used their hamstrings strongly just before the foot landed.',
    limit: '14 men on a treadmill, in sprints of 6 seconds.',
    url: doi('10.3389/fphys.2015.00404'), pmcid: 'PMC4689850', licence: 'CC BY',
  },
  jumpwork: {
    area: 'strength', title: 'Optimizing the Distribution of Leg Muscles for Vertical Jumping',
    by: 'Wong', year: 2016, journal: 'PLOS ONE', kind: 'study', grade: 'weak',
    finding: 'In a computer model of a jump, more front thigh and calf would lift you the highest.',
    limit: 'It is a calculation with six muscles, not a test with people.',
    url: doi('10.1371/journal.pone.0150019'), pmcid: 'PMC4769356', licence: 'CC BY',
  },
  hangwork: {
    area: 'strength', title: 'Exploring forearm muscle coordination and training applications of various grip positions during maximal isometric finger dead-hangs in rock climbers',
    by: 'Ferrer-Uris', year: 2023, journal: 'PeerJ', kind: 'study', grade: 'weak',
    finding: 'Hanging from the fingers works the finger benders in the forearm. How you hold the edge changes which of them works more.',
    limit: '25 climbers on small edges with one hold at a time. Hanging from a bar was not measured.',
    url: doi('10.7717/peerj.15464'), pmcid: 'PMC10249616', licence: 'CC BY',
  },
  climbwork: {
    area: 'strength', title: 'The Connection Between Resistance Training, Climbing Performance, and Injury Prevention',
    by: 'Saeterbakken', year: 2024, journal: 'Sports Medicine - Open', kind: 'review', grade: 'moderate',
    finding: 'Strong finger benders separate better climbers from beginners. Pull-ups and long hangs on bent arms go with better climbing too.',
    limit: 'The authors chose the studies themselves, and most looked at one moment instead of following people.',
    url: doi('10.1186/s40798-024-00677-w'), pmcid: 'PMC10798940', licence: 'CC BY',
  },
  crawlwork: {
    area: 'stamina', title: 'Underwater Surface Electromyography for the Evaluation of Muscle Activity during Front Crawl Swimming: A Systematic Review',
    by: 'Kwok', year: 2023, journal: 'Journal of Sports Science and Medicine', kind: 'review', grade: 'weak',
    finding: 'In 16 studies of freestyle, researchers mostly measured the triceps, the chest, the biceps and the lats, because those pull you through the water.',
    limit: 'It does not say which muscle works hardest. Legs and belly were hardly measured, and most swimmers were young men.',
    url: doi('10.52082/jssm.2023.1'),
  },
  rowergwork: {
    area: 'stamina', title: 'Muscle Synergies of Untrained Subjects during 6 min Maximal Rowing on Slides and Fixed Ergometer',
    by: 'Shaharudin', year: 2014, journal: 'Journal of Sports Science and Medicine', kind: 'study', grade: 'weak',
    finding: 'On a rowing machine the calves, hamstrings, thighs, back and lats all work in the push with the legs. The arms join in for the last part.',
    limit: 'Only 9 active men who had never raced. The backside was not measured.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4234948', pmcid: 'PMC4234948',
  },
  breastwork: {
    area: 'stamina', title: 'Muscle Activation in World-Champion, World-Class, and National Breaststroke Swimmers',
    by: 'Olstad', year: 2016, journal: 'International Journal of Sports Physiology and Performance', kind: 'study', grade: 'weak',
    finding: 'In breaststroke the best swimmers used their chest for longer in the arm pull, and their thigh and calf early in the glide.',
    limit: 'Only 8 swimmers and eight muscles. The inner thigh and the lats were not among those it reports.',
    url: doi('10.1123/ijspp.2015-0703'),
  },
  mix: {
    area: 'strength', title: 'Compatibility of Concurrent Aerobic and Strength Training for Skeletal Muscle Size and Function: An Updated Systematic Review and Meta-Analysis',
    by: 'Schumann', year: 2022, journal: 'Sports Medicine', kind: 'review', grade: 'moderate',
    finding: 'In 43 studies, adding cardio did not cost muscle size or strength. Only explosive power suffered a little, mostly when both were in one session.',
    limit: 'The studies were of middling quality. None of them tested a mix of six sports.',
    url: doi('10.1007/s40279-021-01587-7'), pmcid: 'PMC8891239', licence: 'CC BY', read: true,
  },
  keep: {
    area: 'strength', title: 'Maintaining Physical Performance: The Minimal Dose of Exercise Needed to Preserve Endurance and Strength Over Time',
    by: 'Spiering', year: 2021, journal: 'Journal of Strength and Conditioning Research', kind: 'review', grade: 'moderate',
    finding: 'You can keep strength for months with one session a week, and endurance with about two, as long as the effort stays high.',
    limit: 'It is about keeping what you have, not about getting better.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/33629972',
  },
  deload: {
    area: 'strength', title: 'Integrating Deloading into Strength and Physique Sports Training Programmes: An International Delphi Consensus Approach',
    by: 'Bell', year: 2023, journal: 'Sports Medicine - Open', kind: 'opinion', grade: 'opinion',
    finding: 'Experienced coaches agree on easy weeks with less work now and then, to get rid of tiredness.',
    limit: 'It collects what coaches think. It does not show that easy weeks make you stronger.',
    url: doi('10.1186/s40798-023-00633-0'), pmcid: 'PMC10511399', licence: 'CC BY',
  },
  adjust: {
    area: 'strength', title: 'The Effect of Load and Volume Autoregulation on Muscular Strength and Hypertrophy: A Systematic Review and Meta-Analysis',
    by: 'Hickmott', year: 2022, journal: 'Sports Medicine - Open', kind: 'review', grade: 'moderate',
    finding: 'Adjusting the weight to how the day goes made people as strong as a fixed plan. Stopping sets before they got very slow gave slightly more strength but slightly less muscle.',
    limit: 'Fifteen studies of experienced lifters. It tested adjusting weights and sets, not a plan that swaps exercises.',
    url: doi('10.1186/s40798-021-00404-9'), pmcid: 'PMC8762534', licence: 'CC BY',
  },
  pulldown: {
    area: 'strength', title: 'Eight-week lat pull-down resistance training with joint instability leads to superior pull-up endurance performance and reduced antagonist coactivation in recreationally active male college students',
    by: 'Li', year: 2025, journal: 'European Journal of Sport Science', kind: 'trial', grade: 'weak',
    finding: 'After 8 weeks of lat pull-downs, the easier cousin of the pull-up, students could do more pull-ups.',
    limit: 'Only 34 male students and one exercise. There was no group without training. The bigger gain came from a wobbly version of the exercise.',
    url: doi('10.1002/ejsc.12243'), pmcid: 'PMC11667758', licence: 'CC BY-NC-ND',
  },
  variety: {
    area: 'strength', title: 'Does Varying Resistance Exercises Promote Superior Muscle Hypertrophy and Strength Gains? A Systematic Review',
    by: 'Kassiano', year: 2022, journal: 'Journal of Strength and Conditioning Research', kind: 'review', grade: 'weak',
    finding: 'Some planned variety in exercises can help muscle and strength. Changing them all the time, at random, may slow you down.',
    limit: 'Only eight studies with 241 young men.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/35438660/',
  },
  feeling: {
    area: 'strength', title: 'Monitoring the athlete training response: subjective self-reported measures trump commonly used objective measures: a systematic review',
    by: 'Saw', year: 2016, journal: 'British Journal of Sports Medicine', kind: 'review', grade: 'moderate',
    finding: 'How athletes said they felt followed their training load better than heart rate or blood tests did.',
    limit: 'It looked at athletes with tested questionnaires. A single energy score like ours was not tested.',
    url: doi('10.1136/bjsports-2015-094758'), pmcid: 'PMC4789708', licence: 'CC BY-NC',
  },
  weekoff: {
    area: 'strength', title: 'Gaining more from doing less? The effects of a one-week deload period during supervised resistance training on muscular adaptations',
    by: 'Coleman', year: 2024, journal: 'PeerJ', kind: 'trial', grade: 'weak',
    finding: 'A whole week without lifting, in the middle of nine weeks, gave no extra muscle and slightly less strength than training on.',
    limit: 'One study with 39 young people, and it tested a week off, not a lighter week.',
    url: doi('10.7717/peerj.16777'), pmcid: 'PMC10809978', licence: 'CC BY', read: true,
  },
  shorttime: {
    area: 'strength', title: 'No Time to Lift? Designing Time-Efficient Training Programs for Strength and Hypertrophy: A Narrative Review',
    by: 'Iversen', year: 2021, journal: 'Sports Medicine', kind: 'review', grade: 'moderate',
    finding: 'With little time, do one leg press or squat, one pull and one push. Four sets a week for each muscle is a useful minimum.',
    limit: 'The authors chose which studies to discuss, so it is less strict than a full review.',
    url: doi('10.1007/s40279-021-01490-1'), pmcid: 'PMC8449772', licence: 'CC BY', read: true,
  },
  slowgains: {
    area: 'strength', title: 'Long-Term Strength Adaptation: A 15-Year Analysis of Powerlifting Athletes',
    by: 'Latella', year: 2020, journal: 'Journal of Strength and Conditioning Research', kind: 'study', grade: 'moderate',
    finding: 'Among 1,897 lifters, the strongest men gained about half as fast as the least strong ones. Progress slows as you get better.',
    limit: 'Only people who entered competitions.',
    url: doi('10.1519/JSC.0000000000003657'), pmcid: 'PMC7448836', licence: 'CC BY-NC-ND',
  },
  armour: {
    area: 'strength', title: 'Strength training as superior, dose-dependent and safe prevention of acute and overuse sports injuries: a systematic review, qualitative analysis and meta-analysis',
    by: 'Lauersen', year: 2018, journal: 'British Journal of Sports Medicine', kind: 'review', grade: 'moderate',
    finding: 'In six studies, athletes who did strength training had about a third as many injuries as those who didn’t.',
    limit: 'Mostly young team athletes, and the programmes differed a lot.',
    url: doi('10.1136/bjsports-2018-099078'),
  },

  // Running, stamina and swimming
  spike: {
    area: 'stamina', title: 'How much running is too much? Identifying high-risk running sessions in a 5200-person cohort study',
    by: 'Schuster Brandt Frandsen', year: 2025, journal: 'British Journal of Sports Medicine', kind: 'study', grade: 'moderate',
    finding: 'A run more than a tenth longer than your longest of the past 30 days came with 52 to 128 percent more injuries. The change from week to week did not matter.',
    limit: 'It watched runners and did not test a plan. The average runner was 46.',
    url: doi('10.1136/bjsports-2024-109380'), pmcid: 'PMC12421110', licence: 'CC BY-NC',
  },
  cadence: {
    area: 'stamina', title: 'The Influence of Running Cadence on Biomechanics and Injury Prevention: A Systematic Review',
    by: 'Figueiredo', year: 2025, journal: 'Cureus', kind: 'review', grade: 'moderate',
    finding: 'Taking 5 to 10 percent more, smaller steps lowers the load on your knees and hips.',
    limit: 'Less load is measured. Fewer injuries are not proven yet.',
    url: doi('10.7759/cureus.90322'), pmcid: 'PMC12440572', licence: 'CC BY', read: true,
  },
  easyrun: {
    area: 'stamina', title: 'Comparison of Polarized Versus Other Types of Endurance Training Intensity Distribution on Athletes’ Endurance Performance: A Systematic Review with Meta-analysis',
    by: 'Silva Oliveira', year: 2024, journal: 'Sports Medicine', kind: 'review', grade: 'moderate',
    finding: 'Mostly easy training with a little very hard training raised fitness slightly more than other mixes. Race times came out the same.',
    limit: 'The extra showed up mainly in very fit athletes and in short plans.',
    url: doi('10.1007/s40279-024-02034-z'), pmcid: 'PMC11329428', licence: 'CC BY',
  },
  intervals: {
    area: 'stamina', title: 'Aerobic High-Intensity Intervals Improve VO2max More Than Moderate Training',
    by: 'Helgerud', year: 2007, journal: 'Medicine & Science in Sports & Exercise', kind: 'trial', grade: 'moderate',
    finding: 'Four times 4 minutes hard, three times a week for 8 weeks, raised the size of the engine by about 7 percent.',
    limit: 'Only 40 men, and they did it three times a week. Once a week will give less.',
    url: doi('10.1249/mss.0b013e3180304570'),
  },
  nordic: {
    area: 'stamina', title: 'Including the Nordic hamstring exercise in injury prevention programmes halves the rate of hamstring injuries: a systematic review and meta-analysis of 8459 athletes',
    by: 'van Dyk', year: 2019, journal: 'British Journal of Sports Medicine', kind: 'review', grade: 'strong',
    finding: 'Teams that did slow hamstring lowers had about half the hamstring injuries.',
    limit: 'Only works if you keep doing them. Mostly team sports.',
    url: 'https://bjsm.bmj.com/content/53/21/1362.info',
  },
  swimmer: {
    area: 'stamina', title: 'Sink or Swim? Clinical Objective Tests and Measures Associated with Shoulder Pain in Swimmers of Varied Age Levels of Competition: A Systematic Review',
    by: 'Kennedy', year: 2024, journal: 'International Journal of Sports Physical Therapy', kind: 'review', grade: 'weak',
    finding: 'Loose shoulders and a tight chest muscle go together with shoulder pain in swimmers.',
    limit: 'It shows what goes together, not what causes the pain or which exercise fixes it.',
    url: doi('10.26603/001c.90282'), pmcid: 'PMC10761606', licence: 'CC BY-NC',
  },
  coldwater: {
    area: 'stamina', title: 'Moving in extreme environments: open water swimming in cold and warm water',
    by: 'Tipton', year: 2014, journal: 'Extreme Physiology & Medicine', kind: 'review', grade: 'moderate',
    finding: 'Open water is dangerous for the heart and breathing, not only because you get cold. How cold you feel is a bad judge of how cold you are.',
    limit: 'Little research exists on safe temperature limits.',
    url: doi('10.1186/2046-7648-3-12'), pmcid: 'PMC4052348', licence: 'CC BY', read: true,
  },
  climber: {
    area: 'stamina', title: 'Risk factors and injury prevention strategies for overuse injuries in adult climbers: a systematic review',
    by: 'Quarmby', year: 2023, journal: 'Frontiers in Sports and Active Living', kind: 'review', grade: 'weak',
    finding: 'Harder climbing, bouldering, sharply bent fingers and an earlier injury go together with more injuries. Strength training may protect shoulders and elbows.',
    limit: 'The studies are of low quality. Warming up and taping were not shown to protect.',
    url: doi('10.3389/fspor.2023.1269870'), pmcid: 'PMC10756908', licence: 'CC BY', read: true,
  },

  // Joints and pain
  kneetendon: {
    area: 'joints', title: 'Dutch multidisciplinary guideline on anterior knee pain: Patellofemoral pain and patellar tendinopathy',
    by: 'Ophey', year: 2025, journal: 'Knee Surgery, Sports Traumatology, Arthroscopy', kind: 'guideline', grade: 'weak',
    finding: 'For a sore knee tendon, start with exercise that gets heavier in steps, for at least 12 weeks. Scans and other treatments come later, if it doesn’t help.',
    limit: 'The experts agree, but call the proof itself low.',
    url: doi('10.1002/ksa.12367'), pmcid: 'PMC11792096', licence: 'CC BY',
  },
  tendonsteps: {
    area: 'joints', title: 'Effectiveness of progressive tendon-loading exercise therapy in patients with patellar tendinopathy: a randomised clinical trial',
    by: 'Breda', year: 2021, journal: 'British Journal of Sports Medicine', kind: 'trial', grade: 'moderate',
    finding: 'Loading the knee tendon in four steps, with pain no higher than 3 out of 10, worked better after 24 weeks than painful lowering exercises.',
    limit: 'One study with 76 people. Fewer than half were back at their sport after 24 weeks.',
    url: doi('10.1136/bjsports-2020-103403'), pmcid: 'PMC8070614', licence: 'CC BY-NC',
  },
  tendondose: {
    area: 'joints', title: 'Effect of resistance exercise dose components for tendinopathy management: a systematic review with meta-analysis',
    by: 'Pavlova', year: 2023, journal: 'British Journal of Sports Medicine', kind: 'review', grade: 'moderate',
    finding: 'For sore tendons, extra weight worked better than body weight alone, and training with rest days worked better than every day.',
    limit: 'Pooled from five different tendons. How many sets you need is still open.',
    url: doi('10.1136/bjsports-2022-105754'), pmcid: 'PMC10579176', licence: 'CC BY', read: true,
  },
  shinbump: {
    area: 'joints', title: 'Long-Term Knee Health in Adults with a History of Adolescent Osgood–Schlatter: A National Cohort Study of Patients in Secondary Care in Denmark 1977–2020',
    by: 'Krommes', year: 2025, journal: 'Sports Medicine', kind: 'study', grade: 'weak',
    finding: 'Osgood-Schlatter, a sore bump below the knee in teenagers, often doesn’t just go away: most adults who answered still had trouble there.',
    limit: 'Only a third answered, and people with pain answer more often. They were hospital patients.',
    url: doi('10.1007/s40279-025-02214-5'), pmcid: 'PMC12296839', licence: 'CC BY', read: true,
  },
  painok: {
    area: 'joints', title: 'Should exercises be painful in the management of chronic musculoskeletal pain? A systematic review and meta-analysis',
    by: 'Smith', year: 2017, journal: 'British Journal of Sports Medicine', kind: 'review', grade: 'moderate',
    finding: 'With long-lasting pain, a little pain during exercise does no harm to the result. It even helped slightly at first.',
    limit: 'It is about long-lasting pain, checked by a professional. Not about a fresh injury.',
    url: doi('10.1136/bjsports-2016-097383'), pmcid: 'PMC5739826', licence: 'CC BY', read: true,
  },
  backmove: {
    area: 'joints', title: 'Systematic Review to Inform a World Health Organization (WHO) Clinical Practice Guideline: Benefits and Harms of Structured Exercise Programs for Chronic Primary Low Back Pain in Adults',
    by: 'Verville', year: 2023, journal: 'Journal of Occupational Rehabilitation', kind: 'review', grade: 'moderate',
    finding: 'Exercise probably makes long-lasting low back pain a bit better. No kind of exercise is clearly the best.',
    limit: 'The effect is small to medium, and some people hurt a bit more for a short while.',
    url: doi('10.1007/s10926-023-10124-4'), pmcid: 'PMC10684665', licence: 'CC BY',
  },
  backstrong: {
    area: 'joints', title: 'Posterior-Chain Resistance Training Compared to General Exercise and Walking Programmes for the Treatment of Chronic Low Back Pain in the General Population: A Systematic Review and Meta-Analysis',
    by: 'Tataryn', year: 2021, journal: 'Sports Medicine - Open', kind: 'review', grade: 'weak',
    finding: 'Strengthening the back, bottom and hamstrings for 12 to 16 weeks helped long-lasting back pain more than general exercise or walking.',
    limit: 'Eight studies with 408 people, and the pain result was just on the edge.',
    url: doi('10.1186/s40798-021-00306-w'), pmcid: 'PMC7940464', licence: 'CC BY', read: true,
  },
  backwalk: {
    area: 'joints', title: 'Effectiveness and cost-effectiveness of an individualised, progressive walking and education intervention for the prevention of low back pain recurrence in Australia (WalkBack): a randomised controlled trial',
    by: 'Pocovi', year: 2024, journal: 'The Lancet', kind: 'trial', grade: 'moderate',
    finding: 'People who had just got over back pain and started a walking plan stayed free of it for 208 days, against 112 days without.',
    limit: 'They also got talks with a physio, and their pain was gone at the start.',
    url: doi('10.1016/S0140-6736(24)00755-4'),
  },
  back: {
    area: 'joints', title: 'To Flex or Not to Flex? Is There a Relationship Between Lumbar Spine Flexion During Lifting and Low Back Pain? A Systematic Review With Meta-analysis',
    by: 'Saraceni', year: 2020, journal: 'Journal of Orthopaedic & Sports Physical Therapy', kind: 'review', grade: 'weak',
    finding: 'No proof was found that a rounded back while lifting leads to back pain.',
    limit: 'Few good studies, and mostly light loads. It doesn’t prove that heavy rounded lifting is safe.',
    url: doi('10.2519/jospt.2020.9218'),
  },
  posture: {
    area: 'joints', title: 'No consensus on causality of spine postures or physical exposure and low back pain: A systematic review of systematic reviews',
    by: 'Swain', year: 2020, journal: 'Journal of Biomechanics', kind: 'review', grade: 'moderate',
    finding: 'After 41 reviews, there is still no agreement that sitting, bending or slouching causes back pain.',
    limit: 'Things that go together were found. What causes what is still open.',
    url: doi('10.1016/j.jbiomech.2019.08.006'),
  },
  deskbreak: {
    area: 'joints', title: 'Effects of an active break and postural shift intervention on preventing neck and low-back pain among high-risk office workers: a 3-arm cluster-randomized controlled trial',
    by: 'Waongenngarm', year: 2021, journal: 'Scandinavian Journal of Work, Environment & Health', kind: 'trial', grade: 'moderate',
    finding: 'Office workers who got up or shifted position regularly had less new back pain: 9 and 7 percent, against 33 percent.',
    limit: 'One study with 193 people. It is about preventing pain, not about curing it.',
    url: doi('10.5271/sjweh.3949'), pmcid: 'PMC8091075', licence: 'CC BY', read: true,
  },
  neckstrong: {
    area: 'joints', title: 'Effectiveness of exercise in office workers with neck pain: A systematic review and meta-analysis',
    by: 'Louw', year: 2017, journal: 'South African Journal of Physiotherapy', kind: 'review', grade: 'moderate',
    finding: 'Strengthening the neck and shoulders lowers neck pain in office workers.',
    limit: 'Eight studies. Stretching alone was hardly tested.',
    url: doi('10.4102/sajp.v73i1.392'), pmcid: 'PMC6093121', licence: 'CC BY', read: true,
  },
  neckhour: {
    area: 'joints', title: 'Influence of frequency and duration of strength training for effective management of neck and shoulder pain: a randomised controlled trial',
    by: 'Andersen', year: 2012, journal: 'British Journal of Sports Medicine', kind: 'trial', grade: 'moderate',
    finding: 'One hour a week of neck and shoulder strength helped office workers with neck pain, whether done at once or in pieces.',
    limit: 'Supervised, with 447 people. At home it may work less well.',
    url: doi('10.1136/bjsports-2011-090813'), pmcid: 'PMC3596862', licence: 'CC BY-NC',
  },
  ankle: {
    area: 'joints', title: 'The Effect of Bracing and Balance Training on Ankle Sprain Incidence Among Athletes: A Systematic Review with Meta-Analysis',
    by: 'Bellows', year: 2018, journal: 'International Journal of Sports Physical Therapy', kind: 'review', grade: 'moderate',
    finding: 'Balance training cut ankle sprains by nearly half.',
    limit: 'School, college and professional athletes, in eight studies.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6044595/', pmcid: 'PMC6044595',
  },

  // Moving well and recovery
  stretch: {
    area: 'moving', title: 'Optimising the Dose of Static Stretching to Improve Flexibility: A Systematic Review, Meta-analysis and Multivariate Meta-regression',
    by: 'Ingram', year: 2025, journal: 'Sports Medicine', kind: 'review', grade: 'strong',
    finding: 'About 4 minutes of stretching in a session, or 10 minutes in a week, gets nearly all the gain for a muscle.',
    limit: 'It measures how far you can move, not whether you hurt less.',
    url: doi('10.1007/s40279-024-02143-9'),
  },
  warmup: {
    area: 'moving', title: 'Acute Effects of Static Stretching on Muscle Strength and Power: An Attempt to Clarify Previous Caveats',
    by: 'Chaabene', year: 2019, journal: 'Frontiers in Physiology', kind: 'review', grade: 'moderate',
    finding: 'Holding a stretch up to a minute costs 1 to 2 percent of your strength for a while. Longer holds cost 4 to 7.5 percent.',
    limit: 'The authors chose which studies to discuss.',
    url: doi('10.3389/fphys.2019.01468'), pmcid: 'PMC6895680', licence: 'CC BY', read: true,
  },
  range: {
    area: 'moving', title: 'Resistance Training Induces Improvements in Range of Motion: A Systematic Review and Meta-Analysis',
    by: 'Alizadeh', year: 2023, journal: 'Sports Medicine', kind: 'review', grade: 'strong',
    finding: 'In 55 studies, lifting weights made people about as flexible as stretching did.',
    limit: 'Exercises with body weight only did not clearly help.',
    url: doi('10.1007/s40279-022-01804-x'), pmcid: 'PMC9935664', licence: 'CC BY', read: true,
  },
  sore: {
    area: 'moving', title: 'An Evidence-Based Approach for Choosing Post-exercise Recovery Techniques to Reduce Markers of Muscle Damage, Soreness, Fatigue, and Inflammation: A Systematic Review With Meta-Analysis',
    by: 'Dupuy', year: 2018, journal: 'Frontiers in Physiology', kind: 'review', grade: 'moderate',
    finding: 'Against sore muscles, massage helped most. Easy movement and cold water helped too. Stretching did nothing.',
    limit: 'Feeling less sore is not the same as growing stronger.',
    url: doi('10.3389/fphys.2018.00403'), pmcid: 'PMC5932411', licence: 'CC BY', read: true,
  },
  cold: {
    area: 'moving', title: 'Throwing cold water on muscle growth: A systematic review with meta-analysis of the effects of postexercise cold water immersion on resistance training-induced hypertrophy',
    by: 'Piñero', year: 2024, journal: 'European Journal of Sport Science', kind: 'review', grade: 'weak',
    finding: 'A cold bath right after lifting probably makes muscles grow a little less.',
    limit: 'Eight studies of fair to poor quality, so it is not certain.',
    url: doi('10.1002/ejsc.12074'), pmcid: 'PMC11235606', licence: 'CC BY',
  },

  // Food and calories
  protein: {
    area: 'food', title: 'A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults',
    by: 'Morton', year: 2018, journal: 'British Journal of Sports Medicine', kind: 'review', grade: 'strong',
    finding: 'Protein helps muscles grow up to about 1.6 g a day for each kilo you weigh. More added nothing clear.',
    limit: 'For some people the useful amount may go up to 2.2 g. It is not about losing weight.',
    url: doi('10.1136/bjsports-2017-097608'), pmcid: 'PMC5867436', licence: 'CC BY-NC',
  },
  proteinstand: {
    area: 'food', title: 'International Society of Sports Nutrition Position Stand: protein and exercise',
    by: 'Jäger', year: 2017, journal: 'Journal of the International Society of Sports Nutrition', kind: 'guideline', grade: 'moderate',
    finding: 'Most people who train do well on 1.4 to 2.0 g of protein for each kilo a day. Lifters who eat less than they burn may need more.',
    limit: 'Several of the authors have worked with companies that sell protein.',
    url: doi('10.1186/s12970-017-0177-8'), pmcid: 'PMC5477153', licence: 'CC BY',
  },
  creatine: {
    area: 'food', title: 'Common questions and misconceptions about creatine supplementation: what does the scientific evidence really show?',
    by: 'Antonio', year: 2021, journal: 'Journal of the International Society of Sports Nutrition', kind: 'review', grade: 'strong',
    finding: 'Creatine, 3 to 5 g a day, helps strength and is well tolerated by healthy people.',
    limit: 'Several of the authors have worked with companies that make or sell it.',
    url: doi('10.1186/s12970-021-00412-w'), pmcid: 'PMC7871530', licence: 'CC BY', read: true,
  },
  deficit: {
    area: 'food', title: 'Energy deficiency impairs resistance training gains in lean mass but not strength: A meta-analysis and meta-regression',
    by: 'Murphy', year: 2022, journal: 'Scandinavian Journal of Medicine & Science in Sports', kind: 'review', grade: 'moderate',
    finding: 'Eating about 500 kcal a day less than you burn stops muscle growth. Strength still goes up.',
    limit: 'It compares different studies with each other, which is less sure than one fair test.',
    url: 'https://portal.fis.tum.de/en/publications/energy-deficiency-impairs-resistance-training-gains-in-lean-mass-/',
  },
  surplus: {
    area: 'food', title: 'Effect of Small and Large Energy Surpluses on Strength, Muscle, and Skinfold Thickness in Resistance-Trained Individuals: A Parallel Groups Design',
    by: 'Helms', year: 2023, journal: 'Sports Medicine - Open', kind: 'trial', grade: 'weak',
    finding: 'Gaining weight faster mostly added fat, not more muscle.',
    limit: 'Only 17 people finished it, over eight weeks.',
    url: doi('10.1186/s40798-023-00651-y'), pmcid: 'PMC10620361', licence: 'CC BY', read: true,
  },
  gainpace: {
    area: 'food', title: 'Nutrition Recommendations for Bodybuilders in the Off-Season: A Narrative Review',
    by: 'Iraki', year: 2019, journal: 'Sports', kind: 'review', grade: 'weak',
    finding: 'To build muscle without much fat, gain about a quarter to half a percent of your weight a week.',
    limit: 'Written for bodybuilders, and the authors chose which studies to discuss.',
    url: doi('10.3390/sports7070154'), pmcid: 'PMC6680710', licence: 'CC BY', read: true,
  },
  formula: {
    area: 'food', title: 'Accuracy of Resting Metabolic Rate Prediction Equations in Athletes: A Systematic Review with Meta-analysis',
    by: 'O’Neill', year: 2023, journal: 'Sports Medicine', kind: 'review', grade: 'moderate',
    finding: 'Calorie formulas are guesses. The one this app starts with was off on average for athletes, so your own weight trend has to correct it.',
    limit: 'It looked at athletes. For other adults the formula may fit better.',
    url: doi('10.1007/s40279-023-01896-z'), pmcid: 'PMC10687135', licence: 'CC BY',
  },
  burned: {
    area: 'food', title: '2024 Adult Compendium of Physical Activities: A third update of the energy costs of human activities',
    by: 'Herrmann', year: 2024, journal: 'Journal of Sport and Health Science', kind: 'study', grade: 'moderate',
    finding: 'A table of what 1,114 activities burn. The app uses it for training calories.',
    limit: 'These are averages. Your own number can be quite different.',
    url: doi('10.1016/j.jshs.2023.10.010'), pmcid: 'PMC10818145', licence: 'CC BY-NC-ND',
  },
  foodlog: {
    area: 'food', title: 'Validity of Dietary Assessment Methods When Compared to the Method of Doubly Labeled Water: A Systematic Review in Adults',
    by: 'Burrows', year: 2019, journal: 'Frontiers in Endocrinology', kind: 'review', grade: 'strong',
    finding: 'In most of 59 studies, people wrote down less food than they really ate.',
    limit: 'How much they missed differed a lot from person to person.',
    url: doi('10.3389/fendo.2019.00850'), pmcid: 'PMC6928130', licence: 'CC BY', read: true,
  },
  plateguess: {
    area: 'food', title: 'The accuracy of portion size estimation using food images and textual descriptions of portion sizes: an evaluation study',
    by: 'Lucassen', year: 2021, journal: 'Journal of Human Nutrition and Dietetics', kind: 'study', grade: 'weak',
    finding: 'With words such as cups and small, medium or large, half of the guesses landed within a quarter of what people had really eaten. With pictures it was a third.',
    limit: 'One lunch with 40 people in the Netherlands, and no Tunisian dishes.',
    url: doi('10.1111/jhn.12878'), pmcid: 'PMC9291996', licence: 'CC BY',
  },
  simplelog: {
    area: 'food', title: 'Detailed Versus Simplified Dietary Self-monitoring in a Digital Weight Loss Intervention Among Racial and Ethnic Minority Adults: Fully Remote, Randomized Pilot Study',
    by: 'Patel', year: 2022, journal: 'JMIR Formative Research', kind: 'trial', grade: 'weak',
    finding: 'People kept up a simple food log on 97% of days and a detailed one on 49%. After 3 months both groups had lost about the same weight.',
    limit: 'A small first test with 38 people, too few to prove that simple is as good. Their simple log ticked off fattening foods, not plates.',
    url: doi('10.2196/42191'), pmcid: 'PMC9795401', licence: 'CC BY',
  },
  lowfuel: {
    area: 'food', title: '2023 International Olympic Committee’s (IOC) consensus statement on Relative Energy Deficiency in Sport (REDs)',
    by: 'International Olympic Committee', year: 2023, journal: 'British Journal of Sports Medicine', kind: 'guideline', grade: 'moderate',
    finding: 'Training hard while eating far too little for a long time can harm hormones, bones, mood and performance, in men too.',
    limit: 'Where exactly the danger starts differs for each person.',
    url: doi('10.1136/bjsports-2023-106994'),
  },
  heat: {
    area: 'food', title: 'Heat and Athletes',
    by: 'CDC', year: 2024, journal: 'Centers for Disease Control and Prevention', kind: 'guideline', grade: 'moderate',
    finding: 'In the heat, start slowly, build up over days, drink before you are thirsty, and stop when you feel faint or weak.',
    limit: 'General advice for everybody, not measured for you.',
    url: 'https://www.cdc.gov/heat-health/risk-factors/heat-and-athletes.html',
  },

  // Sleep and night shifts
  sleeploss: {
    area: 'sleep', title: 'Effects of Acute Sleep Loss on Physical Performance: A Systematic and Meta-Analytical Review',
    by: 'Craven', year: 2022, journal: 'Sports Medicine', kind: 'review', grade: 'moderate',
    finding: 'After a short night, skill drops most, by about 21 percent. Strength drops about 3 percent and endurance about 6.',
    limit: 'Skill here means things like tennis serves and shooting. Nine in ten people tested were men.',
    url: doi('10.1007/s40279-022-01706-y'), pmcid: 'PMC9584849', licence: 'CC BY', read: true,
  },
  sleepmuscle: {
    area: 'sleep', title: 'The effect of acute sleep deprivation on skeletal muscle protein synthesis and the hormonal environment',
    by: 'Lamon', year: 2021, journal: 'Physiological Reports', kind: 'trial', grade: 'weak',
    finding: 'After one night without any sleep, muscles built 18 percent less protein the next day.',
    limit: 'Only 13 people, and a whole night awake is more than a bad night.',
    url: doi('10.14814/phy2.14660'), pmcid: 'PMC7785053', licence: 'CC BY', read: true,
  },
  nightsleep: {
    area: 'sleep', title: 'Scheduled afternoon-evening sleep leads to better night shift performance in older adults',
    by: 'Isherwood', year: 2020, journal: 'Occupational and Environmental Medicine', kind: 'trial', grade: 'weak',
    finding: 'Eight hours in bed in the afternoon and evening, just before the night shift, gave more sleep and a sharper night.',
    limit: 'In a lab, with 27 people around 58 who didn’t normally work nights.',
    url: doi('10.1136/oemed-2019-105916'), pmcid: 'PMC7676027',
  },
  nighttime: {
    area: 'sleep', title: 'Impact of sleep timing on attention, sleepiness, and sleep quality among real-life night shift workers with shift work disorder: a cross-over clinical trial',
    by: 'Cheng', year: 2022, journal: 'Sleep', kind: 'trial', grade: 'moderate',
    finding: 'Real night workers slept about half an hour longer from 15:00 to 23:00 than from 9:00 to 17:00, and felt less sleepy.',
    limit: 'Sixty people, one week each way, mostly women around 30.',
    url: doi('10.1093/sleep/zsac034'),
  },
  nightfield: {
    area: 'sleep', title: 'Feasibility, effectiveness, and acceptability of an afternoon-evening sleep schedule in older nightshift workers',
    by: 'Barger', year: 2024, journal: 'SLEEP Advances', kind: 'trial', grade: 'weak',
    finding: 'Planning 8 hours in bed gave night workers more sleep, both at a time they chose and in the afternoon and evening.',
    limit: 'People aged 50 to 65, and most would not keep it up because of family and daily life.',
    url: doi('10.1093/sleepadvances/zpae010'), pmcid: 'PMC10894508', licence: 'CC BY', read: true,
  },
  nightguide: {
    area: 'sleep', title: 'Management of shift work disorder: an American Academy of Sleep Medicine clinical practice guideline',
    by: 'American Academy of Sleep Medicine', year: 2026, journal: 'Journal of Clinical Sleep Medicine', kind: 'guideline', grade: 'weak',
    finding: 'For night work, consider caffeine, planned bright light, planned meal times and steady sleep times.',
    limit: 'Nearly all of it is a suggestion, because the proof is thin.',
    url: doi('10.1007/s44470-026-00084-w'),
  },
  nightrisk: {
    area: 'sleep', title: 'Recent News about Night Shift Work and Cancer: What Does it Mean for Workers?',
    by: 'NIOSH', year: 2021, journal: 'National Institute for Occupational Safety and Health', kind: 'guideline', grade: 'moderate',
    finding: 'Many years of night work are linked to some cancers, heart disease and diabetes. Get regular check-ups, enough sleep and exercise.',
    limit: 'The risk seems highest after 10 years or more, or with 3 or more nights a week. How big it is for one person is not known.',
    url: 'https://www.cdc.gov/niosh/bulletin/2021/nightshift-cancer.html',
  },
  nightheart: {
    area: 'sleep', title: 'Shift work and health outcomes: an umbrella review of systematic reviews and meta-analyses of epidemiological studies',
    by: 'Wu', year: 2022, journal: 'Journal of Clinical Sleep Medicine', kind: 'review', grade: 'moderate',
    finding: 'Shift workers have heart attacks and diabetes somewhat more often than people with day jobs.',
    limit: 'It shows what goes together. Shift workers may differ in other ways too.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8804985/', pmcid: 'PMC8804985',
  },
  nightfood: {
    area: 'sleep', title: 'Daytime eating prevents internal circadian misalignment and glucose intolerance in night work',
    by: 'Chellappa', year: 2021, journal: 'Science Advances', kind: 'trial', grade: 'weak',
    finding: 'People who ate at night during night work had 19 percent higher blood sugar. Those who ate only by day did not.',
    limit: 'A lab study with 19 people, and hard to copy in daily life.',
    url: doi('10.1126/sciadv.abg9910'), pmcid: 'PMC8641939', licence: 'CC BY-NC',
  },
  nightmove: {
    area: 'sleep', title: 'Exercise interventions for sleep and cognitive dysfunction in shift workers: a systematic review of randomized trials',
    by: 'Algharbi', year: 2026, journal: 'Frontiers in Public Health', kind: 'review', grade: 'weak',
    finding: 'In eight of ten studies, exercise helped shift workers sleep better.',
    limit: 'Ten small studies with 420 people in all, and the size of the help varied.',
    url: doi('10.3389/fpubh.2026.1762359'), pmcid: 'PMC12920463', licence: 'CC BY', read: true,
  },
  nightsun: {
    area: 'sleep', title: 'Shift Work and Serum Vitamin D Levels: A Systematic Review and Meta-Analysis',
    by: 'Martelli', year: 2022, journal: 'International Journal of Environmental Research and Public Health', kind: 'review', grade: 'moderate',
    finding: 'Shift workers have a little less vitamin D in their blood than day workers.',
    limit: 'The difference is small. Only a blood test can tell you your own level.',
    url: doi('10.3390/ijerph19158919'), pmcid: 'PMC9332580', licence: 'CC BY',
  },
  coffee: {
    area: 'sleep', title: 'The effect of caffeine on subsequent sleep: A systematic review and meta-analysis',
    by: 'Gardiner', year: 2023, journal: 'Sleep Medicine Reviews', kind: 'review', grade: 'moderate',
    finding: 'Caffeine cost 45 minutes of sleep. Stop coffee about 9 hours before bed, and a strong pre-workout drink about 13 hours before.',
    limit: 'The hours are worked out from many studies together. They were not measured in you.',
    url: doi('10.1016/j.smrv.2023.101764'),
  },
  lateexercise: {
    area: 'sleep', title: 'Effects of Evening Exercise on Sleep in Healthy Participants: A Systematic Review and Meta-Analysis',
    by: 'Stutz', year: 2018, journal: 'Sports Medicine', kind: 'review', grade: 'moderate',
    finding: 'Exercise in the evening is fine for sleep. Only hard training that ends within an hour of bed may hurt it.',
    limit: 'Healthy people only, and not night workers.',
    url: doi('10.1007/s40279-018-1015-0'),
  },
  latehard: {
    area: 'sleep', title: 'Dose-response relationship between evening exercise and sleep',
    by: 'Leota', year: 2025, journal: 'Nature Communications', kind: 'study', grade: 'moderate',
    finding: 'In 14,689 people, exercise that ended 4 hours or more before sleep did no harm. The later and harder it was, the worse they slept.',
    limit: 'Measured by a wristband in people who chose their own training. Not in night workers.',
    url: doi('10.1038/s41467-025-58271-x'),
  },

  // Tests, health and mind
  who: {
    area: 'tests', title: 'World Health Organization 2020 guidelines on physical activity and sedentary behaviour',
    by: 'World Health Organization', year: 2020, journal: 'British Journal of Sports Medicine', kind: 'guideline', grade: 'strong',
    finding: 'Aim for 150 to 300 minutes of moderate or 75 to 150 minutes of hard movement a week, plus strength on two days.',
    limit: 'It is about staying healthy, not about becoming an athlete.',
    url: doi('10.1136/bjsports-2020-102955'), pmcid: 'PMC7719906', licence: 'CC BY', read: true,
  },
  illness: {
    area: 'tests', title: 'Sports, Myocarditis and COVID-19: Diagnostics, Prevention and Return-to-play Strategies',
    by: 'Schmidt', year: 2022, journal: 'International Journal of Sports Medicine', kind: 'review', grade: 'opinion',
    finding: 'After a real infection, wait 5 to 7 more days once you feel well, then start easy. This protects the heart.',
    limit: 'Careful advice from heart doctors. The exact number of days is not proven.',
    url: doi('10.1055/a-1810-5314'), pmcid: 'PMC9713464', licence: 'CC BY',
  },
  liftnorms: {
    area: 'tests', title: 'Normative data for the squat, bench press and deadlift exercises in powerlifting: Data from 809,986 competition entries',
    by: 'van den Hoek', year: 2024, journal: 'Journal of Science and Medicine in Sport', kind: 'study', grade: 'strong',
    finding: 'One in ten young men in competitions squats 2.8 times their own weight or more, and deadlifts 3.25 times.',
    limit: 'These are people who compete in lifting, not average gym visitors.',
    url: doi('10.1016/j.jsams.2024.07.005'),
  },
  twelvemin: {
    area: 'tests', title: 'Criterion-Related Validity of the Distance- and Time-Based Walk/Run Field Tests for Estimating Cardiorespiratory Fitness: A Systematic Review and Meta-Analysis',
    by: 'Mayorga-Vega', year: 2016, journal: 'PLOS ONE', kind: 'review', grade: 'strong',
    finding: 'How far you run in 12 minutes is a good, but not exact, guess of how big your engine is.',
    limit: 'Pacing and motivation change the result.',
    url: doi('10.1371/journal.pone.0151671'), pmcid: 'PMC4795745', licence: 'CC BY',
  },
  music: {
    area: 'tests', title: 'Effects of Music in Exercise and Sport: A Meta-Analytic Review',
    by: 'Terry', year: 2020, journal: 'Psychological Bulletin', kind: 'review', grade: 'moderate',
    finding: 'Music makes exercise feel nicer and a bit easier, and helps you do slightly more. Faster music helps more.',
    limit: 'The effect is small.',
    url: doi('10.1037/bul0000216'),
  },
  motivation: {
    area: 'tests', title: 'Exercise, physical activity, and self-determination theory: A systematic review',
    by: 'Teixeira', year: 2012, journal: 'International Journal of Behavioral Nutrition and Physical Activity', kind: 'review', grade: 'moderate',
    finding: 'People keep exercising for years when they enjoy it and chose it themselves. Pressure from outside doesn’t last.',
    limit: 'Mostly questionnaires, so it shows what goes together.',
    url: doi('10.1186/1479-5868-9-78'), pmcid: 'PMC3441783', licence: 'CC BY', read: true,
  },
} as const satisfies Record<string, Paper>;
export type SourceId = keyof typeof PAPERS;

export const isSource = (id: string): id is SourceId => Object.hasOwn(PAPERS, id);
export const paperOf = (id: SourceId): Paper => PAPERS[id];

/** "Morton and others, 2018". An organisation has no others. */
export function nameOf(paper: Paper): string {
  const organisation = /\s(of|for|Committee|Organization)\b|^[A-Z]+$/.test(paper.by);
  return `${paper.by}${organisation ? '' : ' and others'}, ${paper.year}`;
}

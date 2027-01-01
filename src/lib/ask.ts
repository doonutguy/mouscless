/**
 * Understands a typed question well enough to find the right page in the
 * library. It matches words, it does not think. When nothing fits, it says so
 * and offers what comes closest. Nothing leaves the phone.
 */
import { EXERCISES, LIBRARY, possible, searchLibrary, type Exercise, type Gear, type Pattern, type Sport, type Where } from './library/index.ts';
import type { Reason } from './library/swap.ts';
import { TOPICS, type Topic } from './library/topics.ts';
import { AREAS, type Area } from './pain.ts';

export type Focus = 'how' | 'amount' | 'pair' | 'mistakes' | 'easier' | 'harder' | 'swap';

export type Reply =
  | { kind: 'exercise'; exercise: Exercise; focus: Focus; reason: Reason | null; sore: Area[]; /** A name in the question that the library doesn't have. */ unknownName: string | null }
  | { kind: 'topic'; topic: Topic }
  | { kind: 'list'; title: string; list: Exercise[] }
  | { kind: 'pain'; area: Area }
  | { kind: 'urgent' }
  | { kind: 'unknown'; topics: Topic[]; exercises: Exercise[] };

export type Context = { last: Exercise | null; where: Where; /** What there is at home. */ gear?: Gear[] };

const clean = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Cuts endings, so that "pull-ups", "pullup" and "pulling" meet. */
function stem(word: string): string {
  if (word.length <= 3) return word;
  const w = word.replace(/(ies|ie|y)$/, 'i');
  const ing = /^(.*[aeiou].*?)(?:([bdgmnpt])\2)?ing$/.exec(w);
  if (ing && ing[1].length + (ing[2] ? 1 : 0) >= 3) return ing[1] + (ing[2] ?? '');
  const one = w.replace(/([sxh])es$/, '$1').replace(/([^s])s$/, '$1');
  return one.length > 4 ? one.replace(/([^e])e$/, '$1') : one;
}

/** How many letters differ. Two swapped letters count once. Past the limit it only says "too many". */
function distance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [];
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    before = row;
    row = next;
  }
  return row[b.length];
}

type Name = { joined: string; words: number; exercise: Exercise };
const NAMES: Name[] = LIBRARY.flatMap((exercise) =>
  [exercise.name, ...exercise.aka].map((n) => {
    const words = clean(n.replace(/[’']/g, '')).split(' ').map(stem);
    return { joined: words.join(''), words: words.length, exercise };
  }));

/** Whole sports. An article about them beats the exercise of the same name. */
const BROAD = new Set(['run', 'jog', 'swim', 'climb', 'boulder', 'squat', 'sprint', 'walk', 'bike', 'cycl', 'row', 'forearm', 'rotatorcuff', 'interval', 'hiit', 'shinsplint', 'fingerstrength', 'touchmytoe', 'warmup', 'learntoswim']);

type Hit = { exercise: Exercise; score: number; from: number; to: number; broad: boolean };

export function findExercise(words: string[]): Hit | null {
  const stems = words.map(stem);
  let best: Hit | null = null;
  for (let from = 0; from < stems.length; from++) {
    for (let size = 1; size <= 5 && from + size <= stems.length; size++) {
      const part = stems.slice(from, from + size).join('');
      if (part.length < 3) continue;
      for (const n of NAMES) {
        // A slip of the finger is allowed in longer names. The first letter has to be right.
        const limit = n.joined.length >= 9 ? 2 : n.joined.length >= 6 ? 1 : 0;
        const off = part === n.joined ? 0 : limit > 0 && part[0] === n.joined[0] ? distance(part, n.joined, limit) : 9;
        if (off > limit) continue;
        const score = n.joined.length - off * 2.5;
        if (!best || score > best.score) best = { exercise: n.exercise, score, from, to: from + size, broad: BROAD.has(n.joined) };
      }
    }
  }
  return best;
}

function findTopic(words: string[]): { topic: Topic; words: number } | null {
  const stems = words.map(stem);
  const has = (w: string) => stems.some((s) => s === stem(w) || (w.length >= 4 && s.startsWith(w)));
  let best: { topic: Topic; words: number; letters: number } | null = null;
  for (const topic of TOPICS) {
    for (const phrase of topic.ask) {
      const need = phrase.split(' ');
      if (!need.every(has)) continue;
      const [count, letters] = [need.length, phrase.length];
      if (!best || count > best.words || (count === best.words && letters > best.letters)) best = { topic, words: count, letters };
    }
  }
  return best;
}

const URGENT = /chest (pain|hurt|tight|pressure)|(pain|tight|pressure)\w* (in|on) (my |the )?chest|heart attack|can ?not breathe|can t breathe|cant breathe|faint|pass(ed)? out|black(ed)? out|(can t|cannot|cant) feel my|(arm|leg|face|foot|hand)s? (is |are |went |goes |go )?numb|numb (arm|leg|face|foot|hand)|stroke symptom|(pain|hurt|ache)\w* .*(left arm|jaw)|(left arm|jaw) .*(pain|hurt|ache)|pee myself|bone (is )?(sticking|broken)/;
const HURTS = /\b(hurt|hurts|hurting|pain|painful|sore|ache|aches|aching|injured|injury|tweaked|pulled|sprain|sprained|pinch|pinches)\b/;

const AREA_WORDS: Record<Area, RegExp> = {
  neck: /\bneck\b/, back: /\b(back|spine)\b/, shoulder: /\bshoulders?\b/, elbow: /\belbows?\b/, wrist: /\bwrists?\b/,
  hip: /\b(hips?|groin)\b/, knee: /\bknees?\b/, ankle: /\b(ankles?|achilles)\b/,
};

const REASON: [Reason, RegExp][] = [
  ['tired', /\b(tired|exhausted|no energy|fatigued|worn out)\b/],
  ['gear', /\b(no|without|don t have|dont have|have no) (a |an |any |the )?(\w+ )?(gym|equipment|barbell|bar|machine|machines|weights?|dumbbells?|bench|pool|wall|band|gear)\b|\b(taken|busy|occupied)\b/],
  ['hard', /\b(too hard|too heavy|too difficult|fail(ed|ing)?|can t do|cant do|cannot do|couldn t|couldnt|could not|unable|not able|struggl\w+)\b/],
];
const SWAP = /\b(swap|replace|replacement|instead|alternative|alternatives|substitute|switch|change this|something else|different exercise)\b/;
const FOCUS: [Focus, RegExp][] = [
  ['mistakes', /\b(mistakes?|wrong|avoid|careful|dangerous|safe|bad for|injure|harm)\b/],
  ['easier', /\b(easier|regression|simpler|beginner version)\b/],
  ['harder', /\b(harder|next level|progression|too easy|next step|more difficult|advanced version)\b/],
  ['pair', /\b(what (other|else)|pair|combine|combination|together with|along with|go(es)? (well )?with|do with|after (it|this|that)|with it)\b/],
  ['amount', /\b(how (much|many|often|long|heavy)|sets?|reps?|times (a|per) week|minutes|seconds|rest between)\b/],
  ['how', /\b(how|show|form|technique|posture|explain|what is|what are|what s|teach|position|preview|learn)\b/],
];

/** Words for body parts and goals, for "exercises for ...". */
const GROUPS: [RegExp, string, Pattern[]][] = [
  [/\b(chest|pecs?)\b/, 'Chest', ['push']],
  [/\b(lats?|upper back|wide back|big back)\b/, 'Upper back', ['pull', 'row']],
  [/\b(lower back|spine)\b/, 'Lower back', ['back', 'hinge']],
  [/\bback\b/, 'Back', ['row', 'pull', 'back']],
  [/\b(shoulders?|delts?)\b/, 'Shoulders', ['press', 'shoulder']],
  [/\b(arms?|biceps?|triceps?)\b/, 'Arms', ['arms']],
  [/\b(abs?|core|belly|stomach|six pack|middle)\b/, 'Middle', ['core']],
  [/\b(glutes?|butt|booty|backside|hamstrings?|posterior)\b/, 'Backside and back of the legs', ['hinge']],
  [/\b(legs?|quads?|thighs?)\b/, 'Legs', ['squat', 'lunge', 'hinge']],
  [/\b(calf|calves)\b/, 'Calves', ['calf']],
  [/\b(grip|forearms?|hands?|fingers?)\b/, 'Grip and forearms', ['grip', 'wrist']],
  [/\b(wrists?|elbows?)\b/, 'Wrists and elbows', ['wrist']],
  [/\bneck\b/, 'Neck', ['neck']],
  [/\bhips?\b/, 'Hips', ['hips']],
  [/\bankles?\b/, 'Ankles', ['ankle', 'calf']],
  [/\bknees?\b/, 'Knee control', ['lunge']],
  [/\b(jump\w*|explosive\w*|power)\b/, 'Jumps', ['jump']],
  [/\b(speed|sprint\w*|fast|agility)\b/, 'Speed', ['sprint']],
];
const SPORT_GROUPS: [RegExp, string, Sport][] = [
  [/\b(swim\w*|pool)\b/, 'Swimming', 'swim'],
  [/\b(climb\w*|boulder\w*)\b/, 'Climbing', 'climb'],
  [/\b(run\w*|jog\w*|cardio)\b/, 'Running', 'run'],
  [/\b(calisthenics?|bodyweight)\b/, 'Calisthenics', 'calis'],
  [/\b(mobility|stretch\w*|flexib\w*)\b/, 'Mobility and care', 'care'],
];
const WANTS_LIST = /\b(exercises?|drills?|stretch(es)?|workouts?|movements?|moves|train|strengthen|stronger|build|bigger|work out|options|ideas)\b/;
const AT_HOME = /\b(at home|no equipment|without equipment|no gym|hotel|bodyweight|travel\w*)\b/;

function findList(text: string, where: Where, gear: Gear[]): Reply | null {
  if (!WANTS_LIST.test(text)) return null;
  const place: Where = AT_HOME.test(text) ? 'nothing' : where;
  const spot = place === 'nothing' ? ', without equipment' : '';
  const group = GROUPS.find(([r]) => r.test(text));
  const sport = SPORT_GROUPS.find(([r]) => r.test(text));
  const pick = (test: (e: Exercise) => boolean) => LIBRARY.filter((e) => e.kind !== 'warm' && test(e)).sort((a, b) => a.level - b.level).slice(0, 12);
  if (group) {
    const list = pick((e) => group[2].includes(e.pattern) && possible(e, place, gear));
    if (list.length > 0) return { kind: 'list', title: `${group[1]}${spot}`, list };
  }
  if (sport) return { kind: 'list', title: sport[1], list: pick((e) => e.sport === sport[2]) };
  return null;
}

/** Words that may stand in front of an exercise without changing which one it is. */
const PLAIN_WORDS = new Set(('a an the my your his some any do does did doing to of for with and or in on at is are was be i we you it this that these those how what when why which who can could should would will ' +
  'many much often long more most less few every first next last best good better proper properly correct perfect right heavy light normal regular basic easy hard new real only just please me tell show teach explain about ' +
  'before after during between than like into instead replace swap without have had has done failed fail couldnt couldn t cant can hate love need want try start learn improve weighted single one two three five ten reps sets rep set clean strict slow fast big small not no so if then learned using use from by as').split(' '));

const POINTS = /\b(it|this|that|these|them|one|ones)\b/;
const FOLLOW_UP = /^(mistakes?|wrong|avoid|easier|harder|swap|replacement|alternatives?|substitute|switch|change|instead|something|else|different|exercises?|tired|exhausted|fail(ed|ing)?|unable|form|technique|posture|position|preview|seconds|minutes|rest|times|week|per|main|usual|people|common|pair|combine|goes|go|other|together|equipment|version|level|progression|dangerous|safe|difficult|advanced|also|again|okay|ok|coach|day|today)$/;

export function ask(question: string, { last, where, gear = [] }: Context): Reply {
  const text = clean(question);
  const words = text.split(' ').filter(Boolean);
  if (words.length === 0) return { kind: 'unknown', topics: [], exercises: [] };
  if (URGENT.test(text)) return { kind: 'urgent' };

  const areas = AREAS.filter((a) => AREA_WORDS[a].test(text));
  const hurt = HURTS.test(text);
  const reason: Reason | null = hurt && areas.length > 0 ? 'pain' : REASON.find(([, r]) => r.test(text))?.[0] ?? null;
  const focus = FOCUS.find(([, r]) => r.test(text))?.[0] ?? null;
  const wantsSwap = SWAP.test(text) || reason === 'pain' || reason === 'hard' || (reason !== null && focus === null);

  let hit = findExercise(words);
  const topic = findTopic(words);
  // Words that could name something we don't know. Without any, or with "it", the question is about the last exercise.
  const open = words.filter((w) => !PLAIN_WORDS.has(w) && !FOLLOW_UP.test(w) && !(hurt && (HURTS.test(w) || areas.some((a) => AREA_WORDS[a].test(w)))));
  const pointsBack = open.length === 0 ? !hurt || POINTS.test(text) : open.length === 1 && POINTS.test(text);

  // "Exercises for my back" is not about one exercise.
  if (!hit || hit.broad) {
    const list = !hurt && !(topic && topic.words >= 2) ? findList(text, where, gear) : null;
    if (list) return list;
  }
  if (hit && topic && (topic.words >= 3 || (topic.words >= 2 && hit.broad)) && !(wantsSwap && !hit.broad)) hit = null;

  if (hit) {
    const before = words[hit.from - 1];
    const odd = before !== undefined && !PLAIN_WORDS.has(before) && !hurt && !areas.some((a) => AREA_WORDS[a].test(before)) && before.length > 2;
    return {
      kind: 'exercise',
      exercise: hit.exercise,
      focus: wantsSwap ? 'swap' : (focus ?? 'how'),
      reason: wantsSwap ? (reason ?? 'other') : null,
      sore: hurt ? areas : [],
      unknownName: odd ? words.slice(hit.from - 1, hit.to).join(' ') : null,
    };
  }
  // A follow-up such as "how many sets?" is about the last exercise.
  if (last && pointsBack && (wantsSwap || focus) && !(topic && topic.words >= 3)) {
    return { kind: 'exercise', exercise: last, focus: wantsSwap ? 'swap' : focus!, reason: wantsSwap ? (reason ?? 'other') : null, sore: hurt ? areas : [], unknownName: null };
  }
  if (topic && (topic.words >= 2 || !(hurt && areas.length > 0))) return { kind: 'topic', topic: topic.topic };
  if (hurt && areas.length > 0) return { kind: 'pain', area: areas[0] };

  const useful = words.filter((w) => w.length >= 4 && !PLAIN_WORDS.has(w));
  const near = TOPICS.filter((x) => useful.some((w) => x.ask.some((p) => p.split(' ').some((k) => stem(k) === stem(w))) || clean(x.title).split(' ').includes(w)));
  return { kind: 'unknown', topics: near.slice(0, 3), exercises: [...new Set(useful.flatMap((w) => searchLibrary(w).slice(0, 2)))].slice(0, 3) };
}

/** Shown before anything is typed. */
export const EXAMPLES = ['How do I do a pull-up?', 'How much should I bench?', 'What goes well with squats?', 'I failed my pull-ups', 'My knee hurts when I squat', 'Exercises for my back at home', 'How do I breathe when I swim?', 'Does running kill my gains?'];

export const exercisesOf = (topic: Topic) => (topic.see ?? []).flatMap((id) => EXERCISES[id] ?? []);

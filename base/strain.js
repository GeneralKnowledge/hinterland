// What an animal is born with. Everybody has two strands, one from the mother and one from the father, and hands a mixture of them on; so a litter is alike and
// not the same, what neither parent shows can come back, and whoever keeps the best of every litter gets, in time, a breed that was not there before.
//
// A strand is a word of SIZE figures, a place for each. Two kinds of place:
//   figures 0 to 9 that are added up (size, build, pace, yield, cream, calm, shade, warmth): both strands count the same, so the young stand between their parents
//   one thing or another (colours, markings, patches, a fault): some show with one strand, others only where both say so, as with real animals (sources below)
// Nobody's strands are kept until somebody breeds from them: what is not known follows from the animal's id, always the same for the same one (found()). Animals with
// the same beginning of their name (one house's goats) come of the same line and look it.
//
//   kept with an animal that was bred:  { a, b: the strands, wolf: its share of wolf, 0 to 1, gen: how many generations of it were bred by hand }
//   found(kind, id, { coat, wolf })     the same for one that nobody knows anything of
//   young(mother, father, id)           of two such
//   traits(kind, g)                     what comes of it: size, girth, height, weight, pace, wind, milk, cream, eggs, calm, feed, weak
//   paint(kind, g, she)                 how it looks: coat, pattern, pied, patch, shade, girth (farmyard.js, bodies.js)
//
// Nothing is only good. Who gives more milk gives thinner milk and eats more; who runs faster tires sooner and is harder to hold; who is big eats for it.
// Colours: horses, chestnut, bay and black, cream and grey, UC Davis Veterinary Genetics Laboratory (vgl.ucdavis.edu); dogs, dogcoatcolorgenetics.com; cats, the orange of
// the X chromosome, so that tortoiseshells are female; cattle, Olson 1999, Genetics of colour variation. Milk against fat, and feed with weight^0.75: Kleiber 1932.
import { hash } from './random.js';
import { range } from './paces.js';
import { coded } from './shape.js';

const { floor, min, max, round } = Math,
  clamp = (v, a, b) => max(a, min(b, v)),
  // where each thing is on a strand
  AT = {
    size: [0, 1, 2],
    girth: [3, 4],
    pace: [5, 6],
    yield: [7, 8],
    cream: [9, 10],
    calm: [11, 12],
    shade: [13, 14],
    warm: [15, 16],
    // how it is built, for those whose bones can be drawn out and thickened (shape.js)
    legs: [29, 30],
    muzzle: [31, 32],
    ears: [33, 34],
    tail: [35, 36],
    chest: [37, 38],
    hair: [39, 40],
    // what it is good for, if it is a dog: a nose, and an eye for sheep
    nose: [41, 42],
    herds: [43, 44],
  },
  SUMS = new Set(Object.values(AT).flat()),
  K = 17, // the ground colour
  A = 18, // and what may lie over it
  B = 19,
  D = 20, // thinned out
  E = 21,
  W = 22, // white or grey all over
  S = 23, // patches
  M = 24, // markings
  Q = 25, // how much of it is patched
  P = 26, // two places: where the patches are
  F = 28, // a fault: 0 none, 1 to 9 different ones, which show only where both strands have the same one
  SIZE = 45,
  FAULTY = 0.12;

// ---- how often each is so among animals nobody has chosen: [[figure, weight] ...], the rest 0
const FARM = { S: [[0, 7], [1, 3]], M: [[0, 8], [2, 1], [1, 1]] }, // prettier-ignore
  POOLS = {
    horse: { K: [[1, 6], [0, 4]], A: [[1, 5], [0, 5]], D: [[0, 9], [1, 1]], W: [[0, 92], [1, 8]], S: [[0, 97], [1, 3]], M: [[0, 78], [1, 9], [2, 10], [5, 1.2], [10, 1.2], [12, 1.5]] }, // prettier-ignore
    cow: { K: [[0, 5], [1, 2.4], [2, 4]], D: [[0, 8], [1, 2]], S: [[0, 5.5], [1, 4.5]], M: [[0, 90], [7, 3], [3, 4], [4, 3]] },
    dog: { K: [[0, 8], [1, 2]], A: [[1, 4], [0, 4], [2, 3]], B: [[0, 7], [1, 3]], D: [[0, 7.5], [1, 2.5]], E: [[0, 6.5], [1, 3.5]], S: [[0, 5.5], [1, 4.5]], M: [[0, 86], [4, 5], [5, 2], [8, 7], [13, 3]] }, // prettier-ignore
    wolf: { K: [[0, 96], [1, 4]], A: [[0, 10]], B: [[0, 10]], D: [[0, 9.6], [1, 0.4]], E: [[0, 9.3], [1, 0.7]], S: [[0, 10]], M: [[0, 10]] }, // the black ones have it from dogs, long ago
    cat: { K: [[0, 5.5], [1, 4.5]], A: [[0, 7.8], [1, 2.2]], D: [[0, 7], [1, 3]], E: [[0, 8.8], [1, 1.2]], W: [[0, 97.5], [1, 2.5]], S: [[0, 6.5], [1, 3.5]], M: [[4, 7.5], [5, 2.5]] }, // prettier-ignore
    // the rest: K is the colour itself, and the one named first in OVER shows over the others
    goat: { K: [[0, 4], [1, 3], [2, 2], [3, 1.5]], ...FARM },
    sheep: { K: [[0, 6], [1, 3], [2, 2.5]], S: [[0, 1]], M: [[0, 7], [6, 3]] },
    pig: { K: [[0, 4], [1, 4], [2, 3]], S: [[0, 1]], M: [[0, 7], [7, 1.6], [5, 1.4]] },
    donkey: { K: [[0, 5], [1, 3.5], [2, 3.5]], S: [[0, 1]], M: [[0, 9], [1, 0.6], [2, 0.6]] },
    camel: { K: [[0, 6], [1, 3], [2, 3]], S: [[0, 1]], M: [[0, 9], [2, 0.6]] },
    ferret: { K: [[0, 4], [1, 5]] },
    hen: { K: [[0, 4], [1, 2], [2, 3], [3, 3]] },
    goose: { K: [[0, 6], [1, 4]] },
  }, // prettier-ignore
  OVER = { goat: [1, 0, 2, 3], sheep: [0, 1, 2], pig: [1, 0, 2], donkey: [0, 1, 2], camel: [0, 1, 2], ferret: [1, 0], hen: [1, 2, 0, 3], goose: [0, 1] },
  // Who can have young with whom, and what these are. A mule has none of its own.
  BLOOD = { ox: 'cow', cock: 'hen', chick: 'hen', wolf: 'dog', mule: 'mule' },
  // high: the withers (a fowl: how tall it stands) in metres at size 1; kg: what that weighs; mid: how big they are as a rule; span: how far from it a breed can be brought, either way
  // gives: what one keeps it for; years: how old it gets
  BODY = {
    horse: { high: 1.46, kg: 450, mid: 1.0, span: 0.24, gives: 'speed' },
    donkey: { high: 1.08, kg: 190, mid: 1.0, span: 0.24, gives: 'loads' },
    mule: { high: 1.34, kg: 330, mid: 1.0, span: 0.2, gives: 'loads' },
    camel: { high: 1.82, kg: 480, mid: 1.0, span: 0.13, gives: 'loads' },
    cow: { high: 1.28, kg: 430, mid: 0.98, span: 0.24, gives: 'milk' },
    ox: { high: 1.28, kg: 430, mid: 1.1, span: 0.2, gives: 'loads' },
    goat: { high: 0.72, kg: 48, mid: 0.98, span: 0.28, gives: 'milk' },
    sheep: { high: 0.7, kg: 48, mid: 0.97, span: 0.25, gives: 'wool' },
    pig: { high: 0.68, kg: 105, mid: 0.97, span: 0.34, gives: 'meat' },
    dog: { high: 0.58, kg: 26, mid: 0.97, span: 0.55, gives: 'work' },
    wolf: { high: 0.8, kg: 42, mid: 1.0, span: 0.2, gives: 'work' },
    cat: { high: 0.27, kg: 4.3, mid: 1.0, span: 0.24, gives: 'mice' },
    ferret: { high: 0.14, kg: 1, mid: 1.0, span: 0.18, gives: 'mice' },
    hen: { high: 0.42, kg: 1.9, mid: 1.0, span: 0.3, gives: 'eggs' },
    goose: { high: 0.74, kg: 5, mid: 1.0, span: 0.2, gives: 'eggs' },
  }; // prettier-ignore
// A breed is nothing but a family that people have bred one way for a long time: its strands say nearly the same thing twice, so its young are like it, and whoever
// crosses two of them gets something between, each of a litter another mixture. is: where on each strand they stand, 0 to 1 (0.5 is an ordinary dog).
//   greyhound   68 to 76 cm, 27 to 40 kg, the fastest dog there is: long legs, deep breast, hardly a belly. It is done after a minute, and does not frighten anybody
//   mastiff     70 cm and up, 54 kg and up: thick bones, a broad head and a short deep muzzle. It holds whatever it has got hold of, it is slow, and eats for two
//   scent hound 52 to 64 cm: long ears, a deep voice and the best nose there is, and for hours on end. It goes where the nose goes, and hears nobody meanwhile
//   sheepdog    48 to 56 cm, shaggy. It reads sheep, and people too; nobody is afraid of it
//   terrier     26 to 36 cm, rough-haired, short in the leg: it goes down the hole after whatever lives there
// Height and weight: the standards of the FCI (158 and 264) and of the American Kennel Club.
//   courser     1.50 m, light and quick: what messengers and hunting lords ride. It sees a leaf, and is somewhere else
//   warhorse    1.52 m, not so much tall as broad: short back, thick neck, all push. Nobody puts it before a cart, and it eats accordingly
//   palfrey     1.42 m: it ambles, for a whole day, and nobody on it spills anything
//   cart horse  1.60 m and 700 kg, with hair over its hooves: it pulls what two others pull, and never hurries
//   hill pony   1.22 m: thick-haired, sure of its feet, lives on what others leave
// In their own time most warhorses stood under 1.47 m, and 1.52 m was a tall one (Ameen and others 2021, Int. J. Osteoarchaeol. 31): these are the better ones. The cart horse is a later one.
export const BREEDS = {
  greyhound: {
    kind: 'dog',
    is: { size: 0.74, girth: 0.1, pace: 0.94, calm: 0.66, legs: 0.93, muzzle: 0.96, ears: 0.68, tail: 0.92, chest: 0.96, hair: 0.3, nose: 0.14 },
    pool: { K: [[0, 7], [1, 3]], A: [[1, 7], [0, 3]], B: [[0, 1]], S: [[0, 6], [1, 4]], M: [[0, 5], [4, 5]] },
  },
  mastiff: {
    kind: 'dog',
    is: { size: 0.82, girth: 0.96, pace: 0.14, calm: 0.74, warm: 0.38, legs: 0.36, muzzle: 0.06, ears: 0.46, tail: 0.6, chest: 0.24, hair: 0.3, nose: 0.44 },
    pool: { K: [[0, 1]], A: [[1, 1]], B: [[0, 1]], E: [[0, 1]], S: [[0, 9], [1, 1]], M: [[13, 8], [4, 2]] },
  },
  'scent hound': {
    kind: 'dog',
    is: { size: 0.53, girth: 0.64, pace: 0.38, calm: 0.3, warm: 0.74, legs: 0.5, muzzle: 0.5, ears: 0.0, tail: 0.74, chest: 0.66, hair: 0.34, nose: 0.97, herds: 0.2 },
    pool: { K: [[0, 1]], A: [[2, 8], [1, 2]], B: [[0, 1]], D: [[0, 1]], E: [[0, 1]], S: [[0, 8], [1, 2]], M: [[0, 1]] },
  },
  sheepdog: {
    kind: 'dog',
    is: { size: 0.43, girth: 0.44, pace: 0.6, calm: 0.95, legs: 0.5, muzzle: 0.4, ears: 0.7, tail: 0.9, chest: 0.5, hair: 0.97, nose: 0.5, herds: 0.97 },
    pool: { K: [[1, 8], [0, 2]], A: [[1, 1]], B: [[0, 9], [1, 1]], D: [[0, 1]], E: [[0, 1]], S: [[1, 9], [0, 1]], M: [[0, 1]] },
  },
  terrier: {
    kind: 'dog',
    is: { size: 0.1, girth: 0.56, pace: 0.42, calm: 0.3, legs: 0.14, muzzle: 0.3, ears: 0.93, tail: 0.1, chest: 0.5, hair: 0.8, nose: 0.64, herds: 0.3 },
    pool: { K: [[0, 1]], A: [[1, 6], [2, 4]], B: [[0, 1]], D: [[0, 1]], E: [[0, 7], [1, 3]], S: [[0, 8], [1, 2]], M: [[0, 1]] },
  },
  courser: {
    kind: 'horse',
    is: { size: 0.6, girth: 0.2, pace: 0.9, calm: 0.34, legs: 0.94, muzzle: 0.6, chest: 0.84, tail: 0.5, hair: 0.3, herds: 0.4 },
    pool: { K: [[1, 6], [0, 4]], D: [[0, 1]], W: [[0, 1]], S: [[0, 1]], M: [[0, 7], [1, 2], [2, 1]] },
  },
  warhorse: {
    kind: 'horse',
    is: { size: 0.6, girth: 0.86, pace: 0.66, calm: 0.4, legs: 0.5, muzzle: 0.36, chest: 0.92, tail: 0.86, hair: 0.76, herds: 0.2 },
    pool: { K: [[1, 1]], A: [[0, 8], [1, 2]], D: [[0, 1]], S: [[0, 1]] },
  },
  palfrey: {
    kind: 'horse',
    is: { size: 0.44, girth: 0.46, pace: 0.42, calm: 0.97, legs: 0.56, muzzle: 0.54, chest: 0.46, tail: 0.8, hair: 0.4, herds: 0.97 },
    pool: { W: [[0, 6], [1, 4]], D: [[0, 6], [1, 4]], S: [[0, 1]], M: [[0, 7], [1, 1], [2, 2]] },
  },
  'cart horse': {
    kind: 'horse',
    is: { size: 0.7, girth: 0.97, pace: 0.06, calm: 0.84, legs: 0.42, muzzle: 0.34, chest: 0.2, tail: 0.3, hair: 0.97, herds: 0.3 },
    pool: { K: [[1, 7], [0, 3]], A: [[1, 1]], D: [[0, 1]], S: [[0, 1]], M: [[3, 1], [1, 4], [2, 6]] },
  },
  'hill pony': {
    kind: 'horse',
    is: { size: 0.14, girth: 0.72, pace: 0.34, calm: 0.5, legs: 0.2, muzzle: 0.3, chest: 0.24, tail: 0.86, hair: 0.86, herds: 0.5 },
    pool: { K: [[1, 9], [0, 1]], A: [[1, 9], [0, 1]], D: [[0, 5], [1, 5]], S: [[0, 1]], M: [[0, 1]] },
  },
}; // prettier-ignore
// Those whose bones are drawn out one way or the other (shape.js).
const SHAPED = new Set(['dog', 'horse']);
BODY.cock = { ...BODY.hen, mid: 1.03 };
BODY.chick = BODY.hen;
// Whose blood it is: a wolf and a dog are one kind, and so are an ox and a cow.
export const bloodOf = kind => BLOOD[kind] ?? kind;
export const bred = kind => !!BODY[kind];
export const body = kind => BODY[kind];

const num = s => {
  let n = 2166136261;
  s = String(s);
  for (let i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 16777619);
  return (n >>> 0) % 999983;
};
// One strand of somebody nobody knows. n: the first or the second. line: whoever they come of together.
function strand(kind, id, n, line, salt, breed) {
  const h = k => hash(id, k + 60 * n, 3600 + (k >= AT.shade[0] && k !== F ? salt : 0)), // what it is known to look like says nothing of its size
    of = k => hash(line, k, 3599),
    pool = { ...POOLS[kind], ...breed?.pool },
    out = [];
  for (let i = 0; i < SIZE; i++) out.push(0);
  for (const [k, l] of Object.entries(AT))
    for (const i of l)
      out[i] = clamp(
        breed?.is[k] !== undefined
          ? round(9 * breed.is[k] + 2.6 * (hash(id, i + 60 * n + 7, 3598) - 0.5))
          : round(2.6 + 3.8 * of(i) + 5.4 * (0.5 * h(i) + 0.5 * hash(id, i + 60 * n + 7, 3598) - 0.5)),
        0,
        9,
      ); // the line, and in the midst of it each its own
  for (const [k, at] of [
    ['K', K],
    ['A', A],
    ['B', B],
    ['D', D],
    ['E', E],
    ['W', W],
    ['S', S],
    ['M', M],
  ]) {
    // prettier-ignore
    const l = pool[k];
    if (!l) continue;
    let r = h(at) * l.reduce((s, [, w]) => s + w, 0);
    out[at] = (l.find(([, w]) => (r -= w) < 0) ?? l[0])[0];
  }
  for (const i of [Q, P, P + 1]) out[i] = floor(10 * h(i));
  out[F] = of(F) < 0.5 && h(F) < FAULTY * 2 ? 1 + floor(9 * of(F + 1)) : 0; // a line has one fault, if it has one
  return out.map(v => v.toString(16)).join('');
}
// Who of them is a she, where nobody wrote it down. bull: what the books say of cattle.
const HERS = { goat: 0.75, sheep: 0.8, pig: 0.7, goose: 0.7 };
export const sheIs = (kind, id, bull) => (kind === 'cock' || kind === 'ox' ? false : kind === 'hen' || kind === 'cow' ? !bull : hash(num(id), 91, 3600) < (HERS[kind] ?? 0.5)); // prettier-ignore
// Everything before the last of a name: a house's goats are 'place/3.goat.0', 'place/3.goat.1' ...
const lineOf = id => String(id).replace(/[.:'#]\d+('\d+)?$/, '');
const memo = new Map();
// coat: what it is known to look like, and then it is one that does.
export function found(
  kind,
  id,
  { coat, pattern, she, breed, wolf = bloodOf(kind) === 'dog' ? +(kind === 'wolf') : 0 } = {},
) {
  const key = `${kind} ${id} ${coat ?? ''} ${pattern ?? ''} ${breed ?? ''}`;
  let g = memo.get(key);
  if (g) return g;
  const blood = kind === 'wolf' ? 'wolf' : bloodOf(kind),
    n = num(id),
    line = num(lineOf(id) + blood);
  for (let salt = 0; salt < 400; salt++) {
    g = {
      a: strand(blood, n, 0, line, salt, BREEDS[breed]),
      b: strand(blood, n, 1, line, salt, BREEDS[breed]),
      wolf,
      gen: 0,
    };
    if (coat === undefined) break;
    const p = paint(kind, g, she);
    if (p.coat === coat && (pattern === undefined || p.pattern === pattern)) break;
  }
  if (memo.size > 3000) memo.clear();
  memo.set(key, g);
  return g;
}
// What an older strand does not say is ordinary.
const figure = (s, i) => (i < s.length ? parseInt(s[i], 16) : 4 + (i % 2));
// One strand out of a parent's two: a stretch of this one, then of that one, as they really cross over; what stands side by side mostly stays together.
function handed(g, id, n) {
  const h = k => hash(id, k + 70 * n, 3607);
  let on = h(0) < 0.5,
    s = '';
  for (let i = 0; i < SIZE; i++) {
    if (i && i !== P + 1 && h(i) < (i < K ? 0.5 : 0.45)) on = !on;
    let c = figure(on ? g.a : g.b, i);
    // now and then something that neither of them had
    if (SUMS.has(i) && h(i + 35) < 0.02) c = clamp(c + (h(i + 36) < 0.5 ? -1 : 1) * 2, 0, 9);
    s += c.toString(16);
  }
  return s;
}
export function young(mother, father, id) {
  const n = num(id);
  return { a: handed(mother, n, 0), b: handed(father, n, 1), wolf: (mother.wolf + father.wolf) / 2, gen: 1 + min(mother.gen ?? 0, father.gen ?? 0) }; // prettier-ignore
}

const at = (g, i) => [figure(g.a, i), figure(g.b, i)],
  both = (g, i, v = 1) => at(g, i).every(x => x === v),
  one = (g, i, v = 1) => at(g, i).includes(v),
  many = (g, i, v = 1) => at(g, i).filter(x => x === v).length,
  // 0 to 1, 0.5 in the middle
  sum = (g, l) => l.reduce((n, i) => n + at(g, i)[0] + at(g, i)[1], 0) / (18 * l.length);

// ---- what comes of it, each as so much of what is usual: 1 is an ordinary one
export function traits(kind, g, { grown = 1 } = {}) {
  const O = BODY[kind] ?? BODY.goat,
    v = k => 2 * sum(g, AT[k]) - 1, // -1 to 1
    weak = at(g, F)[0] > 0 && at(g, F)[0] === at(g, F)[1],
    dogs = bloodOf(kind) === 'dog',
    // a wolf is taller than a dog, and what is half a wolf stands between them
    high = dogs ? (1 - g.wolf) * BODY.dog.high * BODY.dog.mid * (1 + BODY.dog.span * v('size')) + g.wolf * BODY.wolf.high * (1 + BODY.wolf.span * v('size')) : O.high * O.mid * (1 + O.span * v('size')), // prettier-ignore
    // what it was fed as a young one, and luck: no two are the same to the hair, and this nobody can breed
    luck = (weak ? 0.92 : 1) * (0.98 + 0.04 * (num(g.a + g.b) / 999983)),
    size = (high / O.high) * luck,
    usual = dogs ? (1 - g.wolf) * BODY.dog.high * BODY.dog.mid + g.wolf * BODY.wolf.high : O.high * O.mid,
    girth = 1 + 0.15 * v('girth'),
    big = high / usual,
    most = dogs ? (1 - g.wolf) * BODY.dog.kg * BODY.dog.mid ** 3 + g.wolf * BODY.wolf.kg : O.kg * O.mid ** 3, // what an ordinary one weighs
    lank = SHAPED.has(bloodOf(kind)) ? v('legs') : 0, // long in the leg and with hardly a belly, or the other way
    weight = most * (big * luck) ** 3 * girth ** 1.4 * (1 - 0.17 * lank),
    milks = ['milk', 'eggs', 'wool'].includes(O.gives),
    y = v('yield'),
    fast = v('pace'),
    // real metres a second: an ordinary one in the middle, and the quickest of its kind that was ever measured at the end (paces.js)
    R = range(kind, dogs ? g.wolf : 0),
    top = min(R.best, R.usual * (1 + (fast > 0 ? R.best / R.usual - 1 : 0.2) * fast - 0.22 * (girth - 1) + 0.1 * clamp(big - 1, -0.5, 0.3)) * (weak ? 0.88 : 1)); // prettier-ignore
  return {
    size: size * grown,
    girth,
    high: high * luck,
    weight,
    weak,
    top,
    pace: top / R.usual, // beside an ordinary one
    from: R.from * (1 + 0.15 * fast + 0.8 * (girth - 1)) * (weak ? 0.88 : 1), // how soon it is fast, metres a second each second: a broad one pushes harder
    wind: clamp(1 - 0.35 * fast - 0.25 * (girth - 1), 0.5, 1.5) * (weak ? 0.7 : 1),
    pull: big ** 2 * girth * (1 - 0.3 * lank) * (weak ? 0.8 : 1),
    milk: (1 + 0.65 * y) * big ** 1.2 * (weak ? 0.75 : 1), // or eggs, or wool
    cream: clamp(1 + 0.55 * v('cream') - 0.4 * y, 0.35, 1.9),
    calm: clamp(0.5 + 0.5 * v('calm') - 0.2 * fast - 0.45 * g.wolf * +dogs, 0, 1),
    nose: clamp(1 + v('nose'), 0.2, 2), // how far it smells something, and how long it stays on it
    amble: sum(g, AT.herds), // the same place on a horse's strands: whether it trots, and shakes whoever sits on it, or ambles. From 0.7 on nobody spills anything
    herds: sum(g, AT.herds), // 0 to 1: what it does when it sees a sheep go its own way. From 0.7 on it brings it back
    feed: (weight / most) ** 0.75 * (1 + (milks ? 0.4 * y : 0) + 0.15 * fast),
  };
}

// How long she carries them, in days, and how long they are young (beside a year of 96 days, and a day of half an hour); how few and how many at a time.
export const LITTER = {
  dog: { carry: 6, grows: 18, n: [3, 6] },
  wolf: { carry: 6, grows: 24, n: [3, 5] },
  cat: { carry: 6, grows: 14, n: [2, 5] },
  ferret: { carry: 5, grows: 12, n: [3, 6] },
  pig: { carry: 9, grows: 20, n: [4, 8] },
  goat: { carry: 12, grows: 24, n: [1, 2] },
  sheep: { carry: 12, grows: 24, n: [1, 2] },
  cow: { carry: 20, grows: 40, n: [1, 1] },
  horse: { carry: 24, grows: 48, n: [1, 1] },
  donkey: { carry: 24, grows: 40, n: [1, 1] },
  camel: { carry: 26, grows: 48, n: [1, 1] },
  hen: { carry: 4, grows: 8, n: [4, 8] },
  goose: { carry: 6, grows: 12, n: [3, 6] },
};
// What comes of a mother of one kind and a father of another: the kind, or null for nothing at all.
const SAME = { cock: 'hen', chick: 'hen' };
export function crossed(a, b) {
  const [x, y] = [a, b].map(k => SAME[k] ?? k);
  if ([x, y].includes('mule') || [x, y].includes('ox')) return null; // neither has young ones of its own
  if (bloodOf(x) === 'dog' && bloodOf(y) === 'dog') return 'dog'; // a wolf or a dog: that is how much of a wolf is in it
  if (x === y) return LITTER[x] ? x : null;
  return [x, y].sort().join() === 'donkey,horse' ? 'mule' : null;
}
// What it is worth beside an ordinary one of its kind: 1, and up to four times as much.
export function merit(kind, g) {
  const t = traits(kind, g),
    { gives } = BODY[kind] ?? BODY.goat,
    of = { speed: 1 + 3.4 * (t.pace - 1) + 0.5 * (t.wind - 1) + 0.4 * (t.pull - 1) + 0.6 * max(0, t.amble - 0.6) + 0.3 * (t.calm - 0.5), work: 1 + 2 * max(-0.1, t.pace - 1) + 0.9 * (t.calm - 0.5) + 0.5 * max(0, t.pull - 1.2) + 0.6 * max(0, t.nose - 1.2) + 1.2 * max(0, t.herds - 0.6), milk: 1 + 0.9 * (t.milk - 1) + 0.6 * (t.cream - 1), eggs: 1 + 0.9 * (t.milk - 1), wool: 1 + 0.9 * (t.milk - 1), meat: 0.4 + 0.6 * t.pull ** 1.4, loads: 0.45 + 0.55 * t.pull, mice: 1 + (t.pace - 1) }[gives]; // prettier-ignore
  return clamp(of * (1 + 0.06 * min(6, g.gen ?? 0)) * (t.weak ? 0.5 : 1), 0.4, 4);
}
// A horse is a record of its own (horses.js); the first ones have their strands from their number.
export const ofHorse = h => h.genes ?? found('horse', `horse ${h.seed}`, { she: h.mare, breed: h.breed });

// ---- how it looks
const DOG = { wolfgrey: 9, blackwolf: 10 };
function dog(g) {
  const red = both(g, E),
    brown = both(g, B),
    blue = both(g, D),
    black = one(g, K),
    warm = sum(g, AT.warm) > 0.5,
    white = many(g, S),
    m = [5, 4, 13, 8].find(v => one(g, M, v)) ?? 0;
  let coat, pattern = 0; // prettier-ignore
  if (red) coat = brown || blue || !warm ? 4 : 5;
  else if (black || (!one(g, A, 0) && !one(g, A, 1))) {
    coat = brown
      ? 6
      : blue
        ? 8
        : white === 2 && g.wolf <= 0.6
          ? 7
          : black || g.wolf > 0.6
            ? DOG.blackwolf
            : 1;
    if (!black) pattern = 9; // tan about the face and on the legs
  } else if (one(g, A, 1) && !(g.wolf > 0.6)) coat = blue ? 3 : warm && g.wolf < 0.35 ? 5 : 2;
  else coat = blue ? 3 : g.wolf > 0.2 ? DOG.wolfgrey : 0;
  if (m === 5 && !red && g.wolf < 0.9) pattern = 5;
  else if (m === 4 && !red && !black && !pattern) pattern = 14;
  else if (m === 13 && !red && !black && !pattern) pattern = 13;
  else if (m === 8 && !red && !black && coat !== DOG.wolfgrey && !pattern) pattern = 8;
  if (white === 1 && !pattern && at(g, Q)[0] > 4) pattern = 2; // white feet are all it takes along
  return { coat, pattern, much: white === 2 ? 1 : 0 };
}
function horse(g) {
  const cream = many(g, D),
    dark = one(g, K),
    bay = one(g, A),
    pied = one(g, S),
    l = at(g, M),
    warm = sum(g, AT.warm) > 0.5;
  const marks = l.includes(5) ? 5 : l.includes(10) ? 10 : l.includes(1) && l.includes(2) ? 3 : l.includes(2) ? 2 : l.includes(1) ? 1 : 0; // prettier-ignore
  if (one(g, W))
    return { coat: both(g, W) || warm ? 6 : 2, pattern: marks === 5 || marks === 10 ? 5 : 0, much: 0 };
  if (cream === 2) return { coat: 6, pattern: 0, much: 0 };
  const coat = !dark ? (cream ? 7 : pied ? 10 : 3) : bay ? (cream ? 4 : pied ? 8 : sum(g, AT.shade) < 0.36 ? 5 : 0) : cream ? 5 : pied ? 9 : 1; // prettier-ignore
  return { coat, pattern: marks || (!dark && l.includes(12) ? 12 : 0), much: +(pied && !cream) };
}
function cow(g) {
  const thin = many(g, D),
    black = one(g, K, 1),
    red = !black && !one(g, K, 0),
    m = [7, 3].find(v => one(g, M, v)) ?? (both(g, M, 4) ? 4 : 0);
  return { coat: black ? (thin ? 3 : 1) : thin ? 2 : red ? 4 : 0, pattern: m, much: +both(g, S) };
}
function cat(g, she) {
  // ginger sits on the strand of which a tom has only the one from his mother
  const ginger = she === false ? 2 * (at(g, A)[0] === 1) : many(g, A),
    blue = both(g, D),
    white = many(g, S),
    plain = both(g, K),
    stripes = one(g, M, 4) ? 4 : 5;
  if (one(g, W)) return { coat: 4, pattern: 0, much: 0 };
  if (both(g, E)) return { coat: 6, pattern: 6, much: 0 };
  const much = white === 2 ? 1 : 0;
  if (ginger === 2) return { coat: 1, pattern: 4, much };
  if (ginger === 1) return { coat: 1, pattern: 5, much }; // tortoiseshell
  if (plain) return { coat: blue ? 5 : 2, pattern: white === 1 ? 3 : 0, much };
  return { coat: blue ? 3 : stripes === 5 && sum(g, AT.warm) > 0.55 ? 7 : 0, pattern: stripes, much };
}
function mule(g) {
  const v = sum(g, AT.shade);
  return { coat: v < 0.4 ? 1 : one(g, K, 1) ? 0 : 2, pattern: 0, much: 0 };
}
const PAINTS = { dog, wolf: dog, horse, cow, ox: (g, o) => { const c = cow(g, o); return { ...c, coat: [0, 0, 1, 1, 0][c.coat] }; }, cat, mule }; // prettier-ignore
const shape = g => coded(Object.fromEntries(['legs', 'muzzle', 'ears', 'tail', 'chest', 'heavy', 'hair'].map(k => [k, 2 * sum(g, AT[k === 'heavy' ? 'girth' : k]) - 1]))); // prettier-ignore
export function paint(kind, g, she) {
  const blood = bloodOf(kind),
    p = PAINTS[kind]?.(g, she) ?? { coat: (OVER[blood] ?? [0]).find(v => one(g, K, v)) ?? 0, pattern: at(g, M).find(v => v) && (one(g, M, 0) ? blood === 'sheep' ? 0 : max(...at(g, M)) : max(...at(g, M))) || 0, much: +both(g, S) }, // prettier-ignore
    // the patches are where they were on the parent they come from, moved a little
    from = at(g, S)[0] >= at(g, S)[1] ? 0 : 1,
    much = (at(g, Q)[0] + at(g, Q)[1]) / 18,
    where = (10 * at(g, P)[from] + at(g, P + 1)[from] + 7 * (num(g.a + g.b) / 999983 - 0.5)) / 100;
  return {
    coat: p.coat,
    pattern: p.pattern,
    pied: p.much ? 0.3 + 0.45 * much : 0,
    patch: clamp(where, 0.001, 0.999),
    shade: clamp(sum(g, AT.shade), 0, 1),
    warm: clamp(sum(g, AT.warm), 0, 1),
    girth: traits(kind, g).girth,
    ...(SHAPED.has(bloodOf(kind)) && { shape: shape(g) }),
  };
}
// Which breeds it looks like, whatever is written in its blood: [[name, how much of its looks, 0 to 1] ...], the most first. Nobody is told who the fathers were; whoever
// breeds back to the look of a greyhound has a greyhound. Found as the mixture of breeds that comes nearest to where it differs from an ordinary dog.
const LOOKS = [
  'size',
  'girth',
  'pace',
  'legs',
  'muzzle',
  'ears',
  'tail',
  'chest',
  'hair',
  'nose',
  'herds',
  'calm',
];
export function likeness(g, kind = 'dog') {
  const names = Object.keys(BREEDS).filter(b => BREEDS[b].kind === kind),
    l = names.map(b => BREEDS[b]).map(({ is }) => LOOKS.map(k => (is[k] ?? 0.5) - 0.5)),
    dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0),
    left = LOOKS.map(k => sum(g, AT[k]) - 0.5),
    much = l.map(() => 0);
  for (let n = 0; n < 24; n++)
    l.forEach((b, j) => {
      const was = much[j];
      much[j] = max(0, was + dot(left, b) / dot(b, b));
      b.forEach((v, i) => (left[i] -= (much[j] - was) * v));
    });
  return names.map((name, j) => [name, min(1, much[j]), much[j] * dot(l[j], l[j]) ** 0.5]).filter(e => e[1] > 0.33 && e[2] > 0.36).map(e => e.slice(0, 2)).sort((a, b) => b[1] - a[1]); // prettier-ignore
}
// Colours as somebody would say them, for paint().coat.
export const COLOURS = {
  dog: ['brown', 'black and tan', 'sandy', 'grey', 'cream', 'red', 'liver brown', 'black and white', 'blue', 'wolf grey', 'black'],
  horse: ['bay', 'black', 'grey', 'chestnut', 'dun', 'dark brown', 'white', 'golden', 'bay and white', 'black and white', 'chestnut and white'],
  cow: ['brown', 'black', 'dun', 'grey', 'red'],
  ox: ['brown', 'pale'],
  cat: ['tabby', 'ginger', 'black', 'silver', 'white', 'blue', 'pale, with dark points', 'golden'],
  goat: ['pale', 'brown', 'black', 'white'],
  sheep: ['white', 'cream', 'black'],
  pig: ['brown', 'pink', 'black'],
  donkey: ['grey', 'brown', 'pale'],
  mule: ['bay', 'dark', 'grey'],
  camel: ['sandy', 'dark', 'pale'],
  ferret: ['pale', 'dark'],
  hen: ['red', 'white', 'black', 'buff'],
  goose: ['white', 'grey'],
}; // prettier-ignore
export function colour(kind, p) {
  const k = kind === 'wolf' ? 'dog' : kind === 'cock' || kind === 'chick' ? 'hen' : kind,
    c = k === 'cat' && p.coat === 1 && p.pattern === 5 ? 'tortoiseshell' : (COLOURS[k]?.[p.coat] ?? 'brown');
  // the patches of a dog are white only where it is black
  return p.pied && !/white/.test(c) ? `${c} and ${k === 'dog' ? 'pale' : 'white'}` : c;
}
// How much of a wolf, in words: eighths as long as it comes out even, and after that about.
const PART = [
  '',
  'one eighth',
  'a quarter',
  'three eighths',
  'half',
  'five eighths',
  'three quarters',
  'seven eighths',
];
export function wolfish(w) {
  if (w <= 0) return '';
  if (w >= 1) return 'all wolf';
  const n = w * 8,
    e = clamp(round(n), 0, 8);
  if (n === e) return `${PART[e]} wolf`;
  const s = w * 16;
  if (s === round(s)) return s === 1 ? 'one sixteenth wolf' : s === 15 ? 'fifteen sixteenths wolf' : `${s} sixteenths wolf`; // prettier-ignore
  return e === 0 ? 'with a drop of wolf in it' : e === 8 ? 'wolf, but for a drop' : `about ${PART[e]} wolf`;
}
// What two of them may have, out of so many tries: { high: [least, most], colours: [[words, share] ...], wolf, weak: share }
export function hopes(kind, mother, father, tries = 48) {
  const n = {},
    high = [],
    top = [];
  let weak = 0;
  for (let i = 0; i < tries; i++) {
    const g = young(mother, father, `hope ${i}`),
      t = traits(kind, g),
      c = colour(kind, paint(kind, g, i % 2 === 0));
    high.push(t.high);
    top.push(t.top);
    n[c] = (n[c] ?? 0) + 1;
    weak += +t.weak;
  }
  for (const l of [high, top]) l.sort((a, b) => a - b);
  return { high: [high[floor(tries * 0.08)], high[floor(tries * 0.92)]], top: [top[floor(tries * 0.08)], top[floor(tries * 0.92)]], colours: Object.entries(n).map(([c, k]) => [c, k / tries]).sort((a, b) => b[1] - a[1]), wolf: (mother.wolf + father.wolf) / 2, weak: weak / tries }; // prettier-ignore
}

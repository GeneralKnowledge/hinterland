// Small creatures that somebody catches and keeps: which there are, what one of them is like, what it is worth to whoever wants one, and how those that live are looked after.
// Nothing here draws or knows a game. One that was caught is plain data, { k, mm, day, at, her, odd }: which of CREATURES, how large, when and where it was found, and
// whether it is a female (where one can tell) or the rare form of its kind. Each is its own: two of a kind are hardly ever the same size.
//   a case holds { keeps: [caught] } of what is dry and keeps for ever; a box { keeps, fed }, what is alive; an ant box { colony: { day, fed, seen, folk, dug } }
// Who else collects them is collectors.js.
import { hash, rng } from './random.js';
import { YEAR } from './world.js';

const { min, max, floor, round, sin, cos } = Math,
  WINTER = 0.75; // from then on all of them are asleep
// body: what it is called in bodies.js, and coat there (for butterflies: their name in butterflies.js). mm: how large most are, and round: what was measured. into: 'case' or 'box';
// big: how much of a box it takes. coin: what one is worth to whoever collects. from, till: the time of year, 0 to 1 from spring. wood, open, wet, sand, home: how likely somebody who lives there and
// looks out for them finds one in a day. bites: how much that hurts. rare: [what it is then, how seldom]. where: what somebody would say who knows.
export const CREATURES = {
  orangetip: { one: 'an orange-tip', many: 'orange-tips', fly: true, mm: 46, into: 'case', coin: 2, from: 0.02, till: 0.26, wood: 0.02, open: 0.03, where: 'Along the hedges in spring, and never after. Only the males have the orange.' },
  brimstone: { one: 'a brimstone', many: 'brimstones', fly: true, mm: 64, into: 'case', coin: 2, from: 0, till: 0.56, wood: 0.03, open: 0.02, where: 'The first one of the year, yellow as butter. At the edge of a wood, on the first warm day.' },
  speckled: { one: 'a speckled wood', many: 'speckled woods', fly: true, mm: 48, into: 'case', coin: 2, from: 0.06, till: 0.68, wood: 0.05, open: 0, where: 'Under the trees, where the sun gets through. He sits in his patch of light and lets nobody else have it.' },
  fritillary: { one: 'a great fritillary', many: 'great fritillaries', fly: true, mm: 74, into: 'case', coin: 5, from: 0.27, till: 0.53, wood: 0.015, open: 0.005, where: 'High summer, in clearings with brambles. Fast. You will run, and it will not help.' },
  blue: { one: 'a common blue', many: 'common blues', fly: true, mm: 34, into: 'case', coin: 2, from: 0.14, till: 0.6, wood: 0, open: 0.05, where: 'Short grass with flowers in it. Small, and low down. Look for a piece of sky that has come loose.' },
  peacock: { one: 'a peacock butterfly', many: 'peacock butterflies', fly: true, mm: 66, into: 'case', coin: 4, from: 0, till: 0.59, wood: 0.01, open: 0.02, where: 'On thistles, late in summer. Shut it looks like a burnt leaf. Then it opens, and looks at you.' },
  palemoth: { one: 'a pale moth', many: 'pale moths', body: 'moth', coat: 0, mm: 42, into: 'case', coin: 2, from: 0, till: 0.75, wood: 0.03, open: 0.03, home: 0.02, where: 'Light a fire at night and sit still. They come by themselves.' },
  darkmoth: { one: 'a dark moth', many: 'dark moths', body: 'moth', coat: 1, mm: 50, into: 'case', coin: 3, from: 0, till: 0.75, wood: 0.02, open: 0.01, where: 'Round a light, like the pale ones. There is one of these to two of the others.' },
  blackbeetle: { one: 'a black ground beetle', many: 'black ground beetles', body: 'beetle', coat: 0, mm: 27, into: 'case', coin: 1, from: 0, till: 0.75, wood: 0.05, open: 0.03, home: 0.03, where: 'Under stones, everywhere. It does not like being found.' },
  bluebeetle: { one: 'a blue dor beetle', many: 'blue dor beetles', body: 'beetle', coat: 1, mm: 21, into: 'case', coin: 2, from: 0, till: 0.75, wood: 0.02, open: 0.04, where: 'Where cattle have been. Turn it over, and the other side is the colour of a church window.' },
  cockchafer: { one: 'a cockchafer', many: 'cockchafers', body: 'beetle', coat: 2, mm: 26, into: 'case', coin: 1, from: 0, till: 0.75, wood: 0.03, open: 0.03, home: 0.02, where: 'It walks about by day as if it had lost something.' },
  bluedragon: { one: 'a blue dragonfly', many: 'blue dragonflies', body: 'dragonfly', coat: 0, fly: true, mm: 72, into: 'case', coin: 4, from: 0, till: 0.75, wet: 0.03, where: 'Over reeds, in the sun. It comes back to the same place every time. Do not go after it: wait there.' },
  reddarter: { one: 'a red darter', many: 'red darters', body: 'dragonfly', coat: 1, fly: true, mm: 42, into: 'case', coin: 5, from: 0, till: 0.75, wet: 0.015, where: 'Among the blue ones, over still water. One in three, if it is a good day.' },
  spider: { one: 'a garden spider', many: 'garden spiders', body: 'spider', mm: 15, into: 'box', big: 1, coin: 2, from: 0, till: 0.75, wood: 0.04, open: 0.02, home: 0.04, where: 'In the middle of her web, beside a tree. You will have to spoil it, and she will remember.' },
  snail: { one: 'a great snail', many: 'great snails', body: 'snail', mm: 41, into: 'box', big: 1, coin: 1, from: 0, till: 0.75, wood: 0.03, open: 0.02, wet: 0.05, home: 0.04, rare: ['whose shell turns the wrong way', 0.02], where: 'Stones and reeds, after rain. Nobody has ever missed one for being too slow.' },
  frog: { one: 'a frog', many: 'frogs', body: 'frog', mm: 78, into: 'box', big: 1, coin: 1, from: 0, till: 0.75, wet: 0.08, where: 'Any bank. Go slowly, and then not slowly at all.' },
  toad: { one: 'a toad', many: 'toads', body: 'toad', mm: 98, into: 'box', big: 1, coin: 2, from: 0, till: 0.75, wet: 0.03, wood: 0.01, home: 0.01, cures: 2, where: 'With the frogs, and worse tempered. They say there is a stone in its head. There is not.' },
  newt: { one: 'a newt', many: 'newts', body: 'newt', mm: 96, into: 'box', big: 1, coin: 3, from: 0, till: 0.75, wet: 0.02, where: 'On the bottom, at the edge of clear water. Orange underneath.' },
  crayfish: { one: 'a crayfish', many: 'crayfish', body: 'crayfish', mm: 105, into: 'box', big: 1, coin: 2, from: 0, till: 0.75, wet: 0.04, rare: ['and blue all over', 0.03], where: 'In shallow water by the bank. Take it behind the claws.' },
  lizard: { one: 'a lizard', many: 'lizards', body: 'lizard', mm: 150, into: 'box', big: 1, coin: 3, from: 0, till: 0.75, open: 0.02, sand: 0.05, where: 'On a warm stone in the sun. Creep. It hears your feet before it sees you.' },
  scorpion: { one: 'a scorpion', many: 'scorpions', body: 'scorpion', mm: 62, into: 'box', big: 1, coin: 5, from: 0, till: 0.75, sand: 0.02, bites: 0.12, where: 'In the sand, after dark. Not with your hand. I knew a man who did it with his hand.' },
  adder: { one: 'an adder', many: 'adders', body: 'adder', mm: 620, into: 'box', big: 3, coin: 7, from: 0, till: 0.75, wood: 0.004, open: 0.006, bites: 0.25, cures: 4, rare: ['black from end to end', 0.06], where: 'Stones with the sun on them. With a net, and never with the hand.' },
  grassnake: { one: 'a grass snake', many: 'grass snakes', body: 'grassnake', mm: 900, into: 'box', big: 3, coin: 5, from: 0, till: 0.75, open: 0.005, wet: 0.01, where: 'Warm stones, like the adder, and it has a pale collar. Look for the collar first.' },
}; // prettier-ignore
for (const [k, o] of Object.entries(CREATURES)) Object.assign(o, { k, body: o.body ?? 'butterfly', coat: o.coat ?? 0 }); // prettier-ignore
export const NAMES = Object.keys(CREATURES),
  CASE = 12, // so many have a place in a case
  BOX = 3, // and so much of BOX in a box
  CARRIES = 12; // what somebody has room for in jars and folded leaves
const SNAKES = new Set(['adder', 'grassnake']);

// Which of them a body of bodies.js is, or a butterfly of butterflies.js.
export function kindOf(b) {
  if (b.k?.broods) return CREATURES[b.kind] ? b.kind : null;
  const l = NAMES.filter(k => CREATURES[k].body === b.kind);
  return l.length > 1 ? (l.find(k => CREATURES[k].coat === b.coat) ?? l[0]) : (l[0] ?? null);
}
// size: beside what is usual for it; u: 0 to 1, where nothing one could see says whether it is a rare one.
export function caught(k, { size = 1, u = 1, odd, her, day, at }) {
  const K = CREATURES[k],
    c = { k, mm: round(K.mm * size), day: floor(day) };
  if (at) c.at = at;
  if (her) c.her = true;
  if (odd ?? (K.rare && u < K.rare[1])) c.odd = true;
  return c;
}
export const size = c => c.mm / CREATURES[c.k].mm;
export const worth = c =>
  max(1, round(CREATURES[c.k].coin * max(0.5, 1 + 3 * (size(c) - 1)) * (c.odd ? 8 : 1)));
// Which of two of a kind somebody would rather have.
export const finer = (a, b) => (!b || !!a.odd !== !!b.odd ? !b || !!a.odd : a.mm > b.mm);

// Measured with what everybody has with them.
const QUARTERS = ['', ' and a quarter', ' and a half', ' and three quarters'],
  COUNT = [
    'no',
    'one',
    'two',
    'three',
    'four',
    'five',
    'six',
    'seven',
    'eight',
    'nine',
    'ten',
    'eleven',
    'twelve',
  ];
export function measure(c) {
  const [u, one, many] = c.mm >= 300 ? [300, 'foot', 'feet'] : [19, 'finger', 'fingers'],
    q = max(1, round((4 * c.mm) / u)),
    n = floor(q / 4),
    say = n ? `${COUNT[n] ?? n}${QUARTERS[q % 4]} ${q === 4 ? one : many}` : `${['', 'a quarter of', 'half', 'three quarters of'][q % 4]} a ${one}`; // prettier-ignore
  return `${say} ${u === 300 ? 'long' : 'across'}`;
}
const ODD = 'half male and half female', // what it is where its kind says nothing else
  PAIRS = new Set(['orangetip', 'brimstone', 'fritillary', 'blue']);
export const name = c => `${CREATURES[c.k].one}${c.odd ? `, ${CREATURES[c.k].rare?.[0] ?? ODD}` : ''}`;
export function says(c, now) {
  const s = size(c),
    ago = now === undefined ? 0 : floor(now) - c.day,
    sex = PAIRS.has(c.k) && !c.odd ? (c.her ? 'A female, ' : 'A male, ') : '',
    how = s > 1.12 ? ', large for its kind' : s < 0.9 ? ', small for its kind' : '',
    say = `${sex}${measure(c)}${how}.`,
    when = now === undefined ? '' : ago < 1 ? 'today' : ago < 2 ? 'yesterday' : ago < 48 ? `${ago} days ago` : ago < YEAR * 1.5 ? 'a good while ago' : `${round(ago / YEAR)} years ago`; // prettier-ignore
  return `${say[0].toUpperCase()}${say.slice(1)}${when || c.at ? ` Found${c.at ? ` ${c.at}` : ''}${when ? ` ${when}` : ''}.` : ''}`;
}
// In a list: 'two frogs and an adder'.
export function list(l) {
  const n = {};
  for (const c of l) n[c.k] = (n[c.k] ?? 0) + 1;
  const w = Object.entries(n).map(([k, m]) =>
    m > 1 ? `${COUNT[m] ?? m} ${CREATURES[k].many}` : CREATURES[k].one,
  );
  return w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w.at(-1)}` : (w[0] ?? 'nothing');
}

// ------------------------------------------------------------------ where they are kept
const taken = p => (p.keeps ?? []).reduce((n, c) => n + (CREATURES[c.k].big ?? 1), 0);
// what: 'case' or 'box'. Null where it can go in, or why not.
export function refuses(what, p, c) {
  const K = CREATURES[c.k];
  if (K.into !== what) return what === 'case' ? 'It is alive, and it ought to stay so. It wants a box.' : 'In there it would be eaten. It belongs in a case.'; // prettier-ignore
  if (what === 'case') return (p.keeps?.length ?? 0) < CASE ? null : 'There is no pin left for it.';
  if (taken(p) + K.big > BOX) return 'There is no room for it in there.';
  return null;
}
// Days between two on which they are awake: in winter nothing of this eats.
export function awake(a, b) {
  const up = WINTER * YEAR,
    f = d => floor(d / YEAR) * up + min(up, d - floor(d / YEAR) * YEAR);
  return max(0, f(b) - f(a));
}
export const FULL = 12, // days that one feeding lasts
  LEAVES = 30; // and after so many without, whatever was in the box has found the way out
// How those in a box are: 'well', 'hungry', 'gone', or 'asleep' in winter.
export function fares(p, day) {
  if (!p.keeps?.length) return 'well';
  const d = awake(p.fed ?? day, day);
  return d > LEAVES ? 'gone' : ((day % YEAR) + YEAR) % YEAR >= WINTER * YEAR ? 'asleep' : d > FULL ? 'hungry' : 'well'; // prettier-ignore
}

// ------------------------------------------------------------------ ants
const MANY = 900, // a box holds no more
  FEW = 15, // the queen and those who never leave her: with them it can always begin again
  DIGS = 45; // days until a well fed people of them has dug through the whole box
export const colony = day => ({ day: floor(day), fed: day, seen: floor(day), folk: 40, dug: 0 });
// What has become of them since somebody last looked. It is counted day by day from what is written down, so it comes to the same however often one looks.
export function grow(c, day) {
  for (let d = c.seen; d < floor(day); d++) {
    if (!awake(d, d + 1)) continue;
    const ate = awake(c.fed, d) <= FULL;
    c.folk = ate ? min(MANY, c.folk * (1 + 0.07 * (1 - c.folk / MANY))) : max(FEW, c.folk * 0.97);
    if (ate) c.dug = min(1, c.dug + (0.35 + 0.65 * min(1, c.folk / 300)) / DIGS);
  }
  c.seen = max(c.seen, floor(day));
  return c;
}
// The ways they dig, in a box that is one wide and one high: [{ a: [x, y], b, of: the one it goes on from, or -1, n: how soon it is dug, 0 to 1 }]. The first goes
// down from the top, and every other begins where one before it ends, mostly level, with chambers (r) here and there. What is dug stays as it is: more days, more of the same ways.
export function tunnels(seed) {
  const r = rng(0.01 + 0.98 * hash(floor(seed * 9973), 1, 3911)),
    l = [{ a: [0.3 + 0.4 * r(), 0.96], b: [0, 0], of: -1, n: 0, r: 0 }],
    N = 34;
  l[0].b = [l[0].a[0] + 0.1 * (r() - 0.5), 0.8];
  for (let i = 1, tries = 0; i < N && tries < 900; tries++) {
    const of = floor(l.length * r() ** 0.7),
      from = l[of].b,
      down = r() < 0.4,
      a = down ? -1.57 + (r() - 0.5) * 0.9 : (r() < 0.5 ? 0 : 3.1416) + (r() - 0.5) * 0.6,
      d = 0.07 + 0.11 * r(),
      b = [from[0] + cos(a) * d, from[1] + sin(a) * d];
    if (b[0] < 0.05 || b[0] > 0.95 || b[1] < 0.06 || b[1] > 0.85) continue;
    // never so near another that there would be no earth between them
    if (l.some((o, j) => j !== of && near(o, b) < 0.055)) continue;
    l.push({ a: from, b, of, n: i / N, r: r() < 0.28 ? 0.028 + 0.016 * r() : 0 });
    i++;
  }
  return l;
}
const near = ({ a, b }, [x, y]) => {
  const [u, v] = [b[0] - a[0], b[1] - a[1]],
    t = max(0, min(1, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v || 1)));
  return Math.hypot(x - a[0] - t * u, y - a[1] - t * v);
};
export const isSnake = k => SNAKES.has(k);

// What becomes of what people break, lose and leave lying. Wood burns, iron and rope are worth something, and nobody walks past a good board:
// near houses a broken cart is gone within days, along a busy road it is picked over first, and only what lies where nobody comes is left to
// the grass. Only the rule: what it looks like is leftovers.js, who comes for it is each game's own business.
//   where  { people: metres to the nearest house, busy: 0..1 how much goes by there }
//   luck   0..1, fixed for each thing, so that the same thing always comes to the same end and nothing about it has to be saved
import { hash } from './random.js';
import { YEAR } from './world.js';
import { STUFF } from './wear.js';

// What sort of thing each kind of goods.js is. What is not here stays: stones, dead trees, a bench somebody put there, dung.
export const SORT = {};
for (const [sort, kinds] of Object.entries({
  cart: 'cart spill',
  useful: 'wheel wheel2 axle planks crate barrel sack sacks rope bucket basket yoke spade',
  wood: 'wheel3 smashed staves heap faggot billets',
  trash: 'rag boot boots hat jug shards',
}))
  for (const k of kinds.split(' ')) SORT[k] = sort;
export const plain = kind => kind.replace(/ dry$/, ''); // the same thing where it never rains
export const sortOf = kind => SORT[plain(kind)];

const KEEN = { cart: 1, useful: 1, wood: 0.8, trash: 0.45 }, // how glad whoever lives near is of it, or how much it is in their way
  PASSED = { cart: 1, useful: 1, wood: 0.7, trash: 0.15 }, // and somebody on the way to somewhere else
  { wood: LOG, cloth: RAG } = STUFF,
  ROTS = { cart: 1.1 * LOG.last, useful: LOG.last, wood: 0.8 * LOG.last, trash: RAG.last }; // days
const near = m => Math.exp(-Math.max(0, m) / 450),
  rate = (sort, { people, busy = 0 }) =>
    0.3 * KEEN[sort] * near(people) + 0.09 * PASSED[sort] * busy + 0.0015;
// How many days it lies there, and how that ends: 'taken' or 'rotted'.
export function lasting(sort, where, luck, luck2 = luck) {
  const taken = 1.2 - Math.log(1 - 0.98 * luck) / rate(sort, where),
    rotted = ROTS[sort] * (0.7 + 0.6 * luck2);
  return taken < rotted ? { days: taken, how: 'taken' } : { days: rotted, how: 'rotted' };
}
// People do this by daylight: the same day, at an hour in the morning or early afternoon.
export const byDay = (day, luck) => Math.floor(day) + 0.16 + 0.36 * luck;
export const PICKED = 0.4, // after this share of its time whatever could simply be carried off has gone
  GROWN = 0.3 * YEAR; // and after this the grass has come through it

// Not everything goes. Most of what lies about was never worth the walk: it is wet through, or stone and iron, or it simply became part of the place, and the
// grass, the moss and at last a tree have it. Near houses somebody wants the good wood, and still leaves a good third;
// along a busy road somebody always has a use for it.
const STAYS = { cart: 0.4, useful: 0.4, wood: 0.35, trash: 0.4 };
export const staying = (sort, { people, busy = 0 }) =>
  STAYS[sort] + (1 - STAYS[sort]) * (0.85 - 0.65 * busy) * (1 - near(people));
export const OLD = 1.4 * YEAR; // from then on it looks as it always will
// How far that has gone after so many days: '', 'grown', 'old'; and when it goes further.
export const agedOf = days =>
  days < GROWN
    ? { stage: '', next: GROWN }
    : days < OLD
      ? { stage: 'grown', next: OLD }
      : { stage: 'old', next: Infinity };

// One place where such things are left again and again. Which of them lies there today, if any: { turn: the how-manyth it is, stage: null when there
// is none, '', 'picked' or 'grown', until: the day on which that changes, ends: the day somebody comes for it }.
// Where the thing there is one of those that stay, stays is true, and it only grows older: stage '', 'grown' or 'old'. a, b: whole numbers, its own.
export function turnOf(sort, where, a, b, day) {
  if (hash(a, b, 1711) < staying(sort, where)) {
    const from = -6 * YEAR * Math.sqrt(hash(a, b, 1712)), // most had lain there for years before anybody began to count
      { stage, next } = agedOf(day - from);
    return { turn: -1, stays: true, stage, until: from + next };
  }
  const left = 0.004 + 0.012 * near(where.people) + 0.045 * (where.busy ?? 0), // how many a day are left there
    P = Math.max(9, 1 / left + Math.min(1 / rate(sort, where), ROTS[sort])),
    phase = hash(a, b, 1701) * P,
    turn = Math.floor((day + phase) / P),
    h = q => hash(a + turn * 8191, b, 1702 + q),
    { days, how } = lasting(sort, where, h(1), h(2)),
    life = Math.min(days, 0.8 * P),
    begins = turn * P - phase + h(3) * (0.85 * P - life);
  let end = begins + life;
  if (how === 'taken' && (end = byDay(end, h(4))) < begins + 0.1) end++;
  if (day < begins) return { turn, stage: null, until: begins };
  if (day >= end) return { turn, stage: null, until: (turn + 1) * P - phase };
  const o = { turn, stage: '', ends: how === 'taken' ? end : undefined, until: end };
  const picked = begins + PICKED * (end - begins),
    grown = begins + GROWN;
  for (const [at, stage] of [
    [picked, 'picked'],
    [grown, 'grown'],
  ])
    // prettier-ignore
    if (day >= at) o.stage = stage;
    else o.until = Math.min(o.until, at);
  return o;
}

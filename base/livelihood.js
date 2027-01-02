// What it is to live by some work, the same for every trade: whoever does it has tools that wear, learns by doing it, earns and spends, owes what falls due, and has people at home
// who eat. Nothing here knows what the work is, and nothing is drawn. A game gives each trade its place, its materials and its buyers, and these are always real ones of its world.
//   w = lives({ craft, who, day, tools })     one plain object: { craft, who, since, day, tools: { name: 1 new to 0 done for }, in, out, past, owes, lean, sold }
//   worked(w, trade, tool)  one piece of work is done: a little is learned, the tool is a little more worn. Gives { broke, better: a line, when something has changed }
//   good(w, trade, tool)    how well it is done, 0.45 to 1.1: who does it, and with what
//   earns(w, what, n), spends(w, what, n)     the book of the season; turns(w, day) closes it; reckoning(w) says it
//   dues(w, n), settles(w, coin)   what has to be paid and is not paid yet; gives what is paid now
//   eats(w, mouths, had)    a day at home: had is how many were fed. Gives how many days some of them have gone without
import { does } from './succession.js';
import { YEAR } from './world.js';

const { min, max, round } = Math,
  QUARTER = YEAR / 4,
  LEARN = 0.006, // of a piece of work, for somebody who knows nothing yet
  WEAR = 0.008; // of a tool, for a piece of work: a year of it, more or less

// What a tool costs new, what it costs to have it put right, how much iron is in it, and what somebody sees.
export const TOOLS = {
  hoe: { one: 'a hoe', coin: 5, mend: 2, iron: 1 },
  sickle: { one: 'a sickle', coin: 6, mend: 2, iron: 1 },
  knife: { one: 'a skinning knife', coin: 5, mend: 2, iron: 1 },
  bow: { one: 'a bow', coin: 9, mend: 2, iron: 0 },
  spear: { one: 'a spear', coin: 8, mend: 2, iron: 1 },
  pans: { one: 'pans and a spit', coin: 8, mend: 3, iron: 1 },
  peel: { one: 'a peel and a trough', coin: 7, mend: 2, iron: 0 },
  hammer: { one: 'a hammer and tongs', coin: 7, mend: 2, iron: 1 },
  saw: { one: 'a saw and a plane', coin: 8, mend: 2, iron: 1 },
  cleaver: { one: 'a cleaver and block', coin: 8, mend: 2, iron: 1 },
  awl: { one: 'an awl and last', coin: 6, mend: 2, iron: 1 },
  drawknife: { one: 'a drawknife', coin: 7, mend: 2, iron: 1 },
  wheel: { one: 'a wheel', coin: 12, mend: 3, iron: 0 },
  feathers: { one: 'a knife for feathers', coin: 5, mend: 2, iron: 1 },
  chisel: { one: 'a chisel and mallet', coin: 8, mend: 2, iron: 1 },
  spindle: { one: 'a spindle and combs', coin: 5, mend: 2, iron: 0 },
  shears: { one: 'a pair of shears', coin: 6, mend: 2, iron: 1 },
  loom: { one: 'a loom', coin: 26, mend: 4, iron: 0 },
};
export const edge = v => (v > 0.7 ? 'good' : v > 0.35 ? 'worn' : v > 0 ? 'nearly done for' : 'broken');
// How far along somebody is, as others would say it.
export const STEPS = [
  [0, 'a beginner'],
  [0.3, 'somebody who can be left alone with it for an hour'],
  [0.55, 'somebody who knows the work'],
  [0.75, 'somebody others come to ask'],
  [0.92, 'a master'],
];
export const step = v => STEPS.findLastIndex(([n]) => v >= n);

export const lives = ({ craft, who, day, tools = [] }) => ({
  craft,
  who,
  since: day,
  day,
  tools: Object.fromEntries(tools.map(t => [t, 0.8])),
  in: {},
  out: {},
  past: [],
  owes: 0,
  lean: 0,
});
const skill = (w, trade) => trade.lives.knows(w.who)[w.craft] ?? 0;
export function good(w, trade, tool) {
  const t = tool === undefined ? 1 : (w.tools[tool] ?? 0);
  return does(skill(w, trade)) * (t > 0.35 ? 1.1 : t > 0 ? 0.9 : 0.6);
}
export function worked(w, trade, tool, n = 1) {
  const was = skill(w, trade),
    now = trade.lives.learns(w.who, w.craft, n * LEARN * max(0.08, 1.05 - was)),
    o = {};
  if (step(now) > step(was)) o.better = `It goes by itself now, more than it did. They say you are ${STEPS[step(now)][1]}.`; // prettier-ignore
  const t = w.tools[tool];
  if (t > 0) {
    w.tools[tool] = round(1e4 * max(0, t - n * WEAR)) / 1e4;
    if (!w.tools[tool]) o.broke = `That was the last of ${TOOLS[tool].one.replace(/^an? /, 'your ')}. You can go on without it, but not well.`;
    else if (t > 0.35 && w.tools[tool] <= 0.35) o.broke = `${TOOLS[tool].one.replace(/^an? /, 'Your ')} will not last much longer. It wants mending.`; // prettier-ignore
  }
  return o;
}
// ---- the book
const cents = n => round(100 * n) / 100;
export const earns = (w, what, n) => n > 0 && (w.in[what] = cents((w.in[what] ?? 0) + n));
export const spends = (w, what, n) => n > 0 && (w.out[what] = cents((w.out[what] ?? 0) + n));
export const sum = o => Object.values(o).reduce((a, n) => a + n, 0);
// A season is over: gives how it went, { in, out }, or null while it goes on.
export function turns(w, day) {
  if (Math.floor(day / QUARTER) === Math.floor(w.day / QUARTER)) return ((w.day = day), null);
  const o = { day, in: sum(w.in), out: sum(w.out) };
  w.past = [...w.past, o].slice(-8);
  Object.assign(w, { day, in: {}, out: {} });
  return o;
}
export function reckoning(w) {
  const say = o =>
      Object.entries(o)
        .sort((a, b) => b[1] - a[1])
        .map(([k, n]) => `${k} ${round(n)}`)
        .join(', '),
    a = sum(w.in),
    b = sum(w.out),
    last = w.past.at(-1),
    l = [];
  l.push(a || b ? `This season ${round(a)} coin has come in${a ? ` (${say(w.in)})` : ''} and ${round(b)} has gone out${b ? ` (${say(w.out)})` : ''}.` : 'Nothing has come in this season, and nothing has gone out.'); // prettier-ignore
  if (last) l.push(last.in >= last.out ? `Last season ${round(last.in - last.out)} was left over.` : `Last season cost ${round(last.out - last.in)} more than it brought.`); // prettier-ignore
  return l;
}
// ---- what falls due
export const dues = (w, n) => (w.owes = cents(w.owes + n));
export function settles(w, coin) {
  const n = min(w.owes, Math.floor(100 * max(0, coin)) / 100);
  w.owes = cents(w.owes - n);
  return n;
}
// ---- those at home
export function eats(w, mouths, had) {
  return (w.lean = had >= mouths ? max(0, w.lean - 2) : w.lean + 1);
}

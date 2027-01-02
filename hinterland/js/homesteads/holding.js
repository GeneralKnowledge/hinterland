// The holding of somebody who is played: a home of life.js like every other, and one of its people is them. Their family goes on by itself as all families do (the garden,
// the milk, the walk to market, the food on the table); what is left to them is their share of the strips, and whatever they decide. Nobody else does that share, and
// what it brings is counted here and not by trade. Plain data in the home, h.mine:
//   { who: which of its folk, since, grain: sacks in the loft, wood: for the winter, beasts: [kinds that were bought], strips: { 'field/strip': { soil, sown, care, cut, key, n } },
//     more: [plots whose strips they work as well],
//     help: { i: the home they are from, name, till, pay } or null, cold: nights without a fire }
// A strip has to be dug, sown, weeded and cut when its time is (base/season.js); what was left undone is missing at the harvest, and nobody says so before.
import { strips, courseOf, seedOf } from 'base/strips.js';
import { corn } from 'base/season.js';
import { YEAR } from 'base/world.js';

const { min, max, floor } = Math;
export const STROKES = 8, // pieces of work on a strip, each time it needs some
  SEED = 3, // sacks of seed for a strip, as against eighteen it may bring
  PAY = 1, // coin a day for somebody who helps
  HELPS = 4, // pieces of work they do in a day
  BURNS = 0.34, // of a load of wood, a winter's night
  KEEPS = 60; // sacks in a loft
const SACKS = 2.4; // for each piece of work at the harvest, when all has been done well
// The strips of one house: every house has its own, all over the fields, so that nobody has only the wet end.
export function own(o, i, more = []) {
  const all = o.fields.flatMap((f, k) => strips(f).map(s => ({ f, k, ...s })));
  return o.estate ? [] : all.filter((_, n) => [i, ...more].includes(n % o.plots.length));
}
const fresh = () => ({ soil: 0.7, sown: 1, care: 0.6, cut: 0, key: null, n: 0 }); // whoever had it before did what they could
// What a strip wants today: { work, want, n: how much of it is done, key, days: how long it has been so }, or null.
export function needs(o, h, s, day) {
  const c = corn(day, courseOf(s.n, seedOf(o, s.f)));
  if (!c.work || c.work === 'glean') return null;
  const key = `${c.work}${Math.round(day - c.days)}`,
    r = h.mine.strips[`${s.k}/${s.n}`];
  return { work: c.work, want: STROKES, n: r?.key === key ? r.n : 0, key, days: c.days };
}
// Everything there is to do on it today: [{ s, ...needs }], what cannot wait first.
const HASTE = { reap: 4, sow: 3, plough: 2, weed: 1 };
export const todo = (o, h, day) =>
  own(o, h.i, h.mine.more)
    .map(s => ({ s, ...needs(o, h, s, day) }))
    .filter(q => q.work && q.n < q.want)
    .sort((a, b) => HASTE[b.work] - HASTE[a.work]);
// One piece of work. good: 0.45 to 1.1, sky: what the weather lets grow. Gives { work, left, got: sacks }, or { short: true } when there is no seed.
export function stroke(o, h, s, day, good, sky = 1) {
  const q = needs(o, h, s, day),
    { mine } = h;
  if (!q || q.n >= q.want) return null;
  const r = (mine.strips[`${s.k}/${s.n}`] ??= fresh());
  if (q.work === 'sow' && mine.grain < SEED / STROKES) return { short: true };
  if (r.key !== q.key) {
    r.key = q.key;
    r.n = 0;
    if (q.work === 'sow') Object.assign(r, { sown: 0, care: 0, cut: 0 });
    if (q.work === 'plough') r.soil = 0;
    if (q.work === 'weed') r.care = 0;
  }
  r.n++;
  const part = (good / 1.1) * (1 / STROKES);
  let got = 0;
  if (q.work === 'plough') r.soil = min(1, r.soil + part);
  else if (q.work === 'weed') r.care = min(1, r.care + part);
  else if (q.work === 'sow') {
    mine.grain = max(0, mine.grain - SEED / STROKES);
    r.sown = min(1, r.sown + 1 / STROKES);
  } else {
    got = SACKS * max(0.1, r.sown) * (0.6 + 0.4 * r.care) * (0.75 + 0.25 * r.soil) * max(0.4, min(1.15, sky)) * (0.7 + 0.3 * (good / 1.1)); // prettier-ignore
    mine.grain = min(KEEPS, mine.grain + got);
    if (r.n >= q.want) r.sown = 0; // it is cut: there is nothing on it until somebody sows
  }
  return { work: q.work, left: q.want - r.n, got };
}
// A day goes by on it. farms: life.js. Gives what somebody at home would say of it: [line].
export function daily(farms, o, A, h, day, sky) {
  const { mine } = h,
    said = [],
    u = (((day % YEAR) + YEAR) % YEAR) / YEAR,
    winter = u > 0.78 || u < 0.06;
  if (mine.help) {
    const from = A.homes.find(q => q.i === mine.help.i),
      pay = min(h.coin, mine.help.pay);
    if (!from || from === h || day > mine.help.till || pay < mine.help.pay) {
      said.push(!from ? `${mine.help.name} does not come any more.` : day > mine.help.till ? `${mine.help.name} has done what was agreed, and has gone back to their own.` : `There is no coin in the chest for ${mine.help.name}, so they have gone home.`); // prettier-ignore
      mine.help = null;
    } else {
      h.coin -= pay;
      from.coin += pay;
      mine.paid = (mine.paid ?? 0) + pay;
      for (let i = 0; i < HELPS; i++) {
        const q = todo(o, h, day)[0];
        if (!q || stroke(o, h, q.s, day, 0.8, sky)?.short) break;
      }
    }
  }
  if (winter) {
    if (mine.wood > 0) {
      mine.wood = max(0, mine.wood - BURNS);
      mine.cold = 0;
      if (!mine.wood) said.push('That was the last of the wood.');
    } else {
      mine.cold = (mine.cold ?? 0) + 1;
      h.thin = min(1, h.thin + 0.05);
      if (mine.cold % 4 === 1)
        said.push('There is no wood in the house. We went to bed with the sun, and in our coats.');
    }
    // whatever was bought beside what has always stood there has to be fed
    for (const [i, kind] of [...mine.beasts].entries()) {
      const eats = { cow: 0.09, ox: 0.09, donkey: 0.06, pig: 0.05 }[kind] ?? 0.03;
      if (mine.grain >= eats) mine.grain -= eats;
      else if (farms.r('beasts') < 0.05) {
        mine.beasts.splice(i, 1);
        said.push(`The ${kind} is dead. There was nothing left to give it.`);
        break;
      }
    }
  } else mine.cold = 0;
  // what lies in a loft the mice have some of
  mine.grain = floor(1000 * mine.grain * 0.998) / 1000;
  return said;
}

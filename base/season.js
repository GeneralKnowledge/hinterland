// What time of year it is, and how corn stands in the fields then. One answer for everything that changes with the year: leaves, fields, work,
// animals. It follows from the day alone (g.date(), or a world's day), so nobody has to keep or save it.
//   season(day)       { year, u: 0..1 through the year from the first of spring, k: 0..3, name, f: 0..1 through this season, cold: 0..1 }
//   corn(day, course) how a strip of field stands: { what, tall, ripe, thick, straw, bare, weeds, days, work }
// Three courses take turns on every strip, so that in any week some of the land is green, some bare and some resting: corn sown in autumn,
// then corn sown in spring, then a year of rest, grazed and ploughed twice. Which course a strip is on: courseOf in strips.js.
import { YEAR, SEASONS } from './world.js';
import { smooth, lerp } from './random.js';

export { YEAR, SEASONS };
export function season(day) {
  const year = Math.floor(day / YEAR),
    u = day / YEAR - year,
    k = Math.min(3, Math.floor(u * 4));
  return {
    year,
    u,
    k,
    name: SEASONS[k],
    f: u * 4 - k,
    cold: u > 0.5 ? smooth(0.62, 0.8, u) : 1 - smooth(0.02, 0.14, u),
  };
}
// [from when in the year, what, what people do there]
const COURSES = [
  // sown last autumn, cut at midsummer
  [
    [0, 'green', 'weed'],
    [0.32, 'ripe', 'reap'],
    [0.42, 'stubble', 'glean'],
    [0.9, 'ploughed', 'plough'],
  ],
  // sown in spring, cut in early autumn
  [
    [0, 'ploughed', 'sow'],
    [0.07, 'green', 'weed'],
    [0.46, 'ripe', 'reap'],
    [0.59, 'stubble', 'glean'],
  ],
  // resting
  [
    [0, 'fallow', null],
    [0.2, 'ploughed', 'plough'],
    [0.34, 'fallow', null],
    [0.52, 'ploughed', 'sow'],
    [0.64, 'green', null],
  ],
];
export const LAST = [0.42, 0.59]; // when the last sheaf of each corn is in
// tall: 1 is a grown ear; ripe: 0 green to 1 gold; thick: how much of the ground has something on it; straw, bare, weeds: what the ground
// between shows; days: how long it has stood like this; work: weed, reap, glean, plough, sow or null.
export function corn(day, course) {
  const { year, u } = season(day),
    c = (((course + year) % 3) + 3) % 3,
    l = COURSES[c];
  let i = l.length - 1;
  while (l[i][0] > u) i--;
  const [from, what, work] = l[i],
    to = l[i + 1]?.[0] ?? 1,
    f = (u - from) / (to - from),
    o = { what, work, days: (u - from) * YEAR, tall: 0, ripe: 0, thick: 0, straw: 0, bare: 0, weeds: 0 };
  if (what === 'green') {
    const late = c === 2; // sown for next year: it stands a hand high all winter
    Object.assign(o, {
      tall: late
        ? lerp(0.05, 0.16, f)
        : c
          ? lerp(0.05, 0.95, smooth(0, 0.85, f))
          : lerp(0.16, 1, smooth(0.1, 0.8, f)),
      thick: late ? smooth(0, 0.4, f) : c ? smooth(0, 0.2, f) : 1,
    });
  } else if (what === 'ripe') Object.assign(o, { tall: c ? 0.95 : 1, ripe: smooth(0, 0.3, f), thick: 1 });
  else if (what === 'stubble')
    Object.assign(o, {
      tall: 0.13,
      ripe: 1,
      thick: lerp(0.9, 0.35, f),
      straw: lerp(1, 0.45, f),
      weeds: 0.5 * f,
    });
  else if (what === 'fallow') o.weeds = i ? lerp(0.25, 0.7, f) : lerp(0.75, 0.95, f);
  else o.bare = 1;
  return o;
}

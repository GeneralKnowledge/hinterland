// What grows at a place, out of what the place is like, and never out of a list for each land. A site is four numbers that any land can give:
//   rain   what falls against what the sun takes back: 0 desert, 0.2 to 0.5 dry grassland, above 0.7 closed forest (never below 0, may pass 1)
//   wet    water in the ground: 0 far below, 0.5 the bank of a brook, 1 standing in it
//   rich   the soil: -1 poor sand, 0 light and well drained, 1 heavy clay
//   warm   degrees over the year: about 10 in the lowland forest, 2.5 where the last trees stand
// Each kind says on each of them what it bears: [nothing below, well from, well to, nothing above]. Where several could stand, the one that is
// strongest there (`much`) mostly wins, but every kind also has patches of its own, so that woods change from one hillside to the next.
import { noise, smooth } from './random.js';

const ANY = [-9, -9, 99, 99];
export const NEEDS = {
  oak: { rain: [0.55, 0.78, 99, 99], wet: [-9, -9, 0.3, 0.55], rich: [-0.5, 0.05, 9, 9], warm: [6, 7.6, 20, 24] },
  beech: { rain: [0.7, 0.92, 99, 99], wet: [-9, -9, 0.12, 0.35], rich: [-0.6, -0.2, 0.3, 0.75], warm: [4.8, 6.6, 13, 17], much: 1.6 },
  birch: { rain: [0.55, 0.8, 99, 99], wet: [-9, -9, 0.5, 0.95], rich: [-9, -9, -0.3, 0.8], warm: [2.5, 4.5, 14, 19], much: 0.3 },
  pine: { rain: [0.36, 0.6, 99, 99], wet: [-9, -9, 0.15, 0.5], rich: [-9, -9, -0.45, -0.1], warm: [3, 4.8, 15, 20], much: 1.2 },
  alder: { rain: [0.3, 0.55, 99, 99], wet: [0.28, 0.5, 9, 9], rich: ANY, warm: [5.5, 7, 17, 21], much: 1.7 },
  willow: { rain: [0.12, 0.3, 99, 99], wet: [0.34, 0.6, 9, 9], rich: ANY, warm: [5, 6.5, 22, 26] },
  fir: { rain: [0.75, 0.95, 99, 99], wet: [-9, -9, 0.3, 0.6], rich: ANY, warm: [2.8, 4.7, 6.6, 8.4], much: 1.5 },
  larch: { rain: [0.6, 0.85, 99, 99], wet: [-9, -9, 0.3, 0.6], rich: ANY, warm: [2, 3, 5, 6], much: 1.3 },
  'stone pine': { rain: [0.6, 0.85, 99, 99], wet: [-9, -9, 0.2, 0.5], rich: ANY, warm: [1.8, 2.5, 4.4, 5.6], much: 0.7 },
  'holm oak': { rain: [0.24, 0.36, 0.6, 0.82], wet: [-9, -9, 0.3, 0.6], rich: ANY, warm: [9.5, 11, 99, 99], much: 1.3 },
  tamarisk: { rain: [-9, -9, 0.34, 0.46], wet: [0.1, 0.3, 9, 9], rich: ANY, warm: [11, 13, 99, 99] },
}; // prettier-ignore
const AXES = ['rain', 'wet', 'rich', 'warm'],
  salt = {};
Object.keys(NEEDS).forEach((k, i) => (salt[k] = 760 + i));
// How well a kind does at a site, 0 to 1.
export function suits(name, site) {
  let v = 1;
  for (const a of AXES) {
    const [none, from, to, gone] = NEEDS[name][a],
      q = site[a];
    if (q <= none || q >= gone) return 0;
    v *= (q < from ? smooth(none, from, q) : 1) * (q > to ? smooth(gone, to, q) : 1);
  }
  return v;
}
// Which of `names` stands at x, z, and how well it does there: { name, well }, or null where none of them can live. b: chance, 0 to 1.
export function among(names, site, x, z, b) {
  const l = [];
  let all = 0;
  for (const name of names) {
    const well = suits(name, site);
    if (well <= 0.02) continue;
    const own = Math.max(0.08, 0.5 + 1.5 * noise(x / 170, z / 170, salt[name])),
      w = (well * own) ** 2 * (NEEDS[name].much ?? 1);
    l.push([name, well, w]);
    all += w;
  }
  for (const [name, well, w] of l) if ((b -= w / all) <= 0) return { name, well };
  return l.length ? { name: l[l.length - 1][0], well: l[l.length - 1][1] } : null;
}

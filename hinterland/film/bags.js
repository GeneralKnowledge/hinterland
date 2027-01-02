// What people carry their things in, for looking at after a change to base/bags.js, pack() in arms.js or to who has which in clothes.js:
//   node hinterland/tools/film.mjs bags look=1 only=tent,light,packs,bags
import { move } from '../js/director.js';
import { sample } from '../js/map.js';
import { Crowd, GEAR } from 'base/crowd.js';
import { KIT, outfit, withBag } from 'base/clothes.js';

const AT = { x: 126, z: 2560, yaw: 0 };
let many;
const wake = g => (many ??= new Crowd(g.stage, { max: 24, uFolk: g.edge.homes.U.uFolk, uFire: g.edge.homes.U.uFire, uBounce: g.edge.homes.U.uBounce, mat: g.edge.homes.mat })); // prettier-ignore
const one = (id, { trade = 'carrier', gear = GEAR.none, seed, bag, sex = id % 2, ...rest } = {}) => {
  const { fit } = outfit(id, { trade, age: 34, sex });
  return {
    id, tall: 1, folk: id % 7, tone: (id * 0.37) % 1, hood: 0, stoop: 0, work: 0, sit: 0, gear, wear: 0, ...(seed && { seed }),
    fit: bag === undefined ? fit : [(fit[0] & ~(KIT.cloak | KIT.shawl | (7 << 15))) + bag * 2 ** 15, ...fit.slice(1)],
    ...rest,
  }; // prettier-ignore
};
const base = { seconds: 1, T: 0.42, sky: 'fair', from: AT, ease: 'even', hand: 0, stop: 11 };
const crowd = (name, people, { turn = 0, size = 2.5 } = {}) => ({
  ...base,
  name,
  cast: { all: g => (wake(g), () => ({ ...AT, y: sample(AT.x, AT.z) })) },
  each(g, t, dt) {
    const y = sample(AT.x, AT.z),
      l = people();
    many.show(l.map((p, i) => ({ yaw: turn, x: AT.x + (i - (l.length - 1) / 2) * 0.9, y, z: AT.z, ...p })), dt); // prettier-ignore
  },
  end: () => many.show([], 0.01),
  cam: move.orbit({ on: 'all', part: 'chest', size, side: 180, by: 8, rise: 4, fov: 34 }),
});
// whoever plays, walking: st.pack as craft.js says it
const mine = (name, load, side, part = 'chest') => ({
  ...base,
  name,
  who: true,
  walk: [[0, 3], [0, -6]], // prettier-ignore
  each: g =>
    [
      ['pack', load],
      ['slung', 1],
    ].forEach(([k, v]) => Object.defineProperty(g.st, k, { get: () => v, set() {}, configurable: true })),
  cam: move.orbit({ on: 'hero', part, size: 2, side, by: 4, rise: 6, fov: 30, turn: true }),
});
const PACKS = () => [1, 2, 3, 4, 5].map(i => one(200 + i, { gear: GEAR.pack, seed: i / 5 - 0.1 })),
  BAGS = () => [1, 2, 3, 4, 5].map(i => one(220 + i, { bag: i }));
const CLOTHED = [1, 2, 3, 4, 5].map(i => one(230 + i, { bag: i, sex: 1 })),
  clothed = back => CLOTHED.map((p, i) => ({ ...p, ...(back && { gear: GEAR.pack, seed: i / 5 + 0.1 }), fit: withBag([(p.fit[0] & ~(KIT.straw | KIT.cap | KIT.coif | KIT.cowl)) | KIT.kerchief, ...p.fit.slice(1, 4), 0, 0, 0, 0], back ? 0 : i + 1, back) })); // prettier-ignore
export const shots = [
  crowd('headcloths', () => clothed()),
  crowd('headcloths-front', () => clothed(), { turn: 2.6 }),
  crowd('headcloths-packs', () => clothed(true)),
  ...[['tent', 1], ['light', 2], ['village', 0]].flatMap(([n, k]) => [[170, ''], [95, '-left'], [-95, '-right'], [10, '-front']].map(([side, w]) => mine(n + w, k, side))), // prettier-ignore
  crowd('packs', PACKS),
  crowd('packs-side', PACKS, { turn: 1.1 }),
  crowd('bags', BAGS),
  crowd('bags-front', BAGS, { turn: Math.PI }),
  crowd('bags-side', BAGS, { turn: 1.57 }),
];
export const cut = [];

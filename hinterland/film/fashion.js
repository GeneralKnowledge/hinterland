// What is worn at a court, for looking at after a change to base/looks.js, finery.js, fashion.js or to how cloth is drawn:
//   node hinterland/tools/film.mjs fashion look=2 only=court,behind,other,faces,heads,crowns
import { at, move } from '../js/director.js';
import { sample } from '../js/map.js';
import { Crowd } from 'base/crowd.js';
import { stature } from 'base/stature.js';
import { outfit } from 'base/clothes.js';
import { DYES, FINERY as F } from 'base/looks.js';

const AT = { x: 126, z: 2560, yaw: 0 };
let many;
const wake = g => (many ??= new Crowd(g.stage, { max: 24, uFolk: g.edge.homes.U.uFolk, uFire: g.edge.homes.U.uFire, uBounce: g.edge.homes.U.uBounce, mat: g.edge.homes.mat })); // prettier-ignore
const one = (id, { sex = 0, age = 34, trade, rank = 1, armed, gear = -1, ...rest }, set) => ({
  id,
  tall: stature({ id, sex }, age),
  folk: id % 7,
  tone: (id * 0.37) % 1,
  hood: 0,
  stoop: 0,
  work: 0,
  sit: 0,
  gear,
  wear: 0,
  fit: outfit(id, { sex, age, trade, rank, armed, set }).fit,
  ...rest,
});
const shot = (name, people, cam, back) => ({
  name,
  seconds: 3,
  T: 0.42,
  sky: 'fair',
  from: AT,
  ease: 'even',
  hand: 0,
  stop: 11,
  cast: {
    all: g => {
      wake(g);
      const y = sample(AT.x, AT.z);
      return () => ({ ...AT, y });
    },
  },
  each(g, t, dt) {
    const y = sample(AT.x, AT.z),
      l = people();
    many.show(l.map((p, i) => ({ yaw: back ? 0 : Math.PI, x: AT.x + (i - (l.length - 1) / 2) * (p.gap ?? 0.86), y, z: AT.z, ...p })), dt); // prettier-ignore
  },
  end: () => many.show([], 0.01),
  cam,
});
const dye = i => DYES[i][1],
  // as Fashion.set gives it back
  set = (hue, two, motif, o) => ({ beard: -1, form: 0, hair: 0, cares: 0, pieces: 0, motif, metal: 0, thread: 6, marks: 0, crown: 5, rich: 0.9, hue: dye(hue), colour: dye(two), ...o }), // prettier-ignore
  COURT = [
    one(11, { trade: 'reckoner', age: 58 }, set(0, 4, 2, { pieces: F.chain | F.ruff | F.glasses, beard: 1, form: 1 })), // prettier-ignore
    one(12, { trade: 'guard', age: 47 }, set(0, 5, 2, { pieces: F.badge | F.sabre | F.sash | F.braid, marks: 3, beard: 1, form: 2 })), // prettier-ignore
    one(13, { trade: 'leader', age: 52 }, set(0, 4, 2, { pieces: F.crown | F.sabre | F.mantle | F.chain, beard: 1, form: 3, thread: 7 })), // prettier-ignore
    one(14, { trade: 'landlord', age: 31, sex: 1 }, set(8, 4, 2, { pieces: F.chain | F.sash, hair: 1 })),
    one(15, { trade: 'landlord', age: 40 }, set(3, 4, 7, { pieces: F.plume | F.sabre | F.ruff, beard: 1, form: 1 })), // prettier-ignore
  ],
  OTHER = [
    one(21, { trade: 'landlord', age: 66 }, set(1, 7, 3, { pieces: F.chain | F.mantle, metal: 1 })),
    one(22, { trade: 'guard', age: 33 }, set(1, 9, 0, { pieces: F.badge | F.sabre, marks: 1, metal: 1, thread: 1, rich: 0.3 })), // prettier-ignore
    one(23, { trade: 'leader', age: 29, sex: 1 }, set(1, 7, 3, { pieces: F.crown | F.sabre | F.sash | F.mantle, hair: 1, metal: 1, crown: 2 })), // prettier-ignore
    one(24, { trade: 'reckoner', age: 60 }, set(5, 7, 4, { pieces: F.chain | F.glasses, metal: 1 })),
    one(25, { trade: 'landlord', age: 38 }, set(6, 7, 0, { pieces: 0, thread: 0, rich: 0.1 })),
  ],
  look = (cut, beard, grey) => cut + 8 * beard + 64 * grey + 8192,
  FACES = [[1, 0, 0], [3, 2, 9], [4, 3, 4], [5, 5, 0], [2, 5, 15], [1, 4, 0], [2, 3, 0], [3, 0, 14]].map(([c, b, g], i) => { // prettier-ignore
    const p = one(31 + i, { age: 40, gap: 0.62, rank: 0.4 });
    p.fit = [0, ...p.fit.slice(1, 4), look(c, b, g), i === 1 || i === 7 ? F.glasses : 0, 0, 0];
    return p;
  }),
  CROWNS = Array.from({ length: 8 }, (_, i) => one(51 + i, { trade: 'leader', age: 40, gap: 0.62 }, set(i, (i + 3) % 10, (i % 7) + 1, { pieces: i === 7 ? F.circlet : F.crown, crown: i, metal: i % 3 }))); // prettier-ignore
const wide = move.orbit({ on: 'all', part: 'chest', size: 2.6, side: 180, by: 8, rise: 2, fov: 34 });
export const shots = [
  shot('court', () => COURT, wide),
  shot('behind', () => COURT, wide, true),
  shot('other', () => OTHER, wide),
  shot('faces', () => FACES, move.orbit({ on: 'all', part: 'face', size: 1.7, side: 180, by: 8, rise: 2, fov: 40 })), // prettier-ignore
  shot('crowns', () => CROWNS, move.orbit({ on: 'all', part: 'face', size: 1.7, side: 180, by: 8, rise: 2, fov: 40 })), // prettier-ignore
  // the court of Hartholm in a good year, where it really stands
  ...['ruler', 'coin', 'guard'].map(who => ({
    name: 'hartholm-' + who,
    seconds: 3,
    T: 0.42,
    day: 5,
    from: at('cities', 'Hartholm, the market'),
    ease: 'even',
    hand: 0,
    stop: 6,
    cast: {
      one: g => {
        const city = g.cities.find(c => c.title === 'Hartholm'),
          { fashion } = city.hall.court,
          i = { ruler: 999, coin: 986, guard: 998 }[who];
        fashion.s.pomp = 0.95;
        fashion.s.crown ??= { form: 5, day: 0, by: 'Ansa' };
        city.hall.now = null;
        return () => {
          const o = {};
          city.where(city.folk[i], city.now, o);
          const q = city.people.list.find(q => q.p === city.folk[i].p) ?? o;
          return { x: q.x, y: q.y, z: q.z, yaw: q.yaw ?? 0 };
        };
      },
    },
    cam: move.orbit({ on: 'one', part: 'chest', size: 2.4, side: 195, by: 12, rise: 6, fov: 38 }),
  })),
  {
    // a crown of one's own
    name: 'own',
    seconds: 2,
    T: 0.42,
    sky: 'fair',
    from: AT,
    ease: 'even',
    hand: 0,
    stop: 8,
    who: true,
    set: g => g.one.dress({ head: 'crown3', tunic: [0.09, 0.02, 0.16], cloth: [0.34, 0.215, 0.05] }),
    cam: move.orbit({ on: 'hero', part: 'face', size: 1.6, side: 160, by: 20, rise: 4, fov: 36 }),
  },
];

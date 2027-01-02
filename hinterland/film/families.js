// Families side by side, for looking at after a change to base/hues.js or to how skin and hair are drawn: two parents, their children, and two grandchildren.
//   node hinterland/tools/film.mjs families look=1 only=wood,sand,red,street,sands,far
import { at, move } from '../js/director.js';
import { sample } from '../js/map.js';
import { Crowd } from 'base/crowd.js';
import { stature } from 'base/stature.js';
import { outfit } from 'base/clothes.js';
import { hues, shown, tinted } from 'base/hues.js';

const AT = { x: 126, z: 2560, yaw: 0 };
let many;
const one = (id, age, she, h, x) => ({
  id,
  x,
  z: 0,
  tall: stature({ id, sex: +she }, age),
  folk: id % 7,
  tone: tinted((id * 0.37) % 1, h),
  fit: outfit(id, { trade: 'farmer', age, sex: +she, rank: 0.5 }).fit.map((v, i) => (i ? v : v & ~0xf0)), // no hats
  hood: 0,
  stoop: 0,
  work: 0,
  sit: 0,
  gear: -1,
  wear: 0,
});
// Two parents, four children, whoever one of them married, and two children of theirs. fits: what all nine have to look like.
function family(from, sun, fits = () => true) {
  const o = { sun, folk: 'farms' };
  for (let n = from; ; n += 10) {
    const [he, she, wed] = [1, 2, 3].map(i => hues(n + i, [], o)),
      kids = [4, 5, 6, 7].map(i => hues(n + i, [he, she], o)),
      all = [he, she, ...kids, wed, ...[8, 9].map(i => hues(n + i, [kids[3], wed], o))];
    if (fits(all.map(shown)))
      return all.map((h, i) => one(from + 10 + i, [40, 38, 19, 17, 15, 21, 23, 7, 5][i], i % 2, h, (i - 4) * 0.5 + (i > 1 ? 0.2 : 0) + (i > 5 ? 0.2 : 0))); // prettier-ignore
  }
}
const shot = (name, l, size = 2.5) => ({
    name,
    seconds: 3,
    T: 0.42,
    sky: 'fair',
    from: AT,
    ease: 'even',
    hand: 0,
    stop: 9,
    cast: {
      all: g => {
        const { U, mat } = g.edge.homes;
        many ??= new Crowd(g.stage, { max: 16, uFolk: U.uFolk, uFire: U.uFire, uBounce: U.uBounce, mat });
        const y = sample(AT.x, AT.z);
        return () => ({ ...AT, y });
      },
    },
    each(g, t, dt) {
      const { eye } = g.stage;
      many.show(l.map(p => { const x = AT.x + p.x, z = AT.z + p.z; return { ...p, x, z, y: sample(x, z), yaw: Math.PI, d: Math.hypot(x - eye.x, z - eye.z) }; }).sort((a, b) => a.d - b.d), dt); // prettier-ignore
    },
    done: () => many.show([], 0),
    cam: move.orbit({ on: 'all', part: 'chest', size, side: 180, by: 6, rise: 2, fov: 40 }),
  }),
  place = (name, where, size, rise) => ({
    name,
    seconds: 4,
    T: 0.42,
    day: 5,
    from: at('cities', where),
    ease: 'even',
    hand: 0.4,
    stop: 8,
    cast: { one: (g, d) => d.near() },
    cam: move.orbit({ on: 'one', part: 'chest', size, side: 0, by: 40, rise, fov: 36 }),
  });
export const shots = [
  shot('wood', family(300, 0)),
  shot('sand', family(900, 0.9)),
  // neither of the parents has it, and one of the children does
  shot(
    'red',
    family(
      1500,
      0,
      l =>
        !l[0].red &&
        !l[1].red &&
        !l[6].red &&
        l.slice(2, 6).filter(q => q.red).length === 1 &&
        l[0].hair > 3 &&
        l[1].hair > 3,
    ),
  ),
  place('street', 'Hartholm, the market', 3.2, 4),
  place('sands', 'Meridian, the market', 3.2, 4),
  place('far', 'Hartholm, the market', 14, 16),
];

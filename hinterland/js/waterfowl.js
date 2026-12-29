// Where ducks and swans are: on whatever stands still or hardly runs. The lake and the meres have several companies, each with a bay of its own, a marsh its deep
// pool, a brook the slow pools where it has room for two, a miller the pond. How they behave is base/fowl.js. All of it follows from the place and the time of year; nothing is saved.
import { Fowl } from 'base/fowl.js';
import { cry } from 'base/calls.js';
import { hash, smooth } from 'base/random.js';
import { YEAR } from 'base/season.js';
import { TOUCH } from 'base/stage.js';
import { meresNear } from 'weald/js/shire.js';
import { place } from './millpond.js';
import { pools } from './beavers/pond.js';
import { sample, water } from './map.js';
import { LAKE } from './lands.js';

const { hypot, floor, round, sin, cos, atan2 } = Math,
  HEARD = { quack: 34, hiss: 12 },
  depth = (x, z) => water(x, z) - sample(x, z),
  h = (p, q) => hash(round(p.x), round(p.z), 2780 + q);

// The bays of a lake { x, z, r }: from the middle out in seven directions until it is no deeper than a duck or a swan can reach the ground.
const known = new Map();
export function bays(o) {
  const key = `${round(o.x)},${round(o.z)}`;
  let l = known.get(key);
  if (l) return l;
  l = [];
  for (let i = 0; i < 7; i++) {
    const a = 6.283 * ((i + 0.6 * h(o, i)) / 7);
    let R = 0;
    while (R < o.r * 1.6 && depth(o.x + sin(a) * R, o.z + cos(a) * R) > 0.35) R += 1.5;
    if (R < 14) continue;
    R -= 7;
    l.push({ id: `bay ${key} ${i}`, x: o.x + sin(a) * R, z: o.z + cos(a) * R, r: 15, i });
  }
  if (known.size > 60) known.clear();
  known.set(key, l);
  return l;
}
// winter: 0 or 1; then there are more ducks, from the north. -> [{ id, x, z, r, ducks, swans, young }]
export function waters(g, x, z, r, winter = 0) {
  const near = p => hypot(p.x - x, p.z - z) < r + p.r,
    l = [],
    ducks = (p, n) => n + 2 * winter * floor(1 + 2 * h(p, 9));
  for (const o of [LAKE, ...meresNear(x, z, r)]) {
    if (hypot(o.x - x, o.z - z) > r + o.r * 1.6) continue;
    const pair = floor(7 * h(o, 8)); // one pair of swans to a lake, since they suffer no other
    for (const p of bays(o).filter(near)) {
      const n = h(p, 1) < 0.62 ? 2 + floor(5 * h(p, 2)) : 0;
      if (p.i === pair) l.push({ ...p, ducks: 0, swans: 2, young: 1 + floor(5 * h(p, 3)) });
      else if (n)
        l.push({ ...p, ducks: ducks(p, n), swans: 0, young: h(p, 4) < 0.5 ? 4 + floor(6 * h(p, 5)) : 0 });
    }
  }
  const some = (kind, much) => (g.habitats?.near(kind, x, z, r) ?? []).filter(p => h(p, 6) < much);
  for (const m of some('marsh', 0.8))
    if (m.pool) l.push({ id: `ducks ${m.id}`, x: m.pool.x, z: m.pool.z, r: Math.min(12, m.pool.r), ducks: ducks(m, 2 + floor(3 * h(m, 2))), swans: 0, young: h(m, 4) < 0.6 ? 5 : 0 }); // prettier-ignore
  for (const p of some('pool', 0.3))
    if (p.r > 1.5) l.push({ id: `ducks ${p.id}`, x: p.x, z: p.z, r: p.r + 1, ducks: h(p, 4) < 0.7 ? 2 : 0, swans: 0, young: 6 }); // prettier-ignore
  for (const o of g.commons?.near('wheel', x, z, r) ?? []) {
    if (!(o.long > 0)) continue;
    const [X, Z] = place(o, o.long * 0.4, 0);
    l.push({ id: `ducks ${o.id}`, x: X, z: Z, r: 7, ducks: 4, swans: 0, young: 5 });
  }
  l.push(...pools(x, z, r)); // where beavers have made room for them
  return l
    .filter(near)
    .sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z))
    .slice(0, TOUCH ? 3 : 5);
}

export class Waterfowl extends Fowl {
  constructor(g) {
    const year = () => (g.date() % YEAR) / YEAR;
    super(
      g.edge.stage,
      g.woods.homes.U,
      {
        h: sample,
        level: water,
        open: (x, z) => g.ice?.open(x, z) ?? true,
        dark: () => smooth(0.02, -0.12, g.sky.sun.y),
        year,
        prowl: (x, z, r) => (g.rovers?.threats() ?? []).filter(t => hypot(t.x - x, t.z - z) < r),
        pools: (x, z, r) => waters(g, x, z, r, +(year() > 0.72)),
      },
      {
        many: TOUCH ? 14 : 28,
        ring: (x, z, size) => g.life?.play?.water?.ring?.(x, z, size),
        say: (what, b) => {
          const { eye } = g.stage,
            [dx, dz] = [b.x - eye.x, b.z - eye.z],
            d = hypot(dx, dz) / HEARD[what];
          if (d < 4) cry(g.sound, what, b.seed ?? 0.5, 1 / (1 + d * d), sin(atan2(dx, -dz) + eye.yaw) * 0.7);
        },
      },
    );
    this.g = g;
    this.onBusk = () => {
      if (g.st.seen.swan || !g.shell?.playing) return;
      g.st.seen.swan = 1;
      g.hint('He has put his wings up. There are young ones behind him; give them room.', 5);
    };
  }
  step(dt, v) {
    this.update(dt, this.g.st, v);
  }
}

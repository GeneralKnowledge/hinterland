// Where people in the wild go when they go (base/outhouse.js): behind every lone house, and behind every cabin that somebody has moved into, once they
// have been there for some days. Away from the door, the road and the water. When its pit is full it is moved; the way there is trodden with the others (paths.js).
import { Mason } from 'base/blocks.js';
import { outhouse, spots, inUse, sortOf } from 'base/outhouse.js';
import { past } from 'base/plan.js';
import { WALLS } from 'base/ruin.js';
import { WORKS } from 'base/works.js';
import { hash } from 'base/random.js';
import { TOUCH } from 'base/stage.js';
import { YEAR } from 'base/world.js';
import { sample, water } from './map.js';

const SEEN = TOUCH ? 130 : 190,
  UNSEEN = 45, // nearer than this nothing is put up or moved while the traveller looks on
  SOON = 5, // days until whoever has moved in has dug one
  { cos, sin, hypot, abs, round } = Math;
// From a frame at o to the world, and back.
const to = (o, x, z) => [o.x + x * cos(o.yaw) + z * sin(o.yaw), o.z - x * sin(o.yaw) + z * cos(o.yaw)],
  from = (o, x, z) => [
    (x - o.x) * cos(o.yaw) - (z - o.z) * sin(o.yaw),
    (x - o.x) * sin(o.yaw) + (z - o.z) * cos(o.yaw),
  ];
// Dry, level enough to dig in, and nowhere near what people drink.
export function fit(x, z) {
  const y = sample(x, z);
  for (let i = 0; i < 8; i++) {
    const [c, s] = [cos(i * 0.785), sin(i * 0.785)];
    if (abs(sample(x + 1.3 * c, z + 1.3 * s) - y) > 0.55) return false;
    for (const r of [4.5, 9])
      if (water(x + r * c, z + r * s) > sample(x + r * c, z + r * s) - 0.05) return false;
  }
  return water(x, z) < y - 0.5;
}
export class Privies {
  constructor(g, homes, road) {
    Object.assign(this, { g, homes, road, shown: new Map() });
  }
  // A watermill says nothing of how much ground is cleared round it.
  // For a lone house e (outskirts.js), with what stands about it: { x, z, yaw, sort, way: from the door to it }, all in the world, or null.
  lone(e, solids) {
    const { o } = e,
      q = e.end ?? e.stack,
      flip = q.door[1] > 0 ? -1 : 1, // a mill's front looks the other way
      half = q.half ?? 2.8,
      back = q.back ?? q.deep ?? 2.2,
      free = (x, z) => {
        [x, z] = [x * flip, z * flip];
        const [X, Z] = to(o, x, z);
        return (
          !solids.some(
            s => x > s.lo[0] - 1.5 && x < s.hi[0] + 1.5 && z > s.lo[2] - 1.5 && z < s.hi[2] + 1.5,
          ) &&
          !(o.trail ?? []).some(p => hypot(p[0] - X, p[1] - Z) < 4) &&
          this.road(X, Z) > 7 &&
          fit(X, Z)
        );
      },
      l = spots({ half, deep: back, from: 6.8, to: (o.clear ?? 15) - 1.6 }, o.k, 4, free).map(p => {
        const [x, z] = to(o, p.x * flip, p.z * flip);
        return { x, z, yaw: o.yaw + p.yaw + (flip < 0 ? Math.PI : 0) };
      });
    if (!l.length) return null;
    const front = q.deep ?? 2.2,
      walls = [[-half, -front], [half, -front], [half, back], [-half, back]].map(p => [p[0] * flip, p[1] * flip]), // prettier-ignore
      years = this.g.date() / YEAR + 11 * hash(o.k, 3, 1901),
      e2 = this.#stand(o.id, l, { k: o.k, years, means: 0.15 + 0.35 * hash(o.k, 3, 2025) });
    e2.way = past(walls, q.door, from(o, ...e2.door)).map(p => to(o, ...p));
    return e2;
  }
  // Draws the one in use and what is left of the others.
  #stand(id, l, { k, years, means }) {
    const [at, old] = inUse(l, k, years),
      y = sample(at.x, at.z),
      b = new Mason(hash(k, 4, 1901)),
      g = (x, z) => sample(...to(at, x, z)) - y,
      pits = old.map(p => from(at, p.x, p.z)).map(([x, z]) => ({ x, z })),
      { sort, green, door } = outhouse(b, {
        k: k + l.indexOf(at) * 101,
        sort: sortOf(k, means),
        means,
        years,
        g,
        pits,
      });
    this.homes.thing('privy ' + id, { x: at.x, y, z: at.z, yaw: at.yaw }, b, { green, reach: 3 });
    return { ...at, sort, l, door: to(at, ...door) };
  }
  drop(id) {
    this.homes.drop('privy ' + id);
  }
  // The cabins somebody has moved into.
  tend(eye) {
    const { shown, g } = this,
      day = g.date();
    for (const [id, e] of shown)
      if (hypot(e.x - eye.x, e.z - eye.z) > SEEN + 40 || !g.ledger.s.made[id]) {
        this.drop(id);
        shown.delete(id);
      }
    for (const o of g.ledger.made(eye.x, eye.z, SEEN)) {
      if (o.done < 1 || !(o.kind === 'cabin' || o.plan) || (o.worn ?? 0) > WALLS) continue;
      const far = hypot(o.x - eye.x, o.z - eye.z) > UNSEEN,
        k = abs(round(o.x * 7) + round(o.z * 13));
      if (!o.pits) {
        if (!o.lives?.length || day - o.day < SOON || !far) continue;
        o.pits = this.#look(o, k);
        o.dug = round(day);
      }
      if (!o.pits.length) continue;
      const years = (day - o.dug) / YEAR,
        l = o.pits.map(([x, z, yaw]) => ({ x, z, yaw })),
        at = l.indexOf(inUse(l, k, years)[0]),
        was = shown.get(o.id);
      if (was && (was.at === at || !far || !o.lives?.length)) continue;
      const e = this.#stand(o.id, l, { k, years, means: 0.3 }),
        door = g.roads.works.doorstep(o),
        walls = o.plan?.pts ?? [[-2.7, -2.2], [2.7, -2.2], [2.7, 2.2], [-2.7, 2.2]]; // prettier-ignore
      e.way = door && past(walls, from(o, door.x, door.z), from(o, ...e.door)).map(p => to(o, ...p));
      shown.set(o.id, { ...e, at, lived: !!o.lives?.length });
      return;
    }
  }
  // Looked for once, behind the house as seen from its door, where there is room between the trees.
  #look(o, k) {
    const { g } = this,
      d = o.plan ? WORKS.shaped.door(o, () => 0) : { yaw: 0 },
      f = { x: o.x, z: o.z, yaw: o.yaw + d.yaw },
      r = o.r ?? 3.4,
      ok = (x, z) => {
        const [X, Z] = to(f, x, z);
        return (
          this.road(X, Z) > 7 &&
          fit(X, Z) &&
          !g.grove.around(X, Z, 1.5).length &&
          g.ledger.made(X, Z, 40).every(p => hypot(p.x - X, p.z - Z) > (p.r ?? 3.4) + 2)
        );
      };
    return spots({ half: r, deep: r, from: r + 4, to: r + 9 }, k, 3, ok).map(p => {
      const [x, z] = to(f, p.x, p.z);
      return [+x.toFixed(2), +z.toFixed(2), +(f.yaw + p.yaw).toFixed(3)];
    });
  }
}

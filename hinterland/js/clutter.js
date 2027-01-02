// What lies about between the houses: washing across the lane, and against the walls whatever does not fit indoors. It stands where nobody walks
// (base/desire.js), so a corner off the way is full of it, and in a passage there is only what hangs or leans. Poor people live out of doors more than rich ones.
// (First made for Two Towns, megacity/, which gives its own `town`.)
import { put, sack, bucket, billets, chopping, stool } from 'base/goods.js';
import { cask, woven, jar, FRUIT } from 'base/stores.js';
import * as Y from 'base/homely.js';
import { heap } from 'base/handmade.js';
import { handcart } from 'base/oldways.js';
import { Mason, given } from 'base/blocks.js';
import { WOOD, STRAW, EARTH } from 'base/stuff.js';
import { hash } from 'base/random.js';
import * as THREE from 'base/vendor/three.module.min.js';
import { sides, HOMES as LIVED } from './fabric.js';
import { spare } from 'base/spare.js';
import { fill } from './gaps.js';
import { storey } from './raise.js';
import { noble } from './opulence.js';
import { beside } from 'base/townplan.js';
import { halfOf } from 'base/townfill.js';

const { floor, min, max, hypot, cos, atan2 } = Math,
  no = { solid: false },
  DYES = [15, 5, 14, 9],
  BARE = { holds: null },
  pick = (l, u) => l[min(l.length - 1, floor(u * l.length))];
// w: how much of the wall it takes; d: how far it comes out; poor: from how little to how much means its owner has. Each stands before a wall at z 0,
// and looks to -z. solid: how high one bumps into it.
const THINGS = [
  { w: 1.5, d: 0.75, to: 0.8, solid: 0.9, n: 3, draw: (b, k) => { for (let i = 0; i < 2 + (k > 0.5); i++) cask(put(b, -0.45 + i * 0.6, 0, -0.36, i), k + i * 0.17, { holds: pick(['water', 'beer', 'meal'], k * 3 % 1), solid: false, plain: true, high: 0.7 + 0.2 * (k * 7 % 1) }); } }, // prettier-ignore
  { w: 1.3, d: 0.6, to: 0.7, solid: 0.7, n: 3, draw: (b, k) => Y.crates(put(b, 0, 0, -0.32), k) },
  {
    w: 1.7,
    d: 0.45,
    to: 0.75,
    solid: 0.9,
    n: 3,
    draw: (b, k) => Y.woodpile(put(b, 0, 0, -0.22), k, 1.5, 0.6 + 0.6 * k),
  },
  { w: 1.1, d: 0.7, to: 0.6, solid: 0.4, n: 2, draw: (b, k) => { Y.tub(put(b, -0.2, 0, -0.36), k); bucket(put(b, 0.36, 0, -0.3), k > 0.6); } }, // prettier-ignore
  { w: 1.4, d: 0.5, from: 0.1, solid: 0.5, n: 3, draw: (b, k) => { b.block(0, 0.4, -0.26, 1.3, 0.07, 0.34, { mat: WOOD, seed: k, ...no }); for (const e of [-0.5, 0.5]) b.block(e, 0, -0.26, 0.1, 0.4, 0.28, { mat: WOOD, seed: k, ...no }); if (k > 0.5) jar(put(b, 0.4, 0.47, -0.24), k, BARE); } }, // prettier-ignore
  { w: 1.2, d: 0.55, to: 0.8, n: 3, draw: (b, k) => { for (let i = 0; i < 3; i++) if ((k * 13 + i * 0.37) % 1 < 0.8) woven(put(b, -0.4 + i * 0.42, 0, -0.27, k * 9 + i), (k + i * 0.31) % 1, { form: pick(['bushel', 'back', 'trug'], (k * 5 + i * 0.4) % 1), holds: (k * 3 + i * 0.21) % 1 < 0.45 ? pick(FRUIT.autumn, (k * 7 + i * 0.3) % 1) : null, size: 0.85, plain: true }); } }, // prettier-ignore
  { w: 1.3, d: 0.8, to: 0.5, n: 2, draw: (b, k) => { chopping(put(b, -0.25, 0, -0.45, k * 6)); billets(put(b, 0.4, 0, -0.35), 6, 0.35, k * 99); } }, // prettier-ignore
  { w: 1.2, d: 0.8, to: 0.35, n: 2, draw: (b, k) => heap(b, 0, 0, -0.35, 0.55, 0.35, k) },
  { w: 1.2, d: 0.55, to: 0.7, n: 2, draw: (b, k) => { for (let i = 0; i < 3; i++) sack(put(b, -0.36 + i * 0.36, 0, -0.26 - 0.05 * (i % 2), k * 5 + i), pick([14, 9, 5], (k + i * 0.4) % 1)); } }, // prettier-ignore
  { w: 1.7, d: 0.75, to: 0.4, solid: 0.8, n: 1, draw: (b, k) => { b.block(0, 0.12, -0.4, 1.4, 0.62, 0.62, { mat: WOOD, seed: k, ...no, course: 0.16 }); b.block(0, 0.74, -0.38, 1.55, 0.06, 0.78, { mat: WOOD, seed: k + 0.2, ...no, pitch: 0.12 }); for (let i = 0; i < 6; i++) b.block(-0.6 + i * 0.24, 0, -0.72 + 0.1 * (i % 2), 0.2, 0.05, 0.12, { mat: STRAW, ...no, yaw: i }); } }, // prettier-ignore
  { w: 2.3, d: 1.2, to: 0.7, solid: 0.8, n: 1, draw: (b, k) => handcart(put(b, 0, 0, -0.6, Math.PI / 2), k) },
  { w: 1.0, d: 0.5, from: 0.2, n: 3, draw: (b, k) => { for (let i = 0; i < 3; i++) { b.block(-0.3 + i * 0.3, 0, -0.2, 0.22, 0.2 + 0.06 * i, 0.22, { mat: EARTH, seed: 0.9, ...no, tx: 1.25, tz: 1.25 }); Y.flowers(put(b, -0.3 + i * 0.3, 0.14, -0.2), (k + i * 0.3) % 1); } } }, // prettier-ignore
  { w: 0.9, d: 0.4, to: 0.8, n: 2, draw: (b, k) => { stool(put(b, 0.1, 0, -0.24, k * 3)); jar(put(b, -0.3, 0, -0.18), k, BARE); } }, // prettier-ignore
  // what needs no room
  { w: 1.0, d: 0.2, to: 0.8, n: 3, draw: (b, k) => Y.lean(b, k, pick([['spade', 'peel'], ['oar', 'spade'], ['sickle'], ['peel']], (k * 3) % 1)) }, // prettier-ignore
  { w: 1.5, d: 0.12, to: 0.4, n: 1, draw: (b, k) => Y.hides(b, k) },
  { w: 0.8, d: 0.22, to: 0.9, n: 2, draw: (b, k) => { for (let i = 0; i < 3; i++) jar(put(b, -0.24 + i * 0.24, 0, -0.12), (k + i * 0.27) % 1, BARE); } }, // prettier-ignore
  { w: 0.7, d: 0.3, to: 0.7, n: 2, draw: (b, k) => { for (const e of [-0.24, 0.24]) b.block(e, 0, -0.22, 0.05, 2.5, 0.05, { mat: WOOD, seed: k, ...no, pitch: 0.075 }); for (let i = 0; i < 8; i++) b.block(0, 0.25 + i * 0.29, -0.21 + i * 0.021, 0.5, 0.04, 0.04, { mat: WOOD, seed: k, ...no }); } }, // prettier-ignore
];
// houses: whose walls. treads: where people walk. thing: told what one bumps into. town, the place they stand in:
//   y(x, z)      door(h, off): so far before its door, or null      kept: [[x, z, r]], where somebody stands or something is already      wells: [[x, z]]
//   busy(h, i): whether there is work or a stair along side i of a house      inner(x, z): whether that is inside the wall
//   fine(x, z): 0..1, how little of all this whoever rules allows there      around(x, z, r): the houses round there
//   road(x, z): [how far it is to the middle of the nearest way, half of how wide that is]
export function* clutter(b, { town: T, treads, houses, thing }) {
  const taken = [...T.kept],
    wells = [...T.wells],
    free = (x, z, r) => taken.every(t => hypot(t[0] - x, t[1] - z) > r + t[2]),
    // the middle of a wide way stays clear, with the water that runs down it, however few have walked there so far
    clear = (x, z, r) => {
      const [d, half] = T.road(x, z);
      return half < 1.5 || d > r + 1.1;
    },
    place = (x, z, yaw, o, k) => {
      const y = T.y(x, z);
      o.draw(put(b, x, y, z, yaw), k);
      if (!o.solid) return;
      const m = new Mason(0);
      m.box(-o.w / 2 + 0.08, o.w / 2 - 0.08, 0, o.solid, -o.d, 0, { mat: WOOD });
      thing({ d: { x, z, y, yaw }, solids: m.solids, rooms: [], R: hypot(o.w / 2, o.d) });
    };
  const block = (a, d, H) => {
    const m = new Mason(0);
    m.box(-a, a, 0, H, -d, d, { mat: WOOD });
    return m.solids;
  };
  let n = 0;
  // doors first: nothing stands before one
  for (const h of houses) {
    const p = T.door(h, 0.5);
    if (p) taken.push([...p, 0.75]);
  }
  for (const h of houses) {
    if (h.state !== 'stands') continue;
    const S = sides(h.out),
      tall = storey(h) * (h.floors + (h.up ? 1 : 0)),
      town = T.inner(...h.mid),
      poor = (1 - h.means) * (1 - T.fine(...h.mid));
    for (let i = 0; i < S.length; i++) {
      const [nx, nz] = S[i],
        p = h.out[i],
        e = h.out[(i + 1) % h.out.length],
        L = hypot(e[0] - p[0], e[1] - p[1]),
        q = v => hash(h.id * 8 + i, v, 4511),
        yaw = atan2(-nx, -nz),
        spot = (u, d) => [p[0] + ((e[0] - p[0]) * u) / L + nx * d, p[1] + ((e[1] - p[1]) * u) / L + nz * d],
        // how much air there is before the wall
        deep = u => {
          let d = 0.5;
          while (d < 7 && treads.open(...spot(u, d))) d += 0.5;
          return d - 0.5;
        };
      // a stair goes up there, or somebody works there
      const kept = T.busy(h, i);
      if (L < 1.4) continue;
      // things along the wall
      for (let u = 0.3 + 0.5 * q(1), j = 0; u < L - 0.6 && j < 9 && !kept; j++) {
        const Q = v => q(20 + 9 * j + v),
          D = deep(u + 0.5),
          many = max(...[0.6, 1.3, 2].filter(d => d <= D).map(d => treads.many(...spot(u + 0.5, d))), 0),
          still = many < 1.6; // hardly anybody comes here: somebody's corner
        if (
          D < 0.5 ||
          Q(0) > (still ? 0.4 + 0.56 * min(1, 1.6 * poor) : 0.1 + 0.62 * poor) * (town ? 1 : 0.6)
        ) {
          u += 0.7 + Q(1);
          continue;
        }
        const l = THINGS.filter(o => u + o.w < L - 0.05 && h.means >= (o.from ?? 0) && h.means <= (o.to ?? 1) && o.d + (still ? 0.55 : 1.15) <= D + 0.2), // prettier-ignore
          o = pick(l.flatMap(o => Array(o.n).fill(o)), Q(2)); // prettier-ignore
        if (!o) {
          u += 0.8;
          continue;
        }
        const [x, z] = spot(u + o.w / 2, 0.04),
          [X, Z] = spot(u + o.w / 2, o.d / 2 + 0.04),
          r = max(o.w, o.d) * 0.42;
        // not where people tread, except what leans on the wall
        if (free(X, Z, r) && clear(X, Z, r) && (o.d < 0.35 || treads.many(...spot(u + o.w / 2, o.d)) < 6)) {
          place(x, z, yaw, o, Q(3));
          taken.push([X, Z, r]);
        }
        u += o.w + 0.15 + 1.4 * Q(4) ** 2 * (still ? 0.4 : 1);
      }
      // a court nobody only passes through: what the neighbours share stands in the middle
      const m = L * (0.3 + 0.4 * q(8)),
        wide = L > 2.5 ? deep(m) : 0;
      if (wide >= 3.5) {
        const [x, z] = spot(m, min(wide / 2, 2.6));
        const [d, half] = T.road(x, z);
        let room = d > half + 1.4 && treads.many(x, z) < 4 && free(x, z, 1.5); // in a court, never in the way itself
        for (let a = 0; a < 6.3 && room; a += 0.7)
          room = treads.open(x + 1.8 * Math.sin(a), z + 1.8 * cos(a));
        if (room && q(9) < (town ? 0.75 : 0.3)) {
          const g = { kind: pick(h.means > 0.4 ? ['well', 'bench', 'shrine'] : ['well', 'barrels', 'trough', 'bench', 'barrels'], q(10)), wide: 2, deep: 1.6 }, // prettier-ignore
            f = put(b, x, T.y(x, z), z, yaw);
          // one well does for a good many houses
          if (g.kind === 'well' && wells.some(w => hypot(w[0] - x, w[1] - z) < 30))
            g.kind = q(11) < 0.5 ? 'bench' : 'barrels';
          if (g.kind === 'well') wells.push([x, z]);
          fill(f, f, g, { k: h.id * 8 + i, dyes: DYES });
          taken.push([x, z, 1.5]);
          thing({ d: { x, z, y: T.y(x, z), yaw }, solids: block(0.8, 0.8, 0.6), rooms: [], R: 1.2 });
        }
      }
      // a line across to whoever lives opposite
      const u = L * (0.25 + 0.5 * q(2)),
        D = deep(u);
      if (town && D >= 1.5 && D < 6.5 && tall > 3.4 && L > 2 && q(3) < 0.4 * poor) {
        const far = spot(u, D + 0.9),
          o = T.around(...far, 4).find(o => o !== h && o.state === 'stands' && sides(o.out).every(([a, b, c]) => a * far[0] + b * far[1] < c + 0.4)); // prettier-ignore
        if (o && storey(o) * o.floors > 3.4) {
          // exactly to the wall over there
          const s = sides(o.out).map(([a, b, c]) => { const v = a * nx + b * nz, f = spot(u, 0); return v < -0.3 ? (c - a * f[0] - b * f[1]) / v : -1e9; }), // prettier-ignore
            wide = max(...s),
            high = min(tall, storey(o) * o.floors) - 0.4;
          if (wide > 1.3 && wide < 7.5) {
            const [x, z] = spot(u, wide / 2),
              dyes = pick([[5, 5, 9, 12], [5, 14, 4, 9], [12, 5, 3, 1], [5, 0, 9, 10]], q(5)); // prettier-ignore
            for (let k = 0; k < 1 + (q(6) < 0.35 && high > 5.4); k++)
              Y.washing(put(b, x, T.y(x, z) + max(2.95, min(high, 3 + 1.6 * q(4))) + 2.2 * k, z, atan2(-nz, nx)), q(7 + k), wide, [1, 0.8, 1, 0.55], dyes); // prettier-ignore
          }
        }
      }
    }
    if (++n % 3 === 0) yield;
  }
}

// The same for a city of the game: square by square round whoever is there, as soon as its houses stand and it is known where people walk.
const SQUARE = 32;
// The middle of a square by its number (512 * i + j, and j may be below 0).
const middle = k => {
  const j = (((k % 512) + 768) % 512) - 256;
  return [((k - j) / 512 + 0.5) * SQUARE, (j + 0.5) * SQUARE];
};
export class Clutter {
  constructor(city) {
    this.city = city;
    this.cells = new Map();
    this.job = null;
    this.t = 0;
  }
  // What one bumps into, as quarter.js gives it for houses.
  around(x, z, r) {
    const l = [],
      { at } = this.city;
    for (let i = floor((x - at.x - 4) / SQUARE); i <= floor((x - at.x + 4) / SQUARE); i++)
      for (let j = floor((z - at.z - 4) / SQUARE); j <= floor((z - at.z + 4) / SQUARE); j++)
        for (const t of this.cells.get(i * 512 + j)?.things ?? [])
          if (hypot(t.d.x - x, t.d.z - z) < r + t.R) l.push(t);
    return l;
  }
  #drop(k) {
    const c = this.cells.get(k);
    if (c?.mesh) {
      this.city.stage.take(c.mesh);
      c.mesh.object.geometry.dispose();
    }
    this.cells.delete(k);
  }
  clear() {
    for (const k of [...this.cells.keys()]) this.#drop(k);
    this.job = this.by = null;
  }
  // The houses by the square they stand in, again whenever any of them has changed.
  #sorted(f, quarter) {
    if (this.by?.of === quarter.records) return this.by;
    const by = (this.by = new Map());
    by.of = quarter.records;
    for (const h of f.s.houses) {
      const k = floor(h.mid[0] / SQUARE) * 512 + floor(h.mid[1] / SQUARE);
      by.get(k)?.push(h) ?? by.set(k, [h]);
    }
    for (const l of by.values()) l.sign = l.map(h => `${h.id}${h.state}${h.kind}${h.floors}`).join();
    return by;
  }
  // A little of it. feet: base/desire.js, or nothing yet.
  tend(feet, ms = 3) {
    const { city } = this,
      { quarter, stage, at, eye } = city,
      f = quarter?.fabric;
    if (stage !== this.stage || !city.built || !f) {
      // the city has been built anew, and whatever hung in the old picture went with it
      if (this.stage) Object.assign(this, { cells: new Map(), job: null, by: null });
      this.stage = stage;
    }
    if (!feet || !quarter?.ready) return;
    if (!this.job && --this.t < 0) {
      this.t = 15;
      const by = this.#sorted(f, quarter),
        far = k => {
          const [x, z] = middle(k);
          return hypot(x + at.x - eye.x, z + at.z - eye.z);
        };
      let best = null,
        least = 95;
      for (const k of this.cells.keys()) if (far(k) > 130) this.#drop(k);
      for (const [k, l] of by) {
        const d = far(k);
        if (d < least && this.cells.get(k)?.sign !== l.sign) ((least = d), (best = k));
      }
      if (best !== null) ((this.job = this.#dress(best, by.get(best), f, feet)), (this.t = 0));
    }
    if (this.job && spare.work('clutter', ms, () => this.job.next().done)) this.job = null;
  }
  *#dress(key, houses, f, treads) {
    const { city } = this,
      { site, at, homes, stage, quarter } = city,
      b = new Mason(0.4),
      things = [],
      mid = middle(key),
      by = (l, r) => l.filter(p => hypot(p[0] - mid[0], p[1] - mid[1]) < SQUARE + 9).map(p => [p[0], p[1], p[2] ?? r]), // prettier-ignore
      rich = f.rich,
      doors = quarter.list,
      ways = [...site.plan.ways, ...site.fill.alleys].map(w => ({ pts: w.pts, half: halfOf(w) })).filter(w => beside(w.pts, ...mid)[0] < SQUARE + 12); // prettier-ignore
    yield* clutter(b, {
      treads,
      houses,
      thing: t => things.push({ ...t, d: { ...t.d, x: at.x + t.d.x, y: at.y + t.d.y, z: at.z + t.d.z }, reach: t.R }), // prettier-ignore
      town: {
        y: (x, z) => site.floor(x, z),
        door: (h, off) => {
          if (!LIVED.includes(h.kind)) return null;
          const d = f.door(h);
          return [d.x + h.fx * (off - 0.8), d.z + h.fz * (off - 0.8)];
        },
        kept: [
          ...by(
            doors.flatMap(d => [[d.x, d.z], ...(d.by ? [d.by] : []), ...(d.via ?? [])]),
            0.8,
          ),
          ...by(site.fill.gaps.filter(g => f.still(g)).map(g => [g.x, g.z, hypot(g.wide, g.deep) / 2]), 1), // prettier-ignore
          ...by(site.places.map(p => [p.x, p.z, hypot(p.wide ?? 8, p.deep ?? 8) / 2 + 1]), 1).filter((_, i) => !site.places[i]?.out), // prettier-ignore
        ],
        wells: site.fill.gaps.filter(g => g.kind === 'well').map(g => [g.x, g.z]),
        busy: (h, i) => {
          const [x, z] = sides(h.out)[i];
          return !!h.up || !!h.grand || h.kind === 'court' || ((h.kind === 'work' || h.kind === 'loft') && x * h.fx + z * h.fz > 0.9); // prettier-ignore
        },
        inner: () => true,
        fine: (x, z) => min(1, 1.6 * noble(site, x, z, rich) * rich),
        road: (x, z) => {
          let b = [99, 0];
          for (const w of ways) {
            const [d] = beside(w.pts, x, z);
            if (d - w.half < b[0] - b[1]) b = [d, w.half];
          }
          return b;
        },
        around: (x, z, r) => [...f.plots.at(x, z, r)].flatMap(p => f.at(p.id)),
      },
    });
    this.#drop(key);
    const c = { sign: houses.sign, things, mesh: null };
    if (b.p.length) {
      const o = new THREE.Mesh(given(b.geometry()), homes.mat);
      o.renderOrder = 1;
      c.mesh = stage.put(o, at, false);
    }
    this.cells.set(key, c);
  }
}

// What lies about between the houses: washing across the lane, and against the walls whatever does not fit indoors. It stands where nobody walks
// (treads.js), so a corner off the way is full of it, and in a passage there is only what hangs or leans. Poor people live out of doors more than rich ones.
import { put, sack, bucket, billets, chopping, stool } from 'base/goods.js';
import { cask, woven, jar, FRUIT } from 'base/stores.js';
import * as Y from 'base/homely.js';
import { heap } from 'base/handmade.js';
import { handcart } from 'base/oldways.js';
import { Mason } from 'base/blocks.js';
import { WOOD, STRAW, EARTH } from 'base/stuff.js';
import { alive } from './past.js';
import { within } from './edge.js';
import { beside } from 'base/townplan.js';
import { hash } from 'base/random.js';
import { sides } from 'hinterland/js/fabric.js';
import { fill } from 'hinterland/js/gaps.js';
import { storey } from 'hinterland/js/raise.js';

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
export function* clutter(b, seed, { past, year, treads, houses, thing }) {
  const taken = [],
    wells = past.places.filter(p => p.kind === 'well' && alive(p, year)).map(p => [p.x, p.z]),
    free = (x, z, r) => taken.every(t => hypot(t[0] - x, t[1] - z) > r + t[2]),
    place = (x, z, yaw, o, k) => {
      const y = past.y(x, z);
      o.draw(put(b, x, y, z, yaw), k);
      if (!o.solid) return;
      const m = new Mason(0);
      m.box(-o.w / 2 + 0.08, o.w / 2 - 0.08, 0, o.solid, -o.d, 0, { mat: WOOD });
      thing({ d: { x, z, y, yaw }, solids: m.solids, rooms: [], R: hypot(o.w / 2, o.d) });
    };
  // nobody leaves a thing where whoever rules rides by
  const grand = past.ways.filter(w => w.why === 'grand' && alive(w, year)),
    courts = past.places.filter(p => p.kind === 'forecourt' && alive(p, year)),
    seen = (x, z) => grand.some(w => beside(w.pts, x, z)[0] < w.half + 1.5) || courts.some(p => hypot(p.x - x, p.z - z) < p.R + 2 && within(p.out, x, z)); // prettier-ignore
  const block = (a, d, H) => {
    const m = new Mason(0);
    m.box(-a, a, 0, H, -d, d, { mat: WOOD });
    return m.solids;
  };
  let n = 0;
  // doors first: nothing stands before one
  for (const h of houses) {
    if (h.door === null || h.kind !== 'house') continue;
    const [x, z] = past.door(h, 0.5);
    taken.push([x, z, 0.75]);
  }
  for (const h of houses) {
    if (h.state !== 'stands') continue;
    const S = sides(h.out),
      tall = storey(h) * (h.floors + (h.up ? 1 : 0)),
      town = past.inner(...h.mid, year);
    for (let i = 0; i < S.length; i++) {
      const [nx, nz] = S[i],
        p = h.out[i],
        e = h.out[(i + 1) % h.out.length],
        L = hypot(e[0] - p[0], e[1] - p[1]),
        q = v => hash(h.plot * 8 + i, v, 4511),
        yaw = atan2(-nx, -nz),
        spot = (u, d) => [p[0] + ((e[0] - p[0]) * u) / L + nx * d, p[1] + ((e[1] - p[1]) * u) / L + nz * d],
        // how much air there is before the wall
        deep = u => {
          let d = 0.5;
          while (d < 7 && treads.open(...spot(u, d))) d += 0.5;
          return d - 0.5;
        };
      // a stair goes up there, or somebody works there
      const kept = (h.up || h.work) && i === past.face(h)[0];
      if (L < 1.4) continue;
      // things along the wall
      for (let u = 0.3 + 0.5 * q(1), j = 0; u < L - 0.6 && j < 9 && !kept; j++) {
        const Q = v => q(20 + 9 * j + v),
          D = deep(u + 0.5),
          many = max(...[0.6, 1.3, 2].filter(d => d <= D).map(d => treads.many(...spot(u + 0.5, d))), 0),
          still = many < 1.6; // hardly anybody comes here: somebody's corner
        if (D < 0.5 || Q(0) > (still ? 0.96 : 0.72 - 0.4 * h.means) * (town ? 1 : 0.6)) {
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
        if (
          free(X, Z, r) &&
          (o.from || !seen(X, Z)) &&
          (o.d < 0.35 || treads.many(...spot(u + o.w / 2, o.d)) < 6)
        ) {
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
        let room = treads.many(x, z) < 4 && free(x, z, 1.5) && !seen(x, z);
        for (let a = 0; a < 6.3 && room; a += 0.7)
          room = treads.open(x + 1.8 * Math.sin(a), z + 1.8 * cos(a));
        if (room && q(9) < (town ? 0.75 : 0.3)) {
          const g = { kind: pick(h.means > 0.4 ? ['well', 'bench', 'shrine'] : ['well', 'barrels', 'trough', 'bench', 'barrels'], q(10)), wide: 2, deep: 1.6 }, // prettier-ignore
            f = put(b, x, past.y(x, z), z, yaw);
          // one well does for a good many houses
          if (g.kind === 'well' && wells.some(w => hypot(w[0] - x, w[1] - z) < 30))
            g.kind = q(11) < 0.5 ? 'bench' : 'barrels';
          if (g.kind === 'well') wells.push([x, z]);
          fill(f, f, g, { k: h.plot * 8 + i, dyes: DYES });
          taken.push([x, z, 1.5]);
          thing({ d: { x, z, y: past.y(x, z), yaw }, solids: block(0.8, 0.8, 0.6), rooms: [], R: 1.2 });
        }
      }
      // a line across to whoever lives opposite
      const u = L * (0.25 + 0.5 * q(2)),
        D = deep(u);
      if (
        town &&
        !seen(...spot(u, D / 2)) &&
        D >= 1.5 &&
        D < 6.5 &&
        tall > 3.4 &&
        L > 2 &&
        q(3) < 0.34 - 0.3 * h.means
      ) {
        const far = spot(u, D + 0.9),
          o = past.around(...far, 4, year).flatMap(p => past.on(p, year)).find(o => o !== h && o.state === 'stands' && sides(o.out).every(([a, b, c]) => a * far[0] + b * far[1] < c + 0.4)); // prettier-ignore
        if (o && storey(o) * o.floors > 3.4) {
          // exactly to the wall over there
          const s = sides(o.out).map(([a, b, c]) => { const v = a * nx + b * nz, f = spot(u, 0); return v < -0.3 ? (c - a * f[0] - b * f[1]) / v : -1e9; }), // prettier-ignore
            wide = max(...s),
            high = min(tall, storey(o) * o.floors) - 0.4;
          if (wide > 1.3 && wide < 7.5) {
            const [x, z] = spot(u, wide / 2),
              dyes = pick([[5, 5, 9, 12], [5, 14, 4, 9], [12, 5, 3, 1], [5, 0, 9, 10]], q(5)); // prettier-ignore
            for (let k = 0; k < 1 + (q(6) < 0.35 && high > 5.4); k++)
              Y.washing(put(b, x, past.y(x, z) + max(2.95, min(high, 3 + 1.6 * q(4))) + 2.2 * k, z, atan2(-nz, nx)), q(7 + k), wide, [1, 0.8, 1, 0.55], dyes); // prettier-ignore
          }
        }
      }
    }
    if (++n % 3 === 0) yield;
  }
}

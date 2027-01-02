// Who lives here, seen by what stands about. arrange(room, who) decides what a household has and where each piece goes; furnish(b, plan) draws it with a
// Mason. Neither knows a game: a room is an outline, a who is a handful of facts, and the same two always give the same home, so nothing has to be saved.
//
// room  { pts: [[x, z]…] the inside of the walls, any simple outline (triangles, L shapes); high: how high the walls are; top: how high it is under the
//         ridge, if it is open to the roof; taken: [{ x, z, yaw, w, d, bed }] what stands there already; hearth: { x, z, yaw (out of the room) } the
//         place of a fire in a wall that was built with the house; door: { x, z, wide }, a point on the outline; windows: [{ x, z, wide, sill }]; posts: [[x, z, r]] }
// who   { seed, trade, means 0..1, heads, kids, babes, old, faith (a key of SHRINE in homely.js, or null), sand: a dry warm country, years: how long they
//         have lived here, season 0 spring … 3 winter, lit: a fire and lights burn, short 0..1: how hungry they are, lost: how many they buried, dyes,
//         before: { kids, trade } those who lived here before them, if anybody remembers: their children's heights beside the door, a tool nobody has fetched,
//         pomp 0..1: how much of it is there to be seen, for a court or whoever would like to be one (regal.js); grand: [{ n, kind: 'painting' or 'tapestry', a: high for 1 across, in: the
//         use of the room }] what hangs there in gold frames, n being whatever number the game knows it by,
//         shared: how many households live in the house (chambers.js), sign, worn 0..1 how far the house itself has gone, women: how many of the grown are, if that is known }
// A room of a larger house (chambers.js) also has use: one of USES below, ways: further doorways to keep free, and thin: which of its walls are between rooms.
// plan  { items, spots: where people cook, sit, sleep and work, route(from, to): the way there on foot, start: just inside the door, lamps: [[x, y, z, strength]…], room, who }
import { hash } from './random.js';
import * as F from './furniture.js';
import * as M from './homely.js';
import * as R from './regal.js';
import { antlers, stick } from './goods.js';
import { cask, woven, FRUIT } from './stores.js';
import * as C from './showcase.js';
import { HABITS, habitsOf, PIECES as ODD, HANGS as ODDHUNG } from './habits.js';
import { BURNT, DAUB, GLOW, IRON, STONE, WOOD } from './homes.js';

const { hypot, atan2, sin, cos, min, max, floor, round, abs, PI, sqrt } = Math,
  { put } = F,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  pick = (l, u) => l[min(l.length - 1, floor(u * l.length))],
  GAP = 0.03, // between a piece and the wall
  BODY = 0.24, // how wide whoever walks between the furniture is, from the middle
  STEP = 0.2; // of the grid on which the ways through a room are looked for

// ------------------------------------------------------------------ outlines
const inside = (pts, x, z) => {
  let on = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = pts[i],
      [c, d] = pts[j];
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) on = !on;
  }
  return on;
};
// Each wall: where it begins, along it (ux, uz), out of the room (ox, oz), how long.
export function walls(pts) {
  let area = 0;
  pts.forEach(([a, b], i) => {
    const [c, d] = pts[(i + 1) % pts.length];
    area += a * d - c * b;
  });
  return pts
    .map(([x, z], i) => {
      const [a, b] = pts[(i + 1) % pts.length],
        L = hypot(a - x, b - z),
        ux = (a - x) / (L || 1),
        uz = (b - z) / (L || 1),
        s = area > 0 ? 1 : -1;
      return { x, z, ux, uz, ox: uz * s, oz: -ux * s, L };
    })
    .filter(e => e.L > 0.05);
}
const areaOf = pts =>
  abs(pts.reduce((v, [a, b], i) => v + a * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * b, 0)) / 2; // prettier-ignore
const corners = ({ x, z, yaw, w, d }, by = 0) => {
  const c = cos(yaw),
    n = sin(yaw);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => {
    const u = i * (w / 2 + by),
      t = j * (d / 2 + by);
    return [x + u * c + t * n, z - u * n + t * c];
  });
};
const local = (p, x, z) => {
  const c = cos(p.yaw),
    n = sin(p.yaw),
    a = x - p.x,
    b = z - p.z;
  return [a * c - b * n, a * n + b * c];
};
// Whether two set down pieces touch, with `by` of air between them.
export function touch(p, o, by = 0) {
  if (hypot(p.x - o.x, p.z - o.z) > hypot(p.w, p.d) / 2 + hypot(o.w, o.d) / 2 + by) return false;
  for (const [A, B] of [
    [p, o],
    [o, p],
  ]) {
    const l = corners(B).map(([x, z]) => local(A, x, z));
    for (const [i, half] of [A.w / 2 + by, A.d / 2 + by].entries())
      if (l.every(v => v[i] > half) || l.every(v => v[i] < -half)) return false;
  }
  return true;
}
const cross = (a, b, c, d) => {
  const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0;
};
// Whether a piece stands wholly in the room.
export function fits(pts, p, by = 0) {
  const c = corners(p, by);
  if (!c.every(v => inside(pts, ...v))) return false;
  for (let i = 0; i < pts.length; i++)
    for (let j = 0; j < 4; j++)
      if (cross(pts[i], pts[(i + 1) % pts.length], c[j], c[(j + 1) % 4])) return false;
  return true;
}

// ------------------------------------------------------------------ the ways through a room
class Ways {
  constructor(room) {
    const xs = room.pts.map(p => p[0]),
      zs = room.pts.map(p => p[1]);
    this.x = min(...xs);
    this.z = min(...zs);
    this.n = floor((max(...xs) - this.x) / STEP) + 1;
    this.m = floor((max(...zs) - this.z) / STEP) + 1;
    const E = walls(room.pts);
    this.free = new Uint8Array(this.n * this.m);
    for (let i = 0; i < this.free.length; i++) {
      const [x, z] = this.at(i);
      this.free[i] = +(
        inside(room.pts, x, z) &&
        E.every(e => {
          const t = clamp((x - e.x) * e.ux + (z - e.z) * e.uz, 0, e.L);
          return hypot(x - e.x - e.ux * t, z - e.z - e.uz * t) > BODY * 0.8;
        }) &&
        room.posts.every(p => hypot(p[0] - x, p[1] - z) > p[2] + BODY * 0.8)
      );
    }
  }
  at(i) {
    return [this.x + ((i % this.n) + 0.5) * STEP, this.z + (floor(i / this.n) + 0.5) * STEP];
  }
  under(p, f) {
    const R = hypot(p.w, p.d) / 2 + BODY,
      i0 = max(0, floor((p.x - R - this.x) / STEP)),
      i1 = min(this.n - 1, floor((p.x + R - this.x) / STEP)),
      j0 = max(0, floor((p.z - R - this.z) / STEP)),
      j1 = min(this.m - 1, floor((p.z + R - this.z) / STEP));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = j * this.n + i,
          [u, t] = local(p, ...this.at(k));
        if (abs(u) < p.w / 2 + BODY * 0.8 && abs(t) < p.d / 2 + BODY * 0.8) f(k);
      }
  }
  cell(x, z) {
    const i = floor((x - this.x) / STEP),
      j = floor((z - this.z) / STEP);
    return i < 0 || j < 0 || i >= this.n || j >= this.m ? -1 : j * this.n + i;
  }
  route(open, [ax, az], [bx, bz]) {
    const close = (x, z) => {
        let best = -1,
          d = 2;
        open.forEach((v, i) => {
          if (!v) return;
          const [u, t] = this.at(i),
            e = hypot(u - x, t - z);
          if (e < d) [best, d] = [i, e];
        });
        return best;
      },
      from = close(ax, az),
      to = close(bx, bz);
    if (from < 0 || to < 0) return null;
    const by = new Int32Array(open.length).fill(-1),
      l = [to];
    by[to] = to;
    for (let k = 0; k < l.length && by[from] < 0; k++) {
      const i = l[k],
        a = i % this.n;
      for (const j of [a > 0 ? i - 1 : -1, a < this.n - 1 ? i + 1 : -1, i - this.n, i + this.n])
        if (j >= 0 && j < open.length && open[j] && by[j] < 0) {
          by[j] = i;
          l.push(j);
        }
    }
    if (by[from] < 0) return null;
    const cells = [from];
    while (cells.at(-1) !== to) cells.push(by[cells.at(-1)]);
    // straight on for as long as nothing is in the way
    const free = (p, q) => {
        const n = Math.ceil(hypot(q[0] - p[0], q[1] - p[1]) / 0.08);
        for (let i = 0; i <= n; i++)
          if (!open[this.cell(p[0] + ((q[0] - p[0]) * i) / (n || 1), p[1] + ((q[1] - p[1]) * i) / (n || 1))]) return false; // prettier-ignore
        return true;
      },
      P = cells.map(i => this.at(i)),
      out = [[ax, az], P[0]];
    for (let i = 0; i < P.length - 1;) {
      let j = P.length - 1;
      while (j > i + 1 && !free(P[i], P[j])) j--;
      out.push(P[(i = j)]);
    }
    out.push([bx, bz]);
    return out;
  }
  // Every place one can walk to from (x, z).
  from(free, x, z) {
    const seen = new Uint8Array(free.length),
      l = [];
    free.forEach((v, i) => {
      if (!v) return;
      const [a, b] = this.at(i);
      if (hypot(a - x, b - z) < 0.75) l.push(i);
    });
    l.sort((a, b) => hypot(this.at(a)[0] - x, this.at(a)[1] - z) - hypot(this.at(b)[0] - x, this.at(b)[1] - z)); // prettier-ignore
    l.length = min(1, l.length);
    if (l.length) seen[l[0]] = 1;
    for (let i; (i = l.pop()) !== undefined;) {
      const a = i % this.n;
      for (const j of [a > 0 ? i - 1 : -1, a < this.n - 1 ? i + 1 : -1, i - this.n, i + this.n])
        if (j >= 0 && j < free.length && free[j] && !seen[j]) {
          seen[j] = 1;
          l.push(j);
        }
    }
    return seen;
  }
}

// ------------------------------------------------------------------ the pieces
// w, d: the ground it takes; tall: whether anything can hang or a window be behind it; free: stands off the walls; reach: what somebody needs before it.
// draw(b, k, who, piece). top: how high things can be set down on it.
const dye = (who, i) => who.dyes[i % who.dyes.length],
  cloths = who => [dye(who, 0), dye(who, 1), dye(who, 2)];
const PIECES = {
  taken: { w: 0, d: 0, tall: true }, // was there before
  fireplace: {
    w: 1.7,
    d: 1.0,
    tall: true,
    draw: (b, k, h, p) => F.fireplace(b, k, { W: 1.6, H: p.top, lit: h.lit }),
  },
  smallFire: { w: 1.35, d: 1, tall: true, draw: (b, k, h, p) => F.fireplace(b, k, { W: 1.1, H: p.top ?? 2.4, lit: h.lit }) }, // prettier-ignore
  hood: { w: 1.4, d: 0.95, tall: true, draw: hood },
  stove: { w: 1, d: 0.95, tall: true, draw: stove },
  wallFire: { w: 1.3, d: 0.85, tall: true, draw: wallFire },
  openHearth: { w: 1.25, d: 1.25, free: true, draw: (b, k, h) => M.openHearth(b, k, h.lit) },
  clayOven: { w: 1.35, d: 1.15, tall: true, draw: (b, k, h) => M.clayOven(b, k, h.lit) },
  brazier: { w: 0.55, d: 0.55, free: true, draw: (b, k, h) => M.brazier(b, k, h.lit) },
  greatBed: { w: 1.55, d: 2.05, draw: (b, k, h) => M.greatBed(b, k, dye(h, 0), false) },
  postBed: { w: 1.62, d: 2.1, tall: true, draw: (b, k, h) => M.greatBed(b, k, dye(h, 0), true) },
  bed: { w: 1.0, d: 2.02, draw: (b, k, h) => F.bed(b, k, 0.92, dye(h, floor(k * 9))) },
  pallet: { w: 0.84, d: 1.76, draw: (b, k, h) => M.pallet(b, k, 1.7, dye(h, floor(k * 9))) },
  smallPallet: { w: 0.78, d: 1.35, draw: (b, k, h) => M.pallet(b, k, 1.28, dye(h, floor(k * 9))) },
  // the same, with a long side to the wall
  bedAlong: {
    w: 2.02,
    d: 1.0,
    along: true,
    draw: (b, k, h) => F.bed(put(b, 0, 0, 0, PI / 2), k, 0.92, dye(h, floor(k * 9))),
  },
  greatBedAlong: { w: 2.05, d: 1.55, along: true, draw: (b, k, h) => M.greatBed(put(b, 0, 0, 0, PI / 2), k, dye(h, 0), false) }, // prettier-ignore
  palletAlong: { w: 1.76, d: 0.84, along: true, draw: (b, k, h) => M.pallet(put(b, 0, 0, 0, PI / 2), k, 1.7, dye(h, floor(k * 9))) }, // prettier-ignore
  bunk: { w: 1.75, d: 0.85, tall: true, draw: bunk },
  roll: { w: 0.8, d: 1.5, free: true, draw: (b, k, h) => M.pallet(b, k, 1.45, dye(h, 0)) },
  cradle: { w: 0.55, d: 0.78, draw: (b, k, h) => M.cradle(b, k, dye(h, 1)) },
  board: { w: 1.75, d: 1.95, free: true, draw: board },
  smallBoard: { w: 0.95, d: 1.85, free: true, draw: board },
  wallBoard: { w: 1.35, d: 1.25, draw: board },
  nook: { w: 0.8, d: 1.02, draw: board },
  lowTable: { w: 1.75, d: 1.75, free: true, draw: low },
  settle: { w: 1.35, d: 0.5, draw: (b, k) => F.settle(b, 1.3, k) },
  wallBench: { w: 1.25, d: 0.34, draw: (b, k) => F.bench(b, 1.2, k) },
  chest: { w: 0.98, d: 0.5, top: 0.57, draw: (b, k) => F.chest(b, k, 0.92) },
  smallChest: { w: 0.7, d: 0.5, top: 0.57, draw: (b, k) => F.chest(b, k, 0.64) },
  dresser: { w: 1.32, d: 0.52, tall: true, draw: (b, k) => F.dresser(b, k, 1.25) },
  altar: { w: 0.8, d: 0.42, top: 0.7, draw: altar },
  tub: { w: 0.66, d: 0.66, draw: (b, k) => M.tub(b, k) },
  bucket: { w: 0.36, d: 0.36, draw: (b, k) => F.bucket(b, k) },
  sacks: { w: 0.85, d: 0.55, draw: sacks },
  woodpile: { w: 0.95, d: 0.45, draw: (b, k) => M.woodpile(b, k, 0.9, 0.4 + 0.4 * k) },
  basket: { w: 0.46, d: 0.46, draw: (b, k, h) => M.fruitBasket(b, fruit(h, k), k) },
  crates: { w: 1.2, d: 0.6, draw: (b, k) => M.crates(b, k) },
  sink: { w: 1, d: 0.52, draw: sink },
  waterJar: { w: 0.6, d: 0.55, draw: waterJar },
  crocks: { w: 0.95, d: 0.42, draw: crocks },
  bin: { w: 0.85, d: 0.55, top: 0.85, draw: bin },
  cupboard: { w: 1, d: 0.5, tall: true, draw: cupboard },
  quern: { w: 0.65, d: 0.65, draw: quern },
  churn: { w: 0.45, d: 0.45, draw: churn },
  screen: { w: 1.3, d: 0.35, tall: true, draw: screen },
  ...ODD,
  washstand: { w: 0.6, d: 0.45, draw: washstand },
  stump: {
    w: 0.45,
    d: 0.45,
    draw: (b, k) =>
      F.drum(b, [0, 0, 0], [0.01, 0.4, 0], 0.17 + 0.04 * k, { mat: WOOD, solid: false, seed: k }, 11),
  },
  stool: { w: 0.42, d: 0.42, draw: (b, k) => F.stool(b, k) },
  chair: { w: 0.55, d: 0.55, draw: (b, k) => F.chair(put(b, 0, 0, 0, PI), k) },
  // what somebody has set down by themselves (ownroom.js): a table with nothing on it but what they left there, a chair nobody stumbles over
  ownTable: { w: 1.05, d: 0.8, draw: (b, k, h, p) => { F.table(b, 'square', { L: 1.05, W: 0.8, k }); if (p.laid) { F.plate(put(b, 0.1, F.TOP, -0.14), k); F.mug(put(b, -0.2, F.TOP, -0.1), k); F.candle(put(b, -0.1, F.TOP, 0.2), k); } } }, // prettier-ignore
  ownChair: { w: 0.5, d: 0.5, draw: (b, k) => F.chair(put(b, 0, 0, 0, PI), k, false) },
  ownCase: { w: 1, d: 0.6, draw: C.specimens },
  ownBox: { w: 0.96, d: 0.52, draw: C.box },
  ownAnts: { w: 0.94, d: 0.34, draw: C.ants },
  ownChest: { w: 0.98, d: 0.5, draw: (b, k, h, p) => F.chest(b, k, 0.92, p) },
  // for the great: a table for six, a stand of weapons, a chest nobody carries off, and one seat that is higher than all the others
  trestle: { w: 2.9, d: 1.95, free: true, draw: trestle },
  armsRack: { w: 1.9, d: 0.85, draw: (b, k, h, p) => F.rack(put(b, 0, 0, 0), 1.7, Array.from({ length: p.n }, (_, i) => ['spear', 'sword', 'shield', 'spear', 'axe', 'long', 'helmet', 'mace'][floor(hash(i, floor(k * 999), 5) * 8)])) }, // prettier-ignore
  strongbox: { w: 1.05, d: 0.62, draw: strongbox },
  throne: { w: 3, d: 1.9, tall: true, draw: throne },
  // and what is only there to be looked at (regal.js)
  stateBed: { w: 2.15, d: 2.36, tall: true, draw: (b, k, h, p) => R.stateBed(b, k, { dye: dye(h, 0), two: dye(h, 1), sign: h.sign, H: p.top - 0.42 }) }, // prettier-ignore
  stateChair: { w: 0.8, d: 0.9, draw: (b, k, h) => R.stateChair(b, k, { dye: dye(h, 0), tall: 1.4 }) },
  stateTable: { w: 3.7, d: 2.9, free: true, draw: stateTable },
  plateBuffet: { w: 1.78, d: 0.66, tall: true, draw: (b, k, h) => R.plateBuffet(b, k, { dye: dye(h, 1), much: 0.35 + 0.65 * h.pomp }) }, // prettier-ignore
  harness: { w: 0.7, d: 0.62, tall: true, draw: (b, k, h) => R.harness(b, k, { dye: dye(h, 0) }) },
  bust: { w: 0.5, d: 0.5, tall: true, draw: (b, k) => R.bust(b, k) },
  library: {
    w: 1.5,
    d: 0.46,
    tall: true,
    draw: (b, k, h, p) => R.library(b, k, { H: min(2.5, p.top - 0.5) }),
  },
  candelabrum: { w: 0.5, d: 0.5, tall: true, draw: (b, k, h) => R.candelabrum(b, k, { lit: h.lit }) },
  // by trade
  loom: { w: 1.55, d: 0.62, tall: true, reach: 0.6, draw: (b, k, h) => M.loom(b, k, dye(h, 1)) },
  wool: { w: 0.46, d: 0.46, draw: (b, k) => M.wool(b, k) },
  spinning: { w: 0.8, d: 0.6, draw: spinning },
  bench: { w: 1.55, d: 0.55, reach: 0.6, draw: (b, k) => M.bench(b, k) },
  cobbling: { w: 1.55, d: 0.55, reach: 0.6, draw: cobbling },
  dough: { w: 1.45, d: 0.6, reach: 0.6, draw: (b, k, h) => M.dough(b, k, round(6 * (1 - h.short))) },
  desk: { w: 1.15, d: 0.95, reach: 0.5, draw: desk },
  scales: { w: 1.0, d: 0.55, draw: weighing },
  pots: { w: 0.8, d: 0.55, draw: (b, k) => M.pots(b, k, 6) },
  butt: { w: 0.74, d: 0.74, draw: (b, k, h) => cask(b, k, { holds: 'water', full: 1 - 0.6 * h.short }) },
  hamper: { w: 0.82, d: 0.56, draw: (b, k, h) => woven(b, k, { form: 'hamper', holds: h.short < 0.6 ? pick(FRUIT[h.sand ? 'sand' : ['spring', 'summer', 'autumn', 'winter'][h.season]], (k * 7.3) % 1) : null, full: 0.7 }) }, // prettier-ignore
  baskets: {
    w: 1.15,
    d: 0.55,
    draw: (b, k) => {
      // whatever has been woven in the winter and is not in use, one in another
      woven(put(b, -0.28, 0, 0.02), k, { form: 'back' });
      for (let i = 0; i < 2; i++) woven(put(b, 0.27, 0.13 * i, 0, i), (k * (3 + i)) % 1, { form: 'bushel', size: 1 - 0.12 * i }); // prettier-ignore
    },
  },
  kegs: { w: 1.0, d: 0.5, draw: (b, k, h) => { for (let i = 0; i < 2; i++) cask(put(b, -0.24 + 0.48 * i, 0, 0.02 * i), (k + 0.31 * i) % 1, { holds: h.means > 0.5 && (k * 5) % 1 < 0.6 ? 'spirit' : 'oil' }); } }, // prettier-ignore
  casks: {
    w: 1.4,
    d: 0.95,
    draw: (b, k, h) => F.casks(b, 2, k, 1, h.means > 0.6 && k < 0.6 ? 'wine' : h.sand ? 'oil' : 'beer'),
  },
  anvil: { w: 0.6, d: 0.6, free: true, draw: (b, k) => F.anvil(b, k) },
  millstones: {
    w: 2.1,
    d: 1.3,
    tall: true,
    reach: 0.5,
    draw: (b, k) => M.millstones(put(b, -0.35, 0, 0), k),
  },
  staves: { w: 0.9, d: 0.5, draw: (b, k) => M.woodpile(b, k, 0.85, 0.35) },
  candles: { w: 1.0, d: 0.5, draw: candles },
  rakes: { w: 0.9, d: 0.42, tall: true, draw: (b, k, h, p) => M.lean(b, k, p.with) },
};
// What hangs on a wall: W wide, from `lo` to `hi` above the floor.
const HANGS = {
  shelf: { w: 1.1, lo: 1.35, hi: 1.95, draw: (b, k, h) => shelf(b, k, h) },
  keeps: { w: 0.8, lo: 1.35, hi: 1.85, draw: (b, k, h) => keeps(b, k, h) },
  hanging: { w: 1.25, lo: 0.7, hi: 1.95, draw: (b, k, h) => M.hanging(b, k, 1.05, 1.1, [dye(h, floor(k * 5)), dye(h, floor(k * 5) + 1), dye(h, floor(k * 5) + 2)], k < 0.35 ? h.sign : 0) }, // prettier-ignore
  pegs: { w: 1.2, lo: 0.9, hi: 1.8, draw: (b, k) => F.pegs(b, 1.1, k) },
  toolwall: { w: 1.3, lo: 1, hi: 1.95, sharp: true, draw: (b, k) => F.toolwall(b, 1.2, k) },
  net: { w: 1.6, lo: 0.8, hi: 1.85, draw: (b, k) => M.net(b, k) },
  hides: { w: 1.6, lo: 0.7, hi: 1.75, draw: (b, k) => M.hides(b, k) },
  bow: {
    w: 0.8,
    lo: 0.9,
    hi: 2.1,
    sharp: true,
    draw: (b, k) => put(b, -0.25, 0, 0) && M.bow(put(b, -0.25, 0, 0), k),
  },
  banner: { w: 1.5, lo: 2.6, hi: 6.6, draw: (b, k, h) => banner(b, k, h) }, // from high up, in a hall
  ...ODDHUNG,
  sconce: { w: 0.3, lo: 1.5, hi: 2.05, draw: sconce },
  antlers: { w: 1.0, lo: 1.35, hi: 2.05, draw: b => antlers(b, 0, 1.52, -0.05) },
  // who.pictures: [drawing (pen.js) or a function that gives one]; n: which of them
  picture: {
    w: 0.66,
    lo: 1.1,
    hi: 1.8,
    draw: (b, k, h, p) =>
      M.picture(b, k, [h.pictures[p.n]].map(d => (typeof d === 'function' ? d() : d))[0], h.means),
  },
  painting: { w: 1, lo: 1, hi: 3, draw: (b, k, h, p) => R.painting(b, k, p.a, p.room) },
  tapestry: { w: 1, lo: 1, hi: 3, draw: (b, k, h, p) => R.tapestry(b, k, p.a, p.room) },
  drawings: { w: 0.95, lo: 0.4, hi: 1.05, draw: (b, k, h) => M.drawings(b, k, h.kids) },
  pinned: { w: 0.42, lo: 0.55, hi: 1.05, draw: (b, k) => M.scrap(b, k, true) },
  lowPegs: { w: 0.8, lo: 0.45, hi: 1.12, draw: (b, k, h) => M.lowPegs(b, k, h.kids) },
  arms: { w: 1.1, lo: 1, hi: 1.9, sharp: true, draw: (b, k, h) => M.arms(put(b, -0.15, 0, 0), k, dye(h, 0)) },
};
const fruit = (h, k) => M.fruitOf(h.sand, h.season, k);

// A table laid for as many as eat at it, with what is on it at this time of the year and in this house.
export const chairs = (kind, n) =>
  (kind === 'nook'
    ? [[0, -0.28, 0]]
    : kind === 'wallBoard'
    ? [[-0.35, -0.38, 0], [0.35, -0.38, 0]]
    : kind === 'smallBoard'
      ? [[0, -0.7, 0], [0, 0.7, PI]]
      : [[-0.4, -0.76, 0], [0.4, 0.76, PI], [0.4, -0.76, 0], [-0.4, 0.76, PI]]
  ).slice(0, n); // prettier-ignore
function board(b, k, h, p) {
  const q = i => hash(floor(k * 7919), i, 1981),
    kind = p.kind,
    wall = kind === 'wallBoard' || kind === 'nook', // it stands against one
    [L, W] = { board: [1.6, 0.8], smallBoard: [0.85, 0.75], wallBoard: [1.25, 0.62], nook: [0.72, 0.5] }[
      kind
    ],
    o = wall ? put(b, 0, 0, kind === 'nook' ? 0.24 : 0.28) : b,
    y = F.TOP;
  F.table(o, q(1) < 0.3 && kind === 'board' ? 'trestle' : 'square', { L, W, k });
  if (h.means + 0.5 * (h.home - 0.5) > 0.55)
    o.block(0, y, 0, L * 0.8, 0.006, W + 0.04, { ...F.rag(dye(h, 3)), yaw: (q(2) - 0.5) * 0.05 });
  const n = max(1, p.seats),
    S = chairs(kind, n);
  if (n > 2 && h.means < 0.5 && kind === 'board') for (const e of [-1, 1]) F.bench(put(b, 0, 0, e * 0.76), 1.5, k + e);
  else
    S.forEach(([x, z, yaw], i) =>
      (h.means > 0.5 ? F.chair : F.stool)(put(b, x + 0.06 * (q(5 + i) - 0.5), 0, z + (wall ? 0.02 : 0), yaw + PI + (1 - h.neat) * (q(9 + i) - 0.5)), k + i * 0.17)); // prettier-ignore
  // whoever ate last left something; whoever is tidy did not
  S.forEach(([x, z, yaw], i) => {
    if (q(20 + i) < 0.35 + 0.5 * h.neat) return;
    const t = wall ? -0.12 : sin(z) * W * 0.3;
    F.setting(put(o, x, y, t, yaw + PI), k + i * 0.1);
  });
  const mid = put(o, 0, y + 0.006, 0);
  if (h.short < 0.7) M.fruitBowl(put(mid, (q(31) - 0.5) * 0.3, 0, 0.02), fruit(h, q(30)), k);
  if (h.short < 0.5 && q(32) < 0.8) F.loaf(put(mid, 0.26, 0, 0.06, q(33) * 3), k);
  if (h.short < 0.4 && q(34) < 0.45) M.cheese(put(mid, -0.3, 0, 0.12, q(35) * 6), k);
  if (h.lit) F.candle(put(mid, -0.18, 0, -0.1), k);
  F.jug(put(mid, L * 0.36, 0, 0.12, q(36) * 6), k);
  if (h.season < 3 && 0.5 * h.means + h.home + q(37) > 1.35) M.flowers(put(mid, -0.05, 0, 0.18), k);
}
function low(b, k, h, p) {
  M.rug(b, k, 1.7, 1.5, cloths(h));
  M.lowTable(b, k);
  for (let i = 0; i < p.seats; i++) {
    const a = (i / p.seats) * 2 * PI + k;
    M.cushion(put(b, sin(a) * 0.66, 0.018, cos(a) * 0.66), k + i * 0.13);
  }
  if (h.short < 0.8) M.fruitBowl(put(b, 0.1, 0.3, 0.08), fruit(h, k), k);
  F.jug(put(b, -0.2, 0.3, 0.1), k);
  F.beaker(put(b, -0.1, 0.3, -0.2), k);
  if (h.short < 0.5) F.loaf(put(b, 0.18, 0.3, -0.18), k, 0.8);
}
function altar(b, k, h) {
  F.chest(put(b, 0, 0.1, 0), k, 0.7);
  b.block(0, 0, 0, 0.72, 0.1, 0.4, { ...F.rag(8) });
  b.block(0, 0.665, 0, 0.44, 0.012, 0.5, F.rag(dye(h, 0)));
  M.shrine(put(b, 0, 0.68, 0.03), h.faith, k, h.lit || h.means > 0.4);
}
function sacks(b, k, h) {
  const n = 1 + round(2 * (1 - h.short));
  for (let i = 0; i < n; i++) F.sack(put(b, (i - (n - 1) / 2) * 0.32, 0, 0.04 * (i % 2), k * 6 + i), 14);
}
function spinning(b, k) {
  F.stool(put(b, 0.16, 0, 0), k);
  M.spindle(put(b, -0.2, 0, 0.24), k);
  M.wool(put(b, -0.18, 0, -0.08), k);
}
function cobbling(b, k) {
  M.bench(b, k);
  for (let i = 0; i < 3; i++)
    M.shoes(put(b, -0.55 + i * 0.26, 0.82, 0.12, 0.2 * i), k + i * 0.2, 0.7 + 0.15 * i, 1);
  for (let i = 0; i < 2; i++) M.shoes(put(b, -0.5 + i * 0.36, 0, 0.1, PI), k + i * 0.3, 1, 0.8);
}
function desk(b, k) {
  M.desk(put(b, 0, 0, 0.18), k);
  F.stool(put(b, 0, 0, -0.32), k);
}
// The fire itself: a few logs and what rises from them.
function burning(b, k, lit, W = 0.5) {
  const q = i => hash(floor(k * 7919), i, 2057);
  b.block(0, 0, 0, W * 1.3, 0.02, 0.42, { mat: BURNT, solid: false });
  for (let i = 0; i < 3; i++) stick(b, [-W * 0.5, 0.05 + 0.04 * i, -0.08 + 0.08 * i], [W * 0.5, 0.08 + 0.03 * i, 0.1 - 0.09 * i], 0.035, { mat: BURNT, solid: false }); // prettier-ignore
  if (lit) for (let i = 0; i < 5; i++) b.block(W * (q(i) - 0.5) * 0.8, 0.07, 0.16 * (q(9 + i) - 0.5), 0.1, 0.14 + 0.22 * q(20 + i), 0.09, { mat: GLOW, solid: false, tx: 0.1, tz: 0.1, seed: q(30 + i) }); // prettier-ignore
}
const pot = (b, x, y, z, hung) => {
  const i = { mat: IRON, solid: false };
  F.drum(b, [x, y, z], [x, y + 0.22, z], 0.12, { ...i, thin: 1.15 }, 12);
  if (hung) stick(b, [x, y + 0.2, z], [x, hung, z], 0.006, i);
};
// A hood of clay over a raised hearth, with a cloth along its edge against the smoke.
function hood(b, k, h, p) {
  const top = p.top ?? 2.4,
    daub = { mat: DAUB, solid: false, seed: k, course: washed({ ...h, seed: k }) && 2 };
  b.block(0, 0, 0.04, 1.3, 0.36, 0.8, { mat: STONE, seed: k });
  b.block(0, 0.36, 0.4, 1.2, 1.3, 0.07, { mat: STONE, solid: false, seed: 1 - k });
  for (const e of [-1, 1]) stick(b, [e * 0.6, 1.2, 0.42], [e * 0.62, 1.5, -0.32], 0.04);
  b.block(0, 1.48, -0.33, 1.36, 0.1, 0.09, { mat: WOOD, solid: false, seed: k });
  b.block(0, 1.56, 0.03, 1.3, max(0.3, top - 1.56), 0.76, { ...daub, tx: 0.4, tz: 0.42, dz: 0.2 });
  if (h.home > 0.35) b.block(0, 1.28, -0.35, 1.28, 0.22, 0.012, F.rag(dye(h, 1)));
  burning(put(b, 0, 0.36, 0.08), k, h.lit);
  pot(b, k < 0.5 ? -0.42 : 0.42, 0.36, -0.1);
}
// Tiles baked with a glaze: it is warm all night, and it is the first thing a guest is shown.
function stove(b, k, h) {
  const tile = F.rag([2, 7, 0, 11, 4][floor(k * 5)]),
    s = { mat: STONE, solid: false, seed: k };
  b.block(0, 0, 0, 0.94, 0.28, 0.86, { mat: STONE, seed: k });
  for (let y = 0; y < 3; y++) for (const [x, z, a] of [[-0.22, -0.4, 0], [0.22, -0.4, 0], [-0.42, -0.19, 1], [-0.42, 0.19, 1], [0.42, -0.19, 1], [0.42, 0.19, 1]]) b.block(x, 0.29 + y * 0.29, z, a ? 0.05 : 0.41, 0.27, a ? 0.36 : 0.05, { ...tile, tx: 0.94 }); // prettier-ignore
  b.block(0, 0.28, 0.02, 0.84, 0.88, 0.78, s);
  b.block(0, 1.16, 0, 0.98, 0.06, 0.9, tile);
  for (let y = 0; y < 2; y++)
    F.drum(b, [0, 1.22 + y * 0.3, 0.06], [0, 1.5 + y * 0.3, 0.06], 0.32 - 0.02 * y, tile, 10);
  F.drum(b, [0, 1.82, 0.06], [0, 1.95, 0.06], 0.3, { ...tile, thin: 0.3 }, 10);
  b.block(
    0,
    0.4,
    -0.43,
    0.24,
    0.22,
    0.03,
    h.lit ? { mat: GLOW, solid: false, seed: k } : { mat: BURNT, solid: false },
  );
  for (const x of [-0.06, 0, 0.06])
    stick(b, [x, 0.4, -0.45], [x, 0.62, -0.45], 0.008, { mat: IRON, solid: false });
}
// A flat stone by the wall, and the wall black above it.
function wallFire(b, k, h) {
  const o = { mat: STONE, solid: false };
  b.block(0, 0, 0, 1.15, 0.1, 0.75, { mat: STONE, seed: k });
  b.block(0, 0.1, 0.4, 0.95, 1.15, 0.05, { ...o, seed: 1 - k, tx: 0.8 });
  b.block(0, 1.2, 0.41, 0.6, 0.6, 0.02, { mat: BURNT, solid: false, tx: 0.45 });
  for (const e of [-1, 1]) for (let i = 0; i < 2; i++) b.block(e * 0.42, 0.1 + 0.14 * i, 0.02 + 0.03 * i, 0.2, 0.14, 0.5, { ...o, seed: hash(i, floor(k * 99), 2058) }); // prettier-ignore
  burning(put(b, 0, 0.1, 0), k, h.lit, 0.45);
  const side = k < 0.5 ? -1 : 1;
  stick(b, [side * 0.52, 0.1, 0.36], [side * 0.52, 1.15, 0.36], 0.018, { mat: IRON, solid: false });
  stick(b, [side * 0.52, 1.1, 0.36], [side * 0.02, 1.12, 0], 0.014, { mat: IRON, solid: false });
  pot(b, side * 0.04, 0.52, 0, 1.12);
}
// Water comes in by the bucket and goes out through a hole in the wall.
function sink(b, k, h) {
  const o = { mat: STONE, solid: false, seed: k };
  for (const e of [-0.36, 0.36]) b.block(e, 0, 0.02, 0.16, 0.62, 0.4, o);
  b.block(0, 0.62, 0, 0.98, 0.07, 0.5, o);
  for (const [x, z, W, D] of [[0, -0.22, 0.98, 0.06], [0, 0.22, 0.98, 0.06], [-0.46, 0, 0.06, 0.5], [0.46, 0, 0.06, 0.5]]) b.block(x, 0.69, z, W, 0.12, D, o); // prettier-ignore
  F.jug(put(b, k < 0.5 ? -0.3 : 0.3, 0.69, 0.05, k * 5), k);
  if (k > 0.3) F.bowl(put(b, k < 0.5 ? 0.1 : -0.1, 0.69, 0), k);
  b.block(k < 0.5 ? 0.3 : -0.3, 0.44, -0.265, 0.2, 0.38, 0.012, F.rag(dye(h, 2)));
  stick(b, [0, 0.66, 0.2], [0, 0.6, 0.3], 0.03, { mat: IRON, solid: false });
  b.block(0, 0, 0, 0.3, 0.26, 0.28, { mat: WOOD, solid: false, tx: 1.15, tz: 1.15, seed: k });
}
function waterJar(b, k) {
  const c = F.rag(9),
    R = 0.2 + 0.05 * k;
  F.drum(b, [0, 0, 0], [0, 0.3, 0], R * 0.75, { ...c, thin: 1.35 }, 12);
  F.drum(b, [0, 0.3, 0], [0, 0.56, 0], R * 1.01, { ...c, thin: 0.6 }, 12);
  F.drum(b, [0, 0.56, 0], [0, 0.64, 0], R * 0.55, { ...c, thin: 1.15 }, 12);
  b.block(0, 0.64, 0, 0.3, 0.025, 0.3, { mat: WOOD, solid: false, seed: k });
  F.beaker(put(b, 0.02, 0.665, 0), k);
}
function crocks(b, k, h) {
  const q = i => hash(floor(k * 7919), i, 2052);
  for (let i = 0; i < 3 + floor(3 * q(1)); i++) {
    const o = put(b, -0.36 + 0.19 * i, 0, 0.05 * (q(9 + i) - 0.5)),
      H = 0.2 + 0.2 * q(20 + i),
      R = 0.07 + 0.03 * q(30 + i);
    F.drum(o, [0, 0, 0], [0, H, 0], R, { ...F.rag(q(40 + i) < 0.6 ? 9 : 14), thin: 0.85 }, 9);
    if (q(50 + i) < 0.6) F.drum(o, [0, H, 0], [0, H + 0.02, 0], R, F.rag(dye(h, i)), 9);
  }
}
function bin(b, k) {
  const w = { mat: WOOD, solid: false, seed: k };
  b.block(0, 0.12, 0, 0.8, 0.5, 0.48, { ...w, tx: 1.06, tz: 1.1 });
  for (const x of [-0.36, 0.36]) for (const z of [-0.2, 0.2]) b.block(x, 0, z, 0.06, 0.14, 0.06, w);
  b.block(0, 0.62, 0.02, 0.9, 0.035, 0.56, { ...w, pitch: k < 0.4 ? -0.12 : 0 });
  F.bowl(put(b, 0.2, 0.66, 0), k);
}
function cupboard(b, k, h) {
  const w = { mat: WOOD, solid: false, seed: k },
    d = k < 0.45 ? F.rag(dye(h, 1)) : w; // painted, or not
  b.block(0, 0.08, 0.02, 0.95, 1.7, 0.42, w);
  for (const e of [-1, 1]) {
    b.block(e * 0.225, 0.16, -0.2, 0.42, 1.52, 0.025, { ...d, yaw: e > 0 && k > 0.6 ? -0.16 : 0 });
    b.block(e * 0.04, 0.9, -0.225, 0.025, 0.09, 0.03, { mat: IRON, solid: false });
    for (const y of [0.42, 1.3]) b.block(e * 0.36, y, -0.22, 0.14, 0.03, 0.012, { mat: IRON, solid: false });
  }
  b.block(0, 1.78, 0, 1.02, 0.06, 0.48, w);
}
function quern(b, k) {
  const o = { mat: STONE, solid: false, seed: k };
  F.straw(b, 0.6, 0.6, k);
  F.drum(b, [0, 0, 0], [0, 0.13, 0], 0.24, o, 14);
  F.drum(b, [0, 0.135, 0], [0, 0.24, 0], 0.22, { ...o, thin: 0.9 }, 14);
  stick(b, [0.15, 0.22, 0], [0.16, 0.42, 0], 0.014);
  F.drum(b, [0, 0.24, 0], [0, 0.245, 0], 0.05, F.rag(14), 8);
}
function churn(b, k) {
  F.drum(b, [0, 0, 0], [0, 0.62, 0], 0.17, { mat: WOOD, solid: false, seed: k, thin: 0.72 }, 12);
  for (const y of [0.12, 0.44])
    F.drum(b, [0, y, 0], [0, y + 0.03, 0], 0.172 - 0.075 * y, { mat: IRON, solid: false }, 12);
  stick(b, [0, 0.6, 0], [0.03, 1.12, 0.02], 0.014);
}
// Somewhere to be alone, in a house of one room.
function screen(b, k, h) {
  for (let i = 0; i < 3; i++) {
    const x = -0.42 + i * 0.42,
      a = (i % 2 ? 1 : -1) * 0.32;
    for (const e of [-1, 1])
      stick(b, [x + e * 0.19, 0, e * 0.19 * a], [x + e * 0.19, 1.5, e * 0.19 * a], 0.016);
    b.block(x, 0.14, 0, 0.37, 1.32, 0.014, { ...F.rag(dye(h, k < 0.5 ? i : 1)), yaw: -a });
  }
}
// One above the other, and the one above has to be quick in the morning.
function bunk(b, k, h) {
  for (const x of [-0.84, 0.84]) for (const z of [-0.37, 0.37]) stick(b, [x, 0, z], [x, 1.45, z], 0.035); // prettier-ignore
  for (const [i, y] of [0.22, 1.0].entries()) {
    b.block(0, y, 0, 1.7, 0.06, 0.76, { mat: WOOD, solid: false, seed: k });
    M.pallet(put(b, 0, y + 0.05, 0, PI / 2), hash(floor(k * 999), i, 2053), 1.6, dye(h, i));
  }
  for (const y of [0.3, 0.55, 0.8]) stick(b, [0.6, y, -0.41], [0.86, y, -0.41], 0.014);
}
function washstand(b, k, h) {
  F.table(b, 'square', { L: 0.52, W: 0.38, k });
  F.jug(put(b, -0.12, F.TOP, 0.04), k);
  F.bowl(put(b, 0.12, F.TOP, -0.02), k, true);
  if (h.home > 0.5) M.folded(put(b, 0.05, F.TOP * 0.4, 0), k, 2);
}
// A table under a carpet, chairs with arms round it, and what counsel is taken over.
function stateTable(b, k, h) {
  const y = R.clothTable(b, k, { L: 2.5, D: 1.15, dye: dye(h, 1) }),
    q = i => hash(floor(k * 7919), i, 2044);
  for (const e of [-1, 1]) for (const x of [-0.8, 0, 0.8]) R.stateChair(put(b, x, 0, e * 0.93, e > 0 ? 0 : PI), q(1), { dye: dye(h, 0), tall: 1.2, W: 0.62 }); // prettier-ignore
  R.heavens(put(b, 0.85, y, 0.1), k, 1.1);
  for (let i = 0; i < 5; i++) b.block(-0.7 + 0.32 * i, y, 0.2 * (q(9 + i) - 0.5), 0.21, 0.003, 0.3, { mat: DAUB, course: 2, solid: false, yaw: q(20 + i) - 0.5 }); // prettier-ignore
  for (const x of [-0.95, 0.25]) F.candle(put(b, x, y, 0.05), q(30 + x));
}
function trestle(b, k, h) {
  if (h.pomp > 0.3 && h.trade !== 'innkeeper') return feast(b, k, h);
  const q = i => hash(floor(k * 7919), i, 2043),
    y = F.TOP;
  F.table(b, 'trestle', { L: 2.7, W: 0.82, k });
  for (const e of [-1, 1]) F.bench(put(b, 0, 0, e * 0.76, 0.02 * e), 2.4, k + e);
  if (h.means > 0.6) b.block(0, y, 0, 2.3, 0.006, 0.42, { ...F.rag(dye(h, 3)), yaw: 0.02 });
  for (let i = 0; i < 6; i++) {
    const o = put(b, -0.9 + 0.9 * (i % 3) + 0.1 * (q(i) - 0.5), y + 0.007, i < 3 ? -0.26 : 0.26, q(9 + i));
    if (q(20 + i) < 0.75) (q(30 + i) < 0.5 ? F.plate : F.bowl)(o, q(40 + i));
    if (q(50 + i) < 0.8) F.mug(put(o, 0.2, 0, 0.02), q(60 + i));
  }
  F.jug(put(b, 0.4 * (q(70) - 0.5), y + 0.007, 0), k);
  F.candle(put(b, 0.62, y + 0.007, 0.03), k);
  if (h.short < 0.6) F.loaf(put(b, -0.5, y + 0.007, 0.02, q(71)), k);
}
// The same for a hall where people are seen eating: white linen, and gold to drink out of at one end.
function feast(b, k, h) {
  const q = i => hash(floor(k * 7919), i, 2042);
  for (const e of [-1, 1]) F.bench(put(b, 0, 0, e * 0.76, 0.01 * e), 2.4, k + e);
  const y = R.clothTable(b, k, { L: 2.7, D: 0.84, H: F.TOP, dye: 5 });
  b.block(0, y, 0, 2.68, 0.004, 0.3, { ...R.brocade(dye(h, 0)), up: true });
  for (let i = 0; i < 6; i++) {
    const o = put(
      b,
      -0.9 + 0.9 * (i % 3) + 0.06 * (q(i) - 0.5),
      y + 0.004,
      i < 3 ? -0.28 : 0.28,
      i < 3 ? 0 : PI,
    );
    o.round(
      [0, 0, 0],
      [0, 0.012, 0],
      0.09,
      0.12,
      q(50 + i) < h.pomp ? R.GILT : { mat: IRON, solid: false },
      12,
    );
    o.round([0.2, 0, 0.03], [0.2, 0.05, 0.03], 0.035, 0.012, R.GILT, 8);
    o.round([0.2, 0.05, 0.03], [0.2, 0.13, 0.03], 0.02, 0.045, R.GILT, 9);
  }
  R.candelabrum(put(b, 0.45, y, 0), k, { H: 0.5, lit: h.lit, n: 4 });
  F.jug(put(b, -0.45, y, 0.02), k);
  if (h.short < 0.6) M.fruitBowl(put(b, 0, y, 0), fruit(h, k), k);
}
function strongbox(b, k) {
  F.chest(b, k, 0.98);
  for (const x of [-0.34, 0, 0.34]) b.block(x, 0.02, 0, 0.05, 0.57, 0.5, { mat: IRON, solid: false });
  b.block(0, 0.3, -0.25, 0.14, 0.16, 0.05, { mat: IRON, solid: false });
}
function throne(b, k, h) {
  if (h.pomp > 0.3) return R.seatOfState(b, k, { dye: dye(h, 0), two: dye(h, 1), sign: h.sign, sun: h.pomp > 0.7 }); // prettier-ignore
  b.block(0, 0, 0, 3, 0.16, 1.9, { mat: STONE, seed: k });
  b.block(0, 0.16, 0.15, 2.1, 0.16, 1.5, { mat: STONE, seed: 1 - k });
  const o = put(b, 0, 0.32, 0.35);
  o.block(0, 0, 0, 0.95, 0.44, 0.7, { mat: WOOD, seed: k });
  o.block(0, 0.44, 0.31, 0.95, 2.1, 0.1, { mat: WOOD, seed: k });
  o.block(0, 0.45, -0.02, 0.76, 0.07, 0.56, F.rag(dye(h, 0)));
  o.block(0, 0.62, 0.25, 0.62, 1.6, 0.03, F.rag(dye(h, 1)));
  for (const e of [-1, 1]) {
    o.block(e * 0.44, 0.44, 0, 0.09, 0.26, 0.66, { mat: WOOD, seed: k });
    o.block(e * 0.43, 0, 0.31, 0.12, 2.7 + 0.04 * e, 0.12, { mat: WOOD, seed: k });
    F.drum(o, [e * 0.43, 2.7, 0.31], [e * 0.43, 2.86, 0.31], 0.08, { mat: 13, solid: false }, 8);
  }
}
function sconce(b, k) {
  const o = { mat: IRON, solid: false };
  b.block(0, 1.52, -0.02, 0.07, 0.24, 0.025, o);
  stick(b, [0, 1.58, -0.02], [0, 1.6, -0.16], 0.012, o);
  b.block(0, 1.6, -0.17, 0.1, 0.015, 0.1, o);
  F.candle(put(b, 0, 1.615, -0.17), k);
}
function banner(b, k, h) {
  const d = floor(k * 5),
    long = 3.2 + 0.6 * hash(d, 1, 2046);
  stick(b, [-0.75, 6.5, -0.07], [0.75, 6.5, -0.07], 0.03, { mat: WOOD, seed: k, solid: false });
  b.block(0, 6.5 - long, -0.06, 1.25, long, 0.03, { ...F.rag(dye(h, d)), glyph: h.sign + 1 });
  for (const y of [0.05, long - 0.3])
    b.block(0, 6.5 - long + y, -0.08, 1.25, 0.2, 0.02, F.rag(dye(h, d + 1)));
}
function weighing(b, k, h) {
  F.chest(b, k, 0.95);
  M.scales(put(b, -0.2, 0.57, 0));
  M.folded(put(b, 0.25, 0.57, 0), k, 3 + round(2 * h.means));
}
function candles(b, k) {
  // dipped and hung to harden, over a tub of tallow
  for (const e of [-1, 1]) stick(b, [e * 0.42, 0, 0.1], [e * 0.42, 1.1, 0.1], 0.02);
  stick(b, [-0.46, 1.08, 0.1], [0.46, 1.08, 0.1], 0.014);
  for (let i = 0; i < 9; i++) F.drum(b, [-0.34 + i * 0.085, 0.76 - 0.03 * hash(i, floor(k * 99), 5), 0.1], [-0.34 + i * 0.085, 1.0, 0.1], 0.016, { ...F.rag(5), thin: 0.8 }, 5); // prettier-ignore
  M.tub(put(b, 0, 0, 0), k);
}
function shelf(b, k, h) {
  const q = (i, n) => hash(floor(k * 7919) + i, n, 1983);
  F.shelf(put(b, 0, 1.45, -0.13), 1.0, k, (o, i) => {
    const u = q(i, 1);
    if (u < 0.2) M.treasure(o, q(i, 2));
    else if (u < 0.32 && h.short < 0.6) M.cheese(o, q(i, 3));
    else if (u < 0.45 && h.short < 0.8) M.heap(o, fruit(h, q(i, 4)), q(i, 5), 5, 0.05);
    else [F.jug, F.mug, F.bowls, F.beaker][floor(q(i, 6) * 4)](o, q(i, 7));
  });
}
function keeps(b, k, h) {
  const q = (i, n) => hash(floor(k * 7919) + i, n, 1985);
  F.shelf(put(b, 0, 1.45, -0.13), 0.7, k, (o, i) => (q(i, 1) < 0.75 ? M.treasure(o, q(i, 2)) : q(i, 1) < 0.85 && h.season < 2 ? M.flowers(o, q(i, 3)) : F.beaker(o, q(i, 3)))); // prettier-ignore
}

// ------------------------------------------------------------------ what a trade keeps at home
// stand: pieces along the walls; hang: on them; from: under the roof. Trades of the city, of the villages, of the farms and of the woods.
const WORK = {
  weaver: { stand: ['loom', 'wool'], hang: ['hanging'] },
  spinner: { stand: ['spinning', 'wool'] },
  baker: { stand: ['dough', 'sacks', 'woodpile'], lean: ['peel', 'broom'] },
  cobbler: { stand: ['cobbling'], hang: ['hides', 'toolwall'] },
  potter: { stand: ['pots', 'tub'], hang: ['shelf'] },
  cooper: { stand: ['bench', 'staves', 'casks'], hang: ['toolwall'] },
  chandler: { stand: ['candles'], from: ['charm'] },
  smith: { stand: ['bench'], hang: ['toolwall'], keep: 'pan' },
  carpenter: { stand: ['bench', 'staves'], hang: ['toolwall'] },
  woodcutter: { stand: ['woodpile', 'staves'], hang: ['toolwall'] },
  farmer: { stand: ['sacks', 'baskets'], lean: ['rake', 'flail', 'spade'], from: ['maize', 'onions'] },
  labourer: { lean: ['spade', 'rake'] },
  miller: { stand: ['sacks', 'sacks'], hang: ['pegs'] },
  mill: { stand: ['millstones', 'sacks', 'sacks'], lean: ['broom', 'spade'] }, // the miller who lives where the stones are
  fisher: { hang: ['net'], stand: ['basket'], lean: ['oar', 'oar', 'spear'], from: ['fish', 'fish'] },
  hunter: { hang: ['bow', 'hides'], lean: ['spear', 'spear'], from: ['ham', 'sausages'] },
  healer: { stand: ['pots'], hang: ['shelf', 'keeps'], from: ['herbs', 'herbs', 'herbs', 'charm'] },
  guard: { hang: ['arms'], lean: ['spear'] },
  porter: { hang: ['pegs'], stand: ['crates'] },
  hawker: { stand: ['crates', 'baskets', 'hamper'] },
  trader: { stand: ['scales', 'crates'], hang: ['keeps'] },
  reckoner: { stand: ['desk', 'smallChest'], hang: ['keeps'] },
  landlord: { stand: ['desk', 'chest'], hang: ['hanging', 'arms'] },
  innkeeper: { stand: ['casks'], hang: ['shelf'] },
  raker: { lean: ['rake', 'broom', 'spade'] },
  faithful: { stand: ['desk'], hang: ['hanging'] },
  shepherd: { stand: ['wool'], hang: ['hides'], lean: ['rake'], from: ['ham'] },
};
export const TRADES = Object.keys(WORK);
const PLAIN = { seed: 0.5, trade: null, means: 0.35, heads: 2, kids: 0, babes: 0, old: 0, faith: null, sand: false, years: 8, season: 1, lit: true, short: 0, lost: 0, sign: 0, worn: 0 }; // prettier-ignore

// What a room is for, when a house has several. fire: what burns in it, if anything; does: which of the things people do at home are done here; stand, hang, from:
// what else is there, the most important first; many: how much of it there may be.
const ALL = ['fire', 'sleep', 'work', 'eat', 'sit', 'pray', 'own', 'wall', 'cloth', 'under', 'wash', 'shoes', 'toys', 'mess'], // prettier-ignore
  USES = {
    all: { does: ALL },
    hall: { does: ['fire', 'eat', 'sit', 'shoes', 'cloth', 'mess'], stand: ['settle', 'dresser', 'chest'], hang: ['arms', 'antlers', 'hanging', 'pegs'] }, // prettier-ignore
    chamber: { does: ['sleep', 'cloth', 'pray'], stand: ['chest', 'washstand', 'smallChest', 'chair'], hang: ['keeps', 'pegs'], who: (h, has) => { const kids = has('children') ? 0 : h.kids, grown = max(1, h.heads - h.kids - h.babes); return { heads: (has('guests') ? min(2, grown) : grown) + h.babes + kids, kids }; } }, // prettier-ignore
    kitchen: { does: ['fire', 'under', 'wash'], fire: 'cook', stand: ['dough', 'casks', 'smallBoard', 'sacks', 'butt', 'hamper', 'woodpile', 'basket', 'crates', 'kegs'], hang: ['shelf', 'shelf', 'pegs'], from: ['onions', 'ham', 'sausages', 'herbs', 'pan', 'basket', 'herbs', 'pan'], lean: ['broom', 'peel'] }, // prettier-ignore
    children: { does: ['sleep', 'toys', 'wall'], stand: ['smallChest', 'stool', 'basket'], hang: ['drawings', 'lowPegs'], who: h => ({ heads: h.kids, babes: 0 }) }, // prettier-ignore
    study: {
      does: ['work', 'cloth'],
      stand: ['desk', 'chest', 'chair', 'smallChest'],
      hang: ['keeps', 'shelf'],
    },
    store: { does: ['under'], stand: ['casks', 'sacks', 'hamper', 'baskets', 'casks', 'kegs', 'sacks', 'crates', 'basket'], hang: ['shelf', 'pegs'], from: ['onions', 'ham', 'ham', 'apples', 'basket'], lean: ['broom', 'spade', 'rake'] }, // prettier-ignore
    servants: { does: ['sleep', 'mess'], stand: ['smallChest', 'stool', 'bucket'], hang: ['pegs'], lean: ['broom'], who: () => ({ heads: 2, kids: 0, babes: 0, women: 1, means: 0.18 }) }, // prettier-ignore
    guests: { does: ['sleep', 'cloth'], stand: ['chest', 'washstand', 'stool'], hang: ['pegs'], who: h => ({ heads: clamp(h.heads - h.kids - h.babes - 2, 1, 4), kids: 0, babes: 0 }) }, // prettier-ignore
    chapel: { does: ['pray', 'cloth'], stand: ['candles', 'wallBench', 'wallBench'], hang: ['hanging'] },
    throne: { does: ['fire', 'cloth'], stand: ['wallBench', 'chest', 'wallBench', 'settle', 'wallBench', 'armsRack'], hang: ['banner', 'banner', 'banner', 'banner', 'banner', 'banner', 'arms', 'hanging', 'hanging', 'antlers', 'arms', 'hanging', 'hanging'], cloth: 7 }, // prettier-ignore
    porch: { does: [], stand: ['wallBench', 'wallBench'], hang: ['pegs'] }, // where they leave their cloaks and weapons
    council: {
      does: ['cloth'],
      stand: ['trestle', 'desk', 'chest', 'chair', 'chair'],
      hang: ['keeps', 'hanging'],
      cloth: 3,
    },
    guard: { does: ['fire', 'mess'], stand: ['armsRack', 'armsRack', 'trestle', 'wallBench', 'casks', 'pallet', 'pallet', 'pallet', 'bucket'], hang: ['arms', 'pegs', 'arms', 'pegs'] }, // prettier-ignore
    // one room in which many sleep who are nothing to each other, and one in which nobody does
    dormitory: { does: ['fire', 'sleep', 'shoes', 'cloth'], rows: true, stand: ['trestle', 'smallChest', 'bucket', 'smallChest', 'wallBench'], hang: ['pegs', 'pegs', 'pegs'], lean: ['broom'] }, // prettier-ignore
    workshop: { does: ['work', 'under', 'mess'], stand: ['stool', 'crates', 'sacks', 'chest', 'casks'], hang: ['shelf', 'pegs'], lean: ['broom'] }, // prettier-ignore
    treasury: { does: [], stand: ['strongbox', 'strongbox', 'strongbox', 'desk', 'chest', 'scales', 'strongbox', 'chest'], hang: ['keeps'] }, // prettier-ignore
  };
// The same rooms where somebody means to be looked up to.
const REGAL = {
  throne: { ...USES.throne, stand: ['plateBuffet', 'candelabrum', 'candelabrum', 'harness', 'harness', 'bust', 'bust', 'settle', 'candelabrum', 'wallBench', 'candelabrum'], hang: ['banner', 'banner', 'banner', 'banner', 'arms', 'antlers', 'arms'], cloth: 0 }, // prettier-ignore
  council: { ...USES.council, stand: ['stateTable', 'library', 'bust', 'candelabrum', 'library', 'chest', 'candelabrum', 'stateChair'], hang: ['arms', 'keeps'], cloth: 1 }, // prettier-ignore
  chamber: { ...USES.chamber, stand: ['stateChair', 'chest', 'candelabrum', 'washstand', 'chest', 'stateChair'], hang: ['keeps'] }, // prettier-ignore
  study: { ...USES.study, stand: ['desk', 'library', 'stateChair', 'candelabrum', 'library', 'bust'] },
  guests: { ...USES.guests, stand: ['chest', 'candelabrum', 'washstand', 'stateChair'] },
  hall: { ...USES.hall, stand: ['plateBuffet', 'settle', 'candelabrum', 'chest', 'bust', 'harness'], hang: ['arms', 'antlers', 'hanging'] }, // prettier-ignore
  all: { ...USES.all, stand: ['stateChair', 'plateBuffet', 'candelabrum'] },
  chapel: { ...USES.chapel, stand: ['candelabrum', 'candelabrum', 'wallBench', 'wallBench'] },
  porch: { ...USES.porch, stand: ['harness', 'harness', 'wallBench'] },
};
// What colour the plaster was washed in, as homeF (glsl-folk.js) takes it: 0 for bare earth, 2 white, 3 rose, 4 ochre, 5 blue, 6 green, 7 ox blood; .5 more when they only
// did it as high as one leans. Chalk costs next to nothing, blue a great deal; and it takes somebody who minds.
export function washed({ means = 0.4, home = 0.5, sand, seed = 0.5 }, room = 0) {
  const q = i => hash(floor(seed * 65521) + 17 * room, i, 2055);
  if (q(0) > 0.12 + 0.5 * means + 0.45 * home) return 0;
  const l = [[2, sand ? 1.2 : 0.8], [3, 0.5], [4, 0.6], [5, (sand ? 1.4 : 0.6) * means], [6, 0.7 * means], [7, 0.8 * means]]; // prettier-ignore
  let u = q(1) * l.reduce((v, o) => v + o[1], 0);
  return (l.find(o => (u -= o[1]) <= 0) ?? l[0])[0] + (q(2) < 0.45 ? 0.5 : 0);
}
export function arrange(room, facts = {}) {
  room = { windows: [], posts: [], high: 2.2, ...room };
  room.top ??= room.high;
  const pomp = facts.pomp ?? 0,
    regal = (pomp > 0.15 && REGAL[room.use ?? 'all']) || null, // one of the rooms that are shown to people, in a house that has something to show
    use = regal ?? USES[room.use ?? 'all'],
    whole = !room.use,
    // A house without a kitchen cooks in the hall, and one without a study keeps its trade there.
    does = k => use.does.includes(k) || (room.use === 'hall' && (['under', 'wash', 'own'].includes(k) ? !has('kitchen') : k === 'work' && !has('study'))) || (room.use === 'chamber' && k === 'toys' && !has('children') && !!facts.kids), // prettier-ignore
    has = facts.has ?? (() => false), // which other rooms there are
    own = use.who?.({ ...PLAIN, ...facts }, has) ?? {},
    who = { ...PLAIN, ...facts, ...own },
    s = floor(who.seed * 65521) + 11,
    q = (i, n = 0) => hash(s + n * 31, i, 1979),
    E = walls(room.pts),
    A = areaOf(room.pts),
    old = clamp(who.years / 25),
    { door } = room;
  if (own.heads !== undefined && own.women === undefined && facts.women !== undefined)
    who.women = (facts.women / max(1, facts.heads - facts.kids - facts.babes)) * max(1, who.heads - who.kids - who.babes); // prettier-ignore
  // How much is done to make it pretty, 0 a bare rough place .. 1. More where women live, as a rule and not always: there are men with curtains, too.
  const grown = max(1, who.heads - who.kids - who.babes),
    women = who.women === undefined ? 0.5 : min(1, who.women / grown),
    both = women > 0 && women < 1, // a home of two minds: a little of each shows
    her = both ? 0.5 + 0.3 * women : women;
  who.home = facts.home ?? clamp(0.15 + 0.7 * q(101) + 0.75 * (her - 0.5));
  who.neat = facts.neat ?? clamp(0.75 * q(1) + 0.3 * who.means + 0.1 * who.old - 0.12 * who.kids + 0.1 + 0.4 * (who.home - 0.5), 0.02, 1); // prettier-ignore
  // Cloth of their own colours, brighter with money: undyed, and what grows by the road, for the poor.
  if (!who.dyes) {
    const from = who.means > 0.6 ? [3, 4, 13, 7, 0, 6] : who.means > 0.3 ? [3, 0, 2, 9, 12, 11, 4] : [9, 14, 10, 5, 12, 11]; // prettier-ignore
    who.dyes = from.map((d, i) => [q(134, i), d]).sort((a, b) => a[0] - b[0]).slice(0, 4).map(o => o[1]); // prettier-ignore
  }
  who.pomp = regal ? pomp : 0;
  if (regal) {
    // plaster with a figure stencilled on it, and slabs of two colours underfoot, if it is stone they walk on
    const u = hash(s, 7, 1981);
    room.paint = pomp > 0.25 ? 10 + (room.use === 'throne' ? [7, 5, 7][floor(3 * u)] : [7, 6, 4, 5, 3][floor(5 * u)]) : null; // prettier-ignore
    room.tiles = pomp > 0.4 && ['throne', 'council', 'chapel', 'porch'].includes(room.use);
  }
  const items = [],
    spots = [],
    lamps = [],
    solid = [], // what has been set down
    high = E.map(() => []), // [from, to, lo, hi] along each wall that is taken
    ways = new Ways(room),
    near = E.reduce((b, e, i) => {
      const t = clamp((door.x - e.x) * e.ux + (door.z - e.z) * e.uz, 0, e.L),
        far = hypot(e.x + e.ux * t - door.x, e.z + e.uz * t - door.z);
      return far < b.far ? { far, i, t } : b;
    }, { far: 9 }), // prettier-ignore
    D = E[near.i],
    wide = door.wide ?? 1,
    // where one comes in, and where the door swings
    mat = { x: door.x - D.ox * 0.55, z: door.z - D.oz * 0.55, yaw: atan2(D.ox, D.oz), w: wide + 0.1, d: 1.1 },
    start = [door.x - D.ox * 0.5, door.z - D.oz * 0.5],
    // and where one goes on into the next room
    ways2 = (room.ways ?? []).map(v => {
      const e = E.map((e, i) => ({ e, i, t: (v.x - e.x) * e.ux + (v.z - e.z) * e.uz, far: abs((v.x - e.x) * e.ox + (v.z - e.z) * e.oz) })).filter(o => o.t > 0 && o.t < o.e.L).sort((a, b) => a.far - b.far)[0]; // prettier-ignore
      if (!e) return null;
      high[e.i].push([e.t - v.wide / 2 - 0.1, e.t + v.wide / 2 + 0.1, 0, 3]);
      return { x: v.x - e.e.ox * 0.45, z: v.z - e.e.oz * 0.45, yaw: atan2(e.e.ox, e.e.oz), w: v.wide + 0.05, d: 0.9 };
    }).filter(Boolean),
    mats = [mat, ...ways2]; // prettier-ignore
  let free = ways.free.slice(),
    open = ways.from(free, ...start),
    hearth = null,
    stove = null;
  const room0 = open.reduce((v, i) => v + i, 0);
  high[near.i].push([near.t - wide / 2 - 0.1, near.t + wide / 2 + 0.1, 0, 3]);
  for (const v of room.windows) {
    const b = E.reduce((b, e, i) => {
      const t = (v.x - e.x) * e.ux + (v.z - e.z) * e.uz,
        far = t < 0 || t > e.L ? 9 : abs((v.x - e.x) * e.ox + (v.z - e.z) * e.oz);
      return far < b.far ? { far, i, t } : b;
    }, { far: 0.6 }); // prettier-ignore
    if (b.i === undefined) continue;
    const half = (v.wide ?? 0.6) / 2 + 0.08;
    high[b.i].push([b.t - half, b.t + half, (v.sill ?? 0.95) - 0.05, 3]);
  }
  const clear = (i, a, b, lo, hi) => high[i].every(h => b <= h[0] || a >= h[1] || hi <= h[2] || lo >= h[3]);
  const headroom = P => (P.tall ? 1.95 : (P.top ?? 0.8));
  // Whether everything set down so far can still be come at, if p is set down as well; the new ways if so.
  const still = p => {
    const f = free.slice();
    ways.under(p, i => (f[i] = 0));
    const o = ways.from(f, ...start);
    let n = 0;
    for (const v of o) n += v;
    if (n < room0 * 0.22) return null;
    for (const m of ways2) if (!o[ways.cell(m.x, m.z)]) return null;
    for (const e of [...solid, p]) {
      let ok = false;
      ways.under({ ...e, w: e.w + 0.75, d: e.d + 0.75 }, i => (ok ||= !!o[i]));
      if (!ok) return null;
    }
    // no corner is closed off that could be walked to before, or only a small one
    let lost = 0;
    f.forEach((v, i) => (lost += v && open[i] && !o[i]));
    return lost > 9 ? null : { f, o };
  };
  const settle = (p, way) => {
    free = way.f;
    open = way.o;
    solid.push(p);
    items.push(p);
    return p;
  };
  // Sets a piece down in the best place there is for it, or not at all. want(p): how good a place is.
  const stand = (kind, k, want = () => 0, more = {}) => {
    const P = PIECES[kind],
      l = [];
    if (P.tall && room.high < 1.7) return null;
    if (P.free) {
      const xs = room.pts.map(p => p[0]),
        zs = room.pts.map(p => p[1]);
      const X0 = min(...xs),
        Z0 = min(...zs),
        X = max(...xs) - X0,
        Z = max(...zs) - Z0,
        // along the walls, as people put things, and never quite
        yaw0 = atan2(E[0].ox, E[0].oz);
      for (let i = 0; i < 90; i++)
        l.push({ x: X0 + X * hash(s, i * 2 + floor(k * 99), 1987), z: Z0 + Z * hash(s, i * 2 + 1 + floor(k * 99), 1987), yaw: yaw0 + (i % 2) * (PI / 2) + (1 - who.neat) * 0.3 * (hash(s, i, 1989) - 0.5) }); // prettier-ignore
    } else
      E.forEach((e, i) => {
        const yaw = atan2(e.ox, e.oz),
          n = max(1, floor((e.L - P.w) / 0.22) + 1);
        if (e.L < P.w * 0.9) return;
        for (let j = 0; j < n; j++) {
          const t = n > 1 ? P.w / 2 + 0.02 + ((e.L - P.w - 0.04) * j) / (n - 1) : e.L / 2;
          if (!clear(i, t - P.w / 2, t + P.w / 2, 0, headroom(P))) continue;
          const back = P.d / 2 + GAP + 0.03 * (1 - who.neat) * q(j, 7);
          l.push({ x: e.x + e.ux * t - e.ox * back, z: e.z + e.uz * t - e.oz * back, yaw, wall: i, t, end: min(t, e.L - t) - P.w / 2 }); // prettier-ignore
        }
      });
    for (const p of l) {
      Object.assign(p, { kind, k, w: P.w, d: P.d }, more);
      p.good = want(p) + 0.8 * hash(s + floor(k * 999), floor(p.x * 50) + floor(p.z * 50) * 131, 1991);
    }
    l.sort((a, b) => b.good - a.good);
    let tries = 0;
    for (const p of l) {
      if (!fits(room.pts, p, P.free ? 0.1 : -0.005)) continue;
      if (mats.some(m => touch(p, m)) || (stove && touch(p, stove)) || solid.some(o => touch(p, o, 0.04)))
        continue;
      if (room.posts.some(([x, z, r]) => touch(p, { x, z, yaw: 0, w: r * 2, d: r * 2 }, 0.02))) continue;
      if (P.reach) {
        // room to stand at it
        const r = { ...p, x: p.x - sin(p.yaw) * (P.d / 2 + P.reach / 2), z: p.z - cos(p.yaw) * (P.d / 2 + P.reach / 2), w: P.w * 0.5, d: P.reach - 0.05 }; // prettier-ignore
        if (!fits(room.pts, r) || solid.some(o => touch(r, o))) continue;
      }
      if (tries++ > 14) break;
      const way = still(p);
      if (!way) continue;
      if (p.wall !== undefined) high[p.wall].push([p.t - P.w / 2, p.t + P.w / 2, 0, headroom(P)]);
      return settle(p, way);
    }
    return null;
  };
  const hang = (kind, k, want = () => 0, more = null) => {
    let P = { ...HANGS[kind], ...more?.size };
    // what is sharp hangs higher where there are little ones, as high as the room lets it
    const up = who.kids && P.sharp ? clamp(room.high - P.hi - 0.02, 0, 0.3) : 0;
    P = { ...P, lo: P.lo + up, hi: P.hi + up };
    if (room.high < P.hi) return null;
    let best = null;
    E.forEach((e, i) => {
      for (let t = P.w / 2 + 0.05; t <= e.L - P.w / 2 - 0.05; t += 0.17) {
        if (!clear(i, t - P.w / 2, t + P.w / 2, P.lo, P.hi)) continue;
        const p = { x: e.x + e.ux * t - e.ox * 0.01, z: e.z + e.uz * t - e.oz * 0.01, y: up, yaw: atan2(e.ox, e.oz), kind, k, wall: i, t, hangs: true, ...more }; // prettier-ignore
        p.good = want(p) + hash(s + floor(k * 999), i * 40 + round(t * 6), 1993);
        if (!best || p.good > best.good) best = p;
      }
    });
    if (!best) return null;
    high[best.wall].push([best.t - P.w / 2, best.t + P.w / 2, P.lo, P.hi]);
    items.push(best);
    return best;
  };
  const from = (p, o) => hypot(p.x - o.x, p.z - o.z),
    away = p => from(p, door),
    warm = p => (hearth ? -from(p, hearth) : 0),
    at = (p, u, t) => [p.x + u * cos(p.yaw) + t * sin(p.yaw), p.z - u * sin(p.yaw) + t * cos(p.yaw)],
    spot = (act, p, u, t, yaw, o = {}) => {
      const [x, z] = at(p, u, t);
      spots.push({ act, x, z, yaw: p.yaw + yaw, ...o });
    };

  const there = (p, kind) => {
    const way = still(p);
    if (way) [free, open] = [way.f, way.o];
    solid.push(Object.assign(p, { kind }));
    E.forEach((e, i) => {
      // nothing is hung over it either
      const t = (p.x - e.x) * e.ux + (p.z - e.z) * e.uz,
        off = -((p.x - e.x) * e.ox + (p.z - e.z) * e.oz),
        r = hypot(p.wide ?? p.w, p.d) / 2;
      if (off < r + 0.1 && t > -r && t < e.L + r) high[i].push([t - r, t + r, 0, p.high ?? 0.8]);
    });
    return p;
  };
  for (const p of room.taken ?? []) there({ yaw: 0, ...p }, 'taken');
  const benches = p => {
    for (const e of [-1, 1]) for (const x of [-0.9, 0, 0.9]) spot('sit', p, x, e * 0.72, e < 0 ? PI : 0, { seat: F.SEAT, table: true }); // prettier-ignore
  };
  // What somebody planned for this very place, as a master mason does for a throne: [{ kind, x, z, yaw }]
  for (const [i, o] of (room.place ?? []).entries()) {
    const { w, d, free } = PIECES[o.kind],
      p = there({ w, d, free, k: q(120, i), seats: 6, ...(regal && o.kind === 'throne' && { high: 9, wide: 2.5 }), ...o }, o.kind); // prettier-ignore
    items.push(p);
    if (o.kind === 'throne')
      spot('rule', p, 0, pomp > 0.3 ? 0.18 : -0.1, PI, { seat: pomp > 0.3 ? 0.42 + R.SEATED[0] : 0.75 });
    if (o.kind === 'trestle') benches(p);
    if (o.kind === 'candles' && who.lit) lamps.push([p.x, 1.2, p.z, 0.5]);
  }
  // ---------------------------------------------------------------- what is to be seen first by whoever comes in
  if (regal) {
    const seat = (room.place ?? []).find(o => o.kind === 'throne'),
      tall = room.high > 5;
    if (seat) {
      // a carpet from the steps to the door, or as far as it goes
      const f = [-sin(seat.yaw), -cos(seat.yaw)];
      let L = 0;
      while (L < 16 && fits(room.pts, { x: seat.x + f[0] * (1.2 + L), z: seat.z + f[1] * (1.2 + L), yaw: seat.yaw, w: 1.2, d: 0.5 })) L += 0.2; // prettier-ignore
      if (L > 2) items.push({ kind: 'runner', x: seat.x + f[0] * (0.98 + L / 2), z: seat.z + f[1] * (0.98 + L / 2), yaw: seat.yaw, k: q(180), L }); // prettier-ignore
      const n = L > 9 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const t = 1 + L * (n > 1 ? 0.28 + 0.46 * i : 0.5),
          p = { x: seat.x + f[0] * t, z: seat.z + f[1] * t };
        items.push({ kind: 'chandelier', ...p, y: room.high - 0.04, yaw: q(181), k: q(182), drop: room.high - 3.9, R: 0.95 }); // prettier-ignore
        if (who.lit) lamps.unshift([p.x, 3.6, p.z, 0.95]);
      }
    } else if (room.high > 2.9 && A > 14 && pomp > 0.35) {
      const c = [0, 1].map(i => room.pts.reduce((v, p) => v + p[i], 0) / room.pts.length);
      items.push({ kind: 'chandelier', x: c[0], z: c[1], y: room.high - 0.04, yaw: q(181), k: q(182), drop: 0.72, R: 0.5 }); // prettier-ignore
      if (who.lit) lamps.unshift([c[0], room.high - 0.75, c[1], 0.7]);
    }
    // velvet before the windows
    if (pomp > 0.3)
      for (const v of room.windows) {
        const o = E.map((e, i) => ({ e, i, t: (v.x - e.x) * e.ux + (v.z - e.z) * e.uz, far: abs((v.x - e.x) * e.ox + (v.z - e.z) * e.oz) })).filter(o => o.t > 0 && o.t < o.e.L).sort((a, b) => a.far - b.far)[0]; // prettier-ignore
        if (!o || o.far > 0.6) continue;
        const W = v.wide ?? 0.6,
          half = W / 2 + 0.5,
          H = min((v.sill ?? 0.95) + (v.tall ?? 0.75) + 0.18, room.high - 0.12);
        if (o.t < half || o.t > o.e.L - half || !clear(o.i, o.t - half, o.t - W / 2 - 0.1, 0, H) || !clear(o.i, o.t + W / 2 + 0.1, o.t + half, 0, H)) continue; // prettier-ignore
        for (const e of [-1, 1]) high[o.i].push([o.t + (e < 0 ? -half : W / 2), o.t + (e < 0 ? -W / 2 : half), 0, H]); // prettier-ignore
        items.push({ kind: 'curtains', x: o.e.x + o.e.ux * o.t - o.e.ox * 0.03, z: o.e.z + o.e.uz * o.t - o.e.oz * 0.03, yaw: atan2(o.e.ox, o.e.oz), k: q(183), W, H }); // prettier-ignore
        (room.dressed ??= new Set()).add(v);
      }
    // the family, in gold frames; and a wall of wool. The largest of them where one looks on the way in.
    for (const o of who.grand ?? []) {
      if (o.in !== (room.use ?? 'hall')) continue;
      const k = q(184, o.n),
        z = (o.kind === 'painting' ? R.paintingOf : R.tapestryOf)(k, o.a, room.high),
        size = { w: z.W + 0.42, lo: z.y1 - z.H - 0.2, hi: min(room.high, z.y1 + 0.35) };
      hang(o.kind, k, p => (seat ? (o.kind === 'painting' ? -0.2 : 0.12) * from(p, seat) : 0.25 * from(p, door)) - 0.5 * abs(p.t / E[p.wall].L - 0.5), { size, n: o.n, a: o.a, room: room.high }); // prettier-ignore
    }
    // panels along the foot of the walls, except where somebody goes through
    if (pomp > 0.25)
      E.forEach((e, i) => {
        const low = tall ? 1.3 : min(1.1, ...room.windows.map(v => (v.sill ?? 0.95) - 0.08)),
          gaps = [...high[i].filter(h => h[2] === 0 && h[3] === 3), [e.L, e.L]].sort((a, b) => a[0] - b[0]);
        let t = 0;
        for (const [a, c] of gaps) {
          const u = e.ux * e.oz - e.uz * e.ox > 0 ? t : a; // it is drawn towards its own right
          if (a - t > 0.3) items.push({ kind: 'wainscot', x: e.x + e.ux * u, z: e.z + e.uz * u, yaw: atan2(e.ox, e.oz), k: q(185, i), L: a - t, H: low }); // prettier-ignore
          t = max(t, c);
        }
      });
  }
  // ---------------------------------------------------------------- the fire, about which a house is built
  const small = A < 9,
    W = (does('work') && WORK[who.trade]) || {},
    // a fire of one's own to sleep by, or to write by, is what money is for
    fire = does('fire') || (['chamber', 'study', 'guests', 'council'].includes(room.use) && who.means > 0.72 && A > 11 && q(130) < 0.65); // prettier-ignore
  if (!fire && !room.hearth);
  else if (room.hearth) {
    const { x, z, yaw } = room.hearth,
      [w, d] = [1.75, 1.25];
    hearth = there({ x: x - (sin(yaw) * d) / 2, z: z - (cos(yaw) * d) / 2, yaw, w, d, high: 3 }, 'fireplace');
  } else {
    // As the country builds them, and as they could pay for it: what does not find room gives way to the next.
    const m = who.means,
      high = room.top > 2.6 && A > 13,
      cooks = whole || room.use === 'kitchen' || room.use === 'hall',
      back = p => 0.3 * away(p) + (abs(p.t - E[p.wall].L / 2) < 0.6 ? 1.4 * q(131) : 0) + (p.end < 0.3 ? q(132) : 0),
      middle = p => -1.6 * hypot(...['x', 'z'].map((a, i) => p[a] - room.pts.reduce((v, c) => v + c[i], 0) / room.pts.length)), // prettier-ignore
      kinds = who.sand
        ? { clayOven: cooks ? 1.3 : 0, hood: 0.5, wallFire: 0.5, brazier: cooks ? 0.15 : 1 }
        : { fireplace: small ? 0 : 0.5 + 0.5 * m, smallFire: 0.7, hood: 0.8, stove: m > 0.5 ? 1.1 : 0, wallFire: 1.3 * (1 - m), openHearth: whole && high ? 1.8 * (1 - m) : 0 }; // prettier-ignore
    const l = Object.entries(kinds).sort((a, b) => q(133, a[0].length) / (a[1] + 1e-9) - q(133, b[0].length) / (b[1] + 1e-9)); // prettier-ignore
    for (const [kind, v] of l) {
      if (v <= 0) continue;
      hearth = stand(kind, q(10), PIECES[kind].free ? middle : back, { top: room.top });
      if (hearth) break;
    }
  }
  if (fire) hearth ??= stand('brazier', q(10), p => -0.6 * abs(away(p) - 2.2));
  // room before it for whoever cooks
  if (hearth && !(PIECES[hearth.kind].free ?? false)) {
    const [x, z] = at(hearth, 0, -hearth.d / 2 - 0.3);
    stove = { x, z, yaw: hearth.yaw, w: 0.6, d: 0.55 };
  }
  if (hearth && who.lit) {
    const y = hearth.kind === 'openHearth' || hearth.kind === 'brazier' ? 0.6 : 0.65,
      [x, z] = at(hearth, 0, PIECES[hearth.kind].free ? 0 : -0.75);
    lamps.push([x, y, z, hearth.kind === 'brazier' ? 0.4 : 0.6]);
  }
  // ---------------------------------------------------------------- where they sleep: far from the door, the little ones by the big bed
  const big = who.heads > who.kids + who.babes ? who.heads - who.kids - who.babes : +whole,
    pairs = [];
  let left = does('sleep') ? big - (room.taken ?? []).filter(p => p.bed).length : 0;
  // How they like it: by the fire or as far from it and from the door as can be, in a corner or not, with a side to the wall or the head.
  const like = i => q(160 + i),
    far = like(0) < 0.62 ? 0.7 : like(0) < 0.82 ? 0.1 : -0.25,
    cosy = like(1) < 0.3 ? 0.7 : 0,
    laid = (kind, k, want) => {
      const l = k + like(2) * 0.8 > 0.95 ? [kind + 'Along', kind] : [kind, kind + 'Along'];
      return stand(l[0], k, want) ?? stand(l[1], k, want);
    },
    asleep = (p, u, t, o) => {
      const a = PIECES[p.kind].along;
      spot('sleep', p, a ? t : u, a ? -u : t, PI + (a ? PI / 2 : 0), o);
    };
  const two =
      regal && who.pomp > 0.3 && room.high > 2.9 && ['chamber', 'guests'].includes(room.use)
        ? 'stateBed'
        : who.means > 0.7 && room.high > 2.1
          ? 'postBed'
          : who.means > 0.22
            ? 'greatBed'
            : null,
    dark = p => far * away(p) + (p.end < 0.12 ? 2.4 * like(3) : 0) + (cosy + 0.3 * !!who.old) * warm(p);
  // Many in one room: berths over each other along the walls, and straw on the floor for whoever came too late.
  let little = does('sleep') ? who.kids : 0;
  for (let i = 0; use.rows && i < 16 && left + little > 0; i++) {
    const p = stand('bunk', q(170, i), p => 0.3 * away(p)) ?? laid('pallet', q(171, i), dark);
    if (!p) break;
    for (const high of p.kind === 'bunk' ? [0.41, 1.19] : [0.16]) {
      if (left + little <= 0) break;
      const small = little > 0;
      small ? little-- : left--;
      if (p.kind === 'bunk') spot('sleep', p, 0.1, 0, -PI / 2, { high, small });
      else asleep(p, 0, 0.1, { high, small, bed: p.kind });
    }
  }
  if (use.rows) left = 0;
  while (left > 0 && pairs.length < 3) {
    let p =
      (left > 1 || two === 'stateBed') && two && A > (whole ? 11 : 7)
        ? (two === 'stateBed' && !pairs.length ? stand(two, q(20), dark, { top: room.high }) ?? stand('postBed', q(20), dark) : two === 'postBed' || two === 'stateBed' ? stand('postBed', q(20, pairs.length), dark) : laid(two, q(20, pairs.length), dark)) ?? laid('pallet', q(21, pairs.length), dark)
        : ((who.means > 0.35 && !(small && whole) && laid('bed', q(22, pairs.length), dark)) || laid('pallet', q(22, pairs.length), dark)); // prettier-ignore
    p ??=
      pairs.length || left < big ? null : (stand('smallPallet', q(23), dark) ?? stand('roll', q(23), dark));
    if (!p) break;
    const deep = min(p.w, p.d),
      n = deep > 1.2 ? 2 : 1;
    for (let i = 0; i < n; i++) asleep(p, n > 1 ? (i ? 0.34 : -0.34) : 0, 0.1, { high: deep < 0.9 ? 0.16 : 0.52, bed: p.kind }); // prettier-ignore
    pairs.push(p);
    left -= n;
  }
  const by = pairs[0] ?? room.taken?.find(p => p.bed);
  for (let i = 0; i < min(2, does('sleep') ? who.babes : 0); i++)
    stand('cradle', q(24, i), p => (by ? -2 * from(p, by) : 0));
  let kids = does('sleep') && !use.rows ? who.kids : 0;
  if (kids > 1 && who.means > 0.2 && like(4) < 0.55) {
    const p = stand('bunk', q(148), p => (by ? -0.5 * from(p, by) : 0) + 0.2 * warm(p));
    if (p) {
      for (const high of [0.41, 1.19]) spot('sleep', p, 0.1, 0, -PI / 2, { high, small: true });
      kids -= 4;
    }
  }
  if (whole && pairs.length && who.heads > 2 && who.home > 0.4 && A > 14 && like(5) < 0.4) stand('screen', q(149), p => -1.2 * from(p, by) - 0.2 * away(p)); // prettier-ignore
  for (let i = 0, n = 0; i < kids && n < 3; i += 2, n++) {
    const p = stand('smallPallet', q(25, i), p => (by ? -0.8 * from(p, by) : 0) + 0.3 * warm(p));
    if (p) spot('sleep', p, 0, 0.1, PI, { high: 0.16, small: true });
  }
  // ---------------------------------------------------------------- their work, in the light by the door and the windows
  const bright = p => -0.5 * away(p) - 0.4 * min(4, ...room.windows.map(v => from(p, v)));
  for (const [i, kind] of (W.stand ?? []).entries()) {
    const p = stand(kind, q(30, i), bright);
    if (p && ['loom', 'bench', 'cobbling', 'dough', 'desk', 'spinning'].includes(kind))
      spot('work', p, kind === 'spinning' ? 0.16 : 0, kind === 'spinning' ? 0 : kind === 'desk' ? -0.32 : -PIECES[kind].d / 2 - 0.3, PI, { trade: who.trade, seat: kind === 'desk' || kind === 'spinning' ? F.SEAT : undefined }); // prettier-ignore
  }
  // ---------------------------------------------------------------- where they eat
  const eat = max(1, who.heads - who.babes),
    // near the fire, by the light, or out of the way
    snug = p => (like(6) < 0.45 ? 0.6 * warm(p) : like(6) < 0.75 ? bright(p) : 0.35 * away(p)) + (hearth && from(p, hearth) < 1.4 ? -2 : 0), // prettier-ignore
    // Not everybody has a table: a bowl can be held, and a chest is as good as one.
    none = whole && like(7) < (who.means < 0.22 ? 0.55 : who.means < 0.4 ? 0.3 : who.heads < 2 ? 0.2 : 0.03),
    seats = n => ({ seats: n });
  const longTable = (k, want) => {
    const p = stand('trestle', k, want, { seats: 6 });
    if (p) benches(p);
    return p;
  };
  let table = null;
  if (does('eat') && !whole && !who.sand && who.means > 0.6 && A > 22) table = longTable(q(41), snug);
  if (none)
    for (let i = 0; i < min(3, eat); i++) {
      const p = stand(like(8) < 0.5 ? 'stool' : 'stump', q(150, i), p => 1.5 * warm(p));
      if (p) spot('sit', p, 0, 0, 0, { seat: like(8) < 0.5 ? F.SEAT : 0.4 });
    }
  if (table || none || !does('eat'));
  else if (who.sand && q(40) < 0.8) table = stand('lowTable', q(41), snug, seats(clamp(eat, 2, 5)));
  else {
    if (eat > 2 && A > 14) table = stand('board', q(41), snug, seats(min(4, eat)));
    table ??= small ? null : stand('smallBoard', q(41), snug, seats(min(2, eat)));
    table ??= stand('wallBoard', q(41), snug, seats(min(2, eat))) ?? stand('nook', q(41), snug, seats(1));
  }
  if (table) {
    const l = table.kind === 'lowTable' ? Array.from({ length: table.seats }, (_, i) => {
      const a = (i / table.seats) * 2 * PI + table.k;
      return [sin(a) * 0.66, cos(a) * 0.66, a + PI];
    }) : chairs(table.kind, table.seats); // prettier-ignore
    if (table.kind !== 'trestle') for (const [x, z, yaw] of l) spot('sit', table, x, z, table.kind === 'lowTable' ? yaw - PI : yaw + PI, { seat: table.kind === 'lowTable' ? 0.14 : F.SEAT, table: true }); // prettier-ignore
    if (who.lit) lamps.push([table.x, 1.15, table.z, 0.3]);
  }
  // Those for whom there is no place at it sit along the wall with the bowl on their knees, as near as they can.
  for (
    let i = 0, left = does('eat') ? eat - (table?.seats ?? (none ? 3 : 0)) : 0;
    i < 3 && left > 0;
    i++, left -= 2
  ) {
    const p = stand('wallBench', q(146 + i), p => (table ? -from(p, table) : warm(p)));
    if (!p) break;
    for (const e of left > 1 ? [-1, 1] : [0]) spot('sit', p, e * 0.3, 0, 0, { seat: F.SEAT });
  }
  // ---------------------------------------------------------------- what they own and what they need
  if (whole ? who.old || who.means > 0.6 : does('sit')) {
    const p = stand('settle', q(43), p => 1.2 * warm(p));
    if (p) for (const e of [-1, 1]) spot('sit', p, e * 0.32, 0, 0, { seat: F.SEAT });
  }
  if (who.faith && does('pray') && !(room.use === 'chamber' && has('chapel'))) {
    const p = stand('altar', q(44), p => 0.4 * away(p) - (hearth ? 0 : 1));
    if (p) {
      spot('pray', p, 0, -0.7, PI);
      if (who.lit) lamps.push([p.x, 1.1, p.z, 0.18]);
    }
  }
  // What they have a weakness for, before the last corner is full.
  const habits = whole || room.use === 'hall' ? habitsOf({ ...facts, ...who }, i => q(170 + i)) : ['throne', 'council'].includes(room.use) ? (who.brought ?? []).filter(k => HABITS[k] && k !== 'deeptub').slice(0, 6) : []; // prettier-ignore
  const before = room.use === 'throne' && (room.place ?? []).find(o => o.kind === 'throne'); // what somebody brought to a throne stands where it is seen
  for (const [i, name] of habits.entries()) {
    const { stand: l = [], hang: up = [], near } = HABITS[name],
      want = before ? p => -0.6 * from(p, before) : near === 'fire' ? p => 0.9 * warm(p) : near === 'light' ? bright : near === 'bed' ? p => (by ? -0.6 * from(p, by) : 0) : p => (q(180, i) - 0.5) * away(p); // prettier-ignore
    for (const [j, kind] of l.entries()) stand(kind, q(181 + i, j), want);
    for (const [j, kind] of up.entries()) hang(kind, q(184 + i, j), want);
  }
  if (does('own')) {
    // Everybody has clothes, water, something to eat and something to eat it from. What they keep it in is another matter: one of these, sometimes two.
    const one = (i, l) => {
        let u = q(i) * l.reduce((v, o) => v + max(0, o[1]), 0);
        return l.find(o => (u -= max(0, o[1])) <= 0)?.[0];
      },
      night = p => (by ? -0.8 * from(p, by) : 0),
      { means: m, home: c } = who;
    const put1 = (kind, i, want) => kind && !HANGS[kind] && kind !== 'none' && stand(kind, q(i), want);
    const cloth = one(151, [['smallChest', 1.2 - m], ['chest', m], ['cupboard', room.high > 1.9 ? 1.6 * m - 0.3 : 0], ['pegs', 0.7], ['mending', 0.25], ['hamper', 0.3], ['none', 0.5 - m]]), // prettier-ignore
      water = one(152, [['bucket', 1 - 0.6 * m], ['waterJar', who.sand ? 1.4 : 0.35], ['butt', who.sand ? 0.1 : 0.45], ['sink', 0.5 * c + 0.9 * m - 0.25], ['tub', 0.3], ['washstand', 0.6 * c * m]]), // prettier-ignore
      food = one(153, [['sacks', 0.7], ['bin', 0.4 + 0.5 * m], ['crocks', 0.6], ['basket', 0.6], ['casks', 0.3 * m]]),
      food2 = one(154, [['none', 0.7 + who.short], ['baskets', 0.35], ['hamper', 0.3], ['kegs', 0.25 * m], ['basket', 0.4], ['quern', 0.45 - 0.4 * m], ['churn', who.sand ? 0.05 : 0.3], ['crocks', 0.2], ['sacks', 0.2]]); // prettier-ignore
    put1(cloth, 45, night);
    if (whole && cloth === 'pegs') hang('pegs', q(64), p => -0.6 * away(p));
    if (whole && water === 'sink')
      stand('sink', q(49), bright) ?? stand('bucket', q(49), p => -0.7 * away(p));
    else put1(water, 49, p => (like(9) < 0.5 ? -0.7 * away(p) : 0.7 * warm(p)));
    if (who.short < 0.8) put1(food, 48, p => (like(10) - 0.5) * away(p));
    if (food2 !== food) put1(food2, 51, p => 0.3 * warm(p));
    if (m > 0.55 && q(155) < 0.6) stand('dresser', q(46), p => 0.5 * warm(p));
    if (who.years < 1.5) stand('crates', q(47), p => -0.4 * away(p)); // not unpacked yet
    if (hearth && !who.sand && q(156) < 0.65) stand('woodpile', 0.2 + 0.8 * q(50) * (1 - 0.6 * who.short), p => 1.2 * warm(p)); // prettier-ignore
    if (m > 0.35 && A > 15 && q(157) < 0.5) stand('chest', q(52), dark);
  }
  // What belongs in a room of this kind, for as long as there is a place for it; less of it where there is less money, or less to eat.
  const wants = { settle: p => 1.2 * warm(p), woodpile: p => 1.2 * warm(p), bucket: p => -0.7 * away(p), desk: bright, washstand: p => (by ? -0.7 * from(p, by) : 0), chair: p => 0.4 * warm(p) }; // prettier-ignore
  const more = A > 34 && ['kitchen', 'store', 'guard', 'servants', 'chapel'].includes(room.use) ? 2 : 1; // as large as in a castle
  for (const [i, kind] of Array(more)
    .fill(use.stand ?? [])
    .flat()
    .entries()) {
    if (['sacks', 'casks', 'basket'].includes(kind) && who.short > q(140, i)) continue;
    if (solid.some(p => p.kind === 'desk') && kind === 'desk') continue;
    if (kind === 'trestle') {
      longTable(q(141, i), p => -0.3 * away(p));
      continue;
    }
    const p = stand(kind, q(141, i), wants[kind] ?? (p => 0.25 * away(p)), kind === 'armsRack' ? { n: 3 + floor(5 * q(142, i)) } : kind === 'library' ? { top: room.high } : {}); // prettier-ignore
    if (!p) continue;
    if (kind === 'candelabrum' && who.lit && lamps.length < 4) lamps.push([p.x, 1.65, p.z, 0.45]);
    if (kind === 'stateTable') for (const e of [-1, 1]) for (const x of [-0.8, 0, 0.8]) spot('sit', p, x, e * 0.93, e < 0 ? PI : 0, { seat: R.SEATED[0], table: true }); // prettier-ignore
    if (kind === 'stateChair') spot('sit', p, 0, 0, 0, { seat: R.SEATED[0] });
    if (kind === 'candles' && who.lit) lamps.push([p.x, 1.2, p.z, 0.4]);
    if (kind === 'desk') spot('work', p, 0, -0.32, PI, { trade: who.trade, seat: F.SEAT });
    if (kind === 'dough') spot('work', p, 0, -PIECES.dough.d / 2 - 0.3, PI, { trade: 'baker' });
    if (kind === 'settle' || kind === 'wallBench') for (const e of [-1, 1]) spot('sit', p, e * 0.3, 0, 0, { seat: F.SEAT }); // prettier-ignore
    if (kind === 'chair' || kind === 'stool') spot('sit', p, 0, 0, 0, { seat: F.SEAT });
    if (kind === 'pallet') spot('sleep', p, 0, 0.1, PI, { high: 0.16, bed: kind });
  }
  const lean = [
    ...(W.lean ?? []),
    ...(!whole || W.lean?.includes('broom') || q(53) > 0.8 ? [] : ['broom']),
    ...(use.lean ?? []),
  ].slice(0, 4);
  // one thing of the trade that was done here before: nobody has come for it, and nobody has thrown it out
  const was = whole && who.before?.trade !== who.trade ? WORK[who.before?.trade] : null;
  const up = was?.hang && !W.hang?.includes(was.hang[0]) && hang(was.hang[0], q(59), p => 0.3 * away(p));
  if (!up && was?.lean && lean.length < 4) lean.push(was.lean[0]);
  if (lean.length) stand('rakes', q(54), p => -0.4 * away(p) + (p.end < 0.1 ? 1 : 0), { with: lean });
  // ---------------------------------------------------------------- on the walls
  for (const [i, kind] of (W.hang ?? []).entries()) hang(kind, q(60, i), p => -0.3 * away(p));
  for (const [i, kind] of (use.hang ?? []).entries()) if ((kind !== 'antlers' || who.home < 0.6) && !(['hall', who.means < 0.48 && 'chamber'].includes(room.use) && q(145, i) < 0.55)) hang(kind, q(143, i), p => (kind === 'arms' ? 0.3 * warm(p) : 0.1 * away(p))); // prettier-ignore
  // A room of a larger house that has no window, or is wide, has lights on its walls: far from the others.
  if (!whole)
    for (let i = 0; i < min(3, floor(A / 26) + +!room.windows.length); i++) {
      const p = hang('sconce', q(144, i), p => min(5, ...lamps.map(l => hypot(p.x - l[0], p.z - l[2]))));
      if (p && who.lit) lamps.push([p.x, 1.75, p.z, 0.4]);
    }
  if (whole) {
    if (q(158) < 0.62) hang('shelf', q(61), p => (like(11) - 0.3) * warm(p));
    if (old * 0.7 + who.home > 0.5 + 0.8 * q(62)) hang('keeps', q(63), p => (by ? -0.3 * from(p, by) : 0));
  }
  // What men put on a wall: what they shot, and what they work with. Alone they hang all of it; who shares a house with women has one thing up.
  const rough = whole && who.home < 0.38;
  if (whole && !rough && both && who.women !== undefined && q(110) < 0.75) {
    const l = ['antlers', 'toolwall', ...(who.sand ? [] : ['hides'])].filter(k => !W.hang?.includes(k));
    hang(pick(l, q(111)), q(112), p => (by ? -0.2 * from(p, by) : 0) - 0.1 * away(p));
  }
  if (rough && q(102) < 0.7) hang('antlers', q(103), p => 0.6 * warm(p));
  if (rough && !who.sand && !W.hang?.includes('hides') && q(104) < 0.45) hang('hides', q(105), p => 0.1 * away(p)); // prettier-ignore
  if (rough && !W.hang?.includes('toolwall') && q(106) < 0.55) hang('toolwall', q(107), p => -0.3 * away(p));
  // Whoever draws, or was given a drawing, hangs it where one sees it on coming in, or from the table.
  if (whole || does('eat') || (does('sleep') && !has('hall')))
    (who.pictures ?? []).forEach((_, n) => {
      const p = hang('picture', q(118, n), p => (table ? -0.35 * from(p, table) : 0.15 * away(p)));
      if (p) p.n = n;
    });
  // Children have their own corner of the wall, as high as they reach.
  if (who.kids && (whole || (does('toys') && room.use !== 'children'))) {
    hang('lowPegs', q(113), p => -0.5 * away(p));
    if (q(114) < 0.35 + 0.2 * who.kids) hang('drawings', q(115), p => 0.4 * away(p));
  }
  const cloth = round(
    clamp(
      who.means * 2.4 +
        old +
        (who.sand ? 1 : 0) -
        1.3 +
        q(65) * 1.3 +
        (0.8 + 2.6 * who.means) * (who.home - 0.5),
      0,
      4,
    ),
  );
  for (let i = 0; i < (whole ? cloth : does('cloth') ? (use.cloth ?? min(2, cloth)) : 0); i++)
    hang('hanging', q(66, i), p => 0.2 * away(p));
  if (who.home > 0.5 + 0.25 * q(108) && who.short < 0.7)
    for (const v of room.windows) {
      if (room.dressed?.has(v)) continue;
      const e = E.map(e => ({ e, t: (v.x - e.x) * e.ux + (v.z - e.z) * e.uz, far: abs((v.x - e.x) * e.ox + (v.z - e.z) * e.oz) })).filter(o => o.t > 0 && o.t < o.e.L).sort((a, b) => a.far - b.far)[0]; // prettier-ignore
      if (!e || e.far > 0.6) continue;
      const H = (v.tall ?? 0.75) + 0.16,
        y = min((v.sill ?? 0.95) + H - 0.06, room.high - 0.05);
      items.push({ kind: 'curtain', x: e.e.x + e.e.ux * e.t - e.e.ox * 0.08, z: e.e.z + e.e.uz * e.t - e.e.oz * 0.08, y, yaw: atan2(e.e.ox, e.e.oz), k: q(109), W: (v.wide ?? 0.6) + 0.1, H }); // prettier-ignore
    }
  // ---------------------------------------------------------------- under the roof: along the walls and over the fire, where no head goes
  const beam = min(room.high - 0.04, 2.35),
    list = !does('under')
      ? []
      : use.from
        ? use.from
        : [
            ...(W.from ?? []),
            ...habits.flatMap(k => HABITS[k].from ?? []),
            ...(q(70) < 0.45 ? ['herbs'] : []),
            ...(who.sand || q(159) < 0.5 ? [] : ['onions']),
            ...(who.means > 0.35 && who.season !== 1 && who.short < 0.4
              ? [['ham', 'sausages'], ['ham'], ['sausages'], []][floor(4 * q(147))]
              : []),
            ...(who.season >= 2 && !who.sand && q(71) < 0.6 ? ['apples'] : []),
            ...(q(72) < 0.4 ? ['pan'] : []),
            ...(q(73) < 0.3 ? ['basket'] : []),
            ...(who.faith && q(74) < 0.6 ? ['charm'] : []),
            ...(q(75) < 0.4 ? ['herbs'] : []),
            ...(who.home > 0.65 ? ['herbs'] : []),
          ],
    hung = [];
  if (beam > 1.75)
    for (const [i, what] of list.slice(0, round((1 - who.short * 0.7) * min(9, list.length))).entries())
      for (let j = 0; j < 24; j++) {
        const e = E[floor(hash(s + i * 7, j, 1995) * E.length)],
          t = 0.25 + (e.L - 0.5) * hash(s + i * 7, j, 1996),
          off = 0.24 + 0.3 * hash(s + i * 7, j, 1997),
          p = { x: e.x + e.ux * t - e.ox * off, z: e.z + e.uz * t - e.oz * off, yaw: atan2(e.ox, e.oz), y: beam, kind: 'hung', what, k: q(76, i) }; // prettier-ignore
        if (e.L < 0.6 || !inside(room.pts, p.x, p.z) || from(p, door) < 1.1) continue;
        if (room.windows.some(v => from(p, v) < 0.75) || hung.some(o => from(p, o) < 0.36)) continue;
        if (hearth && PIECES[hearth.kind]?.tall && from(p, hearth) < 1) continue;
        if (solid.some(o => PIECES[o.kind].tall && touch(o, { ...p, w: 0.3, d: 0.3 }))) continue;
        hung.push(p);
        items.push(p);
        break;
      }
  // Washing, across a corner: a shirt for everybody in the house.
  if (does('wash') && beam > 1.8 && who.heads > 1 && q(77) < 0.35 + 0.15 * who.kids + 0.35 * who.babes) {
    const sizes = [...Array(big).fill(1), ...Array(who.kids).fill(0.62), ...Array(who.babes).fill(0.4)];
    for (let j = 0; j < 20; j++) {
      const e = E[floor(q(78, j) * E.length)],
        L = min(e.L - 0.5, 0.5 + 0.42 * sizes.length, 2.4);
      if (L < 0.9) continue;
      const t = 0.25 + L / 2 + (e.L - 0.5 - L) * q(79, j),
        p = { x: e.x + e.ux * t - e.ox * 0.42, z: e.z + e.uz * t - e.oz * 0.42, yaw: atan2(e.ox, e.oz), w: L, d: 0.1 }; // prettier-ignore
      if (!fits(room.pts, p) || touch(p, { ...mat, d: 2.4 }) || hung.some(o => touch(p, { ...o, w: 0.3, d: 0.3 }, 0.05))) continue; // prettier-ignore
      if (solid.some(o => (PIECES[o.kind].tall || PIECES[o.kind].free) && touch(o, p, 0.1))) continue;
      items.push({ ...p, y: beam - 0.12, kind: 'washing', k: q(80), L, sizes });
      break;
    }
  }
  // ---------------------------------------------------------------- on the floor
  const lie = (n, kind, make, room1 = 0.12) => {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 12; j++) {
        const m = floor(hash(s + i * 13, j, make) * free.length),
          [x, z] = ways.at(m);
        if (!open[m] || touch({ ...mat, d: 1.5 }, { x, z, yaw: 0, w: 0.2, d: 0.2 })) continue;
        if (solid.some(o => touch(o, { x, z, yaw: 0, w: room1, d: room1 }, 0.05))) continue;
        items.push({ kind, x, z, yaw: q(make, i) * 6.28, k: q(make + 1, i), i });
        break;
      }
  };
  if (whole && who.means < 0.4 && !who.sand) items.push({ kind: 'rushes', x: table?.x ?? start[0], z: table?.z ?? start[1], yaw: q(81) * 6, k: q(82) }); // prettier-ignore
  if (table && table.kind !== 'trestle' && who.means + 0.6 * (who.home - 0.5) > 0.55 && table.kind !== 'lowTable') items.push({ kind: 'rug', x: table.x, z: table.z, yaw: table.yaw, k: q(83), W: 2.1, D: 1.5 }); // prettier-ignore
  if (by && who.means + 0.6 * (who.home - 0.5) > 0.4) {
    const p = { x: at(by, by.w / 2 + 0.45, -0.2)[0], z: at(by, by.w / 2 + 0.45, -0.2)[1], yaw: by.yaw + PI / 2, w: 1.2, d: 0.7 }; // prettier-ignore
    if (fits(room.pts, p) && !solid.some(o => touch(o, p)))
      items.push({ kind: 'rug', ...p, k: q(84), W: 1.1, D: 0.7 });
  }
  if (who.kids && does('toys')) lie(min(6, round(who.kids * (1.5 + 1.6 * (1 - who.neat)))), 'toy', 91);
  // what they have drawn: who.scraps says which there are ([n, …], as with who.pictures). One is on the wall, the rest is where it was finished.
  if (who.scraps?.length && (whole || does('toys'))) {
    const l = [...who.scraps],
      p = q(147) < 0.6 && hang('pinned', q(148), p => 0.3 * away(p));
    if (p) p.n = l.shift();
    const from = items.length;
    lie(l.length, 'scrap', 149, 0.2);
    items.slice(from).forEach((p, i) => (p.n = l[i]));
  }
  if (does('mess')) lie(max(0, round((1 - who.neat) * 5.5 - 1)), 'mess', 93);
  // shoes by the door, one pair for each who is at home in the evening
  const side = near.t + wide / 2 + 0.25 < D.L - 0.3 ? 1 : -1;
  for (let i = 0; i < min(4, does('shoes') ? who.heads - who.babes : 0); i++) {
    const t = near.t + side * (wide / 2 + 0.24 + i * 0.27),
      p = { x: D.x + D.ux * t - D.ox * 0.2, z: D.z + D.uz * t - D.oz * 0.2, yaw: atan2(D.ox, D.oz), w: 0.24, d: 0.28 }; // prettier-ignore
    if (t < 0.15 || t > D.L - 0.15 || solid.some(o => touch(o, p))) continue;
    items.push({ ...p, kind: 'shoes', k: q(95, i), s: i < big ? 1 : 0.65 });
  }
  const cut = who.kids && who.years > 2 ? who.kids : (who.before?.kids ?? 0); // nobody planes them off, whoever's they were
  if (cut && does('shoes')) {
    const t = near.t - side * (wide / 2 + 0.16);
    if (t > 0.05 && t < D.L - 0.05) items.push({ kind: 'heights', x: D.x + D.ux * t, z: D.z + D.uz * t, yaw: atan2(D.ox, D.oz), k: q(96), n: cut }); // prettier-ignore
  }
  // ---------------------------------------------------------------- on what stands about: a chest has a top, and tops fill up
  for (const p of [...solid]) {
    const y = PIECES[p.kind].top;
    if (!y || p.kind === 'altar') continue;
    const n = round(p.w * 2.2 * (0.35 + 0.5 * old + 0.3 * (1 - who.neat)));
    for (let i = 0; i < n; i++) {
      const [x, z] = at(p, ((i + 0.5) / n - 0.5) * p.w * 0.8, 0.03 - 0.08 * q(97, i)),
        u = hash(floor(p.k * 9999), i, 1999);
      const posy =
        who.season < 3 && who.home > 0.55 && i === 0 && hash(floor(p.k * 9999), 7, 2003) < who.home; // from the garden, or the wayside
      items.push({ kind: posy ? 'flowers' : u < 0.35 ? 'folded' : u < 0.8 ? 'treasure' : who.lit ? 'candle' : 'beaker', x, z, y, yaw: p.yaw + (u - 0.5), k: hash(floor(p.k * 9999), i, 2001) }); // prettier-ignore
    }
  }
  if (who.lost && !who.faith) {
    const p = solid.find(o => PIECES[o.kind].top);
    if (p) items.push({ kind: 'mourned', x: p.x, z: p.z, y: PIECES[p.kind].top, yaw: p.yaw, k: q(98) });
  }
  // Whoever cooks stands before the fire, where there is room for them once everything has its place.
  if (hearth && (whole || room.use === 'kitchen' || (room.use === 'hall' && !has('kitchen')))) {
    const P = PIECES[hearth.kind],
      l = (P.free ? [0, 1, 2, 3, 4, 5, 6, 7].map(i => i * (PI / 4)) : [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6]).flatMap(a => [[a, 0], [a, 0.15], [a, 0.3]]), // prettier-ignore
      out = (P.free ? hypot(hearth.w, hearth.d) / 2 - 0.05 : hearth.d / 2) + BODY;
    for (const [a, more] of l) {
      const r = out + more,
        [x, z] = at(hearth, P.free ? sin(a) * r : a, P.free ? -cos(a) * r : -r);
      if (!inside(room.pts, x, z) || !open[ways.cell(x, z)]) continue;
      spots.push({ act: 'cook', x, z, yaw: atan2(x - hearth.x, z - hearth.z) });
      break;
    }
  }
  // The way between two places in the room, round what stands there: [[x, z]…], or null. A seat or a bed is reached from the free floor beside it.
  const route = (a, b) => ways.route(open, a, b);
  // a seat somebody would have to climb over the table for is nobody's
  return { items, habits, spots: spots.filter(s => route(start, [s.x, s.z])), lamps, room, who, hearth, area: A, route, start }; // prettier-ignore
}

// ------------------------------------------------------------------ drawing it
const SMALL = {
  hung: (b, p) => M.HUNG[p.what](b, p.k),
  washing: (b, p, h) => M.washing(b, p.k, p.L, p.sizes, [5, 5, 14, ...h.dyes]),
  rushes: (b, p) => M.rushes(b, p.k, 2.2, 2.2),
  rug: (b, p, h) => (h.pomp > 0.2 ? R.carpet(b, p.k, p.W * 1.15, p.D * 1.15, cloths(h)) : M.rug(b, p.k, p.W, p.D, cloths(h))), // prettier-ignore
  runner: (b, p, h) => R.runner(b, p.k, p.L, [dye(h, 0), 0]),
  chandelier: (b, p, h) => R.chandelier(b, p.k, { drop: p.drop, R: p.R, lit: h.lit }),
  curtains: (b, p, h) => R.curtains(b, p.k, { W: p.W, H: p.H, dye: dye(h, 1), rich: h.pomp }),
  wainscot: (b, p) => R.wainscot(b, p.L, p.k, p.H),
  toy: (b, p) => M.toy(b, p.k),
  scrap: (b, p) => M.scrap(b, p.k),
  mess: (b, p) =>
    [M.folded, F.beaker, b => stick(b, [0, 0.02, 0], [0.4, 0.02, 0.1], 0.02), F.plate, (b, k) => M.shoes(b, k, 1, 0)][floor(p.k * 5)](b, p.k, 1), // prettier-ignore
  shoes: (b, p, h) => M.shoes(b, p.k, p.s, h.neat),
  curtain: (b, p, h) => M.curtain(b, p.k, p.W, p.H, dye(h, 1)),
  flowers: (b, p) => M.flowers(b, p.k),
  heights: (b, p, h) => M.heights(b, p.k, p.n ?? h.kids),
  folded: (b, p) => M.folded(b, p.k, 1 + floor(p.k * 4)),
  treasure: (b, p) => M.treasure(b, p.k),
  candle: (b, p) => F.candle(b, p.k),
  beaker: (b, p) => F.beaker(b, p.k),
  mourned: (b, p, h) => M.shrine(b, 'dead', p.k, h.lit),
};
export function furnish(b, { items, who, room }) {
  for (const p of items) {
    // Rushes and rugs would be drawn outside a crooked room: only what lies wholly in it.
    if (p.kind === 'rushes' && !fits(room.pts, { ...p, w: 2.5, d: 2.5 })) continue;
    if (p.kind === 'rug' && !fits(room.pts, { ...p, w: p.W, d: p.D })) continue;
    const o = put(b, p.x, p.y ?? 0, p.z, p.yaw);
    (PIECES[p.kind] ?? HANGS[p.kind] ?? { draw: (o, k, h, p) => SMALL[p.kind](o, p, h) }).draw(
      o,
      p.k,
      who,
      p,
    );
  }
}

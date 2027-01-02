// Where something could live, and what makes it so: lilies on still water, rocks in running water, flat stones in the sun, holes in dry banks at the
// wood's edge, hollow trunks. Each is where it is for a reason found in the ground itself, not by a throw of dice alone. HABITATS.md says what
// lives in which and why. This file only offers the places; who lives there is up to the animals:
//   near(kind, x, z, r) gives [{ id, kind, x, y, z, yaw, r, ... }], always the same ones for the same world. Up to some 150 m it is cheap.
// With no kind it gives all but whole marshes: ask fensNear in weald/js/shire.js for those.
// Whatever has a yaw looks along (-sin yaw, -cos yaw), as animals do.
//   pad     one lily pad, r wide; y is its top              reeds   standing water under half a metre, y its surface
//   bank    low mud beside still water, looking at it       bask    a flat stone in the sun: sun 0..1; water: whether it is at the water's edge
//   marsh   a whole marsh, y its water, with a pool over a metre deep in it: pool { x, z, r }
//   burrow  one hole, looking out of it; `warren` is the same for all that belong together
//   colony  one hole of a family of marmots on a mountain meadow, `warren` as for burrow
//   hollow  a hole in a dead trunk, y how high              glade   a clearing with cover round it
//   fallow  tall growth where something small lies hidden   stream  a rock in running water, y its top
//   pool    deep slow water at the head of a step in a brook, y its surface       fall    where it drops into the next, y the water above
//   log     a trunk lying over a brook, to be walked on, along its yaw's side      roots   an undercut bank with roots hanging in the water
//   nest    where a blackbird would build, y the top of the stool it stands on
//   copse   a worked wood, all of it (copsesNear in weald/js/shire.js)
// bask, bank and marsh have `warm`, 0..1: how near the desert is.
import { Things } from 'base/things.js';
import { KINDS, PADS, DOOR, SPAN } from 'base/goods.js';
import { hash, noise } from 'base/random.js';
import { high } from 'base/foliage.js';
import { brook, copse, copsesNear, fen, fensNear, mere, tide } from 'weald/js/shire.js';
import { belt, HILLS } from 'valley/js/grows.js';
import { shares, ERG, ASHLAR, WEALD, VERDURE, LAKE } from './lands.js';
import { sample, out, water } from './map.js';
import { loneNear } from './lone.js';
import { pool } from './oasis.js';
import { held } from './beavers/pond.js';

const CELL = 22, // as things.js has it
  FIVE = 5, // so many cells to a side of what is looked for more widely: warrens, hollow trees, glades
  WIDE = CELL * FIVE,
  MESH = ['lilies', 'lilies in flower', 'slab', 'boulder1', 'boulder2', 'cobble', 'snag1', 'snag2', 'hollow', 'hole', 'stool', 'poles', 'over', 'roots'], // prettier-ignore
  TOP = { slab: 0.35, boulder1: 0.44, boulder2: 0.28, cobble: 0.15 };
const deep = (x, z) => water(x, z) - sample(x, z);
// Does the water stand still here? Anything else that is wet runs.
export function still(x, z) {
  if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 45) return true;
  const m = mere(x, z);
  if (m.m && m.e < m.m.r + 12) return true;
  const f = fen(x, z);
  return (!!f.f && f.e < f.f.r + 4) || pool(x, z) > -1e6 || held(x, z) !== null;
}
// How near the sand is: 1 at the desert's edge, 0 from some three kilometres on.
const warmth = new Map();
export function warm(x, z) {
  const i = Math.round(x / 400),
    j = Math.round(z / 400),
    key = i + ',' + j;
  let v = warmth.get(key);
  if (v !== undefined) return v;
  if (warmth.size > 3000) warmth.clear();
  v = 0;
  for (const d of [0, 500, 1000, 1500, 2000, 2500, 3000]) {
    for (let a = 0; a < 12 && !v; a++) {
      const w = shares(i * 400 + Math.cos(a * 0.5236) * d, j * 400 + Math.sin(a * 0.5236) * d);
      if (w[ERG] + w[ASHLAR] > 0.5) v = 1 - d / 3500;
    }
    if (v) break;
  }
  warmth.set(key, v);
  return v;
}
// The slope: [how much it rises towards +x, towards +z].
const lie = (x, z, e = 1.2) => [
  (sample(x + e, z) - sample(x - e, z)) / e / 2,
  (sample(x, z + e) - sample(x, z - e)) / e / 2,
];

class Places extends Things {
  constructor(stage, mat, o) {
    super(
      stage,
      mat,
      {},
      { kinds: Object.fromEntries(MESH.map(k => [k, KINDS[k]])), sample, choose: () => null },
    );
    this.o = o;
    this.found = new Map(); // what each cell offers
    this.regions = new Map();
    this.green = true; // lilies die down to their roots when the cold comes
  }
  afresh(green) {
    this.green = green;
    this.cells.clear();
    this.found.clear();
  }
  spots(i, j) {
    this.cell(i, j);
    return this.found.get(i + ',' + j) ?? [];
  }
  cell(i, j) {
    const key = i + ',' + j;
    let c = this.cells.get(key);
    if (c) return c;
    if (this.cells.size > 6000) {
      this.cells.clear();
      this.found.clear();
    }
    const it = { key, n: 0, c: [], f: [] };
    this.cells.set(key, (c = it.c));
    this.found.set(key, it.f);
    const X = (i + 0.5) * CELL,
      Z = (j + 0.5) * CELL;
    if (!this.o.busy(X, Z)) this.#small(it, i, j, X, Z);
    for (const p of this.#region(Math.floor(i / FIVE), Math.floor(j / FIVE)))
      if (Math.floor(p.x / CELL) === i && Math.floor(p.z / CELL) === j) {
        if (p.mesh) this.#put(it, p.mesh, p.x, p.y, p.z, p.yaw, p.slope);
        if (p.kind) it.f.push(this.#spot(p));
      }
    return c;
  }
  #put(it, kind, x, y, z, yaw, slope = [0, 0]) {
    it.c.push({
      id: `home ${it.key}:${it.n++}`,
      kind,
      x,
      y,
      z,
      yaw,
      slope,
      far: !!KINDS[kind].far,
      d: { x, y, z, yaw },
    });
  }
  #spot({ mesh, slope, up = 0, ...p }) {
    void [mesh, slope];
    return { ...p, y: p.y + up };
  }
  #offer(it, kind, x, y, z, more) {
    it.f.push({ id: `${kind} ${it.key}:${it.f.length}`, kind, x, y, z, yaw: 0, r: 1, ...more });
  }
  // What belongs to a few metres of ground: in the water, at its edge, and on open ground.
  #small(it, i, j, X, Z) {
    const h = (k, q) => hash(i * 11 + k, j, 1600 + q),
      free = (x, z, d) => it.c.every(o => Math.hypot(o.x - x, o.z - z) > d),
      w = shares(X, Z),
      sand = w[ERG] + w[ASHLAR],
      wet = [[0, 0], [-9, -9], [9, -9], [9, 9], [-9, 9]].some(([a, b]) => water(X + a, Z + b) > -1e6); // prettier-ignore
    let reeds = false,
      bank = false;
    if (wet)
      for (let k = 0; k < 14; k++) {
        const x = (i + h(k, 0)) * CELL,
          z = (j + h(k, 1)) * CELL,
          level = water(x, z);
        if (level < -1e6) continue;
        const d = level - sample(x, z),
          calm = still(x, z);
        if (d < 0.04) continue;
        if (!calm) {
          // a river or a brook wide enough to be hit upon: rocks where it is shallow
          if (d < 0.75 && k < 5 && free(x, z, 2)) this.#stone(it, x, z, level, h(k, 2), h(k, 3));
          continue;
        }
        // Lilies root in the mud and reach up: not in the shallowest, not in the deep, in drifts, and out of the shade.
        if (this.green && d > 0.3 && d < 2 && noise(x / 15, z / 15, 1611) > -0.05 && free(x, z, 3.4)) {
          // room for all of its leaves
          if (
            [0, 1, 2, 3, 4, 5, 6, 7].some(
              a => deep(x + 2.7 * Math.cos(a * 0.785), z + 2.7 * Math.sin(a * 0.785)) < 0.08,
            )
          )
            continue;
          const yaw = h(k, 4) * 6.283,
            c = Math.cos(yaw),
            s = Math.sin(yaw);
          this.#put(it, h(k, 5) < 0.4 ? 'lilies in flower' : 'lilies', x, level, z, yaw);
          for (const p of PADS)
            this.#offer(it, 'pad', x + p.x * c + p.z * s, level + 0.03, z - p.x * s + p.z * c, { r: p.r });
        } else if (d < 0.5) {
          if (!reeds) {
            reeds = true;
            this.#offer(it, 'reeds', x, level, z, { r: 4 });
          }
          const f = fen(x, z);
          if (f.f && !f.f.short && f.e < f.f.r && h(k, 6) < 0.11 && free(x, z, 5))
            // drowned when the water rose
            this.#put(it, h(k, 7) < 0.6 ? 'snag1' : 'snag2', x, level - d, z, h(k, 8) * 6.283);
        }
      }
    // brooks are narrow: go to the nearest bit of one instead of hoping to hit it
    if (w[WEALD] > 0.99) this.#brook(it, i, j, h, free);
    if (w[WEALD] > 0.99)
      for (let k = 0; k < 12; k++) {
        const b = { ...brook((i + h(k, 20)) * CELL, (j + h(k, 21)) * CELL) };
        if (b.d > 14 || b.w < 0.8 || (!b.fall && noise(b.x / 31, b.z / 31, 1612) < -0.2)) continue;
        const a = h(k, 22) * 6.283,
          q = b.w * (0.15 + 1.1 * h(k, 23)),
          x = b.x + Math.cos(a) * q,
          z = b.z + Math.sin(a) * q;
        if (
          Math.floor(x / CELL) !== i ||
          Math.floor(z / CELL) !== j ||
          still(x, z) ||
          !free(x, z, 1.3) ||
          this.o.road(x, z) < 3.5
        )
          // prettier-ignore
          continue;
        this.#stone(it, x, z, b.level, h(k, 24), h(k, 25), b.w);
      }
    if (w[WEALD] > 0.99) this.#cut(it, i, j, h, free);
    const at = wet || Math.hypot(X - LAKE.x, Z - LAKE.z) < LAKE.r + 60;
    for (let k = 0; k < (at ? 8 : 1); k++) {
      const x = (i + h(k, 30)) * CELL,
        z = (j + h(k, 31)) * CELL,
        y = sample(x, z),
        { hue, rock } = out;
      if (deep(x, z) > -0.04 || this.o.road(x, z) < 6 || loneNear(x, z, 12).length) continue;
      let to = null; // the way to still water, if it is a few steps off
      if (at && !bank)
        for (let a = 0; a < 8 && !to; a++) {
          const e = a * 0.785,
            u = x - Math.sin(e) * 5,
            v = z - Math.cos(e) * 5,
            l = water(u, v);
          if (l > sample(u, v) + 0.06 && still(u, v) && y - l < 0.6) to = { yaw: e, l };
        }
      const [gx, gz] = lie(x, z),
        steep = Math.hypot(gx, gz),
        // open sky, and ground that leans towards the midday sun (+z, see sky.js)
        sun = Math.max(0, Math.min(1, (sand > 0.5 ? 1 : 1 - 1.6 * Math.max(0, hue)) * (0.85 - 1.2 * gz)));
      if (to) {
        bank = true;
        if (steep < 0.4) this.#offer(it, 'bank', x, y, z, { yaw: to.yaw, r: 2.5, sun, warm: warm(x, z) });
        if (sun > 0.55 && steep < 0.35 && rock > -0.12 && rock < 0.1 && h(k, 33) < 0.55 && free(x, z, 3)) this.#slab(it, x, y, z, h(k, 34), [gx, gz], sun, true); // prettier-ignore
      } else if (
        k === 0 &&
        sun > 0.6 &&
        steep < 0.35 &&
        rock < 0.2 &&
        rock > -0.05 &&
        h(k, 33) < 0.05 + 0.12 * Math.max(0, sun - 0.8) + 0.03 * (sand > 0.5)
      )
        // prettier-ignore
        this.#slab(it, x, y, z, h(k, 34), [gx, gz], sun, false);
    }
  }
  // Along a brook: the pools and falls it is made of, a trunk that came down across it, roots where it has eaten into its bank.
  #brook(it, i, j, h, free) {
    const inside = (x, z) => Math.floor(x / CELL) === i && Math.floor(z / CELL) === j;
    let pool = false,
      fall = false,
      log = false;
    for (let k = 0; k < 10; k++) {
      const x0 = (i + h(k, 40)) * CELL,
        z0 = (j + h(k, 41)) * CELL,
        b = { ...brook(x0, z0) };
      if (b.d > 16 || b.d < 0.3 || b.w < 0.8 || !inside(b.x, b.z) || still(b.x, b.z)) continue;
      if (this.o.road(b.x, b.z) < 9 || loneNear(b.x, b.z, 14).length) continue;
      if (b.pool > 0.7 && !pool) {
        pool = true;
        this.#offer(it, 'pool', b.x, b.level, b.z, { r: b.w });
      }
      if (b.fall > 0.4 && !fall) {
        fall = true;
        this.#offer(it, 'fall', b.x, b.level, b.z, { r: b.w });
      }
      const far = Math.hypot(x0 - b.x, z0 - b.z),
        ax = (x0 - b.x) / far, // straight across, towards this side
        az = (z0 - b.z) / far;
      if (brook(b.x, b.z).d > 0.6) continue; // seen from so far that this is not its middle after all
      if (!log && b.w > 1.1 && b.w < 3 && h(0, 42) < 0.16 && free(b.x, b.z, 3)) {
        // both ends have to lie on the ground, and at one height, or it is no way over
        const [p, q] = [-1, 1].map(s => sample(b.x + ax * s * (SPAN - 0.8), b.z + az * s * (SPAN - 0.8))),
          y = (p + q) / 2 + 0.12;
        if (Math.abs(p - q) < 0.4 && y > b.level + 0.45 && y < b.level + 1.7) {
          log = true;
          const yaw = Math.atan2(-az, ax);
          this.#put(it, 'over', b.x, y, b.z, yaw);
          this.#offer(it, 'log', b.x, y + 0.3, b.z, { yaw, r: SPAN });
        }
      } else if (b.cut > 0.8 && b.pool > 0.1 && h(k, 43) < 0.5) {
        const x = b.x + ax * (b.w + 0.2),
          z = b.z + az * (b.w + 0.2);
        if (!inside(x, z) || !free(x, z, 3.5)) continue;
        const yaw = Math.atan2(ax, az);
        this.#put(it, 'roots', x, b.level, z, yaw);
        this.#offer(it, 'roots', x, b.level, z, { yaw, r: 1.2 });
      }
    }
  }
  // Where a worked wood was cut last: the stools, and poles waiting for the cart.
  #cut(it, i, j, h, free) {
    let nest = false;
    for (let k = 0; k < 16; k++) {
      const x = (i + h(k, 50)) * CELL,
        z = (j + h(k, 51)) * CELL,
        { c, e, part, open } = copse(x, z);
      if (!c) return;
      if (part || e > c.r - 3.5 || open || !free(x, z, 2.6)) continue;
      const y = sample(x, z),
        slope = lie(x, z);
      if (h(k, 52) < 0.09 && Math.hypot(...slope) < 0.2)
        this.#put(it, 'poles', x, y, z, h(k, 53) * 6.283, slope);
      else {
        this.#put(it, 'stool', x, y, z, h(k, 53) * 6.283, slope);
        if (!nest && h(k, 54) < 0.12)
          this.#offer(it, 'nest', x, y + 0.275, z, { yaw: h(k, 53) * 6.283, r: 0.3 });
        nest ||= h(k, 54) < 0.12;
      }
    }
  }
  #slab(it, x, y, z, k, slope, sun, wet) {
    this.#put(it, 'slab', x, y, z, k * 6.283, slope);
    this.#offer(it, 'bask', x, y + TOP.slab, z, {
      yaw: k * 6.283,
      r: 0.75,
      sun,
      water: wet,
      sand: (w => w[ERG] + w[ASHLAR])(shares(x, z)),
      warm: warm(x, z),
    });
  }
  // A rock in running water stands with its head out: the deeper the water the larger it has to be.
  #stone(it, x, z, level, k, turn, wide = 9) {
    const d = level - sample(x, z);
    if (d > 0.8) return;
    const kind = d < 0.12 ? 'cobble' : wide > 1.8 && k < 0.35 ? 'boulder1' : k < 0.75 ? 'boulder2' : 'cobble',
      y = level - d - (kind === 'cobble' ? 0.02 : 0.12);
    this.#put(it, kind, x, y, z, turn * 6.283);
    if (y + TOP[kind] > level + 0.05)
      this.#offer(it, 'stream', x, y + TOP[kind], z, { r: TOP[kind], yaw: turn * 6.283 });
  }
  // What is looked for over a wider piece of country, in ground where it would really be.
  #region(I, J) {
    const key = I + ',' + J;
    let l = this.regions.get(key);
    if (l) return l;
    if (this.regions.size > 800) this.regions.clear();
    this.regions.set(key, (l = []));
    const h = (k, q) => hash(I * 17 + k, J, 1630 + q),
      { road, busy } = this.o,
      w = shares((I + 0.5) * WIDE, (J + 0.5) * WIDE);
    if (w[ERG] + w[ASHLAR] > 0.6) return l;
    const look = (q, n, fit) => {
      for (let k = 0; k < n; k++) {
        const x = (I + 0.17 + 0.66 * h(k, q)) * WIDE,
          z = (J + 0.17 + 0.66 * h(k, q + 1)) * WIDE,
          y = sample(x, z),
          { hue, rock } = out;
        if (Math.abs(rock) > 0.05 || !fit(x, y, z, hue)) continue;
        if (road(x, z) > 13 && water(x, z) < -1e6 && !busy(x, z) && !loneNear(x, z, 30).length)
          return { x, y, z, hue, k };
      }
    };
    // Rabbits want earth that is dry and slopes, so that holes drain, with grass on one side and cover on the other.
    if (h(0, 0) < 0.55) {
      const s = look(2, 12, (x, y, z, hue) => {
        if (hue < 0.06 || hue > 0.6 || brook(x, z).d < 24) return false;
        const g = Math.hypot(...lie(x, z, 4));
        return g > 0.09 && g < 0.5;
      });
      if (s) {
        const n = 4 + Math.floor(7 * h(1, 0)),
          holes = [];
        for (let k = 0; k < 40 && holes.length < n; k++) {
          const a = k * 2.4 + h(2, 0) * 6,
            d = 2 + 13 * h(k, 4),
            x = s.x + Math.cos(a) * d,
            z = s.z + Math.sin(a) * d,
            y = sample(x, z),
            [gx, gz] = lie(x, z, 1);
          if (Math.abs(out.rock) > 0.05 || out.hue > 0.75 || Math.hypot(gx, gz) < 0.05) continue;
          if (holes.some(o => Math.hypot(o.x - x, o.z - z) < 2.4) || road(x, z) < 9) continue;
          holes.push({ id: `burrow ${key}:${k}`, kind: 'burrow', mesh: 'hole', warren: 'warren ' + key, x, y, z, yaw: Math.atan2(gx, gz), slope: [gx, gz], r: 0.15 }); // prettier-ignore
        }
        if (holes.length > 2) l.push(...holes);
      }
    }
    // Marmots want deep earth on an open slope above the last trees, with a view all round.
    if (w[VERDURE] > 0.95 && h(0, 2) < 0.8) {
      const level = (x, z) => Math.hypot(...lie(x, z, 3)),
        s = look(14, 16, (x, y, z, hue) => {
          if (y < HILLS || hue > 0.1 || level(x, z) > 0.42) return false;
          const b = belt(x, z, y);
          return b > 2.9 && b < 4.5;
        });
      const set = [];
      if (s)
        for (let k = 0, n = 0; k < 30 && n < 5; k++) {
          const a = k * 2.4 + h(2, 5) * 6,
            d = 1 + 13 * h(k, 16),
            x = s.x + Math.cos(a) * d,
            z = s.z + Math.sin(a) * d,
            y = sample(x, z),
            [gx, gz] = lie(x, z, 1);
          if (Math.abs(out.rock) > 0.08 || Math.hypot(gx, gz) > 0.6) continue;
          if (set.some(o => Math.hypot(o.x - x, o.z - z) < 4)) continue;
          set.push({ id: `colony ${key}:${n++}`, kind: 'colony', mesh: 'hole', warren: 'marmots ' + key, x, y, z, yaw: Math.atan2(gx, gz), slope: [gx, gz], r: 0.2 }); // prettier-ignore
        }
      if (set.length > 2) l.push(...set);
    }
    // Hollow trunks: old wood, where one of the great ones died standing.
    if (h(0, 1) < 0.6) {
      const s = look(6, 6, (x, y, z, hue) => hue > 0.62 && Math.hypot(...lie(x, z)) < 0.3);
      if (s) {
        const yaw = h(3, 0) * 6.283,
          r = 0.45;
        l.push({ id: 'hollow ' + key, kind: 'hollow', mesh: 'hollow', x: s.x, y: s.y, z: s.z, yaw, up: DOOR, r: 0.1, out: r }); // prettier-ignore
      }
    }
    const open = look(8, 8, (x, y, z, hue) => {
      if (hue > 0.3 || hue < 0) return false;
      const round = [0, 1, 2, 3, 4, 5].map(a => (sample(x + Math.cos(a * 1.047) * 32, z + Math.sin(a * 1.047) * 32), out.hue)); // prettier-ignore
      return round.filter(v => v > 0.4).length > 2;
    });
    if (open) l.push({ id: 'glade ' + key, kind: 'glade', x: open.x, y: open.y, z: open.z, yaw: 0, r: 18 });
    const lay = look(10, 6, (x, y, z, hue) => hue > 0.15 && hue < 0.7);
    if (lay)
      l.push({
        id: 'fallow ' + key,
        kind: 'fallow',
        x: lay.x,
        y: lay.y,
        z: lay.z,
        yaw: h(4, 0) * 6.283,
        r: 2,
      });
    return l;
  }
}

export class Habitats {
  // o: { road(x, z), busy(x, z): whether people have the place }
  constructor(stage, mat, o) {
    this.things = new Places(stage, mat, o);
    this.year = o.year; // () => 0..1, the time of year; without it marshes stay as they are and lilies green
  }
  near(kind, x, z, r) {
    if (kind === 'marsh')
      return fensNear(x, z, r).map(f => ({ id: f.id, kind, x: f.x, y: f.y + tide.y, z: f.z, yaw: 0, r: f.r, pool: f.pools[0], warm: warm(f.x, f.z) })); // prettier-ignore
    if (kind === 'copse')
      return copsesNear(x, z, r).map(c => ({
        id: c.id,
        kind,
        x: c.x,
        y: sample(c.x, c.z),
        z: c.z,
        yaw: 0,
        r: c.r,
      }));
    const l = [];
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++)
        for (const s of this.things.spots(i, j))
          if ((!kind || s.kind === kind) && Math.hypot(s.x - x, s.z - z) < r) l.push(s);
    return l;
  }
  around(x, z, r) {
    return this.things.around(x, z, r);
  }
  // The water in the marshes goes up and down with the year, a few centimetres at a time, and all that stands in it is looked for again.
  #turn() {
    const u = this.year(),
      y = Math.round(high(u) * 25) / 25,
      green = u < 0.7;
    if (y === tide.y && green === this.things.green) return false;
    tide.y = y;
    this.things.afresh(green);
    return true;
  }
  update(all) {
    if (this.year && this.#turn()) all = true;
    this.things.update(all);
  }
}

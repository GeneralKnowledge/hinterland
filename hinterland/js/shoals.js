// The fish one can see in Hinterland's water, and the salmon in autumn. How they swim is base/shoals.js, the way up a river base/run.js; here is where they are.
// The lake has the shoals of life/fish.js, the same that a line or a net finds, and small fry along its shore. The meres, marsh pools, the slow pools of the brooks
// and the valley's river have what would live there. All of it follows from the place and the day; only what was taken out of a brook today is remembered.
import { Shoals } from 'base/shoals.js';
import { Run } from 'base/run.js';
import { hash, smooth, noise } from 'base/random.js';
import { TOUCH } from 'base/stage.js';
import { YEAR } from 'base/season.js';
import { meresNear } from 'weald/js/shire.js';
import { FALLS, river, half, level as stands } from 'valley/js/land.js';
import { shoals as lakes, stocked } from './life/fish.js';
import { middle, downstream } from './downstream.js';
import { shares, LAKE, VERDURE } from './lands.js';
import { sample, water } from './map.js';
import { schools } from './beavers/pond.js';

const { hypot, floor, round, sin, cos, max, min } = Math,
  depth = (x, z) => water(x, z) - sample(x, z),
  h = (p, q) => hash(round(p.x), round(p.z), 2830 + q),
  // what lives in which water, and how much of all there is: [kind, share]. A place takes the first its own number falls on.
  LIVE = {
    mere: [['roach', 0.28], ['minnow', 0.18], ['perch', 0.16], ['bream', 0.16], ['pike', 0.12], ['eel', 0.1]], // prettier-ignore
    marsh: [
      ['roach', 0.4],
      ['minnow', 0.3],
      ['pike', 0.15],
      ['perch', 0.15],
      ['eel', 0.25],
    ],
    // a beaver pond is a brook that has come to rest: trout and minnows were there before, the others come up into it
    beavers: [['trout', 0.28], ['roach', 0.28], ['minnow', 0.18], ['perch', 0.18], ['pike', 0.08]], // prettier-ignore
    pool: [
      ['trout', 0.55],
      ['minnow', 0.45],
    ],
    river: [
      ['trout', 0.42],
      ['minnow', 0.24],
      ['roach', 0.2],
      ['perch', 0.14],
      ['eel', 0.14],
    ],
  },
  pick = (l, u) => (l.find(([, v]) => (u -= v) < 0) ?? l[0])[0],
  FALL = FALLS.at(-1)[0]; // the lowest of the river's falls: they come up from the lake as far as that, and no further
// How many salmon are on their way on a day: from the first rains of autumn until winter, a few days strong and a few days weak, and always more after rain.
export function salmon(date, rain = 0) {
  const u = (date % YEAR) / YEAR,
    season = smooth(0.49, 0.55, u) * smooth(0.76, 0.7, u);
  return season * min(1, 0.68 + 0.3 * noise(date / 2.7, 3, 2839) + 0.5 * rain);
}

export class Fishes extends Shoals {
  constructor(g) {
    const ring = (x, z, size) => g.life?.now?.water?.ring?.(x, z, size);
    super(
      g.edge.stage,
      { level: water, h: sample, schools: (x, z, r) => this.#where(x, z, r) },
      { share: TOUCH ? 0.6 : 1, most: TOUCH ? 90 : 190, reach: TOUCH ? 28 : 36, ring, dark: () => smooth(0.02, -0.12, g.sky.sun.y) }, // prettier-ignore
    );
    this.g = g;
    this.known = new Map();
    this.run = new Run(this, {
      ring: (x, z, size) => ring(x, z, size),
      strong: () => salmon(g.date(), g.air?.rain ?? 0),
      falls: (x, z, r) => this.falls(x, z, r),
      slap: (b, loud) => {
        const { eye } = g.stage,
          d = hypot(b.x - eye.x, b.z - eye.z);
        if (d < 60) g.sound.slap((0.5 * loud) / (1 + d / 9), sin(Math.atan2(b.x - eye.x, eye.z - b.z) + eye.yaw) * 0.7); // prettier-ignore
      },
    });
  }
  // The shoals of the lake now, [{ kind, x, z }]: what a fisherman and a heron go by.
  lake() {
    const day = this.g.date();
    if (this.lakeAt === floor(day * 200)) return this.lakes;
    this.lakeAt = floor(day * 200);
    const stock = this.g.life?.now?.s?.lake ?? (this.stock ??= stocked());
    return (this.lakes = lakes(LAKE, stock, day, (x, z) => depth(x, z) > 0.6));
  }
  // The shoals within r of a place, [{ kind, x, z }], the nearest first: for whoever has a hook.
  homes(x, z, r) {
    return this.#where(x, z, r);
  }
  #where(x, z, r) {
    const near = p => hypot(p.x - x, p.z - z) < r + (p.r ?? 4),
      l = [];
    if (hypot(LAKE.x - x, LAKE.z - z) < LAKE.r + 60 + r) {
      this.lake().forEach((q, i) => l.push({ ...q, id: `lake ${q.kind} ${i}` }));
      l.push(...this.#shore({ ...LAKE, id: 'lake' }));
    }
    for (const m of meresNear(x, z, r)) l.push(...this.#shore(m));
    for (const m of this.g.habitats?.near('marsh', x, z, r) ?? [])
      if (m.pool) l.push(this.#lives('marsh', m.id, m.pool.x, m.pool.z, m.pool.r));
    for (const p of schools(x, z, r)) l.push({ id: 'fish ' + p.id, kind: p.fry ? 'minnow' : pick(LIVE.beavers, h(p, 1)), x: p.x, z: p.z, r: p.r }); // prettier-ignore
    for (const p of this.g.habitats?.near('pool', x, z, r) ?? []) if (p.r > 1.1) l.push(this.#lives('pool', p.id, p.x, p.z, min(3, p.r), true)); // prettier-ignore
    if (shares(x, z)[VERDURE] > 0.5)
      // the river, a stretch at a time: now towards one bank, now towards the other
      for (let k = Math.ceil((z - r) / 17); k <= (z + r) / 17; k++) {
        const Z = k * 17,
          u = (hash(k, 1, 2850) - 0.5) * 1.3 * half(Z);
        if (hash(k, 2, 2850) < 0.75) l.push(this.#lives('river', 'river ' + k, river(Z) + u, Z, 3, true));
      }
    return l.filter(p => p && near(p)).sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z));
  }
  // Whoever lives in one piece of water: always the same.
  #lives(what, id, x, z, r, runs = false) {
    let q = this.known.get(id);
    if (q !== undefined) return q;
    if (this.known.size > 900) this.known.clear();
    const p = { x, z };
    q = null;
    if (depth(x, z) > 0.3) {
      q = { id: 'fish ' + id, kind: pick(LIVE[what], h(p, 1)), x, z, r };
      if (runs) {
        // in a brook there is room for few
        if (what === 'pool') q.n = q.kind === 'trout' ? 1 + floor(2 * h(p, 2)) : 8 + floor(14 * h(p, 2));
        const a = what === 'river' ? Math.PI + Math.atan2(river(z + 4) - river(z - 4), 8) * 1 : null;
        if (a === null) {
          const d = downstream(x, z);
          q.flow = { x: sin(d), z: cos(d) };
        } else q.flow = { x: river(z + 1) - river(z), z: 1 };
      }
    }
    this.known.set(id, q);
    return q;
  }
  // Along the shore of a lake or a mere, where it gets deep.
  #shore(m) {
    const key = 'shore ' + m.id;
    let l = this.known.get(key);
    if (l) return l;
    l = [];
    const n = max(5, round((6.28 * m.r) / 34));
    for (let i = 0; i < n; i++) {
      const a = 6.283 * ((i + 0.7 * h(m, i)) / n),
        want = i % 2 ? 0.38 : i % 4 ? 0.85 : 2.1; // small fry in the shallows, others in the bays, and some out where the weed stands
      for (let d = m.r * 1.9; d > m.r * 0.3; d -= 0.7) {
        const [x, z] = [m.x + sin(a) * d, m.z + cos(a) * d];
        if (depth(x, z) < want) continue;
        l.push({ id: `${key} ${i}`, kind: i % 2 ? 'minnow' : pick(LIVE.mere, h({ x, z }, 3)), x, z, r: i % 2 ? 2.5 : 5 }); // prettier-ignore
        break;
      }
    }
    this.known.set(key, l);
    return l;
  }
  // The falls near there that salmon go up: steps in a brook that has water enough, and the lowest fall of the valley's river, where they try and never get up.
  falls(x, z, r) {
    const l = [];
    for (const f of this.g.habitats?.near('fall', x, z, r) ?? []) {
      let q = this.known.get('up ' + f.id);
      if (q === undefined) this.known.set('up ' + f.id, (q = this.#way(f)));
      if (q) l.push(q);
    }
    if (hypot(river(FALL) - x, FALL - z) < r + 12) l.push(this.#foot());
    return l;
  }
  // The middle of the brook past a fall, from 16 m below to 12 m above, a point for each metre; null where it is not a fall one would leap.
  #way(f) {
    const go = (up, n) => {
      let p = middle(f.x, f.z),
        a = downstream(p.x, p.z) + (up ? Math.PI : 0);
      const l = [];
      for (let i = 0; i < n; i++) {
        const q = middle(p.x + sin(a) * 1, p.z + cos(a) * 1);
        if (!(q.d < 1e9) || q.w < 0.9) break;
        const d = hypot(q.x - p.x, q.z - p.z);
        if (d < 0.2) break;
        a = Math.atan2(q.x - p.x, q.z - p.z);
        p = q;
        l.push({ x: p.x, z: p.z, y: p.level });
      }
      return l;
    };
    const low = go(false, 16),
      high = go(true, 12),
      way = [...low.reverse(), { x: f.x, z: f.z, y: f.y }, ...high];
    if (low.length < 7 || high.length < 4) return null;
    let at = 1,
      most = 0;
    for (let i = 2; i < way.length - 2; i++) {
      const d = way[i + 1].y - way[i - 1].y;
      if (d > most) [most, at] = [d, i];
    }
    if (most < 0.28 || at < 5) return null;
    return { id: f.id, way, at, half: min(2, f.r * 0.6), many: 0.5 + 0.5 * h(f, 7) };
  }
  #foot() {
    return (this.great ??= (() => {
      const way = [];
      for (let z = FALL + 34; z > FALL - 6; z--) way.push({ x: river(z), z, y: stands(z, 0) });
      const at = way.findIndex(p => p.y > stands(FALL + 5, 0) + 0.8);
      return { id: 'the river', way, at, half: half(FALL + 6) * 0.35, many: 1.7 };
    })());
  }
  // ---- for whoever else has to do with fish: see base/run.js and base/shoals.js
  runs(x, z, r) {
    return this.falls(x, z, r).length && salmon(this.g.date()) > 0.05
      ? this.falls(x, z, r).map(q => ({ id: q.id, ...q.way[q.at], yaw: Math.atan2(q.way[q.at - 1].x - q.way[q.at + 1].x, q.way[q.at - 1].z - q.way[q.at + 1].z), deep: depth(q.way[q.at - 2].x, q.way[q.at - 2].z) })) // prettier-ignore
      : [];
  }
  leap(at) {
    return this.run.leap(at.id ?? at);
  }
  step(dt, v) {
    const { st } = this.g,
      others = (this.g.herons?.list ?? []).filter(f => f.at && f.birds[0].down).map(f => ({ x: f.birds[0].x, z: f.birds[0].z, r: 1 })); // prettier-ignore
    this.run.update(dt, st, v, others);
    this.update(dt, st, v, others);
  }
}

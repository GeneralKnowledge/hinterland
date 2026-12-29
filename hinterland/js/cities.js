// The two great cities as they lie on the ground: their plan (base/townplan.js), what fills it (base/townfill.js), how high every place in them is,
// and the ways through them as one net. map.js founds them, because it knows the land; everybody else asks here where something is:
// cities.meridian.place('armoury'). Everything is in metres from the middle of a city, x to the east and z to the south.
import { lerp, smooth } from 'base/random.js';
import { TownPlan, along, beside, long } from 'base/townplan.js';
import { TownFill, halfOf } from 'base/townfill.js';
import { takeIn } from 'base/district.js';
import { linesOf, standing } from './wall.js';

const { min, max, hypot, floor, round, abs, sin, cos } = Math,
  STEP = 3, // metres between two heights
  EDGE = 348, // as far as the plan has a say in how the ground lies
  WIDE = 402, // as far as its heights are known, for the ground before a wall that was moved out
  SEED = 7,
  // The sand has a river bed that is dry all year but for a day or two.
  // In the forest they built a cathedral, with a square before its door (minster.js).
  KNOWN = {
    meridian: { water: 'river', dry: true },
    hartholm: { water: 'brook', sizes: { church: [21, 48] } },
  };
export const cities = {};

export class Site {
  // land(x, z): how high the country is there, on the map, without the city. roads: the directions other places lie in
  constructor(at, land, roads) {
    this.id = at.id;
    this.at = at;
    // the country round it, carried inwards: whatever hump lay in the middle is not known any more
    const ring = [];
    for (let x = -340; x <= 340; x += 20)
      for (let z = -340; z <= 340; z += 20) {
        const r = hypot(x, z);
        if (r > 250 && r < 340) ring.push([x, z, land(at.x + x, at.z + z)]);
      }
    const mean = ring.reduce((s, p) => s + p[2], 0) / ring.length;
    at.y = mean;
    const grid = new Map(),
      far = (x, z) => {
        const k = round(x / 12) * 4096 + round(z / 12);
        let v = grid.get(k);
        if (v === undefined) {
          const X = round(x / 12) * 12,
            Z = round(z / 12) * 12;
          let s = 0,
            w = 0;
          for (const p of ring) {
            const k = 1 / ((p[0] - X) ** 2 + (p[1] - Z) ** 2 + 400) ** 1.2;
            s += k * (p[2] - mean);
            w += k;
          }
          grid.set(k, (v = s / w));
        }
        return v;
      },
      wide = (x, z) => {
        // between the corners of a square of 12 m
        const i = floor(x / 12) * 12,
          j = floor(z / 12) * 12,
          u = (x - i) / 12,
          v = (z - j) / 12;
        return (
          (far(i, j) * (1 - u) + far(i + 12, j) * u) * (1 - v) +
          (far(i, j + 12) * (1 - u) + far(i + 12, j + 12) * u) * v
        );
      };
    this.first = new TownPlan(at.id, SEED, { ...KNOWN[at.id], roads, land: wide });
    this.districts = [];
    this.#lay(this.first);
  }
  // Whom it has taken in since it was founded, the first first: [{ gate, year, day, things, ways }], what stood outside that gate and when (base/district.js).
  // Everything that follows from the plan is reckoned anew. Returns whether anything is different from before.
  take(list) {
    const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
    if (same(list, this.districts)) return false;
    const { fills = [] } = this,
      keep = list.findIndex((d, i) => !same(d, this.districts[i])),
      n = keep < 0 ? list.length : keep; // those are as they were
    this.fills = fills.slice(0, n + 1);
    this.plans = [this.first, ...(this.plans ?? []).slice(1, n + 1)];
    for (const { things, ways, ...how } of list.slice(n))
      this.plans.push(takeIn(this.plans.at(-1), { things, ways }, { ...how, far: EDGE - 22 }) ?? this.plans.at(-1)); // prettier-ignore
    this.districts = list;
    this.#lay(this.plans.at(-1));
    return true;
  }
  // Before which gate a settlement can be taken in, the largest part of it first; null if nowhere.
  room({ things, ways }) {
    const many = this.plan.gates.map((_, i) => things.filter(o => o.gate === i).length);
    return many.map((_, i) => i).sort((a, b) => many[b] - many[a]).find(gate => takeIn(this.plan, { things, ways }, { gate, far: EDGE - 22 })) ?? null; // prettier-ignore
  }
  #lay(plan) {
    this.plan = plan;
    this.filled = this.knots = this.through = this.far = this.old = null;
    this.#stream();
    // every height once
    const n = (this.n = 2 * Math.ceil(WIDE / STEP) + 1),
      h = (this.high = new Float32Array(n * n)),
      o = (this.out = new Float32Array(n * n)), // how far outside its edge, 0 inside
      half = (n - 1) / 2,
      loop = [...this.plan.line, this.plan.line[0]];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = (i - half) * STEP,
          z = (j - half) * STEP;
        h[j * n + i] = this.#dug(x, z, this.plan.ground(x, z));
        o[j * n + i] = this.plan.inside(x, z) ? 0 : beside(loop, x, z)[0];
      }
    this.#level();
    this.bridges = this.brook ? this.#bridges() : [];
  }
  // Whoever builds something great digs and fills until the ground is level, as high as the way before its door.
  #level() {
    const { n, high } = this,
      half = (n - 1) / 2;
    for (const p of this.plan.places) {
      if (p.out) continue;
      const c = Math.cos(p.yaw),
        s = Math.sin(p.yaw),
        R = hypot(p.wide, p.deep) / 2 + 8,
        at = l => l.reduce((t, q) => t + this.y(...this.from(p, ...q)), 0) / l.length;
      p.y = lerp(at([[0, p.deep / 2 + 3]]), at([[0, 0], [p.wide / 2, 0], [-p.wide / 2, 0], [0, -p.deep / 2]]), 0.3); // prettier-ignore
      if (p.kind === 'seat')
        p.trim = [-1, 1].map(e =>
          max(0, ...this.plan.ways.flatMap(w => {
            const L = long(w.pts);
            return Array.from({ length: Math.ceil(L) }, (_, i) => this.to(p, ...along(w.pts, i)))
              .filter(([u, v]) => v > -p.deep / 2 - 1 && v < p.deep / 2 - 7 && e * u > p.wide / 4)
              .map(([u]) => p.wide / 2 + halfOf(w) + 0.4 - e * u);
          })),
        ); // prettier-ignore
      for (let j = max(0, floor((p.z - R) / STEP + half)); j <= min(n - 1, (p.z + R) / STEP + half); j++)
        for (let i = max(0, floor((p.x - R) / STEP + half)); i <= min(n - 1, (p.x + R) / STEP + half); i++) {
          const x = (i - half) * STEP - p.x,
            z = (j - half) * STEP - p.z,
            d = hypot(max(0, abs(x * c - z * s) - p.wide / 2), max(0, abs(x * s + z * c) - p.deep / 2));
          if (d < 7.5) high[j * n + i] = lerp(p.y, high[j * n + i], smooth(3.1, 7.5, d)); // 3.1: one square of the ground, so that nothing leans in
        }
    }
  }
  // Water runs down all the way. Where the hills would have it otherwise it has cut deeper. brook: { pts, at (metres along it), y (of the water) at each, half,
  // ends: the pool it comes up in and the one where it goes into the ground, some way outside the walls }
  #stream() {
    const { river } = this.plan;
    if (!river || river.dry) return;
    const L = long(river.pts),
      rows = [];
    for (let s = 0; s <= L; s += 4) {
      const [x, z] = along(river.pts, s);
      if (max(abs(x), abs(z)) < EDGE - 44) rows.push([x, z, this.plan.ground(x, z)]);
    }
    const mean = l => l.reduce((t, r) => t + r[2], 0) / l.length;
    if (mean(rows.slice(0, 12)) < mean(rows.slice(-12))) rows.reverse();
    let y = 1e9;
    for (const r of rows) r[3] = y = min(y - 0.002, r[2] + 0.45);
    const half = river.wide / 2,
      pool = (r, w) => ({ x: r[0], z: r[1], y: r[3], r: w });
    this.brook = {
      pts: rows.map(r => [r[0], r[1]]),
      y: rows.map(r => r[3]),
      half,
      ends: [pool(rows[0], half + 2.5), pool(rows.at(-1), half + 8)],
    };
  }
  #dug(x, z, h) {
    if (!this.brook) return h;
    const w = this.water(x, z, 9);
    if (w === null) return h;
    const { half, pts, ends } = this.brook;
    let d = beside(pts, x, z)[0] - half;
    for (const e of ends) d = min(d, hypot(x - e.x, z - e.z) - e.r);
    return d > 0
      ? lerp(max(w + 0.95 * smooth(0.1, 2.2, d), min(h, w + 0.95 + 0.6 * d)), h, smooth(4, 9, d))
      : min(h, w - 0.2 - 0.6 * smooth(0, -1.8, d));
  }
  // How high the water stands there, or null. by: how far beside it one still wants to know.
  water(x, z, by = 0.4) {
    if (!this.brook) return null;
    const { pts, y, half, ends } = this.brook;
    for (const e of ends) if (hypot(x - e.x, z - e.z) < e.r + by) return e.y;
    const [d, s] = beside(pts, x, z);
    if (d > half + by) return null;
    let l = 0,
      i = 1;
    for (; i < pts.length - 1; i++) {
      const e = hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (l + e >= s) break;
      l += e;
    }
    return y[i];
  }
  // Wherever a way crosses the water: { a, b: where it leaves one bank and comes to the other, top: how high the deck is, half, kind }
  #bridges() {
    const l = [];
    for (const w of this.plan.ways) {
      const L = long(w.pts);
      let from = null;
      for (let s = 0; s <= L; s += 0.5) {
        const [x, z] = along(w.pts, s),
          wet = this.water(x, z, 2.2) !== null;
        if (wet && from === null) from = s;
        if (from !== null && (!wet || s + 0.5 > L)) {
          const a = along(w.pts, max(0, from - 0.5)),
            b = along(w.pts, s);
          if (s - from > 1.5 && (l.every(q => hypot(q.a[0] - a[0], q.a[1] - a[1]) > 3 || hypot(q.b[0] - b[0], q.b[1] - b[1]) > 3)))
            l.push({ a: [a[0], a[1]], b: [b[0], b[1]], top: max(this.y(...a), this.y(...b)) + 0.3, half: halfOf(w), kind: w.kind }); // prettier-ignore
          from = null;
        }
      }
    }
    return l;
  }
  // How high one walks there: over the bridges, and on the ground everywhere else.
  floor(x, z) {
    const y = this.y(x, z);
    for (const { a, b, top, half } of this.bridges) {
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        l = hypot(dx, dz),
        t = ((x - a[0]) * dx + (z - a[1]) * dz) / l;
      if (t < -1.8 || t > l + 1.8 || abs((x - a[0]) * dz - (z - a[1]) * dx) / l > half + 0.3) continue;
      return max(y, top + 0.05 - 0.44 * max(0, -t, t - l)); // up to the deck, along it and down again (base/spans.js)
    }
    return y;
  }
  #read(l, x, z) {
    const { n } = this,
      half = (n - 1) / 2,
      a = min(n - 1.001, max(0, x / STEP + half)),
      b = min(n - 1.001, max(0, z / STEP + half)),
      i = floor(a),
      j = floor(b),
      u = a - i,
      v = b - j,
      k = j * n + i;
    return (l[k] * (1 - u) + l[k + 1] * u) * (1 - v) + (l[k + n] * (1 - u) + l[k + n + 1] * u) * v;
  }
  // How high it is to stand there, above the level of the city.
  y(x, z) {
    return this.#read(this.high, x, z);
  }
  // How many metres outside the edge of the city, 0 inside it.
  outside(x, z) {
    return this.#read(this.out, x, z);
  }
  // How much the plan has a say there: 1 as far as its edge and a little beyond, then less and less. A river bed goes on for a while.
  own(x, z) {
    const r = max(abs(x), abs(z));
    if (r > WIDE) return 0;
    const out = this.outside(x, z),
      by = r > EDGE ? 0 : (1 - smooth(8, 85, out)) * (1 - smooth(EDGE - 40, EDGE, r));
    // a wall that was moved further out stands on the same ground as the rest
    return this.districts.length ? max(by, (1 - smooth(9, 46, out)) * (1 - smooth(WIDE - 12, WIDE, r))) : by;
  }
  // How far from the middle its edge is, where it is furthest.
  get most() {
    return (this.far ??= max(...this.plan.line.map(p => hypot(...p))));
  }
  get fill() {
    if (!this.filled) {
      const l = (this.fills ??= []),
        plans = this.plans ?? [this.first];
      for (const f of l) f.gaps = f.every; // as they were before any of them had to go
      for (let i = l.length; i < plans.length; i++)
        l.push(
          i && plans[i] === plans[i - 1]
            ? l[i - 1]
            : (tread(plans[i]), new TownFill(plans[i], { yards: false, from: l[i - 1], walls: standing(this, plans[i]) })), // prettier-ignore
        );
      for (const f of l) f.every = f.gaps;
      const f = (this.filled = l.at(-1)),
        steps = linesOf(this).at(-1).keeps(); // of the city wall: nobody puts a shed or a hen run on them
      f.gaps = f.gaps.filter(g => !steps.some(k => laps(g, k, 0.4)));
    }
    return this.filled;
  }
  get net() {
    return (this.knots ??= new Net(this));
  }
  get places() {
    return this.plan.places;
  }
  place(kind) {
    return this.plan.place(kind);
  }
  // The gates, each where a road goes through the line: { x, z, yaw (straight out), way, half, at(v, u): v metres out along the road (in, if less than 0), u to its left }
  get gates() {
    return (this.through ??= this.#gates(this.plan, linesOf(this).at(-1)));
  }
  // Those it was founded with, some of which may stand inside by now. Who lives by one of them does not move when it does.
  get founded() {
    return (this.old ??= this.#gates(this.first, linesOf(this)[0]));
  }
  #gates(plan, line) {
    return plan.gates.map(g => {
      const way = plan.ways
          .filter(w => w.kind === 'road')
          .reduce((a, b) => (beside(b.pts, g.x, g.z)[0] < beside(a.pts, g.x, g.z)[0] ? b : a)),
        L = long(way.pts),
        [, near] = beside(way.pts, g.x, g.z),
        inside = t => plan.inside(...along(way.pts, min(L, max(0, t)))),
        house = line.gates.find(h => h.of === g); // its gatehouse, which stands a little before the line (wall.js)
      // where exactly it goes through the line, and which way along the road is out
      let s = near,
        on = 1;
      for (let i = 0, d = 1e9; i <= 120; i++) {
        const t = near - 30 + i / 2;
        if (!house && inside(t) !== inside(t + 0.5) && abs(t - near) < d)
          ((d = abs(t - near)), (s = t + 0.25), (on = inside(t) ? 1 : -1));
      }
      if (house) [s, on] = [house.s, house.on];
      const [x, z, dx, dz] = along(way.pts, s),
        far = (v, u = 0) => {
          const t = s + v * on,
            c = min(L, max(0, t)),
            [a, b, e, f] = along(way.pts, c),
            more = t - c;
          const by = [a + e * more + f * on * u, b + f * more - e * on * u];
          if (!house) return by;
          // straight through the gatehouse, whichever way the road bends behind it
          const k = smooth(9, 20, abs(v)),
            { nx, nz } = house;
          return [lerp(x + nx * v + nz * u, by[0], k), lerp(z + nz * v - nx * u, by[1], k)];
        };
      return {
        x,
        z,
        yaw: house ? Math.atan2(house.nx, house.nz) : Math.atan2(dx * on, dz * on),
        way,
        half: halfOf(way),
        at: far,
      };
    });
  }
  // One street as people live on it: from a gate inwards, so many metres of the road there. at(s, across): s metres along it, across to the left of
  // whoever goes that way; with true it also says which way the street runs there: [x, z, dx, dz]. It goes straight on past its ends.
  street(gate, from, to) {
    const n = max(2, round((to - from) / 4)),
      pts = Array.from({ length: n + 1 }, (_, i) => gate.at(-from - ((to - from) * i) / n)),
      L = long(pts);
    return {
      pts,
      long: L,
      half: gate.half,
      near: (x, z) => beside(pts, x, z),
      at: (s, across = 0, dir = false) => {
        const c = min(L, max(0, s)),
          [x, z, dx, dz] = along(pts, c),
          p = [x + dx * (s - c) + dz * across, z + dz * (s - c) - dx * across];
        return dir ? [...p, dx, dz] : p;
      },
    };
  }
  // From a place's own frame to the city's: x to its left as one looks out of its door, z out of the door.
  from(p, x, z) {
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw);
    return [p.x + x * c + z * s, p.z - x * s + z * c];
  }
  // And back.
  to(p, x, z) {
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw);
    return [(x - p.x) * c - (z - p.z) * s, (x - p.x) * s + (z - p.z) * c];
  }
}
export function found(at, land, roads) {
  return (cities[at.id] = new Site(at, land, roads));
}

// ------------------------------------------------------------------ the ways
// Every way of a city as one net. way(a, b): the shortest way on foot from one place to another, as points.
export class Net {
  // bare: before anybody has built a wall or a house
  constructor(site, bare = false) {
    const { plan, fill } = site,
      old = bare ? [] : linesOf(site).slice(0, -1);
    const lines = [
        ...plan.ways.map(w => ({ ...w, half: halfOf(w) })),
        ...fill.alleys.map(w => ({ ...w, half: halfOf(w) })),
      ],
      knots = (this.knots = []),
      by = new Map(),
      // two ways that come within a step of each other are joined
      knot = (x, z, half) => {
        const i = round(x / 1.2),
          j = round(z / 1.2);
        for (let a = -1; a < 2; a++)
          for (let b = -1; b < 2; b++) {
            const k = by.get((i + a) * 4096 + j + b);
            if (k !== undefined && hypot(knots[k].x - x, knots[k].z - z) < 1.1) {
              knots[k].half = max(knots[k].half, half);
              return k;
            }
          }
        by.set(i * 4096 + j, knots.length);
        knots.push({ x, z, half, to: [] });
        return knots.length - 1;
      },
      join = (a, b) => {
        if (a === b || knots[a].to.some(t => t[0] === b) || old.some(l => l.bars(knots[a], knots[b]))) return;
        const d = hypot(knots[a].x - knots[b].x, knots[a].z - knots[b].z);
        knots[a].to.push([b, d]);
        knots[b].to.push([a, d]);
      };
    this.lines = lines;
    for (const w of lines) {
      const L = long(w.pts),
        n = max(1, round(L / 3));
      let was = -1;
      for (let i = 0; i <= n; i++) {
        const [x, z] = along(w.pts, (i / n) * L);
        if (hypot(x, z) > 340) {
          was = -1;
          continue;
        }
        const k = knot(x, z, w.half);
        if (was >= 0) join(was, k);
        was = k;
      }
      // where it begins and ends it meets another, which may have its knots elsewhere
      for (const p of [w.pts[0], w.pts.at(-1)])
        if (hypot(...p) < 330) {
          const k = knot(...p, w.half),
            near = knots
              .map((q, i) => [hypot(q.x - p[0], q.z - p[1]), i])
              .filter(([d, i]) => i !== k && d < 3.4)
              .sort((a, b) => a[0] - b[0]);
          for (const [, i] of near.slice(0, 2)) join(k, i);
        }
    }
    // a market is a way everywhere
    for (const p of plan.places)
      if (p.out) {
        const m = knot(p.x, p.z, 4);
        knots.forEach((q, i) => {
          if (i !== m && within(p.out, q.x, q.z, 1.5)) join(m, i);
        });
        if (!knots[m].to.length) {
          const near = knots.map((q, i) => [hypot(q.x - p.x, q.z - p.z), i]).sort((a, b) => a[0] - b[0]);
          for (const [, i] of near.slice(1, 4)) join(m, i);
        }
      }
    // only what hangs together counts
    let best = [];
    const seen = new Set();
    for (let i = 0; i < knots.length; i++) {
      if (seen.has(i)) continue;
      const l = [i];
      seen.add(i);
      for (const k of l) for (const [t] of knots[k].to) if (!seen.has(t)) (seen.add(t), l.push(t));
      if (l.length > best.length) best = l;
    }
    this.main = new Set(best);
    // where to look for the nearest
    this.cells = new Map();
    for (const k of best) {
      const c = this.#cell(knots[k].x, knots[k].z);
      if (!this.cells.has(c)) this.cells.set(c, []);
      this.cells.get(c).push(k);
    }
    this.trees = new Map();
  }
  #cell(x, z) {
    return floor(x / 12) * 1000 + floor(z / 12);
  }
  // The nearest place on a way: the number of its knot.
  near(x, z) {
    let b = -1,
      d = 1e9;
    for (let R = 1; b < 0 && R < 60; R *= 3)
      for (let i = -R; i <= R; i++)
        for (let j = -R; j <= R; j++)
          for (const k of this.cells.get(this.#cell(x + i * 12, z + j * 12)) ?? []) {
            const q = this.knots[k],
              e = hypot(q.x - x, q.z - z);
            if (e < d) ((d = e), (b = k));
          }
    return b;
  }
  // From every knot the next one on the way to this one. People go to the same places again and again.
  #tree(to) {
    let t = this.trees.get(to);
    if (t) {
      this.trees.delete(to); // the last used is the last to go
      this.trees.set(to, t);
      return t;
    }
    const { knots } = this,
      far = new Float64Array(knots.length).fill(1e9),
      on = new Int16Array(knots.length).fill(-1),
      heap = [];
    far[to] = 0;
    const push = (d, k) => {
        let i = heap.push([d, k]) - 1;
        const e = heap[i];
        while (i) {
          const p = (i - 1) >> 1;
          if (heap[p][0] <= d) break;
          heap[i] = heap[p];
          i = p;
        }
        heap[i] = e;
      },
      pop = () => {
        const top = heap[0],
          e = heap.pop();
        if (heap.length) {
          let i = 0;
          for (;;) {
            let c = 2 * i + 1;
            if (c >= heap.length) break;
            if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
            if (heap[c][0] >= e[0]) break;
            heap[i] = heap[c];
            i = c;
          }
          heap[i] = e;
        }
        return top;
      };
    push(0, to);
    while (heap.length) {
      const [d, k] = pop();
      if (d > far[k]) continue;
      for (const [j, l] of knots[k].to) {
        // whoever can choose takes the wider way
        const e = d + l * (knots[j].half < 1 ? 1.35 : 1);
        if (e < far[j] - 1e-4) {
          far[j] = e;
          on[j] = k;
          push(e, j);
        }
      }
    }
    t = { far, on };
    this.trees.set(to, t);
    if (this.trees.size > 220) this.trees.delete(this.trees.keys().next().value);
    return t;
  }
  // Somewhere on the ways, some thirty steps or so from there: n turns at random. pick(i) is a number from 0 to 1.
  stroll(x, z, n, pick) {
    let k = this.near(x, z),
      was = -1;
    for (let i = 0; i < n; i++) {
      const l = this.knots[k].to.filter(t => t[0] !== was && this.main.has(t[0]));
      if (!l.length) break;
      was = k;
      k = l[floor(pick(i) * l.length)][0];
    }
    const q = this.knots[k],
      t = this.knots[q.to[0]?.[0]] ?? q,
      d = hypot(t.x - q.x, t.z - q.z) || 1;
    return { x: q.x, z: q.z, half: q.half, dx: (t.x - q.x) / d, dz: (t.z - q.z) / d };
  }
  // side: -1 to 1, how far to one side of the way somebody keeps, seen the way they go. Gives points between a and b, without either.
  way(a, b, side = 0) {
    const s = this.near(...a),
      e = this.near(...b);
    // it is the same way back, and that may be known already
    if (!this.trees.has(e) && this.trees.has(s) && s !== e) return this.way(b, a, -side).reverse();
    const { on } = this.#tree(e),
      l = [];
    for (let k = s, n = 0; k >= 0 && n < 900; k = on[k], n++) {
      l.push(k);
      if (k === e) break;
    }
    if (l.at(-1) !== e) return [];
    const q = l.map(k => this.knots[k]);
    // nobody goes back a step to get onto the way
    if (q.length > 1 && hypot(q[1].x - a[0], q[1].z - a[1]) < hypot(q[1].x - q[0].x, q[1].z - q[0].z))
      q.shift();
    if (q.length > 1 && hypot(q.at(-2).x - b[0], q.at(-2).z - b[1]) < hypot(q.at(-2).x - q.at(-1).x, q.at(-2).z - q.at(-1).z)) q.pop(); // prettier-ignore
    if (!side) return q.map(p => [p.x, p.z]);
    return q.map((p, i) => {
      const u = q[max(0, i - 1)],
        v = q[min(q.length - 1, i + 1)],
        dx = v.x - u.x,
        dz = v.z - u.z,
        d = hypot(dx, dz) || 1,
        w = side * max(0, p.half - 0.45);
      return [p.x - (dz / d) * w, p.z + (dx / d) * w];
    });
  }
}
// How wide the ways of a plan came to be. Nobody leaves more of a street open than those need who go there: the houses creep forward until people get stuck, and
// where many pass they are made to stay back. Everybody goes from where they live to the market and the church, and out through the nearest gate.
const NARROW = { road: [1.9, 2.7], street: [1.05, 1.85], lane: [0.8, 1.2] };
function tread(plan) {
  if (plan.ways.every(w => w.half)) return;
  const net = new Net({ plan, fill: { alleys: [] } }, true),
    many = new Map(),
    key = (x, z) => round(x * 10) * 1e5 + round(z * 10),
    to = [
      ...plan.places.filter(p => ['market', 'church', 'tavern', 'granary'].includes(p.kind)),
      ...plan.gates,
    ];
  net.knots.forEach((k, i) => {
    if (i % 6 || !net.main.has(i) || !plan.inside(k.x, k.z)) return;
    const near = plan.gates.reduce((a, b) => (hypot(a.x - k.x, a.z - k.z) < hypot(b.x - k.x, b.z - k.z) ? a : b)); // prettier-ignore
    for (const t of to)
      if (t === near || !plan.gates.includes(t))
        for (const [x, z] of net.way([k.x, k.z], [t.x, t.z])) many.set(key(x, z), (many.get(key(x, z)) ?? 0) + 1); // prettier-ignore
  });
  const load = plan.ways.map(w => {
      const n = max(1, round(long(w.pts) / 4)),
        l = Array.from({ length: n + 1 }, (_, i) => {
          const [x, z] = along(w.pts, (i / n) * long(w.pts)),
            k = net.knots[net.near(x, z)];
          return (k && many.get(key(k.x, k.z))) ?? 0;
        }).sort((a, b) => a - b);
      return l[floor(l.length * 0.6)];
    }),
    most = max(...load) || 1;
  plan.ways.forEach((w, i) => {
    const [a, b] = NARROW[w.kind] ?? NARROW.lane;
    w.half ??= lerp(a, b, Math.sqrt(load[i] / most));
  });
}
// Whether two rectangles { x, z, yaw, wide, deep } come closer to each other than that.
function laps(a, b, by = 0) {
  const dx = b.x - a.x,
    dz = b.z - a.z;
  return [a, b].every(o =>
    [
      [cos(o.yaw), -sin(o.yaw)],
      [sin(o.yaw), cos(o.yaw)],
    ].every(([x, z]) => {
      const half = ({ yaw, wide, deep }) => (wide * abs(cos(yaw) * x - sin(yaw) * z) + deep * abs(sin(yaw) * x + cos(yaw) * z)) / 2; // prettier-ignore
      return abs(dx * x + dz * z) < half(a) + half(b) + by;
    }),
  );
}
export function within(l, x, z, by = 0) {
  let k = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++)
    if (
      l[i][1] > z !== l[j][1] > z &&
      x < ((l[j][0] - l[i][0]) * (z - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]
    )
      k = !k;
  return k || (by > 0 && beside([...l, l[0]], x, z)[0] < by);
}

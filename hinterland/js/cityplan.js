// The plan of a city: where its water, hills, ways, gates and great buildings are, and what lies at its edge. Only sums, nothing is drawn here.
// No plan is laid out. A few houses stood by the water first; the roads found their own way there; whatever came later took the place that suited it
// then. So nothing has a place because of the middle, and what stands in one city says nothing about the next.
// Everything is in metres from the point on the map where the city is put down, x to the east and z to the south. A way is a line of points.
import { hash, lerp, noise, smooth } from 'base/random.js';

const TAU = Math.PI * 2,
  { min, max, abs, cos, sin, hypot, round, floor, atan2, sqrt } = Math,
  CELL = 6, // metres
  HALF = 60, // cells from the middle to the edge of the ground looked at
  N = HALF * 2 + 1,
  FAR = HALF * CELL,
  ROOM = 258, // no city goes further than this
  clamp = (v, a, b) => max(a, min(b, v)),
  dist = (p, q) => hypot(p[0] - q[0], p[1] - q[1]),
  wrap = a => a - TAU * round(a / TAU);
// A number of its own for every name, of which the length says nothing.
export const named = id =>
  [...id].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0) % 1e9, 2166136261 % 1e9);

// How far a point is from a line, and where on it: [metres, metres along it].
export function beside(pts, x, z) {
  let b = 1e9,
    at = 0,
    run = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1],
      dx = pts[i][0] - ax,
      dz = pts[i][1] - az,
      l = hypot(dx, dz) || 1e-6,
      t = clamp(((x - ax) * dx + (z - az) * dz) / (l * l), 0, 1),
      d = hypot(x - ax - dx * t, z - az - dz * t);
    if (d < b) {
      b = d;
      at = run + t * l;
    }
    run += l;
  }
  return [b, at];
}
export const long = pts => pts.reduce((s, p, i) => (i ? s + dist(p, pts[i - 1]) : 0), 0);
// The point so far along a line, and which way it goes there: [x, z, dx, dz].
export function along(pts, s) {
  for (let i = 1; i < pts.length; i++) {
    const l = dist(pts[i], pts[i - 1]);
    if (s <= l || i === pts.length - 1) {
      const t = clamp(s / (l || 1), 0, 1),
        p = pts[i - 1],
        q = pts[i];
      return [lerp(p[0], q[0], t), lerp(p[1], q[1], t), (q[0] - p[0]) / (l || 1), (q[1] - p[1]) / (l || 1)];
    }
    s -= l;
  }
}
// Corners worn off, as feet do it.
function worn(pts, times = 2) {
  for (; times > 0 && pts.length > 2; times--) {
    const o = [pts[0]];
    for (let i = 1; i < pts.length; i++)
      for (const t of [0.25, 0.75])
        if (!(i === 1 && t < 0.5) && !(i === pts.length - 1 && t > 0.5))
          o.push([lerp(pts[i - 1][0], pts[i][0], t), lerp(pts[i - 1][1], pts[i][1], t)]);
    o.push(pts.at(-1));
    pts = o;
  }
  return pts;
}

// Every point drawn towards its neighbours, as a bank is that the water has gone past for a long time.
function soft(pts, times = 4) {
  for (; times > 0; times--)
    pts = pts.map((p, i) =>
      i && i < pts.length - 1 ? [0, 1].map(k => p[k] / 2 + (pts[i - 1][k] + pts[i + 1][k]) / 4) : p,
    );
  return pts;
}

export class CityPlan {
  // roads: the directions other places lie in, as angles (0 east, a quarter turn south). water: 'river', 'brook', 'spring', or nothing to leave it to chance.
  // land(x, z): how high the country round it lies, if that is known. dry: nothing runs here all year.
  constructor(id, seed, { roads, water, land, dry = false } = {}) {
    this.id = id;
    this.key = (named(id) + seed * 7919) % 1e9;
    let n = 0;
    this.r = () => hash(this.key, ++n, 2101);
    this.dry = dry;
    this.land =
      land ??
      ((x, z) => 9 * noise(x / 330, z / 330, 2102 + (this.key % 89)) + 3 * noise(x / 120, z / 120, 2103));
    this.roads = roads ?? this.#neighbours();
    this.#hills();
    this.#water(water);
    this.#settled();
    this.ways = [];
    this.places = [];
    this.used = new Uint8Array(N * N);
    for (const a of this.roads) this.#road(a);
    this.#oldest();
    this.#streets();
    this.#edge();
    this.#later();
  }
  #neighbours() {
    const l = [],
      n = 2 + floor(this.r() * 3.4);
    for (let i = 0; i < 40 && l.length < n; i++) {
      const a = this.r() * TAU;
      if (l.every(b => abs(wrap(a - b)) > 0.75)) l.push(a);
    }
    return l;
  }
  // ------------------------------------------------------------------ the ground
  #hills() {
    const { r } = this,
      a = r() * TAU,
      d = 70 + 95 * r();
    // one steep height, and one or two that are only a slope
    this.hills = [
      {
        x: cos(a) * d,
        z: sin(a) * d,
        high: 11 + 9 * r(),
        R: 44 + 22 * r(),
        long: 1.1 + 0.8 * r(),
        turn: r() * TAU,
        crag: true,
      },
    ];
    for (let i = 0; i < 1 + (r() < 0.5); i++) {
      const b = a + 1.6 + 3.1 * r(),
        e = 60 + 130 * r();
      this.hills.push({
        x: cos(b) * e,
        z: sin(b) * e,
        high: 3 + 5 * r(),
        R: 85 + 45 * r(),
        long: 1 + r(),
        turn: r() * TAU,
      });
    }
  }
  height(x, z) {
    let y = this.land(x, z);
    for (const h of this.hills) {
      const c = cos(h.turn),
        s = sin(h.turn),
        u = ((x - h.x) * c + (z - h.z) * s) / h.long,
        v = -(x - h.x) * s + (z - h.z) * c,
        d = hypot(u, v) / h.R + 0.16 * noise(x / 37, z / 37, 2104 + (this.key % 97));
      y += h.high * (h.crag ? 1 - smooth(0.42, 1, d) : 1 - smooth(0, 1.25, d));
    }
    return y;
  }
  // What it is to stand there: the ground, with the bed of the water cut into it.
  ground(x, z) {
    const y = this.height(x, z);
    if (!this.river) return y;
    const [d] = beside(this.river.pts, x, z),
      w = this.river.wide / 2;
    return y - this.river.deep * (1 - smooth(w * 0.8, w + 9, d)) - 1.6 * (1 - smooth(w + 6, w + 60, d));
  }
  #water(kind) {
    const { r } = this;
    kind ??= r() < 0.45 ? 'river' : 'brook';
    this.water = kind;
    if (kind === 'spring') return;
    // It comes in where the country is high and leaves where it is low, and goes round the heights between.
    const low = [];
    for (let i = 0; i < 36; i++)
      low.push([this.land(cos((i * TAU) / 36) * FAR, sin((i * TAU) / 36) * FAR), (i * TAU) / 36]);
    low.sort((p, q) => p[0] - q[0]);
    const out = low[floor(r() * 5)][1],
      from = low.filter(p => abs(wrap(p[1] - out)) > 1.7).at(-1 - floor(r() * 5))[1],
      aside = (kind === 'river' ? 70 + 80 * r() : 25 + 70 * r()) * (r() < 0.5 ? -1 : 1),
      m = (from + out) / 2 + (abs(from - out) > Math.PI ? Math.PI : 0),
      bend = [cos(m) * aside, sin(m) * aside],
      cost = (x, z) =>
        1 +
        1.4 * (1 + noise(x / 45, z / 45, 2105 + (this.key % 83))) +
        0.5 * max(0, this.height(x, z) - this.land(x, z)) ** 1.5,
      p = q => [cos(q) * FAR * 0.99, sin(q) * FAR * 0.99],
      a = this.#way(p(from), [bend], cost, 0),
      b = this.#way(bend, [p(out)], cost, 0);
    this.river = {
      pts: worn(soft([...a, ...b.slice(1)].filter((_, i, l) => i % 4 === 0 || i === l.length - 1)), 3),
      wide: kind === 'river' ? 17 + 9 * r() : 4 + 3 * r(),
      deep: kind === 'river' ? 3.4 : 1.7,
      dry: this.dry,
    };
  }
  // ------------------------------------------------------------------ the first houses
  // By the water, on ground that stays dry, not far from a height to run to.
  #settled() {
    let best = null;
    const { r } = this,
      crag = this.hills[0];
    for (let i = 0; i < 260; i++) {
      const a = r() * TAU,
        d = 95 * sqrt(r()),
        x = cos(a) * d,
        z = sin(a) * d,
        w = this.river ? beside(this.river.pts, x, z)[0] - this.river.wide / 2 : 40 * r();
      if (w < 10) continue;
      const s =
        -abs(w - 26) / 22 -
        this.steep(x, z) * 9 -
        abs(dist([x, z], [crag.x, crag.z]) - crag.R * 1.5) / 60 +
        0.7 * r();
      if (!best || s > best.s) best = { x, z, s };
    }
    this.first = [best.x, best.z];
    if (this.water === 'spring') this.spring = [best.x + 9, best.z - 7];
    if (this.river) {
      // where the water can be waded, and later bridged: near the first houses, where the banks are gentle
      const { pts, wide } = this.river,
        L = long(pts),
        [, s0] = beside(pts, ...this.first);
      let b = null;
      for (let s = max(20, s0 - 45); s < min(L - 20, s0 + 45); s += 3) {
        const [x, z] = along(pts, s),
          v = this.steep(x, z) * 8 + abs(s - s0) / 60 + 0.4 * r();
        if (!b || v < b.v) b = { v, s };
      }
      this.fords = [b.s];
      if (wide < 9)
        for (const k of [-1, 1])
          if (r() < 0.75) this.fords.push(clamp(b.s + k * (75 + 60 * r()), 20, L - 20));
      if (wide >= 9 && r() < 0.6)
        this.fords.push(clamp(b.s + (r() < 0.5 ? -1 : 1) * (110 + 60 * r()), 20, L - 20));
    }
  }
  steep(x, z) {
    const e = 5;
    return (
      hypot(this.height(x + e, z) - this.height(x - e, z), this.height(x, z + e) - this.height(x, z - e)) /
      (2 * e)
    );
  }
  // ------------------------------------------------------------------ ways
  // The easiest way from a point to the nearest of some others, over cells. used: how much less it costs where others have gone before.
  #way(from, to, cost, used = 0.5, limit = 1e9) {
    const at = p =>
        (clamp(round(p[1] / CELL), -HALF, HALF) + HALF) * N + clamp(round(p[0] / CELL), -HALF, HALF) + HALF,
      ends = new Set(to instanceof Set ? to : to.map(at)),
      s = at(from),
      G = new Float64Array(N * N).fill(1e9),
      back = new Int32Array(N * N).fill(-1),
      heap = [[0, s]],
      up = e => {
        let i = heap.push(e) - 1;
        while (i && heap[(i - 1) >> 1][0] > e[0]) ((heap[i] = heap[(i - 1) >> 1]), (i = (i - 1) >> 1));
        heap[i] = e;
      },
      down = () => {
        const t = heap[0],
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
        return t;
      };
    G[s] = 0;
    while (heap.length) {
      const [g, i] = down();
      if (g > G[i]) continue;
      if (g > limit) return null;
      if (ends.has(i)) {
        const l = [];
        for (let k = i; k >= 0; k = back[k]) l.push([((k % N) - HALF) * CELL, (floor(k / N) - HALF) * CELL]);
        return l.reverse();
      }
      const cx = i % N,
        cz = floor(i / N);
      for (const [dx, dz] of STEPS) {
        const x = cx + dx,
          z = cz + dz;
        if (x < 0 || z < 0 || x >= N || z >= N) continue;
        const j = z * N + x,
          c = cost((x - HALF) * CELL, (z - HALF) * CELL, (cx - HALF) * CELL, (cz - HALF) * CELL);
        const v = g + hypot(dx, dz) * CELL * (used && this.used[j] ? c * used : c);
        if (v < G[j]) {
          G[j] = v;
          back[j] = i;
          up([v, j]);
        }
      }
    }
    return null;
  }
  // What walking somewhere costs: a slope is climbed aslant, water only where it can be waded.
  #tread = (x, z, x0, z0) => {
    const l = hypot(x - x0, z - z0) || 1,
      up = abs(this.#H(x, z) - this.#H(x0, z0)) / l;
    let c = 1 + 55 * up * up + 5 * up + this.#rough(x, z);
    const w = this.#W(x, z);
    if (w < 0) c += 45;
    else if (w < 7) c += 1.6;
    for (const p of this.places) {
      const u = abs((x - p.x) * cos(p.yaw) - (z - p.z) * sin(p.yaw)),
        v = abs((x - p.x) * sin(p.yaw) + (z - p.z) * cos(p.yaw));
      if (u < p.wide / 2 + 3 && v < p.deep / 2 + 3 && p.kind !== 'market') c += 30;
    }
    return c;
  };
  #rough(x, z) {
    this.bush ??= Float32Array.from(
      { length: N * N },
      (_, i) =>
        1.1 *
        (1 +
          noise(
            (((i % N) - HALF) * CELL) / 31,
            ((floor(i / N) - HALF) * CELL) / 31,
            2106 + (this.key % 79),
          )) **
          1.5,
    );
    return this.bush[(round(z / CELL) + HALF) * N + round(x / CELL) + HALF];
  }
  // The height and the distance to the water of every cell, looked up once. Below 0: in the water. A ford counts as a bank.
  #H(x, z) {
    this.high ??= Float32Array.from({ length: N * N }, (_, i) =>
      this.height(((i % N) - HALF) * CELL, (floor(i / N) - HALF) * CELL),
    );
    return this.high[(round(z / CELL) + HALF) * N + round(x / CELL) + HALF];
  }
  #W(x, z) {
    if (!this.river) return 99;
    this.wet ??= Float32Array.from({ length: N * N }, (_, i) => {
      const [d, s] = beside(this.river.pts, ((i % N) - HALF) * CELL, (floor(i / N) - HALF) * CELL),
        e = d - this.river.wide / 2;
      return e < 7 && this.fords.some(f => abs(f - s) < 5) ? 8 : e;
    });
    return this.wet[(round(z / CELL) + HALF) * N + round(x / CELL) + HALF];
  }
  #lay(cells, kind, since) {
    if (!cells || cells.length < 2) return null;
    for (const [x, z] of cells) this.used[(round(z / CELL) + HALF) * N + round(x / CELL) + HALF] = 1;
    // Where it goes along another it is that one: what is new of it is what is kept.
    const free = [];
    let part = [];
    for (const p of cells) {
      const on = this.ways.some(w => w.cells.has(p[0] + ' ' + p[1]));
      part.push(p);
      if (on) {
        if (
          part.length > 2 ||
          (part.length === 2 && !this.ways.some(w => w.cells.has(part[0][0] + ' ' + part[0][1])))
        )
          free.push(part);
        part = [p];
      }
    }
    if (part.length > 1) free.push(part);
    for (const l of free) {
      const thin = l.filter((_, i) => i % 3 === 0 || i === l.length - 1),
        stray = kind === 'road' ? 3 : 2.2,
        pts = worn(
          thin.map((p, i) =>
            i && i < thin.length - 1
              ? [
                  p[0] + stray * noise(p[0] / 19, p[1] / 19, 2107),
                  p[1] + stray * noise(p[0] / 19, p[1] / 19, 2108),
                ]
              : p,
          ),
        );
      // An end that is on another way is drawn to where that way really runs, now that its corners are worn off.
      for (const e of [0, pts.length - 1]) {
        const p = pts[e],
          key = (e ? l.at(-1) : l[0]).join(' '),
          w = this.ways.find(w => w.cells.has(key));
        if (w) pts[e] = along(w.pts, beside(w.pts, ...p)[1]).slice(0, 2);
      }
      this.ways.push({ kind, since, pts, long: long(pts), cells: new Set(l.map(p => p[0] + ' ' + p[1])) });
    }
    return free;
  }
  #road(a) {
    const from = [cos(a) * FAR * 0.98, sin(a) * FAR * 0.98];
    this.#lay(this.#way(from, [this.first], this.#tread, 0.42), 'road', 0);
  }
  // ------------------------------------------------------------------ what was there early
  #free(x, z, wide, deep, yaw, room = 1.5) {
    const c = cos(yaw),
      s = sin(yaw),
      R = hypot(wide, deep) / 2 + room;
    for (const p of this.places) if (hypot(p.x - x, p.z - z) < R + hypot(p.wide, p.deep) / 2) return false;
    for (let u = -wide / 2 - room; u <= wide / 2 + room; u += 3)
      for (let v = -deep / 2 - room; v <= deep / 2 + room; v += 3) {
        const X = x + u * c + v * s,
          Z = z - u * s + v * c;
        if (abs(X) >= FAR - 6 || abs(Z) >= FAR - 6 || !this.inside(X, Z, 3)) return false;
        if (this.river && beside(this.river.pts, X, Z)[0] < this.river.wide / 2 + 2) return false;
        for (const w of this.ways) if (beside(w.pts, X, Z)[0] < (w.kind === 'road' ? 3.4 : 2)) return false;
      }
    return true;
  }
  // Puts something beside a way, where it suits best. like(x, z, w, s): how well.
  #put(kind, wide, deep, like, why, { set = 4, ways = this.ways, within = true } = {}) {
    const { r } = this;
    let b = null;
    for (const w of ways)
      for (let s = 6; s < w.long - 4; s += 7) {
        const [x, z, dx, dz] = along(w.pts, s);
        if (within && !this.inside(x, z, 6)) continue;
        for (const k of [-1, 1]) {
          const e = set + deep / 2,
            X = x - dz * k * e,
            Z = z + dx * k * e,
            v = like(X, Z, w, s) - this.steep(X, Z) * 5 + 0.25 * r();
          if (b && v <= b.v) continue;
          const yaw = atan2(dz * k, -dx * k);
          if (this.#free(X, Z, wide, deep, yaw)) b = { v, x: X, z: Z, yaw };
        }
      }
    if (!b) return null;
    const p = { kind, x: b.x, z: b.z, yaw: b.yaw, wide, deep, why };
    this.places.push(p);
    return p;
  }
  place(kind) {
    return this.places.find(p => p.kind === kind);
  }
  #oldest() {
    const { r, first } = this,
      crag = this.hills[0],
      road = this.ways;
    // Whoever rules lives on the height, or, where it is too steep or too far, by the water below the first houses. Some came late and took a corner.
    const how = r();
    let seat;
    if (how < 0.62) seat = { x: crag.x, z: crag.z, why: 'on the height, where a stronghold stood first' };
    else {
      let b = null;
      for (let i = 0; i < 300; i++) {
        const a = r() * TAU,
          d = 95 + 95 * r(),
          x = cos(a) * d,
          z = sin(a) * d,
          w = this.#W(x, z);
        if (w < 24) continue;
        const v =
          -this.steep(x, z) * 6 -
          (this.river ? abs(w - 34) / 40 : 0) -
          abs(dist([x, z], first) - 120) / 90 +
          0.6 * r();
        if ((!b || v > b.v) && road.every(q => beside(q.pts, x, z)[0] > 27))
          b = {
            x,
            z,
            v,
            why: this.river ? 'by the water, with its own landing' : 'at the edge, on what was a garden',
          };
      }
      seat = b ?? { x: crag.x, z: crag.z, why: 'on the height' };
    }
    this.places.push({ kind: 'seat', yaw: r() * TAU, wide: 34 + 12 * r(), deep: 26 + 10 * r(), ...seat });
    const S = this.places[0],
      to = [S.x + sin(S.yaw) * (S.deep / 2 + 9), S.z + cos(S.yaw) * (S.deep / 2 + 9)];
    // the church: by the first houses, or on a rise of its own, or where two roads part
    const near = [first, [this.hills[1].x, this.hills[1].z], this.#fork()][floor(r() * 3)],
      c = this.#put(
        'church',
        13 + 3 * r(),
        27 + 6 * r(),
        (x, z) => -dist([x, z], near) / 40,
        near === first
          ? 'where the first houses stood'
          : near[0] === this.hills[1].x
            ? 'on a rise of its own'
            : 'where two roads part',
        { set: 9, within: false },
      );
    if (c) c.yaw = atan2(1, 0) + 0.35 * (r() - 0.5); // to the east, more or less
    // the market: a road that got wider, a fork that filled with stalls, or a field before the stronghold's gate
    const m = r();
    if (m < 0.4) this.#market(this.#fork(), 'where two roads part');
    else if (m < 0.75) {
      const w = road.reduce((a, b) => (this.#busy(b) > this.#busy(a) ? b : a));
      const s = clamp(beside(w.pts, ...first)[1] + (r() < 0.5 ? -1 : 1) * (35 + 45 * r()), 20, w.long - 20);
      this.#market(along(w.pts, s), 'a road that grew wide', w);
    } else
      this.#market([lerp(S.x, first[0], 0.55), lerp(S.z, first[1], 0.55)], 'below the gate of whoever rules');
    this.#lay(this.#way(to, this.#net(), this.#tread, 0.5), 'street', 30);
  }
  #busy(w) {
    return -abs(beside(w.pts, ...this.first)[0]) + min(120, w.long) / 4;
  }
  #net() {
    const s = new Set();
    this.used.forEach((v, i) => v && s.add(i));
    return s;
  }
  // Where two roads meet, not too far from the first houses.
  #fork() {
    const l = [];
    for (const w of this.ways)
      for (const p of [w.pts[0], w.pts.at(-1)])
        if (hypot(...p) < 190 && this.ways.some(q => q !== w && beside(q.pts, ...p)[0] < 4)) l.push(p);
    if (!l.length) return this.first;
    return l.sort((p, q) => abs(dist(p, this.first) - 45) - abs(dist(q, this.first) - 45))[
      floor(this.r() * min(2, l.length))
    ];
  }
  // An open piece of ground with crooked sides, along the way it lies on.
  #market([x, z], why) {
    const { r } = this;
    let w = this.ways[0],
      b = 1e9;
    for (const q of this.ways) {
      const [d] = beside(q.pts, x, z);
      if (d < b) ((b = d), (w = q));
    }
    const s0 = beside(w.pts, x, z)[1],
      three = r() < 0.45,
      [a, c, d, e, f] = [r(), r(), r(), r(), r()];
    let best = null;
    // as large as it may be, and as near, without standing in the water or against the hill
    for (const k of r() < 0.5 ? [-1, 1] : [1, -1])
      for (const by of [0, 15, -15, 30, -30, 45, -45])
        for (const size of [1, 0.85, 0.7]) {
          const s = clamp(s0 + by, 12, w.long - 12),
            [mx, mz, dx, dz] = along(w.pts, s),
            L = (38 + 30 * a) * size,
            W = (17 + 13 * c) * size,
            put = (u, v) => [mx + dx * u - dz * k * v, mz + dz * u + dx * k * v],
            out = three
              ? [put(-L / 2, -3), put(L / 2, -4), put(L * 0.36, W * 1.15), put(L * 0.12, W * 1.3)]
              : [
                  put(-L / 2, -2 - 3 * d),
                  put(L / 2, -4),
                  put(L / 2 - 6 * d, W * (0.6 + 0.5 * e)),
                  put(0, W * 1.05),
                  put(-L / 2 + 8 * e, W * (0.7 + 0.4 * f)),
                ],
            m = [0, 1].map(i => out.reduce((q, p) => q + p[i], 0) / out.length),
            wet = min(
              ...[
                ...out,
                m,
                ...out.map((p, i) => [0, 1].map(j => (p[j] + out[(i + 1) % out.length][j]) / 2)),
              ].map(p => (this.river ? beside(this.river.pts, ...p)[0] - this.river.wide / 2 : 9)),
            ),
            full = this.places.some(p => dist([p.x, p.z], m) < hypot(p.wide, p.deep) / 2 + L / 2.4),
            v = min(0, wet - 3) - 12 * full - abs(by) / 30 + size * 3 - this.steep(...m) * 8;
          if (!best || v > best.v)
            best = {
              v,
              p: { kind: 'market', x: m[0], z: m[1], yaw: atan2(-dz, dx), wide: L, deep: W * 1.2, out, why },
            };
        }
    this.places.push(best.p);
  }
  // ------------------------------------------------------------------ streets
  // People want to live where it is short to the market and the water, on ground that is not steep.
  want(x, z) {
    const m = this.place('market'),
      S = this.place('seat'),
      road = min(...this.ways.filter(w => w.kind === 'road').map(w => beside(w.pts, x, z)[0])),
      w = this.#W(x, z);
    return (
      1.55 -
      dist([x, z], [m.x, m.z]) / 250 -
      0.12 * smooth(40, 220, dist([x, z], this.first)) -
      0.12 * smooth(60, 200, dist([x, z], [S.x, S.z])) +
      0.42 * (1 - smooth(10, 75, road)) -
      this.steep(x, z) * 2.6 -
      (w < 9 ? 0.5 : 0) +
      0.2 * noise(x / 70, z / 70, 2109 + (this.key % 73)) -
      3 * smooth(ROOM - 30, ROOM, hypot(x, z)) -
      (this.river?.wide > 9 && this.#across(x, z) ? 0.3 : 0)
    );
  }
  // Whether that is on the other side of the water from the first houses.
  #across(x, z) {
    this.side ??= Int8Array.from({ length: N * N }, () => 0);
    const i = (clamp(round(z / CELL), -HALF, HALF) + HALF) * N + clamp(round(x / CELL), -HALF, HALF) + HALF;
    if (!this.side[i]) {
      const cut = (p, q, a, b) => {
        const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
        return o(p, q, a) * o(p, q, b) < 0 && o(a, b, p) * o(a, b, q) < 0;
      };
      let k = 0;
      for (let j = 1; j < this.river.pts.length; j++)
        if (cut(this.river.pts[j - 1], this.river.pts[j], this.first, [x + 0.01, z + 0.013])) k++;
      this.side[i] = k % 2 ? 2 : 1;
    }
    return this.side[i] === 2;
  }
  #streets() {
    const { r } = this;
    for (let year = 40, i = 0; year < 320 && i < 1500; i++) {
      const a = r() * TAU,
        d = ROOM * sqrt(r()),
        x = cos(a) * d,
        z = sin(a) * d;
      if (this.want(x, z) < 0.35 + 0.5 * r() * (1 - year / 320)) continue;
      if (
        this.#W(x, z) < 8 ||
        this.places.some(p => dist([p.x, p.z], [x, z]) < hypot(p.wide, p.deep) / 2 + 4)
      )
        continue;
      const gap = min(...this.ways.map(w => beside(w.pts, x, z)[0])),
        need = 19 + 12 * (1 - clamp(this.want(x, z), 0, 1));
      if (gap < need || gap > need + 26) continue;
      const net = this.#net(),
        got = this.#way([x, z], net, this.#tread, 0);
      if (!got) continue;
      const end = got.at(-1);
      this.#lay(got, r() < 0.45 ? 'street' : 'lane', round(year));
      year += 1.5;
      // Most go on until they come out somewhere else. The others stop at somebody's wall.
      if (r() < 0.7) {
        const others = new Set(
            [...net].filter(
              k => dist([((k % N) - HALF) * CELL, (floor(k / N) - HALF) * CELL], end) > gap * 1.5,
            ),
          ),
          on = this.#way(
            [x, z],
            others,
            (X, Z, u, v) =>
              this.#tread(X, Z, u, v) +
              (this.used[(round(Z / CELL) + HALF) * N + round(X / CELL) + HALF] ? 4 : 0),
            0,
            420,
          );
        if (on && on.length < 22) this.#lay(on, r() < 0.4 ? 'street' : 'lane', round(year));
      }
    }
  }
  // ------------------------------------------------------------------ the edge
  // How far it is built, all round: as far as there are ways with somebody wanting to live there. Then straight stretches from corner to corner.
  #edge() {
    const n = 72,
      all = [];
    for (const w of this.ways)
      for (let s = 0; s < w.long; s += 6) {
        const [x, z] = along(w.pts, s);
        if (hypot(x, z) < ROOM - 6 && this.want(x, z) > (w.kind === 'road' ? 0.42 : 0.2)) all.push([x, z]);
      }
    for (const p of this.places)
      for (let k = 0; k < 8; k++)
        all.push([
          p.x + cos((k * TAU) / 8) * hypot(p.wide, p.deep) * 0.55,
          p.z + sin((k * TAU) / 8) * hypot(p.wide, p.deep) * 0.55,
        ]);
    const c = [0, 1].map(i => all.reduce((a, p) => a + p[i], 0) / all.length),
      R = new Array(n).fill(0);
    this.about = c;
    for (const p of all) {
      const d = dist(p, c),
        a = (atan2(p[1] - c[1], p[0] - c[0]) / TAU + 1) * n,
        spread = min(6, 14 / max(d, 20) / (TAU / n));
      for (let k = Math.ceil(a - spread); k <= a + spread; k++) R[k % n] = max(R[k % n], d + 15);
    }
    for (let t = 0; t < 3; t++)
      for (let i = 0; i < n; i++) R[i] = max(R[i], 0.5 * (R[(i + n - 1) % n] + R[(i + 1) % n]) * 0.96);
    const pts = R.map((d, i) => [c[0] + cos((i * TAU) / n) * d, c[1] + sin((i * TAU) / n) * d]);
    // as few corners as will do
    const keep = (a, b) => {
      let m = 0,
        at = -1;
      for (let i = a + 1; i < b; i++) {
        const d = beside([pts[a], pts[b % n]], ...pts[i % n])[0];
        if (d > m) ((m = d), (at = i));
      }
      return m > 8 ? [...keep(a, at), ...keep(at, b)] : [a];
    };
    let far = 0;
    R.forEach((d, i) => d > R[far] && (far = i));
    pts.push(...pts.splice(0, far));
    const half = n >> 1;
    this.line = [...keep(0, half), ...keep(half, n)].map(i => pts[i % n]);
    this.gates = [];
    for (const w of this.ways.filter(w => w.kind === 'road'))
      for (let i = 1; i < w.pts.length; i++) {
        if (this.inside(...w.pts[i - 1]) === this.inside(...w.pts[i])) continue;
        const p = w.pts[i];
        if (this.gates.some(g => dist([g.x, g.z], p) < 45)) continue;
        this.gates.push({ x: p[0], z: p[1], out: atan2(p[1] - c[1], p[0] - c[0]) });
      }
  }
  inside(x, z, by = 0) {
    let k = false;
    const l = this.line;
    if (!l) return true;
    for (let i = 0, j = l.length - 1; i < l.length; j = i++)
      if (
        l[i][1] > z !== l[j][1] > z &&
        x < ((l[j][0] - l[i][0]) * (z - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]
      )
        k = !k;
    return k && (!by || beside([...l, l[0]], x, z)[0] > by);
  }
  // ------------------------------------------------------------------ what came later
  #later() {
    const { r, first } = this,
      M = this.place('market'),
      S = this.place('seat'),
      C = this.place('church') ?? M,
      gate = this.gates.length ? this.gates[floor(r() * this.gates.length)] : { x: first[0], z: first[1] },
      gate2 = this.gates.at(-1) ?? gate,
      to = p => (x, z) => dist([x, z], [p.x, p.z]),
      wet = (x, z) => (this.river ? max(0, this.#W(x, z)) : dist([x, z], this.spring ?? first)),
      g = to(gate),
      m = to(M),
      s = to(S),
      c = to(C),
      pick = l => l[floor(r() * l.length)];
    const [arm, whyArm] = pick([
      [(x, z) => -s(x, z) / 30, 'under the eyes of whoever rules'],
      [(x, z) => -to(gate2)(x, z) / 30, 'by a gate, where the watch wants it'],
      [(x, z) => -m(x, z) / 30, 'on the market, once a merchant’s hall'],
      [(x, z) => -to({ x: first[0], z: first[1] })(x, z) / 30, 'in the oldest hall of the town'],
    ]);
    this.#put('armoury', 13, 21, arm, whyArm);
    // sparks and noise: away from the church and the fine houses, by a road, with water at hand
    const [forge, whyForge] = pick([
      [(x, z) => -g(x, z) / 34 - wet(x, z) / 160, 'by a gate, for horses that come in'],
      [(x, z) => -wet(x, z) / 14 - 0.4 * smooth(120, 30, c(x, z)), 'by the water, away from the church'],
      [(x, z) => -m(x, z) / 60 - 2 * smooth(60, 25, m(x, z)), 'a street behind the market'],
    ]);
    this.#put('smithy', 16, 9, forge, whyForge);
    this.#put('stable', 15, 9, (x, z) => -g(x, z) / 28, 'just inside a gate');
    const [inn, whyInn] = pick([
      [(x, z) => -m(x, z) / 25, 'on the market'],
      [(x, z) => -g(x, z) / 30, 'by a gate, for whoever comes late'],
      [
        (x, z) => -(this.river ? wet(x, z) : c(x, z)) / 22 - m(x, z) / 90,
        this.river ? 'by the landing' : 'across from the church',
      ],
    ]);
    const T = this.#put('tavern', 14, 9, inn, whyInn);
    if (T)
      this.#put(
        'brewhouse',
        9,
        7,
        r() < 0.5 ? (x, z) => -wet(x, z) / 14 - to(T)(x, z) / 60 : (x, z) => -to(T)(x, z) / 14,
        'near its water and its drinkers',
      );
    const [corn, whyCorn] = pick([
      [(x, z) => -s(x, z) / 32, 'inside reach of the stronghold'],
      [(x, z) => -m(x, z) / 32, 'beside the market'],
      [(x, z) => -to(gate2)(x, z) / 32, 'where the grain carts come in'],
    ]);
    this.#put('granary', 12, 19, corn, whyCorn);
    if (this.gates.length > 1) {
      const T2 = this.places.filter(p => p.kind === 'tavern')[0];
      this.#put(
        'tavern',
        12,
        8,
        (x, z) => -min(...this.gates.map(q => to(q)(x, z))) / 40 + min(130, T2 ? to(T2)(x, z) : 0) / 60,
        'at the other end of town',
      );
    }
  }
}
const STEPS = [];
for (let x = -2; x <= 2; x++)
  for (let z = -2; z <= 2; z++)
    if (abs(x) === 2 || abs(z) === 2 ? abs(x) === 1 || abs(z) === 1 : x || z) STEPS.push([x, z]);

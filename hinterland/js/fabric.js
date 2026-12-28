// How a quarter of a city came to look as it does, and how it goes on: a spring and the paths to it, houses along the paths, then the wall and
// the streets inside it, plots divided and built over, sheds against the walls, a sickness, fires, and what was put up afterwards in the gaps.
// Only sums, no picture: raise.js draws it. The same rules make the past (a year at a time) and go on while somebody plays (a day at a time).
// Everything lies in metres from the middle of the city, [x, z]. An outline is a convex ring of such points, and nothing ever overlaps:
// whoever builds takes the room they would like and is then cut back by each neighbour in turn. That is where the odd corners come from.
import { draw, noise, lerp, smooth } from 'base/random.js';
import { YEAR } from 'base/world.js';

const TAU = Math.PI * 2,
  { hypot, max, min, abs, cos, sin, atan2, round, floor } = Math;
export const VERSION = 1;
// The streets that go round, which are older than nobody remembers and stay clear, and the ground between them that is built on.
export const RINGS = [150, 186, 219],
  WALLED = 95, // the year the wall and the streets inside it were made
  AGE = 320; // how old the quarter is on the first day of play
const BANDS = [
    { lo: 142.1, hi: 145, against: 'terrace' },
    { lo: 155.2, hi: 180.3 },
    { lo: 191.7, hi: 213.5 },
    { lo: 225.4, hi: 229.6, against: 'wall' },
  ],
  LANES = 16,
  SICK = 171, // the year of the sickness
  HASTE = 3, // years go by faster for the houses than for the people while somebody plays, or nobody would ever see any of it
  LIFE = { wood: 45, daub: 85, stone: 230 },
  CATCH = { thatch: 0.62, shingle: 0.36, turf: 0.1, slab: 0.07 };

// ------------------------------------------------------------------ outlines
export const area = o => {
  let s = 0;
  for (let i = 0; i < o.length; i++) {
    const p = o[i],
      q = o[(i + 1) % o.length];
    s += p[0] * q[1] - q[0] * p[1];
  }
  return s / 2;
};
export const middle = o => [0, 1].map(k => o.reduce((s, p) => s + p[k], 0) / o.length);
// What is left of an outline on this side of a line: x * nx + z * nz <= c.
export function clip(o, nx, nz, c) {
  const l = [];
  for (let i = 0; i < o.length; i++) {
    const p = o[i],
      q = o[(i + 1) % o.length],
      a = p[0] * nx + p[1] * nz - c,
      b = q[0] * nx + q[1] * nz - c;
    if (a <= 0) l.push(p);
    if (a < 0 !== b < 0 && a !== 0 && b !== 0) {
      const t = a / (a - b);
      l.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return l.filter((p, i) => {
    const q = l[(i + 1) % l.length];
    return hypot(p[0] - q[0], p[1] - q[1]) > 0.05;
  });
}
// The way out of each side: [nx, nz, c].
export const sides = o =>
  o.map((p, i) => {
    const q = o[(i + 1) % o.length],
      l = hypot(q[0] - p[0], q[1] - p[1]) || 1,
      nx = (q[1] - p[1]) / l,
      nz = -(q[0] - p[0]) / l;
    return [nx, nz, p[0] * nx + p[1] * nz];
  });
export const inside = (o, x, z, by = 0) =>
  o.length > 2 && sides(o).every(([a, b, c]) => a * x + b * z < c - by);
const reach = (o, nx, nz) => o.reduce((m, p) => max(m, p[0] * nx + p[1] * nz), -1e9);
// How wide it is where it is narrowest.
export const narrow = o => min(...sides(o).map(([a, b, c]) => c + reach(o, -a, -b)));
export function apart(a, b, by = 0) {
  return (
    sides(a).some(([x, z, c]) => c - by < -reach(b, -x, -z)) ||
    sides(b).some(([x, z, c]) => c - by < -reach(a, -x, -z))
  );
}
// Cut back so far that it no longer touches what stands there, along whichever line leaves most and keeps the threshold.
function giveWay(o, b, gap, at) {
  if (apart(o, b, -gap)) return o;
  let best = null,
    most = 0;
  const attempt = (nx, nz, c) => {
    const l = clip(o, nx, nz, c);
    if (l.length < 3 || !inside(l, at[0], at[1], 0.6)) return;
    const a = area(l);
    if (a > most) {
      most = a;
      best = l;
    }
  };
  for (const [x, z, c] of sides(b)) attempt(-x, -z, -c - gap);
  for (const [x, z] of sides(o)) attempt(x, z, -reach(b, -x, -z) - gap);
  return best;
}
const strip = (p, q, h, more = 0.4) => {
  const l = hypot(q[0] - p[0], q[1] - p[1]) || 1,
    x = (q[0] - p[0]) / l,
    z = (q[1] - p[1]) / l;
  return [
    [p[0] - x * more + z * h, p[1] - z * more - x * h],
    [q[0] + x * more + z * h, q[1] + z * more - x * h],
    [q[0] + x * more - z * h, q[1] + z * more + x * h],
    [p[0] - x * more - z * h, p[1] - z * more + x * h],
  ];
};
const KEPT = {
  plot: ['id', 'fx', 'fz', 'way', 'means', 'side', 'since', 'free', 'why', 'gap', 'against'],
  house:
    'id plot kind fx fz way since state at mat foot reused roof floors jetty door look means flues size why'.split(
      ' ',
    ),
};
// Everything is kept to the centimetre from the start, so that a world that was saved goes on exactly as one that was not.
const snap = o => o.map(p => p.map(v => round(v * 100) / 100)),
  short = v => round(v * 1000) / 1000;
const pol = (r, a) => [cos(a) * r, sin(a) * r],
  wrap = a => a - TAU * round(a / TAU);

export class Fabric {
  // from, to: which of the sixteen lanes the quarter lies between.
  constructor(seed, from = 4, to = 8) {
    this.seed = seed;
    this.from = (from * TAU) / LANES;
    this.to = (to * TAU) / LANES;
    this.lanes = [];
    for (let l = from; l <= to; l++)
      this.lanes.push({ a: (l * TAU) / LANES, half: l % 4 === 0 ? 10.3 : l % 2 === 0 ? 5.9 : 2.3 });
    this.log = [];
    this.changed = new Set(); // what stands otherwise than it did when somebody last looked
    this.s = { v: VERSION, seed, luck: {}, year: 0, day: null, next: 1, plots: [], houses: [], rule: false };
    this.#paths();
  }
  #r(of = 'fabric') {
    return draw(this.s, of);
  }
  get now() {
    return short(this.s.year);
  }
  get year() {
    return this.s.year;
  }
  // The spring, and the paths that were trodden to it before anybody built a street.
  #paths() {
    const { from, to } = this,
      span = to - from,
      r = () => this.#r('paths');
    this.well = pol(203 + 2 * r(), from + span * (0.36 + 0.05 * r()));
    const tread = (p, q, bow) => {
      const L = hypot(q[0] - p[0], q[1] - p[1]),
        n = max(3, round(L / 5)),
        k = r() * 99,
        x = -(q[1] - p[1]) / L,
        z = (q[0] - p[0]) / L,
        l = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          e = sin(u * Math.PI),
          v = e * bow + 4.2 * min(1, 3 * e) * noise((u * L) / 24, k, 961);
        l.push([p[0] + (q[0] - p[0]) * u + x * v, p[1] + (q[1] - p[1]) * u + z * v]);
      }
      return l;
    };
    const w = this.well;
    this.alleys = [
      tread(pol(227, from + 0.05), w, -7 - 5 * r()),
      tread(w, pol(227, to - 0.05), -22 - 8 * r()),
      tread(w, pol(147, from + span * (0.42 + 0.04 * r())), 5 * (r() - 0.5)),
      tread(pol(152, from + span * (0.8 + 0.08 * r())), pol(222, from + span * (0.63 + 0.04 * r())), 5),
    ].map((pts, i) => {
      let s = 0;
      const at = pts.map((p, j) => (s += j ? hypot(p[0] - pts[j - 1][0], p[1] - pts[j - 1][1]) : 0)),
        out = [];
      for (let j = 1; j < pts.length; j++)
        for (const R of RINGS) {
          const a = hypot(...pts[j - 1]) - R,
            b = hypot(...pts[j]) - R;
          if (a * b <= 0) out.push({ s: lerp(at[j - 1], at[j], a / (a - b || 1)), street: R });
        }
      return { i, pts, at, long: s, out, width: 0 };
    });
    this.#tighten();
  }
  // Paths begin wide. Whoever builds beside one takes a little of it.
  #tighten() {
    const { year } = this.s;
    for (const w of this.alleys) {
      w.width = lerp(5.4, [3, 2.7, 3.1, 2.3][w.i], smooth(20, 190, year));
      w.strips = w.pts.slice(1).map((q, j) => strip(w.pts[j], q, w.width / 2));
    }
    const R = lerp(9, 5.2, smooth(30, 200, year));
    this.court = Array.from({ length: 8 }, (_, i) => [
      this.well[0] + cos((i * TAU) / 8) * R,
      this.well[1] + sin((i * TAU) / 8) * R,
    ]);
  }
  along(w, s) {
    let j = 1;
    while (j < w.pts.length - 1 && w.at[j] < s) j++;
    const p = w.pts[j - 1],
      q = w.pts[j],
      L = w.at[j] - w.at[j - 1],
      u = (s - w.at[j - 1]) / L;
    return {
      x: lerp(p[0], q[0], u),
      z: lerp(p[1], q[1], u),
      tx: (q[0] - p[0]) / L,
      tz: (q[1] - p[1]) / L,
    };
  }
  note(kind, at, o = {}) {
    const e = {
      id: (this.s.told = (this.s.told ?? 0) + 1),
      year: this.s.year,
      day: this.s.day,
      kind,
      at,
      ...o,
    };
    this.log.push(e);
    if (this.s.day !== null && this.log.length > 60) this.log.splice(0, this.log.length - 60);
    return e;
  }
  // ------------------------------------------------------------------ room to build
  // Keeps an outline off the streets, the lanes and the walls. at: the point it has to keep.
  #clear(o, at) {
    const r = hypot(...at),
      a = atan2(at[1], at[0]),
      c = cos(a),
      s = sin(a),
      walled = this.s.year >= WALLED,
      band = walled ? BANDS.find(b => r > b.lo - 0.1 && r < b.hi + 0.1) : { lo: 143, hi: 229 };
    if (!band) return null;
    o = clip(o, c, s, band.hi);
    if (o.length > 2) o = clip(o, -c, -s, -band.lo);
    for (const l of this.lanes) {
      if (o.length < 3) return null;
      const nx = -sin(l.a),
        nz = cos(l.a),
        v = at[0] * nx + at[1] * nz;
      o = v > 0 ? clip(o, -nx, -nz, -l.half) : clip(o, nx, nz, -l.half);
    }
    return o.length > 2 && inside(o, at[0], at[1], 0.3) ? o : null;
  }
  // The room there is for somebody who would like o.
  #room(o, at, but) {
    o = this.#clear(o, at);
    if (!o) return null;
    const m = middle(o),
      R = max(...o.map(p => hypot(p[0] - m[0], p[1] - m[1])));
    for (const w of this.alleys)
      for (const b of w.strips) {
        if (hypot(b[0][0] - m[0], b[0][1] - m[1]) > R + 9) continue;
        if (!(o = giveWay(o, b, 0, at))) return null;
      }
    if (!(o = giveWay(o, this.court, 0, at))) return null;
    for (const p of this.s.plots) {
      if (p === but || hypot(p.mid[0] - m[0], p.mid[1] - m[1]) > R + p.R) continue;
      if (!(o = giveWay(o, p.out, 0.02, at))) return null;
    }
    return o;
  }
  // Somewhere beside a way: a threshold and which way the house will look. Paths first, then the streets too.
  #place() {
    const r = () => this.#r(),
      walled = this.s.year >= WALLED,
      k = r();
    if (!walled || k < 0.3) {
      const w = this.alleys[floor(r() * (this.s.year < 30 ? 3 : 4))],
        p = this.along(w, r() * w.long),
        side = r() < 0.5 ? -1 : 1,
        nx = -p.tz * side,
        nz = p.tx * side,
        v = w.width / 2 + 0.12 + 0.5 * r() * r();
      return { x: p.x + nx * v, z: p.z + nz * v, fx: -nx, fz: -nz, way: 'alley', means: 0.12 };
    }
    if (k < 0.4) {
      const l = this.lanes[floor(r() * this.lanes.length)],
        side = l === this.lanes[0] ? 1 : l === this.lanes.at(-1) ? -1 : r() < 0.5 ? 1 : -1,
        b = BANDS[r() < 0.5 ? 1 : 2],
        R = lerp(b.lo + 3, b.hi - 3, r()),
        nx = -sin(l.a) * side,
        nz = cos(l.a) * side,
        v = l.half + 0.05 + 0.5 * r();
      return {
        x: cos(l.a) * R + nx * v,
        z: sin(l.a) * R + nz * v,
        fx: -nx,
        fz: -nz,
        way: 'lane',
        means: 0.35,
      };
    }
    const [R, f, means] = [
        [155.3, -1, 0.6],
        [180.2, 1, 0.45],
        [191.8, -1, 0.45],
        [213.4, 1, 0.2],
      ][floor(r() * 4)],
      a = lerp(this.from, this.to, r()),
      v = R - f * 0.9 * r() * r();
    return { x: cos(a) * v, z: sin(a) * v, fx: cos(a) * f, fz: sin(a) * f, way: 'street', means };
  }
  // Somebody takes a piece of ground beside a way and builds on it.
  #settle(at = this.#place(), why) {
    const r = () => this.#r(),
      { s } = this,
      early = 1 - smooth(60, 190, s.year),
      wide = lerp(6.2 + 5.5 * r(), 12 + 7 * r(), early * r()),
      deep = 9 + 13 * r(),
      { fx, fz } = at,
      tx = -fz,
      tz = fx,
      put = (u, v) => [at.x + tx * u - fx * v, at.z + tz * u - fz * v],
      off = (r() - 0.5) * 0.3,
      k = (r() - 0.5) * 0.12, // nobody had a square
      door = put(0, 0.75);
    let o = [
      put(-wide * (0.5 + off), 0),
      put(wide * (0.5 - off), 0),
      put(wide * (0.5 - off) + deep * k, deep),
      put(-wide * (0.5 + off) + deep * k, deep),
    ];
    if (area(o) < 0) o.reverse();
    o = this.#room(o, door);
    if (!o || area(o) < 26 || narrow(o) < 3.6) return null;
    const F = this.#front(o, fx, fz);
    if (!F || F.long < 3.2) return null;
    const p = this.#plot(o, fx, fz, at.way, min(1, max(0, at.means + 0.55 * (r() - 0.45))), why);
    s.plots.push(p);
    if (!this.#build(p, why)) {
      s.plots.pop();
      return null;
    }
    return p;
  }
  #plot(out, fx, fz, way, means) {
    out = snap(out);
    const mid = middle(out);
    return {
      id: this.s.next++,
      out,
      fx: short(fx),
      fz: short(fz),
      way,
      means: short(means),
      side: this.#r() < 0.5 ? 1 : -1,
      mid,
      R: max(...out.map(p => hypot(p[0] - mid[0], p[1] - mid[1]))),
      since: this.now,
      free: null, // the year it was left without a house, and why
      why: null,
    };
  }
  // The side that looks at the way.
  #front(o, fx, fz) {
    let best = null;
    sides(o).forEach(([x, z], i) => {
      const k = x * fx + z * fz;
      if (k > 0.96 && (!best || k > best.k)) {
        const p = o[i],
          q = o[(i + 1) % o.length];
        best = { i, k, p, q, long: hypot(q[0] - p[0], q[1] - p[1]) };
      }
    });
    return best;
  }
  // The house towards the way, sometimes with a passage beside it into the yard.
  #build(p, why) {
    const r = () => this.#r(),
      { s } = this,
      { fx, fz, out, means } = p,
      face = reach(out, fx, fz),
      tx = -fz * p.side,
      tz = fx * p.side,
      full = reach(out, -fx, -fz) + face,
      wide = reach(out, tx, tz) + reach(out, -tx, -tz),
      deep = full < 9 ? full : min(full, 5.4 + 3.6 * r()),
      room = lerp(9.5, 6.5, smooth(40, 200, s.year));
    let o = out;
    if (full - deep > 0.6) o = clip(o, -fx, -fz, deep - face);
    p.gap = 0;
    if (wide > 6.6 && full - deep > 4 && r() < 0.62) {
      p.gap = short(1.25 + 0.5 * r());
      o = clip(o, tx, tz, reach(out, tx, tz) - p.gap);
    }
    const w = reach(o, tx, tz) + reach(o, -tx, -tz);
    if (w > room * 1.55) o = clip(o, -tx, -tz, reach(o, -tx, -tz) - (w - room * (1.05 + 0.4 * r()))); // the rest is garden
    if (o.length < 3 || area(o) < 17 || narrow(o) < 3.1) return null;
    p.free = null;
    const h = this.#house(p, o, 'house', why);
    return h;
  }
  #house(p, out, kind, why) {
    out = snap(out);
    const r = () => this.#r(),
      { s } = this,
      { means } = p,
      F = this.#front(out, p.fx, p.fz);
    if (!F) return null;
    const late = smooth(110, 260, s.year),
      old = s.houses.some(
        h => h.state === 'ruin' && h.mat === 'stone' && hypot(h.mid[0] - p.mid[0], h.mid[1] - p.mid[1]) < 45,
      ), // stones for the taking
      q = r() + 0.45 * (means - 0.4) + 0.45 * late + (old ? 0.25 : 0) - (kind === 'house' ? 0 : 0.35),
      mat = q > 1.2 ? 'stone' : q > 0.42 ? 'daub' : 'wood',
      poor = means < 0.3,
      roof =
        r() < (s.rule ? 0.1 : 0.78) - 0.3 * means
          ? 'thatch'
          : mat === 'stone' && r() < 0.5
            ? 'slab'
            : poor && r() < 0.45
              ? 'turf'
              : 'shingle',
      mid = middle(out),
      a = area(out);
    const h = {
      id: s.next++,
      plot: p.id,
      kind,
      out,
      fx: p.fx,
      fz: p.fz,
      mid,
      way: p.way,
      since: this.now,
      state: 'stands',
      at: this.now,
      mat,
      foot: mat !== 'wood' || old,
      reused: old,
      roof,
      floors:
        kind === 'house' ? 1 + (r() < 0.12 + 0.75 * late * (0.35 + means)) + (r() < 0.5 * late * means) : 1,
      jetty:
        mat === 'daub' && kind === 'house' && r() < 0.5 && p.way !== 'alley' ? short(0.45 + 0.3 * r()) : 0,
      door: F.long < 3.4 ? 0.5 : short(0.28 + 0.44 * r()),
      look: short(r()),
      means: short(means),
      flues: mat === 'stone' || late * means > 0.25,
      size: short(a),
    };
    if (a < 24) h.floors = min(h.floors, 2);
    if (kind === 'shed' || kind === 'lean') h.flues = false;
    s.houses.push(h);
    this.changed.add(h.id);
    this.note(kind === 'house' ? 'built' : `built ${kind}`, mid, { what: h.id, mat, why: why?.id ?? null });
    return h;
  }
  dwellings() {
    return this.s.houses.reduce((n, h) => n + (h.state === 'stands' && h.kind !== 'shed'), 0);
  }
  plot(h) {
    return this.s.plots.find(p => p.id === h.plot);
  }
  // The way beside a house into its yard, from the yard outwards, or nothing where it is too narrow for somebody with a basket.
  #passage(p, h) {
    const tx = -p.fz * p.side,
      tz = p.fx * p.side,
      wall = reach(h.out, tx, tz),
      front = reach(h.out, p.fx, p.fz),
      l = [];
    for (const v of [-reach(h.out, -p.fx, -p.fz), front]) {
      // how far the plot goes at this depth
      let u = 1e9;
      for (const [x, z, c] of sides(p.out)) {
        const k = x * tx + z * tz;
        if (k > 0.05) u = min(u, (c - v * (x * p.fx + z * p.fz)) / k);
      }
      if (u - wall < 1.05) return null;
      const m = min((u + wall) / 2, wall + 0.8);
      l.push([tx * m + p.fx * v, tz * m + p.fz * v]);
    }
    const [x, z] = l[1],
      e = reach(p.out, p.fx, p.fz) - front + 0.6;
    l.push([x + p.fx * e, z + p.fz * e]);
    return l;
  }
  // Behind the house, reached by the passage: first a shed, then somebody lives there.
  #behind(shed, whose) {
    const r = () => this.#r(),
      { s } = this,
      l = s.plots.filter(
        p =>
          p.gap &&
          !p.free &&
          (!whose || p.id === whose.plot) &&
          !s.houses.some(h => h.plot === p.id && h.kind !== 'house'),
      );
    if (!l.length) return null;
    const p = l[floor(r() * l.length)],
      h = s.houses.find(h => h.plot === p.id);
    if (!h || (!shed && !this.#passage(p, h))) return null;
    const back = reach(h.out, -p.fx, -p.fz),
      full = reach(p.out, -p.fx, -p.fz),
      left = full - back - 2.4;
    if (left < 2.4) return null;
    const deep = min(left, shed ? 2.4 + r() : 3.6 + 2.6 * r());
    let o = clip(p.out, p.fx, p.fz, deep - full);
    if (o.length < 3) return null;
    if (shed) {
      const tx = -p.fz * p.side,
        tz = p.fx * p.side,
        w = reach(o, tx, tz) + reach(o, -tx, -tz);
      if (w > 4.5) o = clip(o, tx, tz, reach(o, tx, tz) - (w - 2.8 - 1.2 * r()));
    }
    if (o.length < 3 || area(o) < (shed ? 5.5 : 14) || narrow(o) < (shed ? 2 : 2.9)) return null;
    return this.#house({ ...p, means: p.means * 0.5 }, o, shed ? 'shed' : 'back');
  }
  // Half a garden is sold to somebody who builds on it.
  #divide() {
    const r = () => this.#r(),
      { s } = this,
      l = [];
    for (const p of s.plots) {
      const h = !p.free && s.houses.find(h => h.plot === p.id && h.kind === 'house');
      if (!h) continue;
      for (const e of [-1, 1]) {
        const tx = -p.fz * e,
          tz = p.fx * e,
          spare = reach(p.out, tx, tz) - reach(h.out, tx, tz);
        if (spare > 4.4) l.push([p, h, tx, tz, spare]);
      }
    }
    if (!l.length) return null;
    const [p, h, tx, tz] = l[floor(r() * l.length)],
      c =
        reach(h.out, tx, tz) +
        (p.gap && tx * -p.fz * p.side + tz * p.fx * p.side > 0 ? p.gap : r() < 0.5 ? 0.02 : 1.3),
      a = clip(p.out, -tx, -tz, -c),
      b = clip(p.out, tx, tz, c);
    if (a.length < 3 || b.length < 3 || area(a) < 24 || narrow(a) < 3.6) return null;
    if (s.houses.some(q => q.plot === p.id && q !== h && !apart(q.out, a))) return null;
    const n = this.#plot(a, p.fx, p.fz, p.way, min(1, max(0, p.means + 0.4 * (r() - 0.6))));
    if (!this.#front(a, p.fx, p.fz) || !this.#build(n)) return null;
    s.plots.push(n);
    p.out = snap(b);
    p.mid = middle(p.out);
    this.note('divided', n.mid, { what: n.id });
    return n;
  }
  // Against the city wall, or the wall of the terrace above.
  #lean() {
    const r = () => this.#r(),
      b = r() < 0.72 ? BANDS[3] : BANDS[0],
      out = b.against === 'wall',
      a = lerp(this.from, this.to, r()),
      w = 3 + 4.5 * r(),
      d = out ? 2.5 + 1.5 * r() : 2 + 0.7 * r(),
      R = out ? b.hi - d : b.lo + d,
      f = out ? -1 : 1,
      fx = cos(a) * f,
      fz = sin(a) * f,
      put = (u, v) => [cos(a) * R - fz * u - fx * v, sin(a) * R + fx * u - fz * v];
    let o = [put(-w / 2, 0), put(w / 2, 0), put(w / 2, d), put(-w / 2, d)];
    if (area(o) < 0) o.reverse();
    if (!(o = this.#room(o, put(0, 0.7))) || area(o) < 6 || narrow(o) < 1.9) return null;
    const p = this.#plot(o, fx, fz, 'street', 0.05);
    p.against = b.against;
    this.s.plots.push(p);
    const h = this.#house(p, o, 'lean');
    if (!h) this.s.plots.pop();
    else h.floors = 1;
    return h;
  }
  // ------------------------------------------------------------------ what goes
  #gone(h) {
    const { s } = this;
    s.houses.splice(s.houses.indexOf(h), 1);
    this.changed.add(h.id);
  }
  #state(h, state, why) {
    h.state = state;
    h.at = this.now;
    h.why = why?.id ?? null;
    this.changed.add(h.id);
  }
  // Fire goes from roof to roof, straw first. Everything it takes is gone but the stones.
  burn(h, by = 'a hearth', limit = 40) {
    const { s } = this,
      e = this.note('fire', h.mid, { what: h.id, by }),
      todo = [h],
      hit = new Set([h]),
      wind = this.#r('fire') < 0.22 ? 1.5 : 0.75; // most are put out; a dry wind takes a whole row
    while (todo.length && hit.size < limit) {
      const f = todo.shift();
      for (const n of s.houses)
        if (
          !hit.has(n) &&
          n.state === 'stands' &&
          hypot(n.mid[0] - f.mid[0], n.mid[1] - f.mid[1]) < 22 &&
          !apart(n.out, f.out, wind > 1 ? -6.4 : -3) &&
          this.#r('fire') < wind * CATCH[n.roof] * (n.mat === 'stone' ? 0.6 : 1)
        ) {
          hit.add(n);
          todo.push(n);
        }
    }
    for (const n of hit) {
      this.#state(n, 'burnt', e);
      const p = this.plot(n);
      if (p && n.kind !== 'shed') {
        p.free ??= this.now;
        p.why = e.id;
      }
    }
    e.n = hit.size;
    if (hit.size > 11 && !s.rule) {
      s.rule = true;
      this.note('rule', h.mid, { why: e.id });
    } // no more straw on roofs inside the wall
    return e;
  }
  // Something new where nobody has built since: on the old lines, or on new ones.
  #again() {
    const { s } = this,
      r = () => this.#r(),
      l = s.plots.filter(p => p.free !== null && s.year - p.free > 1.5);
    if (!l.length) return null;
    const p = l[floor(r() * l.length)],
      why = { id: p.why };
    for (const h of s.houses.filter(h => h.plot === p.id)) this.#gone(h);
    if (p.against || r() < 0.65) {
      if (p.against) {
        s.plots.splice(s.plots.indexOf(p), 1);
        return this.#lean();
      }
      if (this.#build(p, why)) return p;
    }
    // the old lines are forgotten: whoever comes first takes what they need
    s.plots.splice(s.plots.indexOf(p), 1);
    const F = this.#front(p.out, p.fx, p.fz),
      u = 0.3 + 0.4 * r(),
      at = F && [lerp(F.p[0], F.q[0], u), lerp(F.p[1], F.q[1], u)];
    return at && this.#settle({ x: at[0], z: at[1], fx: p.fx, fz: p.fz, way: p.way, means: p.means }, why);
  }
  // The wall goes up and streets are cut inside it. Whatever stands in the way comes down.
  #walled() {
    const { s } = this,
      e = this.note('walled', this.well);
    for (const p of [...s.plots]) {
      const all = s.houses.filter(h => h.plot === p.id),
        ok =
          all[0] &&
          BANDS.some(b =>
            all[0].out.every(q => {
              const r = hypot(...q);
              return r > b.lo - 0.8 && r < b.hi + 0.5;
            }),
          ) &&
          !BANDS.some(b => b.against && hypot(...all[0].mid) > b.lo - 0.1 && hypot(...all[0].mid) < b.hi);
      const out = ok && this.#clear(p.out, all[0].mid);
      if (
        out &&
        this.#front(out, p.fx, p.fz) &&
        all.every(h => !out || h.out.every(q => inside(out, q[0], q[1], -0.9)))
      ) {
        p.out = snap(out);
        p.mid = middle(p.out);
        p.R = max(...p.out.map(q => hypot(q[0] - p.mid[0], q[1] - p.mid[1])));
        continue;
      }
      for (const h of all) {
        this.note('pulled down', h.mid, { what: h.id, why: e.id });
        this.#gone(h);
      }
      s.plots.splice(s.plots.indexOf(p), 1);
    }
  }
  // ------------------------------------------------------------------ time
  // How many households would live here if there were room.
  #want() {
    const y = this.s.year,
      n = 46 * smooth(0, 110, y) + 130 * smooth(WALLED, 300, y) + 14 * smooth(300, 420, y);
    return n * (1 - 0.34 * smooth(SICK - 1, SICK + 1, y) * (1 - smooth(SICK + 8, SICK + 62, y)));
  }
  #tick(dt) {
    const { s } = this,
      r = () => this.#r(),
      chance = rate => r() < 1 - Math.exp(-rate * dt),
      was = s.year;
    s.year += dt;
    if (s.day === null) this.#tighten();
    if (was < WALLED && s.year >= WALLED) this.#walled();
    const want = this.#want(),
      have = this.dwellings();
    if (was < SICK && s.year >= SICK) {
      const e = this.note('sickness', this.well);
      for (const h of s.houses)
        if (h.state === 'stands' && h.kind !== 'shed' && r() < 0.36) this.#state(h, 'empty', e);
    }
    // people come, or grow up and need a house
    let n = max(0, want - have) * 0.3 * dt + (s.day === null ? 0 : 0.5 * dt);
    n = floor(n) + (r() < n % 1);
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 14; k++) {
        const q = r(),
          old = q < 0.3 && this.#reuse();
        if (old || (q < 0.45 && this.#again())) break;
        if (q < 0.72 ? this.#settle() : q < 0.88 ? this.#divide() : s.year > 130 && this.#behind(false))
          break;
      }
    if (s.year > WALLED + 25 && chance(0.55 * smooth(WALLED, 250, s.year))) this.#lean();
    if (s.year > 60 && chance(0.7)) this.#behind(true);
    for (const h of [...s.houses]) {
      const age = s.year - h.at;
      if (h.state === 'empty' && age > 9 && chance(0.12)) this.#state(h, 'ruin', { id: h.why });
      else if (
        (h.state === 'ruin' || h.state === 'burnt') &&
        age > (h.mat === 'stone' ? 14 : 5) &&
        chance(0.1)
      ) {
        // cleared, and what was any use has been carried off
        const p = this.plot(h);
        if (p && h.kind !== 'shed') {
          p.free ??= this.now;
          p.why = h.why;
        }
        if (h.mat === 'stone') this.note('stones carried off', h.mid, { what: h.id });
        this.#gone(h);
      } else if (h.state === 'stands') {
        const worn = s.year - h.since > LIFE[h.mat] * (0.7 + 0.7 * h.look);
        if (worn && chance(0.12)) this.#worn(h);
        else if (
          h.kind === 'house' &&
          h.floors < 3 &&
          h.size > 24 &&
          chance(0.0022 * (0.3 + 2 * h.means) * smooth(120, 240, s.year))
        )
          this.#higher(h);
      }
    }
    const straw = s.houses.reduce((n, h) => n + (h.state === 'stands' && h.roof === 'thatch'), 0);
    if (chance(0.003 + 0.0006 * straw)) {
      const l = s.houses.filter(h => h.state === 'stands');
      if (l.length > 8) this.burn(l[floor(r() * l.length)]);
    }
  }
  #higher(h) {
    h.floors++;
    h.raised = this.s.year;
    this.changed.add(h.id);
    this.note('a floor more', h.mid, { what: h.id });
  }
  // Somebody moves into a house that was left.
  #reuse() {
    const l = this.s.houses.filter(h => h.state === 'empty');
    if (!l.length) return null;
    const h = l[floor(this.#r() * l.length)];
    this.#state(h, 'stands');
    this.note('lived in again', h.mid, { what: h.id });
    return h;
  }
  // Too old to mend. Most are taken down and built again on the same ground, in the way things are built now.
  #worn(h) {
    const p = this.plot(h),
      e = this.note('worn out', h.mid, { what: h.id });
    this.#gone(h);
    if (!p) return;
    if (h.kind !== 'house') {
      if (h.kind === 'lean') this.s.plots.splice(this.s.plots.indexOf(p), 1);
      return;
    }
    const back = this.s.houses.filter(q => q.plot === p.id);
    p.means = short(min(1, max(0, p.means + 0.3 * (this.#r() - 0.4))));
    if (back.length) {
      // as deep as it was: somebody lives behind
      const n = this.#house(p, h.out, 'house', e);
      if (n) return;
    }
    if (!back.length && this.#build(p, e)) return;
    p.free = this.now;
    p.why = e.id;
  }
  // The past, up to the first day of play. each(year) is told of every year.
  grow(to = AGE, each) {
    while (this.s.year < to) {
      this.#tick(1);
      each?.(this.s.year);
    }
    return this;
  }
  // What the lives of those in a house do to it. who: { name, rich 0..1, heads, trade, left } as whoever knows about them says; all may be missing.
  #lived(h, who, dt) {
    const chance = rate => this.#r('lives') < 1 - Math.exp(-rate * dt),
      say = (e, why) => Object.assign(e, { by: who.name, because: why }),
      last = () => this.log.at(-1);
    if (who.left) {
      if (chance(2)) {
        this.#state(h, 'empty', say(this.note('left', h.mid, { what: h.id }), who.left));
        return;
      }
    }
    if (h.kind !== 'house') return;
    if (who.heads > 5 && chance(0.5)) {
      // no room any more: up if it can be, otherwise into the yard
      if (h.floors < 3 && h.size > 20 && (who.rich ?? 0.3) > 0.2) {
        this.#higher(h);
        say(last(), 'too many for the house');
      } else if (this.#behind(false, h)) say(last(), 'too many for the house');
    }
    if (who.trade && chance(0.35) && this.#behind(true, h)) say(last(), 'work');
    if (who.rich > 0.7 && h.mat !== 'stone' && this.s.year - h.since > 4 && chance(0.25)) {
      const p = this.plot(h);
      if (p) p.means = max(p.means, short(who.rich));
      this.#worn(h);
      say(last(), 'money');
    }
  }
  // The days since. Gives back whether anything looks different. owner(id of a house) says who lives there, if anybody knows.
  advance(day, owner) {
    const { s } = this;
    day = floor(day);
    if (s.day === null) {
      s.day = day;
      s.began = this.now; // whatever is older than this was there on the first day
    }
    let n = 0;
    while (s.day < day && n++ < YEAR * 40) {
      s.day++;
      const before = new Map(s.houses.map(h => [h.id, this.stage(h)]));
      this.#tick(HASTE / YEAR);
      if (owner)
        for (const h of [...s.houses]) {
          const who =
            h.state === 'stands' &&
            h.kind !== 'shed' &&
            h.kind !== 'lean' &&
            this.stage(h) === 2 &&
            owner(h.id);
          if (who) this.#lived(h, who, HASTE / YEAR);
        }
      for (const h of s.houses)
        if (before.has(h.id) && before.get(h.id) !== this.stage(h)) this.changed.add(h.id);
    }
    s.day = max(s.day, day);
    return this.changed.size > 0;
  }
  // How far a house has got: 0 posts and beams, 1 walls, 2 finished. Those of the past are all finished.
  stage(h) {
    const { began } = this.s;
    if (began === undefined || h.since <= began) return 2;
    const days = ((this.now - h.since) * YEAR) / HASTE,
      long = h.kind === 'house' ? 5 + 2 * h.floors : 2;
    return days < long ? 0 : days < long * 2 ? 1 : 2;
  }
  // What is round a building: for each side how many metres of air there are before it, whose it is that ends them, and how tall that is.
  near(h) {
    const l = this.s.houses.filter(
        n =>
          n !== h &&
          n.state !== 'burnt' &&
          n.state !== 'ruin' &&
          hypot(n.mid[0] - h.mid[0], n.mid[1] - h.mid[1]) < 26,
      ),
      walls = l.map(n => [n, sides(n.out)]);
    return sides(h.out).map(([nx, nz], i) => {
      const p = h.out[i],
        q = h.out[(i + 1) % h.out.length],
        e = { free: 9, other: null, high: 0 };
      let shared = 0;
      for (const u of [0.12, 0.31, 0.5, 0.69, 0.88]) {
        const x = lerp(p[0], q[0], u),
          z = lerp(p[1], q[1], u);
        let first = 9,
          who = null;
        for (const [n, S] of walls) {
          let a = -0.3,
            b = 9;
          for (const [mx, mz, c] of S) {
            const k = nx * mx + nz * mz,
              d = c - x * mx - z * mz;
            if (abs(k) < 1e-6) {
              if (d < 0) b = -1;
            } else if (k < 0) a = max(a, d / k);
            else b = min(b, d / k);
          }
          if (a < b && a < first) {
            first = max(0, a);
            who = n;
          }
        }
        if (first < 0.35) shared++;
        if (first < e.free) {
          e.free = first;
          e.other = who.id;
          e.high = who.floors * 2.4;
        }
      }
      if (h.kind === 'lean' && nx * h.fx + nz * h.fz < -0.9) return { free: 0, other: -1, high: 9 }; // the city wall
      if (shared && shared < 5) e.high = 0; // only partly hidden: it keeps a wall of its own
      return e;
    });
  }
  // ------------------------------------------------------------------ for whoever lives there
  // The threshold of a house, and the way to it from the nearest street: { i, r, a, street, via, by }.
  door(h) {
    const F = this.#front(h.out, h.fx, h.fz),
      p = [lerp(F.p[0], F.q[0], h.door), lerp(F.p[1], F.q[1], h.door)],
      x = p[0] + h.fx * 0.8,
      z = p[1] + h.fz * 0.8,
      l = min(1.9, F.long * (h.door > 0.5 ? h.door : 1 - h.door)) * (h.door > 0.5 ? -1 : 1),
      to = ([x, z]) => {
        const a = atan2(z, x);
        return [hypot(x, z), a < 0 ? a + TAU : a];
      },
      [r, a] = to([x, z]),
      ux = (F.q[0] - F.p[0]) / F.long,
      uz = (F.q[1] - F.p[1]) / F.long,
      d = {
        i: 1000 + h.id,
        r,
        a,
        street: RINGS.reduce((b, s) => (abs(s - r) < abs(b - r) ? s : b)),
        by: to([x + ux * l, z + uz * l]),
      },
      via = [];
    if (h.kind === 'back') {
      // out through the passage
      const p = this.plot(h),
        l = this.#passage(p, this.s.houses.find(e => e.plot === p.id && e.kind === 'house') ?? h);
      if (l) {
        const [ix, iz] = l[0],
          v = x * h.fx + z * h.fz - (ix * h.fx + iz * h.fz);
        via.push(l[2], [ix + h.fx * v, iz + h.fz * v]);
      }
    }
    if (h.way === 'alley') {
      const from = via[0] ?? [x, z];
      let best = null;
      for (const w of this.alleys)
        for (let j = 0; j < w.pts.length; j++) {
          const e = hypot(w.pts[j][0] - from[0], w.pts[j][1] - from[1]);
          if (!best || e < best.e) best = { w, s: w.at[j], e };
        }
      const { w, s } = best,
        out = w.out.reduce((b, o) => (!b || abs(o.s - s) < abs(b.s - s) ? o : b), null);
      if (out) {
        d.street = out.street;
        const path = [],
          side = h.id % 2 ? 1 : -1,
          n = max(1, round(abs(out.s - s) / 5));
        for (let i = 0; i <= n; i++) {
          const q = this.along(w, lerp(out.s, s, i / n));
          // round the well, not through it
          const e = hypot(q.x - this.well[0], q.z - this.well[1]),
            v = side * max(0, 2.2 - e);
          path.push([q.x - q.tz * v, q.z + q.tx * v]);
        }
        via.unshift(...path);
      }
    }
    if (via.length) d.via = via.map(to);
    return d;
  }
  doors() {
    return this.s.houses
      .filter(h => h.state === 'stands' && h.kind !== 'shed' && h.kind !== 'lean' && this.stage(h) === 2)
      .map(h => this.door(h));
  }
  // The open places, for whoever wants to put something there.
  open() {
    return {
      well: this.well,
      court: this.court,
      alleys: this.alleys.map(w => ({ pts: w.pts, width: w.width })),
      empty: this.s.plots.filter(p => p.free !== null).map(p => ({ out: p.out, mid: p.mid, since: p.free })),
    };
  }
  // ------------------------------------------------------------------ keeping it
  // Whole and in short: some 150 houses are to be kept, and a browser has little room. Corners in centimetres, everything else by its place in KEPT.
  save() {
    const cm = o => o.flatMap(p => p.map(v => round(v * 100))),
      n = v =>
        typeof v === 'number' ? round(v * 1000) / 1000 : v === true ? 1 : v === false ? 0 : (v ?? null),
      { plots, houses, ...s } = this.s;
    return {
      ...s,
      luck: { ...s.luck },
      plots: plots.map(p => [cm(p.out), ...KEPT.plot.map(k => n(p[k]))]),
      houses: houses.map(h => [cm(h.out), ...KEPT.house.map(k => n(h[k]))]),
      log: this.log.slice(-24).map(e => ({ ...e, at: e.at.map(v => round(v)) })),
    };
  }
  static load(o, from, to) {
    if (o.v !== VERSION) throw new Error(`a quarter of form ${o.v}`);
    const f = new Fabric(o.seed, from, to),
      { log, ...s } = structuredClone(o),
      full = (l, keys) => {
        const out = [];
        for (let i = 0; i < l[0].length; i += 2) out.push([l[0][i] / 100, l[0][i + 1] / 100]);
        const mid = middle(out),
          e = { out, mid };
        keys.forEach((k, i) => (e[k] = l[i + 1]));
        return e;
      };
    s.plots = s.plots.map(l => {
      const p = full(l, KEPT.plot);
      p.R = max(...p.out.map(q => hypot(q[0] - p.mid[0], q[1] - p.mid[1])));
      p.against ??= undefined;
      return p;
    });
    s.houses = s.houses.map(l => full(l, KEPT.house));
    f.s = s;
    f.log = log ?? [];
    f.#tighten();
    return f;
  }
}

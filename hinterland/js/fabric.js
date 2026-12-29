// How a quarter of a city came to look as it does, and how it goes on: a spring and the paths to it, houses along the paths, then the wall and
// the streets inside it, plots divided and built over, sheds against the walls, a sickness, fires, and what was put up afterwards in the gaps.
// Only sums, no picture: raise.js draws it. The same rules make the past (a year at a time) and go on while somebody plays (a day at a time).
// Everything lies in metres from the middle of the city, [x, z]. An outline is a convex ring of such points, and nothing ever overlaps:
// whoever builds takes the room they would like and is then cut back by each neighbour in turn. That is where the odd corners come from.
import { draw, noise, lerp, smooth } from 'base/random.js';
import { YEAR } from 'base/world.js';

const TAU = Math.PI * 2,
  { hypot, max, min, abs, cos, sin, atan2, round, floor } = Math;
export const VERSION = 3,
  LIFT = 1.44; // how far the court of a close lies above the street
// The streets that go round, which are older than nobody remembers and stay clear, and the ground between them that is built on.
const WALLED = 95; // the year the walls and the streets inside them were made
export const AGE = 320; // how old a city is on the first day of play
// The two parts of a city that grow. rings: the streets that go round, which are older than anybody remembers and stay clear. bands: the ground
// between them that is built on. lanes: how far to each side a way inwards is clear, that from a gate, that from between the gates and the small one.
// fronts: where houses can stand along a street: [r, -1 looking inwards or 1 outwards]. behind: the ways behind the houses: [r, from which street, to which].
export const GROUND = {
  // Only the ways from the gates and the middle street are wide enough for two carts. The other two streets take one, and everything else is on foot.
  outer: {
    rings: [150, 186, 219],
    bands: [
      { lo: 142.1, hi: 147.5, against: 'terrace' },
      { lo: 152.1, hi: 182.4 },
      { lo: 189.3, hi: 216.6 },
      { lo: 221.1, hi: 229.6, against: 'wall' },
    ],
    ramp: 173.5, // so far out the ways up to the terrace reach, which are wider than the streets that lead to them
    fronts: [
      [152.2, -1],
      [182.3, 1],
      [189.4, -1],
      [216.5, 1],
      [221.2, -1], // with their backs to the wall
      [147.4, 1],
    ],
    behind: [
      [167.4, 150, 186],
      [203, 186, 219],
    ],
    well: 204,
    homes: [46, 300],
    dear: [0.92, 0.14, 150, 224],
  },
  // On the terrace, round the market: fewer and greater houses, and the market street stays wide.
  inner: {
    rings: [97, 128],
    bands: [
      { lo: 101.7, hi: 125.4 },
      { lo: 130.4, hi: 138.2, against: 'edge' },
    ],
    ramp: 0,
    fronts: [
      [101.8, -1],
      [125.3, 1],
      [130.5, -1],
    ],
    behind: [[113.4, 97, 128]],
    well: 114,
    homes: [24, 96],
    dear: [1.05, 0.7, 100, 138],
  },
};
const GATE = 213, // from here on there is room inside a gate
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
const ring = ([x, z], R) =>
  Array.from({ length: 8 }, (_, i) => [x + cos((i * TAU) / 8) * R, z + sin((i * TAU) / 8) * R]);
// A house or plot in one line of text, because a browser has little room: numbers of its corners in centimetres, each from the one before.
const facing = to => ({
    to,
    fx: round(cos(to / 1000) * 1000) / 1000,
    fz: round(sin(to / 1000) * 1000) / 1000,
  }),
  QUARTER = 1570.796, // of a turn, in the thousandths that `to` counts
  LISTS = {
    way: ['street', 'lane', 'alley'],
    against: [undefined, 'terrace', 'wall'],
    kind: ['house', 'back', 'shed', 'lean', 'court'],
    state: ['stands', 'empty', 'ruin', 'burnt'],
    mat: ['wood', 'daub', 'stone'],
    roof: ['thatch', 'shingle', 'turf', 'slab'],
    foot: [false, true],
    reused: [false, true],
    flues: [false, true],
    close: [false, true],
  },
  KEPT = {
    plots: ['id', 'to', 'way', 'means', 'side', 'since', 'free', 'why', 'gap', 'against', 'close'],
    houses:
      'id plot kind since state at mat foot reused roof floors top jetty door look means flues why turn over'.split(
        ' ',
      ),
  },
  line = (o, keys) => {
    let was = [0, 0];
    const at = [];
    for (const p of o.out) {
      const q = p.map(v => round(v * 100));
      at.push(...q.map((v, i) => (v - was[i]).toString(36)));
      was = q;
    }
    return `${at.join(' ')},${keys.map(k => (LISTS[k] ? LISTS[k].indexOf(o[k]) : (o[k] ?? ''))).join()}`;
  },
  unline = (text, keys) => {
    const [at, ...l] = text.split(','),
      n = at.split(' ').map(v => parseInt(v, 36)),
      out = [];
    for (let i = 0, x = 0, z = 0; i < n.length; i += 2) out.push([(x += n[i]) / 100, (z += n[i + 1]) / 100]);
    const o = { out, mid: middle(out) };
    keys.forEach((k, i) => (o[k] = LISTS[k] ? LISTS[k][l[i]] : l[i] === '' ? null : +l[i]));
    return o;
  };
// Everything is kept to the centimetre from the start, so that a world that was saved goes on exactly as one that was not.
const snap = o => o.map(p => p.map(v => round(v * 100) / 100)),
  short = v => round(v * 1000) / 1000;
const pol = (r, a) => [cos(a) * r, sin(a) * r],
  wrap = a => a - TAU * round(a / TAU);

export class Fabric {
  // from, to: which of the sixteen lanes the quarter lies between.
  // keep: ground that belongs to somebody else, [[r from, r to, a from, a to]].
  constructor(seed, from = 4, to = 8, keep = [], where = 'outer') {
    this.seed = seed;
    this.g = GROUND[where];
    const outer = (this.outer = where === 'outer');
    this.keep = keep;
    this.from = (from * TAU) / LANES;
    this.to = (to * TAU) / LANES;
    this.lanes = [];
    for (let l = from; l <= to; l++)
      this.lanes.push(
        l % 4 === 0
          ? { a: (l * TAU) / LANES, half: 3.6, ramp: 9.4, gate: 6.6 }
          : l % 2 === 0
            ? { a: (l * TAU) / LANES, half: 1.9, ramp: 5.4 }
            : { a: (l * TAU) / LANES, half: 1.1 },
      );
    // what has to stay open besides: the ways up, the places inside the gates, the fountains
    const across = (l, r0, r1, h) => [pol(r0, l.a), pol(r1, l.a)].flatMap((p, i) => [-1, 1].map(e => [p[0] - sin(l.a) * h * (i ? e : -e), p[1] + cos(l.a) * h * (i ? e : -e)])); // prettier-ignore
    this.kept = this.lanes.flatMap(l => [
      ...(l.ramp ? [outer ? across(l, 139, this.g.ramp, l.ramp) : across(l, 129, 141, l.ramp)] : []),
      ...(l.gate && outer ? [across(l, GATE, 231, l.gate)] : []),
    ]);
    for (let i = 0; i < 4 && outer; i++) {
      const a = ((2 * i + 0.75) * TAU) / 8;
      if (a > this.from && a < this.to) this.kept.push(ring(pol(146.2, a), 2.4));
    }
    // little squares along the middle street, where the stalls stand: side 1 is the outer one
    this.squares = (outer ? [0.127, 0.375, 0.623, 0.872] : []).map((u, i) => ({
      r: 186,
      a: this.from + u * (this.to - this.from),
      side: i % 2 ? -1 : 1,
      long: 12,
      deep: 5.7,
    }));
    for (const { r, a, side, long, deep } of this.squares) {
      const c = cos(a),
        n = sin(a),
        put = (u, v) => [c * (r + side * v) - n * u, n * (r + side * v) + c * u];
      this.kept.push([put(-long / 2, 0), put(long / 2, 0), put(long / 2, deep), put(-long / 2, deep)]);
    }
    for (const [r0, r1, a0, a1] of keep) this.kept.push([pol(r0, a0), pol(r1, a0), pol(r1, a1), pol(r0, a1)]);
    for (const o of this.kept) {
      if (area(o) < 0) o.reverse();
      o.mid = middle(o);
      o.R = max(...o.map(p => hypot(p[0] - o.mid[0], p[1] - o.mid[1])));
    }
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
    this.well = pol(this.g.well - 1 + 2 * r(), from + span * (0.36 + 0.05 * r()));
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
    const ways = this.outer
      ? [
          tread(pol(227, from + 0.05), w, -7 - 5 * r()),
          tread(w, pol(227, to - 0.05), -22 - 8 * r()),
          tread(w, pol(147, from + span * (0.42 + 0.04 * r())), 5 * (r() - 0.5)),
          tread(pol(152, from + span * (0.8 + 0.08 * r())), pol(222, from + span * (0.63 + 0.04 * r())), 5),
        ]
      : [
          tread(pol(128, from + 0.09), w, -5 * r()),
          tread(w, pol(128, to - 0.09 - 0.2 * r()), -6 - 4 * r()),
          tread(w, pol(97, from + span * (0.3 + 0.2 * r())), 3 * (r() - 0.5)),
        ];
    const thin = [2.4, 1.9, 2.6, 1.8].slice(0, ways.length),
      first = ways.length;
    // Behind the houses, from one lane to the next, and through between them: ways that are only as wide as whoever uses them.
    const n = this.lanes.length - 1,
      one = span / n;
    for (let l = 0; l < n; l++)
      for (const [mid, lo, hi] of this.g.behind) {
        const a = from + l * one,
          k = r() * 99,
          pts = [];
        for (let i = 0; i <= 14; i++)
          pts.push(pol(mid + 5 * noise(i / 4, k, 963) * sin((i * Math.PI) / 14), a + (one * i) / 14));
        ways.push(pts);
        thin.push(1.25 + 0.6 * r());
        for (const u of this.outer ? [0.18, 0.5, 0.8] : [0.28, 0.72]) {
          const at = a + one * (u + 0.1 * (r() - 0.5));
          ways.push(tread(pol(lo, at), pol(hi, at + 0.12 * one * (r() - 0.5)), 3 * (r() - 0.5)));
          thin.push(1.2 + 0.7 * r());
        }
      }
    this.alleys = ways.map((pts, i) => {
      let s = 0;
      const at = pts.map((p, j) => (s += j ? hypot(p[0] - pts[j - 1][0], p[1] - pts[j - 1][1]) : 0));
      return { i, pts, at, long: s, width: 0, thin: thin[i], old: i < first };
    });
    this.#ways();
    this.#tighten();
  }
  // All the ways on foot as one net: from any place in it the shortest way out to a street. Each knot: { x, z, on: next knot out, far, street }.
  #ways() {
    const lines = [
        ...this.alleys.map(w => w.pts),
        ...this.lanes.map(l =>
          (this.outer ? [140, 160, 172, 186, 203, 219, 226] : [90, 97, 112, 128, 139]).map(r => pol(r, l.a)),
        ),
      ],
      knots = [],
      knot = (x, z) => (knots.push({ x, z, to: [], far: 1e9, on: null, street: 0 }), knots.length - 1),
      join = (a, b) => {
        const d = hypot(knots[a].x - knots[b].x, knots[a].z - knots[b].z);
        knots[a].to.push([b, d]);
        knots[b].to.push([a, d]);
      },
      cuts = lines.map(l => l.slice(1).map(() => []));
    for (let i = 0; i < lines.length; i++)
      for (let j = i + 1; j < lines.length; j++)
        for (let a = 1; a < lines[i].length; a++)
          for (let b = 1; b < lines[j].length; b++) {
            const p = lines[i][a - 1],
              q = lines[i][a],
              u = lines[j][b - 1],
              v = lines[j][b];
            if (hypot(p[0] - u[0], p[1] - u[1]) > 50) continue;
            const x = q[0] - p[0],
              z = q[1] - p[1],
              X = v[0] - u[0],
              Z = v[1] - u[1],
              d = x * Z - z * X;
            if (abs(d) < 1e-9) continue;
            const s = ((u[0] - p[0]) * Z - (u[1] - p[1]) * X) / d,
              t = ((u[0] - p[0]) * z - (u[1] - p[1]) * x) / d;
            if (s < -0.01 || s > 1.01 || t < -0.01 || t > 1.01) continue;
            const k = knot(p[0] + x * s, p[1] + z * s);
            cuts[i][a - 1].push([s, k]);
            cuts[j][b - 1].push([t, k]);
          }
    lines.forEach((l, i) => {
      let was = knot(...l[0]);
      for (let a = 1; a < l.length; a++) {
        const L = hypot(l[a][0] - l[a - 1][0], l[a][1] - l[a - 1][1]),
          n = max(1, round(L / 2.5)),
          all = [...cuts[i][a - 1]];
        for (let j = 1; j <= n; j++)
          all.push([j / n, knot(lerp(l[a - 1][0], l[a][0], j / n), lerp(l[a - 1][1], l[a][1], j / n))]);
        for (const [, k] of all.sort((a, b) => a[0] - b[0])) {
          const p = knots[was],
            q = knots[k];
          // where it crosses a street there is a way out
          const R = this.g.rings.find(R => (hypot(p.x, p.z) - R) * (hypot(q.x, q.z) - R) <= 0);
          if (R) {
            const u = (hypot(p.x, p.z) - R) / (hypot(p.x, p.z) - hypot(q.x, q.z) || 1),
              o = knot(lerp(p.x, q.x, u), lerp(p.z, q.z, u));
            Object.assign(knots[o], { far: 0, street: R });
            join(was, o);
            join(o, k);
          } else join(was, k);
          was = k;
        }
      }
    });
    const todo = knots.filter(k => k.street);
    while (todo.length) {
      const k = todo.shift();
      for (const [j, d] of k.to) {
        const n = knots[j];
        if (n.far > k.far + d + 1e-6) {
          Object.assign(n, { far: k.far + d, on: k, street: k.street });
          todo.push(n);
        }
      }
    }
    this.net = knots.filter(k => k.street);
  }
  // Paths begin wide. Whoever builds beside one takes a little of it.
  #tighten() {
    const { year } = this.s;
    for (const w of this.alleys) {
      w.width = lerp(w.old ? 5.4 : 2.6, w.thin, smooth(20, 190, year));
      w.strips = w.pts.slice(1).map((q, j) => strip(w.pts[j], q, w.width / 2));
    }
    this.court = ring(this.well, lerp(9, 5, smooth(30, 200, year)));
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
    if (this.s.day !== null && this.log.length > 160) this.log.splice(0, this.log.length - 160);
    return e;
  }
  // What the ground is worth, 0 to 1. Nobody drew any districts: it is dear near the market and where carts pass, less so down an alley, and
  // cheapest under the wall and by the gates, where everything arrives and nobody stays. A good street can have a poor alley behind it.
  dear(x, z, way = 'street') {
    const r = hypot(x, z),
      a = atan2(z, x);
    const [most, least, lo, hi] = this.g.dear;
    let v = lerp(most, least, smooth(lo, hi, r)) + 0.22 * noise(x / 38, z / 38, 965 + (this.seed % 97));
    if (way === 'street' && abs(r - 186) < 6) v += 0.14;
    for (const l of this.lanes) if (l.gate && abs(wrap(a - l.a)) * r < 13) v += r < 200 ? 0.16 : -0.14;
    if (way === 'alley') v -= 0.24;
    else if (way === 'lane') v -= 0.08;
    return min(1, max(0, v));
  }
  // ------------------------------------------------------------------ room to build
  // Keeps an outline off the streets, the lanes and the walls. at: the point it has to keep.
  #clear(o, at) {
    const r = hypot(...at),
      a = atan2(at[1], at[0]),
      c = cos(a),
      s = sin(a),
      walled = this.s.year >= WALLED,
      band = walled
        ? this.g.bands.find(b => r > b.lo - 0.1 && r < b.hi + 0.1)
        : { lo: this.g.bands[0].lo + 0.9, hi: this.g.bands.at(-1).hi - 0.6 };
    if (!band) return null;
    o = clip(o, c, s, band.hi);
    // whoever has a wide front follows the bend
    for (const e of [-0.07, -0.035, 0.035, 0.07])
      if (o.length > 2) o = clip(o, cos(a + e), sin(a + e), band.hi);
    if (o.length > 2) o = clip(o, -c, -s, -band.lo);
    for (const l of this.lanes) {
      if (o.length < 3) return null;
      const nx = -sin(l.a),
        nz = cos(l.a),
        v = at[0] * nx + at[1] * nz;
      o = v > 0 ? clip(o, -nx, -nz, -l.half) : clip(o, nx, nz, -l.half);
    }
    for (const k of this.kept)
      if (o?.length > 2 && hypot(k.mid[0] - at[0], k.mid[1] - at[1]) < k.R + 24) o = giveWay(o, k, 0, at);
    if (!o) return null;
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
  #place() {
    const p = this.#beside();
    if (this.s.year >= WALLED) p.means = this.dear(p.x, p.z, p.way);
    return p;
  }
  // Somewhere beside a way: a threshold and which way the house will look. Paths first, then the streets too.
  #beside() {
    const r = () => this.#r(),
      walled = this.s.year >= WALLED,
      k = r();
    if (!walled || k < 0.5) {
      const w =
          this.alleys[floor(r() * (this.s.year < 30 ? 3 : walled ? this.alleys.length : this.outer ? 4 : 3))],
        p = this.along(w, r() * w.long),
        side = r() < 0.5 ? -1 : 1,
        nx = -p.tz * side,
        nz = p.tx * side,
        v = w.width / 2 + 0.12 + 0.5 * r() * r();
      return { x: p.x + nx * v, z: p.z + nz * v, fx: -nx, fz: -nz, way: 'alley', means: 0.12 };
    }
    if (k < 0.6) {
      const l = this.lanes[floor(r() * this.lanes.length)],
        side = l === this.lanes[0] ? 1 : l === this.lanes.at(-1) ? -1 : r() < 0.5 ? 1 : -1,
        b = this.g.bands[this.outer ? (r() < 0.5 ? 1 : 2) : 0],
        R = lerp(b.lo + 3, b.hi - 3, r()),
        nx = -sin(l.a) * side,
        nz = cos(l.a) * side,
        v = (R < this.g.ramp ? (l.ramp ?? l.half) : l.half) + 0.05 + 0.3 * r();
      return {
        x: cos(l.a) * R + nx * v,
        z: sin(l.a) * R + nz * v,
        fx: -nx,
        fz: -nz,
        way: 'lane',
        means: 0,
      };
    }
    const [R, f] = this.g.fronts[floor(r() * this.g.fronts.length)],
      a = lerp(this.from, this.to, r()),
      v = R - f * 0.9 * r() * r();
    return { x: cos(a) * v, z: sin(a) * v, fx: cos(a) * f, fz: sin(a) * f, way: 'street', means: 0.4 };
  }
  // Somebody takes a piece of ground beside a way and builds on it.
  #settle(at = this.#place(), why) {
    const r = () => this.#r(),
      { s } = this,
      early = 1 - smooth(60, 190, s.year),
      wide = lerp(4.6 + 4.6 * r() + 2.6 * at.means + (this.outer ? 0 : 2.5), 12 + 7 * r(), early * r()),
      deep = lerp(7 + 8 * r(), 9 + 13 * r(), early),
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
    if (!o || area(o) < lerp(15, 26, early) || narrow(o) < lerp(3.1, 3.6, early)) return null; // later any corner will do
    const F = this.#front(o, fx, fz);
    if (!F || F.long < lerp(2.6, 3.2, early)) return null;
    const p = this.#plot(o, fx, fz, at.way, min(1, max(0, at.means + 0.4 * (r() - 0.5))), why);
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
      ...facing(round(atan2(fz, fx) * 1000)),
      way,
      means: short(means),
      side: this.#r() < 0.5 ? 1 : -1,
      mid,
      R: max(...out.map(p => hypot(p[0] - mid[0], p[1] - mid[1]))),
      since: this.now,
      free: null, // the year it was left without a house, and why
      why: null,
      close: false, // whether there is a little court in it that several homes share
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
    if (o.length < 3 || area(o) < 14 || narrow(o) < 3) return null;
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
      q = r() + 0.95 * (means - 0.45) + 0.45 * late + (old ? 0.25 : 0) - (kind === 'house' ? 0 : 0.35),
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
        kind === 'house' ? 1 + (r() < 0.08 + late * (0.1 + 1.1 * means)) + (r() < 0.5 * late * means) : 1,
      jetty:
        mat === 'daub' && kind === 'house' && r() < 0.5
          ? short((p.way === 'street' ? 0.45 : 0.25) + 0.3 * r())
          : 0,
      door: F.long < 3.4 ? 0.5 : short(0.28 + 0.44 * r()),
      look: short(r()),
      means: short(means),
      flues: mat === 'stone' || late * means > 0.25,
      size: short(a),
      turn: p.turn ?? 0, // which way it looks, in quarters of a turn from its plot
      over: p.over ?? 0, // on which side its upper floors go over a passage
      top: 0, // how many of its floors were put on later
    };
    if (kind === 'court') h.floors = 1 + (r() < 0.3 + 0.7 * means) + (r() < 0.5 * late);
    if (h.over) h.floors = max(2, h.floors);
    else if (a < 24) h.floors = min(h.floors, 2);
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
  // How a close lies in its plot. u goes along the street from the passage, v away from it. A passage as wide as one person beside the first
  // house, a turn, some steps, and the court; two rows of homes with their backs or fronts to it.
  layout(p) {
    const fx = cos(p.to / 1000), // p.fx is rounded, which so far from the middle is ten centimetres
      fz = sin(p.to / 1000),
      tx = -fz * p.side,
      tz = fx * p.side,
      low = -reach(p.out, -tx, -tz),
      wide = reach(p.out, tx, tz) - low,
      face = reach(p.out, fx, fz),
      deep = face + reach(p.out, -fx, -fz),
      at = (u, v) => [tx * (low + u) + fx * (face - v), tz * (low + u) + fz * (face - v)],
      box = (u0, u1, v0, v1) => {
        const o = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
        return area(o) < 0 ? o.reverse() : o;
      },
      pass = 1.6,
      leg = 2.9,
      turn = 1.35,
      front = deep * 0.355,
      back = deep * 0.655,
      left = pass + leg,
      right = wide - max(3.4, wide * 0.27),
      half = (pass + wide) / 2;
    return {
      cells: [
        { out: box(pass, half, 0, front), over: -p.side },
        { out: box(half, wide, 0, front) },
        { out: box(0, wide / 2, back, deep), court: true },
        { out: box(wide / 2, wide, back, deep), court: true },
        { out: box(right, wide, front, back), court: true, turn: -p.side },
        { out: box(0, left, front + turn, back), court: true, turn: p.side },
      ],
      court: box(left, right, front, back),
      ways: [box(0, pass, -0.3, front + turn), box(pass, left, front, front + turn)],
      // from the street to where the court begins
      walk: [at(pass / 2, -0.7), at(pass / 2, front + turn / 2), at(left + 0.5, front + turn / 2)],
      steps: Array.from({ length: 8 }, (_, i) => ({
        at: at(pass + 0.25 + ((i + 0.5) * (leg - 0.25)) / 8, front + turn / 2),
        run: (leg - 0.25) / 8,
        wide: turn,
        high: ((i + 1) * LIFT) / 8,
      })),
      along: [tx, tz],
      from: tx * at(pass + 0.25, 0)[0] + tz * at(pass + 0.25, 0)[1],
      leg: leg - 0.25,
    };
  }
  closes() {
    if (this.known?.of !== this.s.plots.length + 1e4 * this.s.next) {
      const l = this.s.plots.filter(p => p.close).map(p => ({ p, ...this.layout(p) }));
      this.known = { of: this.s.plots.length + 1e4 * this.s.next, l };
    }
    return this.known.l;
  }
  // How far the ground there lies above the street.
  lift(x, z) {
    for (const c of this.closes()) {
      const u = x - c.p.mid[0],
        v = z - c.p.mid[1];
      if (u * u + v * v > c.p.R * c.p.R) continue;
      if (inside(c.court, x, z, -0.01)) return LIFT;
      if (inside(c.ways[1], x, z, -0.01))
        return LIFT * min(1, max(0, (x * c.along[0] + z * c.along[1] - c.from) / c.leg));
    }
    return 0;
  }
  // Yards that lie together are bought up and built full, with one way in for all of them.
  #close() {
    const r = () => this.#r(),
      { s } = this,
      at = this.#place(),
      wide = 12.6 + 2.6 * r(),
      deep = 12.2 + 2.2 * r(),
      { fx, fz } = at,
      put = (u, v) => [at.x - fz * u - fx * v, at.z + fx * u - fz * v];
    if (at.way === 'lane') return null;
    let o = [put(-wide / 2, 0), put(wide / 2, 0), put(wide / 2, deep), put(-wide / 2, deep)];
    if (area(o) < 0) o.reverse();
    const m = middle(o),
      free = this.#clear(o, m);
    if (!free || area(free) < wide * deep - 0.3) return null;
    if (!apart(o, this.court) || this.alleys.some(w => w.strips.some(b => !apart(o, b, 0.03)))) return null;
    const there = s.plots.filter(
        p => hypot(p.mid[0] - m[0], p.mid[1] - m[1]) < p.R + 12 && !apart(o, p.out, 0.03),
      ),
      homes = s.houses.filter(h => h.state === 'stands' && there.some(p => p.id === h.plot));
    if (there.some(p => p.close || p.against) || homes.length > (s.day === null ? 5 : 1)) return null;
    if (homes.some(h => s.year - h.since < 8)) return null;
    const e = this.note('close', m);
    for (const p of there) {
      for (const h of s.houses.filter(h => h.plot === p.id)) this.#gone(h);
      s.plots.splice(s.plots.indexOf(p), 1);
    }
    const p = this.#plot(o, fx, fz, at.way, at.means);
    p.close = true;
    p.gap = 0;
    s.plots.push(p);
    this.#fill(p, e);
    return p;
  }
  // Where along its front a home has its door, so that it opens onto the court.
  #onto(p, h) {
    const F = this.#front(h.out, h.fx, h.fz),
      tx = (F.q[0] - F.p[0]) / F.long,
      tz = (F.q[1] - F.p[1]) / F.long,
      l = this.layout(p).court.map(c => ((c[0] - F.p[0]) * tx + (c[1] - F.p[1]) * tz) / F.long),
      a = max(0.1, min(...l) + 0.9 / F.long),
      b = min(0.9, max(...l) - 0.9 / F.long);
    return short(min(max(h.door, a), b));
  }
  // Every home of a close that isn't there, or is only a ruin, is built.
  #fill(p, why) {
    const { s } = this;
    p.free = null;
    for (const { out, court, turn = 0, over = 0 } of this.layout(p).cells) {
      const m = middle(out),
        was = s.houses.find(h => h.plot === p.id && hypot(h.mid[0] - m[0], h.mid[1] - m[1]) < 0.5);
      if (was && (was.state === 'stands' || was.state === 'empty')) continue;
      if (was) this.#gone(was);
      const at = {
        ...p,
        ...facing(p.to + round(turn * QUARTER)),
        turn,
        over,
        means: p.means * (court ? 0.8 : 1),
      };
      const h = this.#house(at, out, court ? 'court' : 'house', why);
      if (court && h && !turn) h.door = this.#onto(p, h);
    }
  }
  // Half a garden is sold to somebody who builds on it.
  #divide() {
    const r = () => this.#r(),
      { s } = this,
      l = [];
    const of = new Map(s.houses.filter(h => h.kind === 'house').map(h => [h.plot, h]));
    for (const p of s.plots) {
      const h = !p.free && of.get(p.id);
      if (!h || p.close) continue;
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
    p.R = max(...p.out.map(q => hypot(q[0] - p.mid[0], q[1] - p.mid[1])));
    this.note('divided', n.mid, { what: n.id });
    return n;
  }
  // Against the city wall, or the wall of the terrace above.
  #lean() {
    const r = () => this.#r(),
      b = this.g.bands[r() < 0.72 ? 3 : 0],
      out = b.against === 'wall',
      a = lerp(this.from, this.to, r()),
      w = 3 + 4.5 * r(),
      d = out ? 5 + 3.4 * r() : 3.4 + 2.2 * r(),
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
  // Ground that was given to somebody else after this was saved, such as the cathedral: whoever built there has moved.
  #cede(keep = []) {
    const s = this.s,
      // the same corners as in the constructor: whatever may be built there may also stay
      grounds = keep.map(([r0, r1, a0, a1]) => [pol(r0, a0), pol(r1, a0), pol(r1, a1), pol(r0, a1)]),
      on = q => grounds.some(o => inside(o, ...q, 0.5));
    for (const p of s.plots.filter(p => on(p.mid) || p.out.some(on))) {
      for (const h of s.houses.filter(h => h.plot === p.id)) this.#gone(h);
      s.plots.splice(s.plots.indexOf(p), 1);
    }
  }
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
    if (p.close) return (this.#fill(p, why), p);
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
          this.g.bands.some(b =>
            all[0].out.every(q => {
              const r = hypot(...q);
              return r > b.lo - 0.25 && r < b.hi + 0.25;
            }),
          ) &&
          !this.g.bands.some(
            b => b.against && hypot(...all[0].mid) > b.lo - 0.1 && hypot(...all[0].mid) < b.hi,
          );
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
      [first, most] = this.g.homes,
      n = first * smooth(0, 110, y) + most * smooth(WALLED, 300, y) + 14 * smooth(300, 420, y);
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
    for (let i = 0, room = true; i < n && room; i++) {
      room = false; // whoever finds none has looked everywhere, and nobody else tries this year
      for (let k = 0; k < 24 && !room; k++) {
        const q = r();
        room = !!(
          (q < 0.3 && this.#reuse()) ||
          (q < 0.45 && this.#again()) ||
          (q < 0.72 ? this.#settle() : q < 0.88 ? this.#divide() : s.year > 130 && this.#behind(false))
        );
      }
    }
    if (this.outer && s.year > WALLED + 25 && chance(0.9))
      for (let i = 0; i < 1 + 2 * smooth(WALLED, 250, s.year); i++) this.#lean();
    if (s.year > 60 && chance(0.7)) this.#behind(true);
    if (s.year > 130 && chance(0.12) && s.plots.filter(p => p.close).length < 6)
      for (let k = 0; k < 120 && !this.#close(); k++);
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
          h.floors < 4 &&
          h.size > 20 &&
          this.#dearer(h) &&
          chance(0.0022 * (0.3 + 2 * h.means) * (h.mat === 'stone' ? 5 : 1.5) * smooth(120, 240, s.year))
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
  // Whether the ground is worth another floor.
  #dearer(h) {
    const v = this.dear(h.mid[0], h.mid[1], h.way);
    return v > 0.3 && h.floors < (v > 0.6 ? 4 : 3);
  }
  // Up, where there is no room beside. On an old house it is never what the house is made of, but boards, and in a hurry.
  #higher(h) {
    h.floors++;
    if (h.mat === 'stone' || this.s.year - h.since > 12) {
      h.top = (h.top ?? 0) + 1;
      if (h.roof === 'slab' || (h.roof === 'thatch' && this.s.rule)) h.roof = 'shingle';
    }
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
    if (p.close) return this.#fill(p, e);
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
      l =
        min(h.kind === 'court' ? 0.8 : 1.9, F.long * (h.door > 0.5 ? h.door : 1 - h.door)) *
        (h.door > 0.5 ? -1 : 1),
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
        street: this.g.rings.reduce((b, s) => (abs(s - r) < abs(b - r) ? s : b)),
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
    if (h.kind === 'court') via.push(...this.layout(this.plot(h)).walk);
    if (h.way !== 'street') {
      const from = via[0] ?? [x, z],
        side = h.id % 2 ? 1 : -1,
        path = [];
      let k = null,
        near = 1e9;
      for (const n of this.net) {
        const e = hypot(n.x - from[0], n.z - from[1]);
        if (e < near) [k, near] = [n, e];
      }
      if (k) d.street = k.street;
      for (let was = k; k; was = k, k = k.on) {
        // round the well, not through it
        const e = hypot(k.x - this.well[0], k.z - this.well[1]),
          next = k.on ?? was,
          L = hypot(next.x - k.x, next.z - k.z) || 1,
          v = side * max(0, 2.2 - e);
        path.unshift([k.x - ((next.z - k.z) / L) * v, k.z + ((next.x - k.x) / L) * v]);
      }
      via.unshift(...path);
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
      squares: this.squares,
      alleys: this.alleys.map(w => ({ pts: w.pts, width: w.width })),
      empty: this.s.plots.filter(p => p.free !== null).map(p => ({ out: p.out, mid: p.mid, since: p.free })),
    };
  }
  // ------------------------------------------------------------------ keeping it
  save() {
    const { plots, houses, ...s } = this.s;
    return {
      ...s,
      luck: { ...s.luck },
      plots: plots.map(p => line(p, KEPT.plots)),
      houses: houses.map(h => line(h, KEPT.houses)),
      log: this.log.slice(-24).map(e => ({ ...e, at: e.at.map(v => round(v)) })),
    };
  }
  static load(o, from, to, keep, where) {
    if (o.v !== VERSION) throw new Error(`a quarter of form ${o.v}`);
    const f = new Fabric(o.seed, from, to, keep, where),
      { log, ...s } = structuredClone(o);
    s.plots = s.plots.map(l => {
      const p = unline(l, KEPT.plots);
      p.R = max(...p.out.map(q => hypot(q[0] - p.mid[0], q[1] - p.mid[1])));
      return Object.assign(p, facing(p.to));
    });
    const of = new Map(s.plots.map(p => [p.id, p]));
    s.houses = s.houses.map(l => {
      const h = unline(l, KEPT.houses),
        { to, way } = of.get(h.plot),
        { fx, fz } = facing(to + round(h.turn * QUARTER));
      return Object.assign(h, { fx, fz, way, size: short(area(h.out)) });
    });
    f.s = s;
    f.log = log ?? [];
    f.#tighten();
    f.#cede(keep);
    return f;
  }
}

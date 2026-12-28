// Paths that nobody laid: where the same feet go again and again the grass gives up, and where nobody goes any more it comes back.
// A path is a net of points with a line between each two that somebody has gone straight between. Whoever walks close to a point that is there
// already counts as having come by it, so that many walks which are not quite the same make one path and not a broad smear.
//   t.step(who, x, z, day)   every so often while somebody walks; t.lift(who) when they were carried somewhere, or stop leaving a track
//   t.lay(id, points, share, day, wide)  a way that people who live there take every day: share is how bare that keeps it, 0 to 1; wide: how many
//                            metres more to either side, for a place where they stand and work all day. Not saved: say it again
//   t.at(x, z, day)          how bare the ground is there, 0 to 1. Quick: a game asks it for every spot of its ground
//   t.changed(day)           [[x0, z0, x1, z1], ...]: where it would now look different from when this was last asked, or null
//   t.save(day), t.load(l)
// The ground is asked for far more often than anybody walks, so it only ever looks into the small square that a spot lies in.
import { noise, smooth } from './random.js';

export const STRIDE = 3, // from one point to the next
  SNAP = 1.7, // how close to a point counts as passing it
  ONCE = 0.085, // what going there once does, on ground that is still whole
  HALF = 14, // days until half of it has grown over
  SHOWS = 0.3; // less than this is only bent grass
const TILE = 16,
  REACH = 1.5, // how far from its middle a path can still be made out
  MOST = 900, // lines that are kept; past that the faintest go
  { floor, hypot, max, min } = Math,
  key = (i, j) => i * 73856093 + j,
  tileOf = v => floor(v / TILE),
  STEPS = 5; // in how many stages a path is seen to come and go

export class Treads {
  constructor() {
    this.clear();
  }
  clear() {
    this.points = new Map(); // by the square of STRIDE they are in: [{ x, z, n }]
    this.lines = new Map(); // by the numbers of their two ends: { a, b, w: how worn, day: on which day that was so }
    this.tiles = new Map(); // which lines can be seen from each square of the ground
    this.last = new Map(); // where everybody was: the point they came by last
    this.laid = new Map();
    this.next = 1;
    this.fresh = [];
  }
  // How worn a line is by now.
  static worn = (l, day) => (l.kept ?? 0) + (l.w ? l.w * 0.5 ** (max(0, day - l.day) / HALF) : 0);

  #point(x, z) {
    const i = floor(x / STRIDE),
      j = floor(z / STRIDE);
    let best = null,
      d = SNAP;
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const p of this.points.get(key(a, b)) ?? []) {
          const e = hypot(p.x - x, p.z - z);
          if (e < d) {
            d = e;
            best = p;
          }
        }
    return best;
  }
  #add(x, z) {
    const k = key(floor(x / STRIDE), floor(z / STRIDE)),
      p = { x, z, n: this.next++, of: 0 };
    (this.points.get(k) ?? this.points.set(k, []).get(k)).push(p);
    return p;
  }
  #line(a, b) {
    const k = a.n < b.n ? a.n * 1e6 + b.n : b.n * 1e6 + a.n;
    let l = this.lines.get(k);
    if (!l) {
      l = { k, a, b, w: 0, day: 0, shown: 0, vx: b.x - a.x, vz: b.z - a.z };
      l.o = 1 / (l.vx * l.vx + l.vz * l.vz || 1);
      this.lines.set(k, l);
      a.of++;
      b.of++;
      this.#tiled(l, t => t.push(l));
    }
    return l;
  }
  #tiled(l, f) {
    const { a, b } = l,
      r = REACH + (l.wide ?? 0);
    for (let i = tileOf(min(a.x, b.x) - r); i <= tileOf(max(a.x, b.x) + r); i++)
      for (let j = tileOf(min(a.z, b.z) - r); j <= tileOf(max(a.z, b.z) + r); j++) {
        const k = key(i, j),
          t = this.tiles.get(k) ?? this.tiles.set(k, []).get(k);
        f(t);
        if (!t.length) this.tiles.delete(k);
      }
  }
  #drop(l) {
    this.lines.delete(l.k);
    this.#tiled(l, t => {
      const i = t.indexOf(l);
      if (i >= 0) t.splice(i, 1);
    });
    for (const p of [l.a, l.b])
      if (!--p.of) {
        const k = key(floor(p.x / STRIDE), floor(p.z / STRIDE)),
          left = this.points.get(k).filter(q => q !== p);
        if (left.length) this.points.set(k, left);
        else this.points.delete(k);
        for (const [who, q] of this.last) if (q === p) this.last.delete(who);
      }
  }
  // by: how much more or less than one pair of feet this counts for, such as 3 for a cow.
  step(who, x, z, day, by = 1) {
    const was = this.last.get(who),
      gone = was ? hypot(x - was.x, z - was.z) : 0;
    if (was && gone > STRIDE * 2.5) return void this.last.set(who, this.#point(x, z) ?? this.#add(x, z)); // carried there
    let p = this.#point(x, z);
    if (!p) {
      if (was && gone < STRIDE) return;
      p = this.#add(x, z);
    }
    if (p === was) return;
    this.last.set(who, p);
    if (!was) return;
    const l = this.#line(was, p),
      w = Treads.worn({ w: l.w, day: l.day }, day);
    l.w = min(1, w + ONCE * by * (1 - 0.6 * w));
    l.day = day;
    if (this.lines.size > MOST * 1.1) this.#thin(day);
  }
  lift(who) {
    this.last.delete(who);
  }
  #thin(day) {
    const l = [...this.lines.values()]
      .filter(q => !q.kept)
      .sort((a, b) => Treads.worn(a, day) - Treads.worn(b, day));
    for (const q of l.slice(0, max(0, this.lines.size - MOST))) this.#gone(q);
  }
  #gone(l) {
    if (l.shown) this.fresh.push(this.#box(l));
    this.#drop(l);
  }
  // The same id again changes it; without points it is given up, and grows over from how bare it was.
  lay(id, points, share = 0.7, day = 0, wide = 0) {
    const old = this.laid.get(id),
      now = [];
    if (points) {
      let was = null;
      for (let i = 0; i < points.length; i++) {
        const [x, z] = points[i],
          [px, pz] = points[max(0, i - 1)],
          n = max(1, Math.round(hypot(x - px, z - pz) / STRIDE));
        for (let q = i ? 1 : n; q <= n; q++) {
          const X = px + ((x - px) * q) / n,
            Z = pz + ((z - pz) * q) / n,
            p = this.#point(X, Z) ?? this.#add(X, Z);
          if (was && was !== p) now.push(this.#line(was, p));
          was = p;
        }
      }
      for (const l of now) {
        (l.by ??= new Map()).set(id, share);
        if (wide > (l.wide ?? 0)) {
          this.#tiled(l, t => t.splice(t.indexOf(l), 1));
          l.wide = wide;
          this.#tiled(l, t => t.push(l));
        }
      }
    }
    for (const l of old ?? [])
      if (!now.includes(l)) {
        l.by.delete(id);
        if (!points) {
          l.w = max(Treads.worn({ w: l.w, day: l.day }, day), share);
          l.day = day;
        }
      }
    for (const l of new Set([...(old ?? []), ...now])) l.kept = l.by?.size ? max(...l.by.values()) : 0;
    if (points) this.laid.set(id, now);
    else this.laid.delete(id);
  }
  at(x, z, day) {
    const t = this.tiles.get(key(tileOf(x), tileOf(z)));
    if (!t) return 0;
    let most = 0,
      n = 9;
    for (const l of t) {
      const { a } = l,
        u = max(0, min(1, ((x - a.x) * l.vx + (z - a.z) * l.vz) * l.o)),
        d = max(0, hypot(x - a.x - l.vx * u, z - a.z - l.vz * u) - (l.wide ?? 0));
      if (d > REACH) continue;
      const w = Treads.worn(l, day);
      if (w < SHOWS) continue;
      if (n === 9) n = 0.4 * noise(x / 1.7, z / 1.7, 1971) + 0.25 * noise(x / 0.6, z / 0.6, 1972);
      // a path that is hardly begun is a line one foot wide with gaps in it
      most = max(
        most,
        min(1, 0.3 + (0.8 * (w - SHOWS)) / (1 - SHOWS)) *
          smooth(0.28 + 0.5 * min(1, w), 0.06 + 0.3 * min(1, w), d + n * (1.1 - 0.5 * w)),
      );
    }
    return min(1, most);
  }
  #box = (l, r = REACH + (l.wide ?? 0)) => [min(l.a.x, l.b.x) - r, min(l.a.z, l.b.z) - r, max(l.a.x, l.b.x) + r, max(l.a.z, l.b.z) + r]; // prettier-ignore
  changed(day) {
    const out = this.fresh;
    this.fresh = [];
    for (const l of this.lines.values()) {
      const w = Treads.worn(l, day),
        s = w < SHOWS ? 0 : 1 + floor(min(0.999, (w - SHOWS) / (1 - SHOWS)) * STEPS);
      if (s !== l.shown) {
        l.shown = s;
        out.push(this.#box(l));
      }
      if (w < 0.02 && !l.by?.size) this.#drop(l);
    }
    return out.length ? out : null;
  }
  save(day) {
    const l = [];
    for (const q of this.lines.values()) {
      const w = Treads.worn({ w: q.w, day: q.day }, day);
      if (w > 0.05) l.push([q.a.x, q.a.z, q.b.x, q.b.z].map(v => Math.round(v * 10) / 10).concat(Math.round(w * 100) / 100)); // prettier-ignore
    }
    return { day, l };
  }
  load(o) {
    this.clear();
    const at = (x, z) => {
      const p = this.#point(x, z);
      return p && hypot(p.x - x, p.z - z) < 0.2 ? p : this.#add(x, z);
    };
    for (const [ax, az, bx, bz, w] of o?.l ?? []) {
      const l = this.#line(at(ax, az), at(bx, bz));
      l.w = w;
      l.day = o.day;
    }
  }
}

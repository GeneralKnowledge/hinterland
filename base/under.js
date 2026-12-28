// A space underground, as something that can be asked: where there is air, how high floor and roof are, whether somebody of a certain size
// fits, which way leads from one place to another. No drawing in it: cavern.js draws one, rooms.js lets people in and out by its doors.
// It is told as passages and halls that run into each other, so one may lie over another, and any number of doors may lead outside.
//   passage: { a: [x, y, z], b: [x, y, z], w, h, w1, h1, box }   y is the floor. w: half as wide, h: as high, at a; w1, h1 at b. box: with
//                                                                 upright sides, as a stream cuts them, and not round
//                                                                 bed: only a channel in the floor of another one
//   hall:    { at: [x, y, z], w, d, h }                           w, d: half as wide along x and z
//   heap:    { heap: [x, y, z], r, h }                            what has fallen from the roof: a cone of rubble on that floor
//   pillar:  { pillar: [x, z], r }                                rock left standing
// Everything is in metres and in the frame of the space itself, which has +y up. Anything else that has the same questions
// (open, floor, roof, fits, way, doors, push, clear) can be walked in just as well.
import { noise3 } from './random.js';

const CELL = 2,
  NEAR = 1.7, // how far from a wall the distance to it is still known
  MELT = 0.9,
  key = (i, j, k) => ((i + 512) * 1024 + j + 512) * 1024 + k + 512,
  NONE = [];
export const STAND = 1.8, // how tall somebody is, and how low they can go: on hands and knees
  CRAWL = 1.0,
  WIDE = 0.42, // half as wide as they are
  LEDGE = 0.62, // how high they can step
  PORCH = 2.8;

export class Under {
  // doors: [{ x, y, z, yaw, w, tall, z0 }], front to -z, as rooms.js has them. The space goes on for PORCH metres outside each, and is shut there:
  // so somebody coming in has room behind them for the camera, and turning round on the threshold is not going out and in again. links: [{ a, b, w, h, pts }] between named nodes { id: [x, y, z] };
  // w and h are the narrowest there, as wide and as high. rough: how uneven the rock is, 0 for what was cut straight.
  constructor({ parts, doors = [], nodes = {}, links = [], posts = [], rough = 1, seed = 1 }) {
    Object.assign(this, { doors, nodes, links, posts, rough, seed });
    this.air = [];
    this.rock = [];
    this.lo = [1e9, 1e9, 1e9];
    this.hi = [-1e9, -1e9, -1e9];
    for (const p of parts) this.#take(p);
    this.cells = new Map();
    this.floorAt = 0; // what d() found besides: the floor of the passage a place is in, and which passage
    this.part = null;
    this.span = 0; // how far along it, 0..1
    this.shut = doors.map(d => ({
      d,
      s: Math.sin(d.yaw),
      c: Math.cos(d.yaw),
      z: (d.z0 ?? 0) - PORCH,
      r: d.w + 5,
    }));
  }
  #take(p) {
    if (p.heap || p.pillar) return this.rock.push(p);
    const q = { box: false, ...p };
    if (p.at) {
      q.c = p.at;
      q.lo = [p.at[0] - p.w, p.at[1] - 0.5, p.at[2] - p.d];
      q.hi = [p.at[0] + p.w, p.at[1] + p.h, p.at[2] + p.d];
      q.size = Math.min(p.w, p.d, p.h);
    } else {
      const { a, b, w, h, w1 = w, h1 = h } = p,
        r = Math.max(w, w1);
      Object.assign(q, { w1, h1, vx: b[0] - a[0], vy: b[1] - a[1], vz: b[2] - a[2] });
      q.long = q.vx * q.vx + q.vz * q.vz;
      q.steep = q.vy * q.vy > 2 * q.long; // a shaft: there is no floor in it but its foot
      q.lo = [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - (q.steep ? r : 0.5), Math.min(a[2], b[2]) - r];
      q.hi = [Math.max(a[0], b[0]) + r, Math.max(a[1] + h, b[1] + h1), Math.max(a[2], b[2]) + r];
      q.size = Math.min(w, w1, h / 1.6, h1 / 1.6);
    }
    for (let i = 0; i < 3; i++) {
      this.lo[i] = Math.min(this.lo[i], q.lo[i]);
      this.hi[i] = Math.max(this.hi[i], q.hi[i]);
    }
    this.air.push(q);
  }
  // Which passages come near a cell; worked out when somebody first asks.
  #cell(x, y, z) {
    const i = Math.floor(x / CELL),
      j = Math.floor(y / CELL),
      k = Math.floor(z / CELL),
      id = key(i, j, k);
    let l = this.cells.get(id);
    if (!l) {
      const m = NEAR + MELT,
        a = [i * CELL - m, j * CELL - m, k * CELL - m],
        b = a.map(v => v + CELL + 2 * m);
      l = this.air.filter(p => p.lo.every((v, n) => v < b[n]) && p.hi.every((v, n) => v > a[n]));
      // of those, the ones that really are near, from the middle of the cell
      const c = [i + 0.5, j + 0.5, k + 0.5].map(v => v * CELL),
        far = CELL * 0.87;
      l = l.filter(p => p.steep || this.#one(p, ...c) < far * 1.3 + (p.bed ? 0.4 : NEAR + MELT));
      if (!l.length) l = NONE;
      this.cells.set(id, l);
    }
    return l;
  }
  // How far from one passage, below 0 inside. F: its floor there.
  #one(p, x, y, z) {
    let cx, cz, cy, w, h, d1;
    if (p.at) {
      cx = p.c[0];
      cz = p.c[2];
      cy = p.c[1];
      const u = (x - cx) / p.w,
        v = (z - cz) / p.d,
        H = p.h * 0.62,
        t = (y - cy - p.h * 0.38) / H,
        k = Math.sqrt(u * u + v * v + t * t),
        g = Math.sqrt((u / p.w) ** 2 + (v / p.d) ** 2 + (t / H) ** 2);
      this.F = cy;
      this.S = 0;
      d1 = g < 1e-6 ? -H : (k * (k - 1)) / g;
      return Math.max(d1, cy - y);
    }
    const { a } = p;
    let t;
    if (p.steep) {
      t = ((x - a[0]) * p.vx + (y - a[1]) * p.vy + (z - a[2]) * p.vz) / (p.long + p.vy * p.vy);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      this.F = Math.min(a[1], a[1] + p.vy);
      this.S = t;
      return (
        Math.hypot(x - a[0] - p.vx * t, y - a[1] - p.vy * t, z - a[2] - p.vz * t) - (p.w + (p.w1 - p.w) * t)
      );
    }
    t = ((x - a[0]) * p.vx + (z - a[2]) * p.vz) / p.long;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    cy = a[1] + p.vy * t;
    w = p.w + (p.w1 - p.w) * t;
    h = p.h + (p.h1 - p.h) * t;
    const u = Math.hypot(x - a[0] - p.vx * t, z - a[2] - p.vz * t) / w,
      H = h * 0.6,
      v = Math.abs(y - cy - h * 0.4) / H;
    this.F = cy;
    this.S = t;
    if (p.box) d1 = ((u ** 4 + v ** 4) ** 0.25 - 1) * Math.min(w, H);
    else {
      const k = Math.hypot(u, v),
        g = Math.hypot(u / w, v / H);
      d1 = g < 1e-6 ? -Math.min(w, H) : (k * (k - 1)) / g;
    }
    return Math.max(d1, cy - y);
  }
  // How far a place is from the rock: below 0 in the air, above 0 inside it, and never more than NEAR.
  d(x, y, z) {
    const l = this.#cell(x, y, z);
    let d = NEAR,
      least = 1e9;
    this.part = null;
    for (let i = 0; i < l.length; i++) {
      const p = l[i],
        e = this.#one(p, x, y, z);
      if (p.bed) {
        // what water has cut into a floor: it belongs to the passage that it is in
        d = Math.min(d, e);
        continue;
      }
      if (e < least) {
        least = e;
        this.part = p;
        this.floorAt = this.F;
        this.span = this.S;
      }
      const h = Math.max(MELT - Math.abs(d - e), 0) / MELT;
      d = Math.min(d, e) - h * h * MELT * 0.25 * Math.min(1, Math.max(0, y - this.floorAt) * 1.3); // but the floor stays where it was said to be
    }
    if (!this.part) return NEAR;
    const { rock } = this;
    for (let i = 0; i < rock.length; i++) {
      const p = rock[i];
      if (p.heap) {
        const q = Math.hypot(x - p.heap[0], z - p.heap[2]) / p.r;
        if (q < 1.3) {
          const up = p.heap[1] + p.h * (1 - q) - y;
          d = Math.max(d, up * 0.72);
          if (up > -2.4 && y > this.floorAt) this.floorAt = Math.max(this.floorAt, y + up);
        }
      } else d = Math.max(d, p.r * (1 + 0.35 * Math.abs(((y * 0.31) % 2) - 1)) - Math.hypot(x - p.pillar[0], z - p.pillar[1])); // prettier-ignore
    }
    for (const o of this.shut) {
      const a = x - o.d.x,
        b = z - o.d.z;
      if (a * a + b * b < o.r * o.r + 9 && Math.abs(y - o.d.y) < 6)
        d = Math.max(d, o.z - (a * o.s + b * o.c));
    }
    if (this.rough > 0 && d < NEAR && d > -NEAR) {
      // ledges where the beds of the rock lie, and hollows; hardly any of it underfoot, where mud and sand have filled them
      const s = this.seed,
        up = Math.min(1, Math.max(0, (y - this.floorAt) * 1.6 - 0.15)),
        k = this.rough * Math.min(0.52, 0.2 * this.part.size) * (0.13 + 0.87 * up);
      d +=
        k *
        Math.min(1, Math.max(0, d + 0.95) * 1.6) * // out in the open it says nothing
        (1.0 * noise3(x * 0.42, y * 0.62, z * 0.42, s) +
          0.5 * noise3(x * 1.15, y * 1.9, z * 1.15, s + 1) +
          (up > 0 ? 0.42 * up * Math.sin(y * 4.1 + 2.2 * noise3(x * 0.09, y * 0.1, z * 0.09, s + 2)) : 0));
    }
    return d;
  }
  open(x, y, z) {
    return this.d(x, y, z) < 0;
  }
  // The floor under a place, or null if the place is inside the rock.
  floor(x, y, z) {
    if (this.d(x, y, z) >= 0) return null;
    return this.#along(x, y, z, -1);
  }
  // The floor for feet that are at y now: also the top of a ledge they can step up to. null: there is nothing to stand on.
  stand(x, y, z) {
    const f = this.floor(x, y + 0.5, z) ?? this.floor(x, y + 0.8, z);
    return f === null || f > y + LEDGE ? null : f;
  }
  roof(x, y, z) {
    if (this.d(x, y, z) >= 0) return null;
    return this.#along(x, y, z, 1);
  }
  #along(x, y, z, way) {
    let q = y;
    for (let i = 0; i < 160; i++) {
      const s = Math.max(0.05, -0.6 * this.d(x, q, z)),
        n = q + way * s;
      if (this.d(x, n, z) >= 0) {
        let a = q,
          b = n;
        for (let k = 0; k < 6; k++) {
          const m = (a + b) / 2;
          if (this.d(x, m, z) < 0) a = m;
          else b = m;
        }
        return (a + b) / 2;
      }
      q = n;
    }
    return q;
  }
  // Which way the rock lies there: out of it, into the air.
  normal(x, y, z, e = 0.07) {
    const a = this.d(x - e, y, z) - this.d(x + e, y, z),
      b = this.d(x, y - e, z) - this.d(x, y + e, z),
      c = this.d(x, y, z - e) - this.d(x, y, z + e),
      l = Math.hypot(a, b, c) || 1;
    return [a / l, b / l, c / l];
  }
  // Whether a body so wide and so tall can be there, its feet at y.
  fits(x, y, z, wide, tall) {
    const r = wide * 0.5,
      f = this.floor(x, y + Math.min(0.4, tall * 0.5), z);
    if (f === null || Math.abs(f - y) > 0.7) return false;
    if (this.roof(x, f + tall * 0.5, z) - f < tall) return false;
    for (let a = 0; a < 6; a++)
      if (this.d(x + Math.cos(a * 1.047) * r, f + tall * 0.55, z + Math.sin(a * 1.047) * r) >= 0)
        return false;
    return !this.posts.some(p => Math.hypot(p.x - x, p.z - z) < p.r + r && f < p.y1 && f + tall > p.y0);
  }
  // The shortest way from one place to another for a body so wide and so tall: [[x, y, z], ...], or null.
  way(from, to, wide = 2 * WIDE, tall = CRAWL) {
    const { nodes, links } = this,
      ids = Object.keys(nodes),
      near = p => ids.reduce((a, b) => (gap(nodes[a], p) <= gap(nodes[b], p) ? a : b)),
      A = near(from),
      B = near(to),
      dist = { [A]: 0 },
      by = {},
      done = new Set();
    for (;;) {
      let u = null;
      for (const i in dist) if (!done.has(i) && (u === null || dist[i] < dist[u])) u = i;
      if (u === null) return null;
      if (u === B) break;
      done.add(u);
      for (const l of links) {
        if ((l.a !== u && l.b !== u) || l.w < wide || l.h < tall) continue;
        const v = l.a === u ? l.b : l.a,
          D = dist[u] + l.pts.reduce((s, p, i) => (i ? s + gap(l.pts[i - 1], p) : 0), 0);
        if (D < (dist[v] ?? 1e9)) {
          dist[v] = D;
          by[v] = [u, l];
        }
      }
    }
    const legs = [];
    for (let v = B; v !== A;) {
      const [u, l] = by[v];
      legs.unshift(l.a === u ? l.pts : [...l.pts].reverse());
      v = u;
    }
    const out = [from, ...(legs.length ? legs.flatMap((p, i) => (i ? p.slice(1) : p)) : [nodes[A]]), to];
    // no going back to the first node, or past the last one, when one stands between two
    while (out.length > 3 && gap(out[0], out[2]) < gap(out[1], out[2])) out.splice(1, 1);
    while (out.length > 3 && gap(out.at(-1), out.at(-3)) < gap(out.at(-2), out.at(-3))) out.splice(-2, 1);
    return out;
  }
  // How far each place in it is from the nearest door, going by foot: along every link, for light, damp and who lives where.
  depths() {
    if (this.deep) return this.deep;
    const { nodes, links, doors } = this,
      D = {};
    for (const i in nodes) D[i] = Math.min(1e9, ...doors.map(d => { const e = gap(nodes[i], [d.x, d.y, d.z]); return e < 9 ? e : 1e9; })); // prettier-ignore
    for (let k = 0, more = true; more && k < 200; k++) {
      more = false;
      for (const l of links) {
        const n = (l.long ??= l.pts.reduce((s, p, i) => (i ? s + gap(l.pts[i - 1], p) : 0), 0));
        for (const [a, b] of [
          [l.a, l.b],
          [l.b, l.a],
        ])
          if (D[a] + n < D[b] - 0.01) {
            D[b] = D[a] + n;
            more = true;
          }
      }
    }
    return (this.deep = D);
  }

  // The same for any place: for that a part says which link it belongs to and from where to where along it (link: [link, 0..1, 0..1]), or which node (node).
  depth(x, y, z) {
    this.d(x, y, z);
    const { part: p, span } = this,
      D = this.depths();
    if (!p) return 99;
    if (p.node) return D[p.node];
    if (!p.link) return 99;
    const [l, s0, s1] = p.link,
      f = s0 + (s1 - s0) * span;
    return Math.min(D[l.a] + f * l.long, D[l.b] + (1 - f) * l.long);
  }

  // ---- for whoever walks here (walker.js) and the camera behind them (follow.js)
  // Moves the feet p { x, y, z } of a body r wide out of the rock. True if it touched.
  push(p, r = WIDE, tall = STAND) {
    let hit = false;
    for (let it = 0; it < 4; it++) {
      let mx = 0,
        mz = 0,
        most = 0;
      for (const [up, wide] of [
        [0.66, 1],
        [tall * 0.62, 0.9],
        [tall - 0.12, 0.35],
      ]) {
        // prettier-ignore
        // a head needs less room than shoulders
        const y = p.y + up,
          e = this.d(p.x, y, p.z) + r * wide;
        if (e <= most) continue;
        const h = 0.09,
          a = this.d(p.x - h, y, p.z) - this.d(p.x + h, y, p.z),
          c = this.d(p.x, y, p.z - h) - this.d(p.x, y, p.z + h),
          l = Math.hypot(a, c),
          g = l / (2 * h);
        if (g < 0.25) continue; // that is the roof, or the floor
        const b = this.d(p.x, y - h, p.z) - this.d(p.x, y + h, p.z);
        if (b > 1.05 * l) continue; // a slope that can be walked up
        if (wide > 0.5 && b > 0) {
          const f = this.stand(p.x - (a / l) * 0.5, p.y, p.z - (c / l) * 0.5);
          if (f !== null) continue; // a ledge that can be stepped onto
        }
        most = e;
        mx = (a / l) * Math.min(0.4, e / Math.max(0.6, g));
        mz = (c / l) * Math.min(0.4, e / Math.max(0.6, g));
      }
      if (most < 0.004) break;
      p.x += mx;
      p.z += mz;
      hit = true;
    }
    for (const q of this.posts) {
      if (p.y + 0.4 > q.y1 || p.y + tall < q.y0) continue;
      const dx = p.x - q.x,
        dz = p.z - q.z,
        e = Math.hypot(dx, dz) || 1e-3,
        m = q.r + r * 0.7;
      if (e < m) {
        p.x += (dx / e) * (m - e);
        p.z += (dz / e) * (m - e);
        hit = true;
      }
    }
    return hit;
  }
  // How tall somebody can be who goes on there: what the passage as a whole leaves, not every hollow in its roof, and that of a lower one
  // that opens there, so that they are down before they come to it. Below CRAWL nobody gets through.
  tall(x, y, z) {
    const l = this.#cell(x, y, z);
    let t = STAND;
    for (const p of l) {
      if (p.bed || p.steep || Math.min(p.h, p.h1 ?? 9) * 0.9 >= t || this.#one(p, x, y, z) > 0.45) continue;
      t = Math.min(t, (p.at ? p.h : p.h + (p.h1 - p.h) * this.S) * 0.9);
    }
    return t;
  }
  // How far along from a to b (0..1) a ball of radius r gets.
  clear(a, b, r = 0.3) {
    const n = gap(a, b);
    for (let s = 0; s < n;) {
      const t = s / n,
        d = this.d(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
      if (d > -r && s > 0.15) return Math.max(0, s - 0.1) / n;
      s += Math.max(0.12, (-d - r) * 0.7);
    }
    return 1;
  }
}
export const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

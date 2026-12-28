// Where a brook begins. Nobody says where its springs are: rain falls everywhere on the high ground, runs to the lowest side, and cuts, the more
// water and the steeper the faster, until the ground has hollows and spurs of its own. Where enough of it comes together on ground that is flat
// enough it stands in the soil: moss and rushes. A little further down it shows as a trickle a hand wide, trickles find each other, and so on down.
// Cutting: the "stream power" rule as in land/carve.js. Wet soil: how much ground drains through a place against how steep it is (the
// "topographic wetness index", Beven and Kirkby 1979). No drawing in here.
import { noise, hash, smooth, lerp } from 'base/random.js';

const S = 2.5, // one square of this map, in metres
  NEAR = 3; // of the index in which a place finds the streams near it
export const SHOWS = 0.0055, // of all the water: from here on it is a trickle one can see
  SEEPS = 0.0012;
// What a stream of q cubic metres a second is like on such a fall: narrow and quick where it is steep (Manning's rule with a stony bed).
export function stream(q, fall) {
  const wide = 3.4 * q ** 0.44,
    deep = Math.max(0.012, ((q / wide) * 0.05) / Math.sqrt(Math.max(0.004, fall))) ** 0.6;
  return { wide, deep, v: q / (wide * deep) };
}
export class Source {
  // valley(x, z): the lie of the land before any of this. mid, bed: the brook, which all of it runs to from z = top downwards; full: its flow
  // in ordinary weather. box: [x0, z0, x1, z1].
  constructor({ valley, mid, bed, top, full, box }) {
    const [x0, z0, x1, z1] = box,
      nx = Math.round((x1 - x0) / S) + 1,
      nz = Math.round((z1 - z0) / S) + 1,
      N = nx * nz;
    Object.assign(this, { x0, z0, nx, nz, mid, bed, top, full });
    const h = (this.h = new Float32Array(N)),
      was = new Float32Array(N),
      base = (this.base = new Uint8Array(N));
    for (let j = 0, c = 0; j < nz; j++)
      for (let i = 0; i < nx; i++, c++) {
        const x = x0 + i * S,
          z = z0 + j * S,
          y = valley(x, z);
        was[c] = y;
        base[c] = +(z >= top && Math.abs(x - mid(z)) < S * 0.8);
        h[c] = base[c] ? bed(z) : y + 1.5 * noise(x / 26, z / 26, 81) + 0.6 * noise(x / 9, z / 9, 82) + 0.12 * hash(i, j, 83);
      }
    // none at the rim, or everything beyond the map would seem to come in there
    this.rain = Float32Array.from({ length: N }, (_, c) => smooth(5, 13, Math.min(c % nx, nx - 1 - (c % nx), c / nx, nz - 1 - c / nx)));
    this.a = new Float32Array(N); // how much of all the water goes through here, 0..1
    this.to = new Int32Array(N);
    this.brim = new Float32Array(N);
    for (let k = 0; k < 34; k++) {
      this.#route();
      // cut, from the brook upwards
      for (const c of this.order) {
        const o = this.to[c];
        if (o < 0) continue;
        const F = 6.5 * Math.sqrt(this.a[c]) * (1 + 0.5 * noise((c % nx) / 7, c / nx / 7, 84)),
          low = h[o];
        if (h[c] > low) h[c] = Math.max((h[c] + 0.12 * F * low) / (1 + 0.12 * F), low + 0.004);
      }
      // and the slopes creep
      const p = h.slice();
      for (let j = 1; j < nz - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
          const c = j * nx + i;
          if (!base[c]) h[c] += 0.045 * (p[c - 1] + p[c + 1] + p[c - nx] + p[c + nx] - 4 * p[c]);
        }
    }
    // what that did to the land; nothing at the rim of the map, and nothing in the meadows further down, which have their own shape
    const by = (this.by = new Float32Array(N));
    for (let j = 0, c = 0; j < nz; j++)
      for (let i = 0; i < nx; i++, c++) {
        const z = z0 + j * S,
          rim = smooth(0, 9, Math.min(i, j, nx - 1 - i)),
          d = Math.abs(x0 + i * S - mid(z));
        by[c] = (h[c] - was[c]) * rim * lerp(1, smooth(18, 34, d), smooth(top - 6, top + 14, z));
        h[c] = base[c] ? bed(z) : was[c] + by[c];
      }
    this.#route();
    this.soak = new Float32Array(N);
    for (let j = 1; j < nz - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const c = j * nx + i,
          fall = Math.hypot(h[c + 1] - h[c - 1], h[c + nx] - h[c - nx]) / (2 * S);
        this.soak[c] = Math.log((this.a[c] + 0.00012) / SEEPS / (fall / 0.12 + 0.12));
      }
    this.#trace(valley);
  }
  // Every square to its lowest neighbour; hollows fill to the brim first.
  #route() {
    const { nx, nz, h, a, to, brim, base } = this,
      N = nx * nz,
      dirs = [-1, 1, -nx, nx, -nx - 1, -nx + 1, nx - 1, nx + 1],
      heap = [],
      seen = new Uint8Array(N),
      push = c => {
        let i = heap.push(c) - 1;
        while (i && brim[heap[(i - 1) >> 1]] > brim[c]) ((heap[i] = heap[(i - 1) >> 1]), (i = (i - 1) >> 1));
        heap[i] = c;
      },
      pop = () => {
        const t = heap[0],
          l = heap.pop();
        if (!heap.length) return t;
        let i = 0;
        for (;;) {
          let d = 2 * i + 1;
          if (d >= heap.length) break;
          if (d + 1 < heap.length && brim[heap[d + 1]] < brim[heap[d]]) d++;
          if (brim[heap[d]] >= brim[l]) break;
          heap[i] = heap[d];
          i = d;
        }
        heap[i] = l;
        return t;
      };
    this.order = [];
    for (let c = 0; c < N; c++)
      if (base[c]) {
        seen[c] = 1;
        brim[c] = h[c];
        push(c);
      }
    while (heap.length) {
      const c = pop();
      this.order.push(c);
      if (base[c]) to[c] = -1;
      for (const d of dirs) {
        const o = c + d;
        if (o < 0 || o >= N || seen[o] || Math.abs((o % nx) - (c % nx)) > 1) continue;
        seen[o] = 1;
        brim[o] = Math.max(h[o], brim[c] + 0.002);
        push(o);
      }
    }
    a.fill(0);
    for (const c of this.order) {
      if (base[c]) continue;
      let best = 0,
        go = -1;
      dirs.forEach((d, e) => {
        const o = c + d;
        if (o < 0 || o >= N || Math.abs((o % nx) - (c % nx)) > 1) return;
        const s = (brim[c] - brim[o]) / (e > 3 ? 1.4142 : 1);
        if (s > best) ((best = s), (go = o));
      });
      to[c] = go;
    }
    let all = 0;
    for (let k = this.order.length - 1; k >= 0; k--) {
      const c = this.order[k];
      a[c] += base[c] ? 0 : this.rain[c];
      if (to[c] >= 0) a[to[c]] += a[c];
      else all += a[c];
    }
    for (let c = 0; c < N; c++) a[c] /= all;
  }
  // The streams as lines, each from where it first shows to where it runs into a larger one or the brook: { points: [{ x, z, y: its bed, a, w, s }], end }.
  #trace(valley) {
    const { nx, nz, h, a, to, x0, z0, base, mid, bed, top } = this,
      N = nx * nz,
      on = c => a[c] >= SEEPS * 1.6 && !base[c],
      fed = new Uint8Array(N);
    for (let c = 0; c < N; c++) if (on(c) && to[c] >= 0) fed[to[c]] = 1;
    const at = c => {
        const i = c % nx,
          j = (c - i) / nx,
          z = z0 + j * S;
        return base[c] ? { x: mid(z), z } : { x: x0 + (i + 1.1 * (hash(i, j, 85) - 0.5)) * S, z: z + 1.1 * (hash(i, j, 86) - 0.5) * S };
      },
      done = new Map(), // square -> the height of the bed there
      heads = [];
    for (let c = 0; c < N; c++) if (on(c) && !fed[c]) heads.push(c);
    // the one with the most water at its end first, and of those that share it the longest: the others run into it
    const long = c => {
      let n = 0;
      for (; c >= 0; c = to[c]) n++;
      return n;
    };
    const up = heads.map(c => [long(c), c]).sort((p, q) => q[0] - p[0]);
    this.streams = [];
    for (const [, head] of up) {
      const l = [head];
      while (!base[l[l.length - 1]] && !done.has(l[l.length - 1]) && to[l[l.length - 1]] >= 0) l.push(to[l[l.length - 1]]);
      if (l.length < 4) continue;
      const end = l[l.length - 1],
        P = l.map(at),
        points = [];
      if (base[end] && P[P.length - 1].z < top + S) P[P.length - 1] = { x: mid(top), z: top };
      for (let i = 0; i < l.length - 1; i++) {
        const [p, q, r, s] = [P[i - 1] ?? P[i], P[i], P[i + 1], P[i + 2] ?? P[i + 1]];
        for (let t = 0; t < 1; t += 0.2) {
          const f = k => 0.5 * (2 * q[k] + (r[k] - p[k]) * t + (2 * p[k] - 5 * q[k] + 4 * r[k] - s[k]) * t * t + (3 * q[k] - p[k] - 3 * r[k] + s[k]) * t * t * t),
            of = lerp(a[l[i]], base[l[i + 1]] ? a[l[i]] : Math.max(a[l[i]], a[l[i + 1]] * (done.has(l[i + 1]) ? 0 : 1)), t);
          points.push({ x: f('x'), z: f('z'), a: of, c: l[i] });
        }
      }
      points.push({ ...P[P.length - 1], a: points[points.length - 1].a, c: end });
      // smaller bends of its own, wider the more water there is and the flatter it runs
      for (let i = 1, run = 0; i < points.length - 1; i++) {
        const p = points[i],
          b = points[i + 1],
          dx = b.x - points[i - 1].x,
          dz = b.z - points[i - 1].z,
          e = Math.hypot(dx, dz) || 1,
          k = (0.2 + 1.1 * Math.sqrt(p.a)) * Math.min(1, i / 6, (points.length - 1 - i) / 6) * noise(run / 2.6, head * 0.37, 87);
        run += e / 2;
        p.ox = (-dz / e) * k * 1.6;
        p.oz = (dx / e) * k * 1.6;
      }
      for (const p of points) ((p.x += p.ox ?? 0), (p.z += p.oz ?? 0));
      // its bed: cut into the ground, and never uphill
      let y = base[end] ? bed(Math.max(top, P[P.length - 1].z)) + 0.04 : done.get(end);
      for (let i = points.length - 1; i >= 0; i--) {
        const p = points[i],
          n = points[i + 1],
          e = n ? Math.hypot(p.x - n.x, p.z - n.z) : 0,
          land = valley(p.x, p.z) + this.lift(p.x, p.z),
          cut = (0.05 + 0.62 * p.a ** 0.4) * smooth(-1, 9, i);
        // stones and roots hold it up here and there, so that it goes down in small steps
        const steps = 0.1 * Math.sqrt(p.a) * Math.max(0, noise(p.x / 1.3, p.z / 1.3, 88));
        y = Math.max(y + 0.003 * e, Math.min(land - cut + steps, y + 0.5 * e));
        p.y = y;
        p.fall = n && e > 0 ? (y - n.y) / e : 0.02;
      }
      for (let i = points.length - 1; i >= 0; i--) done.set(points[i].c, points[i].y);
      done.set(end, done.get(end) ?? points[points.length - 1].y);
      this.streams.push({ points, joins: base[end] ? 'brook' : 'stream' });
    }
    // evened out along the way, or every point would have a fall of its own
    for (const s of this.streams) {
      const f = s.points.map(p => p.fall);
      s.points.forEach((p, i) => {
        let sum = 0,
          n = 0;
        for (let k = -4; k <= 4; k++) if (f[i + k] !== undefined) ((sum += f[i + k]), n++);
        p.fall = sum / n;
        p.seep = smooth(14, 0, i); // its head is a soaked hollow, wider than any stream
        p.half = stream(Math.max(0.0008, p.a * this.full), p.fall).wide / 2;
      });
    }
    // which pieces are near a place
    const m = (this.m = Math.ceil((nx * S) / NEAR)),
      k = Math.ceil((nz * S) / NEAR);
    this.near = Array.from({ length: m * k }, () => null);
    this.streams.forEach(s =>
      s.points.forEach((p, i) => {
        const q = s.points[i + 1];
        if (!q) return;
        const r = 3.4 + 5 * p.seep,
          i0 = Math.max(0, Math.floor((Math.min(p.x, q.x) - r - x0) / NEAR)),
          i1 = Math.min(m - 1, Math.floor((Math.max(p.x, q.x) + r - x0) / NEAR)),
          j0 = Math.max(0, Math.floor((Math.min(p.z, q.z) - r - z0) / NEAR)),
          j1 = Math.min(k - 1, Math.floor((Math.max(p.z, q.z) + r - z0) / NEAR));
        for (let j = j0; j <= j1; j++) for (let e = i0; e <= i1; e++) (this.near[j * m + e] ??= []).push(p, q);
      }),
    );
  }
  // A value of the map between its squares, evenly bent.
  #even(d, x, z) {
    const u = (x - this.x0) / S,
      v = (z - this.z0) / S,
      i = Math.floor(u),
      j = Math.floor(v);
    if (i < 1 || j < 1 || i > this.nx - 3 || j > this.nz - 3) return null;
    const w = t => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6],
      a = w(u - i),
      b = w(v - j);
    let s = 0;
    for (let q = 0; q < 4; q++) {
      const c = (j + q - 1) * this.nx + i - 1;
      s += b[q] * (a[0] * d[c] + a[1] * d[c + 1] + a[2] * d[c + 2] + a[3] * d[c + 3]);
    }
    return s;
  }
  // How much the land has been cut or left standing here.
  lift(x, z) {
    return this.#even(this.by, x, z) ?? 0;
  }
  // How wet the soil is, 0..1, from what drains through it.
  damp(x, z) {
    const s = this.#even(this.soak, x, z);
    return s === null ? 0 : smooth(0.1, 1.7, s + 0.8 * noise(x / 3.5, z / 3.5, 89));
  }
  // The nearest stream: { d: how far, half: half its width, y: its bed, a }, or null.
  at(x, z) {
    const i = Math.floor((x - this.x0) / NEAR),
      j = Math.floor((z - this.z0) / NEAR),
      l = i >= 0 && i < this.m && j >= 0 ? this.near[j * this.m + i] : null;
    if (!l) return null;
    let d = 1e9;
    const o = (this.o ??= {});
    for (let k = 0; k < l.length; k += 2) {
      const p = l[k],
        q = l[k + 1],
        dx = q.x - p.x,
        dz = q.z - p.z,
        t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1))),
        half = p.half + (q.half - p.half) * t,
        e = Math.hypot(x - p.x - dx * t, z - p.z - dz * t);
      if (e - half < d) {
        d = e - half;
        o.d = e;
        o.half = half;
        o.y = p.y + (q.y - p.y) * t;
        o.a = p.a + (q.a - p.a) * t;
        o.seep = p.seep;
      }
    }
    return o;
  }
  // What comes into the brook, and where: [{ x, z, a }]. The rest seeps in along its banks.
  get mouths() {
    return this.streams.filter(s => s.joins === 'brook').map(s => s.points[s.points.length - 1]);
  }
}

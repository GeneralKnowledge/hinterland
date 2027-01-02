// Things built from six-sided blocks: the same list is what you see and what you
// bump into. A game describes its places with a Mason and hands the result to the stage.
import * as THREE from 'base/vendor/three.module.min.js';
import { rng } from 'base/random.js';

export const PALE = 0,
  DARK = 1,
  VOID = 2,
  GREEN = 3,
  ROCK = 4,
  STRAW = 5,
  SAND = 6,
  IRON = 7; // SAND only shows in rooms drawn by their own lamps
const m4 = new THREE.Matrix4(),
  q4 = new THREE.Quaternion(),
  eu = new THREE.Euler(),
  v3 = new THREE.Vector3(),
  one = new THREE.Vector3(1, 1, 1);
const FACES = [
  [1, 0, 4, 5],
  [3, 2, 6, 7],
  [0, 3, 7, 4],
  [2, 1, 5, 6],
  [7, 6, 5, 4],
  [0, 1, 2, 3],
];
// Which way a four-cornered face looks; nothing if it has no surface.
const normal = (...L) => {
  const n = [0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const p = L[i],
      q = L[(i + 1) % 4];
    n[0] += (p[1] - q[1]) * (p[2] + q[2]);
    n[1] += (p[2] - q[2]) * (p[0] + q[0]);
    n[2] += (p[0] - q[0]) * (p[1] + q[1]);
  }
  const l = Math.hypot(...n);
  return l < 1e-6 ? null : n.map(v => v / l);
};

// Where a point lies on a wall that is one with its neighbours: metres along it, metres up, and no edge near.
const laid = ([x, y, z], nx, ny, nz) => {
  const l = Math.hypot(nx, nz);
  if (Math.abs(ny) > 0.9 || l < 1e-6) return [x, z, 90, 90];
  const s = nx + 0.01 * nz < 0 ? -1 : 1; // both faces of a wall count the same way
  return [((x * -nz + z * nx) / l) * s, y, 90, 90];
};

// Where each stretch of a shape lies, seen from above: x0, z0, x1, z1 for every RUN corners in the order they are drawn. What is built together is drawn together,
// so whoever wants something of one house (within.js) finds it by this, also when the shape itself is no longer in memory. Kept in g.userData.runs.
export const RUN = 384;
export function whereabouts(g) {
  if (g.userData.runs) return g.userData.runs;
  const P = g.attributes.position,
    p = P.array,
    w = P.itemSize,
    I = g.index?.array,
    n = I ? I.length : P.count,
    runs = (g.userData.runs = new Float32Array(4 * Math.ceil(n / RUN)));
  for (let k = 0; k * RUN < n; k++) {
    let [a, b, c, d] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = k * RUN, e = Math.min(n, i + RUN); i < e; i++) {
      const j = (I ? I[i] : i) * w,
        x = p[j],
        z = p[j + 2];
      if (x < a) a = x;
      if (x > c) c = x;
      if (z < b) b = z;
      if (z > d) d = z;
    }
    runs.set([a, b, c, d], 4 * k);
  }
  return runs;
}

// For a shape that is drawn until it is thrown away and never read again: once the graphics card has it, the page lets go of its own copy, so it is in
// memory once and not twice. It can't be drawn again after dispose(). Should the card lose everything, stage.js begins the page anew. Gives the shape back.
export const GIVEN = { any: false };
export function given(g) {
  whereabouts(g);
  for (const a of [g.index, ...Object.values(g.attributes)])
    a.onUpload(function () {
      GIVEN.any = true;
      this.array = { length: this.array.length, byteLength: this.array.byteLength };
    });
  return g;
}
export class Mason {
  constructor(seed) {
    this.r = rng(seed);
    this.p = [];
    this.n = [];
    this.f = [];
    this.m = [];
    this.solids = [];
    this.covers = []; // roofs nobody bumps into, but that keep rain and grass out (roofs.js)
    this.rooms = [];
    this.gates = [];
    this.stretch = 1.8; // metres of a bent piece drawn as one
    this.slight = []; // from which point to which there are only thin things, that nobody sees from far off
  } // gates: doorways that lead somewhere else
  // Everything drawn meanwhile is bent: f([x, y, z]) says where a point goes, what one bumps into follows, and long pieces are drawn in
  // several stretches so that they really curve. slip(corners, o) may move a piece as a whole first; f may be null if that is all. handmade.js has the bends.
  bend(f, draw, slip) {
    const { bent, slips } = this;
    this.bent = bent && f ? p => bent(f(p)) : (f ?? bent);
    if (slip) this.slips = slip;
    draw(this);
    this.bent = bent;
    this.slips = slips;
    return this;
  }
  // Eight corners: four below, four above, each going round the same way. o.lay: it is one piece of a larger wall, whose courses run on
  // from piece to piece, with no edge of its own.
  hex(c, o = {}) {
    if (this.slips) c = this.slips(c, o);
    if (this.bent) return this.#curved(c, o);
    const { mat = PALE, course = 0, glyph = 0, solid = true } = o,
      seed = o.seed ?? this.r(),
      from = this.p.length / 3;
    const planes = [];
    let cx = 0,
      cy = 0,
      cz = 0;
    for (const p of c) {
      cx += p[0] / 8;
      cy += p[1] / 8;
      cz += p[2] / 8;
    }
    let k = 0;
    for (const F of FACES) {
      const [a, b, d, e] = F.map(i => c[i]); // a,b along the bottom; d above b... kept in order round the face
      let nx = 0,
        ny = 0,
        nz = 0;
      const L = [a, b, d, e];
      for (let i = 0; i < 4; i++) {
        const p = L[i],
          q = L[(i + 1) % 4];
        nx += (p[1] - q[1]) * (p[2] + q[2]);
        ny += (p[2] - q[2]) * (p[0] + q[0]);
        nz += (p[0] - q[0]) * (p[1] + q[1]);
      }
      const len = Math.hypot(nx, ny, nz);
      if (len < 1e-6) {
        k++;
        continue;
      }
      nx /= len;
      ny /= len;
      nz /= len;
      const mx = (a[0] + b[0] + d[0] + e[0]) / 4,
        my = (a[1] + b[1] + d[1] + e[1]) / 4,
        mz = (a[2] + b[2] + d[2] + e[2]) / 4;
      let flip = false;
      if ((mx - cx) * nx + (my - cy) * ny + (mz - cz) * nz < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
        flip = true;
      }
      planes.push([nx, ny, nz, nx * mx + ny * my + nz * mz]);
      if (o.up && ny < 0.5) {
        k++;
        continue; // what lies flat on something shows only its upper side
      }
      const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      const wb = dist(a, b) / 2,
        wt = dist(d, e) / 2,
        h = Math.hypot(
          (d[0] + e[0] - a[0] - b[0]) / 2,
          (d[1] + e[1] - a[1] - b[1]) / 2,
          (d[2] + e[2] - a[2] - b[2]) / 2,
        );
      const P = [
          [a, -wb, 0, wb],
          [b, wb, 0, wb],
          [d, wt, h, wt],
          [e, -wt, h, wt],
        ],
        T = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
      for (const i of T) {
        const q = P[i];
        this.p.push(q[0][0], q[0][1], q[0][2]);
        this.n.push(nx, ny, nz);
        if (o.lay) this.f.push(...laid(q[0], nx, ny, nz));
        else this.f.push(q[1], q[2], q[3], h);
        this.m.push(mat, course, seed, k < 4 || glyph < 0 ? glyph : 0);
      }
      k++;
    }
    if (solid) {
      const lo = [1e9, 1e9, 1e9],
        hi = [-1e9, -1e9, -1e9];
      for (const p of c)
        for (let i = 0; i < 3; i++) {
          lo[i] = Math.min(lo[i], p[i]);
          hi[i] = Math.max(hi[i], p[i]);
        }
      this.solids.push({ planes, lo, hi, mat });
    }
    this.#thin(c, from);
    return this;
  }
  // One face alone, for what has no thickness: a stroke of ink. Four corners, against the clock for whoever looks at it.
  flat(c, { mat = PALE, seed = 0.5 } = {}) {
    if (this.bent) c = c.map(this.bent);
    const n = normal(...c);
    if (!n) return this;
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.p.push(...c[i]);
      this.n.push(...n);
      this.f.push(0, 0, 9, 9);
      this.m.push(mat, 0, seed, 0);
    }
    return this;
  }
  // Notes what is less than 16 cm across.
  #thin(c, from) {
    const d = (i, j) => Math.max(Math.hypot(c[i][0] - c[j][0], c[i][1] - c[j][1], c[i][2] - c[j][2])),
      [, mid] = [Math.max(d(0, 1), d(4, 5)), Math.max(d(1, 2), d(5, 6)), Math.max(d(0, 4), d(2, 6))].sort(
        (a, b) => a - b,
      ),
      to = this.p.length / 3,
      l = this.slight,
      last = l[l.length - 1];
    if (mid > 0.16 || to <= from) return;
    if (last && last[1] === from) last[1] = to;
    else l.push([from, to]);
  }
  #curved(c, o) {
    const { bent, slips } = this,
      seed = o.seed ?? this.r(),
      from = this.p.length / 3,
      far = (i, j) => Math.hypot(c[i][0] - c[j][0], c[i][1] - c[j][1], c[i][2] - c[j][2]),
      cut = (...l) => Math.max(1, Math.min(5, Math.round(Math.max(...l) / this.stretch))),
      nx = cut(far(0, 1), far(3, 2), far(4, 5)),
      nz = cut(far(0, 3), far(1, 2), far(4, 7)),
      ny = cut(far(0, 4), far(1, 5), far(2, 6));
    if (o.solid !== false || nx * ny * nz === 1) {
      // what is bumped into, and whatever is too short to curve
      this.bent = this.slips = null;
      const k = [this.p.length, this.n.length, this.f.length, this.m.length];
      this.hex(c.map(bent), { ...o, seed });
      this.bent = bent;
      this.slips = slips;
      if (nx * ny * nz === 1) return this;
      [this.p.length, this.n.length, this.f.length, this.m.length] = k;
      this.#forget();
    }
    const { mat = PALE, course = 0, glyph = 0 } = o,
      mid = [0, 1, 2].map(i => c.reduce((a, p) => a + p[i] / 8, 0));
    FACES.forEach((F, k) => {
      const [a, b, d, e] = F.map(i => c[i]),
        nu = k === 2 || k === 3 ? nz : nx,
        nv = k > 3 ? nz : ny,
        len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]),
        wb = len(a, b) / 2,
        wt = len(d, e) / 2,
        h = Math.hypot(...[0, 1, 2].map(i => (d[i] + e[i] - a[i] - b[i]) / 2)),
        grid = [];
      for (let v = 0; v <= nv; v++)
        for (let u = 0; u <= nu; u++) {
          const s = u / nu,
            t = v / nv,
            w = wb + (wt - wb) * t,
            p = [0, 1, 2].map(i => (a[i] + (b[i] - a[i]) * s) * (1 - t) + (e[i] + (d[i] - e[i]) * s) * t);
          grid.push([bent(p), (2 * s - 1) * w, h * t, w, p]);
        }
      // the same way round for the whole face
      const n0 = normal(a, b, d, e),
        out =
          n0 && [0, 1, 2].reduce((q, i) => q + n0[i] * ((a[i] + b[i] + d[i] + e[i]) / 4 - mid[i]), 0) >= 0;
      if (!n0) return;
      for (let v = 0; v < nv; v++)
        for (let u = 0; u < nu; u++) {
          const i = v * (nu + 1) + u,
            Q = [grid[i], grid[i + 1], grid[i + nu + 2], grid[i + nu + 1]],
            n = normal(...Q.map(q => q[0]));
          if (!n) continue;
          for (const j of out ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
            const [p, x, y, w, was] = Q[j];
            this.p.push(p[0], p[1], p[2]);
            if (out) this.n.push(n[0], n[1], n[2]);
            else this.n.push(-n[0], -n[1], -n[2]);
            if (o.lay) this.f.push(...laid(was, ...n0));
            else this.f.push(x, y, w, h);
            this.m.push(mat, course, seed, k < 4 || glyph < 0 ? glyph : 0);
          }
        }
    });
    this.#thin(c, from);
    return this;
  }
  // After points were taken back.
  #forget() {
    const n = this.p.length / 3,
      l = this.slight;
    while (l.length && l[l.length - 1][1] > n) {
      if (l[l.length - 1][0] >= n) l.pop();
      else l[l.length - 1][1] = n;
    }
  }
  // Ground made small, as on a table: (n + 1)^2 points, and at(i, j) gives [x, y, z] for each.
  terrain(n, at, mat = SAND) {
    const P = (i, j) => at(Math.max(0, Math.min(n, i)), Math.max(0, Math.min(n, j)));
    const normal = (i, j) => {
      const a = P(i - 1, j),
        b = P(i + 1, j),
        c = P(i, j - 1),
        d = P(i, j + 1),
        u = b.map((v, k) => v - a[k]),
        w = d.map((v, k) => v - c[k]),
        q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
        l = Math.hypot(...q) * (q[1] < 0 ? -1 : 1);
      return q.map(v => v / l);
    };
    const all = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) all.push([at(i, j), normal(i, j)]);
    const up = (all[1][0][0] - all[0][0][0]) * (all[n + 1][0][2] - all[0][0][2]) < 0; // which way round the points go
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * (n + 1) + i,
          a = k,
          b = k + 1,
          c = k + n + 2,
          d = k + n + 1;
        for (const v of up ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) {
          const [p, q] = all[v];
          this.p.push(...p);
          this.n.push(...q);
          this.f.push(p[0], p[2], 90, 90);
          this.m.push(mat, 0, 0.37, 0);
        }
      }
    return this;
  }
  // Cloth, with no thickness and two sides: at(s, t) gives the point for s and t from 0 to 1, in nu by nv pieces that one does not see. w, h: how large it is laid flat,
  // so that its hem is where it ends.
  sheet(at, nu, nv, { mat = PALE, course = 0, seed = this.r(), w = 1, h = 1 } = {}) {
    const P = (i, j) => (this.bent ? this.bent(at(i / nu, j / nv)) : at(i / nu, j / nv)),
      all = [];
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const [a, b, c, d] = [P(i - 1, j), P(i + 1, j), P(i, j - 1), P(i, j + 1)],
          u = b.map((v, k) => v - a[k]),
          v = d.map((v, k) => v - c[k]),
          n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
          l = Math.hypot(...n) || 1;
        all.push([P(i, j), n.map(k => k / l), [(i / nu - 0.5) * w, (j / nv) * h, w / 2, h]]);
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const k = j * (nu + 1) + i;
        for (const [e, s] of [
          k,
          k + 1,
          k + nu + 2,
          k,
          k + nu + 2,
          k + nu + 1,
          k,
          k + nu + 2,
          k + 1,
          k,
          k + nu + 1,
          k + nu + 2,
        ].map((e, i) => [e, i < 6 ? 1 : -1])) {
          // prettier-ignore
          const [p, n, f] = all[e];
          this.p.push(...p);
          this.n.push(n[0] * s, n[1] * s, n[2] * s);
          this.f.push(...f);
          this.m.push(mat, course, seed, 0);
        }
      }
    return this;
  }
  // A block standing on (x, y, z). tx and tz narrow its top; dx and dz push the top sideways.
  block(x, y, z, w, h, d, o = {}) {
    const { yaw = 0, pitch = 0, roll = 0, tx = 1, tz = 1, dx = 0, dz = 0 } = o,
      a = w / 2,
      b = d / 2;
    m4.compose(v3.set(x, y, z), q4.setFromEuler(eu.set(pitch, yaw, roll, 'YXZ')), one);
    const c = [
      [-a, 0, -b],
      [a, 0, -b],
      [a, 0, b],
      [-a, 0, b],
      [-a * tx + dx, h, -b * tz + dz],
      [a * tx + dx, h, -b * tz + dz],
      [a * tx + dx, h, b * tz + dz],
      [-a * tx + dx, h, b * tz + dz],
    ];
    return this.hex(
      c.map(p =>
        v3
          .set(...p)
          .applyMatrix4(m4)
          .toArray(),
      ),
      o,
    );
  }
  box(x0, x1, y0, y1, z0, z1, o) {
    return this.block((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, o);
  }
  // Their ring is never closed: there is always a gap at the bottom, or where it broke.
  ring(x, y, z, R, t, d, o = {}) {
    const { n = 40, gap = 0.12, yaw = 0, pitch = 0, roll = 0, from = -Math.PI / 2 } = o;
    m4.compose(v3.set(x, y, z), q4.setFromEuler(eu.set(pitch, yaw, roll, 'YXZ')), one);
    const M = m4.clone(),
      a0 = from + gap,
      a1 = from + Math.PI * 2 - gap;
    for (let i = 0; i < n; i++) {
      const p = a0 + ((a1 - a0) * i) / n,
        q = a0 + ((a1 - a0) * (i + 1)) / n,
        j = 1 + (o.rough ?? 0) * (this.r() - 0.5);
      if (o.lost && this.r() < o.lost) continue;
      const at = (a, r, zz) =>
        v3
          .set(Math.cos(a) * r, Math.sin(a) * r, zz)
          .applyMatrix4(M)
          .toArray();
      const r0 = R - (t / 2) * j,
        r1 = R + (t / 2) * j,
        dd = (d / 2) * j;
      this.hex(
        [
          at(p, r0, -dd),
          at(q, r0, -dd),
          at(q, r0, dd),
          at(p, r0, dd),
          at(p, r1, -dd),
          at(q, r1, -dd),
          at(q, r1, dd),
          at(p, r1, dd),
        ],
        o,
      );
    }
    return this;
  }
  // Stones standing proud of a wall face, so that it casts its own small shadows.
  // The face goes a, b along the bottom and c, d back along the top. from is a point behind it.
  relief(a, b, c, d, from, { course = 2, density = 0.16, depth = 0.3, ...o } = {}) {
    const S = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t),
      at = (u, v) => S(S(a, b, u), S(d, c, u), v),
      sub = (p, q) => p.map((v, i) => v - q[i]),
      len = p => Math.hypot(...p);
    const U = sub(b, a),
      V = sub(d, a);
    let n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
    const l =
      len(n) * (n[0] * (a[0] - from[0]) + n[1] * (a[1] - from[1]) + n[2] * (a[2] - from[2]) < 0 ? -1 : 1);
    n = n.map(v => v / l);
    const rows = Math.max(1, Math.round(len(V) / course)),
      w = len(U);
    for (let j = 0; j < rows; j++)
      for (let x = this.r() * course; x < w - course * 2;) {
        const s = course * (1.1 + 1.5 * this.r());
        if (this.r() < density) {
          const u0 = x / w,
            u1 = Math.min(1, (x + s) / w),
            v0 = j / rows,
            v1 = (j + 1) / rows,
            k = depth * (0.25 + 0.75 * this.r()),
            g = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)],
            f = (p, e) => p.map((q, i) => q + n[i] * e);
          this.hex(
            [
              f(g[0], k),
              f(g[1], k),
              f(g[1], -0.2),
              f(g[0], -0.2),
              f(g[3], k * 0.9),
              f(g[2], k * 0.9),
              f(g[2], -0.2),
              f(g[3], -0.2),
            ],
            { solid: false, course: 0, ...o },
          );
        }
        x += s;
      }
    return this;
  }
  // Seven-sided pillar.
  pillar(x, y, z, r0, r1, h, o = {}) {
    const n = 7,
      l = o.lean ?? 0,
      la = o.leanTo ?? 0,
      dx = Math.cos(la) * l,
      dz = Math.sin(la) * l,
      a0 = this.r() * 6;
    for (let i = 0; i < n; i++) {
      // wedges, so each face keeps its own courses
      const a = a0 + (i / n) * 6.28319,
        b = a0 + ((i + 1) / n) * 6.28319,
        c = (a + b) / 2;
      const g = (r, aa, yy, k) => [x + Math.cos(aa) * r + dx * k, yy, z + Math.sin(aa) * r + dz * k];
      this.hex(
        [
          g(0.02, c, y, 0),
          g(r0, a, y, 0),
          g(r0, b, y, 0),
          g(0.03, c, y, 0),
          g(0.02, c, y + h, 1),
          g(r1, a, y + h, 1),
          g(r1, b, y + h, 1),
          g(0.03, c, y + h, 1),
        ],
        { course: 1.1, ...o, solid: false },
      );
    }
    const s = 0.86;
    const k0 = r0 * s,
      k1 = r1 * s;
    const c = [
      [-k0, 0, -k0],
      [k0, 0, -k0],
      [k0, 0, k0],
      [-k0, 0, k0],
      [-k1, h, -k1],
      [k1, h, -k1],
      [k1, h, k1],
      [-k1, h, k1],
    ].map(p => [p[0] + x + (p[1] ? dx : 0), p[1] + y, p[2] + z + (p[1] ? dz : 0)]);
    this.solidOnly(c, o.mat);
    return this;
  }
  solidOnly(c, mat) {
    const { p, n, f, m } = this,
      k = [p.length, n.length, f.length, m.length];
    this.hex(c, { mat });
    p.length = k[0];
    n.length = k[1];
    f.length = k[2];
    m.length = k[3];
    this.#forget();
  }
  // Eight corners as for hex: it is dry under this and nothing grows, however low or thin what is drawn there may be.
  cover(c) {
    this.solidOnly(c);
    this.covers.push(this.solids.pop());
    return this;
  }
  // A round thing with no edges on it, like a haystack: rows of points from the foot up, each row going round the same way and the last joining the first.
  // above: it is low and seen from above, so its pattern lies flat on it instead of going round. A last row that is all one point closes it smoothly.
  // thrown: on a wheel (see round).
  loft(rows, { mat = PALE, course = 0, seed = this.r(), above = false, thrown = false } = {}) {
    const { bent } = this,
      n = rows[0].length,
      at = rows.map(r => (bent ? r.map(bent) : r)),
      P = (j, i) => at[Math.max(0, Math.min(rows.length - 1, j))][(i + n) % n],
      way = (a, b) => a.map((v, k) => b[k] - v),
      cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      mid = [0, 1, 2].map(k => at[0].reduce((v, p) => v + p[k] / n, 0)),
      side = cross(way(P(0, 0), P(0, 1)), way(P(0, 0), P(1, 0))),
      out = side.reduce((v, q, k) => v + q * (P(0, 0)[k] - mid[k]), 0) < 0 ? -1 : 1;
    let v = 0;
    const all = at.map((row, j) => {
      if (j) v += Math.hypot(...way(P(j - 1, 0), P(j, 0)));
      let u = 0;
      return Array.from({ length: n + 1 }, (_, i) => {
        if (i) u += Math.hypot(...way(P(1, i - 1), P(1, i)));
        const q = cross(way(P(j, i - 1), P(j, i + 1)), way(P(j - 1, i), P(j + 1, i))),
          l = Math.hypot(...q) * out || 1;
        return [
          P(j, i),
          q.map(k => k / l),
          above ? [P(j, i)[0], P(j, i)[2], 90, 90] : thrown ? [u, v, 80, 200] : [u, v, 90, 90],
        ];
      });
    });
    // a last row drawn together in one point looks the way those round it do, on the whole
    if (Math.hypot(...way(at.at(-1)[0], at.at(-1)[n >> 1])) < 1e-6 && at.length > 1) {
      const m = [0, 1, 2].map(k => all.at(-2).reduce((v, q, i) => v + (i ? q[1][k] : 0), 0)),
        l = Math.hypot(...m) || 1;
      for (const q of all.at(-1)) q[1] = m.map(k => k / l);
    }
    for (let j = 1; j < all.length; j++)
      for (let i = 0; i < n; i++) {
        const [a, b, c, d] = [all[j - 1][i], all[j - 1][i + 1], all[j][i + 1], all[j][i]];
        for (const [p, q, f] of out > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) {
          this.p.push(...p);
          this.n.push(...q);
          this.f.push(...f);
          this.m.push(mat, course, seed, 0);
        }
      }
    return this;
  }
  // Something turned or coopered: r wide at p, R at q, with n sides that one does not see, because the light goes round them. caps: which ends are shut,
  // 1 the one at p, 2 the one at q, 3 both. Half as wide 80 and 200 high says to the shader that it is round.
  round(p, q, r, R, { mat = PALE, course = 0, seed = this.r(), glyph = 0, caps = 3 } = {}, n = 8) {
    const d = q.map((v, i) => v - p[i]),
      l = Math.hypot(...d);
    if (l < 1e-6) return this;
    const e = d.map(v => v / l),
      cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      U = cr(Math.abs(e[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], e),
      k = Math.hypot(...U),
      u = U.map(v => v / k),
      w = cr(e, u),
      from = this.p.length / 3,
      at = (t, x, y) => p.map((v, i) => v + d[i] * t + u[i] * x + w[i] * y),
      box = [[0, r], [1, R]].flatMap(([t, m]) => [[-m, -m], [m, -m], [m, m], [-m, m]].map(([x, y]) => at(t, x, y))), // prettier-ignore
      to = this.slips ? this.slips(box, { mat, solid: false }) : box,
      off = [0, 1, 2].map(i => to.reduce((v, c, j) => v + (c[i] - box[j][i]) / 8, 0)),
      put = (v, m, f) => {
        const g = v.map((c, i) => c + off[i]);
        this.p.push(...(this.bent ? this.bent(g) : g));
        this.n.push(...m);
        this.f.push(...f, 80, 200);
        this.m.push(mat, course, seed, glyph);
      },
      parts = this.bent ? Math.max(1, Math.min(5, Math.round(l / this.stretch))) : 1,
      wide = (r + R) * Math.PI,
      s = l / Math.hypot(l, r - R),
      c = (r - R) / Math.hypot(l, r - R),
      ring = Array.from({ length: n + 1 }, (_, i) => {
        const a = ((i + 0.5) / n) * Math.PI * 2,
          [x, y] = [Math.cos(a), Math.sin(a)];
        return [x, y, u.map((v, j) => (v * x + w[j] * y) * s + e[j] * c), (i / n) * wide];
      });
    for (let j = 0; j < parts; j++)
      for (let i = 0; i < n; i++)
        for (const [g, h] of [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
          [1, 1],
          [0, 1],
        ]) {
          // prettier-ignore
          const [x, y, m, f] = ring[i + g],
            t = (j + h) / parts,
            z = r + (R - r) * t;
          put(at(t, x * z, y * z), m, [f, t * l]);
        }
    for (const [t, z, m] of [
      [0, r, -1],
      [1, R, 1],
    ]) {
      // prettier-ignore
      if (!(caps & (t + 1)) || z < 1e-3) continue;
      for (let i = 1; i < n - 1; i++)
        for (const j of m > 0 ? [0, i, i + 1] : [0, i + 1, i]) {
          const [x, y] = ring[j];
          put(at(t, x * z, y * z), e.map(v => v * m), [x * z, y * z]); // prettier-ignore
        }
    }
    this.#thin(box, from);
    return this;
  }
  // Everything drawn so far, the other way round: what was on +x is on -x. For a house whose plan is somebody else's, seen in a mirror.
  mirror() {
    const { p, n, f, m } = this,
      swap = (l, k, i) => {
        for (let q = 0; q < k; q++) [l[(i + 1) * k + q], l[(i + 2) * k + q]] = [l[(i + 2) * k + q], l[(i + 1) * k + q]]; // prettier-ignore
      };
    for (let i = 0; i < p.length; i += 3) {
      p[i] = -p[i];
      n[i] = -n[i];
    }
    for (let i = 0; i < p.length / 3; i += 3) {
      swap(p, 3, i);
      swap(n, 3, i);
      swap(f, 4, i);
      swap(m, 4, i);
    }
    for (const o of [...this.solids, ...this.covers]) {
      for (const q of o.planes) q[0] = -q[0];
      [o.lo[0], o.hi[0]] = [-o.hi[0], -o.lo[0]];
    }
    return this;
  }
  // Something from forms.js, drawn with the rest. What it is bumped into as is up to whoever puts it there (solidOnly).
  skin(g) {
    const { position: p, normal: n, aFace: f, aMat: m } = g.attributes;
    for (const i of g.index.array) {
      this.p.push(p.getX(i), p.getY(i), p.getZ(i));
      this.n.push(n.getX(i), n.getY(i), n.getZ(i));
      this.f.push(f.getX(i), f.getY(i), f.getZ(i), f.getW(i));
      this.m.push(m.getX(i), m.getY(i), m.getZ(i), m.getW(i));
    }
    g.dispose();
    return this;
  }
  // rest(x, z): the height of the ground there, for stones lying on sand rather than on a floor
  rubble(x, y, z, r, n, s, { rest, ...o } = {}) {
    for (let i = 0; i < n; i++) {
      const a = this.r() * 6.283,
        d = r * Math.sqrt(this.r()),
        k = s * (0.35 + this.r() * 0.9),
        X = x + Math.cos(a) * d,
        Z = z + Math.sin(a) * d;
      this.block(
        X,
        (rest ? rest(X, Z) : y) - k * 0.35,
        Z,
        k * 1.6,
        k * (0.6 + this.r() * 0.4),
        k * (0.8 + this.r() * 0.5),
        {
          yaw: this.r() * 6.28,
          pitch: (this.r() - 0.5) * 0.6,
          roll: (this.r() - 0.5) * 0.6,
          tx: 0.86,
          tz: 0.88,
          ...o,
        },
      );
    }
    return this;
  }
  // slight: only the thin things (true), or only the rest (false). Left out, everything.
  // A city is millions of corners, held by the page and by the graphics card, so they are kept small: the two corners that both halves of a square
  // share are there once, which way a corner looks takes four bytes, and what it is made of eight.
  geometry(slight) {
    const g = new THREE.BufferGeometry(),
      { p, n, f, m } = this,
      all = p.length / 3,
      runs = slight === undefined ? [[0, all]] : slight ? this.slight : [];
    if (slight === false) {
      let at = 0;
      for (const [q, r] of [...this.slight, [all, all]]) {
        if (q > at) runs.push([at, q]);
        at = r;
      }
    }
    const like = (d, k, i, j) => {
        for (let q = 0; q < k; q++) if (d[i * k + q] !== d[j * k + q]) return false;
        return true;
      },
      same = (i, j) => like(p, 3, i, j) && like(f, 4, i, j) && like(n, 3, i, j) && like(m, 4, i, j),
      keep = [], // which corners are written down
      index = [];
    for (const [from, to] of runs)
      for (let i = from; i < to; i += 3) {
        const at = keep.length;
        if (i + 5 < to) {
          // the next triangle's corners, if they are among this one's
          const has = [3, 4, 5].map(q => [0, 1, 2].findIndex(r => same(i + q, i + r)));
          if (has.filter(q => q >= 0).length > 1) {
            keep.push(i, i + 1, i + 2);
            index.push(at, at + 1, at + 2);
            has.forEach((q, j) => index.push(q >= 0 ? at + q : keep.push(i + 3 + j) - 1));
            i += 3;
            continue;
          }
        }
        keep.push(i, i + 1, i + 2);
        index.push(at, at + 1, at + 2);
      }
    const N = keep.length,
      P = new Float32Array(N * 3),
      D = new Int8Array(N * 4),
      F = new Float32Array(N * 4),
      M = new Uint16Array(N * 4),
      half = THREE.DataUtils.toHalfFloat;
    for (let i = 0; i < N; i++) {
      const k = keep[i];
      for (let q = 0; q < 3; q++) {
        P[i * 3 + q] = p[k * 3 + q];
        D[i * 4 + q] = Math.round(127 * n[k * 3 + q]);
      }
      for (let q = 0; q < 4; q++) {
        F[i * 4 + q] = f[k * 4 + q];
        M[i * 4 + q] = half(m[k * 4 + q]);
      }
    }
    g.setIndex(new THREE.BufferAttribute(N > 65535 ? new Uint32Array(index) : new Uint16Array(index), 1));
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(D, 4, true));
    g.setAttribute('aFace', new THREE.BufferAttribute(F, 4));
    g.setAttribute('aMat', new THREE.Float16BufferAttribute(M, 4));
    g.computeBoundingSphere();
    return g;
  }
}

// ------------------------------------------------------------------ bumping into things
const STEP = 0.62;
// Highest thing underfoot at a local point, looking down from just above step height.
export function floorAt(solids, x, y, z) {
  let best = -1e9;
  const y0 = y + STEP;
  for (const s of solids) {
    if (x < s.lo[0] || x > s.hi[0] || z < s.lo[2] || z > s.hi[2] || s.lo[1] > y0 || s.hi[1] < best) continue;
    let a = -1e9,
      b = 1e9; // heights at which the upright line is inside
    for (const p of s.planes) {
      const c = p[3] - p[0] * x - p[2] * z;
      if (Math.abs(p[1]) < 1e-6) {
        if (c < 0) {
          b = -1e9;
          break;
        }
      } else if (p[1] > 0) b = Math.min(b, c / p[1]);
      else a = Math.max(a, c / p[1]);
    }
    if (b > a && b <= y0 && b > best) best = b;
  }
  return best;
}
export function push(solids, p, r) {
  // p: feet. Moves it out of walls. True if it touched one.
  let hit = false;
  for (let it = 0; it < 3; it++)
    for (const s of solids) {
      if (
        p.x < s.lo[0] - r ||
        p.x > s.hi[0] + r ||
        p.z < s.lo[2] - r ||
        p.z > s.hi[2] + r ||
        p.y + STEP > s.hi[1] ||
        p.y + 1.8 < s.lo[1]
      )
        continue;
      for (const cy of [p.y + STEP + r * 0.6, p.y + 1.5]) {
        let m = -1e9,
          n = null;
        for (const q of s.planes) {
          const e = q[0] * p.x + q[1] * cy + q[2] * p.z - q[3];
          if (e > m) {
            m = e;
            n = q;
          }
        }
        if (m < r && n) {
          const h = Math.hypot(n[0], n[2]);
          if (h < 0.3) continue;
          const k = (r - m) / h;
          p.x += (n[0] / h) * k;
          p.z += (n[2] / h) * k;
          hit = true;
        }
      }
    }
  return hit;
}
// Whether a place is inside one of the solids of something that stands at d { x, y, z, yaw }.
export function within(solids, d, x, y, z) {
  const c = Math.cos(d.yaw),
    s = Math.sin(d.yaw),
    a = x - d.x,
    b = z - d.z,
    p = [a * c - b * s, y - d.y, a * s + b * c];
  return solids.some(
    o =>
      p.every((v, i) => v > o.lo[i] && v < o.hi[i]) &&
      o.planes.every(q => q[0] * p[0] + q[1] * p[1] + q[2] * p[2] < q[3]),
  );
}

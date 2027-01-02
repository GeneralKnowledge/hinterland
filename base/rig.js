// A body with bones under one skin that bends: what quadrupeds.js describes becomes a shape here, and fourlegs.js says every moment where each bone is.
// The shape is made of lofts: a line through the middle of a part (a leg, the trunk, a face) with how far the skin is from it in front, behind and at the
// sides. Together they are one body with a single closed skin over it (`hull`), and each point of it follows every bone it belongs to.
import * as THREE from './vendor/three.module.min.js';

// The bones, and how they hang together. Legs: right (0), then left (1).
export const BONES = ['loin', 'pelvis', 'chest', 'neck', 'nape', 'head', 'jaw', 'tail', 'tail2', 'tail3'];
for (const s of [0, 1]) for (const n of ['blade', 'arm', 'fore', 'cannon', 'hoof', 'thigh', 'shin', 'shank', 'toe', 'ear']) BONES.push(n + s); // prettier-ignore
BONES.push('snout'); // the front of the face, for those whose muzzle can be longer or shorter (shape.js)
export const AT = Object.fromEntries(BONES.map((n, i) => [n, i])),
  COUNT = BONES.length;

const { hypot, max, min, abs, sin, cos, floor, exp, sqrt, PI } = Math,
  ease = t => t * t * (3 - 2 * t);
// A smooth line through stations, each [x, y, z, a, b, w]: a and b are how far the skin is to either side of the line within the animal's own upright
// plane (for something that points forwards, a is up; for something that points down, a is to the front), w is half its width. fine: steps between two of them.
export class Loft {
  // o: { part: its name, bind(u): [[bone, how much], ...] at station u, sq: 2 round, 3 squarer (a number or a function of u), ends: [how far the ends bulge], n: sides, fine }
  constructor(stations, o) {
    Object.assign(this, { sq: 2.2, n: 16, fine: 3, ends: [0.6, 0.6], ...o });
    const S = stations,
      at = i => S[max(0, min(S.length - 1, i))],
      L = (this.l = []);
    for (let i = 0; i < S.length - 1; i++)
      for (let k = 0; k < this.fine; k++)
        L.push(this.#mid(at(i - 1), at(i), at(i + 1), at(i + 2), k / this.fine, i));
    L.push({ p: [...S.at(-1)], u: S.length - 1 });
    // which way it goes at each step, and what is `a` there
    L.forEach((q, i) => {
      const A = L[max(0, i - 1)].p,
        B = L[min(L.length - 1, i + 1)].p,
        d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
        l = hypot(...d) || 1;
      q.d = d.map(v => v / l);
      const m = hypot(q.d[1], q.d[2]) || 1;
      q.v = [0, -q.d[2] / m, q.d[1] / m]; // across the way it goes, without leaving the plane
    });
    this.r = Math.max(...L.map(q => max(q.p[3], q.p[4], q.p[5])));
    const lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9];
    for (const q of L) for (let i = 0; i < 3; i++) (lo[i] = min(lo[i], q.p[i] - this.r)), (hi[i] = max(hi[i], q.p[i] + this.r)); // prettier-ignore
    this.c = lo.map((v, i) => (v + hi[i]) / 2);
    this.R = hypot(...lo.map((v, i) => (hi[i] - v) / 2));
    this.box = [lo, hi];
  }
  // Fritsch and Carlson: through every station without swinging out beyond it
  #mid(A, B, C, D, t, i) {
    const t2 = t * t,
      t3 = t2 * t,
      p = B.map((b, k) => {
        const s0 = b - A[k],
          s1 = C[k] - b,
          s2 = D[k] - C[k],
          m = (x, y) => (k < 3 ? (x + y) / 2 : x * y <= 0 ? 0 : (2 * x * y) / (x + y)),
          m0 = A === B ? s1 : m(s0, s1),
          m1 = C === D ? s1 : m(s1, s2);
        return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * C[k] + (t3 - t2) * m1;
      });
    return { p, u: i + t };
  }
  // How far (x, y, z) is from its skin; leaves in `this.u` which station that is by, and in `this.v` where round it: 1 on top or in front, -1 below or behind.
  d(x, y, z) {
    const f = (this.f ??= this.#flat()),
      n = this.count,
      N = this.even;
    let best = 1e9,
      u = 0;
    for (let i = 0, o = 0; i < n; i++, o += 18) {
      const px = x - f[o],
        py = y - f[o + 1],
        pz = z - f[o + 2],
        t0 = px * f[o + 3] + py * f[o + 4] + pz * f[o + 5],
        t = t0 < 0 ? 0 : t0 > 1 ? 1 : t0,
        dx = px - f[o + 6] * t,
        dy = py - f[o + 7] * t,
        dz = pz - f[o + 8] * t,
        r2 = dx * dx + dy * dy + dz * dz,
        room = best + f[o + 9];
      if (room < 0 || r2 > room * room) continue;
      const a = f[o + 10] + f[o + 11] * t,
        b = f[o + 12] + f[o + 13] * t,
        w = f[o + 14] + f[o + 15] * t,
        s = dy * f[o + 16] + dz * f[o + 17],
        h = s > 0 ? a : b,
        m = h < w ? h : w,
        out = t0 < 0 || t0 > 1,
        over = out ? abs(t0 - t) * this.long[i] : 0,
        e = max(
          1e-4,
          (out ? (i === 0 && t0 < 0 ? this.ends[0] : i === n - 1 && t0 > 1 ? this.ends[1] : 1) : 1) * m,
        ),
        E = N[i],
        k = E === 2 ? sqrt((dx * dx) / (w * w) + (s * s) / (h * h) + (over * over) / (e * e)) : (abs(dx / w) ** E + abs(s / h) ** E + (over ? (over / e) ** E : 0)) ** (1 / E), // prettier-ignore
        // from "how many times its own size" to metres, by the size in that direction
        q = sqrt(dx * dx + s * s + over * over),
        d = k > 1e-6 ? q - q / k : -m;
      if (d < best) {
        best = d;
        u = i + t;
        this.v = s / max(1e-6, sqrt((dx * h * dx * h) / (w * w) + s * s));
        this.t = min(w, (a + b) / 2);
      }
    }
    const i = min(n - 1, floor(u));
    this.u = this.l[i].u + (this.l[i + 1].u - this.l[i].u) * (u - i);
    return best;
  }
  // its pieces as plain numbers, for d()
  #flat() {
    const { l } = this,
      f = [];
    this.count = l.length - 1;
    this.even = l.map(q => (typeof this.sq === 'number' ? this.sq : this.sq(q.u)));
    this.long = [];
    for (let i = 0; i < l.length - 1; i++) {
      const A = l[i].p,
        B = l[i + 1].p,
        v = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
        L = v[0] ** 2 + v[1] ** 2 + v[2] ** 2 || 1e-12,
        m = hypot(v[1], v[2]) || 1e-9;
      this.long.push(sqrt(L));
      f.push(A[0], A[1], A[2], v[0] / L, v[1] / L, v[2] / L, ...v, max(...A.slice(3), ...B.slice(3)));
      for (const k of [3, 4, 5]) f.push(A[k], B[k] - A[k]);
      f.push(-v[2] / m, v[1] / m);
    }
    return new Float64Array(f);
  }
  // Its skin by itself: rings of n points. from, to: leave the rest out. Gives points { p, u, a: round it, 0 in front or on top }, and triangles.
  mesh({ n = this.n, skip = 1 } = {}) {
    const P = [],
      I = [],
      { l } = this,
      rings = [];
    const sq = u => (typeof this.sq === 'number' ? this.sq : this.sq(u)),
      ring = (q, size, along) => {
        const [x, y, z, a, b, w] = q.p,
          N = sq(q.u),
          o = P.length;
        for (let j = 0; j < n; j++) {
          const A = (j / n) * 2 * PI,
            c = cos(A),
            s = sin(A),
            k = (abs(c) ** N + abs(s) ** N) ** (-1 / N),
            v = c * k * (c > 0 ? a : b) * size,
            r = s * k * w * size;
          P.push({ p: [x + r + q.d[0] * along, y + q.v[1] * v + q.d[1] * along, z + q.v[2] * v + q.d[2] * along], u: q.u, a: A }); // prettier-ignore
        }
        rings.push(o);
      },
      cap = (q, e, side) => {
        const r = min(q.p[3], q.p[4], q.p[5]) * e;
        return [0.35, 0.68, 0.92].map(t => [q, cos((t * PI) / 2), side * sin((t * PI) / 2) * r]);
      };
    const all = l.filter((_, i) => i % skip === 0 || i === l.length - 1),
      begin = this.ends[0] > 0 ? cap(l[0], this.ends[0], -1).reverse() : [],
      end = this.ends[1] > 0 ? cap(l.at(-1), this.ends[1], 1) : [];
    for (const c of begin) ring(...c);
    for (const q of all) ring(q, 1, 0);
    for (const c of end) ring(...c);
    const N = P.length;
    P.push(
      { p: mean(P, rings[0], n), u: l[0].u, a: 0 },
      { p: mean(P, rings.at(-1), n), u: l.at(-1).u, a: 0 },
    );
    for (let r = 0; r < rings.length - 1; r++)
      for (let j = 0; j < n; j++) {
        const a = rings[r] + j,
          b = rings[r] + ((j + 1) % n),
          c = rings[r + 1] + j,
          d = rings[r + 1] + ((j + 1) % n);
        I.push(a, c, b, b, c, d);
      }
    for (let j = 0; j < n; j++) {
      I.push(N, rings[0] + j, rings[0] + ((j + 1) % n));
      I.push(N + 1, rings.at(-1) + ((j + 1) % n), rings.at(-1) + j);
    }
    return { P, I };
  }
}
const mean = (P, o, n) => [0, 1, 2].map(i => P.slice(o, o + n).reduce((a, q) => a + q.p[i], 0) / n);

const DYE = 10;
// rig: { lofts, melt, joints, paint(p, n, q), ears, beads, fur }, as quadrupeds.js gives it. coarse: with fewer corners, for far away.
// paint says how much of the colours 1, 2, 3 and 4 (or a later one) a point has: q = { part, u, a, s: side }.
export function skinned(rig, o) {
  const work = skinning(rig, o);
  for (;;) { const { done, value } = work.next(); if (done) return value; } // prettier-ignore
}
// The skin of a whole rig as a field, for whatever has to lie on it (burden.js): all(L, x, y, z) how far a point is from the skin over the lofts L, grad which way
// out is there, whose the bones that move it and its colours.
export function fieldOf(rig) {
  const { lofts, melt } = rig;
  const all = (L, x, y, z) => {
      let d = 1e9;
      for (const q of L) {
        const m = q.melt ?? melt,
          e = q.d(x, y, z),
          h = max(m - abs(d - e), 0) / m;
        d = min(d, e) - h * h * m * 0.25;
      }
      return d;
    },
    // four looks at the corners of a small tetrahedron
    grad = (L, x, y, z, s) => {
      const a = all(L, x + s, y - s, z - s),
        b = all(L, x - s, y - s, z + s),
        c = all(L, x - s, y + s, z - s),
        d = all(L, x + s, y + s, z + s),
        g = [a - b - c + d, -a - b + c + d, -a + b - c + d],
        l = hypot(...g) || 1;
      return g.map(v => v / l);
    };
  // whose bones move a point, and how it is coloured: by every part whose skin it is on, more by the nearer. So two skins that run into one another agree.
  const whose = (L, x, y, z, n) => {
    const bones = new Map(),
      l = L.map(q => ({ q, d: q.d(x, y, z), u: q.u, v: q.v })),
      least = min(...l.map(e => e.d)),
      colours = [0, 0, 0, 0];
    let all = 0,
      slot = 0;
    for (const { q, d, u, v } of l) {
      const w = exp((-(d - least) / (q.melt ?? melt)) * 5);
      if (w < 0.02) continue;
      for (const [b, m] of q.bind(u)) bones.set(AT[b], (bones.get(AT[b]) ?? 0) + w * m);
      const c = rig.paint([x, y, z], n, { part: q.part, u, c: v, s: q.side ?? 0 });
      if (c > 4) slot = c;
      tinted(c).forEach((t, i) => (colours[i] += t * w));
      all += w;
    }
    return { bones, colours: colours.map(t => t / all), slot };
  };
  return { all, grad, whose, lofts };
}
// The same a little at a time: it stops for breath every fraction of a millisecond or so, for whoever has a picture to draw meanwhile.
export function* skinning(rig, { coarse = false } = {}) {
  const { lofts, melt } = rig,
    pos = [],
    nor = [],
    tint = [],
    face = [],
    mat = [],
    bone = [],
    much = [],
    index = [];
  let closed = 0; // how much of index is the one skin, without a gap (see the tests)
  const { all, grad, whose } = fieldOf(rig);
  const put = (p, n, w, k, slot = 0, gloss = 0, tip = 0) => {
    pos.push(...p);
    nor.push(...n);
    tint.push(...w);
    face.push(p[2] + p[0] * 0.7, p[1], 90 + tip, 90);
    mat.push(DYE + slot, gloss, 0.4, 0);
    if (rig.muzzle) k = [...k].flatMap(q => { const u = q[0] === AT.head ? rig.muzzle(p) : 0; return u ? [[q[0], q[1] * (1 - u)], [AT.snout, q[1] * u]] : [q]; }); // prettier-ignore
    const l = [...k].sort((a, b) => b[1] - a[1]).slice(0, 4),
      sum = l.reduce((a, q) => a + q[1], 0) || 1;
    for (let i = 0; i < 4; i++) {
      bone.push(l[i]?.[0] ?? 0);
      much.push((l[i]?.[1] ?? 0) / sum);
    }
    return pos.length / 3 - 1;
  };
  // far away the seam where a leg goes into the body is not seen, and by themselves legs need far fewer corners
  const alone = q => q.apart || (coarse && ['fore', 'hind', 'paw', 'tail', 'mane'].includes(q.part)),
    body = lofts.filter(q => !alone(q)),
    add = ([x, y, z], L, part, step) => {
      const n = grad(L, x, y, z, step),
        { bones, colours, slot } = whose(L, x, y, z, n),
        r = rig.rough?.([x, y, z], L.length > 1 ? L.reduce((a, q) => (q.d(x, y, z) < a.d(x, y, z) ? q : a)).part : part) ?? 0; // prettier-ignore
      return put([x + n[0] * r, y + n[1] * r, z + n[2] * r], n, colours, bones, slot);
    };
  {
    const { P, I } = yield* hull(body, all, { melt, H: rig.H, coarse }),
      o = pos.length / 3;
    let k = 0;
    for (const { p, near, s } of P) {
      add(p, near, near[0].part, s * 0.35);
      if (++k % 16 === 0) yield;
    }
    for (const i of I) index.push(o + i);
    closed = I.length;
  }
  if (rig.rough) {
    // wool: the light falls on the locks themselves
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    nor.splice(0, nor.length, ...g.attributes.normal.array);
  }
  // hooves and toes are bodies of their own, stuck on
  for (const q of lofts)
    if (alone(q) && !(coarse && q.small)) {
      const { P, I } = q.mesh(coarse ? { n: q.apart ? 4 : 6, skip: 2 } : {}),
        o = pos.length / 3;
      for (const { p } of P) add(p, [q], q.part, q.r * 0.1);
      for (const i of I) index.push(o + i);
    }
  const on = {
    // where the skin of the head is, from outside: how far to the side, and to the front
    side: (y, z) => cast(x => all(lofts, x, y, z), 1),
    front: (x, y) => -cast(z => all(lofts, x, y, -z), 3),
    normal: (x, y, z) => grad(lofts, x, y, z, melt * 0.1),
    all: (x, y, z) => all(lofts, x, y, z),
  };
  yield;
  // small things: eyes, noses, horns, claws, each on one bone
  for (const b of rig.beads?.(on) ?? []) {
    if (coarse && b.fine) continue;
    const g = coarse && b.plain ? b.plain : b,
      o = pos.length / 3;
    g.P.forEach((p, i) => put(p, g.N[i], tinted(g.S?.[i] ?? b.slot), [[AT[b.bone], 1]], b.slot > 4 ? b.slot : 0, b.wet ? 1 : 0)); // prettier-ignore
    for (const i of g.I) index.push(o + i);
  }
  yield;
  if (rig.fur && !coarse) hairs(rig.fur, { pos, nor, tint, mat, bone, much, index, face });
  const g = new THREE.BufferGeometry(),
    f = (n, l, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(l), k));
  f('position', pos, 3);
  f('normal', nor, 3);
  f('aFace', face, 4);
  f('aMat', mat, 4);
  f('aTint', tint, 4);
  g.setAttribute('aBone', new THREE.BufferAttribute(new Uint8Array(bone), 4));
  f('aMuch', much, 4);
  g.setIndex(index);
  g.userData.closed = closed;
  return g;
}
// One skin over all the parts together. Space is cut into boxes, and those again, the smaller the thinner the body is there; every box the skin goes through
// gets one corner of it, and the corners round an edge the skin crosses are joined (dual contouring, Ju and others 2002). So it is closed whatever meets there.
function* hull(lofts, all, { melt, H, coarse }) {
  const lo = [0, 1, 2].map(i => min(...lofts.map(q => q.box[0][i]))),
    hi = [0, 1, 2].map(i => max(...lofts.map(q => q.box[1][i]))),
    size = max(...lo.map((v, i) => hi[i] - v)) * 1.05,
    from = lo.map((v, i) => (v + hi[i]) / 2 - size * [0.5, 0.4871, 0.5063][i]),
    P = [],
    I = [],
    known = new Map(),
    N = 4096,
    value = (i, j, k, L) => {
      const key = (i * (N + 1) + j) * (N + 1) + k;
      let v = known.get(key);
      if (v === undefined) known.set(key, (v = all(L, from[0] + (i / N) * size, from[1] + (j / N) * size, from[2] + (k / N) * size))); // prettier-ignore
      return v;
    };
  const grow = function* (i, j, k, n, L) {
    const s = (n / N) * size,
      half = s / 2,
      x = from[0] + (i / N) * size + half,
      y = from[1] + (j / N) * size + half,
      z = from[2] + (k / N) * size + half,
      far = half * 1.7321,
      close = [];
    let want = 1e9,
      d = 1e9;
    for (const q of L) {
      const [a, b] = q.box,
        w = far + (q.melt ?? melt);
      if (x < a[0] - w || y < a[1] - w || z < a[2] - w || x > b[0] + w || y > b[1] + w || z > b[2] + w)
        continue;
      const e = q.d(x, y, z);
      // squashed parts are measured roughly, so leave some room
      if (e > (far + (q.melt ?? melt)) * 1.4) continue;
      close.push(q);
      d = min(d, e);
      if (abs(e) < far * 1.5)
        want = min(
          want,
          sqrt(q.t * H * 0.02) * (coarse ? 4.4 : 1.6) * (q.crisp ?? 1),
          coarse ? 1e9 : 1.25 * q.t,
        ); // never wider than what it has to show
    }
    if (!close.length || d > far * 1.4 + melt * 0.3 || d < -far * 2.2 - melt)
      return { n, o: [i, j, k], L, v: -1 };
    if ((s > want || s > size / 9) && n > 1) {
      const h = n / 2,
        kids = [];
      for (let c = 0; c < 8; c++) kids.push(n > 128 ? yield* grow(i + (c & 1) * h, j + ((c >> 1) & 1) * h, k + (c >> 2) * h, h, close) : whole(grow(i + (c & 1) * h, j + ((c >> 1) & 1) * h, k + (c >> 2) * h, h, close))); // prettier-ignore
      if (n > 64) yield;
      return kids.every(q => !q.kids && q.v < 0) ? { n, o: [i, j, k], L, v: -1 } : { kids };
    }
    // the middle of where its edges are crossed, then onto the skin
    const at = [];
    for (let c = 0; c < 8; c++)
      at.push(value(i + (c & 1) * n, j + ((c >> 1) & 1) * n, k + (c >> 2) * n, close));
    let m = 0,
      p = [0, 0, 0];
    for (let c = 0; c < 8; c++)
      for (let a = 0; a < 3; a++) {
        const e = c | (1 << a);
        if (e === c || at[c] < 0 === at[e] < 0) continue;
        const t = at[c] / (at[c] - at[e]);
        for (let b = 0; b < 3; b++) p[b] += b === a ? t : (c >> b) & 1;
        m++;
      }
    if (!m) return { n, o: [i, j, k], L, at, v: -1 };
    p = [x, y, z].map((v, a) => v - half + (p[a] / m) * s);
    // which way is out, from the corners, is good enough to get there by
    const g = [0, 1, 2].map(a => { let v = 0; for (let c = 0; c < 8; c++) v += (c >> a) & 1 ? at[c] : -at[c]; return v / 4 / s; }), // prettier-ignore
      l = max(0.3, g[0] ** 2 + g[1] ** 2 + g[2] ** 2);
    for (let r = 0; r < 3; r++) {
      const d = all(close, ...p);
      if (abs(d) < s * 0.012) break;
      p = p.map((v, a) => v - max(-s / 3, min(s / 3, (g[a] * d) / l)));
    }
    return { n, o: [i, j, k], L: close, at, v: P.push({ p, near: close, s }) - 1 };
  };
  const kid = (q, a, x, b, y, c, z) => (q.kids ? q.kids[(x << a) | (y << b) | (z << c)] : q),
    edge = (q, e) => {
      const u = (e + 1) % 3,
        v = (e + 2) % 3;
      if (q.some(c => c.kids)) {
        for (const h of [0, 1]) edge(q.map((c, j) => kid(c, u, 1 - (j & 1), v, 1 - (j >> 1), e, h)), e); // prettier-ignore
        return;
      }
      // the smallest of the four says where this edge is
      if (q.every(c => c.v < 0)) return;
      let b = 0;
      q.forEach((c, j) => c.n < q[b].n && (b = j));
      const m = q[b],
        c = ((1 - (b & 1)) << u) | ((1 - (b >> 1)) << v),
        end = c => m.at?.[c] ?? value(m.o[0] + (c & 1) * m.n, m.o[1] + ((c >> 1) & 1) * m.n, m.o[2] + (c >> 2) * m.n, m.L), // prettier-ignore
        A = end(c),
        B = end(c | (1 << e)),
        inside = A < 0;
      if (inside === B < 0) return;
      // a large box beside a small one may have missed that the skin just dips into it: without a corner of its own there would be a hole
      for (const g of q)
        if (g.v < 0) {
          const { near, s } = P[q.find(c => c.v >= 0).v];
          g.v = P.push({ p: from.map((f, a) => f + ((m.o[a] + (((c >> a) & 1) + (a === e ? A / (A - B) : 0)) * m.n) / N) * size), near, s }) - 1; // prettier-ignore
        }
      const l = [q[0], q[1], q[3], q[2]].map(c => c.v).filter((v, i, l) => v !== l[(i + 1) % l.length]);
      if (l.length < 3) return;
      if (!inside) l.reverse();
      // the shorter way across, so that nothing thin is cut
      const far = (a, b) => hypot(...P[a].p.map((v, i) => v - P[b].p[i]));
      if (l.length === 4 && far(l[1], l[3]) < far(l[0], l[2])) l.push(l.shift());
      I.push(l[0], l[1], l[2]);
      if (l.length === 4) I.push(l[0], l[2], l[3]);
    },
    face = (a, b, d) => {
      if (!a.kids && !b.kids) return;
      const u = (d + 1) % 3,
        v = (d + 2) % 3;
      for (const x of [0, 1])
        for (const y of [0, 1]) face(kid(a, d, 1, u, x, v, y), kid(b, d, 0, u, x, v, y), d);
      for (const [e, o] of [[u, v], [v, u]]) // prettier-ignore
        for (const h of [0, 1])
          edge([0, 1, 2, 3].map(j => { const [s, r] = (e + 1) % 3 === d ? [j & 1, j >> 1] : [j >> 1, j & 1]; return kid(s ? b : a, d, 1 - s, o, r, e, h); }), e); // prettier-ignore
    },
    cell = q => {
      if (!q.kids) return;
      q.kids.forEach(cell);
      for (let d = 0; d < 3; d++) {
        const u = (d + 1) % 3,
          v = (d + 2) % 3;
        for (const x of [0, 1])
          for (const y of [0, 1]) face(kid(q, d, 0, u, x, v, y), kid(q, d, 1, u, x, v, y), d);
        for (const h of [0, 1])
          edge(
            [0, 1, 2, 3].map(j => kid(q, u, j & 1, v, j >> 1, d, h)),
            d,
          );
      }
    };
  cell(yield* grow(0, 0, 0, N, lofts));
  return { P, I };
}
const whole = g => { for (;;) { const r = g.next(); if (r.done) return r.value; } }; // prettier-ignore
const cast = (f, far) => {
  let v = far;
  for (let i = 0; i < 90 && f(v) > 1e-4; i++) v -= max(1e-4, 0.7 * f(v));
  return v;
};
// a colour's number, or how much of each: [1st, 2nd, 3rd, 4th]
const tinted = s => (Array.isArray(s) ? s : [+(s === 1), +(s === 2), +(s === 3), +(s > 3)]);

// Hair that stands off the skin. fur: a list of { n, long, lie: [x, y, z], where(p, bone): how long there, 0 to 1, thin, only: [a, b], dye: its colour, if it is not that of the skin below }.
// only: these are not on everybody: each has a figure between a and b, and is there on whoever is so hairy (0 to 1, shape.js) or more.
function hairs(fur, G) {
  let s = 77;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647,
    { pos, nor, tint, mat, bone, much, index, face } = G,
    faces = index.length,
    sum = [];
  let all = 0;
  const v = (A, i) => new THREE.Vector3(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]),
    a = new THREE.Vector3(),
    b = new THREE.Vector3();
  for (let i = 0; i < faces; i += 3) {
    a.copy(v(pos, index[i + 1])).sub(v(pos, index[i]));
    b.copy(v(pos, index[i + 2])).sub(v(pos, index[i]));
    sum.push((all += mat[index[i] * 4 + 1] ? 0 : a.cross(b).length()));
  }
  for (const { n, long, lie, where = () => 1, thin = 0.16, up = 0.25, only, dye } of [fur].flat()) {
    const way = new THREE.Vector3(...lie),
      mid = i => [0, 1, 2].reduce((p, j) => p.addScaledVector(v(pos, index[i * 3 + j]), 1 / 3), new THREE.Vector3()); // prettier-ignore
    // those that only some have are all put where they can be, so that none is worked out for nothing
    let sums = sum,
      most = all;
    if (only) {
      most = 0;
      sums = sum.map(
        (s, i) => (most += (s - (sum[i - 1] ?? 0)) * where(mid(i), BONES[bone[index[i * 3] * 4]])),
      );
    }
    for (let k = 0; k < n; k++) {
      const r = rnd() * most;
      let lo = 0,
        hi = sums.length - 1;
      while (lo < hi) sums[(lo + hi) >> 1] < r ? (lo = ((lo + hi) >> 1) + 1) : (hi = (lo + hi) >> 1);
      const t = [0, 1, 2].map(j => index[lo * 3 + j]);
      let x = rnd(),
        y = rnd();
      if (x + y > 1) [x, y] = [1 - x, 1 - y];
      const mix = A => v(A, t[0]).multiplyScalar(1 - x - y).addScaledVector(v(A, t[1]), x).addScaledVector(v(A, t[2]), y), // prettier-ignore
        p = mix(pos),
        m = mix(nor).normalize(),
        l = long * where(p, BONES[bone[t[0] * 4]]) * (0.6 + 0.8 * rnd());
      if (!(l > long * 0.12)) continue;
      const from = only ? max(1, floor(50 * (only[0] + (only[1] - only[0]) * rnd()) + 0.5)) / 50 : 0;
      const d = way
          .clone()
          .addScaledVector(m, -way.dot(m))
          .normalize()
          .addScaledVector(m, up * (0.6 + 0.8 * rnd())),
        side = d
          .clone()
          .cross(m)
          .normalize()
          .multiplyScalar(l * thin),
        o = pos.length / 3;
      p.addScaledVector(m, -0.1 * l);
      for (const [q, tip] of [
        [p.clone().sub(side), 0],
        [p.clone().add(side), 0],
        [p.clone().addScaledVector(d, l), 1],
      ]) {
        // prettier-ignore
        pos.push(q.x, q.y, q.z);
        nor.push(m.x, m.y, m.z);
        face.push(q.z + q.x * 0.7, q.y, 90 + tip, 90);
        for (let c = 0; c < 4; c++) {
          tint.push(dye === undefined ? tint[t[0] * 4 + c] : +(c === dye - 1));
          bone.push(bone[t[0] * 4 + c]);
          much.push(much[t[0] * 4 + c]);
        }
        mat.push(mat[t[0] * 4], 2, 0.4, from);
      }
      index.push(o, o + 1, o + 2, o, o + 2, o + 1);
    }
  }
}

// ---- small things
export const BEAD = {
  // An egg: middle, three radii; up and out: which way its height and its front go
  ball(c, r, bone, slot, { n = 12, wet = slot === 3, up, out, fine = false } = {}) {
    const g = new THREE.SphereGeometry(1, n, max(5, floor(n * 0.7)));
    g.scale(...(r.length ? r : [r, r, r]));
    if (out) {
      const z = new THREE.Vector3(...out).normalize(),
        y = new THREE.Vector3(...(up ?? [0, 1, 0]));
      y.addScaledVector(z, -y.dot(z)).normalize();
      g.applyMatrix4(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
    }
    return { bone, slot, wet, fine, ...listed(g, c) };
  },
  // A tapering tube through [x, y, z, radius]; ridge: rings round it, as on a goat's horn
  tube(points, bone, slot, { n = 7, flat = 1, fine = false, ridge } = {}) {
    const P = [],
      N = [],
      I = [],
      l = points.map(p => new THREE.Vector3(...p)),
      w = new THREE.Vector3();
    let u = null;
    l.forEach((p, i) => {
      w.subVectors(l[min(i + 1, l.length - 1)], l[max(0, i - 1)]).normalize();
      if (!u) u = new THREE.Vector3(...(abs(w.x) < 0.8 ? [1, 0, 0] : [0, 1, 0]));
      u.addScaledVector(w, -u.dot(w)).normalize(); // carried along, so that it never twists
      const v = w.clone().cross(u);
      for (let j = 0; j < n; j++) {
        const a = (j / n) * 2 * PI,
          q = u
            .clone()
            .multiplyScalar(cos(a))
            .addScaledVector(v, sin(a) * flat),
          r = points[i][3] * (ridge ? ridge(i / (l.length - 1)) : 1);
        P.push(p.clone().addScaledVector(q, r).toArray());
        N.push(q.normalize().toArray());
        const k = i * n + j,
          m = i * n + ((j + 1) % n);
        if (i) I.push(k - n, m - n, k, m - n, m, k);
      }
    });
    return { bone, slot, wet: false, fine, P, N, I };
  },
  // An ear, a cup with an inside: root, tip, half its width, which way it opens, how far it is rolled up (0 flat, 1 half a tube), its shape: where along it is widest
  ear(
    root,
    tip,
    wide,
    open,
    bone,
    { roll = 0.55, wides = 0.4, sharp = 1, slot = 0, inside = 1, n = 6, base = 0.45 } = {},
  ) {
    const A = new THREE.Vector3(...root),
      Y = new THREE.Vector3(...tip).sub(A),
      Z = new THREE.Vector3(...open).addScaledVector(Y, -Y.dot(new THREE.Vector3(...open)) / Y.lengthSq()).normalize(),
      X = Y.clone().normalize().cross(Z),
      P = [],
      N = [],
      I = [],
      S = [],
      width = v => (v < wides ? base + (1 - base) * ease(v / wides) : (1 - ((v - wides) / (1 - wides)) ** (1.4 + 1 / sharp)) ** (0.55 + 0.3 * sharp)) * wide; // prettier-ignore
    for (const s of [1, -1]) {
      const o = P.length;
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= n; j++) {
          const v = i / n,
            q = (j / n) * 2 - 1,
            w = max(1e-4, width(v)),
            a = q * PI * 0.5 * roll * (1.25 - 0.6 * v),
            bend = PI * 0.5 * roll,
            r = w / max(0.5, bend * 0.9),
            p = A.clone().addScaledVector(Y, v).addScaledVector(X, r * sin(a) * (0.9 + 0.1 * roll)).addScaledVector(Z, r * (1 - cos(a)) - r * 0.35 - s * -0.0 - (s < 0 ? wide * 0.07 : 0)), // prettier-ignore
            m = X.clone().multiplyScalar(-sin(a)).addScaledVector(Z, cos(a)).multiplyScalar(s);
          P.push(p.toArray());
          N.push(m.toArray());
          S.push(s > 0 && abs(q) < 0.9 && v < 0.93 ? inside : slot);
        }
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const a = o + i * (n + 1) + j,
            b = a + 1,
            c = a + n + 1,
            d = c + 1;
          I.push(...(s > 0 ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
        }
    }
    return { bone, slot, wet: false, P, N, I, S };
  },
};
const listed = (g, c) => {
  const p = g.attributes.position,
    m = g.attributes.normal,
    P = [],
    N = [];
  for (let i = 0; i < p.count; i++) {
    P.push([p.getX(i) + c[0], p.getY(i) + c[1], p.getZ(i) + c[2]]);
    N.push([m.getX(i), m.getY(i), m.getZ(i)]);
  }
  return { P, N, I: [...g.index.array] };
};

// How a point of the skin gets to where its bones are. Each bone is two dots of tBone, in the row of whoever it belongs to: how it is turned, and where, and how big.
// Behind the point of aRow stands which row of tShape is theirs, in 256ths, if they are of another shape than the kind (shape.js): one dot for what is done to each bone,
// and a last one for how hairy it is. A hair that is not on everybody (the last figure of aMat) is folded up into nothing on all others.
export const BENT = /* glsl */ `
#ifdef BONES
uniform highp sampler2D tBone,tShape;attribute vec4 aBone,aMuch,aTint;attribute float aRow;attribute vec4 aCoat;
void bent(inout vec3 p,inout vec3 n){
  float fat=mix(.7+.6*fract(aCoat.z),1.,smoothstep(.42,.62,-p.z/(floor(aCoat.y/16.)*.01)));p.x*=fat;n.x/=fat; // how broad it is, its head aside
  vec3 P=vec3(0.),N=vec3(0.);int row=int(aRow),own=int(fract(aRow)*256.+.5)-1;
  if(aMat.w>0.&&(own<0||texelFetch(tShape,ivec2(${COUNT},own),0).x<aMat.w)){p=vec3(0.);return;}
  for(int i=0;i<4;i++){float w=aMuch[i];if(w<=0.)continue;int c=int(aBone[i]+.5)*2;vec4 q=texelFetch(tBone,ivec2(c,row),0),t=texelFetch(tBone,ivec2(c+1,row),0);
    vec3 a=p,b=n;if(own>=0){vec4 s=texelFetch(tShape,ivec2(c/2,own),0);a=vec3(s.x*p.x,s.y*p.y+s.z*p.z,s.z*p.y+s.w*p.z);b=normalize(vec3(n.x/s.x,vec2(s.w*n.y-s.z*n.z,s.y*n.z-s.z*n.y)/(s.y*s.w-s.z*s.z)));}
    P+=w*(t.w*(a+2.*cross(q.xyz,cross(q.xyz,a)+q.w*a))+t.xyz);N+=w*(b+2.*cross(q.xyz,cross(q.xyz,b)+q.w*b));}
  p=P;n=normalize(N);
}
#endif`;
export const bentShade = /* glsl */ `attribute vec4 aMat;${BENT}
void main(){vec3 p=position,n=normal;bent(p,n);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);}`;
// Where the shield sits on the left forearm at rest, facing outwards; crowd.js draws it there.
export { BOARD } from './boards.js';
// A tall one hangs there across the arm: how far it goes up and down from the middle of the arm when that is held in front, and half its width.
export const TALL = { up: 0.36, low: 0.76, wide: 0.33 };

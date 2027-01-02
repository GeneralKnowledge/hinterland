// A quarter of a city as it stands, drawn from its record (fabric.js) and from nothing else: the same record always looks the same.
// What a house is comes from itself; what it looks like also comes from what is round it. A side with no air before it gets no windows and no
// wall of its own, a narrow passage gets small high ones, eaves stop where a neighbour begins, a shed's roof falls away from what it leans on.
// Outlines are convex and may have any number of sides. Everything is drawn as single faces, not blocks, because there are hundreds of houses.
import { STONE, DAUB, WOOD, IRON, THATCH, BURNT, STRAW, EARTH, OLD, windowOf } from 'base/homes.js';
import { hash } from 'base/random.js';
import { put } from 'base/goods.js';
import { bare, front as facing } from 'base/ages.js';
import { face, MASONRY } from 'base/towers.js';
import { keepsakes, prop, skew } from 'base/handmade.js';
import { sides, area, middle, LIFT } from './fabric.js';
import { ply } from './uses.js';

const { hypot, max, min, abs, floor, round, PI, cos, sin } = Math,
  mix = (p, q, u) => p.map((v, i) => v + (q[i] - v) * u),
  up = (p, y) => [p[0], y, p[1]],
  ROOF = { thatch: THATCH, shingle: WOOD, turf: THATCH, slab: STONE, flat: DAUB },
  WALL = { wood: WOOD, daub: DAUB, stone: STONE },
  THICK = { thatch: 0.34, shingle: 0.12, turf: 0.3, slab: 0.14, flat: 0.1 },
  STEEP = { thatch: 1.05, shingle: 0.85, turf: 0.5, slab: 0.62 };

// Each side moved outwards by its own distance: d(i).
export function grown(o, d) {
  const S = sides(o).map(([x, z, c], i) => [x, z, c + d(i)]),
    n = o.length;
  return o.map((p, i) => {
    const a = S[(i + n - 1) % n],
      b = S[i],
      k = a[0] * b[1] - a[1] * b[0];
    if (abs(k) < 0.12) return [p[0] + b[0] * d(i), p[1] + b[1] * d(i)];
    const x = (a[2] * b[1] - b[2] * a[1]) / k,
      z = (a[0] * b[2] - b[0] * a[2]) / k,
      e = hypot(x - p[0], z - p[1]),
      most = 1.8 * max(abs(d(i)), abs(d((i + n - 1) % n))) + 1e-6;
    return e > most ? mix(p, [x, z], most / e) : [x, z];
  });
}
// What one bumps into: the outline as one upright piece.
export function solid(b, o, y0, y1, mat) {
  const xs = o.map(p => p[0]),
    zs = o.map(p => p[1]);
  b.solids.push({
    planes: [...sides(o).map(([x, z, c]) => [x, 0, z, c]), [0, 1, 0, y1], [0, -1, 0, -y0]],
    lo: [min(...xs), y0, min(...zs)],
    hi: [max(...xs), y1, max(...zs)],
    mat,
  });
}
// Two sides that look away from each other, and are short: the gables stand on them.
function ends(o) {
  const S = sides(o),
    long = o.map((p, i) => hypot(o[(i + 1) % o.length][0] - p[0], o[(i + 1) % o.length][1] - p[1]));
  let best = null;
  for (let i = 0; i < o.length; i++)
    for (let j = i + 1; j < o.length; j++) {
      const k = S[i][0] * S[j][0] + S[i][1] * S[j][1];
      if (k > -0.6 || long[i] < 1.4 || long[j] < 1.4) continue;
      const v = long[i] + long[j] + 5 * (1 + k);
      if (!best || v < best.v) best = { i, j, v };
    }
  return best;
}
// A flat roof with a low wall round it, where people sit in the evening. One can step onto it from a stair, so that wall is only to be seen.
// used: somebody lives on top of it.
function terrace(b, f, h, W, y, q, used) {
  const n = W.length,
    S = sides(W),
    I = grown(W, () => -0.24),
    high = used ? 0.3 : 0.42 + 0.5 * q(80),
    top = y + high;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      o = [S[i][0], 0, S[i][1]];
    face(b, up(W[i], y - 0.02), up(W[j], y - 0.02), up(W[j], top), up(W[i], top), o, h.wall);
    face(b, up(I[i], y), up(I[j], y), up(I[j], top), up(I[i], top), [-o[0], 0, -o[2]], h.wall);
    face(b, up(W[i], top), up(W[j], top), up(I[j], top), up(I[i], top), [0, 1, 0], h.wall);
    if (i && i < n - 1) face(b, up(I[0], y + 0.06), up(I[i], y + 0.06), up(I[j], y + 0.06), up(I[0], y + 0.06), [0, 1, 0], { mat: DAUB, seed: q(81) }); // prettier-ignore
  }
  if (used || h.kind !== 'house') return top;
  // what one finds up there: a shade of cloth on four poles, the washing, jars, wood for the oven
  const L = I.map((p, i) => hypot(I[(i + 1) % n][0] - p[0], I[(i + 1) % n][1] - p[1])),
    k = L.indexOf(max(...L)),
    yaw = Math.atan2(-(I[(k + 1) % n][1] - I[k][1]), I[(k + 1) % n][0] - I[k][0]),
    room = Math.sqrt(area(I)),
    has = q(82);
  if (room < 2.6) return top;
  if (has < 0.3) {
    const w = room * 0.55,
      d = room * 0.42,
      c = cos(yaw),
      s = sin(yaw);
    for (const e of [-1, 1])
      for (const g of [-1, 1])
        f.block((e * w * c) / 2 + (g * d * s) / 2, y, (-e * w * s) / 2 + (g * d * c) / 2, 0.08, 1.95 + 0.12 * q(83 + e + 2 * g), 0.08, { mat: WOOD, solid: false }); // prettier-ignore
    b.block(0, y + 2, 0, w + 0.3, 0.05, d + 0.3, { mat: 10 + floor(15 * q(84)), yaw, roll: 0.07 * (q(85) - 0.5), pitch: 0.08 * (q(86) - 0.5), solid: false }); // prettier-ignore
  } else if (has < 0.55) {
    const a = mix(I[k], [0, 0], 0.25),
      c = mix(I[(k + 1) % n], [0, 0], 0.25),
      l = hypot(c[0] - a[0], c[1] - a[1]);
    for (const p of [a, c]) f.block(p[0], y, p[1], 0.07, 1.75, 0.07, { mat: WOOD, solid: false });
    for (let i = 0; i < 4; i++) {
      const p = mix(a, c, (i + 0.6 + 0.3 * q(87 + i)) / 4.4);
      f.block(p[0], y + 0.85, p[1], (l / 6) * (0.7 + 0.6 * q(91 + i)), 0.8, 0.03, { mat: 10 + floor(15 * q(95 + i)), yaw, solid: false }); // prettier-ignore
    }
  } else if (has < 0.75 && room > 4) {
    // a small room up there, or on a rich house a dome
    const w = room * 0.42,
      m = mix(I[k], [0, 0], 0.55);
    b.block(m[0], y, m[1], w, 1.9, w * 0.9, { mat: h.wall.mat, seed: q(99), yaw, course: h.wall.course });
    if (h.means > 0.6)
      for (const [i, r] of [0.94, 0.72, 0.4].entries())
        b.block(m[0], y + 1.9 + i * w * 0.17, m[1], w * r, w * 0.17, w * r * 0.9, { mat: DAUB, yaw, seed: 0.2, tx: [0.77, 0.56, 0.1][i], tz: [0.77, 0.56, 0.1][i], solid: false }); // prettier-ignore
  }
  for (let i = 0; i < 4 * q(100); i++) {
    const p = mix(I[floor(q(101 + i) * n)], [0, 0], 0.2 + 0.15 * q(105 + i)),
      t = 0.25 + 0.25 * q(109 + i);
    f.block(p[0], y + 0.05, p[1], t, t * 1.2, t, { mat: q(113 + i) < 0.5 ? DAUB : WOOD, tx: 0.7, tz: 0.7, yaw: i, solid: false }); // prettier-ignore
  }
  return top;
}
// A roof over any convex outline. O: the outline with its eaves, W: the walls under it, y: how high the walls are.
function roof(b, h, O, W, y, q) {
  const kind = h.roof,
    look = {
      mat: h.grand && kind === 'slab' ? 11 : h.tiled ? EARTH : ROOF[kind], // sheets of lead
      glyph: h.grand ? -1 : 0,
      seed: q(80),
      course: kind === 'turf' ? -0.9 : kind === 'slab' ? 0 : h.fresh ? 0.8 : 0.35 * q(81),
    },
    n = O.length,
    T = THICK[kind],
    S = sides(O),
    drop = O.map((p, i) => min(0.45, 0.75 * hypot(p[0] - W[i][0], p[1] - W[i][1]))), // eaves hang a little below the top of the wall
    skirt = (yy, i, under = () => y - 0.02) => {
      // the edge of the roof, and the underside from there to the wall
      const j = (i + 1) % n,
        o = [S[i][0], 0, S[i][1]];
      face(
        b,
        up(O[i], yy(O[i], i)),
        up(O[j], yy(O[j], j)),
        up(O[j], yy(O[j], j) + T),
        up(O[i], yy(O[i], i) + T),
        o,
        look,
      );
      if (hypot(O[i][0] - W[i][0], O[i][1] - W[i][1]) > 0.12)
        face(
          b,
          up(O[i], yy(O[i], i)),
          up(O[j], yy(O[j], j)),
          up(W[j], under(j)),
          up(W[i], under(i)),
          [0, -1, 0],
          {
            mat: WOOD,
            seed: 0.4,
          },
        );
    };
  if (h.fall) {
    // it leans on something: the roof falls away from there
    const [fx, fz] = h.fall,
      top = max(...O.map(p => -(p[0] * fx + p[1] * fz))),
      deep = top + max(...O.map(p => p[0] * fx + p[1] * fz)),
      rise = min(1.5, deep * 0.45),
      yy = p => y + rise * ((max(...O.map(e => e[0] * fx + e[1] * fz)) - (p[0] * fx + p[1] * fz)) / deep);
    for (let i = 1; i < n - 1; i++)
      face(
        b,
        up(O[0], yy(O[0]) + T),
        up(O[i], yy(O[i]) + T),
        up(O[i + 1], yy(O[i + 1]) + T),
        up(O[0], yy(O[0]) + T),
        [0, 1, 0],
        look,
      );
    for (let i = 0; i < n; i++) {
      skirt(yy, i, k => yy(W[k]) - 0.02);
      const j = (i + 1) % n;
      face(
        b,
        up(W[i], y - 0.05),
        up(W[j], y - 0.05),
        up(W[j], yy(W[j]) + 0.1),
        up(W[i], yy(W[i]) + 0.1),
        [S[i][0], 0, S[i][1]],
        h.wall,
      );
    }
    return y + rise + T;
  }
  const e = ends(O),
    mid = [0, 1].map(k => O.reduce((s, p) => s + p[k], 0) / n);
  let A, B, half;
  if (e) {
    A = mix(O[e.i], O[(e.i + 1) % n], 0.5);
    B = mix(O[e.j], O[(e.j + 1) % n], 0.5);
    const L = hypot(B[0] - A[0], B[1] - A[1]);
    half = area(O) / L / 2;
  } else {
    A = B = mid;
    half = Math.sqrt(area(O)) / 2;
  }
  const rise = min(half * STEEP[kind] * (0.9 + 0.25 * q(82)), 5.4),
    hip = e && h.grand ? 0.7 : e && kind !== 'slab' ? (q(83) < 0.3 ? 0.42 : 0) : 0, // the ends cut back
    sag = h.grand ? 0 : 0.14 * q(84),
    a = e ? mix(A, B, hip * 0.5) : A,
    c = e ? mix(B, A, hip * 0.5) : B,
    top = y + rise + T,
    ridge = u => [
      a[0] + (c[0] - a[0]) * u,
      top - sag * 4 * u * (1 - u) * (e ? 1 : 0),
      a[1] + (c[1] - a[1]) * u,
    ],
    flat = (p, i) => y - drop[O.indexOf(p)],
    eave = i => y - drop[i] + T,
    dx = c[0] - a[0],
    dz = c[1] - a[1],
    LL = dx * dx + dz * dz || 1;
  const slope = (i, u, v) => {
    const j = (i + 1) % n,
      o = [S[i][0], 0.8, S[i][1]],
      m = mix(O[i], O[j], 0.5);
    if (hypot(O[j][0] - O[i][0], O[j][1] - O[i][1]) > 5 && abs(u - v) > 0.3) {
      // in two pieces, so that the ridge can sag
      const w = (u + v) / 2;
      const h = (eave(i) + eave(j)) / 2;
      face(b, up(O[i], eave(i)), up(m, h), ridge(w), ridge(u), o, look);
      face(b, up(m, h), up(O[j], eave(j)), ridge(v), ridge(w), o, look);
    } else face(b, up(O[i], eave(i)), up(O[j], eave(j)), ridge(v), ridge(u), o, look);
  };
  // straw and shingles that were put on later lie on top of the rest, and are another colour
  const again = i => {
    const j = (i + 1) % n,
      L = hypot(O[j][0] - O[i][0], O[j][1] - O[i][1]),
      v = q(87 + i);
    if (kind === 'slab' || kind === 'turf' || L < 3 || v > 0.75 - 0.5 * h.means) return;
    const r0 = ridge(e ? along(O[i]) : 0),
      r1 = ridge(e ? along(O[j]) : 0),
      o = [S[i][0], 0.8, S[i][1]],
      at = (u, w) => {
        const g = mix(mix(up(O[i], eave(i)), up(O[j], eave(j)), u), mix(r0, r1, u), w);
        return [g[0] + S[i][0] * 0.05, g[1] + 0.06, g[2] + S[i][1] * 0.05];
      },
      a = 0.18 + 0.4 * q(88 + i),
      w = 0.12 + 0.3 * q(89 + i),
      c = a + min(0.3, 1.6 / L);
    face(b, at(a, w), at(c, w - 0.03), at(c - 0.02, w + 0.27), at(a + 0.03, w + 0.3), o, { ...look, course: look.course > 0.6 ? -0.5 : 0.95, seed: q(86) }); // prettier-ignore
  };
  const along = p => max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / LL));
  for (let i = 0; i < n; i++) {
    skirt(flat, i);
    const j = (i + 1) % n;
    if (!e) slope(i, 0, 0);
    else if (i === e.i || i === e.j) {
      const at = i === e.i ? 0 : 1;
      if (hip) slope(i, at, at);
      else {
        // the gable wall, a little back from the edge of the roof
        const M = mix(W[i], W[j], 0.5),
          under = top - T + 0.09;
        face(
          b,
          up(W[i], y - 0.05),
          up(W[j], y - 0.05),
          up(M, under),
          up(M, under),
          [S[i][0], 0, S[i][1]],
          h.gable ?? h.wall,
        );
        const R = ridge(at);
        for (const [p, s, k] of [
          [O[i], W[i], i],
          [O[j], W[j], j],
        ]) {
          face(b, up(p, eave(k) - T), up(p, eave(k)), R, [R[0], R[1] - T, R[2]], [S[i][0], 0, S[i][1]], look);
          face(b, up(p, eave(k) - T), up(s, y - 0.02), up(M, under), [R[0], R[1] - T, R[2]], [0, -1, 0], {
            mat: WOOD,
            seed: 0.4,
          });
        }
      }
    } else {
      // which end of the ridge each corner belongs to: the corners beside a gable go right to its end
      const e0 = i === (e.i + 1) % n ? 0 : i === (e.j + 1) % n ? 1 : along(O[i]),
        e1 = j === e.i ? 0 : j === e.j ? 1 : along(O[j]);
      slope(i, e0, e1);
      again(i);
    }
  }
  return top;
}
// Something flat upon a wall: from u0 to u1 metres along it, v0 to v1 above y, standing out by z.
const patch = (m, p, q, S, u0, u1, y0, y1, z, o, skew = 0) => {
  const L = hypot(q[0] - p[0], q[1] - p[1]),
    at = u => {
      const e = mix(p, q, u / L);
      return [e[0] + S[0] * z, e[1] + S[1] * z];
    };
  face(m, up(at(u0), y0), up(at(u1), y0), up(at(u1 + skew), y1), up(at(u0 + skew), y1), [S[0], 0, S[1]], o);
};
const LAP = 0.004; // pieces of one wall lie over one another by this much, or light shines through where a long edge meets short ones
const BACK = 0.16; // how far a door is set back into its wall; a window a little less
// A beam that stands out of the wall and has edges to be seen.
const beam = (m, p, q, S, u0, u1, y0, y1, z, seed, mat = WOOD) =>
  patch(m, p, q, S, u0, u1, y0, y1, z, { mat, seed });

// A wall with holes in it: [{ u0, u1, v0, v1, deep }], metres along it and up. The stones or boards run on behind them as if it were one piece; each has its
// reveals, as deep as it is set back, in f, and the lowest, which the sill hides, in c: from where those are no longer drawn they are narrower than a hair. z: how far before the wall all this lies. No two of them share a stretch of it.
function holed(m, f, c, p, q, S, y0, y1, o, holes, z = 0) {
  const L = hypot(q[0] - p[0], q[1] - p[1]),
    H = y1 - y0,
    { mat, course = 0, seed = 0.5, glyph = 0 } = o,
    at = (u, v, d = 0) => [p[0] + ((q[0] - p[0]) * u) / L + S[0] * (z - d), v, p[1] + ((q[1] - p[1]) * u) / L + S[1] * (z - d)], // prettier-ignore
    flip = (q[1] - p[1]) * S[0] - (q[0] - p[0]) * S[1] > 0, // which way round it is seen from outside
    part = (u0, u1, v0, v1) => {
      if (u1 - u0 < 1e-3 || v1 - v0 < 1e-3) return;
      const c = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; // prettier-ignore
      for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
        m.p.push(...at(...c[i]));
        m.n.push(S[0], 0, S[1]);
        m.f.push(c[i][0] - L / 2, c[i][1] - y0, L / 2, H);
        m.m.push(mat, course, seed, glyph);
      }
    },
    way = [(q[0] - p[0]) / L, 0, (q[1] - p[1]) / L],
    back = way.map(v => -v);
  // as few pieces as will do: from one door to the next, one strip under a row of windows, one over it, and what stands between them
  const all = [...holes].sort((a, b) => a.u0 - b.u0);
  for (let i = 0, u = 0; i <= all.length;) {
    const g = all[i];
    let j = i + 1;
    while (g && all[j] && all[j].v0 === g.v0 && all[j].v1 === g.v1) j++;
    const row = all.slice(i, j),
      end = all[j]?.u0 ?? L;
    if (!g) {
      part(u, L, y0, y1);
      break;
    }
    const [l, r] = [u && u - LAP, end < L ? end + LAP : L];
    part(l, r, y0, g.v0);
    part(l, r, g.v1, y1);
    for (const { u0, u1 } of row) {
      part(u, u0, max(y0, g.v0 - LAP), min(y1, g.v1 + LAP));
      u = u1;
    }
    part(u, end, max(y0, g.v0 - LAP), min(y1, g.v1 + LAP));
    u = end;
    i = j;
    if (i >= all.length) break;
  }
  for (const { u0, u1, v0, v1, deep: d } of all) {
    if (!d) continue;
    face(f, at(u0, v0), at(u0, v0, d), at(u0, v1, d), at(u0, v1), way, o);
    face(f, at(u1, v0), at(u1, v0, d), at(u1, v1, d), at(u1, v1), back, o);
    face(f, at(u0, v1), at(u1, v1), at(u1, v1, d), at(u0, v1, d), [0, -1, 0], o);
    face(c, at(u0, v0), at(u1, v0), at(u1, v0, d), at(u0, v0, d), [0, 1, 0], o);
  }
}
// A beam with sides to it, from z0 to z1 before the wall: its front in m, its sides in c.
function bar(m, c, p, q, S, u0, u1, y0, y1, z0, z1, o) {
  const L = hypot(q[0] - p[0], q[1] - p[1]),
    at = (u, v, z) => [
      p[0] + ((q[0] - p[0]) * u) / L + S[0] * z,
      v,
      p[1] + ((q[1] - p[1]) * u) / L + S[1] * z,
    ],
    way = [(q[0] - p[0]) / L, 0, (q[1] - p[1]) / L];
  face(m, at(u0, y0, z1), at(u1, y0, z1), at(u1, y1, z1), at(u0, y1, z1), [S[0], 0, S[1]], o);
  for (const [u, e] of [[u0, -1], [u1, 1]]) face(c, at(u, y0, z0), at(u, y0, z1), at(u, y1, z1), at(u, y1, z0), way.map(v => v * e), o); // prettier-ignore
  for (const [y, e] of [[y0, -1], [y1, 1]]) face(c, at(u0, y, z0), at(u1, y, z0), at(u1, y, z1), at(u0, y, z1), [0, e, 0], o); // prettier-ignore
}

// A board nailed on where something broke: l long, w wide, its middle u along the wall and y up, turned a little.
const nailed = (m, p, q, S, u, y, l, w, turn, z, seed) => {
  const L = hypot(q[0] - p[0], q[1] - p[1]),
    at = (a, c) => {
      const e = mix(p, q, (u + a * cos(turn) - c * sin(turn)) / L);
      return [e[0] + S[0] * z, y + a * sin(turn) + c * cos(turn), e[1] + S[1] * z];
    };
  face(m, at(-l / 2, -w / 2), at(l / 2, -w / 2), at(l / 2, w / 2), at(-l / 2, w / 2), [S[0], 0, S[1]], {
    mat: WOOD,
    course: 0.85,
    seed,
  });
};

function burnt(b, f, h, o, q, near) {
  const stone = h.mat === 'stone',
    S = sides(o),
    n = o.length;
  for (let i = 1; i < n - 1; i++)
    face(f, up(o[0], 0.07), up(o[i], 0.07), up(o[i + 1], 0.07), up(o[0], 0.07), [0, 1, 0], {
      mat: h.state === 'burnt' ? BURNT : EARTH,
      seed: q(90),
    });
  const inner = grown(o, () => -0.4),
    mat = stone || h.foot ? OLD : h.state === 'burnt' ? BURNT : DAUB;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      L = hypot(o[j][0] - o[i][0], o[j][1] - o[i][1]),
      k = max(1, round(L / 1.6)),
      high = u =>
        stone ? 1 + 2.6 * q(100 + i * 9 + u) ** 2 + (u % k ? 0 : 1.1) : 0.35 + 0.8 * q(100 + i * 9 + u);
    for (let v = 0; v < k; v++) {
      const A = mix(o[i], o[j], v / k),
        B = mix(o[i], o[j], (v + 1) / k),
        C = mix(inner[i], inner[j], v / k),
        D = mix(inner[i], inner[j], (v + 1) / k),
        y0 = high(v),
        y1 = high(v + 1),
        w = { mat, seed: h.look, course: mat === OLD ? 0.4 : 0 };
      if (near[i].free < 0.3 && near[i].other) continue;
      if (i === h.front && abs((v + 0.5) / k - h.door) < 0.5 / k + 0.02) continue; // where the door was
      face(b, up(A, -0.5), up(B, -0.5), up(B, y1), up(A, y0), [S[i][0], 0, S[i][1]], w);
      face(b, up(C, 0), up(D, 0), up(D, y1), up(C, y0), [-S[i][0], 0, -S[i][1]], w);
      face(b, up(A, y0), up(B, y1), up(D, y1), up(C, y0), [0, 1, 0], w);
      const piece = [A, B, D, C];
      solid(b, area(piece) < 0 ? piece.reverse() : piece, -0.5, (y0 + y1) / 2, mat);
    }
  }
  // what is left of the roof lies inside
  const m = [0, 1].map(k => o.reduce((s, p) => s + p[k], 0) / n);
  for (let i = 0; i < 5; i++) {
    const a = q(140 + i) * PI * 2,
      p = [m[0] + cos(a) * 1.3 * q(145 + i), m[1] + sin(a) * 1.3 * q(145 + i)];
    f.block(p[0], 0.1 + 0.25 * i * q(150), p[1], 0.16, 0.16, 2 + 2 * q(151 + i), {
      mat: h.state === 'burnt' ? BURNT : WOOD,
      yaw: q(155 + i) * PI,
      pitch: 0.5 * (q(160 + i) - 0.5),
      solid: false,
    });
  }
}
// How far the roof of a house lies above its threshold.
export const tall = h => storey(h) * (1 + 0.94 * (h.floors - 1));
// The wooden house on top of one of stone. t: how one gets up there (Fabric.top). { house: a record like any other, but round the middle of its own outline
// and with y, how high it stands; at: [x, z] before its door, null if one comes up through the floor; head: [x, z, how high] where the stair ends }
export function aloft(h, t) {
  const S = sides(h.out),
    y = tall(h) + 0.06,
    q = i => hash(floor(h.look * 1e6), i, 966),
    hole = t.how === 'hole';
  let k = 0;
  if (!hole) {
    // it stands back on the side where one comes up
    let far = -1e9;
    S.forEach(([a, b, c], i) => {
      const d = a * t.head[0] + b * t.head[1] - c;
      if (d > far) ((far = d), (k = i));
    });
  }
  const o = grown(h.out, i => (i === k && !hole ? -1.15 : -0.12 - 0.5 * q(i) ** 2)),
    out = area(o) > 7 ? o : grown(h.out, i => (i === k && !hole ? -1 : -0.1)),
    [nx, nz] = S[k],
    a = out[k],
    b = out[(k + 1) % out.length],
    l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
    u = hole ? 0.5 : max(0.7 / l, min(1 - 0.7 / l, ((t.head[0] - a[0]) * (b[0] - a[0]) + (t.head[1] - a[1]) * (b[1] - a[1])) / l / l)), // prettier-ignore
    p = mix(a, b, u);
  return {
    y,
    at: hole ? null : [p[0] + nx * 0.6, p[1] + nz * 0.6],
    head: hole ? null : [t.head[0] - nx * 0.75, t.head[1] - nz * 0.75],
    house: { ...h, out, mid: middle(out), fx: nx, fz: nz, door: hole ? null : u, kind: 'back', floors: 1, top: 0, jetty: 0, over: 0, foot: false, reused: false, mat: q(20) < 0.75 ? 'wood' : 'daub', roof: q(21) < 0.7 ? 'shingle' : 'thatch', flues: false, means: h.means * 0.6, look: q(22), up: 0, down: -0.85 }, // prettier-ignore
  };
}
// The outside stair to a house on top of another, round the middle of the one below: treads between two boards, a post under them, a rail.
// top: how high it goes, if not to the roof.
export function stair(b, f, h, t, foot, top = tall(h) + 0.06) {
  const rise = top - foot, // foot: how high the ground is where it begins
    a = [t.x - h.mid[0], t.z - h.mid[1]],
    dx = sin(t.yaw),
    dz = cos(t.yaw),
    n = max(4, round(rise / 0.21)),
    run = t.long - 0.9,
    W = t.wide,
    q = i => hash(floor(h.look * 1e6), i, 967),
    at = (s, w) => [a[0] + dx * s + dz * w, a[1] + dz * s - dx * w];
  for (let i = 0; i < n; i++) {
    const y = foot + ((i + 1) * rise) / n,
      p = at(((i + 0.5) * run) / n, 0);
    b.block(p[0], y - 0.09, p[1], W, 0.09, run / n + 0.05, { mat: WOOD, yaw: t.yaw, seed: q(i), roll: 0.03 * (q(30 + i) - 0.5) }); // prettier-ignore
  }
  const m = at(run + 0.45, 0);
  b.block(m[0], foot + rise - 0.1, m[1], W, 0.1, 0.95, { mat: WOOD, yaw: t.yaw, seed: q(60) });
  for (const w of [-W / 2, W / 2]) {
    const p = at(run / 2, w);
    f.block(p[0], foot + rise / 2 - 0.28, p[1], 0.07, 0.2, hypot(run, rise), { mat: WOOD, yaw: t.yaw, pitch: -Math.atan2(rise, run), solid: false }); // prettier-ignore
  }
  // which side of it is not the wall
  const e = at(run / 2, 1),
    w = hypot(...e) > hypot(...at(run / 2, -1)) ? 1 : -1;
  for (const s of [run * 0.5, run, t.long - 0.06]) {
    const p = at(s, (w * W) / 2),
      y = foot + rise * min(1, s / run);
    f.block(p[0], foot - 0.3, p[1], 0.1, y - foot + 1.2, 0.1, { mat: WOOD, solid: false });
  }
  const p = at(run * 0.75, (w * W) / 2),
    g = at(run + 0.45, (w * W) / 2);
  f.block(p[0], foot + rise * 0.75 + 0.8, p[1], 0.06, 0.07, hypot(run, rise) / 2, { mat: WOOD, yaw: t.yaw, pitch: -Math.atan2(rise, run), solid: false }); // prettier-ignore
  f.block(g[0], foot + rise + 0.82, g[1], 0.06, 0.07, 0.95, { mat: WOOD, yaw: t.yaw, solid: false });
}
// How high the ground floor of a house is.
export const storey = h => {
  const u = hash(floor(h.look * 1e6), 4, 963);
  return h.kind === 'lean' || h.kind === 'shed'
    ? 1.9 + 0.4 * u
    : 2.35 + 0.35 * u + 0.3 * h.means + (h.grand ? 0.75 : 0);
};
// Where the windows are in side i of floor l, L metres long: u, their middle along it, w wide, t high. d: where the door is, if it is in there.
export function windows(h, i, l, L, tight, d) {
  const q = i => hash(floor(h.look * 1e6), i, 963),
    k = max(0, floor((L - 0.6) / (tight ? 3 : 2.05 + 0.5 * q(23)))),
    w = tight ? 0.4 : 0.62 + 0.25 * h.means * q(24),
    t = tight ? 0.45 : 0.8 + 0.25 * h.means,
    o = [];
  // who has money has them all alike, tall, and in a row
  if (h.grand && !tight) {
    const n = floor((L - 1) / 2.3);
    for (let v = 0; v < n; v++) {
      const u = (L * (v + 0.5)) / n;
      if (d === null || abs(u - d) > 1.5) o.push({ u, v, w: 0.98, t: l > 1 ? 1.25 : 1.75, sill: l > 1 ? 0.9 : 0.75 }); // prettier-ignore
    }
    return o;
  }
  for (let v = 0; v < k; v++) {
    const u = (L * (v + 0.5)) / k + 0.3 * (q(30 + v + 7 * i + 31 * l) - 0.5);
    if (d !== null && abs(u - d) < 1.15) continue;
    if (q(300 + v + 7 * i + 31 * l) < (l ? 0.14 : 0.24)) continue;
    o.push({ u, v, w, t, sill: tight ? 1.45 : 0.95 });
  }
  return o;
}
// The room behind the door of a house that stands (js/indoors.js), round its middle.
// l: on which floor.
export function roomOf(h, near, thick, l = 0) {
  const o = h.out.map(p => [p[0] - h.mid[0], p[1] - h.mid[1]]),
    S = sides(o),
    front = S.reduce((k, s, i) => (s[0] * h.fx + s[1] * h.fz > S[k][0] * h.fx + S[k][1] * h.fz ? i : k), 0),
    pts = grown(o, () => -thick),
    wins = [];
  let door = null;
  o.forEach((p, i) => {
    const e = o[(i + 1) % o.length],
      s = S[i],
      L = hypot(e[0] - p[0], e[1] - p[1]),
      at = u => [mix(p, e, u / L)[0] - s[0] * thick, mix(p, e, u / L)[1] - s[1] * thick];
    let d = null;
    if (i === front) {
      const wide = h.kind === 'house' ? 1.05 : 0.9,
        a = max(0.1, min(L - wide - 0.1, h.door * L - wide / 2)),
        [x, z] = at(a + wide / 2);
      d = h.door * L;
      door = { x, z, wide };
    }
    if (near[i].free > 0.9)
      for (const { u, w, t, sill } of windows(h, i, l, L, near[i].free < 2.2, d)) {
        const [x, z] = at(u);
        wins.push({ x, z, wide: w, tall: t, sill });
      }
  });
  return { pts, door, windows: wins, high: storey(h) * (l ? 0.94 : 1) - 0.12 };
}
// A chimney at A, from y up through the roof, whose ridge is at top: wider where it comes out of it, so that the rain runs off; narrower above; and at its end
// whatever keeps the rain out and the draught up. From afar it is a shaft; what is in f must look whole without what is in c.
function chimney(b, f, c, [x, z], y, top, o, q) {
  const H = top + 0.72,
    kind = q(0),
    plain = { ...o, course: 0 };
  f.block(x, y, z, 0.94, top + 0.1 - y, 0.94, { ...o, tx: 0.95, tz: 0.95 });
  c.block(x, top + 0.1, z, 0.9, 0.12, 0.9, { ...plain, tx: 0.78, tz: 0.78 });
  b.block(x, y, z, 0.69, H + 0.1 - y, 0.69, { ...o, tx: 0.95, tz: 0.95 });
  // two rows of stones that stand out, the upper one further
  c.block(x, H - 0.02, z, 0.76, 0.1, 0.76, plain);
  f.block(x, H + 0.08, z, 0.88, 0.1, 0.88, { ...plain, tx: 0.96, tz: 0.96, seed: q(1) }); // prettier-ignore
  const Y = H + 0.18;
  if (kind < 0.4) {
    // a slab on four stones, with the smoke coming out under it
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.block(x + i * 0.25, Y, z + j * 0.25, 0.17, 0.22, 0.17, { ...plain, seed: q(2 + i + 3 * j) }); // prettier-ignore
    f.block(x, Y, z, 0.3, 0.2, 0.3, { mat: BURNT, solid: false });
    f.block(x, Y + 0.2, z, 0.84, 0.1, 0.84, {
      ...plain,
      roll: 0.05 * (q(7) - 0.5),
      yaw: 0.1 * (q(8) - 0.5),
    });
  } else {
    // pots of clay, black at the mouth, one of them never quite straight
    c.block(x, Y, z, 0.62, 0.07, 0.62, { mat: DAUB, solid: false, tx: 0.7, tz: 0.7 });
    for (const e of kind < 0.72 ? [0] : [-1, 1]) {
      const [X, h, r] = [x + e * 0.17, 0.32 + 0.16 * q(9 + e), e ? 0.1 : 0.14],
        tip = 0.06 * (q(12 + e) - 0.5);
      f.round([X, Y, z], [X + tip, Y + h, z], r, r * 0.84, { mat: DAUB, course: 1, seed: q(15 + e), caps: 0 }, 7); // prettier-ignore
      c.round([X + tip, Y + h - 0.02, z], [X + tip, Y + h + 0.05, z], r * 1.08, r * 1.08, { mat: DAUB, course: 1, seed: q(15 + e), caps: 0 }, 7); // prettier-ignore
      c.round([X + tip, Y + h, z], [X + tip, Y + h + 0.035, z], r, r, { mat: BURNT, caps: 2 }, 7);
    }
  }
}
// One building. b: what is seen from far off, f: what only matters near by. near: for each side { free, other, high } (Fabric.near).
// Drawn round its own middle, which is given back by whoever keeps the record.
// high: told where the upper windows over the door are, if somebody wants to look out of one: (x, y of that floor, z).
// The new front of an old house: thin, of better stone than the rest, up past the eaves, so that from the street one sees nothing of the roof. Every family
// has its own way to end it. Here and there it has come off, and the old house looks out.
// What makes a great house of one that is only large: a foot of rough blocks, flat pillars from the ground to the eaves wherever the windows leave room for them, a band
// at every floor, and a door that people see from the end of the street.
function palatial(b, h, { L, y0, deep, y1, gaps, at, box, trim, q }) {
  const H = storey(h),
    door = gaps.find(g => g.h > 3) ?? { u: L / 2, w: 1.4 },
    free = (u, w) => u - w > 0 && u + w < L && gaps.every(g => abs(g.u - u) > g.w / 2 + w),
    [d0, d1] = [door.u - door.w / 2 - 0.55, door.u + door.w / 2 + 0.55];
  box(0, d0, deep, y0 + 0.75, 1.9, 0, d0, { ...trim, course: 0.38 });
  box(d1, L, deep, y0 + 0.75, 1.9, d1, L, { ...trim, course: 0.38 });
  for (let y = y0 + H, l = 1; l < h.floors; l++, y += H * 0.94) box(0, L, y - 0.13, y + 0.13, 1.7);
  const n = max(2, round(L / 2.6)),
    on = [0.28, L - 0.28];
  for (let i = 1; i < n; i++)
    for (const by of [0, 0.35, -0.35, 0.7, -0.7])
      if (free((L * i) / n + by, 0.24)) {
        on.push((L * i) / n + by);
        break;
      }
  for (const u of on) {
    if (u > d0 - 0.3 && u < d1 + 0.3) continue;
    box(u - 0.24, u + 0.24, y0 + 0.7, y1 - 0.3, 1.8);
    box(u - 0.33, u + 0.33, y1 - 0.62, y1 - 0.3, 2.3);
  }
  // a heavy moulding under the roof, and balls on it
  box(0, L, y1 - 0.3, y1 - 0.02, 3);
  // the door: steps, two columns, and a balcony to be seen on
  const [x, , z] = at(door.u, 0, 0),
    yaw = Math.atan2(h.fx, h.fz),
    f = put(b, x, y0, z, yaw),
    w = door.w / 2 + 0.42,
    o = { mat: OLD, solid: false };
  for (const [i, r] of [1.5, 1.15].entries()) f.block(0, -0.62 + i * 0.16, r / 2, 2 * w + 1.4 - i * 0.4, 0.62, r, { ...o, course: 0 }); // prettier-ignore
  for (const e of [-1, 1]) {
    f.block(e * w, 0, 0.72, 0.42, 0.3, 0.42, o);
    f.block(e * w, 0.3, 0.72, 0.3, H - 0.75, 0.3, { ...o, tx: 0.84, tz: 0.84 });
    f.block(e * w, H - 0.45, 0.72, 0.44, 0.22, 0.44, o);
  }
  f.block(0, H - 0.23, 0.5, 2 * w + 0.8, 0.26, 1, o);
  if (h.floors > 1)
    for (let i = 0; i <= 8; i++) {
      const u = (i / 8 - 0.5) * (2 * w + 0.6);
      f.block(u, H + 0.03, 0.92, 0.11, 0.62, 0.11, { ...o, tx: 0.7, tz: 0.7 });
      if (i === 8) f.block(0, H + 0.65, 0.92, 2 * w + 0.8, 0.12, 0.2, o);
    }
  if (h.family) f.block(0, H * 1.35, 0.3, 0.95, 1.5, 0.05, { ...o, mat: 10 + floor(q(95) * 15), glyph: 1 + floor(q(96) * 5) }); // prettier-ignore
}
function facade(b, h, o, S, F, y0, deep, q) {
  const A = h.family,
    i = h.front,
    [p, e] = [o[i], o[(i + 1) % o.length]],
    s = S[i],
    L = hypot(e[0] - p[0], e[1] - p[1]),
    st = { ...MASONRY[`cut${A.stone}`], seed: q(90), solid: false },
    trim = { ...MASONRY[`cut${[3, 0, 3, 1][A.stone]}`], course: 0, seed: q(91), solid: false },
    at = (u, y, out) => {
      const m = mix(p, e, u / L),
        k = out * 0.19 - 0.02;
      return [m[0] + s[0] * k, y, m[1] + s[1] * k];
    },
    box = (u0, u1, v0, v1, out, w0 = u0, w1 = u1, o = trim) =>
      b.hex([at(u0, v0, 0), at(u1, v0, 0), at(u1, v0, out), at(u0, v0, out), at(w0, v1, 0), at(w1, v1, 0), at(w1, v1, out), at(w0, v1, out)], o); // prettier-ignore
  const high = F.y1 - y0,
    lost = (h.grand ? [] : bare(L, high, k => q(920 + k), 0.5 * q(92), q(93) < 0.12).map(g => ({ ...g, y: g.y + y0, w: g.w * 0.6, h: g.h * 0.6 }))); // prettier-ignore
  facing(b, at, L, deep, F.y1, [...lost, ...F.gaps], k => q(940 + k), st);
  // a sill under every window and a stone over it
  for (const g of F.gaps) {
    const [u0, u1] = [max(0, g.u - g.w / 2 - 0.1), min(L, g.u + g.w / 2 + 0.1)];
    if (g.h < 3) box(u0, u1, g.y - g.h / 2 - 0.12, g.y - g.h / 2, 1.35);
    if (A.point > 0) box(u0, u1, g.y + g.h / 2, g.y + g.h / 2 + 0.34, 1.15, g.u - 0.12, g.u + 0.12);
    else box(u0, u1, g.y + g.h / 2, g.y + g.h / 2 + 0.2, 1.15);
  }
  if (h.grand) palatial(b, h, { L, y0, deep, y1: F.y1, gaps: F.gaps, at, box, trim, q });
  if (h.top) return void box(0, L, F.y1 - 0.18, F.y1, 1.3);
  const up = min(2.7, L * 0.42);
  if (A.tip === 'slope') {
    box(0, L, F.y1, F.y1 + up, 1, L / 2 - 0.25, L / 2 + 0.25, st);
    box(L / 2 - 0.28, L / 2 + 0.28, F.y1 + up, F.y1 + up + 0.5, 1.1, L / 2 - 0.08, L / 2 + 0.08);
  } else if (A.tip === 'notch') {
    const n = max(2, round(up / 0.7));
    for (let k = 0; k < n; k++) {
      const w = (L / 2) * (k / n) * 0.86,
        y = F.y1 + (up * k) / n;
      box(w, L - w, y, y + up / n, 1, w, L - w, st);
      box(max(0, w - 0.05), min(L, L - w + 0.05), y + up / n, y + up / n + 0.09, 1.25);
    }
  } else {
    box(0, L, F.y1, F.y1 + 0.75, 1, 0, L, st);
    box(0, L, F.y1 + 0.75, F.y1 + 0.93, 1.6);
  }
  box(0, L, F.y1 - 0.14, F.y1 + 0.02, 1.3);
}
// A house of people from elsewhere: the same walls, and what wears out soonest done as at home. Never the roof of one that carries another.
const LAID = {
  turf: 'turf',
  straw: 'thatch',
  slate: 'slab',
  boards: 'shingle',
  tiles: 'shingle',
  hull: 'shingle',
  cloth: 'flat',
};
function abroad(h, by, q) {
  if (!h.up && LAID[by.roof] && q(90) < 0.75) {
    h.roof = LAID[by.roof];
    if (by.roof === 'tiles') h.tiled = true;
  }
  if (h.mat === 'daub') {
    if (['logs', 'boards'].includes(by.fill) && q(91) < 0.6) h.mat = 'wood';
    else if (q(91) < 0.65) h.paint = { mat: 10 + by.dye, glyph: -1 };
  }
}
export function raise(b, f, h, near, high) {
  const q = i => hash(floor(h.look * 1e6), i, 963),
    tiny = f.close ?? f, // what only matters to whoever stands before it
    o = h.out.map(p => [p[0] - h.mid[0], p[1] - h.mid[1]]),
    n = o.length,
    S = sides(o);
  h = {
    ...h,
    front: S.reduce((k, s, i) => (s[0] * h.fx + s[1] * h.fz > S[k][0] * h.fx + S[k][1] * h.fz ? i : k), 0),
  };
  if (h.state === 'burnt' || h.state === 'ruin') return burnt(b, f, h, o, q, near);
  const by = h.by ?? null; // how they build where its people are from (parts.js)
  if (by) abroad(h, by, q);
  const wall = (h.wall = {
      mat: h.mat === 'stone' && (h.reused || h.means > 0.72) ? OLD : WALL[h.mat],
      seed: q(1),
      course: h.mat === 'stone' && (h.reused || h.means > 0.72) ? 0.26 + 0.16 * q(2) : 0,
      ...(h.grand && (h.family ? { ...MASONRY[`cut${h.family.stone}`] } : { course: 0.4, glyph: -4 })),
    }),
    lower =
      h.mat === 'daub' && h.means > 0.55 && h.floors > 1 && q(3) < 0.6
        ? { mat: h.reused ? OLD : STONE, seed: q(1), course: h.reused ? 0.4 : 0 }
        : wall,
    small = h.kind !== 'house' && h.kind !== 'court' && h.kind !== 'loft',
    worn = h.grand ? 0 : 0.75 - 0.55 * h.means, // how much of it has been mended
    y0 = h.kind === 'court' ? LIFT : 0, // a court lies higher than the street
    deep = -0.9 - (h.down ?? 0), // the ground may fall away under it
    H = storey(h),
    raw = h.stage !== undefined && h.stage < 1,
    // floors put on later: boards, or mud between posts, never quite above what they stand on
    added = { mat: q(60) < 0.55 ? WOOD : DAUB, seed: q(61), course: 0 },
    first = h.floors - (h.top ?? 0);
  if (h.kind === 'lean' || h.kind === 'shed') {
    // away from the wall, or from the highest neighbour
    let k =
      h.kind === 'lean'
        ? null
        : near.reduce(
            (k, e, i) => (e.other && e.free < 1 && (k === null || e.high > near[k].high) ? i : k),
            null,
          );
    h.fall = k === null ? [h.fx, h.fz] : [-S[k][0], -S[k][1]];
  }
  let W = o,
    y = y0;
  // a front of stone that a later owner put before it (fabric.js): what it leaves open, and how high it goes
  const F = h.family && near[h.front].free > 1.2 && !raw ? { gaps: [], y1: y0 } : null;
  const shut = i => near[i].free < 0.35 && near[i].other;
  for (let l = 0; l < h.floors; l++) {
    const y1 = y + (l ? H * 0.94 : H),
      later = l >= first,
      out = l && h.jetty ? h.jetty * min(l, 1.6) : 0,
      faced = F && !later,
      V =
        later || out || (l && h.over)
          ? grown(o, i => {
              const air = near[i].free,
                front = i === h.front && air > 1 && !faced ? min(out, air * 0.38) : 0;
              // across the passage beside it, to the wall over there
              if (l && h.over && (S[i][1] * h.fx - S[i][0] * h.fz) * h.over > 0.9)
                return min(1.5, max(0, air - 0.05));
              if (!later || (air < 0.35 && near[i].other)) return front;
              const v = q(62 + i + 9 * l);
              return v < 0.3 ? -0.35 * v : min(front + 0.75 * v, air * 0.38);
            })
          : o,
      look = later ? added : l ? wall : lower,
      framed = look.mat === DAUB;
    if (l && V !== W)
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n,
          off = p => p[0] * S[i][0] + p[1] * S[i][1],
          step = (off(V[i]) + off(V[j]) - off(W[i]) - off(W[j])) / 2;
        if (abs(step) < 0.03) continue;
        // what stands out rests on joists; what stands back leaves a ledge
        face(b, up(W[i], y), up(W[j], y), up(V[j], y), up(V[i], y), [0, -step, 0], { mat: WOOD, seed: 0.3 });
        if (step < 0.15) continue;
        const k = max(2, round(hypot(W[j][0] - W[i][0], W[j][1] - W[i][1]) / 0.9));
        for (let u = 0.5; u < k; u++) {
          const p = mix(W[i], W[j], u / k);
          f.block(
            p[0] + (S[i][0] * step) / 2,
            y - 0.17,
            p[1] + (S[i][1] * step) / 2,
            0.14,
            0.17,
            step + 0.12,
            {
              mat: WOOD,
              yaw: Math.atan2(S[i][0], S[i][1]),
              solid: false,
            },
          );
        }
      }
    W = V;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        p = V[i],
        e = V[j],
        s = S[i],
        L = hypot(e[0] - p[0], e[1] - p[1]),
        hid = shut(i) && near[i].high > y1 - 0.4;
      if (L < 0.1 || hid) continue;
      const air = near[i].free,
        above = h.grand && near[i].high < y + 0.4, // a great house looks out over the roofs beside it
        open = air > 0.9 || above,
        T = 0.05,
        d =
          (i === h.front && h.door === null) || h.kind === 'wing'
            ? null
            : i !== h.front || l > (h.kind === 'loft' ? 1 : 0)
              ? null
              : h.kind !== 'shed' && h.kind !== 'lean'
                ? h.door * L // over a shop there is one more, above the first, where the stair ends
                : L * 0.5;
      // The doors and windows first, because the wall is built round them: each is set back into it, except in a passage, where nobody sees that, and behind a
      // new front, which stands before them anyway.
      const tight = air < 2.2 && !above, // a passage: light, but nobody looking in
        fronted = faced && i === h.front,
        Y = l ? y : y0,
        wide = h.kind === 'house' ? 1.05 : 0.9,
        a = d === null ? 0 : max(0.1, min(L - wide - 0.1, d - wide / 2)),
        lights = raw || !open || h.kind === 'shed' || h.kind === 'lean' || (!l && i === h.front && (h.kind === 'work' || h.kind === 'loft')) // there the work is to be seen
          ? [] : windows(h, i, l, L, tight, d), // prettier-ignore
        holes = [];
      if (!raw && !fronted) {
        if (d !== null && Y + 1.98 < y1 - 0.05) holes.push({ u0: a, u1: a + wide, v0: Y, v1: Y + 1.98, deep: BACK, door: true }); // prettier-ignore
        if (!tight && air > 2.2)
          // and not over a neighbour's roof either, where nobody stands before it
          for (const o of lights) {
            const k = { u0: o.u - o.w / 2, u1: o.u + o.w / 2, v0: y + o.sill, v1: y + o.sill + o.t, deep: BACK * 0.85 }; // prettier-ignore
            if (k.u0 < 0.05 || k.u1 > L - 0.05 || k.v1 > y1 - 0.05 || holes.some(g => g.u0 < k.u1 + 0.02 && g.u1 > k.u0 - 0.02)) continue; // prettier-ignore
            holes.push(k);
            o.back = k.deep;
          }
      }
      const inner = holes.some(g => g.door),
        none = (u0, u1) => !holes.some(g => !g.door && g.u0 - 0.12 < u1 && g.u1 + 0.12 > u0); // whether no window is there
      const to = [s[0], 0, s[1]];
      if (!l && y0)
        face(b, up(p, deep), up(e, deep), up(e, y0), up(p, y0), to, { mat: OLD, seed: q(1), course: 0.36 });
      const low = l || y0 ? y : deep;
      if (holes.length) holed(b, f, tiny, p, e, s, low, y1, look, holes);
      else if (!raw) face(b, up(p, low), up(e, low), up(e, y1), up(p, y1), to, look);
      if (!l && h.foot && look.mat !== OLD && look.mat !== STONE)
        for (const [u0, u1] of inner ? [[-0.04, a - 0.14], [a + wide + 0.14, L + 0.04]] : [[-0.04, L + 0.04]])
          if (u1 - u0 > 0.1) beam(f, p, e, s, u0, u1, y0 - 0.5, y0 + 0.42 + 0.2 * q(5), 0.07, q(6), h.reused ? OLD : STONE); // prettier-ignore
      if (h.means > 0.62 && !small && !later && !raw && !framed && look.mat !== WOOD) {
        const cut = { mat: OLD, seed: q(70), course: 0.42 };
        for (const u of [0, L - 0.42]) patch(f, p, e, s, u, u + 0.42, y, y1, 0.045, cut);
        beam(f, p, e, s, 0, L, y1 - 0.14, y1 + 0.04, 0.11, q(71), OLD);
      }
      if (framed || raw || look.mat === WOOD) {
        // posts at the corners, a beam under each floor; on mud walls the rest of the frame as well
        const M = raw ? b : f;
        for (const u of [0, L - 0.2]) beam(M, p, e, s, u, u + 0.2, y, y1, T, q(7));
        if (framed || raw) {
          beam(M, p, e, s, 0, L, y1 - 0.2, y1, T + 0.01, q(8));
          if (l) beam(M, p, e, s, 0, L, y, y + 0.17, T + 0.01, q(9));
          const k = round(L / (1.25 + 0.5 * q(10)));
          for (let v = 1; v < k; v++) {
            const u = (L * v) / k;
            if ((d === null || abs(u - d) > 0.8) && none(u - 0.07, u + 0.07))
              beam(M, p, e, s, u - 0.07, u + 0.07, y, y1, T, q(11 + v));
          }
          if (L > 2.6 && (d === null || d > 1.6) && none(0.15, 1.17))
            patch(M, p, e, s, 0.15, 0.32, y + 0.1, y1 - 0.15, T - 0.01, { mat: WOOD, seed: q(12) }, 0.85);
          if (L > 2.6 && (d === null || d < L - 1.6) && none(L - 1.17, L - 0.15))
            patch(
              M,
              p,
              e,
              s,
              L - 0.32,
              L - 0.15,
              y + 0.1,
              y1 - 0.15,
              T - 0.01,
              { mat: WOOD, seed: q(13) },
              -0.85,
            );
        }
      }
      if (raw) continue;
      if (d !== null) {
        const z = inner ? -BACK : 0.08, // the face of the door
          hewn = look.mat === OLD || look.mat === STONE ? { mat: OLD } : { mat: WOOD };
        beam(b, p, e, s, a, a + wide, Y, Y + 1.98, z + 0.01, q(20));
        if (inner) {
          // what it hangs in: posts that stand out of the wall, a heavy piece over them, and a strip inside for it to shut against
          bar(f, tiny, p, e, s, a - 0.17, a + wide + 0.17, Y + 1.95, Y + 2.19, 0, 0.12, {
            ...hewn,
            seed: q(21),
          });
          for (const u of [a - 0.14, a + wide - 0.02]) bar(f, tiny, p, e, s, u, u + 0.16, Y, Y + 1.96, -0.02, 0.085, { ...hewn, seed: q(22) + 0.1 * (u > a) }); // prettier-ignore
          for (const u of [a + 0.02, a + wide - 0.08]) bar(tiny, tiny, p, e, s, u, u + 0.06, Y, Y + 1.97, z, z + 0.05, { mat: WOOD, seed: q(23) }); // prettier-ignore
          const u = a + (q(29) < 0.5 ? 0.16 : wide - 0.2); // the ring one pulls it shut by
          bar(tiny, tiny, p, e, s, u, u + 0.04, Y + 0.92, Y + 1.06, z, z + 0.05, { mat: IRON, seed: q(29) });
        } else {
          beam(f, p, e, s, a - 0.16, a + wide + 0.16, Y + 1.95, Y + 2.16, 0.12, q(21), hewn.mat);
          for (const u of [a - 0.14, a + wide]) beam(f, p, e, s, u, u + 0.14, Y, Y + 2, 0.11, q(22));
        }
        // the boards that hold the planks together, never quite level, and one more where it gave way
        for (const [v, y] of [[0, 0.32], [1, 1.45]]) nailed(f, p, e, s, a + wide / 2, Y + y + 0.08 * (q(24 + v) - 0.5), wide * 0.84, 0.12, 0.07 * (q(26 + v) - 0.5), z + 0.025, q(28)); // prettier-ignore
        if (q(60) < worn) nailed(f, p, e, s, a + wide * (0.45 + 0.1 * q(61)), Y + 0.6 + 0.6 * q(62), wide * 0.74, 0.17, 0.5 * (q(63) - 0.5), z + 0.035, q(64)); // prettier-ignore
        const c = mix(p, e, (a + wide / 2) / L);
        if (F && i === h.front)
          F.gaps.push({ u: a + wide / 2, w: wide + 0.3, y: y0 + 0.2, h: 3.9, door: true });
        if (h.kind === 'house' && !F && air > 1.5 && h.state === 'stands' && q(65) < 0.6)
          keepsakes(put(f, c[0], y0, c[1], Math.atan2(-s[0], -s[1])), { seed: q(66), at: 0, z: -0.12, H: 2, eaves: 2.1, out: 0.1, half: min(a + wide / 2, L - a - wide / 2), busy: 0.5 }); // prettier-ignore
        if (!l && h.use && (h.kind === 'work' || h.kind === 'loft') && air > 0.6 && h.state === 'stands')
          ply(put(b, p[0], y0, p[1], Math.atan2(-s[0], -s[1])), put(f, p[0], y0, p[1], Math.atan2(-s[0], -s[1])), { use: h.use - 1, L, door: [a, a + wide], H, floors: h.floors, q: v => q(1200 + v), dyes: h.dyes ?? [0, 3, 4, 5, 9, 12], k: h.id }); // prettier-ignore
        if (h.kind === 'house')
          f.block(c[0] + s[0] * 0.35, y0 - 0.5, c[1] + s[1] * 0.35, wide + 0.3, 0.6, 0.6, {
            mat: OLD,
            yaw: Math.atan2(s[0], s[1]),
            solid: false,
          });
      }
      // limewash with colour in it, from above the splashes to under the next floor, and nobody's brush goes into the corners
      if (!raw && h.paint && look === wall && open)
        holed(f, f, f, p, e, s, y + 0.75, y1 - 0.14, { ...h.paint, seed: q(92) }, holes.map(g => ({ ...g, v0: max(g.v0, y + 0.75), v1: min(g.v1, y1 - 0.14), deep: 0 })), 0.012); // prettier-ignore
      const Q = v => q(700 + v + 11 * i + 37 * l);
      if (open && L > 1.6) {
        // where the mud fell off it has been done again, and where a plank split there is another over it
        const u = L * (0.2 + 0.6 * Q(1)),
          v = y + (y1 - y) * (0.2 + 0.5 * Q(2));
        if (look.mat === DAUB && Q(0) < worn && none(u - 0.55, u + 0.6))
          for (const k of [0, 1]) patch(f, p, e, s, max(0.2, u - 0.55 + 0.35 * k), min(L - 0.2, u + 0.3 + 0.3 * k), v - 0.25 + 0.2 * k, v + 0.3 + 0.12 * k, 0.018 + 0.008 * k, { mat: DAUB, course: Q(3) < 0.5 ? 0.9 : -0.7, seed: Q(4 + k) }, 0.18 * (Q(6) - 0.5)); // prettier-ignore
        if (look.mat === WOOD && Q(0) < worn + 0.1 && none(u - 0.7, u + 0.9))
          for (let k = 0; k < 1 + 2 * Q(3); k++) nailed(f, p, e, s, max(0.7, min(L - 0.7, u + 0.2 * k)), v + 0.21 * k, 1 + 0.4 * Q(7 + k), 0.19, 0.16 * (Q(10 + k) - 0.5), 0.03 + 0.01 * k, Q(4 + k)); // prettier-ignore
      }
      // somebody was afraid that this wall would come down
      if (!l && !y0 && air > 2.6 && h.floors > 1 && L > 2.5 && d === null && Q(8) < 0.45 * worn)
        for (const k of [0.3, 0.72]) {
          const g = mix(p, e, k + 0.06 * (Q(9) - 0.5));
          prop(f, [g[0] + s[0] * 1.05, 0, g[1] + s[1] * 1.05], [g[0] + s[0] * 0.03, 2.3 + 0.3 * Q(5), g[1] + s[1] * 0.03], 0.07); // prettier-ignore
        }
      for (const { u, v, w, t, sill: up, back } of lights) {
        const sill = y + up;
        if (faced && i === h.front) F.gaps.push({ u, w: w + 0.16, y: sill + t / 2, h: t + 0.16, door: true });
        const nailedUp = q(800 + v + 7 * i + 31 * l) < 0.3 * worn;
        if (l === 1 && i === h.front && h.state !== 'empty' && !nailedUp) {
          const m = mix(p, e, u / L);
          high?.(m[0], y, m[1], { w, t, sill: up, out: T + 0.035 });
        }
        // and every other one from which there is something to see, with which way it looks
        if (l && air > 3 && h.state === 'stands' && !nailedUp) {
          const m = mix(p, e, u / L);
          high?.(m[0], y, m[1], { w, t, sill: up, out: T + 0.035 }, s);
        }
        const pane = h.state === 'stands' ? windowOf(h.look, h.means, q(400 + v + 7 * i + 31 * l)) : { mat: BURNT, seed: q(41 + v) }; // prettier-ignore
        if (back) {
          const [u0, u1, y2] = [u - w / 2, u + w / 2, sill + t],
            stone = look.mat === OLD || look.mat === STONE,
            o = { mat: stone && h.means > 0.3 ? OLD : WOOD, seed: q(40) };
          patch(b, p, e, s, u0, u1, sill, y2, 0.005 - back, pane);
          // the piece over it, the sill the rain runs off, and between them two posts
          bar(f, tiny, p, e, s, u0 - 0.13, u1 + 0.13, y2 - 0.01, y2 + 0.13, 0, 0.075, o);
          bar(f, tiny, p, e, s, u0 - 0.15, u1 + 0.15, sill - 0.1, sill + 0.015, -0.03, 0.12, {
            ...o,
            seed: q(38),
          });
          for (const x of [u0 - 0.09, u1 - 0.01])
            bar(tiny, tiny, p, e, s, x, x + 0.1, sill + 0.01, y2, -0.02, 0.055, o);
          // what the glass or the horn is held in
          for (const x of [u0, u1 - 0.045]) patch(tiny, p, e, s, x, x + 0.045, sill, y2, 0.03 - back, { mat: WOOD, seed: q(39) }); // prettier-ignore
          for (const y of [sill, y2 - 0.045]) patch(tiny, p, e, s, u0, u1, y, y + 0.045, 0.028 - back, { mat: WOOD, seed: q(39) }); // prettier-ignore
        } else {
          beam(f, p, e, s, u - w / 2 - 0.09, u + w / 2 + 0.09, sill - 0.1, sill + t + 0.1, T + 0.02, q(40));
          patch(f, p, e, s, u - w / 2, u + w / 2, sill, sill + t, T + 0.035, pane);
        }
        if (h.state === 'empty')
          patch(
            f,
            p,
            e,
            s,
            u - w / 2 - 0.2,
            u + w / 2 + 0.2,
            sill + 0.2,
            sill + 0.42,
            0.13,
            { mat: WOOD, seed: q(42) },
            0.05,
          );
        else if (nailedUp)
          for (let k = 0; k < 3; k++) nailed(f, p, e, s, u, sill + (t * (k + 0.5)) / 3, w + 0.25 + 0.2 * q(801 + v + k), t / 3.4, 0.24 * (q(810 + v + k) - 0.5), 0.1 + 0.008 * k, q(820 + v + k)); // prettier-ignore
        else if (!tight && !h.grand && !(faced && i === h.front) && q(500 + v + 7 * i + 31 * l) < 0.6)
          for (const z of [-1, 1]) {
            const c = q(830 + v + 7 * i + 31 * l + 3 * z); // one hangs from its last hinge, one is gone
            if (c < 0.14 * worn) continue;
            patch(
              f,
              p,
              e,
              s,
              u + z * (w * 0.78 + 0.1) - w * 0.26,
              u + z * (w * 0.78 + 0.1) + w * 0.26,
              sill - 0.04 - (c > 0.85 ? 0.09 : 0),
              sill + t + 0.04 - (c > 0.85 ? 0.05 : 0.03 * c),
              0.11,
              by
                ? { mat: 10 + by.dye, glyph: -1, seed: q(43 + v) }
                : { mat: WOOD, seed: q(43 + v), course: 0.3 },
              c > 0.85 ? 0.13 * z : 0.03 * (c - 0.5),
            );
          }
      }
    }
    y = y1;
    if (faced) F.y1 = y1;
  }
  if (F && F.y1 > y0) facade(b, h, o, S, F, y0, deep, q);
  if (h.stage === undefined || h.stage > 1) {
    const e = h.fall ? 0.2 : 0.42 + 0.15 * q(50),
      O = grown(W, i =>
        near[i].free < 0.35 || (F && !h.top && i === h.front) ? 0.03 : min(e, near[i].free * 0.4),
      );
    if (h.mat === 'stone' && q(51) < 0.5) h.gable = { mat: WOOD, seed: q(52) };
    const top =
      h.roof === 'flat' && !h.fall
        ? terrace(b, f, h, W, y, q, h.up && h.state === 'stands')
        : roof(b, h, O, W, y, q);
    if (h.flues && !small && !h.up) {
      const g = ends(W),
        A = g
          ? mix(
              mix(W[g.i], W[(g.i + 1) % n], 0.5),
              mix(W[g.j], W[(g.j + 1) % n], 0.5),
              q(53) < 0.5 ? 0.14 : 0.86,
            )
          : [0, 0];
      chimney(b, f, tiny, A, y - 0.5, top, { mat: h.means > 0.5 ? OLD : STONE, course: 0.3, solid: false, seed: q(54) }, k => q(55 + k)); // prettier-ignore
    }
    if (h.roof === 'slab' || h.roof === 'shingle') {
      /* stones laid on the boards against the wind */
    }
  } else {
    // poles and planks round what is being built
    for (let i = 0; i < n; i++) {
      if (near[i].free < 1.4) continue;
      const j = (i + 1) % n,
        L = hypot(o[j][0] - o[i][0], o[j][1] - o[i][1]);
      for (const u of [0.1, 0.5, 0.9]) {
        const p = mix(o[i], o[j], u);
        f.block(p[0] + S[i][0] * 0.95, -0.2, p[1] + S[i][1] * 0.95, 0.1, y + 1.2, 0.1, {
          mat: WOOD,
          solid: false,
        });
      }
      const m = mix(o[i], o[j], 0.5);
      for (let l = 1; l <= h.floors; l++)
        f.block(m[0] + S[i][0] * 0.6, l * 2.1 - 0.4, m[1] + S[i][1] * 0.6, L * 0.94, 0.06, 0.7, {
          mat: WOOD,
          yaw: Math.atan2(S[i][0], S[i][1]),
          solid: false,
        });
    }
  }
  solid(b, o, deep - 0.1, y + (h.roof === 'flat' ? 0.06 : h.fall ? 0.4 : 0.7), wall.mat);
  // It leans, but one that stands against another has no wall there to show, so it hardly does.
  const xs = o.map(p => p[0]),
    zs = o.map(p => p[1]);
  skew([b, f], {
    seed: q(70),
    years: 0.4 + 0.6 * q(71),
    means: h.means,
    much: h.grand ? 0 : S.some((_, i) => shut(i)) ? 0.25 : 0.7,
    W: max(...xs) - min(...xs),
    D: max(...zs) - min(...zs),
    H: y,
  });
  return raw || h.kind !== 'house' ? null : { out: o, high: y }; // what of it nobody can see through
}
// The raised courts. mine(p): whether it is to be drawn now; y(x, z): how high the ground is.
export function ground(b, f, fab, mine, y) {
  for (const { p, court, ways, steps, along } of fab.closes()) {
    if (!mine(p.mid)) continue;
    const yaw = Math.atan2(-along[1], along[0]),
      stone = { mat: OLD, yaw, seed: hash(p.id, 6, 964) },
      m = mix(court[0], court[2], 0.5),
      low = y(...p.mid),
      long = o => abs((o[2][0] - o[0][0]) * along[0] + (o[2][1] - o[0][1]) * along[1]),
      deep = o => abs((o[2][1] - o[0][1]) * along[0] - (o[2][0] - o[0][0]) * along[1]);
    b.block(m[0], low - 0.6, m[1], long(court), LIFT + 0.6, deep(court), { ...stone, course: 0.5 });
    for (const { at, run, wide, high } of steps)
      b.block(at[0], low - 0.4, at[1], run + 0.02, high + 0.4, wide, stone);
  }
}

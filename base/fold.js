// A pen for animals, as it comes to be: somebody built it once, as large as they needed it and where the ground and the neighbours let them, with
// corners where it was easy to put one. Later somebody with more animals broke through a side and built on, in another manner, and most of the old
// wall between went into the new one. grow() decides, build() draws it with a Mason. The same k and the same ground always give the same pen.
import { hash } from './random.js';
import { STONE, WOOD, EARTH, STRAW, BURNT } from './stuff.js';
import { put, stick, rock } from './goods.js';
import { fence, fenceFor } from './handmade.js';
import { patch } from './patches.js';
import { tufts } from './leftovers.js';
import { cask } from './stores.js';

const { hypot, sin, cos, atan2, min, max, floor, PI } = Math,
  TAU = PI * 2,
  no = { solid: false },
  mix = (a, b, t) => a + (b - a) * t;

// How far one may go from the middle towards a, up to `want`: over free ground, and never up or down more than a wall is built on.
function reach(a, want, free, y) {
  let r = 1.2;
  while (r < want) {
    const n = r + 0.2,
      x = cos(a) * n,
      z = sin(a) * n;
    if (!free(x, z) || Math.abs(y(x, z) - y(0, 0)) > 0.35 + 0.2 * n) break;
    r = n;
  }
  return r;
}
const into = (pts, x, z) => {
  let on = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = pts[i],
      [c, d] = pts[j];
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) on = !on;
  }
  return on;
};
// How far a point is from the nearest of its walls.
const clear = (pts, x, z) => {
  let d = 1e9;
  pts.forEach(([a, b], i) => {
    const [c, e] = pts[(i + 1) % pts.length],
      u = c - a,
      v = e - b,
      t = max(0, min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)));
    d = min(d, hypot(x - a - u * t, z - b - v * t));
  });
  return d;
};
// k: which one. free(x, z): whether a wall may stand there; y(x, z): the ground; both from the middle of the spot. to: [x, z], where people come from.
// means 0..1, stony 0..1: how many stones lie in the fields there. Gives { pts, sides: [{ kind, years, means, seed }], gate: which side, old: what is
// left of a wall inside, rock: a corner that is a boulder, room: { x, z, r } where animals stand, r: how far it reaches } or null.
export function grow(k, { free, y, to = [0, 1], means = 0.3, stony = 0.7 }) {
  const h = q => hash(k, q, 2071),
    // along the slope, not up it
    gx = (y(2, 0) - y(-2, 0)) / 4,
    gz = (y(0, 2) - y(0, -2)) / 4,
    steep = min(1, hypot(gx, gz) * 5),
    along = steep > 0.12 ? atan2(gx, -gz) : h(1) * PI,
    long = 1.12 + 0.3 * h(2) + 0.35 * steep,
    size = 2.5 + 0.9 * h(3),
    n = 5 + floor(3.4 * h(4)),
    turn = h(5) * TAU,
    stone = h(6) < 0.35 + 0.6 * stony,
    kind = stone ? 'wall' : fenceFor(h(7), means);
  let pts = [];
  for (let i = 0; i < n; i++) {
    const a = turn + ((i + 0.62 * (h(10 + i) - 0.5)) / n) * TAU,
      far = size * (0.86 + 0.34 * h(20 + i)) * hypot(cos(a - along) * long, sin(a - along) / long),
      r = reach(a, max(1.9, far), free, y);
    pts.push([cos(a) * r, sin(a) * r]);
  }
  const years = 0.55 + 0.45 * h(8),
    how = (i, o) => ({ kind, years, means, seed: h(30 + i), ...o });
  let sides = pts.map((_, i) => how(i)),
    old = [];
  // One side after another is tried for building on: there has to be a good piece of free ground before it.
  if (h(40) < 0.72)
    for (let q = 0, i0 = floor(h(41) * n); q < n; q++) {
      const i = (i0 + q) % n,
        A = pts[i],
        B = pts[(i + 1) % n],
        L = hypot(B[0] - A[0], B[1] - A[1]);
      if (L < 2.3) continue;
      const s = pts.reduce((v, [a, b], j) => v + a * pts[(j + 1) % n][1] - pts[(j + 1) % n][0] * b, 0) > 0 ? 1 : -1, // prettier-ignore
        ox = (s * (B[1] - A[1])) / L,
        oz = (-s * (B[0] - A[0])) / L,
        go = (P, want, lean) => {
          let r = 0;
          const u = ox + lean * (B[0] - A[0]) / L, v = oz + lean * (B[1] - A[1]) / L; // prettier-ignore
          while (r < want && free(P[0] + u * (r + 0.2), P[1] + v * (r + 0.2)) && Math.abs(y(P[0] + u * r, P[1] + v * r) - y(...P)) < 0.3 + 0.2 * r) r += 0.2; // prettier-ignore
          return [P[0] + u * r, P[1] + v * r, r];
        },
        C = go(A, 1.7 + 1.9 * h(42), -0.35 * h(43)),
        D = go(B, 1.5 + 2.1 * h(44), 0.4 * h(45));
      if (min(C[2], D[2]) < 1.2) continue;
      // by somebody else, with what they had
      const new_ = { kind: h(46) < 0.3 ? kind : fenceFor(h(47), means * 0.8), years: 0.15 + 0.4 * h(48), means, seed: h(49) }, // prettier-ignore
        o = pts.slice(),
        S = sides.slice();
      o.splice(i + 1, 0, C.slice(0, 2), D.slice(0, 2));
      S.splice(i, 1, { ...new_ }, { ...new_, seed: h(50) }, { ...new_, seed: h(51) });
      pts = o;
      sides = S;
      if (stone) {
        const t = 0.16 + 0.14 * h(52);
        old = [[A, [mix(A[0], B[0], t), mix(A[1], B[1], t)]], [[mix(A[0], B[0], 1 - t * 0.7), mix(A[1], B[1], 1 - t * 0.7)], B]]; // prettier-ignore
      }
      break;
    }
  // where animals stand: the point with the most room round it
  let room = { x: 0, z: 0, r: 0 };
  for (let i = 0; i < 160; i++) {
    const x = (hash(k, i, 2072) - 0.5) * 9,
      z = (hash(k, i, 2073) - 0.5) * 9,
      r = into(pts, x, z) ? clear(pts, x, z) : 0;
    if (r > room.r) room = { x, z, r };
  }
  if (room.r < 1.75) return null;
  // the way in: on the side people come from, if there is anybody's room before it
  const l = hypot(...to) || 1;
  let gate = 0,
    best = -1e9;
  pts.forEach(([a, b], i) => {
    const [c, d] = pts[(i + 1) % pts.length],
      L = hypot(c - a, d - b),
      m = [(a + c) / 2, (b + d) / 2],
      f = hypot(m[0] - room.x, m[1] - room.z) || 1,
      open = free(m[0] + ((m[0] - room.x) / f) * 1.1, m[1] + ((m[1] - room.z) / f) * 1.1),
      v =
        (L < 1.8 ? -99 : 0) +
        (open ? 0 : -50) +
        ((m[0] - room.x) * to[0] + (m[1] - room.z) * to[1]) / (l * f);
    if (v > best) [best, gate] = [v, i];
  });
  if (best < -20) return null;
  // one corner may have been there before anybody: a boulder nobody could move
  const spare = pts.map((_, i) => i).filter(i => i !== gate && i !== (gate + 1) % pts.length);
  return { k, pts, sides, gate, old, rock: h(60) < 0.45 ? spare[floor(h(61) * spare.length)] : -1, room, r: max(...pts.map(p => hypot(...p))), stony }; // prettier-ignore
}
// Draws it, g(x, z): how high the ground is. bald: where no moss grows.
export function build(b, f, g, { bald = false } = {}) {
  const { pts, sides, gate, room, k } = f,
    h = q => hash(k, q, 2074),
    n = pts.length;
  let way = null;
  pts.forEach((A, i) => {
    const B = pts[(i + 1) % n],
      L = hypot(B[0] - A[0], B[1] - A[1]),
      ux = (B[0] - A[0]) / L,
      uz = (B[1] - A[1]) / L,
      s = sides[i],
      high = (s.kind === 'wall' ? 1.12 : 1.08) + 0.16 * (h(i) - 0.5),
      o = { ...s, high, bald },
      at = t => [A[0] + ux * t, A[1] + uz * t];
    if (i !== gate) {
      // a long side bellies out or in, as whoever built it went round a root or lost the line
      const m = at(L * (0.35 + 0.3 * h(10 + i))),
        e = L > 2.6 ? 0.34 * (h(20 + i) - 0.5) : 0;
      return fence(b, L > 2.6 ? [A, [m[0] - uz * e, m[1] + ux * e], B] : [A, B], g, o);
    }
    const wide = min(1.35, L - 0.5),
      from = (L - wide) * (0.25 + 0.5 * h(30));
    if (from > 0.25) fence(b, [A, at(from)], g, o);
    if (L - wide - from > 0.25) fence(b, [at(from + wide), B], g, { ...o, seed: h(31) });
    way = { a: at(from), b: at(from + wide), yaw: atan2(-uz, ux) };
  });
  // the corners of a wall are its largest stones
  pts.forEach((p, i) => {
    const a = sides[(i + n - 1) % n].kind === 'wall',
      c = sides[i].kind === 'wall';
    if (i === f.rock)
      return rock(put(b, p[0], g(...p), p[1], h(40 + i) * TAU), 0.75 + 0.35 * h(50 + i), k + i);
    if (a || c)
      b.block(p[0], g(...p) - 0.3, p[1], 0.62 + 0.16 * h(60 + i), 1 + 0.3 * h(70 + i), 0.56, { mat: STONE, course: bald ? -2 : -1, yaw: h(80 + i) * TAU, tx: 0.8, tz: 0.78, seed: h(90 + i) }); // prettier-ignore
  });
  // what is left of the first wall
  for (const [i, w] of f.old.entries()) fence(b, w, g, { kind: 'wall', high: 0.5 + 0.25 * h(100 + i), years: 1, means: 0, seed: h(102 + i), bald }); // prettier-ignore

  // ---- the gate: two posts that were never a pair, and something that shuts
  const mid = [(way.a[0] + way.b[0]) / 2, (way.a[1] + way.b[1]) / 2],
    out = (mid[0] - room.x) * sin(way.yaw) + (mid[1] - room.z) * cos(way.yaw) < 0 ? 0 : PI,
    W = hypot(way.b[0] - way.a[0], way.b[1] - way.a[1]);
  for (const [i, p] of [way.a, way.b].entries())
    b.block(p[0], g(...p) - 0.4, p[1], 0.15 + 0.05 * h(110 + i), 1.65 + 0.35 * h(112 + i), 0.15, { mat: WOOD, roll: 0.09 * (h(114 + i) - 0.5), pitch: 0.09 * (h(116 + i) - 0.5), yaw: way.yaw, tx: 0.9 }); // prettier-ignore
  const q = put(b, mid[0], g(...mid), mid[1], way.yaw + out),
    how = h(120);
  if (how < 0.45)
    patch(q, 0, 0.04, -0.12, W + 0.1, 1, h(121), { what: how < 0.12 ? 'door' : how < 0.24 ? 'cartside' : how < 0.35 ? 'rack' : 'table' }); // prettier-ignore
  else if (how < 0.75) {
    for (let i = 0; i < 4; i++) q.block(0, 0.16 + i * 0.25, -0.12, W + 0.25, 0.1, 0.05, { mat: WOOD, ...no, roll: 0.06 * (h(122 + i) - 0.5), seed: h(130 + i), course: h(134 + i) < 0.2 ? 0.7 : 0 }); // prettier-ignore
    stick(q, [-W / 2, 0.14, -0.17], [W / 2, 1, -0.17], 0.03);
    q.solidOnly([[-W / 2, -0.3, -0.16], [W / 2, -0.3, -0.16], [W / 2, -0.3, -0.06], [-W / 2, -0.3, -0.06], [-W / 2, 1, -0.16], [W / 2, 1, -0.16], [W / 2, 1, -0.06], [-W / 2, 1, -0.06]]); // prettier-ignore
  } else {
    // three poles that are lifted out one by one
    for (let i = 0; i < 3; i++) stick(q, [-W / 2 - 0.22, 0.3 + 0.32 * i + 0.05 * h(140 + i), -0.08], [W / 2 + 0.26, 0.28 + 0.32 * i + 0.07 * h(143 + i), -0.1], 0.036, { mat: WOOD, ...no, thin: 0.75, seed: h(146 + i) }); // prettier-ignore
    q.solidOnly([[-W / 2, -0.3, -0.14], [W / 2, -0.3, -0.14], [W / 2, -0.3, -0.04], [-W / 2, -0.3, -0.04], [-W / 2, 0.95, -0.14], [W / 2, 0.95, -0.14], [W / 2, 0.95, -0.04], [-W / 2, 0.95, -0.04]]); // prettier-ignore
  }

  // ---- inside: water at the lowest place by a wall, since that is where it runs; straw where it is dry
  let low = null,
    dry = null;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    let r = 0.6;
    while (r < 6 && into(pts, room.x + cos(a) * (r + 0.1), room.z + sin(a) * (r + 0.1)) && clear(pts, room.x + cos(a) * r, room.z + sin(a) * r) > 0.62) r += 0.15; // prettier-ignore
    const p = [room.x + cos(a) * r, room.z + sin(a) * r],
      v = g(...p) + 0.03 * h(150 + i);
    if (hypot(p[0] - mid[0], p[1] - mid[1]) < 1.5) continue;
    if (!low || v < low.v) low = { v, p, a };
    if (!dry || v > dry.v) dry = { v, p, a };
  }
  if (!low) return;
  const t = put(b, low.p[0], g(...low.p), low.p[1], PI / 2 - low.a),
    water = h(180);
  if (water < 0.45) {
    // a trunk, hollowed out with an adze
    t.block(0, -0.02, 0, 1.35, 0.4, 0.46, { mat: WOOD, tz: 0.86, roll: 0.03 });
    t.block(0, 0.34, 0, 1.12, 0.05, 0.28, { mat: BURNT, ...no });
  } else if (water < 0.75) {
    t.block(0, -0.08, 0, 1.05, 0.46, 0.55, { mat: STONE, course: -1, roll: 0.04 });
    t.block(0, 0.34, 0, 0.82, 0.05, 0.34, { mat: BURNT, ...no });
  } else {
    cask(put(t, -0.1, -0.42, 0), h(9), { holds: 'water', solid: false, full: 0.9 }); // sunk to half its height
    t.solidOnly([[-0.4, -0.2, -0.3], [0.2, -0.2, -0.3], [0.2, -0.2, 0.3], [-0.4, -0.2, 0.3], [-0.4, 0.45, -0.3], [0.2, 0.45, -0.3], [0.2, 0.45, 0.3], [-0.4, 0.45, 0.3]]); // prettier-ignore
  }
  for (let i = 0; i < 3; i++) {
    const a = h(160 + i) * TAU,
      x = mix(dry.p[0], room.x, 0.12) + 0.45 * cos(a) * i,
      z = mix(dry.p[1], room.z, 0.12) + 0.45 * sin(a) * i;
    b.block(x, g(x, z) - 0.05, z, 0.8 + 0.4 * h(163 + i), 0.12, 0.7, {
      mat: i ? STRAW : EARTH,
      ...no,
      yaw: a,
      tx: 0.6,
      tz: 0.6,
    });
  }
  // nettles where nobody treads
  if (!bald)
    for (let i = 0; i < 3; i++) {
      const p = pts[floor(h(170 + i) * n)],
        e = 1 + 0.42 / (hypot(...p) || 1);
      tufts(put(b, p[0] * e, g(p[0] * e, p[1] * e), p[1] * e), 6, 0.45, k % 90, 0.5);
    }
}

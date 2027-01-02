// What people carry things in when it is more than a hand can hold: on the back a sack on a cord, a basket, a frame of bent hazel or a blanket tied up by its corners;
// at the side a scrip of leather or one of cloth; over the shoulder a wallet, which is a long bag with its slit in the middle, or a rolled-up blanket. Nothing has a
// zip, a buckle or padding: it is rope, hide, wicker and whatever cloth there was. Much of it is known from pictures of the Middle Ages, and the frame is far older.
// Each piece sits where it belongs on somebody who stands upright: forward is -z, and somebody's left is -x. Made for shape() in crowd.js, whose glsl-folk.js decides
// by the mark of a point (its whole part) whether somebody has it; Burden puts the same things on whoever plays.
//   piece 12: on the back, for GEAR.pack. marks 1 to 4, HEAPS below
//   piece 93: at the side. marks 1 leather, 2 cloth, 3 a gourd to drink from       piece 94: over the shoulder. marks 3 a wallet, 4 a rolled-up blanket
import * as THREE from 'base/vendor/three.module.min.js';
import { before, draws, round } from './finery.js';
import { hash } from './random.js';

// How many of those who have something on their back have which: a sack, a basket, a frame, a bundle. heap() in glsl-folk.js is the same.
export const HEAPS = [0.34, 0.6, 0.78, 1];
export const WICKER = 22,
  TANNED = 23;
const BOOT = 3,
  SACK = 4,
  SECOND = 11,
  ROPE = 12,
  LINEN = 13,
  { sin, cos, PI, max, min, floor, hypot, sign, abs } = Math,
  TURN = 2 * PI,
  mix = (a, b, k) => a + (b - a) * k,
  // one row after another, v from the first to the last
  along = (rows, v) => {
    const i = min(rows.length - 2, floor(v * (rows.length - 1))),
      f = v * (rows.length - 1) - i;
    return rows[i].map((a, c) => mix(a, rows[i + 1][c], f));
  };

// on: how somebody is measured, as round() in finery.js says it. tent: what is on the frame is a tent.
export function bags(o, { fine = false, tent = false } = {}) {
  const { net, cord, ball } = draws(o),
    n = fine ? 18 : 11,
    both = f => [-1, 1].forEach(f),
    marked = k => u => k + 0.9 * u,
    // Something soft and full. rows: [y, half as wide, half as deep, x, z]; square: how much of a box it is; lumps: what is in it shows
    full = (bone, mat, rows, mark, { square = 0.8, lumps = 0.05, k = n, steps = rows.length - 1 } = {}) => {
      const [, , , cx, cz] = rows[floor(rows.length / 2)],
        e = square;
      net(bone, mat, k, steps, (u, v) => {
        const [y, w, d, x, z] = along(rows, v),
          a = u * TURN,
          s = sin(a),
          c = cos(a),
          l = 1 + lumps * (sin(3 * a + 9 * y) + sin(2 * a - 23 * y + 1));
        return [x + sign(s) * abs(s) ** e * w * l, y, z + sign(c) * abs(c) ** e * d * l];
      }, { mark: marked(mark), out: p => [p[0] - cx, 0, p[2] - cz] }); // prettier-ignore
    },
    // A band laid along points [x, y, z, half as wide, half as thick], flat against whoever wears it
    band = (bone, mat, pts, mark, k = fine ? 8 : 5) => {
      const m = pts.length - 1,
        at = pts.map((p, i) => {
          const a = pts[max(0, i - 1)],
            b = pts[min(m, i + 1)],
            d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
            l = hypot(...d) || 1,
            t = d.map(v => v / l),
            // away from the middle of the body, or up where it lies on a shoulder
            up = max(0, min(1, (p[1] - 1.46) / 0.05)),
            away = [p[0] * (1 - up), up, p[2] * (1 - up) * 1.6],
            s = away[0] * t[0] + away[1] * t[1] + away[2] * t[2],
            q = away.map((v, c) => v - t[c] * s),
            h = hypot(...q) || 1,
            N = q.map(v => v / h);
          return { p, N, W: [t[1] * N[2] - t[2] * N[1], t[2] * N[0] - t[0] * N[2], t[0] * N[1] - t[1] * N[0]] };
        }),
        b = o.P.length / 3;
      for (const { p, N, W } of at)
        for (let i = 0; i <= k; i++) {
          const a = (i / k) * TURN,
            [c, s] = [cos(a), sin(a)],
            v = [0, 1, 2].map(j => (W[j] * c) / p[3] + (N[j] * s) / p[4]),
            l = hypot(...v) || 1;
          o.P.push(...[0, 1, 2].map(j => p[j] + W[j] * c * p[3] + N[j] * s * p[4]));
          o.N.push(...v.map(x => x / l));
          o.S.push(bone, mat, mark + (0.9 * i) / k, p[1]);
        }
      for (let j = 0; j < m; j++)
        for (let i = 0; i < k; i++) {
          const a = b + j * (k + 1) + i;
          o.I.push(a, a + 1, a + k + 1, a + 1, a + k + 2, a + k + 1);
        }
    },
    // Over one shoulder and down to the other hip, s: -1 over the left one, and back again behind. off: how far from the body. From the hip in front to the hip behind.
    sash = (s, off, low, steps = fine ? 7 : 5) => {
      const way = i => {
          const k = i / steps;
          return [s * mix(-0.15, 0.105, k), mix(low, 1.455, k)];
        },
        front = Array.from({ length: steps + 1 }, (_, i) => way(i)).map(([x, y]) => [x, y, before(x, y, off)]);
      return [...front, [s * 0.11, 1.5 + off * 0.8, -0.03], [s * 0.11, 1.5 + off * 0.8, 0.04], ...front.reverse().map(([x, y, z]) => [x, y, -z])]; // prettier-ignore
    },
    // What holds something on a back: over the shoulder, down in front, and under the arm to the back again. a, b: where it is tied, [x, y, z]
    brace = (s, a, b, off = 0.012) => {
      const x = 0.118,
        side = round(1.12)[0] + off;
      return [[s * a[0], a[1], a[2]], [s * x, 1.47 + off * 0.7, 0.085], [s * x, 1.495 + off, 0.01], [s * x, 1.455, before(x, 1.455, off + 0.004)], [s * 0.122, 1.36, before(0.122, 1.36, off)], [s * 0.128, 1.24, before(0.128, 1.24, off)], [s * (side - 0.016), 1.15, before(side - 0.03, 1.15, off)], [s * side, 1.1, 0.02], [s * b[0], b[1], b[2]]]; // prettier-ignore
    },
    rope = (bone, l, mark, r = 0.008) => cord(bone, ROPE, l.map(p => [...p.slice(0, 3), r]), fine ? 6 : 4, mark), // prettier-ignore
    strap = (bone, mat, l, mark, w, t = 0.004) => band(bone, mat, l.map(p => [...p.slice(0, 3), w, t]), mark), // prettier-ignore
    // a cord round something, y: how high; rows: what it is tied round
    tied = (bone, [x, y, z], w, d, mark, { r = 0.007, tilt = 0, square = 0.8 } = {}) => rope(bone, Array.from({ length: fine ? 17 : 10 }, (_, i, k = (i / (fine ? 16 : 9)) * TURN) => [x + sign(sin(k)) * abs(sin(k)) ** square * w, y + tilt * sin(k), z + sign(cos(k)) * abs(cos(k)) ** square * d]), mark, r); // prettier-ignore

  // ---- on the back
  const Z = 0.235;
  // 1: a sack, its neck tied with the cord it hangs by, which goes to its two corners
  full(12, SACK, [[0.95, 0.03, 0.02, 0, Z - 0.01], [0.962, 0.12, 0.062, 0, Z - 0.01], [1.01, 0.158, 0.1, 0, Z + 0.005], [1.12, 0.168, 0.114, 0, Z + 0.012], [1.23, 0.152, 0.1, 0, Z], [1.33, 0.108, 0.074, 0, Z - 0.015], [1.395, 0.05, 0.045, 0, Z - 0.03], [1.42, 0.03, 0.028, 0, Z - 0.035], [1.45, 0.052, 0.044, 0.008, Z - 0.03], [1.485, 0.066, 0.05, 0.014, Z - 0.02]], 1, { lumps: 0.045 }); // prettier-ignore
  tied(12, [0, 1.42, Z - 0.035], 0.036, 0.034, 1, { r: 0.008 });
  both(s => rope(12, brace(s, [0.02, 1.42, Z - 0.06], [0.14, 0.99, Z - 0.05]), 1, 0.0085));
  // 2: a basket of withies, wider at the top, with a cloth over what is in it
  const B = [[0.93, 0.03, 0.02, 0, 0.215], [0.932, 0.125, 0.078, 0, 0.215], [1.06, 0.145, 0.092, 0, 0.228], [1.22, 0.168, 0.108, 0, 0.243], [1.38, 0.188, 0.12, 0, 0.255]]; // prettier-ignore
  full(12, WICKER, B, 2, { square: 0.62, lumps: 0, k: fine ? 24 : 12 });
  tied(12, [0, 1.385, 0.255], 0.188, 0.12, 2, { r: 0.013, square: 0.62 });
  tied(12, [0, 0.94, 0.215], 0.127, 0.08, 2, { r: 0.01, square: 0.62 });
  full(12, LINEN, [[1.37, 0.175, 0.108, 0, 0.255], [1.41, 0.16, 0.1, 0.005, 0.255], [1.45, 0.1, 0.065, 0.02, 0.255], [1.465, 0.01, 0.01, 0.02, 0.255]], 2, { lumps: 0.07 }); // prettier-ignore
  both(s => strap(12, TANNED, brace(s, [0.1, 1.36, Z - 0.09], [0.1, 1.0, Z - 0.08]), 2, 0.016));
  // 3: a rod of hazel bent to a hoop, two boards across it, and a hide laced round whatever there is
  const hoop = s => [[s * 0.15, 0.86, 0.15], [s * 0.155, 1.05, 0.145], [s * 0.155, 1.28, 0.15], [s * 0.15, 1.44, 0.158], [s * 0.115, 1.53, 0.165], [s * 0.05, 1.575, 0.17], [0, 1.582, 0.17]]; // prettier-ignore
  both(s => cord(12, BOOT, hoop(s).map(p => [...p, 0.0125]), fine ? 7 : 5, 3)); // prettier-ignore
  for (const y of [0.935, 1.3]) band(12, BOOT, [-0.185, -0.18, 0.18, 0.185].map((x, i) => [x, y + 0.006 * i, 0.162, i % 3 ? 0.03 : 0.022, 0.007]), 3); // prettier-ignore
  if (!tent) {
    full(12, TANNED, [[0.9, 0.04, 0.02, 0, 0.235], [0.915, 0.125, 0.06, 0, 0.235], [0.98, 0.148, 0.082, 0, 0.245], [1.1, 0.152, 0.092, 0, 0.255], [1.24, 0.145, 0.085, 0, 0.25], [1.37, 0.125, 0.066, 0, 0.235], [1.42, 0.07, 0.034, 0, 0.225], [1.435, 0.02, 0.01, 0, 0.22]], 3, { square: 0.72, lumps: 0.04 }); // prettier-ignore
    for (const y of [1.02, 1.17, 1.31]) tied(12, [0, y, 0.232], 0.163, 0.112 - 0.1 * max(0, y - 1.2), 3, { tilt: 0.012 }); // prettier-ignore
  } else {
    // the tent is folded long and stands upright beside its poles; below it is the hide with everything else
    const S = fine ? 14 : 7;
    full(12, LINEN, [[1.1, 0.1, 0.05, -0.025, 0.225], [1.12, 0.135, 0.072, -0.025, 0.235], [1.25, 0.13, 0.078, -0.022, 0.242], [1.38, 0.122, 0.074, -0.018, 0.24], [1.49, 0.126, 0.07, -0.014, 0.236], [1.54, 0.115, 0.05, -0.012, 0.232], [1.548, 0.03, 0.012, -0.012, 0.23]], 3, { square: 0.7, lumps: 0.05, steps: S }); // prettier-ignore
    full(12, TANNED, [[0.86, 0.04, 0.02, 0, 0.235], [0.875, 0.14, 0.07, 0, 0.24], [0.95, 0.165, 0.098, 0, 0.255], [1.05, 0.165, 0.1, 0, 0.258], [1.13, 0.145, 0.078, 0, 0.25], [1.155, 0.08, 0.03, 0, 0.235]], 3, { square: 0.74, lumps: 0.045, steps: S }); // prettier-ignore
    [[0.128, 0.9, 0.235, 0.15, 1.72], [0.15, 0.92, 0.262, 0.148, 1.66], [0.122, 0.91, 0.272, 0.128, 1.695]].forEach(([x, y, z, X, Y]) => cord(12, BOOT, [[x, y, z, 0.011], [mix(x, X, 0.5), (y + Y) / 2, z, 0.0125], [X, Y, z - 0.01, 0.0105], [X, Y + 0.004, z - 0.01, 0.001]], 5, 3)); // prettier-ignore
    for (const [y, w, d] of [[0.93, 0.178, 0.118], [1.06, 0.178, 0.12], [1.19, 0.168, 0.098], [1.33, 0.166, 0.096], [1.46, 0.162, 0.092]]) tied(12, [0, y, 0.24], w, d, 3, { tilt: 0.014 * (y * 10 % 2 > 1 ? 1 : -1), r: 0.0075, square: 0.7 }); // prettier-ignore
  }
  both(s => strap(12, TANNED, brace(s, [0.11, 1.42, 0.155], [0.15, 0.97, 0.15]), 3, 0.017, 0.0045));
  // 4: a blanket with everything in it, its four corners knotted, and one rope across
  full(12, SECOND, [[0.95, 0.03, 0.02, 0.01, Z], [0.965, 0.1, 0.06, 0.01, Z], [1.02, 0.17, 0.105, 0.01, Z + 0.005], [1.12, 0.192, 0.122, 0.005, Z + 0.012], [1.22, 0.172, 0.108, 0, Z + 0.005], [1.3, 0.1, 0.068, -0.005, Z - 0.012], [1.335, 0.04, 0.036, -0.01, Z - 0.025]], 4, { square: 0.95, lumps: 0.05 }); // prettier-ignore
  ball(12, SECOND, [-0.01, 1.345, Z - 0.025], 0.038, 4, fine ? 8 : 5);
  for (const [x, y, z] of [[-0.11, 1.42, 0.02], [0.1, 1.41, 0.03], [0.05, 1.31, 0.13]]) band(12, SECOND, [[-0.01, 1.345, Z - 0.02, 0.016, 0.012], [x * 0.55, mix(1.35, y, 0.6), Z - 0.01 + z * 0.6, 0.032, 0.008], [x, y, Z + z - 0.02, 0.006, 0.003]], 4); // prettier-ignore
  const sling = sash(-1, 0.012, 1.12);
  rope(12, [[0.14, 1.08, 0.19], [round(1.11)[0] + 0.012, 1.1, 0.03], ...sling.slice(1, sling.length / 2 + 1), [-0.085, 1.44, 0.14], [-0.01, 1.35, Z - 0.03]], 4, 0.0095); // prettier-ignore

  // ---- at the side, behind the right hip, where the arm does not swing: a strap over the left shoulder
  const C = [0.1, 0.165],
    out = [0.52, 0.854],
    side = [out[1], -out[0]], // to the front
    at = (t, y, d) => [C[0] + side[0] * t + out[0] * d, y, C[1] + side[1] * t + out[1] * d],
    satchel = (mark, mat, lid, w, low, high) => {
      const rows = [[low, 0.02, 0.006], [low + 0.008, w * 0.84, 0.024], [low + 0.04, w, 0.037], [mix(low, high, 0.6), w * 1.02, 0.036], [high - 0.015, w * 0.96, 0.024], [high, w * 0.9, 0.008]]; // prettier-ignore
      net(93, mat, n, rows.length - 1, (u, v) => {
        const [y, a, d] = along(rows, v),
          k = u * TURN,
          l = 1 + (mark - 1) * 0.06 * sin(3 * k + 31 * y);
        return at(sign(sin(k)) * abs(sin(k)) ** 0.6 * a, y, sign(cos(k)) * abs(cos(k)) ** 0.8 * d * l);
      }, { mark: marked(mark), out: p => [p[0] - C[0], 0, p[2] - C[1]] }); // prettier-ignore
      // the flap: over the top and down in front, its corners rounded
      const drop = mark > 1 ? 0.4 : 0.66,
        F = [[high + 0.001, -0.014], [high + 0.007, 0.008], [high - 0.012, 0.033], [mix(high, low, drop * 0.5), 0.046], [mix(high, low, drop), 0.0455]]; // prettier-ignore
      net(93, lid, fine ? 8 : 4, 4, (u, v) => {
        const [y, d] = along(F, v),
          t = 2 * u - 1;
        return at(t * w * (1.06 - 0.05 * v), y + 0.05 * v ** 3 * abs(t) ** 2.6, d - 0.008 * t * t);
      }, { mark: marked(mark), out: () => [out[0], 0.3, out[1]] }); // prettier-ignore
      // a loop over a toggle of bone
      const y = mix(high, low, drop);
      cord(93, LINEN, [[...at(-0.02, y + 0.014, 0.053), 0.002], [...at(-0.012, y + 0.014, 0.053), 0.0055], [...at(0.012, y + 0.014, 0.053), 0.0055], [...at(0.02, y + 0.014, 0.053), 0.002]], 4, mark); // prettier-ignore
      // both ends of the strap are sewn to its upper corners
      const l = sash(-1, 0.012, 0.97);
      strap(93, mark > 1 ? LINEN : lid, [at(w * 0.9, high - 0.05, 0.004), at(w * 0.95, high + 0.01, 0), ...l, at(-w * 0.95, high + 0.01, 0), at(-w * 0.9, high - 0.05, 0.004)], mark, mark > 1 ? 0.019 : 0.0125, 0.0035); // prettier-ignore
    };
  satchel(1, TANNED, TANNED, 0.108, 0.665, 0.875);
  satchel(2, SECOND, LINEN, 0.125, 0.63, 0.87);
  // a gourd with a stopper, from the belt at the other side
  full(93, TANNED, [[0.72, 0.01, 0.01, -0.13, 0.185], [0.73, 0.045, 0.045, -0.13, 0.185], [0.775, 0.066, 0.064, -0.13, 0.185], [0.82, 0.05, 0.05, -0.13, 0.183], [0.845, 0.024, 0.024, -0.13, 0.18], [0.875, 0.034, 0.034, -0.13, 0.178], [0.9, 0.014, 0.014, -0.13, 0.176], [0.925, 0.011, 0.011, -0.13, 0.174], [0.928, 0.002, 0.002, -0.13, 0.174]], 3, { square: 1, lumps: 0, k: fine ? 12 : 7 }); // prettier-ignore
  rope(
    93,
    [
      [-0.13, 0.845, 0.208],
      [-0.108, 0.9, 0.17],
      [-0.09, 1.0, 0.115],
    ],
    3,
    0.005,
  );

  // ---- over the left shoulder
  // 3: a long bag, closed at both ends, with its slit in the middle: what is in it hangs before and behind
  band(94, LINEN, [[-0.1, 1.035, -0.145, 0.03, 0.006], [-0.1, 1.05, -0.168, 0.08, 0.034], [-0.1, 1.12, -0.182, 0.094, 0.046], [-0.102, 1.22, -0.176, 0.085, 0.034], [-0.108, 1.33, -0.155, 0.065, 0.016], [-0.114, 1.45, -0.118, 0.056, 0.01], [-0.118, 1.518, -0.03, 0.053, 0.01], [-0.118, 1.515, 0.045, 0.053, 0.01], [-0.114, 1.43, 0.125, 0.06, 0.013], [-0.108, 1.3, 0.172, 0.082, 0.032], [-0.102, 1.16, 0.195, 0.104, 0.058], [-0.1, 1.05, 0.192, 0.1, 0.052], [-0.1, 1.005, 0.178, 0.084, 0.03], [-0.1, 0.993, 0.16, 0.03, 0.006]], 3, fine ? 12 : 7); // prettier-ignore
  // 4: a blanket rolled up long, laid across from shoulder to hip, its ends tied together
  const R = 0.044,
    roll = sash(-1, R + 0.008, 0.985, fine ? 9 : 6),
    way = [[0.205, 0.885, -0.015, 0.004], [0.204, 0.89, -0.015, R * 0.9], [0.195, 0.945, -0.035, R], ...roll.slice(1, -1).map((p, i) => [...p, R * (1 + 0.05 * sin(i * 2.3))]), [0.165, 0.985, 0.1, R], [0.188, 0.925, 0.105, R], [0.2, 0.872, 0.1, R * 0.9], [0.201, 0.867, 0.1, 0.004]]; // prettier-ignore
  // its cross-section is carried along from one point to the next, so that it is never wrung
  let u = [1, 0, 0];
  const rings = way.map(([x, y, z, r], i) => {
      const p = way[max(0, i - 1)],
        q = way[min(way.length - 1, i + 1)],
        d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
        l = hypot(...d),
        t = d.map(v => v / l),
        s = u[0] * t[0] + u[1] * t[1] + u[2] * t[2],
        v = u.map((a, j) => a - t[j] * s),
        h = hypot(...v);
      u = v.map(a => a / h);
      return { at: [x, y, z], r, u, w: [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]] }; // prettier-ignore
    }),
    K = fine ? 11 : 7,
    b0 = o.P.length / 3;
  for (const { at, r, u, w } of rings)
    for (let i = 0; i <= K; i++) {
      const v = [0, 1, 2].map(j => u[j] * cos((i / K) * TURN) + w[j] * sin((i / K) * TURN));
      o.P.push(...at.map((a, j) => a + v[j] * r));
      o.N.push(...v);
      o.S.push(94, SECOND, 4, at[1]);
    }
  for (let j = 0; j < rings.length - 1; j++)
    for (let i = 0; i < K; i++) {
      const a = b0 + j * (K + 1) + i;
      o.I.push(a, a + 1, a + K + 1, a + 1, a + K + 2, a + K + 1);
    }
  const ring = (p, q) => {
    const d = [0, 1, 2].map(i => q[i] - p[i]),
      l = hypot(...d),
      t = d.map(v => v / l),
      a = [-t[1], t[0], 0].map(v => v / (hypot(t[0], t[1]) || 1)),
      b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]],
      m = fine ? 10 : 6;
    rope(94, Array.from({ length: m + 1 }, (_, i) => [0, 1, 2].map(j => (p[j] + q[j]) / 2 + (R + 0.005) * (a[j] * cos((i / m) * TURN) + b[j] * sin((i / m) * TURN)))), 4, 0.006); // prettier-ignore
  };
  const m = roll.length - 1;
  for (const i of fine ? [2, 6, m - 7, m - 3] : [1, 4, m - 5, m - 2]) ring(roll[i], roll[i + 1]);
  // and the cord that ties one end to the other
  rope(94, [[0.245, 0.93, -0.03], [0.25, 0.935, 0.04], [0.235, 0.93, 0.12], [0.19, 0.93, 0.155]], 4, 0.006); // prettier-ignore
}

// ---- on whoever plays, over the cloak
// Colours as light has them, matt: a third more red than blue, or fight.js takes it for iron.
const DYED = {
    [BOOT]: [0.105, 0.064, 0.034],
    [TANNED]: [0.165, 0.088, 0.04],
    [ROPE]: [0.19, 0.135, 0.07],
    [LINEN]: [0.215, 0.178, 0.11],
    [SECOND]: [0.16, 0.115, 0.07],
    [SACK]: [0.25, 0.19, 0.115],
    [WICKER]: [0.22, 0.14, 0.065],
  },
  CHEST = 1.34, // how high the chest and the hips of traveller.js are in the measures here
  HIPS = 0.98,
  smooth = (a, b, x, t = max(0, min(1, (x - a) / (b - a)))) => t * t * (3 - 2 * t);
// What is on them by name: [piece, mark], and how far out over the cloak it has to be.
const LOADS = {
  frame: [12, 3, 0.045],
  roll: [94, 4, 0.045],
  satchel: [93, 1, 0.045],
};
let all;
function part(name) {
  const [piece, mark, off] = LOADS[name];
  if (!all) {
    all = { P: [], N: [], S: [], I: [] };
    bags(all, { fine: true, tent: true });
  }
  const at = new Map(),
    o = { P: [], N: [], C: [], W: [], I: [] };
  for (let i = 0; i < all.I.length; i += 3) {
    const t = all.I.slice(i, i + 3);
    if (all.S[t[0] * 4] !== piece || floor(all.S[t[0] * 4 + 2]) !== mark) continue;
    for (const j of t) {
      if (!at.has(j)) {
        at.set(j, o.W.length);
        let [x, y, z] = all.P.slice(j * 3, j * 3 + 3);
        const mat = all.S[j * 4 + 1],
          r = hypot(x, z) || 1,
          // room for the cloak: further out below, where it hangs wide, and over the shoulder, where it is held fast
          more = off + (piece === 93 ? 0.03 * (smooth(1.1, 0.9, y) + smooth(1.28, 1.4, y)) : 0),
          // light and dark as of something that has been rained on and sat on, and threads that are not all alike
          k = 0.8 + 0.28 * hash(floor(x * 26), floor(y * 26), floor(z * 26) + mat) + 0.16 * (hash(j, mat, 1571) - 0.5); // prettier-ignore
        if (piece === 12 && z > 0.13) z += more;
        else ((x += (x / r) * more * (y > 1.47 ? 0.2 : 1)), (z += (z / r) * more));
        if (y > 1.43)
          y += (piece === 93 ? 0.035 : 0.02) * smooth(1.43, 1.49, y) * (piece === 12 && z > 0.13 ? 0 : 1);
        o.P.push(x, y, z);
        o.N.push(...all.N.slice(j * 3, j * 3 + 3));
        o.C.push(...DYED[mat].map(v => min(0.39, v * k)));
        o.W.push(piece === 12 ? 0 : 1 - smooth(0.95, 1.25, y));
      }
      o.I.push(at.get(j));
    }
  }
  return o;
}
// What lies against the cloak and keeps it in, for traveller.js: [x, y, z] of its middle, the way out of the body, its long way, and half of how long and how
// broad it is. In the measures above; low: it goes with the hips.
const KEEPS = {
  frame: [{ c: [0, 1.2, 0.19], n: [0, 0, 1], a: [0, 1, 0], l: 0.36, w: 0.2 }],
  roll: [
    { c: [0.03, 1.2, 0.172], n: [0, 0, 1], a: [-0.42, 0.907, 0], l: 0.34, w: 0.1 },
    { c: [0.16, 0.95, 0.125], n: [0.7, 0, 0.714], a: [0, 1, 0], l: 0.13, w: 0.13, low: true },
  ],
  // the strap is narrower than the cloak's threads are apart, so what is held in is broader than the strap
  satchel: [
    { c: [0.03, 1.2, 0.165], n: [0, 0, 1], a: [-0.42, 0.907, 0], l: 0.4, w: 0.12 },
    { c: [0.15, 0.97, 0.12], n: [0.7, 0, 0.714], a: [0, 1, 0], l: 0.13, w: 0.13, low: true },
    { c: [0.135, 0.81, 0.195], n: [0.52, 0, 0.854], a: [0, 1, 0], l: 0.19, w: 0.16, low: true },
  ],
};
// The same where they are now. J: their limbs; what: names from LOADS. Gives back [{ c, n, a, b, l, w }].
export function keeps(J, what) {
  const top = frame(J.chest, J.Up, J.cf),
    low = frame(J.hip, J.Uh, J.F);
  return what.flatMap(name =>
    KEEPS[name].map(({ c, n, a, l, w, low: hips }) => {
      const f = hips ? low : top,
        b = [a[1] * n[2] - a[2] * n[1], a[2] * n[0] - a[0] * n[2], a[0] * n[1] - a[1] * n[0]];
      return { c: put(f, c[0], c[1] - (hips ? HIPS : CHEST), c[2], 1), n: put(f, ...n, 0), a: put(f, ...a, 0), b: put(f, ...b, 0), l, w }; // prettier-ignore
    }),
  );
}
export class Burden {
  // stage: where it is drawn; mat: what fight.js draws things in hands with
  constructor(stage, mat) {
    this.at = { x: 0, y: 0, z: 0 };
    this.on = Object.keys(LOADS).map(name => {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      stage.put(mesh, this.at);
      stage.carried.push(mesh);
      return { name, mesh };
    });
  }
  #made(o) {
    const d = (o.d = part(o.name)),
      g = o.mesh.geometry,
      a = (v, moves) => {
        const b = new THREE.BufferAttribute(new Float32Array(v), 3);
        return moves ? b.setUsage(THREE.DynamicDrawUsage) : b;
      };
    g.setAttribute('position', a(d.P, true));
    g.setAttribute('normal', a(d.N, true));
    g.setAttribute('aCol', a(d.C));
    g.setIndex(d.I);
  }
  set visible(v) {
    for (const { mesh } of this.on) mesh.visible &&= v;
  }
  // J: where their limbs are (traveller.js), or null; what: names from LOADS.
  put(J, what, shown = true) {
    for (const o of this.on) {
      o.mesh.visible = !!J?.chest && shown && what.includes(o.name);
      if (!o.mesh.visible) continue;
      if (!o.d) this.#made(o);
      const top = frame(J.chest, J.Up, J.cf),
        low = frame(J.hip, J.Uh, J.F);
      const { P, N, W } = o.d,
        { position: p, normal: n } = o.mesh.geometry.attributes;
      for (let i = 0, k = 0; i < W.length; i++, k += 3) {
        const w = W[i];
        for (let j = 0; j < 3; j++) {
          const a =
              top[0][j] * P[k] +
              top[1][j] * (P[k + 1] - CHEST) +
              top[2][j] * P[k + 2] +
              top[3][j] -
              J.chest[j],
            b = w && low[0][j] * P[k] + low[1][j] * (P[k + 1] - HIPS) + low[2][j] * P[k + 2] + low[3][j] - J.chest[j], // prettier-ignore
            c = top[0][j] * N[k] + top[1][j] * N[k + 1] + top[2][j] * N[k + 2],
            d = w && low[0][j] * N[k] + low[1][j] * N[k + 1] + low[2][j] * N[k + 2];
          p.array[k + j] = mix(a, b, w);
          n.array[k + j] = mix(c, d, w);
        }
      }
      p.needsUpdate = n.needsUpdate = true;
    }
    if (J?.chest) [this.at.x, this.at.y, this.at.z] = J.chest;
  }
}
// To the right, up, and back, from which way is up and which ahead; and where it is.
function frame(at, up, ahead) {
  const d = up[0] * ahead[0] + up[1] * ahead[1] + up[2] * ahead[2],
    b = [0, 1, 2].map(i => -(ahead[i] - up[i] * d)),
    l = hypot(...b) || 1,
    z = b.map(v => v / l);
  return [[up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]], up, z, at]; // prettier-ignore
}
const put = (f, x, y, z, k) => [0, 1, 2].map(i => f[0][i] * x + f[1][i] * y + f[2][i] * z + k * f[3][i]);

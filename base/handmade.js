// What makes built things look made by somebody: people aimed for straight and nearly managed. Walls lean a little, ridges sag, no two
// rails are the same length; what broke was mended with whatever there was; and here and there hangs something nobody needed to make.
// Everything follows from a seed, so it is the same each time one comes back. Two numbers say how it has gone:
//   years  how old it is, 0 new to 1 as old as anybody remembers. Leaning, sagging and mending come with it
//   means  how well off its people are, 0 poor to 1 rich. The rich have straighter things and fewer patches
// All of it is built with a Mason, or with put() from goods.js, in the stuff of stuff.js.
import { hash } from './random.js';
import { STONE, DAUB, WOOD, STRAW, IRON, EARTH } from './stuff.js';
import { put, stick, rag, antlers } from './goods.js';
import { patch } from './patches.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
  T = { mat: STRAW, ...no },
  { sin, cos, min, max, round, floor, hypot, atan2, abs } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  whole = seed => floor(seed * 65521) + 7;
// Chances of its own for each thing: of(seed)(3) is always the same number.
export const of = seed => {
  const k = whole(seed);
  return q => hash(k, q, 1401);
};

// ------------------------------------------------------------------ bending
// Draws what `draw(b)` draws, out of true, and gives back what it gives. In b's own frame: the thing stands about (0, 0), W wide (x), D deep (z),
// its walls H high and its top at `top`; its ridge runs along x, or along z with `turned`. Nothing moves at the foot, so it still stands on its
// ground with its doorway where it was, and nothing further off than a metre and a half moves at all, so its yard may be drawn along with it.
export function crooked(b, how, draw) {
  if (!b.bend) return draw(b);
  const { f, slip } = leaning(how);
  let out;
  b.bend(f, o => (out = draw(o)), slip);
  return out;
}
// The same for something drawn already, by whatever means: l, the Masons it is in, about (0, 0). What one bumps into stays where it was, so keep `much` low.
export function skew(l, how) {
  const { f } = leaning(how);
  for (const { p } of l)
    for (let i = 0; i < p.length; i += 3) [p[i], p[i + 1], p[i + 2]] = f([p[i], p[i + 1], p[i + 2]]);
}
// Where a point of something crooked has got to: how as for crooked(), p in the same frame.
export const shifted = (how, p) => leaning(how).f(p);
function leaning({
  seed = 0.5,
  years = 0.5,
  means = 0.4,
  W = 5,
  D = 4,
  H = 2.2,
  top = H,
  much = 1,
  turned = false,
}) {
  const h = of(seed),
    k = much * (0.55 + 1.05 * years) * (1.25 - 0.7 * means),
    a = h(1) * 6.283,
    lean = 0.028 * k * (0.35 + h(2)),
    lx = cos(a) * lean,
    lz = sin(a) * lean * 0.8,
    long = turned ? D : W,
    sag = 0.2 * k * (0.4 + h(3)) * clamp(long / 6, 0.4, 1.5),
    sink = 0.05 * k * (h(4) - 0.5) * 2, // one end has gone down
    bow = 0.045 * k,
    f1 = h(5) * 6.283,
    f2 = h(6) * 6.283,
    off = (h(7) - 0.5) * 0.35 * long; // where the ridge has sunk most is hardly ever the middle
  return {
    slip: uneven(seed, 0.014 + 0.02 * k),
    f: ([x, y, z]) => {
      const near = 1 - clamp((max(abs(x) - W / 2, abs(z) - D / 2) - 0.75) / 0.8),
        u = max(0, y) * near,
        up = min(1, u / H),
        t = turned ? z : x,
        q = clamp((t - off) / (long * 0.62), -1, 1),
        high = top > H ? clamp((y - H * 0.95) / (top - H)) * near : 0;
      return [
        x + lx * u + bow * up * sin(z * 1.1 + f1),
        y +
          (up * sink * t) / (long / 2) -
          sag * high * (1 - q * q) +
          0.35 * bow * up * sin(x * 1.7 + z * 0.9 + f2),
        z + lz * u + bow * up * sin(x * 0.95 + f2),
      ];
    },
  };
}
// Only the small part of it: every piece of timber a little off by itself, its ends by about `e` metres. For yards, tools and scaffolds.
export function rough(b, seed, draw, e = 0.022) {
  if (!b.bend) return draw(b);
  let out;
  b.bend(null, o => (out = draw(o)), uneven(seed, e));
  return out;
}
function uneven(seed, e) {
  const k = whole(seed);
  return (c, o) => {
    if (o.mat !== WOOD || o.true) return c;
    const m = [0, 1, 2].map(j => c.reduce((a, p) => a + p[j] / 8, 0)),
      i = round(m[0] * 40) * 7919 + round(m[1] * 40) * 131 + round(m[2] * 40), // by where it is, so that more can be built beside it later
      L = max(0.6, ...c.map(p => hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]))),
      a = ((hash(k, i, 1402) - 0.5) * 2 * e) / L,
      t = ((hash(k, i, 1403) - 0.5) * 2 * e) / L,
      d = (hash(k, i, 1404) - 0.5) * 0.5 * e;
    return c.map(p => {
      const x = p[0] - m[0],
        y = p[1] - m[1],
        z = p[2] - m[2];
      return [p[0] - a * y, p[1] + a * x + t * z + d, p[2] - t * y];
    });
  };
}

// ------------------------------------------------------------------ mending
const nail = (b, x, y, z) => b.block(x, y - 0.014, z, 0.028, 0.028, 0.03, { ...I, seed: 0.2 });
// One board nailed over something, flat against a face that looks to -z at (x, y, z). l: how long, turn: from level, in radians.
export function board(b, x, y, z, l = 0.8, turn = 0, seed = 0.5, wide = 0.13) {
  const h = of(seed),
    c = cos(turn),
    s = sin(turn);
  b.block(x + s * wide * 0.5, y - c * wide * 0.5, z - 0.018, l, wide * (0.85 + 0.3 * h(1)), 0.032, {
    ...w,
    roll: turn,
    tx: 0.95 + 0.05 * h(2),
    dx: 0.03 * (h(3) - 0.5),
    course: 0.3 + 0.6 * h(4),
    seed: h(5),
    true: true,
  });
  for (const e of [-1, 1]) {
    const u = e * (l / 2 - 0.06);
    nail(b, x + c * u, y + s * u, z - 0.045);
  }
}
// Two or three boards over a hole, each as somebody had it lying about. W, H: how much they cover.
export function boards(b, x, y, z, W = 0.8, H = 0.5, seed = 0.5) {
  const h = of(seed),
    n = max(2, round(H / 0.2)),
    up = h(9) < 0.25;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n - 0.5;
    if (up)
      board(
        b,
        x + t * W,
        y,
        z - 0.004 * i,
        H * (1.1 + 0.4 * h(i)),
        1.571 + 0.12 * (h(i + 20) - 0.5),
        h(i + 40),
        W / n,
      );
    else
      board(
        b,
        x + 0.12 * (h(i + 10) - 0.5),
        y + t * H,
        z - 0.004 * i,
        W * (0.95 + 0.4 * h(i)),
        0.26 * (h(i + 20) - 0.5),
        h(i + 40),
        H / n,
      );
  }
}
const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }; // prettier-ignore
// A heap of earth, about r across each way from its middle and h high: tipped out by the load, so it is two or three heaps run into one another, flat at the
// foot where it has been trodden and washed out, and with no edge anywhere. The ground lies at y. long: how much longer it is one way, as what has been
// scraped aside is.
export function heap(b, x, y, z, r = 0.5, h = 0.3, seed = 0.5, { long = 1, n = 13, ...o } = {}) {
  const q = of(seed),
    a0 = 6.283 * q(1),
    // where the tops are, and how high each of them
    tops = [[0.1 * (q(2) - 0.5), 0.1 * (q(3) - 0.5), 1, 0.62], [0.5 * cos(a0), 0.5 * sin(a0), 0.5 + 0.35 * q(4), 0.42], [0.55 * cos(a0 + 2 + q(5)), 0.55 * sin(a0 + 2 + q(5)), 0.3 + 0.3 * q(6), 0.36]], // prettier-ignore
    wave = a => 1 + 0.13 * sin(2 * a + 6 * q(7)) + 0.1 * sin(3 * a + 6 * q(8)) + 0.06 * sin(7 * a + 6 * q(9)),
    turn = 6.283 * q(10),
    at = (a, t) => {
      const k = wave(a) * t,
        u = cos(a) * k,
        v = sin(a) * k,
        up =
          t >= 1.3
            ? -0.12 / h
            : tops.reduce((s, [p, c, e, w]) => s + (e * Math.exp(-((u - p) ** 2 + (v - c) ** 2) / (w * w * 1.6))) ** 3, 0) ** (1 / 3) * (1 - smooth(0.7, 1.22, t)) + 0.05 * (hash(round(a * 40), round(t * 9), 1407) - 0.45) * (1 - smooth(0.7, 1.1, t)) + (t > 1.1 ? 0.012 / h : 0), // prettier-ignore
        X = u * r * long,
        Z = v * r;
      return [x + X * cos(turn * (long === 1)) - Z * sin(turn * (long === 1)), y + up * h, z + X * sin(turn * (long === 1)) + Z * cos(turn * (long === 1))]; // prettier-ignore
    };
  b.loft([1.34, 1.18, 0.92, 0.66, 0.4, 0.17, 0].map(t => Array.from({ length: n }, (_, i) => at((i / n) * 6.2832 + 0.25 * t, t))), { mat: EARTH, ...no, above: true, seed: q(36), ...o }); // prettier-ignore
}
// A pole that keeps something from leaning any further: from the ground at p to where it holds at q.
export const prop = (b, p, q, r = 0.05) => {
  stick(b, [p[0], p[1] - 0.25, p[2]], q, r, { ...w, mat: WOOD, course: 0.25, thin: 0.85 });
  b.block(p[0], p[1] - 0.08, p[2], 0.3, 0.16, 0.26, {
    mat: STONE,
    ...no,
    course: -1,
    tx: 0.8,
    tz: 0.8,
    yaw: p[0],
  });
};
// Cord wound round something where two pieces meet.
const lash = (b, p, r = 0.075) => {
  for (const y of [-0.05, 0, 0.05])
    b.block(p[0], p[1] + y - 0.015, p[2], r * 2, 0.03, r * 2, { ...T, yaw: y * 4, seed: 0.4 });
};

// ------------------------------------------------------------------ fences
// The usual kinds, and roughly what a stretch of 2.2 m costs to draw: rails 60 triangles, poles 110, hurdle 230, pales 170, wall 150.
export const FENCES = ['rails', 'poles', 'hurdle', 'pales', 'wall'];
// What people of that means put up. Woven hazel costs only time; sawn pales cost money.
export const fenceFor = (seed, means = 0.4) => {
  const h = of(seed)(1);
  return means > 0.7
    ? h < 0.6
      ? 'pales'
      : 'rails'
    : means > 0.35
      ? h < 0.55
        ? 'rails'
        : h < 0.8
          ? 'hurdle'
          : 'wall'
      : h < 0.45
        ? 'hurdle'
        : h < 0.8
          ? 'poles'
          : 'rails';
};
// A fence along pts ([x, z] ...). g(x, z): how high the ground is there. gap(i, k, n): true where stretch k of n on side i is left open;
// solid: whether one bumps into it; bald: a land without rain, where no moss grows on the stones.
export function fence(
  b,
  pts,
  g,
  {
    seed = 0.5,
    years = 0.5,
    means = 0.4,
    kind = fenceFor(seed, means),
    high = 1.05,
    gap,
    solid = true,
    span = 2.2,
    bald = false,
    odd = 0.22, // how many of its stretches, once it is old, are shut with something that was never meant for a fence
  } = {},
) {
  const worn = clamp(years * (1.3 - 0.8 * means));
  let n = 0;
  for (let i = 1; i < pts.length; i++) {
    const A = pts[i - 1],
      B = pts[i],
      L = hypot(B[0] - A[0], B[1] - A[1]),
      m = max(1, round(L / span)),
      // posts were paced out by eye: the ends of a side are right, those between are nearly
      at = k => {
        const h = of(seed + i * 0.071 + k * 0.0113),
          e = k > 0 && k < m ? 1 : 0,
          t = (k + e * 0.28 * (h(1) - 0.5)) / m,
          s = (e * (0.16 + 0.12 * worn) * (h(2) - 0.5)) / L;
        return [A[0] + (B[0] - A[0]) * t - (B[1] - A[1]) * s, A[1] + (B[1] - A[1]) * t + (B[0] - A[0]) * s];
      };
    for (let k = 0; k < m; k++) {
      const open = gap?.(i, k, m),
        last = k === m - 1,
        p = at(k),
        q = at(k + 1),
        h = of(seed * 0.7 + ((++n * 0.6180339) % 0.3)),
        shut = !(k > 0 && gap?.(i, k - 1, m)) || !open;
      const y0 = g(...p),
        y1 = g(...q);
      if (kind !== 'wall') {
        if (shut) post(b, p, y0, h, kind, high, worn);
        if (last && (gap?.(i, k, m) || i === pts.length - 1)) post(b, q, y1, of(seed + n), kind, high, worn);
      }
      if (open) continue;
      // here and there a stretch gave way altogether, and something else was put in its place
      if (kind !== 'wall' && h(71) < odd * worn) {
        const back = h(72) < 0.5,
          yaw = atan2(-(q[1] - p[1]), q[0] - p[0]) + (back ? Math.PI : 0),
          L = hypot(q[0] - p[0], q[1] - p[1]) || 1,
          x = (p[0] + q[0]) / 2,
          z = (p[1] + q[1]) / 2;
        patch(put(b, x, min(g(x, z), (y0 + y1) / 2), z, yaw), 0, 0, 0, L - 0.06, high, h(73), { slope: ((y1 - y0) / L) * (back ? -1 : 1) }); // prettier-ignore
      } else stretch(b, p, q, y0, y1, h, kind, high, worn, g, bald ? -2 : -1);
      if (!solid) continue;
      const d = hypot(q[0] - p[0], q[1] - p[1]) || 1,
        T2 = kind === 'wall' ? 0.26 : 0.07,
        x = (-(q[1] - p[1]) / d) * T2,
        z = ((q[0] - p[0]) / d) * T2,
        lo = 0.3,
        hi = kind === 'wall' ? high * 0.82 : high * 0.95;
      b.solidOnly([
        [p[0] - x, y0 - lo, p[1] - z],
        [q[0] - x, y1 - lo, q[1] - z],
        [q[0] + x, y1 - lo, q[1] + z],
        [p[0] + x, y0 - lo, p[1] + z],
        [p[0] - x, y0 + hi, p[1] - z],
        [q[0] - x, y1 + hi, q[1] - z],
        [q[0] + x, y1 + hi, q[1] + z],
        [p[0] + x, y0 + hi, p[1] + z],
      ]);
    }
  }
}
function post(b, p, y, h, kind, high, worn) {
  const r = kind === 'hurdle' ? 0.035 : kind === 'poles' ? 0.045 : 0.062,
    up = high * (kind === 'hurdle' ? 1.08 : 1.12) + 0.2 * (h(31) - 0.5),
    a = h(32) * 6.283,
    lean = (0.03 + 0.17 * worn * h(33) ** 2) * up,
    top = [p[0] + cos(a) * lean, y + up, p[1] + sin(a) * lean];
  stick(b, [p[0], y - 0.45, p[1]], top, r, { ...w, thin: 0.85, seed: h(34), course: h(35) < 0.1 ? 0.7 : 0 });
  // one that had begun to go over is held up from behind
  if (lean > 0.1 * up && h(36) < 0.6)
    stick(
      b,
      [p[0] + cos(a) * 0.62, y - 0.2, p[1] + sin(a) * 0.62],
      [p[0] + cos(a) * lean * 0.65, y + up * 0.66, p[1] + sin(a) * lean * 0.65],
      0.032,
      { ...w, course: 0.6 },
    );
  if (kind === 'rails' && h(37) < 0.03)
    b.block(top[0], top[1] - 0.02, top[2], 0.12, 0.13, 0.15, { mat: DAUB, ...no, tx: 0.75, yaw: a }); // a sheep's skull somebody found
  else if (h(37) > 0.965) b.block(top[0], top[1] - 0.24, top[2], 0.17, 0.05, 0.17, rag(floor(h(38) * 16))); // a rag, to find the place by
}
// A rail from p to q at height a and c above the ground there, overshooting its posts by what it was too long.
function rail(b, p, q, y0, y1, a, c, h, k, r = 0.042) {
  const d = [q[0] - p[0], q[1] - p[1]],
    s = 0.05 + 0.05 * h(k),
    t = 0.05 + 0.05 * h(k + 1);
  stick(
    b,
    [p[0] - d[0] * s, y0 + a, p[1] - d[1] * s],
    [q[0] + d[0] * t, y1 + c, q[1] + d[1] * t],
    r * (0.85 + 0.35 * h(k + 2)),
    { ...w, thin: 0.78 + 0.3 * h(k + 3), seed: h(k + 4) },
  );
}
function stretch(b, p, q, y0, y1, h, kind, high, worn, g, stone) {
  const d = [q[0] - p[0], q[1] - p[1]],
    L = hypot(...d) || 1,
    yaw = atan2(-d[1], d[0]),
    luck = h(1),
    bad = 0.05 + 0.24 * worn,
    at = (t, y, o = 0) => [
      p[0] + d[0] * t - (d[1] / L) * o,
      y0 + (y1 - y0) * t + y,
      p[1] + d[1] * t + (d[0] / L) * o,
    ],
    face = t => {
      const e = at(t, 0);
      return put(b, e[0], e[1], e[2], yaw + (h(8) < 0.5 ? 0 : Math.PI));
    };
  if (kind === 'rails' || kind === 'poles') {
    const thin = kind === 'poles',
      n = thin ? 4 : high > 1.2 ? 3 : 2,
      hurt = luck < bad ? floor(h(2) * n) : -1;
    for (let j = 0; j < n; j++) {
      const y = high * (thin ? 0.22 + 0.23 * j : 0.38 + (0.48 * j) / max(1, n - 1)),
        a = y + 0.1 * (h(10 + j) - 0.5),
        c = y + 0.1 * (h(20 + j) - 0.5);
      if (j !== hurt) {
        rail(b, p, q, y0, y1, a, c, h, 40 + j * 6, thin ? 0.026 : 0.044);
        continue;
      }
      const how = h(3),
        t = 0.35 + 0.3 * h(4);
      if (how < 0.4 && !thin) {
        // broke across, and a board was nailed over the break
        const m = (a + c) / 2 - 0.05 * h(5);
        stick(b, at(-0.06, a), at(t, m), 0.044, { ...w, thin: 0.9, seed: h(6) });
        stick(b, at(t, m), at(1.06, c), 0.042, { ...w, thin: 0.85, seed: h(6) });
        board(face(t), 0, m + 0.03, -0.05, 0.62 + 0.3 * h(7), 0.16 * (h(9) - 0.5), h(12));
        if (h(13) < 0.5) board(face(t), 0.06, m + 0.02, 0.085, 0.5, 0.1 * (h(14) - 0.5), h(15));
      } else if (how < 0.7) {
        // gone, and a branch tied there instead
        const m = at(0.5, (a + c) / 2 + 0.08 * h(5), 0.06);
        stick(b, at(-0.1, a, 0.06), m, 0.026, { ...w, thin: 0.9, course: 0.45 });
        stick(b, m, at(1.12, c + 0.05, 0.05), 0.023, { ...w, thin: 0.6, course: 0.45 });
        lash(b, at(0, a, 0.02));
        lash(b, at(1, c, 0.02));
      } else {
        // off at one end, and nobody has got round to it
        const e = h(5) < 0.5 ? 1 : 0,
          f = at(e ? 0.93 : 0.07, 0, 0.2),
          s = at(e ? 0.02 : 0.98, e ? a : c);
        stick(b, s, [f[0], g(f[0], f[2]) + 0.04, f[2]], 0.042, { ...w, thin: 0.9, seed: h(6) });
      }
    }
    if (thin && h(16) < 0.3) lash(b, at(0, high * 0.68));
  } else if (kind === 'hurdle') {
    // hazel woven through stakes, a little lower wherever something has climbed over
    const n = 4,
      rows = 6,
      dip = luck < bad ? 0.55 : 1;
    for (let i = 1; i < n; i++) {
      const t = i / n + 0.05 * (h(10 + i) - 0.5),
        e = 0.1 * (h(14 + i) - 0.5);
      stick(b, at(t, -0.25), at(t + e * 0.4, high * (0.98 + 0.2 * h(18 + i)), e), 0.019, {
        ...w,
        thin: 0.75,
        seed: h(22 + i),
      });
    }
    for (let j = 0; j < rows; j++) {
      const y = ((j + 0.6) / rows) * high * 0.92;
      if (dip < 1 && j > 3) {
        const e = h(26) < 0.5;
        stick(b, at(e ? 0 : 0.42, y), at(e ? 0.5 : 1, y - 0.12), 0.05, { ...w, thin: 0.5, seed: h(j) });
        continue;
      }
      let a = at(-0.03, y + 0.05 * (h(30 + j) - 0.5), 0);
      for (let i = 1; i <= n / 2; i++) {
        const c = at(
          min(1.03, (i * 2) / n),
          y + 0.06 * (h(40 + j * 3 + i) - 0.5),
          ((i + j) % 2 ? 1 : -1) * 0.028,
        );
        b.hex(
          [
            [a[0], a[1], a[2]],
            [c[0], c[1], c[2]],
            [c[0] - (d[1] / L) * 0.05, c[1], c[2] + (d[0] / L) * 0.05],
            [a[0] - (d[1] / L) * 0.05, a[1], a[2] + (d[0] / L) * 0.05],
            [a[0], a[1] + (high / rows) * 0.8, a[2]],
            [c[0], c[1] + (high / rows) * 0.8, c[2]],
            [c[0] - (d[1] / L) * 0.05, c[1] + (high / rows) * 0.8, c[2] + (d[0] / L) * 0.05],
            [a[0] - (d[1] / L) * 0.05, a[1] + (high / rows) * 0.8, a[2] + (d[0] / L) * 0.05],
          ],
          { ...w, seed: h(50 + j * 2 + i), course: h(60 + j) < 0.1 ? 0.5 : 0 },
        );
        a = c;
      }
    }
    if (dip < 1 && h(27) < 0.5) {
      stick(b, at(-0.02, high * 0.62, -0.05), at(1.02, high * 0.78, -0.05), 0.026, { ...w, course: 0.6 });
      lash(b, at(0, high * 0.63, -0.02), 0.06);
    }
  } else if (kind === 'pales') {
    for (const [j, y] of [
      [0, 0.28],
      [1, 0.78],
    ])
      rail(b, p, q, y0, y1, high * y, high * y + 0.05 * (h(10 + j) - 0.5), h, 40 + j * 6, 0.034);
    const n = round(L / 0.21),
      o = b,
      lost = luck < bad ? floor(h(2) * n) : -9;
    for (let i = 0; i < n; i++) {
      if (i === lost && h(3) < 0.5) continue;
      const u = hash(whole(h(4)), i, 1405),
        v = hash(whole(h(4)), i, 1406),
        e = at((i + 0.5) / n, 0.05 + 0.05 * v, -0.055),
        newer = i === lost || i === lost + 1;
      o.block(e[0], e[1], e[2], 0.13 + 0.035 * u, high * (0.93 + 0.13 * v) - (newer ? 0.09 : 0), 0.026, {
        ...w,
        yaw,
        roll: 0.07 * (u - 0.5) * (1 + worn) + (i === lost ? 0.1 : 0),
        tx: v < 0.5 ? 0.55 : 0.95,
        dx: 0.03 * (u - 0.5),
        seed: v,
        course: newer ? 0.8 : 0,
      });
    }
  } else {
    // stones out of the field, laid without mortar: big ones below, flat ones on edge along the top
    const n = max(2, round(L / 0.62)),
      low = luck < bad ? h(2) : -9;
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < n + j; i++) {
        const u = hash(whole(h(4)), i + j * 20, 1405),
          v = hash(whole(h(4)), i + j * 20, 1406),
          t = clamp((i + 0.5 - j * 0.5) / n, 0.04, 0.96),
          fell = j && abs(t - low) < 0.2,
          e = fell ? at(t, 0, 0.55 + 0.4 * u) : at(t, j * high * 0.38, 0.05 * (u - 0.5));
        b.block(
          e[0],
          (fell ? g(e[0], e[2]) : e[1]) - (j && !fell ? 0.03 : 0.22),
          e[2],
          (L / n) * (0.98 + 0.24 * u),
          fell ? 0.34 : high * (0.4 + 0.1 * v) + (j ? 0 : 0.2),
          0.46 - 0.08 * j + 0.08 * v,
          {
            mat: STONE,
            ...no,
            course: stone,
            yaw: yaw + 0.16 * (v - 0.5) + (fell ? 2 * u : 0),
            tx: 0.88,
            tz: 0.82,
            seed: u,
          },
        );
      }
    for (let i = 0; i < n * 1.6; i++) {
      const u = hash(whole(h(5)), i, 1407),
        t = (i + 0.5) / (n * 1.6);
      if (abs(t - low) < 0.24 || u < 0.08) continue;
      const e = at(t, high * 0.74, 0.04 * (u - 0.5));
      b.block(e[0], e[1], e[2], (L / n) * 0.6 + 0.12 * u, high * (0.13 + 0.08 * u), 0.36, {
        mat: STONE,
        ...no,
        course: stone,
        yaw,
        roll: 0.14 * (u - 0.5),
        tx: 0.8,
        tz: 0.75,
        seed: u,
      });
    }
  }
}

// A stack of hay or sheaves on (x, y, z), R across the foot: trodden round by whoever built it, and never quite under its own middle.
export function rick(b, x, y, z, R = 1.5, H = 2.1, seed = 0.5) {
  const h = of(seed),
    o = put(b, x, y, z, h(1) * 6.283),
    dx = 0.14 * R * (h(2) - 0.5),
    dz = 0.14 * R * (h(3) - 0.5),
    m = { mat: STRAW, course: 1, seed: h(4) };
  // how far up and how far out: a little to the shoulder, where it hangs over what the beasts have pulled at, then in to a point, and lumpy all over
  const rounds = [
      [-0.15 / H, 0.92],
      [0.14, 0.94],
      [0.38, 1.05 + 0.06 * h(5)],
      [0.6, 1.08],
      [0.78, 0.78 + 0.08 * h(6)],
      [0.92, 0.4],
      [1, 0.07],
    ],
    N = 12,
    lump = (i, j) => 1 + 0.13 * (h(40 + ((i + N) % N) + N * j) - 0.5) + 0.07 * sin(2 * ((i / N) * 6.2832) + 6 * h(7)); // prettier-ignore
  o.loft(
    rounds.map(([t, r], j) =>
      Array.from({ length: N }, (_, i) => {
        const a = (i / N) * 6.2832,
          k = r * R * 0.6 * lump(i, j),
          up = max(0, t);
        return [cos(a) * k + dx * 2.2 * up, H * (t + (t > 0.1 && t < 0.95 ? 0.05 * (h(140 + i + N * j) - 0.5) : 0)), sin(a) * k + dz * 2.2 * up]; // prettier-ignore
      }),
    ),
    m,
  );
  // wisps that were never combed down, and what fell round it
  for (let i = 0; i < 14; i++) {
    const a = h(240 + i) * 6.2832,
      t = 0.12 + 0.6 * h(260 + i),
      r = R * 0.6 * (t < 0.6 ? 1.02 : 0.88),
      e = r + 0.05 + 0.07 * h(280 + i);
    stick(o, [cos(a) * r, H * t, sin(a) * r], [cos(a + 0.2 * (h(300 + i) - 0.5)) * e, H * t - 0.08 - 0.12 * h(320 + i), sin(a) * e], 0.008, { ...m, ...no }); // prettier-ignore
  }
  const wide = R * 0.5;
  o.solidOnly(
    [-0.15, H * 0.8].flatMap(y => [
      [-wide, y, -wide],
      [wide, y, -wide],
      [wide, y, wide],
      [-wide, y, wide],
    ]),
  );
  stick(o, [dx * 1.6, H * 0.9, dz * 1.6], [dx * 2.4, H * 1.17, dz * 2], 0.022, w);
  if (h(8) < 0.35) stick(o, [R * 0.95, -0.1, 0.1], [R * 0.45, H * 0.62, 0], 0.035, w); // it had begun to lean
}

// ------------------------------------------------------------------ doors and shutters, front to -z, standing on y 0
// A door of planks somebody sawed by eye. d: how far the frame stands out from the wall behind it.
export function door(
  b,
  x,
  z,
  { W = 0.92, H = 1.72, seed = 0.5, years = 0.5, means = 0.4, dye = null, plain = false } = {},
) {
  const h = of(seed),
    n = plain ? 3 : 4 + floor(h(1) * 2),
    bad = h(2) < 0.7 * years * (1.1 - means);
  for (let i = 0; i < n; i++)
    b.block(
      x - W / 2 + ((i + 0.5) * W) / n,
      0.02 + 0.05 * h(10 + i) * (0.4 + years),
      z,
      W / n - 0.012,
      H - 0.05 - 0.05 * h(20 + i),
      0.07 + 0.014 * h(30 + i),
      {
        ...w,
        seed: h(40 + i),
        course: bad && i === floor(h(3) * n) ? 0.75 : 0,
        roll: 0.012 * (h(50 + i) - 0.5),
      },
    );
  if (dye !== null) b.block(x, 0.05, z - 0.012, W * 0.94, H * 0.93, 0.07, rag(dye));
  for (const y of [0.28, 1.3]) {
    b.block(x + 0.01, y + 0.05 * (h(y > 1 ? 4 : 5) - 0.5), z - 0.05, W * 0.9, 0.1, 0.035, {
      ...w,
      seed: h(6),
      roll: 0.05 * (h(7) - 0.5),
    });
    if (!plain) b.block(x - W * 0.28, y + 0.03, z - 0.075, W * 0.42, 0.035, 0.012, { ...I, tx: 0.9 });
  }
  if (bad && h(8) < 0.6)
    board(b, x + 0.05, 0.62 + 0.3 * h(9), z - 0.055, W * 0.8, 0.35 * (h(11) - 0.5), h(12));
  b.block(x + W * 0.33, 0.82, z - 0.075, 0.035, 0.16, 0.04, h(13) < 0.5 ? I : { ...w, course: 0.3 });
  // posts and lintel, neither quite the same as the other
  b.block(x - W / 2 - 0.07, -0.05, z, 0.15, H + 0.12, 0.17, { ...w, tx: 0.86 });
  b.block(x + W / 2 + 0.07, -0.05, z, 0.13, H + 0.1, 0.17, { ...w, tx: 1.05 });
  b.block(x + 0.04 * (h(14) - 0.5), H + 0.02, z - 0.02, W + 0.46 + 0.2 * h(15), 0.17, 0.22, {
    ...w,
    roll: 0.05 * (h(16) - 0.5),
    tx: 0.94,
  });
}
// Something to hang either side of a window: one shutter open, one that has slipped, or one that is gone and boarded over.
export function shutters(
  b,
  x,
  y,
  z,
  { s = 0.44, seed = 0.5, years = 0.5, means = 0.4, dye = null, plain = false } = {},
) {
  const h = of(seed);
  for (const e of [-1, 1]) {
    const k = h(e + 2),
      slipped = k < 0.35 * years * (1.2 - means);
    if (k > 0.97 - 0.25 * (1 - means)) continue;
    const X = x + e * (s * 0.8 + 0.02),
      roll = slipped ? e * 0.16 : 0.02 * (k - 0.5);
    for (const u of plain ? [0] : [-0.25, 0.25])
      b.block(
        X + u * s * 0.6,
        y - 0.03 - (slipped ? 0.05 : 0),
        z - 0.02,
        s * (plain ? 0.58 : 0.29),
        s + 0.08,
        0.03,
        {
          ...(dye === null ? w : rag(dye)),
          roll,
          seed: h(e + 6 + u),
        },
      );
    if (!plain) b.block(X, y + s * 0.5, z - 0.045, s * 0.55, 0.05, 0.02, { ...w, roll: roll + 0.06 * e });
  }
}

// ------------------------------------------------------------------ things nobody needed to make
// Each hangs from, or stands at, the origin; what it hangs on looks to -z.
const flower = (b, x, y, z, dye) => {
  stick(b, [x * 0.6, y - 0.16, z * 0.6], [x, y, z], 0.006, { mat: EARTH, ...no });
  b.block(x, y - 0.02, z, 0.055, 0.045, 0.055, { ...rag(dye), yaw: x * 9, tx: 1.3, tz: 1.3 });
};
export const TRINKETS = {
  // over a door
  horseshoe(b) {
    for (let i = 0; i < 7; i++) {
      const a = -0.6 + (i / 7) * 4.35,
        c = a + 0.63;
      stick(b, [cos(a) * 0.075, -sin(a) * 0.085, -0.015], [cos(c) * 0.075, -sin(c) * 0.085, -0.015], 0.013, {
        ...I,
        thin: 1,
      });
    }
  },
  wreath(b, h) {
    for (let i = 0; i < 9; i++) {
      const a = i * 0.698,
        c = a + 0.8;
      stick(b, [cos(a) * 0.15, sin(a) * 0.15, -0.03], [cos(c) * 0.16, sin(c) * 0.16, -0.035], 0.026, {
        ...(i % 3 ? { mat: EARTH, ...no } : T),
        thin: 0.8,
      });
      if (i % 3 === 0)
        b.block(cos(a) * 0.15, sin(a) * 0.15 - 0.02, -0.075, 0.05, 0.05, 0.04, rag(h(3) < 0.5 ? 3 : 0));
    }
  },
  horns(b) {
    antlers(b, 0, 0, 0.02);
  },
  // from the eaves
  herbs(b, h) {
    stick(b, [-0.34, 0, 0], [0.34, 0.01, 0], 0.01, T);
    for (let i = 0; i < 4; i++) {
      const x = -0.27 + i * 0.18,
        l = 0.2 + 0.1 * h(i);
      b.block(x, -l, 0, 0.12, l, 0.08, {
        mat: i % 2 ? EARTH : STRAW,
        ...no,
        tx: 0.25,
        tz: 0.3,
        seed: h(i + 5),
      });
    }
  },
  onions(b, h) {
    stick(b, [0, 0, 0], [0.01, -0.62, 0], 0.008, T);
    for (let i = 0; i < 8; i++)
      b.block(0.05 * cos(i * 2.4), -0.6 + i * 0.065, 0.045 * sin(i * 2.4), 0.075, 0.07, 0.075, {
        ...rag(i % 3 ? 14 : 0),
        tx: 0.5,
        tz: 0.5,
        yaw: i,
        seed: h(i),
      });
  },
  // bones, shells and bits of iron that knock together in the wind
  chime(b, h) {
    stick(b, [-0.13, -0.12, 0], [0.13, -0.11, 0.01], 0.009);
    stick(b, [0, 0, 0], [0, -0.12, 0], 0.004, T);
    for (let i = 0; i < 5; i++) {
      const x = -0.11 + i * 0.055,
        l = 0.12 + 0.13 * h(i);
      stick(b, [x, -0.12, 0], [x, -0.12 - l, 0], 0.003, T);
      b.block(
        x,
        -0.22 - l,
        0,
        0.022,
        0.1,
        0.018,
        i % 3 === 1 ? I : { mat: DAUB, ...no, seed: h(i + 9), course: 0.8 },
      );
    }
  },
  rags(b, h) {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const x = -0.75 + (i * 1.5) / (n - 1),
        y = -0.12 * (1 - ((x / 0.75) * x) / 0.75);
      if (i) stick(b, [x - 0.25, -0.12 * (1 - ((x - 0.25) / 0.75) ** 2), 0], [x, y, 0], 0.005, T);
      b.block(x, y - 0.15, 0, 0.1, 0.15, 0.008, { ...rag(floor(h(i) * 13)), roll: 0.2 * (h(i + 9) - 0.5) });
    }
  },
  // against the foot of a wall, standing on the ground
  pots(b, h) {
    for (let i = 0; i < 3; i++) {
      const x = -0.3 + i * 0.3,
        r = 0.09 + 0.04 * h(i),
        o = { ...rag(9), seed: h(i + 3) };
      b.block(x, 0, -0.16, r * 1.5, 0.17, r * 1.5, { ...o, tx: 1.3, tz: 1.3, yaw: h(i + 6) });
      if (i === 1 && h(9) < 0.5) b.block(x + 0.06, 0.13, -0.2, r * 1.2, 0.05, r * 1.1, { ...o, roll: 0.3 }); // chipped
      for (let j = 0; j < 3; j++)
        flower(
          b,
          x + 0.07 * cos(j * 2.1 + i),
          0.36 + 0.07 * h(i * 3 + j + 12),
          -0.16 + 0.07 * sin(j * 2.1 + i),
          [3, 0, 5, 7][floor(h(20 + i) * 4)],
        );
    }
  },
  // the best stones a child found, in a row
  stones(b, h) {
    for (let i = 0; i < 7; i++)
      b.block(
        -0.45 + i * 0.15 + 0.03 * h(i),
        -0.02,
        -0.14 - 0.04 * h(i + 8),
        0.1,
        0.05 + 0.05 * h(i + 16),
        0.09,
        {
          mat: i % 3 === 1 ? DAUB : STONE,
          course: i % 3 === 1 ? 0.8 : -1,
          ...no,
          yaw: i,
          tx: 0.7,
          tz: 0.7,
          seed: h(i + 24),
        },
      );
  },
  // a horse on wheels, one of them lost
  toy(b) {
    const o = put(b, 0, 0, -0.35, 0.7);
    o.block(0, 0.05, 0, 0.09, 0.02, 0.26, w);
    for (const [x, z] of [[-0.055, -0.09], [0.055, -0.09], [0.055, 0.09]]) o.block(x, 0, z, 0.015, 0.075, 0.075, w); // prettier-ignore
    for (const z of [-0.075, 0.075]) o.block(0, 0.07, z, 0.05, 0.08, 0.03, w);
    o.block(0, 0.14, 0, 0.07, 0.07, 0.21, { ...w, course: 0.4 });
    o.block(0, 0.18, -0.09, 0.045, 0.12, 0.06, { ...w, course: 0.4, pitch: -0.4 });
    o.block(0, 0.27, -0.16, 0.045, 0.05, 0.1, { ...w, course: 0.4 });
    stick(o, [0, 0.06, -0.12], [0.1, 0.01, -0.5], 0.005, T);
  },
  // on a ridge or on a post: a bird cut out of a board, that turns with the wind when it feels like it
  bird(b, h) {
    const o = put(b, 0, 0, 0, h(1) * 3);
    stick(o, [0, -0.2, 0], [0, 0.4, 0], 0.014, I);
    o.block(0, 0.36, 0, 0.36, 0.13, 0.022, { ...w, tx: 0.7 });
    o.block(-0.2, 0.44, 0, 0.13, 0.11, 0.022, { ...w, tx: 0.7 });
    o.block(-0.29, 0.48, 0, 0.09, 0.03, 0.02, { ...w, tx: 0.6 });
    o.block(0.23, 0.4, 0, 0.2, 0.09, 0.02, { ...w, tx: 1.2, roll: 0.5 });
  },
};
const OVER = ['horseshoe', 'wreath', 'horns'],
  HANG = ['herbs', 'onions', 'chime', 'rags'],
  STAND = ['pots', 'stones', 'toy'];
export const trinket = (b, name, x, y, z, yaw = 0, seed = 0.5) =>
  TRINKETS[name](put(b, x, y, z, yaw), of(seed));
// What this household has beside its door. The front of the house is at z, looking to -z; its door at `at`, H high; its eaves at `eaves`,
// `out` in front of the wall. Hardly anybody has everything, and some have nothing.
export function keepsakes(b, { seed, at, z, H = 1.72, eaves = 1.9, out = 0.4, half = 2.4, busy = 0.6 }) {
  const h = of(seed),
    side = at > 0 ? -1 : 1,
    pick = (l, q) => l[floor(h(q) * l.length)];
  if (h(1) < busy * 0.75) trinket(b, pick(OVER, 2), at, H + 0.13, z - 0.15, 0, h(3));
  if (h(4) < busy * 0.8)
    trinket(b, pick(HANG, 5), clamp(at + side * 1.5, -half + 0.6, half - 0.6), eaves, z - out, 0, h(6));
  if (h(7) < busy)
    trinket(
      b,
      pick(STAND, 8),
      clamp(at + side * (1.05 + 0.4 * h(9)), -half + 0.4, half - 0.4),
      0,
      z - 0.05,
      0,
      h(10),
    );
}

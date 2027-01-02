// The roof over whoever sells in the open, and the pots they sell. Everybody puts a roof up again every market day, or leaves it until it falls in, so it is
// poles first, tied where they cross, and over them cloth that hangs between one pole and the next, or boards laid like tiles.
//   awning(b, f, k, { x0, x1, z0, z1, y0, y1, dyes, drop, kind })   drop: how far the cloth hangs down in front; z0 the low side at y0, z1 the high side at y1; kind: 'cloth' or 'boards'.
//     b: what is seen from afar, f: the small things, and f.close, if there is one, the smallest. It stands on no posts of its own: posts(…) gives where they go.
//   cloth, hanging, cheese, shoe, fish: what others sell (below)
//   pot(b, k, { form, plain })   on y 0: 'jug', 'crock', 'bowls', 'cook', 'beaker', 'pan'; plain: with fewer sides, where there are many
import { hash } from './random.js';
import { DAUB, WOOD, BURNT } from './stuff.js';
import { stick, rag } from './goods.js';

const { PI, cos, sin, abs, min, max, round, floor } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  q = (k, i) => hash(floor(k * 7919) + i * 3, i, 2941);

export function awning(
  b,
  f,
  k,
  { x0, x1, z0, z1, y0, y1, dyes = [5, 9], drop = 0.17, kind = q(k, 1) < 0.68 ? 'cloth' : 'boards' } = {},
) {
  const c = f.close ?? f,
    W = x1 - x0,
    D = z1 - z0,
    n = max(2, round(W / 0.75)), // rafters, less one
    way = z1 > z0 ? 1 : -1,
    Y = v => y0 + (y1 - y0) * v, // v: 0 at the low side, 1 at the high one
    at = (u, v, up = 0) => [x0 + u * W, Y(v) + up, z0 + v * D];
  // two long poles and what lies across them, each as crooked as it grew and longer than it need be
  for (const v of [0.06, 0.94]) {
    const e = (0.06 + 0.1 * q(k, 2 + v * 9)) / W;
    stick(b, at(-e, v, -0.075), at(1 + e, v, -0.075 + 0.03 * (q(k, 3 + v * 9) - 0.5)), 0.034, w);
  }
  for (let i = 0; i <= n; i++) {
    const t = (e, j) => (i + e * (q(k, 20 + i * 4 + j) - 0.5)) / n,
      e = 0.03 + 0.05 * q(k, 21 + i * 4);
    stick(f, at(t(0.1, 0), -e, -0.028), at(t(0.1, 2), 1.02, -0.028), 0.026, { ...w, seed: q(k, 22 + i * 4) });
    for (const v of i % n ? [0.06] : [0.06, 0.94]) c.block(...at(i / n, v, -0.105), 0.07, 0.085, 0.078, { ...w, course: 0.85, seed: 0.4, yaw: 0.2 * i }); // prettier-ignore
  }
  if (kind === 'boards') {
    // from the low side up, each row over the one below it, no two boards as long or as old; one has slipped
    const rows = max(3, round(abs(D) / 0.32)),
      deep = (abs(D) / rows) * 1.28,
      pitch = -Math.atan2(y1 - y0, abs(D)) * way;
    for (let j = 0; j < rows; j++)
      for (let x = -0.14, i = 0; x < W + 0.05 && i < 6; i++) {
        const Q = m => q(k, 200 + j * 40 + i * 6 + m),
          l = min(W + 0.16 - x, 0.9 + 1.3 * Q(0)),
          slid = Q(1) < 0.08 ? 0.09 : 0,
          v = (j + 0.5) / rows - slid / abs(D);
        if (l > 0.12)
          b.block(x0 + x + l / 2, Y(v) + 0.006 + 0.022 * (i % 2), z0 + v * D, l - 0.012, 0.026, deep * (0.94 + 0.12 * Q(2)), { ...w, pitch: pitch * (1 - 0.035 / 0.2 / rows), roll: 0.012 * (Q(3) - 0.5), yaw: 0.02 * (Q(4) - 0.5), seed: Q(5), course: 0.5 * Q(2) }); // prettier-ignore
        x += l;
      }
    // laths that hold them down, and a stone on it where the wind has been
    for (const u of [0.14, 0.86]) stick(b, at(u, 0.0, 0.06), at(u + 0.02, 1, 0.065), 0.022, w);
    c.block(...at(0.3 + 0.4 * q(k, 9), 0.5, 0.055), 0.2, 0.11, 0.16, { mat: 0, ...no, tx: 0.7, tz: 0.7, yaw: 1 + k, pitch }); // prettier-ignore
    return;
  }
  // cloth: breadths sewn side by side, hanging between the rafters, pulled tight where it is tied
  const m = max(2, round(W / 0.72)),
    two = dyes[0] !== dyes[1] && q(k, 4) < 0.75,
    lax = 0.05 + 0.05 * q(k, 5),
    sag = (u, v) => {
      const t = (u * n) % 1;
      return (
        -lax * (1 - (2 * t - 1) ** 2) * (0.35 + 0.65 * sin(PI * min(1, max(0, v)))) +
        0.012 * sin(u * 23 + k * 50) * sin(v * 7 + k * 31)
      );
    };
  for (let i = 0; i < m; i++) {
    const o = rag(dyes[two && i % 2 ? 1 : 0], { seed: q(k, 50 + i) }),
      u = s => (i + s) / m;
    b.sheet((s, t) => at(u(s), t * 1.03, sag(u(s), t)), 3, 3, { ...o, w: W / m, h: abs(D) });
    // what hangs down in front, cut round, and moved a little by the wind when it was last seen to
    const low = drop * (1 + 0.3 * q(k, 6));
    b.sheet((s, t) => { const p = at(u(s), 0, sag(u(s), 0)); return [p[0], p[1] - low * t * (0.55 + 0.45 * sin(PI * s)), p[2] - way * (0.03 * sin(t * 2) + 0.018 * sin(s * 9 + i * 2) * t)]; }, 3, 1, { ...o, w: W / m, h: low }); // prettier-ignore
  }
  // a patch of something else, and the cords at its corners
  if (q(k, 7) < 0.7) {
    const [u, v] = [0.15 + 0.6 * q(k, 8), 0.3 + 0.4 * q(k, 10)];
    c.sheet((s, t) => at(u + (s * 0.34) / W, v + (t * 0.3) / abs(D), sag(u + (s * 0.34) / W, v + (t * 0.3) / abs(D)) + 0.008), 2, 2, { ...rag(14), seed: 0.7, w: 0.34, h: 0.3 }); // prettier-ignore
  }
  for (const u of [0, 1]) stick(c, at(u, 0.0, -0.01), at(u + (u ? 0.05 : -0.05) / W, 0.05, -0.34), 0.005, { ...w, course: 0.85 }); // prettier-ignore
}

// ------------------------------------------------------------------ pots
// How wide at which height, from the foot up; the last ones go back down inside it.
const SHAPES = {
  jug: { h: 0.31, r: 0.105, p: [[0.62, 0], [0.9, 0.16], [1, 0.36], [0.86, 0.56], [0.56, 0.74], [0.5, 0.86], [0.62, 1], [0.5, 0.97], [0.42, 0.8]] }, // prettier-ignore
  crock: { h: 0.27, r: 0.12, p: [[0.72, 0], [0.96, 0.2], [1, 0.5], [0.92, 0.8], [0.8, 0.9], [0.9, 1], [0.76, 0.98], [0.76, 0.84]] }, // prettier-ignore
  cook: { h: 0.19, r: 0.13, p: [[0.3, 0.1], [0.78, 0.2], [1, 0.48], [0.9, 0.76], [0.72, 0.88], [0.86, 1], [0.7, 0.98], [0.64, 0.86]] }, // prettier-ignore
  beaker: {
    h: 0.12,
    r: 0.045,
    p: [
      [0.8, 0],
      [0.86, 0.3],
      [0.8, 0.6],
      [1, 1],
      [0.84, 0.98],
      [0.66, 0.5],
    ],
  },
  bowl: { h: 0.085, r: 0.15, p: [[0.42, 0], [0.5, 0.1], [0.82, 0.55], [1, 1], [0.92, 0.98], [0.6, 0.45], [0.02, 0.3]] }, // prettier-ignore
  pan: {
    h: 0.1,
    r: 0.2,
    p: [
      [0.68, 0],
      [0.8, 0.3],
      [0.9, 0.8],
      [1, 1],
      [0.9, 0.98],
      [0.76, 0.25],
      [0.02, 0.2],
    ],
  },
};
export const POTS = ['jug', 'crock', 'bowls', 'cook', 'beaker', 'pan'];
export function pot(b, k, { form = POTS[floor(q(k, 1) * 5.99)], plain = false, size = 1 } = {}) {
  const ware = [1, 1, 2, 3][floor(4 * q(k, 2))], // red, red, glazed green, grey
    n = plain ? 9 : 14,
    turn = (name, y, s, seed) => {
      const { h, r, p } = SHAPES[name],
        H = h * s * size * (0.94 + 0.12 * q(seed, 3)),
        R = r * s * size,
        lean = 0.012 * (q(seed, 4) - 0.5);
      b.loft(
        p.map(([a, t]) =>
          Array.from({ length: n }, (_, i) => {
            const g = (i / n) * 2 * PI,
              k =
                name === 'jug' && t > 0.84
                  ? 1 + 0.55 * (t - 0.84) * 6 * Math.exp(-(((i / n - 0.5) * 7) ** 2))
                  : 1; // its lip, pinched out while it was wet
            return [-cos(g) * a * k * R + lean * t, y + t * H, -sin(g) * a * R];
          }),
        ),
        { mat: DAUB, course: ware, seed: q(seed, 5), thrown: true },
      );
      return [R, H];
    };
  if (form === 'bowls') {
    // one in the other, as they come out of the kiln
    for (let i = 0, y = 0; i < 2 + floor(3 * q(k, 6)); i++, y += 0.03 * size)
      turn('bowl', y, 1 - 0.03 * i, k + i * 0.01);
    return;
  }
  const [R, H] = turn(form, 0, 0.88 + 0.3 * q(k, 7), k),
    clay = { mat: DAUB, course: ware === 2 ? 2.4 : ware, seed: q(k, 5), caps: 0 },
    a = q(k, 8) * 2 * PI,
    strap = (a, [r0, y0], [r1, y1], out, t) => {
      const P = Array.from({ length: 5 }, (_, i) => {
        const s = i / 4,
          r = r0 + (r1 - r0) * s + out * sin(PI * (s * 0.85 + 0.12));
        return [cos(a) * r * R, (y0 + (y1 - y0) * s) * H, sin(a) * r * R];
      });
      for (let i = 1; i < 5; i++) b.round(P[i - 1], P[i], t, t, clay, 5);
    };
  if (form === 'jug') {
    strap(PI, [0.5, 0.9], [0.92, 0.45], 0.5, 0.011 * size);
  } else if (form === 'crock') {
    for (const e of [0, PI]) strap(a + e, [0.9, 0.84], [0.96, 0.62], 0.2, 0.01 * size);
    if (q(k, 9) < 0.6) {
      b.round([0, H * 0.985, 0], [0, H * 1.03, 0], R * 0.94, R * 0.8, { ...w, caps: 2, seed: q(k, 10) }, n);
      b.block(0, H * 1.02, 0, 0.035, 0.03, 0.08, { ...w, yaw: a });
    }
  } else if (form === 'cook') {
    // it stands in the fire on three feet, and is black from it underneath
    for (let i = 0; i < 3; i++) {
      const g = a + (i * 2 * PI) / 3;
      b.round([cos(g) * R * 0.6, H * 0.24, sin(g) * R * 0.6], [cos(g) * R * 0.78, 0, sin(g) * R * 0.78], 0.016 * size, 0.011 * size, clay, 5); // prettier-ignore
    }
    for (const e of [0.4, PI + 0.4]) strap(a + e, [0.8, 0.97], [0.94, 0.66], 0.26, 0.009 * size);
    b.round([0, H * 0.84, 0], [0, H * 0.86, 0], R * 0.66, R * 0.66, { mat: BURNT, ...no, caps: 2 }, 8);
  }
}

// ------------------------------------------------------------------ what else lies on a stall, each on y 0, its front to -z
// A piece of cloth for sale: rolled, with its end hanging loose, or folded, one fold on the other. long: along z.
export function cloth(b, k, dye, { rolled = q(k, 1) < 0.5, long = 0.5, wide = 0.28 } = {}) {
  const o = rag(dye, { seed: q(k, 2) }),
    h = long / 2;
  if (rolled) {
    const r = 0.065 + 0.025 * q(k, 3);
    b.round([0, r, -h], [0, r, h], r, r * 0.97, { ...o, caps: 3 }, 10);
    b.sheet((s, t) => [r * 0.2 + t * wide * 0.75, r * 2 * (1 - t) ** 2 + 0.006, (s - 0.5) * long * (1 - 0.03 * t)], 1, 4, { ...o, w: long, h: wide * 0.8 }); // prettier-ignore
    return;
  }
  for (let j = 0, n = 2 + floor(3 * q(k, 4)); j < n; j++) {
    const t = 0.022 + 0.008 * q(k, 10 + j),
      y = j * 0.056 + t,
      x = 0.02 * (q(k, 20 + j) - 0.5),
      z = 0.03 * (q(k, 30 + j) - 0.5),
      a = { ...o, seed: q(k, 40 + j) };
    // round where it is folded, in front and at one side, and two edges at the back
    b.block(x, y - t, z + t / 2, wide - 2 * t, 2 * t, long - t, a);
    b.round([x - wide / 2 + t, y, z - h + t], [x - wide / 2 + t, y, z + h], t, t, { ...a, caps: 3 }, 6);
    b.round([x + wide / 2 - t, y, z - h + t], [x + wide / 2 - t, y, z + h], t, t, { ...a, caps: 3 }, 6);
    b.round([x - wide / 2 + t, y, z - h + t], [x + wide / 2 - t, y, z - h + t], t, t, { ...a, caps: 0 }, 6);
  }
}
// One that hangs from a pole, w wide and h long, from y 0 down, in the folds it falls in.
export function hanging(b, k, dye, w, h) {
  const f = (s, t) => 0.028 * sin(s * 13 + k * 40) * (0.35 + 0.65 * t) + 0.014 * sin(s * 29 + k * 90) * t;
  b.sheet((s, t) => [(s - 0.5) * w * (1 - 0.06 * t), -h * t - 0.015 * sin(s * 6 + k * 20) * t, f(s, t)], 9, 4, { ...rag(dye), seed: q(k, 1), w, h }); // prettier-ignore
}
// A cheese, r wide: low, bulging, with a cloth rind; some have been cut into.
export function cheese(b, k, r = 0.17) {
  const H = 0.1 + 0.05 * q(k, 1),
    cut = q(k, 2) < 0.35 ? 0.9 : 0,
    n = 14,
    from = 6.28 * q(k, 3),
    o = { ...rag([5, 14, 0][floor(3 * q(k, 4))]), seed: q(k, 5) },
    ring = (t, a) => Array.from({ length: n }, (_, i) => { const g = from + (i / (n - 1)) * (2 * PI - cut); return i === n - 1 && cut ? [0, t * H, 0] : [cos(g) * r * a, t * H, sin(g) * r * a]; }); // prettier-ignore
  b.loft([[0, 0.93], [0.3, 1], [0.7, 1], [0.95, 0.93], [1, 0.84], [1, 0]].map(([t, a]) => ring(t, a)), o); // prettier-ignore
}
// A shoe, its toe to -z; side: -1 or 1. Turned inside out after sewing, as they were: soft, low, with no heel.
export function shoe(b, k, side = 1, mat = { mat: WOOD }) {
  const L = 0.25 + 0.03 * q(k, 1),
    wide = z => 0.027 + 0.02 * sin(PI * min(1, max(0, (z + 0.12) * 0.72))) ** 2,
    ring = (y, k) => Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * PI, t = (1 - sin(a)) / 2; return [cos(a) * (wide(t) + 0.016) * k + side * 0.016 * (t - 0.5), y * (1 - 0.42 * t), (0.5 - t) * L * (0.9 + 0.1 * k)]; }); // prettier-ignore
  b.loft([ring(0, 0.94), ring(0.02, 1.02), ring(0.05, 0.94), ring(0.085, 0.66)], {
    ...no,
    ...mat,
    seed: q(k, 2),
  });
  // the dark of the opening, over the back half
  b.round(
    [side * 0.004, 0.066, L * 0.17],
    [side * 0.004, 0.078, L * 0.17],
    0.027,
    0.03,
    { mat: BURNT, caps: 2 },
    8,
  );
}
// A fish lying on its side, its head to -z.
export function fish(b, k, mat) {
  const L = 0.34 + 0.14 * q(k, 1),
    o = { ...mat, seed: q(k, 2) },
    bend = 0.05 * (q(k, 3) - 0.5),
    at = t => bend * sin(PI * t) * 2,
    ring = (t, w, h) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * PI; return [at(t) + cos(a) * w, h + sin(a) * h, (t - 0.5) * L]; }); // prettier-ignore
  b.loft([ring(0, 0.006, 0.006), ring(0.1, 0.026, 0.016), ring(0.3, 0.042, 0.023), ring(0.6, 0.032, 0.018), ring(0.86, 0.011, 0.008), ring(0.9, 0.01, 0.007)], o); // prettier-ignore
  b.sheet((s, t) => [at(0.9) + (s - 0.5) * (0.018 + 0.085 * t), 0.01 + 0.006 * s, (0.39 + 0.13 * t - 0.05 * t * (1 - abs(2 * s - 1))) * L], 2, 1, { ...o, w: 0.09, h: 0.06 }); // prettier-ignore
}
// What grows in a pot, r wide and h high above y 0: herbs, as leaves that stand out every way.
export function herbs(b, k, r, h, dye) {
  const n = 34;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n,
      a = i * 2.4 + k * 9,
      out = Math.sqrt(u) * r * (0.7 + 0.5 * q(k, 10 + i)),
      y = h * (1 - 0.75 * u) * (0.8 + 0.35 * q(k, 50 + i)),
      l = 0.07 + 0.05 * q(k, 90 + i),
      [c, s] = [cos(a), sin(a)],
      up = 0.9 - 1.1 * u;
    b.sheet((e, t) => [c * (out * 0.55 + l * t * 1.1) - s * (e - 0.5) * l * 0.75 * sin(PI * (0.15 + 0.8 * t)), y + up * l * t - 0.03 * t * t, s * (out * 0.55 + l * t * 1.1) + c * (e - 0.5) * l * 0.75 * sin(PI * (0.15 + 0.8 * t))], 1, 2, { ...rag(dye), seed: q(k, 130 + i), w: l, h: l }); // prettier-ignore
  }
  for (let i = 0; i < 5; i++)
    stick(b, [0, -0.06, 0], [cos(i * 1.3) * r * 0.5, h * 0.7, sin(i * 1.3) * r * 0.5], 0.006, w);
}

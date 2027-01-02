// Everyday things, built with a Mason in the stuff of homes.js: what people use, drop, lose and leave lying, and the few plain buildings
// of those who live by themselves. None of it is worth anything. It is there because somebody was.
import { hash } from './random.js';
import { STONE, DAUB, WOOD, BURNT, GLOW, STRAW, IRON, EARTH } from './stuff.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  W = { mat: WOOD },
  S = { mat: STONE, course: -1 },
  s = { ...S, ...no },
  I = { mat: IRON, ...no },
  T = { mat: STRAW, ...no },
  E = { mat: EARTH, ...no },
  B = { mat: DAUB, ...no };
export const rag = (dye, o) => ({ mat: 10 + dye, glyph: -1, ...no, ...o });
// The same Mason with everything moved to (x, y, z) and turned. Goods can then be put down anywhere in something larger.
export function put(b, x, y, z, yaw = 0) {
  let near;
  const c = Math.cos(yaw),
    n = Math.sin(yaw),
    P = (u, v, t) => [x + u * c + t * n, y + v, z - u * n + t * c],
    o = {
      // the same place in what is only drawn close by, where whoever builds keeps that apart
      get close() {
        return b.close && (near ??= put(b.close, x, y, z, yaw));
      },
      block(u, v, t, a, h, d, m = {}) {
        b.block(...P(u, v, t), a, h, d, { ...m, yaw: yaw + (m.yaw ?? 0) });
        return o;
      },
      box(u0, u1, v0, v1, t0, t1, m) {
        return o.block((u0 + u1) / 2, v0, (t0 + t1) / 2, u1 - u0, v1 - v0, t1 - t0, m);
      },
      hex(q, m) {
        b.hex(
          q.map(p => P(...p)),
          m,
        );
        return o;
      },
      flat(q, m) {
        b.flat(
          q.map(p => P(...p)),
          m,
        );
        return o;
      },
      solidOnly(q, m) {
        b.solidOnly(
          q.map(p => P(...p)),
          m,
        );
        return o;
      },
      cover(q) {
        b.cover?.(q.map(p => P(...p)));
        return o;
      },
      loft(rows, m) {
        b.loft(
          rows.map(r => r.map(p => P(...p))),
          m,
        );
        return o;
      },
      sheet(at, nu, nv, m) {
        b.sheet((s, t) => P(...at(s, t)), nu, nv, m);
        return o;
      },
      // something from forms.js
      skin(g) {
        const { position: p, normal: m } = g.attributes;
        for (let i = 0; i < p.count; i++) {
          const [u, t, v, w] = [p.getX(i), p.getZ(i), m.getX(i), m.getZ(i)];
          p.setXYZ(i, x + u * c + t * n, y + p.getY(i), z - u * n + t * c);
          m.setXYZ(i, v * c + w * n, m.getY(i), -v * n + w * c);
        }
        b.skin(g);
        return o;
      },
      round: b.round && ((p, q, r, R, m, k) => (b.round(P(...p), P(...q), r, R, m, k), o)),
      // What is drawn meanwhile is bent by f, which works in this frame (Mason.bend).
      bend(f, draw, slip) {
        const back = ([X, Y, Z]) => [(X - x) * c - (Z - z) * n, Y - y, (X - x) * n + (Z - z) * c];
        b.bend(f && (p => P(...f(back(p)))), () => draw(o), slip);
        return o;
      },
    };
  return o;
}
const put2 = (b, x, z) => put(b, x, 0, z);
// A straight stick from one point to another, r thick.
export function stick(b, p, q, r = 0.03, o = w) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
    l = Math.hypot(...d) || 1,
    flat = Math.hypot(d[0], d[2]) / l,
    u = flat > 0.05 ? [-d[2] / l / flat, 0, d[0] / l / flat] : [1, 0, 0],
    v = [u[1] * d[2] - u[2] * d[1], u[2] * d[0] - u[0] * d[2], u[0] * d[1] - u[1] * d[0]].map(k => k / l);
  const at = (e, a, c, k) => e.map((m, i) => m + (u[i] * a + v[i] * c) * r * k);
  b.hex(
    [
      ...[
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, c]) => at(p, a, c, 1)),
      ...[
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, c]) => at(q, a, c, o.thin ?? 0.8)),
    ],
    o,
  );
  return b;
}

// ------------------------------------------------------------------ single things
// A wagon wheel standing at (x, y, z) and leaning: roll 0 upright, 1.5 flat on its side. gone: which share of it has rotted away.
export function wheel(b, R = 0.5, roll = 0.25, gone = 0) {
  const n = 12,
    C = Math.cos(roll),
    D = Math.sin(roll),
    P = (r, a, x) => {
      const y = Math.cos(a) * r + R,
        z = Math.sin(a) * r;
      return [x * C + y * D, y * C - x * D, z];
    };
  for (let i = 0; i < n * (1 - gone); i++) {
    const a = (i / n) * 6.283 + 2.2,
      c = ((i + 1) / n) * 6.283 + 2.2;
    b.hex(
      [
        P(R * 0.86, a, -0.035),
        P(R * 0.86, c, -0.035),
        P(R * 0.86, c, 0.035),
        P(R * 0.86, a, 0.035),
        P(R, a, -0.035),
        P(R, c, -0.035),
        P(R, c, 0.035),
        P(R, a, 0.035),
      ],
      { ...w, seed: 0.4 },
    );
    if (i % 2 === 0) stick(b, P(0.05, a, 0), P(R * 0.88, a, 0), 0.02);
  }
  for (const a of [0, 0.785])
    b.hex(
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]
        .map(([u, v]) => P(0.085 * Math.SQRT2, Math.atan2(v, u) + a, -0.09))
        .concat(
          [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([u, v]) => P(0.085 * Math.SQRT2, Math.atan2(v, u) + a, 0.09)),
        ),
      w,
    );
}
export const barrel = (b, solid = true) => {
  const m = { ...w, caps: 0, seed: 0.35 };
  b.round([0, 0, 0], [0, 0.42, 0], 0.255, 0.305, m);
  b.round([0, 0.42, 0], [0, 0.84, 0], 0.305, 0.255, { ...m, caps: 2 });
  for (const [y, r] of [[0.13, 0.279], [0.65, 0.286]]) b.round([0, y, 0], [0, y + 0.05, 0], r, r, { ...I, caps: 0 }); // prettier-ignore
  if (solid) b.solidOnly([0, 0.84].flatMap(y => [[-0.27, y, -0.27], [0.27, y, -0.27], [0.27, y, 0.27], [-0.27, y, 0.27]]), WOOD); // prettier-ignore
};
export const bucket = (b, tip) => {
  if (tip) b.round([-0.14, 0.14, 0], [0.13, 0.16, 0], 0.115, 0.145, w);
  else {
    b.round([0, 0, 0], [0, 0.28, 0], 0.12, 0.15, { ...w, caps: 2 });
    stick(b, [-0.14, 0.27, 0], [0, 0.45, 0.02], 0.008, I);
    stick(b, [0.14, 0.27, 0], [0, 0.45, 0.02], 0.008, I);
  }
};
export const basket = b => {
  b.round([0, 0, 0], [0, 0.22, 0], 0.18, 0.24, { ...T, caps: 2 });
  b.round([0, 0.2, 0], [0, 0.25, 0], 0.25, 0.255, { ...T, caps: 0 });
};
// Sacking: course 0.5 on STRAW is woven.
export const sack = (b, dye = 14) => {
  b.round([0, -0.02, 0], [0.01, 0.24, 0], 0.2, 0.215, { ...T, course: 0.5, caps: 0 });
  b.round([0.01, 0.24, 0], [0.02, 0.43, 0], 0.215, 0.05, { ...T, course: 0.5 });
  b.block(0.02, 0.42, 0, 0.1, 0.03, 0.1, rag(dye));
};
export const stool = b => {
  b.block(0, 0.36, 0, 0.38, 0.06, 0.34, w);
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [0, 1],
  ])
    stick(b, [x * 0.17, -0.05, z * 0.14], [x * 0.11, 0.38, z * 0.09], 0.024);
};
export const bench = b => {
  b.block(0, 0.36, 0, 1.5, 0.08, 0.32, w);
  for (const x of [-0.55, 0.55]) b.block(x, -0.1, 0, 0.1, 0.48, 0.26, W);
};
// Blown down and trodden on. thick: how much stouter than twigs, where grass would hide them.
export const twigs = (b, n = 9, r = 0.7, k = 0, thick = 1.25) => {
  for (let i = 0; i < n; i++) {
    const h = q => hash(i, q, 1201 + k),
      a = h(1) * 6.283,
      l = 0.16 + 0.4 * h(2),
      x = (h(3) - 0.5) * 2 * r,
      z = (h(4) - 0.5) * 2 * r,
      c = Math.cos(a) * l,
      d = Math.sin(a) * l;
    stick(b, [x - c, 0.015, z - d], [x + c, 0.03 + 0.05 * h(5), z + d], (0.011 + 0.01 * h(6)) * thick);
    if (h(7) > 0.5)
      stick(b, [x, 0.03, z], [x + d * 0.6 + c * 0.4, 0.08 * thick, z - c * 0.6 + d * 0.4], 0.008 * thick);
  }
};
export const billets = (b, n = 5, r = 0.5, k = 0) => {
  for (let i = 0; i < n; i++) {
    const h = q => hash(i, q, 1211 + k);
    b.block((h(1) - 0.5) * 2 * r, 0, (h(2) - 0.5) * 2 * r, 0.12, 0.11, 0.42, {
      ...w,
      yaw: h(3) * 3.1,
      tx: 0.6,
      seed: h(4),
    });
  }
};
export const chips = (b, n = 12, r = 0.8, k = 0) => {
  for (let i = 0; i < n; i++)
    b.block(
      (hash(i, 1, 1221 + k) - 0.5) * 2 * r,
      -0.01,
      (hash(i, 2, 1221 + k) - 0.5) * 2 * r,
      0.12,
      0.03,
      0.06,
      { ...T, yaw: i },
    );
};
// A row of split logs, stacked to dry against something: L long, H high, with a post at each end.
export function stacked(b, L = 2, H = 0.9) {
  for (let j = 0; j * 0.17 < H; j++)
    for (let i = 0; i * 0.19 < L; i++) {
      const k = hash(i, j, 1231);
      if (j * 0.17 > H - 0.4 && k < 0.35) continue;
      b.block(-L / 2 + 0.1 + i * 0.19 + 0.08 * (j % 2), j * 0.165, 0.05 * (k - 0.5), 0.17, 0.16, 0.44, {
        ...w,
        tx: 0.75,
        seed: k,
      });
    }
  for (const x of [-1, 1]) b.block(x * (L / 2 + 0.08), -0.15, 0, 0.08, H + 0.35, 0.08, w);
  b.solidOnly([
    [-L / 2, 0, -0.22],
    [L / 2, 0, -0.22],
    [L / 2, 0, 0.22],
    [-L / 2, 0, 0.22],
    [-L / 2, H, -0.22],
    [L / 2, H, -0.22],
    [L / 2, H, 0.22],
    [-L / 2, H, 0.22],
  ]);
}
export function axe(b, x = 0, y = 0, z = 0, lean = -0.6) {
  const c = Math.cos(lean),
    n = Math.sin(lean);
  stick(b, [x, y, z], [x - n * 0.72, y + c * 0.72, z], 0.018);
  b.block(x, y - 0.03, z, 0.17, 0.13, 0.035, { ...I, roll: lean, tx: 0.8 });
}
// The trunk wood is split on; `left`: with the axe still in it.
export const chopping = b => chopped(b, true);
export const chopped = (b, left = false) => {
  for (const yaw of [0, 0.785])
    b.block(0, -0.15, 0, 0.52, 0.62, 0.52, { ...W, solid: !yaw, yaw, tx: 0.95, tz: 0.95 });
  if (left) axe(b, 0.06, 0.5, 0);
  chips(b, 16, 0.9);
  billets(b, 5, 0.9);
};
export const horse = b => {
  for (const x of [-0.6, 0.6])
    for (const e of [-1, 1]) stick(b, [x, -0.05, e * 0.32], [x, 0.95, -e * 0.24], 0.035, W);
  b.block(0, 0.62, 0, 1.6, 0.18, 0.18, w);
  stick(b, [0.1, 0.8, -0.5], [0.1, 0.92, 0.5], 0.014, I);
  b.block(0.1, 0.76, 0, 0.012, 0.13, 0.85, I);
  chips(b, 10, 0.6, 3);
}; // sawhorse, with the saw left in the log
export const hide = b => {
  for (const x of [-0.75, 0.75]) b.block(x, -0.2, 0, 0.07, 2.1, 0.07, w);
  for (const y of [0.25, 1.7]) b.block(0, y, 0, 1.7, 0.06, 0.06, w);
  const flap = (x, y, X, Y, a, c, m = { ...E, course: -1, seed: 0.05 }, z = 0) =>
    b.hex(
      [
        [x - a, y, z],
        [x + a, y, z],
        [x + a, y, z + 0.02],
        [x - a, y, z + 0.02],
        [X - c, Y, z],
        [X + c, Y, z],
        [X + c, Y, z + 0.02],
        [X - c, Y, z + 0.02],
      ],
      m,
    );
  flap(0, 0.62, 0, 1.05, 0.3, 0.44);
  flap(0, 1.05, 0, 1.38, 0.44, 0.36);
  flap(0, 1.38, 0, 1.62, 0.2, 0.1);
  flap(0, 0.42, 0, 0.62, 0.05, 0.12);
  for (const e of [-1, 1]) {
    flap(e * 0.52, 0.42, e * 0.24, 0.7, 0.05, 0.13);
    flap(e * 0.3, 1.25, e * 0.56, 1.52, 0.12, 0.05);
  }
  flap(0, 0.66, 0, 0.95, 0.1, 0.24, { ...E, course: -1, seed: 0.3 }, -0.012);
  flap(0, 0.95, 0, 1.3, 0.24, 0.12, { ...E, course: -1, seed: 0.3 }, -0.012); // the skin of a deer, legs and all, and a paler belly
  for (const [x, y] of [
    [-0.5, 0.45],
    [0.5, 0.45],
    [-0.55, 1.5],
    [0.55, 1.5],
  ])
    stick(b, [x, y, 0.01], [x * 1.45, y + (y > 1 ? 0.18 : -0.18), 0], 0.007, T);
};
export const skull = b =>
  b
    .block(0, 0, 0, 0.15, 0.15, 0.19, { ...B, tx: 0.8, tz: 0.8 })
    .block(0, -0.02, -0.13, 0.09, 0.09, 0.12, { ...B, tx: 0.8 });
export const antlers = (b, x, y, z) => {
  for (const e of [-1, 1]) {
    const o = { ...B, thin: 0.5 };
    stick(b, [x + e * 0.05, y, z], [x + e * 0.28, y + 0.3, z - 0.12], 0.018, o);
    stick(b, [x + e * 0.28, y + 0.3, z - 0.12], [x + e * 0.24, y + 0.58, z - 0.1], 0.014, o);
    stick(b, [x + e * 0.17, y + 0.16, z - 0.06], [x + e * 0.12, y + 0.4, z - 0.18], 0.012, o);
    stick(b, [x + e * 0.28, y + 0.3, z - 0.12], [x + e * 0.46, y + 0.46, z - 0.14], 0.012, o);
  }
  put(b, x, y - 0.12, z - 0.02).block(0, 0, 0, 0.13, 0.17, 0.1, { ...B, tx: 1.1 });
};
export const spade = (b, lean = 0.2) => {
  stick(b, [0, 0, 0], [0, 1.25, lean], 0.017);
  b.block(0, -0.12, -0.02, 0.2, 0.3, 0.02, { ...I, pitch: lean * 0.8 });
};
export const rock = (b, r, k, solid = r > 0.35) => {
  const h = q => hash(k, q, 1241);
  b.block(0, -r * 0.45, 0, r * 2, r * (1 + 0.5 * h(1)), r * 1.6, {
    ...S,
    solid,
    tx: 0.45 + 0.25 * h(2),
    tz: 0.5 + 0.2 * h(3),
    roll: 0.2 * (h(4) - 0.5),
    seed: h(5),
  }).block(r * 0.5 * (h(6) - 0.5), -r * 0.4, r * 0.3, r * 1.5, r * (0.9 + 0.6 * h(7)), r * 1.7, {
    ...s,
    yaw: 0.8 + h(8),
    tx: 0.5,
    tz: 0.45,
    seed: h(5),
  });
};
const boot = (b, x, z, yaw, down) =>
  put(b, x, 0, z, yaw)
    .block(0, 0, -0.06, 0.1, 0.08, 0.27, { mat: BURNT, ...no, tx: 0.85 })
    .block(0, down ? 0.02 : 0.06, 0.05, 0.1, 0.2, 0.11, { mat: BURNT, ...no, pitch: down ? 1.2 : 0.1 });
const crate = (b, x = 0, y = 0, z = 0, yaw = 0, k = 0.55) => {
  const o = put(b, x, y, z, yaw);
  o.block(0, 0, 0, k, k * 0.8, k, W);
  for (const e of [-1, 1])
    for (const f of [-1, 1]) o.block(e * k * 0.48, -0.01, f * k * 0.48, 0.07, k * 0.83, 0.07, w);
};

// Stones laid round a fire, r across: what was at hand, no two alike, one pushed aside where the pot is taken off.
export const firestones = (b, r, k = 0) => {
  const h = q => hash(k, q, 1242),
    gap = h(0) * 6.283;
  for (let i = 0, a = 0; a < 6.283 - 0.3; i++) {
    const wide = 0.24 + 0.3 * h(i * 5 + 1),
      A = gap + a + wide / (2 * r),
      out = r * (1 + 0.22 * (h(i * 5 + 2) - 0.5)) + (i ? 0 : 0.16);
    b.block(
      Math.cos(A) * out,
      -0.12,
      Math.sin(A) * out,
      wide,
      0.24 + 0.2 * h(i * 5 + 3),
      0.22 + 0.16 * h(i * 5 + 4),
      {
        ...s,
        yaw: 1.571 - A + 0.5 * (h(i * 5 + 5) - 0.5),
        tx: 0.7 + 0.2 * h(i + 90),
        tz: 0.7,
        seed: h(i + 60),
      },
    );
    a += (wide + 0.03 + 0.09 * h(i + 30)) / r;
  }
};

// ------------------------------------------------------------------ what lies about, in the form things.js wants it
export const KINDS = {
  wheel: { make: b => wheel(b, 0.52, 1.42) },
  wheel2: {
    make: b => {
      b.block(0.72, -0.4, 0, 0.6, 0.95, 0.7, { ...S, tx: 0.6, tz: 0.6 });
      wheel(b, 0.55, 0.32);
    },
  },
  wheel3: {
    make: b => {
      wheel(b, 0.5, 1.46, 0.45);
      for (let i = 0; i < 4; i++)
        stick(b, [0.7 + 0.1 * i, 0.02, 0.3 * i - 0.5], [1.05 - 0.1 * i, 0.04, 0.3 * i - 0.2], 0.02);
    },
  },
  axle: {
    make: b => {
      stick(b, [-0.8, 0.06, 0], [0.8, 0.12, 0.1], 0.055);
      stick(b, [0.5, 0.03, -0.5], [0.9, 0.05, 0.9], 0.03);
      b.block(-0.75, 0, -0.3, 0.2, 0.04, 0.2, I);
    },
  },
  planks: {
    make: b => {
      for (let i = 0; i < 5; i++)
        b.block(
          (hash(i, 1, 1251) - 0.5) * 1.2,
          0.01 + i * 0.012,
          (hash(i, 2, 1251) - 0.5) * 0.9,
          0.17,
          0.035,
          1.1 + 0.8 * hash(i, 3, 1251),
          { ...w, yaw: 1.2 * hash(i, 4, 1251), roll: 0.05 * i, seed: hash(i, 5, 1251) },
        );
    },
  },
  crate: {
    make: b => {
      crate(b);
      b.block(0.6, 0, 0.35, 0.5, 0.03, 0.12, { ...w, yaw: 0.5 }).block(0.5, 0, -0.4, 0.45, 0.03, 0.1, {
        ...w,
        yaw: -0.8,
      });
      b.block(0, 0.42, 0, 0.42, 0.05, 0.42, { ...T, yaw: 0.2 });
    },
  },
  smashed: {
    make: b => {
      for (let i = 0; i < 8; i++)
        b.block((hash(i, 1, 1252) - 0.5) * 1.5, 0, (hash(i, 2, 1252) - 0.5) * 1.5, 0.5, 0.025, 0.1, {
          ...w,
          yaw: i * 1.3,
          pitch: 0.12 * hash(i, 3, 1252),
        });
      chips(b, 8, 0.6, 5);
      b.block(0.1, -0.03, 0.1, 0.5, 0.14, 0.5, { ...T, tx: 0.4, tz: 0.4 });
    },
  },
  barrel: { make: b => barrel(b) },
  staves: {
    make: b => {
      for (let i = 0; i < 7; i++)
        b.block(0.15 * (i - 3), 0.02, 0.1 * Math.sin(i * 2), 0.09, 0.03, 0.8, {
          ...w,
          yaw: 0.35 * (hash(i, 1, 1253) - 0.5),
          roll: 0.2,
        });
      for (let i = 0; i < 10; i++) {
        const a = i * 0.628,
          c = a + 0.628;
        stick(
          b,
          [0.7 + Math.cos(a) * 0.27, 0.02, Math.sin(a) * 0.27],
          [0.7 + Math.cos(c) * 0.27, 0.02, Math.sin(c) * 0.27],
          0.012,
          { ...I, thin: 1 },
        );
      }
    },
  },
  sack: {
    make: b => {
      sack(b);
      b.block(0.36, -0.02, 0.1, 0.42, 0.05, 0.3, { ...T, tx: 0.4, tz: 0.4 });
    },
  },
  sacks: {
    make: b => {
      sack(b);
      sack(put2(b, 0.5, 0.25), 11);
      b.block(0.2, 0.28, 0.12, 0.44, 0.24, 0.3, { ...T, yaw: 0.7, tx: 0.8, tz: 0.7 });
    },
  },
  // earth that has just come out of a hole, and the spade standing in it
  dugOut: {
    far: 1,
    make: b => {
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4,
          r = 0.16 * Math.sqrt(i);
        b.block(Math.cos(a) * r * 1.9, -0.1, Math.sin(a) * r, 0.7, 0.5 - 0.04 * i, 0.55, { ...E, yaw: a, tx: 0.45, tz: 0.45 }); // prettier-ignore
      }
      spade(put(b, 0.25, 0.2, 0.05, 0.6), 0.16);
    },
  },
  // stones laid from one side of a road to the other, for people to stop at
  stoneRow: {
    far: 1,
    make: b => {
      for (let i = 0; i < 9; i++) rock(put(b, -2.4 + i * 0.6, 0, 0.14 * (hash(i, 3, 1261) - 0.5), i), 0.17 + 0.1 * hash(i, 4, 1261), 61 + i); // prettier-ignore
    },
  },
  // a door, and nothing it leads into: it stands in its frame, as it was carried here
  doorAlone: {
    far: 1,
    make: b => {
      for (let i = 0; i < 4; i++) b.block(-0.33 + i * 0.22, 0.04, 0, 0.215, 1.82, 0.05, { ...W, tz: 1 });
      for (const y of [0.4, 1.4]) b.block(0, y, 0.045, 0.8, 0.12, 0.04, W);
      for (const x of [-0.52, 0.52]) b.block(x, -0.05, 0, 0.12, 2.02, 0.12, W);
      b.block(0, 1.95, 0, 1.2, 0.12, 0.13, W);
      b.block(0.34, 0.95, 0.06, 0.05, 0.14, 0.06, I);
      stick(b, [-0.5, 1.5, 0], [-0.55, 0, -0.9], 0.035);
      stick(b, [0.5, 1.5, 0], [0.55, 0, -0.9], 0.035);
    },
  },
  // two sticks in the ground, and a rope from one to the other, not very tight: for whoever wants to be stopped at
  ropeAcross: {
    far: 1,
    make: b => {
      const at = i => [-2.2 + i * 0.55, 0.62 + 0.34 * (i / 4 - 1) ** 2, 0.03 * (i % 2)];
      for (const x of [-2.2, 2.2]) stick(b, [x, -0.3, 0], [x * 1.03, 1.1, 0.05], 0.045);
      for (let i = 0; i < 8; i++) stick(b, at(i), at(i + 1), 0.018, { ...T, thin: 1 });
    },
  },
  rope: {
    make: b => {
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * 6.283,
            c = ((i + 1) / 9) * 6.283,
            r = 0.24 - 0.02 * j;
          stick(
            b,
            [Math.cos(a) * r, 0.02 + j * 0.035, Math.sin(a) * r],
            [Math.cos(c) * r, 0.02 + j * 0.035, Math.sin(c) * r],
            0.018,
            { ...T, thin: 1 },
          );
        }
      stick(b, [0.24, 0.02, 0], [0.75, 0.02, 0.3], 0.016, { ...T, thin: 1 });
    },
  },
  shoe: {
    make: b => {
      for (let i = 0; i < 7; i++) {
        const a = 0.6 + i * 0.72,
          c = a + 0.72;
        stick(
          b,
          [Math.sin(a) * 0.07, 0.012, Math.cos(a) * 0.08],
          [Math.sin(c) * 0.07, 0.012, Math.cos(c) * 0.08],
          0.013,
          { ...I, thin: 1 },
        );
      }
    },
  },
  boots: {
    make: b => {
      boot(b, 0, 0, 0.3);
      boot(b, 0.32, 0.14, 1.9, true);
    },
  },
  boot: { make: b => boot(b, 0, 0, 0.4, true) },
  // folded, and closed with a drop of wax
  letter: { make: b => b.block(0, 0.01, 0, 0.24, 0.02, 0.16, { ...rag(5), yaw: 0.4 }).block(0, 0.03, 0, 0.04, 0.008, 0.04, { ...rag(3), yaw: 0.4 }) }, // prettier-ignore
  bucket: { make: b => bucket(b, true) },
  basket: {
    make: b => {
      basket(b);
      for (let i = 0; i < 5; i++)
        b.block(0.4 + 0.25 * hash(i, 1, 1254), 0, (hash(i, 2, 1254) - 0.5) * 0.6, 0.07, 0.06, 0.07, {
          ...rag(3),
          yaw: i,
        });
    },
  },
  jug: {
    make: b =>
      b
        .block(0, 0.1, 0, 0.18, 0.2, 0.18, { ...E, roll: 1.5, tx: 1.3, tz: 1.3 })
        .block(-0.2, 0.09, 0, 0.23, 0.12, 0.23, { ...E, roll: 1.5, tx: 0.5, tz: 0.5 })
        .block(0.3, 0, 0.12, 0.14, 0.02, 0.1, { ...E, yaw: 1 })
        .block(0.24, 0, -0.16, 0.1, 0.02, 0.1, { ...E, yaw: 0.3 }),
  },
  rag: {
    make: b =>
      b
        .block(0, 0.005, 0, 0.6, 0.04, 0.36, { ...rag(12), tx: 0.8, tz: 0.7 })
        .block(0.2, 0.02, 0.1, 0.3, 0.05, 0.25, { ...rag(12), yaw: 0.7, tx: 0.6 }),
  },
  hat: {
    make: b => {
      for (const yaw of [0, 0.785]) b.block(0, 0.01, 0, 0.34, 0.02, 0.34, { ...T, yaw });
      b.block(0, 0.02, 0, 0.19, 0.13, 0.19, { ...T, tx: 0.7, tz: 0.7 });
    },
  },
  dung: {
    make: b => {
      for (let i = 0; i < 8; i++)
        b.block((hash(i, 1, 1255) - 0.5) * 0.36, -0.01, (hash(i, 2, 1255) - 0.5) * 0.36, 0.09, 0.07, 0.08, {
          mat: BURNT,
          ...no,
          yaw: i,
          tx: 0.7,
          tz: 0.7,
        });
    },
  },
  dung2: {
    make: b => {
      for (let k = 0; k < 3; k++)
        for (let i = 0; i < 5; i++)
          b.block(
            (hash(i, k, 1256) - 0.5) * 0.3 + 0.1 * k,
            -0.01,
            (hash(i, k, 1257) - 0.5) * 0.26 + 0.75 * (k - 1),
            0.08,
            0.06,
            0.08,
            { ...E, yaw: i, tx: 0.7, tz: 0.7 },
          );
    },
  },
  post: {
    far: 1,
    make: b => {
      b.block(0, -0.5, 0, 0.13, 2.7, 0.13, { ...W, roll: 0.05 });
      b.block(0.32, 1.75, -0.02, 0.95, 0.22, 0.05, { ...w, roll: 0.04 }).block(
        -0.3,
        1.42,
        0.02,
        0.8,
        0.2,
        0.05,
        { ...w, yaw: 0.8, roll: -0.05 },
      );
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7;
        b.block(Math.cos(a) * 0.22, -0.1, Math.sin(a) * 0.22, 0.24, 0.24, 0.2, {
          ...s,
          yaw: a,
          tx: 0.7,
          tz: 0.7,
        });
      }
    },
  },
  seat: {
    make: b => {
      bench(b);
      stick(b, [0.95, 0, 0.2], [0.75, 1.15, -0.06], 0.017);
    },
  }, // somewhere to sit half way, and a stick somebody forgot
  marker: {
    make: b => {
      for (let i = 0; i < 6; i++)
        b.block(
          0.03 * Math.sin(i * 2),
          i * 0.11 - 0.04,
          0.03 * Math.cos(i * 3),
          0.46 - i * 0.06,
          0.12,
          0.38 - i * 0.05,
          { ...s, yaw: i * 0.9, tx: 0.9, tz: 0.9, seed: hash(i, 1, 1258) },
        );
    },
  },
  fence: {
    far: 1,
    make: b => {
      for (let i = 0; i < 4; i++)
        b.block((i - 1.5) * 1.3, -0.3, 0, 0.1, 1.25, 0.1, {
          ...W,
          roll: 0.13 * (hash(i, 1, 1259) - 0.5) + (i === 3 ? 0.5 : 0),
        });
      stick(b, [-2.1, 0.75, 0.05], [0.8, 0.7, 0.05], 0.04);
      stick(b, [-2.05, 0.38, 0.05], [0.75, 0.42, 0.05], 0.04);
      stick(b, [0.7, 0.7, 0.05], [2.2, 0.03, 0.5], 0.04);
    },
  },
  yoke: {
    make: b => {
      b.block(0, 0.02, 0, 1.2, 0.12, 0.15, { ...w, roll: 0.06, tx: 0.9 });
      for (const x of [-0.35, 0.35])
        for (const e of [-0.12, 0.12]) stick(b, [x + e, 0.08, 0], [x + e * 0.9, 0.06, 0.42], 0.016);
    },
  },
  spade: {
    make: b => {
      stick(b, [0, 0.03, -0.6], [0.1, 0.05, 0.55], 0.017);
      b.block(0, 0.01, -0.78, 0.2, 0.02, 0.3, I);
    },
  },
  rock1: { make: b => rock(b, 0.42, 1) },
  rock2: {
    make: b => {
      rock(b, 0.24, 2);
      for (let i = 0; i < 4; i++)
        b.block(0.5 * Math.cos(i * 1.9), -0.05, 0.6 * Math.sin(i * 1.9), 0.2, 0.15, 0.17, {
          ...s,
          yaw: i,
          tx: 0.6,
          tz: 0.6,
        });
    },
  },
  rock3: { far: 1, make: b => rock(b, 0.95, 5) },
  pebbles: {
    make: b => {
      for (let i = 0; i < 11; i++) {
        const r = 0.05 + 0.09 * hash(i, 3, 1261);
        b.block(
          (hash(i, 1, 1261) - 0.5) * 1.7,
          -r * 0.4,
          (hash(i, 2, 1261) - 0.5) * 1.7,
          r * 2,
          r * 1.3,
          r * 1.7,
          { ...s, yaw: i, tx: 0.6, tz: 0.65 },
        );
      }
    },
  },
  twigs: { make: b => twigs(b, 11, 0.9) },
  twigs2: { make: b => twigs(b, 7, 0.55, 40) },
  branch: {
    make: b => {
      stick(b, [-1.3, 0.05, 0], [0.4, 0.12, 0.15], 0.055);
      stick(b, [0.4, 0.12, 0.15], [1.5, 0.2, -0.1], 0.04);
      for (let i = 0; i < 6; i++) {
        const x = -0.7 + i * 0.4,
          e = i % 2 ? 1 : -1;
        stick(
          b,
          [x, 0.08, 0.05],
          [x + 0.45, 0.16 + 0.1 * hash(i, 1, 1262), e * (0.45 + 0.2 * hash(i, 2, 1262))],
          0.02,
        );
      }
    },
  },
  log: {
    far: 1,
    make: b => {
      stick(b, [-2.2, 0.16, 0], [0.3, 0.2, 0.1], 0.24, { ...W, thin: 0.92 });
      stick(b, [0.3, 0.2, 0.1], [2.5, 0.2, 0], 0.22, { ...W, thin: 0.75 });
      for (let i = 0; i < 4; i++) {
        const x = -1.2 + i * 0.95,
          e = i % 2 ? 1 : -1;
        stick(
          b,
          [x, 0.2, 0.05],
          [x + 0.35, 0.5 + 0.35 * hash(i, 1, 1273), e * (0.5 + 0.3 * hash(i, 2, 1273))],
          0.05,
        );
      }
      twigs(b, 8, 1.3, 77, 1.6);
    },
  }, // down for years, with its bark gone
  faggot: {
    make: b => {
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4,
          r = 0.05 * Math.sqrt(i);
        stick(
          b,
          [Math.cos(a) * r, 0.17 + Math.sin(a) * r, -0.6 - 0.15 * hash(i, 1, 1263)],
          [Math.cos(a) * r * 1.2, 0.17 + Math.sin(a) * r, 0.6 + 0.15 * hash(i, 2, 1263)],
          0.02,
        );
      }
      for (const z of [-0.25, 0.25]) b.block(0, 0, z, 0.36, 0.34, 0.03, { ...T, tx: 0.95 });
    },
  }, // sticks tied in a bundle, and then left
  billets: {
    make: b => {
      billets(b, 6, 0.5);
      chips(b, 8, 0.7, 9);
    },
  },
  mushrooms: {
    make: b => {
      for (let i = 0; i < 8; i++) {
        const x = (hash(i, 1, 1264) - 0.5) * 0.7,
          z = (hash(i, 2, 1264) - 0.5) * 0.7,
          h = 0.05 + 0.08 * hash(i, 3, 1264);
        b.block(x, 0, z, 0.02, h, 0.02, B).block(x, h - 0.015, z, 0.07 + h * 0.4, 0.04, 0.07 + h * 0.4, {
          ...(i % 3 ? E : B),
          tx: 0.4,
          tz: 0.4,
        });
      }
    },
  },
  cones: {
    make: b => {
      for (let i = 0; i < 7; i++)
        b.block((hash(i, 1, 1265) - 0.5) * 1.3, 0, (hash(i, 2, 1265) - 0.5) * 1.3, 0.06, 0.06, 0.12, {
          ...w,
          yaw: i * 2,
          tx: 0.7,
          tz: 0.6,
        });
    },
  },
  feathers: {
    make: b => {
      for (let i = 0; i < 9; i++)
        b.block((hash(i, 1, 1266) - 0.5) * 0.8, 0.005, (hash(i, 2, 1266) - 0.5) * 0.8, 0.035, 0.008, 0.17, {
          ...(i % 3 ? B : rag(8)),
          yaw: i * 1.7,
          tz: 0.7,
        });
    },
  },
  bones: {
    make: b => {
      for (let i = 0; i < 6; i++)
        stick(
          b,
          [(hash(i, 1, 1267) - 0.5) * 0.9, 0.02, (hash(i, 2, 1267) - 0.5) * 0.9],
          [
            (hash(i, 1, 1267) - 0.5) * 0.9 + 0.2 * Math.cos(i),
            0.03,
            (hash(i, 2, 1267) - 0.5) * 0.9 + 0.2 * Math.sin(i),
          ],
          0.014,
          { ...B, thin: 1 },
        );
      skull(b);
    },
  },
  arrow: {
    make: b => {
      stick(b, [0, -0.06, 0], [0.16, 0.6, 0.06], 0.009);
      b.block(0.145, 0.5, 0.055, 0.05, 0.12, 0.006, { ...rag(5), roll: -0.24 });
    },
  },
  shards: {
    make: b => {
      for (let i = 0; i < 9; i++)
        b.block(
          (hash(i, 1, 1268) - 0.5) * 0.9,
          -0.02,
          (hash(i, 2, 1268) - 0.5) * 0.9,
          0.07 + 0.13 * hash(i, 3, 1268),
          0.09,
          0.02,
          { ...E, yaw: i * 2, pitch: 1.3 * hash(i, 4, 1268), tx: 0.6 },
        );
    },
  },
  drybush: {
    make: b => {
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4,
          u = 0.25 + 0.75 * hash(i, 1, 1269),
          l = 0.3 + 0.35 * hash(i, 2, 1269);
        stick(b, [0, -0.03, 0], [Math.cos(a) * u * l, l * (1.2 - 0.7 * u), Math.sin(a) * u * l], 0.014, {
          ...w,
          thin: 0.3,
        });
      }
    },
  },
  deadwood: {
    far: 1,
    make: b => {
      stick(b, [-0.2, -0.3, 0], [0.15, 1.1, 0.1], 0.13, W);
      stick(b, [0.15, 1.05, 0.1], [0.75, 1.9, 0.3], 0.07);
      stick(b, [0.1, 0.9, 0.1], [-0.6, 1.6, -0.15], 0.055);
      stick(b, [0.5, 1.5, 0.2], [0.65, 2.2, -0.1], 0.035);
      stick(b, [-0.35, 1.3, -0.05], [-0.4, 1.95, 0.2], 0.03);
      for (let i = 0; i < 4; i++)
        stick(b, [0, 0.02, 0], [Math.cos(i * 1.6) * 0.6, -0.12, Math.sin(i * 1.6) * 0.6], 0.06);
    },
  }, // a tree that died standing
};

// The same where it never rains: bare stone, and no wood that is still green.
const bare = make => ({
  make: b =>
    make({
      block(x, y, z, w, h, d, m = {}) {
        b.block(x, y, z, w, h, d, m.mat === STONE ? { ...m, course: -2 } : m);
        return this;
      },
      hex(q, m) {
        b.hex(q, m);
        return this;
      },
      round(...l) {
        b.round(...l);
        return this;
      },
      solidOnly(q) {
        b.solidOnly(q);
        return this;
      },
    }),
});
// Several things that lie together because one thing happened there. wide: they need room, further from the road.
const at = (b, k, x, z, yaw = 0, y = 0) => KINDS[k].make(put(b, x, y, z, yaw));
Object.assign(KINDS, {
  spill: {
    far: 1,
    wide: 1,
    make: b => {
      at(b, 'wheel2', -1.7, 0.4, 0.5);
      at(b, 'smashed', 0.2, 0.9);
      at(b, 'planks', 1.7, -0.3, 0.8);
      at(b, 'sacks', 0.4, -1.1, 0.4);
      at(b, 'crate', -0.9, -1.4, 0.3);
      stick(b, [-0.2, 0.05, 2.2], [2.6, 0.5, 1.5], 0.05);
    },
  }, // where a cart gave out, and what was not worth going back for
  stop: {
    far: 1,
    wide: 1,
    make: b => {
      for (let i = 0; i < 9; i++) {
        const a = i * 0.698;
        b.block(Math.cos(a) * 0.62, -0.06, Math.sin(a) * 0.62, 0.3, 0.26, 0.24, {
          ...s,
          yaw: -a,
          tx: 0.75,
          tz: 0.75,
          seed: hash(i, 1, 1274),
        });
      }
      for (let i = 0; i < 5; i++)
        stick(
          b,
          [0.45 * Math.cos(i * 1.3), 0.04, 0.45 * Math.sin(i * 1.3)],
          [-0.2 * Math.cos(i * 1.3), 0.12, -0.2 * Math.sin(i * 1.3)],
          0.045,
          { mat: BURNT, ...no },
        );
      stick(b, [-1.1, 0.17, -1.5], [1.2, 0.2, -1.7], 0.2, { ...W, thin: 0.9 });
      stick(b, [1.7, 0.15, -0.8], [1.9, 0.17, 0.9], 0.18, { ...W, thin: 0.9 });
      at(b, 'jug', -1.2, 0.6);
      at(b, 'bones', 0.9, 1.3);
      at(b, 'billets', -1.7, -0.5);
    },
  }, // everybody stops at the same place, because everybody did before
  heap: {
    far: 1,
    wide: 1,
    make: b => {
      at(b, 'barrel', -0.7, 0);
      at(b, 'staves', 0.6, 0.7, 0.4);
      put(b, 0.4, 0.27, -0.6, 0.5).block(0, 0, 0, 0.5, 0.52, 0.5, { ...w, roll: 1.5 });
      at(b, 'crate', -0.4, 0.9, 0.5);
      at(b, 'rope', 1.3, -0.7);
      at(b, 'wheel3', -1.6, -1.1);
    },
  },
  outcrop: {
    far: 1,
    wide: 1,
    make: b => {
      rock(b, 1.25, 11);
      rock(put(b, 1.9, 0, 0.5, 1.2), 0.8, 12);
      rock(put(b, -1.2, 0, 1.4, 2), 0.6, 13);
      rock(put(b, 0.6, 0, -1.7, 0.4), 0.42, 14);
      at(b, 'pebbles', 1.4, 1.8);
    },
  },
  windfall: {
    far: 1,
    wide: 1,
    make: b => {
      stick(b, [-3.4, 0.55, 0], [1.4, 0.42, 0.2], 0.36, { ...W, thin: 0.85 });
      stick(b, [1.4, 0.42, 0.2], [5.2, 0.3, 0], 0.3, { ...W, thin: 0.55 });
      for (let i = 0; i < 11; i++) {
        const a = i * 0.571,
          r = 0.9 + 0.6 * hash(i, 1, 1275);
        stick(
          b,
          [-3.35, 0.55, 0],
          [-3.7 - 0.4 * hash(i, 2, 1275), Math.max(-0.1, 0.6 + Math.cos(a) * r), Math.sin(a) * r],
          0.09,
          { ...w, thin: 0.35 },
        );
      }
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4,
          r = 0.28 * Math.sqrt(i),
          k = 0.45 + 0.3 * hash(i, 6, 1275);
        b.block(
          -3.62 + 0.18 * hash(i, 5, 1275),
          0.4 + Math.cos(a) * r - k / 2,
          Math.sin(a) * r,
          0.5,
          k,
          k * 1.15,
          { ...E, pitch: a, tx: 0.55, tz: 0.6 },
        );
      }
      for (let i = 0; i < 6; i++) {
        const x = 0.4 + i * 0.8,
          e = i % 2 ? 1 : -1;
        stick(
          b,
          [x, 0.4, 0.1],
          [x + 0.7, 0.7 + 0.8 * hash(i, 3, 1275), e * (0.7 + 0.7 * hash(i, 4, 1275))],
          0.06,
          { ...w, thin: 0.4 },
        );
      }
      at(b, 'branch', 3.2, 1.9, 0.5);
    },
  }, // a whole tree gone over, root and all
});
for (const k of ['dung', 'dung2', 'shards', 'shoe', 'pebbles', 'rag', 'boot', 'twigs2', 'feathers', 'cones'])
  KINDS[k].low = true;
for (const k of [
  'rock1',
  'rock2',
  'rock3',
  'pebbles',
  'marker',
  'wheel2',
  'spill',
  'stop',
  'heap',
  'outcrop',
])
  KINDS[k + ' dry'] = { far: KINDS[k].far, low: KINDS[k].low, wide: KINDS[k].wide, ...bare(KINDS[k].make) };

// ------------------------------------------------------------------ where something may live
// Lily pads, all at the height of the water: PADS says where each one is and how large, for whoever wants to sit on it.
export const PADS = Array.from({ length: 16 }, (_, i) => {
  const a = i * 2.4 + hash(i, 1, 1291),
    d = 0.6 * Math.sqrt(i) + 0.14 * hash(i, 2, 1291);
  return { x: Math.cos(a) * d, z: Math.sin(a) * d, r: 0.17 + 0.16 * hash(i, 3, 1291) };
});
const lilies = (b, open) => {
  PADS.forEach(({ x, z, r }, i) => {
    const y = 0.012 + 0.006 * (i % 3),
      a0 = 6.283 * hash(i, 4, 1291),
      P = (a, k, v) => [x + Math.cos(a) * r * k, y + v, z + Math.sin(a) * r * k],
      look = rag(i % 4 === 1 ? 10 : 2, { seed: hash(i, 5, 1291), up: true });
    // round, but for the one slit every lily leaf has
    for (let q = 0; q < 4; q++) {
      const a = [0, 0.71, 1.42].map(e => a0 + 0.3 + q * 1.42 + e),
        ring = v => [
          P(a0 + 3.3, 0.02, v),
          P(a[0], 1, v + 0.006),
          P(a[1], 1, v + 0.006),
          P(a[2], 1, v + 0.006),
        ];
      b.hex([...ring(0), ...ring(0.008)], look);
    }
  });
  if (open)
    for (const i of [3, 8]) {
      const { x, z } = PADS[i];
      for (let q = 0; q < 7; q++) {
        const a = q * 0.898,
          c = Math.cos(a),
          s = Math.sin(a);
        stick(b, [x + 0.36 + c * 0.015, 0.03, z + s * 0.015], [x + 0.36 + c * 0.085, 0.1, z + s * 0.085], 0.02, rag(5, { thin: 0.3 })); // prettier-ignore
      }
      b.block(x + 0.36, 0.04, z, 0.03, 0.035, 0.03, rag(14));
    }
};
// A rock that water has rolled and ground until it had no corners left.
const worn = (b, r, k, x = 0, y = 0, z = 0) => {
  const h = q => hash(k, q, 1296),
    N = 11,
    M = 6,
    [A, H, D] = [r * (1 + 0.3 * h(1)), r * 0.62, r * (0.72 + 0.16 * h(2))],
    turn = 6.283 * h(3);
  // round, but flatter on top and under than a ball, and a little out of true
  const at = (i, j) => {
    const a = ((i % N) / N) * 6.283,
      e = (j / M - 0.5) * 3.1416,
      q = Math.max(0, Math.cos(e)) ** 0.7,
      u = 1 + 0.1 * Math.sin(a * 2 + 6 * h(4)) + 0.07 * Math.sin(a * 3 + 6 * h(5)),
      [px, pz] = [Math.cos(a) * q * u * A, Math.sin(a) * q * u * D],
      v = Math.sign(e) * Math.abs(Math.sin(e)) ** 0.85;
    return [
      px * Math.cos(turn) - pz * Math.sin(turn),
      v * H * (1 + (0.16 * px) / A) - 0.1 * r,
      px * Math.sin(turn) + pz * Math.cos(turn),
    ];
  };
  const point = (i, j) => {
    const p = at(i, j),
      n = [p[0] / A ** 2, (p[1] + 0.1 * r) / H ** 2, p[2] / D ** 2],
      l = Math.hypot(...n) || 1;
    b.p.push(p[0] + x, p[1] + y, p[2] + z);
    b.n.push(...n.map(q => q / l));
    b.f.push(p[0], p[1], 90, 90);
    b.m.push(STONE, -4, h(6), 0);
  };
  for (let j = 1; j < M; j++)
    // the lowest ring is never seen
    for (let i = 0; i < N; i++) {
      for (const [u, v] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) point(i + u, j + v); // prettier-ignore
    }
  if (r > 0.35)
    b.solidOnly([-H, H * 0.7].flatMap(t => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + u * D * 0.8, y + t, z + v * D * 0.8]))); // prettier-ignore
};
// A dead trunk with nothing left on it but stumps of boughs, H high. hole: how high up the way into it is.
const HOLE = 2.7;
const trunk = (b, H, r, k, hole) => {
  const n = 7,
    lean = 0.05 * (hash(k, 1, 1292) - 0.5),
    P = (a, y, q) => [Math.cos(a) * q + lean * y, y, Math.sin(a) * q],
    top = i => H - (i % n) * 0.13 * (1 + hash(i % n, k, 1293)); // broken off, not sawn
  for (let i = 0; i < n; i++) {
    const a = ((i - 0.5) / n) * 6.283 - 1.5708, // one flat side looks along -z
      c = a + 6.283 / n,
      R = y => r * (1 + 0.6 * Math.exp(-(y + 0.3) * 2.2)) * (1 - 0.04 * y);
    let y0 = -0.5;
    for (const y1 of [0.35, H * 0.5, 1]) {
      const [u, v] = y1 === 1 ? [top(i), top(i + 1)] : [y1, y1];
      b.hex(
        [
          P(a, y0, R(y0) * 0.6),
          P(c, y0, R(y0) * 0.6),
          P(c, y0, R(y0)),
          P(a, y0, R(y0)),
          P(a, u, R(u) * 0.6),
          P(c, v, R(v) * 0.6),
          P(c, v, R(v)),
          P(a, u, R(u)),
        ],
        { ...w, seed: 0.2 + 0.05 * k },
      );
      y0 = y1;
    }
  }
  b.solidOnly([[-r, -0.3, -r], [r, -0.3, -r], [r, -0.3, r], [-r, -0.3, r], [-r, H, -r], [r, H, -r], [r, H, r], [-r, H, r]].map(q => [q[0] * 0.8, q[1], q[2] * 0.8])); // prettier-ignore
  for (let i = 0; i < 3; i++) {
    const a = 1 + i * 2.1 + hash(k, i, 1294),
      y = H * (0.5 + 0.13 * i),
      l = 0.5 + 0.7 * hash(k, i, 1295);
    stick(b, [Math.cos(a) * r * 0.8, y, Math.sin(a) * r * 0.8], [Math.cos(a) * (r + l), y + l * 0.55, Math.sin(a) * (r + l)], r * 0.17); // prettier-ignore
  }
  if (hole)
    for (let q = 0; q < 8; q++) {
      const [a, c] = [q, q + 1].map(k => k * 0.7854),
        P = (t, k, e) => [Math.cos(t) * 0.13 * k, hole + Math.sin(t) * 0.2 * k, e],
        f = e => [P(a, 0.02, e), P(c, 0.02, e), P(c, 1, e), P(a, 1, e)];
      b.hex([...f(-r * 0.7), ...f(-r * 0.93)], { mat: BURNT, ...no });
    }
};
Object.assign(KINDS, {
  lilies: { far: 1, make: b => lilies(b, false) },
  'lilies in flower': { far: 1, make: b => lilies(b, true) },
  // low and broad, with room under its edge to slip into
  slab: {
    far: 1,
    make: b => {
      const D = { mat: STONE, course: -3 };
      b.block(0, -0.2, 0, 2.1, 0.56, 1.5, { ...D, tx: 0.86, tz: 0.82, roll: 0.04, seed: 0.31 });
      b.block(0.35, -0.2, 0.3, 1.7, 0.44, 1.3, { ...D, ...no, yaw: 0.7, tx: 0.8, tz: 0.8, seed: 0.31 });
      rock(put(b, -1.25, 0, 0.5, 1.1), 0.34, 41);
      rock(put(b, 1.1, 0, -0.8, 0.3), 0.24, 42);
    },
  },
  boulder1: { far: 1, make: b => worn(b, 0.85, 43) },
  boulder2: {
    far: 1,
    make: b => {
      worn(b, 0.55, 44);
      worn(b, 0.36, 45, 0.8, -0.05, 0.45);
      worn(b, 0.24, 46, -0.65, -0.05, 0.6);
    },
  },
  cobble: {
    make: b => {
      worn(b, 0.3, 47);
      worn(b, 0.22, 48, 0.5, -0.03, 0.2);
      worn(b, 0.18, 49, 0.1, -0.03, 0.55);
    },
  },
  snag1: { far: 1, make: b => trunk(b, 4.6, 0.19, 1) },
  snag2: { far: 1, make: b => trunk(b, 3.1, 0.24, 2) },
  hollow: { far: 1, make: b => trunk(b, 5.4, 0.46, 3, HOLE) },
  // A hole in a bank, looking along -z, with what was dug out of it lying before it.
  hole: {
    make: b => {
      const N = 12,
        // a low swelling where the roof of it is, falling away in front to a fan of loose earth, and at its edges under the grass
        up = (x, z) =>
          0.34 * Math.exp(-((x / 0.4) ** 2) - ((z - 0.24) / 0.36) ** 2) +
          0.13 * Math.exp(-((x / 0.42) ** 2) - ((z + 0.42) / 0.34) ** 2) +
          0.025 * Math.sin(x * 13 + z * 5) -
          0.3 * Math.max(0, Math.hypot(x, z * 0.85) - 0.42);
      b.terrain(
        N,
        (i, j) => {
          const x = -0.85 + (1.7 * i) / N,
            z = -1 + (2 * j) / N;
          return [x, up(x, z), z];
        },
        EARTH,
      );
      // the mouth: an arch, black inside, leaning back with the bank
      for (let q = 0; q < 5; q++) {
        const [a, c] = [q, q + 1].map(k => (k / 5) * Math.PI),
          P = (t, k, e) => [Math.cos(t) * 0.17 * k, 0.13 + Math.sin(t) * 0.2 * k, -0.26 + 0.16 * Math.sin(t) * k + e]; // prettier-ignore
        const f = e => [P(a, 0.02, e), P(c, 0.02, e), P(c, 1, e), P(a, 1, e)];
        b.hex([...f(0.16), ...f(0)], { mat: BURNT, ...no });
      }
    },
  },
});
// ------------------------------------------------------------------ in worked woods and at the waterside
// A log from p to q, round enough to roll, thinner at q, with moss as the rest of the wood has it. n: sides.
const log = (b, p, q, r0, r1, n = 7, o = w) => {
  const d = q.map((v, i) => v - p[i]),
    l = Math.hypot(...d),
    u = [-d[2] / l, 0, d[0] / l],
    m = Math.hypot(u[0], u[2]) || 1,
    U = [u[0] / m, 0, u[2] / m],
    T = [(d[1] * U[2]) / l, (d[2] * U[0] - d[0] * U[2]) / l, (-d[1] * U[0]) / l],
    at = (c, r, a) => c.map((v, i) => v + r * (Math.cos(a) * U[i] + Math.sin(a) * T[i]));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832,
      c = ((i + 1) / n) * 6.2832;
    b.hex([p, at(p, r0, a), at(p, r0, c), p, q, at(q, r1, a), at(q, r1, c), q], { ...o, seed: 0.37 });
  }
};
export const SPAN = 5.6; // half the length of `over`
Object.assign(KINDS, {
  // what is left of a hazel cut over many times: a ring of pale ends just above the ground
  stool: {
    make: b => {
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4,
          d = 0.13 * Math.sqrt(i),
          [x, z] = [Math.cos(a) * d, Math.sin(a) * d],
          e = 1 + 0.35 * hash(i, 1, 1301),
          h = 0.16 + 0.16 * hash(i, 2, 1301),
          r = 0.05 + 0.03 * hash(i, 3, 1301);
        log(b, [x, -0.2, z], [x * e, h, z * e], r * 1.3, r, 5);
        b.block(x * e, h - 0.004, z * e, r * 1.5, 0.012, r * 1.5, { ...T, ...no, yaw: a });
      }
    },
  },
  // poles laid ready for the cart, between stakes
  poles: {
    wide: 1,
    make: b => {
      for (let i = 0; i < 17; i++) {
        const row = i < 7 ? 0 : i < 12 ? 1 : i < 15 ? 2 : 3,
          k = i - [0, 7, 12, 15][row],
          n = [7, 5, 3, 2][row],
          z = (k - (n - 1) / 2) * 0.13,
          y = 0.06 + row * 0.105,
          e = 0.35 * (hash(i, 1, 1302) - 0.5);
        log(b, [-1.7 + e, y, z], [1.7 + e, y + 0.01, z], 0.062, 0.045, 5);
      }
      for (const x of [-1, 1])
        for (const z of [-0.5, 0.5]) stick(b, [x, -0.3, z], [x, 0.75, z * 1.08], 0.025);
      b.solidOnly([-0.1, 0.4].flatMap(y => [[-1.7, -0.45], [1.7, -0.45], [1.7, 0.45], [-1.7, 0.45]].map(q => [q[0], y, q[1]]))); // prettier-ignore
    },
  },
  // a tree that came down over the water and can be walked on, lying along x with its root torn out of the bank at -x
  over: {
    far: 1,
    make: b => {
      const L = SPAN;
      log(b, [-L, 0.02, 0], [-L * 0.2, 0.05, 0.05], 0.4, 0.34, 8);
      log(b, [-L * 0.2, 0.05, 0.05], [L, 0, -0.08], 0.34, 0.24, 8);
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + 0.2,
          l = 0.7 + 0.55 * hash(i, 1, 1303),
          p = [-L + 0.12, 0.02, 0],
          q = [-L - 0.25 - 0.2 * hash(i, 2, 1303), Math.sin(a) * l, Math.cos(a) * l];
        stick(b, p, q, 0.075);
        stick(b, q, [q[0] - 0.25, q[1] * 1.25, q[2] * 1.3 + 0.15], 0.035);
      }
      b.block(-L - 0.02, -0.72, 0, 0.36, 1.5, 1.5, { ...E, tx: 0.6, tz: 0.55 });
      for (const [x, s, h] of [[1.6, 1, 0.9], [2.9, -1, 1.1], [4, 1, 0.8], [-1.7, -1, 0.5]]) stick(b, [x, 0.1, 0.12 * s], [x + 0.45, 0.1 + h * 0.5, s * h], 0.05); // prettier-ignore
      b.solidOnly([-0.5, 0.3].flatMap(y => [[-L, -0.42], [L, -0.42], [L, 0.42], [-L, 0.42]].map(q => [q[0], y, q[1]]))); // prettier-ignore
    },
  },
  // what is left of an alder at the water's edge, washed out from under until it stands on its roots. The water is towards -z
  roots: {
    far: 1,
    make: b => {
      log(b, [0, 0.55, 0], [0.04, 0.95, 0.03], 0.42, 0.33, 9);
      log(b, [0.04, 0.95, 0.03], [0.09, 1.42, 0.08], 0.33, 0.29, 9);
      for (let q = 0; q < 3; q++) b.block(0.09, 1.4, 0.08, 0.4, 0.035, 0.4, { ...T, ...no, yaw: q * 0.524 }); // where it was sawn off
      b.solidOnly([-0.4, 1.42].flatMap(y => [[-0.45, -0.45], [0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]].map(q => [q[0], y, q[1]]))); // prettier-ignore
      for (let i = 0; i < 13; i++) {
        const k = q => hash(i, q, 1304),
          a = i * 2.4 + 0.5 * k(1),
          [c, s] = [Math.cos(a), Math.sin(a)],
          wet = Math.max(0, -s),
          r = 0.075 + 0.05 * k(2),
          far = 0.75 + 0.55 * k(3) + 0.35 * wet,
          at = (d, y, off = 0) => [c * d - s * off, y, s * d + c * off],
          bend = 0.25 * (k(4) - 0.5);
        const l = [at(0.12, 0.95 - 0.1 * k(5)), at(0.42, 0.85 - 0.2 * k(6), bend * 0.4), at(far * 0.8, 0.42 - 0.2 * wet, bend), at(far * 1.05, -0.55 - 0.3 * wet, bend * 1.6)]; // prettier-ignore
        for (let q = 0; q < 3; q++) log(b, l[q], l[q + 1], r * (1.25 - 0.3 * q), r * (0.95 - 0.3 * q), 6);
        if (k(7) < 0.7)
          stick(b, l[2], at(far + 0.35, -0.3 - 0.2 * wet, bend + 0.35 * (k(8) - 0.5)), r * 0.35);
      }
    },
  },
});
export const DOOR = HOLE; // how high the hole of `hollow` is

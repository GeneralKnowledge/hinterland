// Where people bury their dead, and what they build over what they believe: graves, a low wall with a roofed gate, a church one can walk into, a mound
// for those who fell in one fight, and what lies about where they fought. Built with a Mason in the stuff of homes.js. Each is drawn in its own frame,
// front to -z, the yard at y 0; g(x, z): how high the ground is there. What is drawn depends only on what is handed over: who lies where, how long ago, how
// well it is kept. No sign of any religion there is: sign says which of the things in rites.js it is for.
import { hash } from './random.js';
import { STONE, DAUB, WOOD, THATCH, GLOW, IRON, EARTH, OLD } from './homes.js';
import { overgrow } from './climbers.js';
import { put, rag, rock, skull, stick, antlers } from './goods.js';
import { flowers } from './cabins.js';
import { wear } from './wear.js';
import { crooked, rough, prop } from './handmade.js';

const YEAR = 96,
  no = { solid: false },
  W = { mat: WOOD },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
  RUST = rag(11),
  ASHLAR = { mat: OLD, course: 0.34 },
  level = () => 0,
  cap = v => Math.min(1, Math.max(0, v));

// ------------------------------------------------------------------ what a church is for, as something made by hand. s: how high, about.
const wheel = (b, y, s, n, r0, r1, o) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283,
      c = Math.cos(a),
      e = Math.sin(a);
    stick(b, [c * r0 * s, y + e * r0 * s, 0], [c * r1 * s, y + e * r1 * s, 0], 0.035 * s, o);
  }
};
const arc = (b, y, s, r, from, to, th, o, n = 9) => {
  for (let i = 0; i < n; i++) {
    const [p, q] = [i, i + 1].map(j => from + ((to - from) * j) / n),
      t = th * s * (0.35 + Math.sin(((i + 0.5) / n) * Math.PI));
    stick(b, [Math.cos(p) * r * s, y + Math.sin(p) * r * s, 0], [Math.cos(q) * r * s, y + Math.sin(q) * r * s, 0], t, o); // prettier-ignore
  }
};
const SIGN = {
  moon: (b, s, o) => arc(b, 0.5 * s, s, 0.36, 0.9, 5.4, 0.09, o),
  sun(b, s, o) {
    arc(b, 0.5 * s, s, 0.2, 0, 6.283, 0.05, o, 10);
    wheel(b, 0.5 * s, s, 10, 0.27, 0.45, o);
  },
  lake(b, s, o) {
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < 6; i++) {
        const y = (0.25 + 0.24 * k) * s,
          at = j => [(-0.45 + j * 0.15) * s, y + (j % 2 ? 0.07 : 0) * s, 0];
        stick(b, at(i), at(i + 1), 0.03 * s, o);
      }
  },
  wind(b, s, o) {
    for (let k = 0; k < 3; k++)
      arc(b, (0.3 + 0.2 * k) * s, s, 0.34 - 0.07 * k, 0.2 + 2 * k, 3.1 + 2 * k, 0.04, o);
  },
  tree(b, s, o) {
    stick(b, [0, 0, 0], [0, s * 0.95, 0], 0.045 * s, o);
    for (let i = 0; i < 6; i++) {
      const y = (0.3 + 0.1 * i) * s,
        e = i % 2 ? 1 : -1,
        l = (0.42 - 0.045 * i) * s;
      stick(b, [0, y, 0], [e * l, y + 0.26 * s, 0], 0.028 * s, o);
    }
  },
  stone: (b, s) => rock(put(b, 0, 0, 0, 0.4), 0.4 * s, 3, false),
  fire(b, s, o) {
    for (let i = 0; i < 5; i++)
      stick(b, [(i - 2) * 0.05 * s, 0.1 * s, 0], [(i - 2) * 0.17 * s, (0.95 - 0.16 * Math.abs(i - 2)) * s, 0], 0.05 * s, o); // prettier-ignore
  },
  earth(b, s, o) {
    arc(b, 0.12 * s, s, 0.42, 0, 3.1416, 0.06, o);
    stick(b, [0, 0.1 * s, 0], [0, 0.42 * s, 0], 0.03 * s, o);
    for (const e of [-1, 1]) stick(b, [0, 0.3 * s, 0], [e * 0.16 * s, 0.46 * s, 0], 0.03 * s, o);
  },
  stag: (b, s) => antlers(b, 0, 0.35 * s, 0),
  raven(b, s, o) {
    for (const e of [-1, 1])
      for (let i = 0; i < 4; i++)
        stick(b, [0, 0.45 * s, 0], [e * (0.5 - 0.06 * i) * s, (0.85 - 0.19 * i) * s, 0], 0.04 * s, o);
  },
  // teeth or claws, set in a half round
  wolf(b, s, o) {
    arc(b, 0.55 * s, s, 0.34, 3.3, 6.13, 0.06, o);
    for (let i = 0; i < 6; i++) {
      const x = (-0.27 + 0.108 * i) * s;
      stick(b, [x, 0.36 * s, 0], [x * 0.9, 0.62 * s, 0], 0.028 * s, { ...o, mat: DAUB });
    }
  },
  bear(b, s, o) {
    for (let i = 0; i < 5; i++) {
      const x = (-0.3 + 0.15 * i) * s;
      stick(b, [x, 0.9 * s - 0.4 * Math.abs(x), 0], [x * 0.75, 0.2 * s, 0], 0.035 * s, o);
    }
  },
  dead(b, s, o) {
    arc(b, 0.5 * s, s, 0.34, 0, 6.283, 0.035, o, 12);
    skull(put(b, 0, 0.38 * s, -0.02));
  },
};
export const sign = (b, to, s = 1, o = w) => SIGN[to]?.(b, s, o);

// ------------------------------------------------------------------ one grave. The head is at +z and whoever reads the marker stands at -z.
const LONG = 1.85;
const hump = (b, x, y, z, a, h, d, mat, seed) =>
  b.block(x, y - 0.5, z, a, h + 0.5, d, { mat, course: mat === STONE ? -1 : 0, tx: 0.45, tz: 0.72, seed, ...no }); // prettier-ignore
// days: since somebody was laid there. mark: 'board', 'stone' or 'cairn'. kept: whether anybody still sees to it. small: a child's.
export const grave = (b, o) => rough(b, hash(o.k ?? 0, 0, 1700), q => buried(q, o), 0.02);
function buried(b, { days, mark = 'board', kept = true, flowered = false, small = 1, k = 0 }) {
  const h = (n, m = 0) => hash(k, n, 1700 + m),
    old = days / YEAR,
    high = 0.4 * (1 - 0.62 * cap(old / 1.5)) * (1 - 0.85 * cap((old - 2) / 10)),
    z = LONG / 2 + 0.16;
  if (high > 0.04)
    hump(b, 0, 0, 0, 0.78 * small, high, LONG * small, days < 45 ? EARTH : STONE, 0.2 + 0.6 * h(1));
  const wood = wear('wood', days / (kept ? 14 : 6)),
    lean = (h(2) - 0.5) * (0.06 + 0.3 * cap(old / 40)),
    tip = (h(3) - 0.4) * (0.04 + 0.34 * cap(old / 50));
  if (mark === 'board' && !wood.gone) {
    const H = (0.86 + 0.2 * h(4)) * (1 - 0.35 * wood.sunk) * (0.6 + 0.4 * small),
      o = { mat: WOOD, roll: lean + 0.3 * wood.worn * (h(5) - 0.5), pitch: tip };
    b.block(0, -0.3, z, 0.44, H + 0.3, 0.07, o);
    if (h(6) < 0.6)
      put(b, 0, H - 0.02, z).block(0, 0, 0, 0.54, 0.08, 0.13, { ...o, ...no });
  } else if (mark === 'stone') {
    const H = 0.74 + 0.36 * h(4),
      o = { mat: old > 30 ? STONE : OLD, course: old > 30 ? -1 : 0, roll: lean, pitch: tip, seed: h(7) };
    b.block(0, -0.4 - 0.12 * cap(old / 60), z, 0.62, H + 0.4, 0.17, { ...o, tx: h(8) < 0.5 ? 0.62 : 0.94 });
  } else
    for (let i = 0; i < 6; i++)
      rock(put(b, (h(i, 1) - 0.5) * 0.5, i > 3 ? 0.16 : -0.02, z + (h(i, 2) - 0.5) * 0.35), 0.15 + 0.08 * h(i, 3), k + i, false); // prettier-ignore
  if (flowered) flowers(put(b, 0.1 * (h(9) - 0.5), Math.max(0, high) * 0.7, z - 0.32), k, 6, 0.17);
}

// ------------------------------------------------------------------ the churchyard. Everything is worked out from one size, so that a town can have a smaller or a larger one.
// wide, deep: the yard inside its wall. lines: how many graves lie side by side on each side of the church.
export const YARD = { wide: 31, deep: 28, lines: 4 };
export const CHURCH = { W: 7, L: 11.5, z: -4.6, tower: 3.7, door: 1.35 };
// Where plot n is, from the middle of the yard: one side of the church first, in rows from the gate on, then the other.
export function plot(n, { wide, deep, lines } = YARD) {
  const rows = Math.floor((deep - 4) / 2.7),
    side = Math.floor(n / (rows * lines)),
    i = n % lines,
    row = Math.floor(n / lines) % rows,
    from = CHURCH.W / 2 + 1.75,
    step = (wide / 2 - 1.3 - from) / (lines - 1);
  return { x: (side ? -1 : 1) * (from + i * step) + 0.3 * (hash(n, 1, 1710) - 0.5), z: -deep / 2 + 2.6 + row * 2.7 + 0.35 * (hash(n, 2, 1710) - 0.5), yaw: 0.14 * (hash(n, 3, 1710) - 0.5) }; // prettier-ignore
}
// A dry wall as high as one's hip round it, with a roofed gate in front where those who carry somebody can put them down and wait.
export const wall = (b, yard = YARD, g = level, gone = 0) =>
  rough(b, 0.37 + 0.1 * gone, q => walled(q, yard, g, gone), 0.035);
function walled(b, { wide, deep }, g, gone) {
  const X = wide / 2,
    Z = deep / 2,
    run = (ax, az, bx, bz, k) => {
      const n = Math.round(Math.hypot(bx - ax, bz - az) / 1.6);
      for (let i = 0; i < n; i++) {
        const [p, q] = [i / n, (i + 1) / n].map(t => [ax + (bx - ax) * t, az + (bz - az) * t]),
          fallen = hash(i, k, 1720) < 0.05 + 0.4 * gone,
          H = (j, e) => (fallen ? 0.28 + 0.3 * hash(j, k + e, 1721) : 0.82 + 0.14 * hash(j, k, 1722)),
          l = Math.hypot(q[0] - p[0], q[1] - p[1]),
          nx = (-(q[1] - p[1]) / l) * 0.24,
          nz = ((q[0] - p[0]) / l) * 0.24,
          y0 = g(...p),
          y1 = g(...q),
          at = (o, y, s) => [o[0] + nx * s, y, o[1] + nz * s];
        b.hex([at(p, y0 - 0.5, -1), at(q, y1 - 0.5, -1), at(q, y1 - 0.5, 1), at(p, y0 - 0.5, 1), at(p, y0 + H(i, 0), -0.75), at(q, y1 + H(i + 1, 5), -0.75), at(q, y1 + H(i + 1, 5), 0.75), at(p, y0 + H(i, 0), 0.75)], { mat: STONE, seed: hash(i, k, 1723) }); // prettier-ignore
        if (fallen)
          for (let j = 0; j < 3; j++) {
            const u = hash(i, j, 1724 + k),
              v = (j % 2 ? 1 : -1) * (2 + 2 * hash(i, j, 1725 + k)),
              x = p[0] + (q[0] - p[0]) * u + nx * v,
              z = p[1] + (q[1] - p[1]) * u + nz * v;
            rock(put(b, x, g(x, z) - 0.03, z), 0.13 + 0.1 * u, i + j, false);
          }
      }
    };
  run(-X, -Z, -1.3, -Z, 1);
  run(1.3, -Z, X, -Z, 2);
  run(X, -Z, X, Z, 3);
  run(X, Z, -X, Z, 4);
  run(-X, Z, -X, -Z, 5);
  const y = g(0, -Z);
  for (const x of [-1.25, 1.25])
    for (const z of [-0.75, 0.75]) b.block(x, y - 0.5, -Z + z, 0.17, 2.65, 0.17, W);
  for (const x of [-1.25, 1.25]) {
    b.block(x, y + 2.05, -Z, 0.16, 0.15, 1.9, w);
    b.block(x * 0.9, y + 0.4, -Z, 0.26, 0.07, 1.4, w); // to sit on, or to rest a load
  }
  if (gone < 0.8)
    for (const e of [-1, 1]) {
      const A = [[0, y + 3, -Z - 1.15], [e * 1.75, y + 2.05, -Z - 1.15], [e * 1.75, y + 2.05, -Z + 1.15], [0, y + 3, -Z + 1.15]]; // prettier-ignore
      b.hex([...A, ...A.map(q => [q[0], q[1] + 0.16, q[2]])], { mat: THATCH, ...no, seed: 0.3 });
    }
}

// The church. to: what it is for. done: how far it is built, 0 to 1. cared: 1 mended every spring, 0 nobody has been here for years.
// k: which one of them it is. Benches on both sides of an aisle; whoever speaks stands before the table at the far end.
// Built by people who took their time, so it leans less than their houses; the longer nobody mends it the more, and what one bumps into with it.
export function church(b, o) {
  const { cared = 1, k = 0, size = CHURCH } = o,
    long = size.L + size.tower,
    z = size.z + long / 2;
  b.stretch = 3;
  crooked(
    put(b, 0, 0, z),
    { seed: hash(k, 6, 1730), years: 1 - 0.7 * cap(cared), means: 0.3 + 0.5 * cap(cared), much: 0.45, W: size.W, D: long, H: 3.2, top: 6.5, turned: true }, // prettier-ignore
    q => raised(put(q, 0, 0, -z), o),
  );
}
function raised(b, { to = 'sun', done = 1, cared = 1, k = 0, size = CHURCH, lit = true }) {
  const { W: A, L, z: z0, tower: T, door } = size,
    t = 0.6,
    H = 3.1 + 0.3 * hash(k, 1, 1730),
    R = 2.9 + 0.5 * hash(k, 2, 1730),
    z1 = z0 + L,
    h = H * cap(done / 0.4),
    gone = cared > 0.45 ? 0 : cap((0.45 - cared) / 0.45),
    stone = hash(k, 3, 1730) < 0.5 ? { mat: STONE } : ASHLAR,
    roof = hash(k, 4, 1730) < 0.55 ? THATCH : WOOD,
    n = Math.max(2, Math.round((L - 2) / 2.9)); // windows on each side
  // the floor, and a wall in pieces, so that light falls through the windows
  b.box(-A / 2, A / 2, -0.7, 0.05, z0, z1, { mat: OLD, course: 0.7 });
  const piece = (x0, x1, y0, y1, za, zb) => {
    y1 = Math.min(y1, h);
    if (y1 - y0 > 0.05) b.box(x0, x1, y0, y1, za, zb, stone);
  };
  const LOW = 1.35,
    HIGH = 2.55,
    slit = 0.42;
  for (const e of [-1, 1]) {
    const x0 = e < 0 ? -A / 2 : A / 2 - t,
      x1 = x0 + t;
    let was = z0;
    for (let i = 0; i < n; i++) {
      const z = z0 + 1.1 + ((L - 2.2) * (i + 0.5)) / n;
      piece(x0, x1, -0.9, 9, was, z - slit / 2);
      piece(x0, x1, -0.9, LOW, z - slit / 2, z + slit / 2);
      if (h > HIGH) piece(x0, x1, HIGH, 9, z - slit / 2, z + slit / 2);
      was = z + slit / 2;
      if (h >= H) {
        b.box(x0 - 0.05, x1 + 0.05, LOW - 0.1, LOW, z - slit / 2 - 0.12, z + slit / 2 + 0.12, { mat: OLD, ...no }); // prettier-ignore
        b.box(x0 - 0.04, x1 + 0.04, HIGH, HIGH + 0.2, z - slit / 2 - 0.14, z + slit / 2 + 0.14, { mat: OLD, ...no }); // prettier-ignore
      }
    }
    piece(x0, x1, -0.9, 9, was, z1);
    for (let i = 0; i <= n; i++)
      if (h > 2) b.block(e * (A / 2 + 0.2), -0.7, z0 + 1.1 + ((L - 2.2) * i) / n, 0.55, 2.7, 0.6, { ...stone, tx: 0.55, dx: -e * 0.1 }); // prettier-ignore
  }
  for (const e of [-1, 1]) piece(e < 0 ? -A / 2 + t : door / 2, e < 0 ? -door / 2 : A / 2 - t, -0.9, 9, z0, z0 + t); // prettier-ignore
  if (h > 2.25) piece(-door / 2, door / 2, 2.25, 9, z0, z0 + t);
  piece(-A / 2 + t, A / 2 - t, -0.9, 9, z1 - t, z1);
  if (h >= H) {
    // both ends, up under the roof
    for (const [za, zb] of [[z0, z0 + t], [z1 - t, z1]]) // prettier-ignore
      b.hex([[-A / 2, H, za], [A / 2, H, za], [A / 2, H, zb], [-A / 2, H, zb], [-0.12, H + R * 0.97, za], [0.12, H + R * 0.97, za], [0.12, H + R * 0.97, zb], [-0.12, H + R * 0.97, zb]], stone); // prettier-ignore
    for (const e of [-1, 1]) b.block(e * (door / 2 + 0.13), -0.2, z0 - 0.04, 0.26, 2.5, 0.2, { mat: OLD, course: 0.4, ...no }); // prettier-ignore
    b.block(0, 2.25, z0 - 0.05, door + 0.7, 0.3, 0.24, { mat: OLD, ...no });
    sign(put(b, 0, H + 0.2, z0 - 0.1), to, 1.4, { mat: OLD, ...no }); // prettier-ignore
  }
  // beams, and a roof that loses its skin where nobody mends it
  if (done > 0.45) {
    const m = 6,
      over = 0.45,
      slope = R / (A / 2);
    for (let i = 0; i <= m; i++) {
      const z = z0 + 0.35 + ((L - 0.7) * i) / m;
      for (const e of [-1, 1]) stick(b, [e * (A / 2 - 0.1), H, z], [0, H + R - 0.1, z], 0.08);
      if (i % 2) b.block(0, H + 0.02, z, A - 0.8, 0.17, 0.17, w);
    }
    if (done > 0.65)
      for (const e of [-1, 1])
        for (let i = 0; i < m; i++) {
          if (hash(i, e + 3 + k, 1731) < gone * 0.75 || (done < 1 && i / m > (done - 0.65) / 0.35)) continue;
          const za = z0 - 0.35 + ((L + 0.6) * i) / m,
            zb = za + (L + 0.6) / m,
            y = H - over * slope,
            q = [[e * (A / 2 + over), y, za], [e * (A / 2 + over), y, zb], [0, H + R, zb], [0, H + R, za]]; // prettier-ignore
          b.hex([...q, ...q.map(p => [p[0], p[1] + (roof === THATCH ? 0.32 : 0.14), p[2]])], { mat: roof, ...no, seed: 0.4 + 0.03 * i }); // prettier-ignore
        }
    // where it leaked it has been done again, by those who still come, in what they had
    if (done === 1 && gone < 0.5)
      for (let i = 0; i < Math.round(3 * (1 - cared) + hash(k, 7, 1730)); i++) {
        const e = hash(i, k + 1, 1735) < 0.5 ? -1 : 1,
          za = z0 + 0.6 + (L - 3.4) * hash(i, k + 2, 1735),
          zb = za + 1.3 + 0.9 * hash(i, k + 3, 1735),
          u0 = 0.15 + 0.35 * hash(i, k + 4, 1735),
          thick = roof === THATCH ? 0.32 : 0.14,
          at = (u, z) => [e * (A / 2 + over) * (1 - u), H - over * slope + (R + over * slope) * u + thick - 0.03, z], // prettier-ignore
          q = [at(u0, za), at(u0 - 0.02, zb), at(u0 + 0.27, zb - 0.06), at(u0 + 0.3, za + 0.05)];
        b.hex([...q, ...q.map(p => [p[0], p[1] + 0.09, p[2]])], { mat: roof, course: 0.9, ...no, seed: hash(i, k, 1736) }); // prettier-ignore
      }
    if (gone < 0.3 && done === 1) b.block(0, H + R + (roof === THATCH ? 0.2 : 0.06), z0 + L / 2, 0.36, 0.18, L + 0.5, { mat: roof, ...no }); // prettier-ignore
    if (done === 1)
      b.solidOnly([
        ...[[-A / 2, z0], [A / 2, z0], [A / 2, z1], [-A / 2, z1]].map(([x, z]) => [x, H, z]), // prettier-ignore
        ...[[-0.1, z0], [0.1, z0], [0.1, z1], [-0.1, z1]].map(([x, z]) => [x, H + R, z]), // prettier-ignore
      ]);
  }
  // the tower, with room for a bell
  const tz = z1 + T / 2 - 0.05,
    up = 7.6 + 1.2 * hash(k, 5, 1730),
    th = up * cap((done - 0.3) / 0.6);
  if (th > 0.4) b.block(0, -0.9, tz, T, th + 0.9, T, { ...stone, tx: 0.94, tz: 0.94 });
  if (done > 0.95) {
    const s = T * 0.94;
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        b.block(x * (s / 2 - 0.35), up, tz + z * (s / 2 - 0.35), 0.7, 1.75, 0.7, stone);
    b.block(0, up + 1.7, tz, s + 0.1, 0.28, s + 0.1, { mat: WOOD });
    b.block(0, up + 0.75, tz, 0.72, 0.72, 0.72, { ...I, tx: 0.55, tz: 0.55 });
    b.block(0, up + 1.45, tz, 0.12, 0.3, 0.12, w);
    b.block(0, up + 1.95, tz, s + 0.7, 1.7, s + 0.7, { mat: roof, tx: 0.03, tz: 0.03 });
    sign(put(b, 0, up + 3.55, tz), to, 0.9, I);
  }
  if (done < 1) {
    // poles, and what is to be built with
    for (const e of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const z = z0 + 0.6 + (i * (L - 1.2)) / 3;
        stick(b, [e * (A / 2 + 1), 0, z], [e * (A / 2 + 1), 3.9, z], 0.05);
        stick(b, [e * (A / 2 + 1.1), 1.9, z], [e * (A / 2 - 0.2), 1.9, z], 0.035);
        if (i) b.block(e * (A / 2 + 0.75), 1.93, z - (L - 1.2) / 6, 0.5, 0.05, (L - 1.2) / 3, w);
      }
    for (let i = 0; i < 9; i++)
      b.block(-1.6 + 0.62 * (i % 4) + 0.1 * hash(i, 1, 1732), 0.3 * Math.floor(i / 4), z0 - 2.2, 0.55, 0.3, 0.42, { mat: OLD, ...no }); // prettier-ignore
    return;
  }
  // whoever was afraid for the wall leaned what they had against it, between two of its feet
  if (cared < 0.6) {
    const e = hash(k, 8, 1730) < 0.5 ? -1 : 1;
    for (const i of [0, 1]) {
      const z = z0 + 1.1 + ((L - 2.2) * (i + 0.72)) / n;
      prop(b, [e * (A / 2 + 1.25), -0.1, z], [e * (A / 2 + 0.03), 2.75, z + 0.1], 0.08);
    }
  }
  // inside
  for (const e of [-1, 1])
    for (let i = 0; i < pews(size); i++) {
      const p = { x: e * (A / 4 + 0.2), z: z0 + 2.2 + i * 1.45 };
      if (hash(i, e + 9 + k, 1733) < gone * 0.7) continue;
      const roll = gone * 0.3 * (hash(i, e + 2, 1734) - 0.5);
      b.block(p.x, 0.42, p.z, A / 2 - 1.5, 0.07, 0.32, { mat: WOOD, roll });
      for (const x of [-1, 1]) b.block(p.x + x * (A / 4 - 1), 0.05, p.z, 0.08, 0.38, 0.28, w);
    }
  b.block(0, 0.05, z1 - 1.5, 1.7, 0.92, 0.75, { mat: OLD, course: 0.46 });
  b.block(0, 0.97, z1 - 1.5, 2, 0.12, 0.95, { mat: OLD });
  if (gone < 0.6) b.block(0, 1.095, z1 - 1.5, 0.7, 0.012, 0.97, rag(5));
  // the sign, before a pale cloth, so that it can be seen from the door
  if (gone < 0.8) b.block(0, 1.35, z1 - t - 0.04, 2.1, 2.1, 0.03, rag(5));
  sign(put(b, 0, 1.6, z1 - t - 0.12), to, 1.6);
  if (gone < 0.3)
    for (const x of [-0.78, 0.78]) {
      b.block(x, 1.09, z1 - 1.5, 0.07, 0.24, 0.07, { mat: DAUB, ...no });
      if (lit) b.block(x, 1.33, z1 - 1.5, 0.03, 0.08, 0.03, { mat: GLOW, ...no, tx: 0.2, tz: 0.2 });
    }
}
const pews = ({ L }) => Math.max(1, Math.floor((L - 5) / 1.45));
// Where people are during a service, from the middle of the yard: { x, z }, all of them looking to +z. n 0 is whoever speaks, who looks at the others.
export function place(n, size = CHURCH) {
  if (!n) return { x: 0, z: size.z + size.L - 2.35 };
  const i = n - 1,
    rows = pews(size),
    r = rows - 1 - (Math.floor(i / 4) % rows);
  return { x: [-1.35, 1.35, -2.25, 2.25][i % 4] * (size.W / 7), z: size.z + 2.75 + r * 1.45 };
}
// Ivy on a church: hand it over as `green` with the Mason it grows on. It climbs outside, on the tower first.
export const green = (b, { cared = 1, seed = 0.4, g = level, size = CHURCH }) => {
  const out = b.solids.filter(s => (s.mat === STONE || s.mat === OLD) && (s.lo[2] > size.z + size.L - 0.4 || (s.lo[0] * s.hi[0] > 0 && Math.min(Math.abs(s.lo[0]), Math.abs(s.hi[0])) > size.W / 2 - 0.35))); // prettier-ignore
  return overgrow(out, { seed, floor: g, strands: Math.round(50 * (1 - cared)), ivy: Math.round(8 + 60 * (1 - cared)), tufts: Math.round(5 + 50 * (1 - cared)), long: 2 }); // prettier-ignore
};

// ------------------------------------------------------------------ somebody whom nobody buried, once the crows and the summer are through with them
// j: where neck, crown, hips, and then left and right shoulder, elbow, wrist, hip, knee and ankle ended up, [x, z] each in centimetres, in their own frame,
// as laid.js has it; without, on their back. days: since they died. The bones lie as they lay, a few of them carried off; the cloth goes long before them.
const LAID = [[0, 48], [4, 68], [0, 0], [-19, 45], [-34, 20], [-46, -2], [19, 45], [40, 34], [30, 58], [-10, -3], [-22, -44], [-14, -84], [10, -3], [16, -46], [24, -86]]; // prettier-ignore
// g(x, z): how high the ground is there, from where they lie. lost: what had been cut off them, as wounds.js has it: [{ what, side, low }].
export function skeleton(b, { days, k = 0, j = LAID, helmet = false, g = level, lost = [] }) {
  const h = (n, m = 0) => hash(k, n, 1770 + m),
    { worn, sunk } = wear('bone', days),
    bone = { mat: DAUB, tone: 0.9, ...no },
    low = 0.045 - 0.07 * sunk,
    p = j.map(([x, z]) => [x / 100, z / 100]),
    at = ([x, z], y = low) => [x, y + g(x, z), z],
    // the upper bone of a limb goes only with the whole of it, the lower one always
    without = (what, side, upper) => lost.some(o => o.what === what && (!side || o.side === side) && !(upper && o.low)), // prettier-ignore
    limb = (a, c, r, n) => {
      if (without(a < 9 ? 'arm' : 'leg', a < 6 || (a > 8 && a < 12) ? -1 : 1, a % 3 === 0)) return;
      if (h(n) < 0.08 + 0.5 * worn) return;
      // knocked a little out of place where they met
      const o = m => (h(n, m) - 0.5) * (0.05 + 0.2 * worn);
      const A = at([p[a][0] + o(1), p[a][1] + o(2)]),
        C = at([p[c][0] + o(3), p[c][1] + o(4)], low + 0.02 * h(n, 5)),
        on = t => A.map((v, i) => v + (C[i] - v) * t);
      b.round(on(0.04), on(0.96), r, r * 0.85, bone, 5);
      for (const [t, u] of [[0, 0.11], [0.9, 1]]) b.round(on(t), on(u), r * 1.6, r * 1.45, bone, 5); // prettier-ignore
    };
  const [neck, crown, hips] = p,
    dx = neck[0] - hips[0],
    dz = neck[1] - hips[1],
    l = Math.hypot(dx, dz) || 1,
    [ux, uz] = [dx / l, dz / l],
    on = (t, side, y) => at([hips[0] + dx * t - uz * side, hips[1] + dz * t + ux * side], y);
  stick(b, on(0, 0, low), on(1, 0, low + 0.02), 0.022, bone);
  const flat = 0.5 * worn + 0.25 * Math.min(1, days / 60);
  for (let i = 0; i < 6; i++)
    for (const e of [-1, 1]) {
      if (h(i, 6 + e) < 0.1 + 0.6 * worn) continue;
      const t = 0.42 + 0.092 * i,
        w = (0.125 - 0.006 * Math.abs(i - 2) * i) * (1 + 0.3 * flat),
        up = low + 0.15 * (1 - flat);
      stick(b, on(t, 0, low), on(t, e * w, low + 0.07 * (1 - flat)), 0.009, bone);
      stick(b, on(t, e * w, low + 0.07 * (1 - flat)), on(t + 0.03, e * 0.03, up), 0.008, bone);
    }
  put(b, hips[0], g(...hips) + low - 0.04, hips[1], Math.atan2(ux, uz)).block(0, 0, 0, 0.27, 0.09, 0.13, { ...bone, tx: 0.7, tz: 0.6 }); // prettier-ignore
  for (const [a, c, r] of [[3, 4, 0.017], [4, 5, 0.013], [6, 7, 0.017], [7, 8, 0.013], [9, 10, 0.022], [10, 11, 0.017], [12, 13, 0.022], [13, 14, 0.017]]) limb(a, c, r, a + 10); // prettier-ignore
  if (!without('head')) {
    const head = put(
      b,
      crown[0],
      g(...crown) + low - 0.03,
      crown[1],
      Math.atan2(-ux, -uz) + 2.4 * (h(30) - 0.5),
    );
    const smooth = rag(5);
    for (const [z, R, Z, Q] of [[0.1, 0.045, 0.06, 0.078], [0.06, 0.078, -0.03, 0.08], [-0.03, 0.08, -0.075, 0.062]]) head.round([0, 0.075, z], [0, 0.075, Z], R, Q, smooth, 9); // prettier-ignore
    head.block(0, 0, -0.095, 0.085, 0.085, 0.055, { ...smooth, tx: 0.85 });
    if (h(35) < 0.7) head.block(0, -0.012, -0.085, 0.075, 0.025, 0.085, { ...smooth, tx: 0.8 });
    for (const e of [-0.026, 0.026]) head.block(e, 0.066, -0.108, 0.03, 0.028, 0.03, rag(15));
    if (helmet) relic(put(b, crown[0] + 0.34 * (h(31) - 0.5), g(...crown) + low - 0.03, crown[1] + 0.2, 3 * h(32)), { what: 'helmet', worn: wear('iron', days).worn, i: k }); // prettier-ignore
  }
  // rags, over the hips and one side of the ribs, and a sleeve
  const cloth = wear('cloth', days);
  if (cloth.gone) return;
  const less = 1 - 0.6 * cloth.worn,
    yaw = Math.atan2(ux, uz),
    dye = rag([8, 5, 12, 8][k % 4]);
  for (const [t, side, a, c, up] of [
    [-0.12, 0.03, 0.4, 0.5, 0.1],
    [0.5, 0.1, 0.22, 0.42, 0.11],
    [0.66, -0.13, 0.17, 0.3, 0.09],
    [-0.75, 0.16, 0.2, 0.3, 0.05],
  ]) {
    // in strips that hang over what is under them, no two of them as long as each other
    const n = 4,
      q = Math.round(50 + 40 * t),
      A = a * less,
      e = m => c * less * (0.32 + 0.3 * h(q, m)),
      hang = m => 0.012 + up * Math.sin((Math.PI * (m + 0.4)) / (n + 0.8)) * (0.7 + 0.5 * h(q + 1, m)),
      w = yaw + 0.7 * (h(q, 20) - 0.5),
      [cx, , cz] = on(t, side, 0),
      P = (x, y, z) =>
        at([cx + x * Math.cos(w) + z * Math.sin(w), cz - x * Math.sin(w) + z * Math.cos(w)], y);
    for (let m = 0; m < n; m++) {
      const [x, X] = [m, m + 1].map(m => (m / n - 0.5) * A),
        top = [P(x, hang(m), -e(m)), P(X, hang(m + 1), -e(m + 1)), P(X, hang(m + 1) * 0.9, e(m + 6)), P(x, hang(m) * 0.9, e(m + 5))]; // prettier-ignore
      b.hex([...top.map(p => [p[0], p[1] - 0.014, p[2]]), ...top], dye);
    }
  }
}

// ------------------------------------------------------------------ those who fell in one fight
// All of them under one mound. n: how many. name: whether it has been given a stone. Everything on it is low: it is something one walks past.
export const broad = n => 1 + 0.45 * Math.sqrt(n);
export function mound(b, { n, days, k = 0, g = level, named = false, dry = 0.5 }) {
  const R = broad(n),
    old = days / YEAR,
    H = (0.35 + 0.2 * R) * (1 - 0.45 * cap(old / 4)),
    m = 12,
    long = 1.45,
    mat = days < 45 ? { mat: EARTH } : dry > 0.7 ? { mat: STONE, course: -2 } : { mat: STONE, course: -1 },
    at = (i, r, y) => {
      const a = ((i % m) / m) * 6.283,
        q = r * (0.93 + 0.14 * hash(i % m, k, 1740)),
        x = Math.cos(a) * q * R * long,
        z = Math.sin(a) * q * R;
      return [x, (y < 0 ? g(x, z) - 0.3 : g(0, 0) + y * H) + 0, z];
    };
  const rings = [[1.06, -1], [0.78, 0.55], [0.4, 0.92], [0.02, 1]]; // prettier-ignore
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < m; i++) {
      const [[r0, y0], [r1, y1]] = [rings[j], rings[j + 1]],
        q = [at(i, r0, y0), at(i + 1, r0, y0), at(i + 1, r1, y1), at(i, r1, y1)];
      b.hex([...q.map(p => [p[0] * 0.98, p[1] - 0.35, p[2] * 0.98]), ...q], { ...mat, seed: 0.35 }); // prettier-ignore
    }
  for (let i = 0; i < 7; i++) {
    const a = 6.283 * hash(i, k, 1741),
      x = Math.cos(a) * R * long * 1.12,
      z = Math.sin(a) * R * 1.12;
    rock(put(b, x, g(x, z) - 0.06, z, a), 0.16 + 0.2 * hash(i, k, 1742), i + k);
  }
  const top = g(0, 0) + H - 0.1;
  if (named && old > 0.4) {
    b.block(0.1, top - 0.5, 0, 0.62, 1.95, 0.34, { mat: STONE, course: -1, tx: 0.7, tz: 0.8, roll: 0.05 * (hash(k, 1, 1743) - 0.5) }); // prettier-ignore
  } else if (!wear('wood', days).gone) {
    // until then somebody's spear, with what was left of a cloak
    const { worn } = wear('wood', days);
    stick(b, [0, top - 0.3, 0], [0.12 + 0.5 * worn, top + 1.7 - 0.5 * worn, 0.05], 0.022);
    if (!wear('cloth', days).gone) b.block(0.1 + 0.3 * worn, top + 0.95 - 0.3 * worn, 0.05, 0.34, 0.5, 0.03, rag(3, { tx: 0.6 })); // prettier-ignore
  }
}
// What lies about where they fought: { i, what, stuff, x, z, yaw, worn, sunk }, less of it every week. The good things are gone before the dead are buried, and
// what is left is rust, rot and bone. spread: metres. After some ten years one has to know that there was anything.
const LEFT = { shield: 'wood', shaft: 'wood', arrow: 'wood', cloak: 'cloth', blade: 'iron', helmet: 'iron', head: 'iron', bones: 'bone', skull: 'bone' }, // prettier-ignore
  KEPT = {
    blade: 0.42,
    helmet: 0.25,
    head: 0.6,
    shield: 0.5,
    cloak: 0.25,
    bones: 0.85,
    skull: 0.7,
    shaft: 0.8,
    arrow: 0.8,
  }; // how much of it nobody wanted
export function strewn({ n, days, k = 0, dry = 0.5, taken = [] }) {
  const kinds = Object.keys(LEFT),
    many = Math.min(46, 12 + 2 * n),
    spread = 3.5 + 1.2 * Math.sqrt(n),
    l = [];
  for (let i = 0; i < many; i++) {
    const h = m => hash(i, k, 1750 + m),
      what = kinds[Math.floor(h(1) * kinds.length)],
      stuff = LEFT[what],
      old = days * (0.8 + 0.4 * h(2)), // two things of a kind do not go at the same time
      { worn, sunk, gone } = wear(stuff, old, dry);
    if (gone || taken.includes(i)) continue;
    if (stuff === 'bone' ? days < 24 : h(3) > KEPT[what] && days > 1 + 9 * h(4)) continue;
    const a = 6.283 * h(5),
      r = broad(n) * 1.5 + 0.8 + spread * h(6) ** 0.7;
    l.push({ i, what, stuff, x: Math.cos(a) * r * 1.2, z: Math.sin(a) * r, yaw: 6.283 * h(7), worn, sunk });
  }
  return l;
}
export function relic(b, { what, worn, i }) {
  const iron = worn > 0.45 ? RUST : I,
    h = m => hash(i, m, 1760);
  if (what === 'shield') {
    // round, of boards, one or two of them missing
    for (let j = 0; j < 5; j++) {
      if (h(j) < 0.15 + 0.5 * worn) continue;
      const x = (j - 2) * 0.155,
        l = 2 * Math.sqrt(0.16 - x * x);
      b.block(x, 0.03 + 0.02 * h(j + 9), 0.1 * (h(j + 20) - 0.5) * worn, 0.15, 0.035, l, {
        ...w,
        roll: 0.09,
      });
    }
    b.block(0, 0.06, 0, 0.16, 0.07, 0.16, { ...iron, tx: 0.5, tz: 0.5 });
  } else if (what === 'shaft') {
    stick(b, [-0.75, 0.04, 0], [0.35, 0.05, 0.05], 0.018);
    if (h(1) < 0.5) stick(b, [0.5, 0.03, 0.2], [0.95, 0.04, 0.05], 0.018);
  } else if (what === 'arrow') {
    const up = worn < 0.7;
    for (let j = 0; j < 3; j++) {
      const x = 0.7 * (h(j) - 0.5),
        z = 0.7 * (h(j + 4) - 0.5);
      stick(b, [x, 0, z], up ? [x + 0.14, 0.5 - 0.15 * j, z + 0.1] : [x + 0.5, 0.03, z + 0.2], 0.008);
      if (up) b.block(x + 0.13, 0.4 - 0.15 * j, z + 0.09, 0.05, 0.1, 0.012, { mat: DAUB, ...no });
    }
  } else if (what === 'cloak')
    b.block(0, -0.03, 0, 0.95, 0.09, 0.7, rag([3, 1, 2, 9][i % 4], { tx: 0.8, tz: 0.6, roll: 0.05 })); // prettier-ignore
  else if (what === 'blade') {
    const up = h(1) < 0.5, // stuck in the ground, the way it was let go
      o = up ? put(b, 0, 0, 0) : b,
      l = h(2) < 0.45 ? 0.42 : 0.74; // many are broken
    if (up) {
      stick(o, [0, -0.1, 0], [0.13, l, 0.05], 0.028, iron);
      stick(o, [0.05, l - 0.02, 0.05], [0.21, l + 0.02, 0.05], 0.018, iron);
      stick(o, [0.13, l, 0.05], [0.155, l + 0.14, 0.06], 0.02);
    } else {
      o.block(0, 0.03, 0, 0.07, 0.025, l, { ...iron, pitch: -0.12 });
      o.block(0, 0.015, -l / 2, 0.2, 0.03, 0.035, iron);
      o.block(0, 0.015, -l / 2 - 0.09, 0.032, 0.032, 0.15, w);
    }
  } else if (what === 'helmet') {
    b.block(0, 0, 0, 0.27, 0.12, 0.3, { ...iron, roll: 0.3 });
    b.block(-0.03, 0.11, 0, 0.26, 0.11, 0.28, { ...iron, roll: 0.3, tx: 0.45, tz: 0.45 });
  } else if (what === 'head') b.block(0, 0.02, 0, 0.055, 0.016, 0.24, { ...iron, tx: 0.9 });
  else {
    if (what === 'skull') skull(put(b, 0, 0.05, 0));
    const o = { mat: DAUB, ...no };
    stick(b, [-0.3, 0.03, 0.2], [0.12, 0.03, 0.32], 0.02, o);
    if (what === 'bones') {
      stick(b, [-0.2, 0.03, -0.1], [0.24, 0.04, -0.2], 0.022, o);
      // ribs, standing out of the grass
      for (let j = 0; j < 6; j++) {
        const z = -0.02 + 0.08 * j,
          s = 1 - 0.05 * Math.abs(j - 2);
        for (const e of [-1, 1]) {
          stick(b, [e * 0.17 * s, -0.02, z], [e * 0.15 * s, 0.17 * s, z], 0.013, o);
          stick(b, [e * 0.15 * s, 0.17 * s, z], [e * 0.02, 0.27 * s, z], 0.012, o);
        }
      }
      stick(b, [0, 0.26, -0.06], [0, 0.24, 0.44], 0.024, o);
    }
  }
}
// The whole of a field in one piece. Gives what lies there, so that a game knows what can be picked up.
export function field(b, o) {
  const g = o.g ?? level,
    l = strewn(o);
  mound(b, o);
  for (const x of l) relic(put(b, x.x, g(x.x, x.z) + 0.03 - 0.1 * x.sunk, x.z, x.yaw), x);
  if (o.days < 2)
    // not all of them are under it yet
    for (let i = 0; i < Math.min(6, o.n); i++) {
      const x = (i - 2.5) * 0.85,
        z = -broad(o.n) - 1.7;
      b.block(x, g(x, z) - 0.1, z, 0.46, 0.3, 1.7, rag([5, 8, 5][i % 3], { tx: 0.6, tz: 0.85 }));
    }
  return l;
}

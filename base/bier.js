// What a great funeral carries and stands on, drawn with a Mason: a shut coffin, an open bier, what either of them is set down on, the steps from which somebody speaks, and a
// pyre. Each in its own frame: the middle at the origin, y = 0 its underside, the feet towards -z, which is the way it is carried. Where each is, and when, says funeral.js.
import { WOOD, IRON, BURNT, STONE, GLOW } from './stuff.js';
import { stick, rag } from './goods.js';
import { hash } from './random.js';

const w = { mat: WOOD, solid: false },
  I = { mat: IRON, solid: false },
  { sin, cos, PI, min } = Math;
export const LONG = 2.05;

// A cloth over something: across, how it falls to both sides. edge: a stripe along its hem.
function pall(b, { wide, long, high, falls, dye, edge, k = 0 }) {
  const row = z =>
    [-1, -0.99, -0.6, 0, 0.6, 0.99, 1].map((u, i) => {
      const side = i === 0 || i === 6,
        f = 0.02 * sin(z * 9 + i * 2 + k);
      return [u * (wide / 2 + 0.015) + (side ? Math.sign(u) * (0.03 + f) : 0), side ? high - falls - 0.03 * hash(i, Math.round(z * 10), 2621) : high + 0.012 + (i === 3 ? 0.02 : 0), z]; // prettier-ignore
    });
  const n = 9;
  for (let j = 0; j < n; j++) {
    const a = row(-long / 2 + (long * j) / n),
      c = row(-long / 2 + (long * (j + 1)) / n);
    for (let i = 0; i < 6; i++) {
      const hem = (i === 0 || i === 5) && edge !== undefined;
      const q = [a[i], a[i + 1], c[i + 1], c[i]],
        d = i === 0 ? [-0.012, 0] : i === 5 ? [0.012, 0] : [0, 0.012];
      b.hex(
        [...q, ...q.map(p => [p[0] + d[0], p[1] + d[1], p[2]])].map(p => [...p]),
        rag(dye),
      );
      if (hem) {
        const [t, u] = i === 0 ? [a[0], c[0]] : [a[6], c[6]];
        stick(b, [t[0] + d[0], t[1] + 0.03, t[2]], [u[0] + d[0], u[1] + 0.03, u[2]], 0.02, rag(edge));
      }
    }
  }
}
// dye, edge: the colours of its cloth (DYES, homes.js); rank: 0..1, how much was spent on it; crown: what they wore lies on it.
export function coffin(b, { dye = 6, edge = 14, rank = 1, crown = false } = {}) {
  const H = 0.44,
    L = LONG,
    // along it, and how wide: narrow at the feet, widest at the shoulders
    at = [[-L / 2, 0.36], [L * 0.22, 0.58], [L / 2, 0.38]]; // prettier-ignore
  for (let i = 0; i < 2; i++) {
    const [z, a] = at[i],
      [y, c] = at[i + 1],
      up = 0.36;
    b.hex([[-a / 2, 0, z], [a / 2, 0, z], [c / 2, 0, y], [-c / 2, 0, y], [-a / 2, up, z], [a / 2, up, z], [c / 2, up, y], [-c / 2, up, y]], w); // prettier-ignore
    // the lid, a little wider, and lower towards its sides
    b.hex([[-a / 2 - 0.02, up, z], [a / 2 + 0.02, up, z], [c / 2 + 0.02, up, y], [-c / 2 - 0.02, up, y], [-a / 3, H, z], [a / 3, H, z], [c / 3, H, y], [-c / 3, H, y]], { ...w, seed: 0.7 }); // prettier-ignore
  }
  for (const s of [-1, 1]) {
    stick(b, [s * 0.36, 0.0, -L / 2 - 0.36], [s * 0.36, 0.0, L / 2 + 0.36], 0.032, w); // the poles, on the shoulders
    for (const z of [-0.6, 0, 0.6]) stick(b, [s * 0.36, 0.01, z], [s * 0.26, 0.05, z], 0.02, I);
  }
  if (rank > 0.25)
    pall(b, { wide: 0.6, long: L * (rank > 0.6 ? 0.86 : 0.5), high: H, falls: 0.3, dye, edge });
  if (crown) {
    // on a small cushion
    b.block(0, H + 0.03, 0.25, 0.3, 0.07, 0.26, rag(edge));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 2 * PI,
        c = ((i + 1) / 10) * 2 * PI,
        p = (a, y) => [cos(a) * 0.09, H + 0.1 + y, 0.25 + sin(a) * 0.09];
      stick(b, p(a, 0.02), p(c, 0.02), 0.012, { mat: GLOW, solid: false, thin: 0.3 });
      if (i & 1) stick(b, p(a, 0.02), p(a, 0.09), 0.009, { mat: GLOW, solid: false, thin: 0.3 });
    }
  }
  return b;
}
// Somebody under a cloth, lying on boards with a pole along each side. small: 0..1, how small they are.
export function bier(b, { dye = 5, edge, small = 0, flowers = 8 } = {}) {
  for (const s of [-1, 1])
    stick(b, [s * 0.36, 0, -LONG / 2 - 0.36], [s * 0.36, 0, LONG / 2 + 0.36], 0.032, w);
  for (let i = 0; i < 7; i++) b.block((hash(i, 1, 2622) - 0.5) * 0.03, 0.02, -0.9 + i * 0.3, 0.74, 0.035, 0.22, { ...w, seed: hash(i, 2, 2622) }); // prettier-ignore
  shroud(b, 0.055, { dye, edge, small });
  // what people have laid on it on the way: a stalk and a few petals each
  for (let i = 0; i < flowers; i++) {
    const h = n => hash(i, n, 2623),
      k = 1 - 0.45 * small,
      z = (-0.7 + 1.25 * h(3)) * k,
      x = (h(1) - 0.5) * 0.3 * k,
      y = 0.055 + tall(z / k, x / k) * k + 0.012,
      a = 6.28 * h(5),
      dye = [3, 5, 14, 9][Math.floor(4 * h(4))];
    b.round([x, y, z], [x + 0.13 * cos(a), y - 0.01, z + 0.13 * sin(a)], 0.004, 0.003, rag(2), 3);
    for (let j = 0; j < 3; j++) b.block(x + 0.012 * cos(j * 2.1 + a), y - 0.006 + 0.004 * j, z + 0.012 * sin(j * 2.1 + a), 0.05, 0.012, 0.022, { ...rag(dye), yaw: a + j * 1.05 }); // prettier-ignore
  }
  return b;
}
// Along a body under a cloth, the head at +z: how far along, half as wide, how high.
const LIES = [[-0.92, 0.02, 0.12], [-0.9, 0.12, 0.2], [-0.8, 0.13, 0.19], [-0.45, 0.17, 0.17], [-0.1, 0.21, 0.21], [0.25, 0.25, 0.24], [0.48, 0.24, 0.23], [0.58, 0.12, 0.17], [0.68, 0.11, 0.22], [0.82, 0.1, 0.22], [0.9, 0.02, 0.12]], // prettier-ignore
  lies = z => {
    const j = Math.max(
        1,
        LIES.findIndex(l => l[0] >= z),
      ),
      [a, b] = [LIES[j - 1], LIES[j]],
      u = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0])));
    return [z, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  },
  tall = (z, x) => {
    const [, r, h] = lies(z);
    return h * Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) ** 0.8;
  };
// y: what they lie on.
function shroud(b, y, { dye = 5, edge, small = 0 }) {
  const k = 1 - 0.45 * small,
    over = (l, more, wave) =>
      l.map(([z, r, h], j) =>
        Array.from({ length: 9 }, (_, i) => {
          const a = (i / 8) * PI,
            f = more + wave * sin(i * 2.3 + j * 1.7);
          return [cos(a) * r * k * f * 1.02, y + Math.max(0, sin(a)) ** 0.8 * h * k * f, z * k];
        }),
      );
  b.loft(over(LIES, 1, 0.05), rag(dye));
  // tied round with ribbons
  if (edge !== undefined) for (const z of [-0.5, 0.05, 0.4]) b.loft(over([lies(z - 0.025), lies(z + 0.025)], 1.09, 0), rag(edge)); // prettier-ignore
}
// Two trestles, as high as funeral.js has it set down.
export function stand(b, high = 0.92) {
  for (const z of [-0.6, 0.6]) {
    b.block(0, high - 0.09, z, 0.9, 0.08, 0.12, w);
    for (const s of [-1, 1])
      for (const t of [-1, 1]) stick(b, [s * 0.36, high - 0.05, z], [s * 0.42, 0, z + t * 0.24], 0.03, w);
  }
  return b;
}
// Boards on beams, and two steps up to it at the back. Whoever speaks looks along -z.
export function dais(b, high = 0.7, dye) {
  const W = 2.2,
    D = 1.7;
  for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) for (const z of [-D / 2 + 0.1, D / 2 - 0.1]) b.block(x, 0, z, 0.14, high, 0.14, w); // prettier-ignore
  for (let i = 0; i < 8; i++) b.block((hash(i, 3, 2622) - 0.5) * 0.06, high - 0.06, -D / 2 + (D * (i + 0.5)) / 8, W, 0.06, D / 8 - 0.015, { ...w, solid: undefined, seed: hash(i, 4, 2622) }); // prettier-ignore
  for (const [i, h] of [[0, high / 3], [1, (2 * high) / 3]]) b.block(0, 0, D / 2 + 0.62 - i * 0.32, 1.1, h, 0.32, { mat: WOOD, seed: 0.3 + i / 5 }); // prettier-ignore
  if (dye !== undefined)
    for (let i = 0; i < 7; i++) {
      const x = -W / 2 + (W * (i + 0.5)) / 7;
      b.block(x, 0.04 + 0.04 * hash(i, 5, 2622), -D / 2 - 0.03, W / 7 - 0.005, high - 0.1, 0.02 + 0.015 * (i & 1), rag(dye)); // prettier-ignore
    }
  return b;
}
// Logs laid crosswise with brushwood between them. burnt: 0 as it was built .. 1 a heap of ash; high: how high it is before it burns.
export function pyre(b, { burnt = 0, high = 1.45, k = 1 } = {}) {
  const n = 6,
    left = 1 - burnt;
  for (let j = 0; j < n; j++) {
    if (j / n > left * 1.15 && j > 0) break;
    const y = (high / n) * (j + 0.5) * (0.35 + 0.65 * left),
      half = 1.25 - 0.05 * j;
    for (let i = 0; i < 6; i++) {
      const h = m => hash(i + j * 9, m, 2624 + k),
        u = (i / 5 - 0.5) * (j & 1 ? 2.1 : 1.6) + 0.06 * (h(1) - 0.5),
        e = half + 0.12 * h(2),
        d = 0.09 * (h(3) - 0.5) + 0.5 * burnt * (h(6) - 0.5),
        r = (0.075 + 0.03 * h(4)) * (1 - 0.4 * burnt),
        [p, q] = j & 1 ? [[u, y, -e], [u + d, y + 0.03 * h(5), e]] : [[-e * 0.8, y, u], [e * 0.8, y + 0.03 * h(5), u + d]]; // prettier-ignore
      if (h(7) < burnt * 0.7) continue;
      b.round(
        p,
        q,
        r,
        r * 0.9,
        { mat: burnt > 0.1 ? BURNT : WOOD, solid: i === 0 || i === 5, seed: h(8) },
        7,
      );
      if (burnt > 0.05 && burnt < 0.95 && h(9) < 0.4) stick(b, p.map((v, m) => (v + q[m]) / 2 - (m === 1 ? 0.05 : 0)), q, r * 0.7, { mat: GLOW, solid: false }); // prettier-ignore
    }
    if (burnt < 0.4)
      for (let i = 0; i < 12; i++) {
        const h = m => hash(i + j * 20, m, 2625),
          a = h(1) * 2 * PI,
          x = (h(2) - 0.5) * 1.9,
          z = (h(3) - 0.5) * 2;
        stick(b, [x - cos(a) * 0.35, y + 0.07, z - sin(a) * 0.35], [x + cos(a) * 0.35, y + 0.12, z + sin(a) * 0.35], 0.012, w); // prettier-ignore
      }
  }
  if (burnt > 0.3)
    for (let i = 0; i < 26; i++) {
      const h = m => hash(i, m, 2626),
        a = h(1) * 2 * PI,
        r = 1.5 * Math.sqrt(h(2));
      b.block(cos(a) * r, -0.02, sin(a) * r, 0.2 + 0.3 * h(3), 0.03 + 0.12 * min(1, burnt) * h(4), 0.2 + 0.3 * h(5), { mat: h(6) < 0.7 ? BURNT : STONE, solid: false, yaw: 3 * h(7), seed: h(8) }); // prettier-ignore
    }
  return b;
}

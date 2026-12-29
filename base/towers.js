// Towers in stone, as different peoples build them: their outlines, the walls between two outlines, the top with its teeth, a pointed roof. An outline is a list
// of [x, z]; everything is put into a Mason (blocks.js), in whatever frame that draws. Who builds how is in ages.js.
import { WOOD, OLD } from './stuff.js';
import { lerp } from './random.js';

const { min, max, cos, sin, hypot, round, atan2, tan, PI } = Math,
  no = { solid: false },
  wood = { mat: WOOD, ...no },
  mix = (p, q, u) => p.map((v, i) => v + (q[i] - v) * u);
// The stone of each quarry (QUARRIES in great.js): old in great blocks, cut in small ones. A glyph below 0 is a tint of the stone, see homeF in glsl-folk.js.
export const MASONRY = {
  old0: { mat: OLD, course: 0.8, glyph: -1 },
  old1: { mat: OLD, course: 0.92, glyph: -5 },
  old2: { mat: OLD, course: 0.24, glyph: -3 },
  old3: { mat: OLD, course: 0.7, glyph: -4 },
  cut0: { mat: OLD, course: 0.4, glyph: -1 },
  cut1: { mat: OLD, course: 0.5, glyph: -5 },
  cut2: { mat: OLD, course: 0.16, glyph: -3 },
  cut3: { mat: OLD, course: 0.36, glyph: -4 },
};
// One face: a, b along the bottom, c, d back along the top; `to` is roughly where it looks.
export function face(m, a, b, c, d, to, { mat, course = 0, glyph = 0, seed = 0.5 }) {
  let nx = 0,
    ny = 0,
    nz = 0;
  const L = [a, b, c, d];
  for (let i = 0; i < 4; i++) {
    const p = L[i],
      q = L[(i + 1) % 4];
    nx += (p[1] - q[1]) * (p[2] + q[2]);
    ny += (p[2] - q[2]) * (p[0] + q[0]);
    nz += (p[0] - q[0]) * (p[1] + q[1]);
  }
  const l = hypot(nx, ny, nz);
  if (l < 1e-6) return;
  const flip = nx * to[0] + ny * to[1] + nz * to[2] < 0,
    k = (flip ? -1 : 1) / l,
    far = (p, q) => hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]),
    w = far(a, b) / 2,
    t = far(c, d) / 2,
    h = far(mix(a, b, 0.5), mix(c, d, 0.5)),
    F = [
      [-w, 0, max(w, 0.01)],
      [w, 0, max(w, 0.01)],
      [t, h, max(t, 0.01)],
      [-t, h, max(t, 0.01)],
    ];
  for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
    m.p.push(...L[i]);
    m.n.push(nx * k, ny * k, nz * k);
    m.f.push(...F[i], h);
    m.m.push(mat, course, seed, glyph);
  }
}
// The outline of one that stands free, R from its middle to its sides.
export function whole(kind, R, x = 0, z = 0) {
  if (kind === 'round') return Array.from({ length: 14 }, (_, i) => [x - cos(((i + 0.5) / 7) * PI) * R, z - sin(((i + 0.5) / 7) * PI) * -R]); // prettier-ignore
  const c = { eight: R * (2 - 2 * tan(PI / 8)) * 0.5, beak: R * 0.3 }[kind];
  if (!c) return [[x - R, z - R], [x - R, z + R], [x + R, z + R], [x + R, z - R]]; // prettier-ignore
  return [[-R + c, -R], [-R, -R + c], [-R, R - c], [-R + c, R], [R - c, R], [R, R - c], [R, -R + c], [R - c, -R]].map(p => [x + p[0], z + p[1]]); // prettier-ignore
}
// The same outline further out all round.
export const swell = (l, by) => {
  const m = [0, 1].map(k => l.reduce((s, p) => s + p[k], 0) / l.length),
    R = max(...l.map(p => max(Math.abs(p[0] - m[0]), Math.abs(p[1] - m[1]))));
  return l.map(p => p.map((v, k) => m[k] + (v - m[k]) * (1 + by / R)));
};
// The outline of a tower of each kind, from its inner corner on one side, round its front, to the other: [x, z]. z0: its back, W: half as wide, z1: how far out.
export const SHAPES = {
  square: (W, z1, z0) => [[-W, z0], [-W, z1], [W, z1], [W, z0]], // prettier-ignore
  broad: (W, z1, z0) => [[-W * 1.12, z0], [-W * 1.12, lerp(z0, z1, 0.72)], [W * 1.12, lerp(z0, z1, 0.72)], [W * 1.12, z0]], // prettier-ignore
  eight: (W, z1, z0) => {
    const m = max(z0 + 0.3, z1 - W * 0.62);
    return [
      [-W, z0],
      [-W, m],
      [-W * 0.42, z1 + 0.25],
      [W * 0.42, z1 + 0.25],
      [W, m],
      [W, z0],
    ];
  },
  beak: (W, z1, z0) => {
    const m = max(z0 + 0.3, z1 - W * 0.85);
    return [
      [-W, z0],
      [-W, m],
      [0, z1 + 1.1],
      [W, m],
      [W, z0],
    ];
  },
  round: (W, z1, z0) => {
    const m = max(z0 + 0.2, z1 + 0.35 - W),
      n = 8,
      l = [[-W, z0]];
    for (let i = 0; i <= n; i++) l.push([-cos((i / n) * PI) * W, m + sin((i / n) * PI) * (z1 + 0.35 - m)]);
    return [...l, [W, z0]];
  },
};
// The same outline further out, except at its back.
export const wider = (l, by, back = 0) => {
  const n = l.length;
  return l.map((p, i) => {
    if (!i || i === n - 1) return [p[0] + (i ? by : -by), p[1] - back];
    const side = (a, b) => {
        const d = hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
      },
      [a, c] = [side(l[i - 1], p), side(p, l[i + 1])],
      k = by / max(0.35, 1 + a[0] * c[0] + a[1] * c[1]);
    return [p[0] + (a[0] + c[0]) * k, p[1] + (a[1] + c[1]) * k];
  });
};
const up3 = ([x, z], y) => [x, y, z];
// The walls between two outlines, one over the other, and with `back` the side towards the city too.
export function skirt(b, lo, hi, y0, y1, o, back = true) {
  const n = lo.length;
  for (let i = 0; i < (back ? n : n - 1); i++) {
    const j = (i + 1) % n,
      e = [lo[j][0] - lo[i][0], lo[j][1] - lo[i][1]];
    face(b, up3(lo[i], y0), up3(lo[j], y0), up3(hi[j], y1), up3(hi[i], y1), [-e[1], 0, e[0]], o);
  }
}
// An outline as a floor (or, with to: -1, as what one sees of it from below).
export function lid(b, l, y, o, to = 1) {
  const n = l.length;
  for (let i = 0; i < (n >> 1) - (n % 2 ? 0 : 1); i++) face(b, up3(l[i], y), up3(l[n - 1 - i], y), up3(l[n - 2 - i], y), up3(l[i + 1], y), [0, to, 0], o); // prettier-ignore
}
const only = (b, x0, x1, y0, y1, z0, z1) =>
  b.solidOnly([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], OLD); // prettier-ignore
// What one bumps into: two boxes are near enough, a wide one at the back and a narrow one before it.
export function bulk(b, l, y0, y1, x = 0) {
  const W = max(...l.map(p => p[0])),
    z0 = min(...l.map(p => p[1])),
    z1 = max(...l.map(p => p[1])),
    m = max(...l.filter(p => p[0] > W - 0.05).map(p => p[1]));
  only(b, x - W, x + W, y0, y1, z0, m);
  if (z1 > m + 0.2) only(b, x - W * 0.6, x + W * 0.6, y0, y1, m, lerp(m, z1, 0.85));
}
// The top of a tower: it stands out a little, with teeth on every side that is not the door's, as this family cuts them.
export function crest(b, l, y, h, { st, tip, worn = 0.3, roofed, back = true, free }) {
  const grow = free ? swell : wider,
    o = grow(l, 0.24, 0.1),
    n = o.length;
  skirt(b, grow(l, 0.02), o, y - 0.4, y, { ...st, course: 0, seed: h(1) });
  lid(b, o, y, { ...st, course: 0, seed: h(2) });
  for (let i = 0; i < (back ? n : n - 1); i++) {
    const p = o[i],
      q = o[(i + 1) % n],
      L = hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 0.3) continue;
    const ux = (q[0] - p[0]) / L,
      uz = (q[1] - p[1]) / L,
      yaw = atan2(-uz, ux),
      t = 0.46,
      at = (u, y, k) => [p[0] + ux * u + uz * t * k, y, p[1] + uz * u - ux * t * k];
    b.hex([at(0, y - 0.03, 1), at(L, y - 0.03, 1), at(L, y - 0.03, 0), at(0, y - 0.03, 0), at(0, y + 0.92, 1), at(L, y + 0.92, 1), at(L, y + 0.92, 0), at(0, y + 0.92, 0)], { ...st, course: min(0.46, st.course ?? 0), seed: h(3 + i) }); // prettier-ignore
    if (roofed) continue;
    const m = max(1, round(L / (tip === 'notch' ? 1.7 : 2.05))),
      w = (L / m) * (tip === 'notch' ? 0.7 : 0.6);
    for (let k = 0; k < m; k++) {
      const v = h(20 + i * 7 + k),
        H = v < worn * 0.3 ? 0.2 : (tip === 'flat' ? 0.95 : 1.1) * (0.92 + 0.14 * h(60 + i * 7 + k)),
        [x, , z] = at((L * (k + 0.5)) / m, 0, 0.5),
        s = { ...st, course: 0, ...no, yaw, seed: h(90 + i * 7 + k) };
      if (tip === 'notch' && H > 0.5) {
        b.block(x, y + 0.9, z, w, H * 0.62, t - 0.04, s);
        for (const e of [-1, 1]) b.block(x + ux * e * w * 0.31, y + 0.88 + H * 0.6, z + uz * e * w * 0.31, w * 0.38, H * 0.55, t - 0.04, { ...s, tx: 0.55 }); // prettier-ignore
      } else b.block(x, y + 0.9, z, w, H, t - 0.04, { ...s, ...(tip === 'slope' && { tz: 0.35 }) });
    }
  }
}
// A pointed roof over an outline, on short posts.
export function cap(b, f, l, y, steep, o, free) {
  const grow = free ? swell : wider,
    e = grow(l, 0.75, 0.6),
    [x, z] = [0, 1].map(k => (min(...l.map(p => p[k])) + max(...l.map(p => p[k]))) / 2),
    W = max(...l.map(p => p[0])) - x,
    y0 = y + 2,
    top = [x, y0 + W * steep, z];
  e.forEach((p, i) => {
    const q = e[(i + 1) % e.length],
      d = [-(q[1] - p[1]), 0.6, q[0] - p[0]];
    face(b, up3(p, y0), up3(q, y0), top, top, d, o);
    face(b, up3(p, y0), up3(q, y0), [x, y0 + 0.05, z], [x, y0 + 0.05, z], [0, -1, 0], {
      mat: WOOD,
      seed: 0.4,
    });
  });
  for (const p of grow(l, -0.15)) f.block(p[0], y + 0.85, p[1] + (p[1] < z ? 0.2 : 0), 0.2, 1.3, 0.2, wood);
}

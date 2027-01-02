// What fills the gaps between the houses of a city (base/townfill.js, gaps): what somebody put there because the corner was free. Each is drawn in its
// own frame, its front towards +z, no wider and no deeper than its gap. b: what is seen from far off and bumped into, f: what only matters near by.
import { herbs, awning, pot, cloth, cheese } from 'base/awning.js';
import { cages, pens } from 'base/pigeontools.js';
import { STONE, DAUB, WOOD, THATCH, STRAW, IRON, EARTH, OLD, cart, windowOf } from 'base/homes.js';
import { put, stick, bucket, sack, stool, rag, chopping } from 'base/goods.js';
import { dug, drawWell } from 'base/wells.js';
import { heap } from 'base/handmade.js';
import { sign } from 'base/oldways.js';
import { about, hash } from 'base/random.js';
import { face } from 'base/towers.js';
import { cask, woven, stock, FRUIT } from 'base/stores.js';

const { min, max, floor, round, PI } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  W = { mat: WOOD };
// A box of a building with a roof that falls towards the front or back: x across, its back wall at -d/2.
function hut(b, f, { wide, deep, H, mat, q, open = false, roof = WOOD }) {
  const a = wide / 2,
    d = deep / 2,
    o = { mat, seed: q(80) },
    top = H + min(0.9, deep * 0.32);
  b.box(-a, a, -0.6, top - 0.05, -d, -d + 0.14, o);
  for (const s of [-1, 1])
    b.hex([[s * a - 0.07, -0.6, -d], [s * a + 0.07, -0.6, -d], [s * a + 0.07, -0.6, d], [s * a - 0.07, -0.6, d], [s * a - 0.07, top, -d], [s * a + 0.07, top, -d], [s * a + 0.07, H, d], [s * a - 0.07, H, d]], o); // prettier-ignore
  if (open) for (const x of [-a + 0.08, a - 0.08]) b.block(x, -0.4, d, 0.12, H + 0.4, 0.12, W);
  else {
    const D = min(0.9, wide * 0.6),
      c = (q(81) - 0.5) * (wide - D - 0.2);
    if (c - D / 2 > -a + 0.05) b.box(-a, c - D / 2, -0.6, H, d - 0.12, d, o);
    if (c + D / 2 < a - 0.05) b.box(c + D / 2, a, -0.6, H, d - 0.12, d, o);
    b.box(c - D / 2, c + D / 2, 1.72, H, d - 0.12, d, o);
    b.block(c, 0, d - 0.08, D, 1.72, 0.07, { mat: WOOD, course: 0.3, seed: q(82) });
    f.block(c + D * 0.3, 0.85, d - 0.02, 0.05, 0.16, 0.06, { mat: IRON, ...no });
  }
  const e = 0.22,
    R = [[-a - e, H - 0.08, d + e + 0.12], [a + e, H - 0.08, d + e + 0.12], [a + e, top + 0.02, -d - e], [-a - e, top + 0.02, -d - e]]; // prettier-ignore
  b.hex([...R, ...R.map(p => [p[0], p[1] + (roof === THATCH ? 0.24 : 0.09), p[2]])], { mat: roof, seed: q(83), course: roof === THATCH ? 0.4 : 0 }); // prettier-ignore
}
// There are hundreds of these in a city, so they are made of as little as will do. Split wood, L long and H high: the ends of the logs are single faces.
function stacked(b, f, x, z, L, H, q) {
  b.block(x, 0, z, L, H - 0.05, 0.4, { mat: WOOD, course: 0.2, seed: 0.35 });
  for (let j = 0; j * 0.17 < H; j++)
    for (let i = 0; i * 0.19 < L - 0.05; i++) {
      const k = hash(i + 50 * q(90), j, 1231);
      if (j * 0.17 > H - 0.35 && k < 0.4) continue;
      const u = x - L / 2 + 0.1 + i * 0.19 + 0.07 * (j % 2),
        y = j * 0.165,
        e = z + 0.21 + 0.08 * k,
        r = 0.06 + 0.025 * k;
      face(f, [u - r, y, e], [u + r, y + 0.01, e], [u + r * 0.8, y + 0.15, e], [u - r * 0.9, y + 0.14, e], [0, 0, 1], { mat: WOOD, seed: k, course: 0.9 * k }); // prettier-ignore
    }
  for (const e of [-1, 1]) f.block(x + e * (L / 2 + 0.05), -0.2, z, 0.08, H + 0.35, 0.08, w);
}
// What keeps the animals in and the neighbours out: posts, and between them hurdles, boards or a low wall. gap: which side is open, and where on it.
function pen(b, f, a, d, y, q, { high = 1, kind = floor(3 * q(91)), open = true }) {
  const P = [[a, d], [a, -d], [-a, -d], [-a, d], [a, d]]; // prettier-ignore
  for (let i = 1; i < 5; i++) {
    const [A, B] = [P[i - 1], P[i]],
      l = Math.hypot(B[0] - A[0], B[1] - A[1]),
      n = max(1, round(l / 1.8)),
      yaw = Math.atan2(-(B[1] - A[1]), B[0] - A[0]),
      door = open && i === 4 ? floor(q(92) * n) : -1;
    for (let k = 0; k < n; k++) {
      const at = t => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t],
        m = at((k + 0.5) / n),
        c = at(k / n),
        g = y(...m),
        h = high * (0.9 + 0.2 * hash(i * 9 + k, 1, 2234)),
        turn = 0.05 * (hash(i * 9 + k, 2, 2234) - 0.5);
      f.block(c[0], y(...c) - 0.3, c[1], 0.1, h + 0.42, 0.1, { ...w, roll: 2 * turn, yaw });
      if (k === door) continue;
      if (kind === 2)
        b.block(m[0], g - 0.4, m[1], l / n + 0.04, h + 0.3, 0.3, { mat: STONE, yaw, tz: 0.75, seed: hash(k, i, 2235) }); // prettier-ignore
      else if (kind === 1)
        b.block(m[0], g + 0.03, m[1], l / n, h - 0.05, 0.05, { mat: WOOD, yaw, roll: turn, seed: hash(k, i, 2235) }); // prettier-ignore
      else {
        b.block(m[0], g + 0.06, m[1], l / n, h * 0.42, 0.06, { mat: STRAW, course: 0.8, yaw, roll: turn, seed: hash(k, i, 2235), tz: 0.8 }); // prettier-ignore
        f.block(m[0], g + h * 0.72, m[1], l / n + 0.1, 0.07, 0.07, { ...w, yaw, roll: -turn });
      }
    }
  }
}
const DRAW = {
  woodpile(b, f, { a, d, q }) {
    const L = min(2 * a - 0.2, 2.6),
      z = -d + 0.32;
    if (L < 0.5) return;
    stacked(b, f, 0, z, L, 0.7 + 0.7 * q(1), q);
    if (q(2) < 0.4 && d > 0.9) chopping(put(f, 0, 0, d * 0.3, q(3) * 6));
    if (q(4) < 0.5) f.block(0, 1.35, -d + 0.36, L + 0.3, 0.06, 0.75, { ...w, pitch: 0.16, seed: q(5) });
  },
  shed(b, f, { a, d, q, dry }) {
    const wide = min(2 * a - 0.15, 3.6),
      deep = min(2 * d - 0.1, 3),
      open = q(1) < 0.4;
    hut(put(b, 0, 0, -d + deep / 2 + 0.05), put(f, 0, 0, -d + deep / 2 + 0.05), { wide, deep, H: 1.85 + 0.35 * q(2), mat: q(3) < 0.5 ? DAUB : q(3) < 0.85 ? WOOD : STONE, q, open, roof: !dry && q(4) < 0.4 ? THATCH : WOOD }); // prettier-ignore
    if (!open) return;
    const p = put(f, 0, 0, -d + deep * 0.45);
    if (wide > 2.2 && deep > 2.3 && q(5) < 0.55) {
      // whoever has a cart has a roof for it before they have one for anything else
      cart(put(f, -wide / 2 + 1, 0, 0), 0, 0, 0.1, 0.1 * (q(15) - 0.5), {
        load: floor(4 * q(16)),
        seed: q(17),
      });
      stock(put(f, wide / 2 - 0.55, 0, -d + deep / 2 - 0.1, PI), q(18), { W: 0.85, D: deep - 0.5, of: ['meal', 'crate', 'sack', 'hamper'], solid: false, plain: true }); // prettier-ignore
    } else if (q(5) < 0.4) stacked(b, f, 0, -d + deep * 0.45, wide - 0.5, 1.1, q);
    else if (q(5) < 0.7)
      stock(put(p, 0, 0, 0, PI), q(6), { W: wide - 0.5, D: 0.8, of: [['meal', 'beer', 'oil'][floor(3 * q(7))], 'crate', 'back', 'meal'], solid: false, plain: true }); // prettier-ignore
    else
      for (let i = 0; i < 4; i++)
        sack(put(p, (q(6 + i) - 0.5) * (wide - 0.7), 0, (q(10 + i) - 0.5) * 0.6, i));
  },
  hens(b, f, { a, d, q, y }) {
    const c = min(0.55, a * 0.6);
    pen(b, f, a, d, y, q, { high: 0.85, kind: 0 });
    const p = put(b, -a + c + 0.25, 0, -d + 0.5);
    p.block(0, 0.4, 0, c * 2, 0.62, 0.8, W).block(0, 1.02, 0, c * 2 + 0.25, 0.08, 1.05, {
      ...w,
      pitch: 0.24,
    });
    for (const x of [-1, 1]) p.block(x * c * 0.85, -0.2, 0.3, 0.07, 0.62, 0.07, w);
    p.block(0, 0.42, 0.41, 0.3, 0.32, 0.02, { mat: EARTH, ...no });
    stick(f, [-a + c + 0.25, 0.42, -d + 0.95], [-a + c + 0.35, 0, -d + 1.5], 0.05);
    for (let i = 0; i < 2 + 3 * q(2); i++) {
      const g = put(f, (q(10 + i) - 0.5) * (2 * a - 0.7), 0, (q(20 + i) - 0.3) * d, q(30 + i) * 6.3),
        dye = [5, 11, 12, 9][floor(4 * q(40 + i))];
      g.block(0, 0.12, 0, 0.17, 0.19, 0.3, rag(dye, { tx: 0.7, tz: 0.8 })).block(0, 0.27, 0.15, 0.07, 0.17, 0.08, rag(dye, { tx: 0.6 })).block(0, 0.24, -0.18, 0.05, 0.16, 0.12, rag(dye, { pitch: -0.5 })); // prettier-ignore
    }
  },
  stall(b, f, { a, d, q, dyes, dry }) {
    const L = min(2 * a - 0.2, 2.8),
      dye = dyes[floor(q(1) * dyes.length)],
      z = max(-d + 1.3, d - 0.9);
    b.block(0, 0, z, L, 0.82, 0.8, { mat: WOOD, seed: q(2) });
    for (const x of [-1, 1])
      for (const [e, h] of [[0.55, 2.05], [-0.95, 2.45]]) b.block((x * L) / 2, -0.2, z + e, 0.07, h + 0.2, 0.07, w); // prettier-ignore
    awning(b, f, q(4), { x0: -L / 2 - 0.16, x1: L / 2 + 0.16, z0: z + 0.76, z1: z - 1.15, y0: 2.12, y1: 2.5, dyes: [dye, 5] }); // prettier-ignore
    const what = floor(q(3) * 5),
      n = floor(L / 0.42);
    for (let i = 0; i < n; i++) {
      const p = put(f.close ?? f, -L / 2 + 0.3 + i * 0.42, 0.82, z + 0.15 * (q(10 + i) - 0.5), q(20 + i));
      if (what === 0)
        woven(p, q(50 + i), { form: ['market', 'punnet', 'flat', 'trug'][floor(4 * q(60 + i))], holds: FRUIT[dry ? 'sand' : i % 2 ? 'autumn' : 'winter'][floor(3 * q(70 + i))], size: 0.85, plain: true }); // prettier-ignore
      else if (what === 1) cloth(p, q(30 + i), dyes[floor(q(40 + i) * dyes.length)], { long: 0.46 });
      else if (what === 2)
        for (let j = 0; j < 2; j++) pot(put(p, 0.1 * (q(30 + i) - 0.5), 0, 0.19 - 0.36 * j), q(40 + i + 17 * j), { plain: true, size: j ? 1.1 : 0.8, form: j ? (q(50 + i) < 0.6 ? 'jug' : 'crock') : undefined }); // prettier-ignore
      else if (what === 3) cheese(p, q(30 + i));
      else sack(p, dye);
    }
  },
  booth(b, f, { a, d, q, dyes, dry }) {
    // one narrow room with its shutter let down for a counter
    const wide = min(2 * a - 0.1, 3),
      deep = min(2 * d - 0.1, 3),
      z = d - deep / 2 - 0.1,
      H = 2.1 + 0.4 * q(1),
      mat = q(2) < 0.5 ? DAUB : WOOD,
      o = { mat, seed: q(3) },
      e = wide / 2,
      z1 = z + deep / 2;
    b.box(-e, e, -0.6, 0.9, z1 - 0.14, z1, o).box(-e, e, 1.95, H, z1 - 0.14, z1, o);
    for (const s of [-1, 1]) b.box(s * e - 0.16, s * e + 0.16, 0.9, 1.95, z1 - 0.14, z1, o);
    b.box(-e, e, -0.6, H + 0.4, z - deep / 2, z1 - 0.6, o);
    f.block(0, 0.9, z1 + 0.22, wide - 0.35, 0.05, 0.5, w);
    awning(f, f, q(4), { x0: 0.1 - e, x1: e - 0.1, z0: z1 + 0.72, z1, y0: 1.9, y1: 2.14, dyes: [dyes[floor(q(4) * dyes.length)], 5], drop: 0.09, kind: 'cloth' }); // prettier-ignore
    // one kind of thing at a booth: pots, cloth rolled and folded, or what grows
    for (let i = 0, what = floor(3 * q(20)); i < 4; i++) {
      const p = put(f.close ?? f, (i - 1.5) * (wide / 5), 0.95, z1 + 0.2, 0.5 * (q(25 + i) - 0.5));
      if (what === 0) pot(p, q(10 + i), { plain: true, size: 0.9 });
      else if (what === 1)
        woven(p, q(10 + i), { form: ['flat', 'punnet', 'trug', 'market'][i], holds: FRUIT[dry ? 'sand' : 'autumn'][i % 3], size: 0.75, plain: true }); // prettier-ignore
      else cloth(p, q(10 + i), dyes[floor(q(30 + i) * dyes.length)], { long: 0.38 });
    }
    const R = [[-e - 0.2, H + 0.02, z1 + 0.3], [e + 0.2, H + 0.02, z1 + 0.3], [e + 0.2, H + 0.42, z - deep / 2 - 0.1], [-e - 0.2, H + 0.42, z - deep / 2 - 0.1]]; // prettier-ignore
    b.hex([...R, ...R.map(p => [p[0], p[1] + 0.1, p[2]])], { mat: dry ? DAUB : WOOD, seed: q(5) });
  },
  pub(b, f, { a, d, q, k, dry }) {
    // three seats, a hatch, and a bush on a pole
    const wide = min(2 * a - 0.1, 4),
      deep = min(2 * d - 0.1, 3.4),
      z = d - deep / 2 - 0.1,
      p = put(b, 0, 0, z),
      g = put(f, 0, 0, z);
    hut(p, g, { wide, deep, H: 2.25, mat: q(1) < 0.6 ? DAUB : WOOD, q, roof: dry ? DAUB : THATCH });
    sign(put(f, wide * 0.38, -0.55, z + deep / 2, PI), 'ale', 2.75, k);
    f.block(-wide * 0.32, 1.1, z + deep / 2 + 0.01, 0.4, 0.42, 0.05, { ...windowOf(q(7), 0.3), ...no });
    cask(put(f, -wide / 2 + 0.3, 0, z + deep / 2 + 0.36, PI), q(8), { solid: false, plain: true });
    stool(put(f, 0.1, 0, z + deep / 2 + 0.5, q(6)));
  },
  stair(b, f, { a, d, q }) {
    // a few steps up to a door that is no longer used, or down to a cellar
    const n = 4,
      W1 = min(2 * a - 0.1, 1.3);
    for (let i = 0; i < n; i++) b.block(0, -0.4, -d + 0.2 + i * 0.3, W1, 0.4 + 0.2 * (n - i), 0.32, { mat: OLD, seed: q(i) }); // prettier-ignore
    b.block(0, -0.3, -d + 0.02, W1 + 0.3, 3, 0.16, { mat: q(5) < 0.5 ? STONE : DAUB, seed: q(6) });
    f.block(0, 0.8, -d + 0.13, W1 * 0.72, 1.75, 0.07, { ...w, course: 0.3, seed: q(7) });
  },
  shrine(b, f, { a, d, q, dyes }) {
    const s = min(1, a * 1.3, d * 1.3);
    b.block(0, -0.4, -d + 0.4, s, 1.3, 0.55 * s, { mat: OLD, course: 0.4 });
    for (const x of [-1, 1]) b.block(x * s * 0.4, 0.9, -d + 0.4, 0.14, 0.85, 0.4 * s, { mat: OLD });
    b.block(0, 1.75, -d + 0.4, s * 1.15, 0.45, 0.65 * s, { mat: OLD, tx: 0.15 });
    f.block(0, 0.9, -d + 0.36, 0.17, 0.5, 0.15, { mat: q(1) < 0.5 ? WOOD : STONE, ...no, tx: 0.7 }).block(0, 1.38, -d + 0.36, 0.13, 0.16, 0.13, { mat: STONE, ...no }); // prettier-ignore
    for (let i = 0; i < 3; i++) f.block((i - 1) * 0.22 * s, 0.9, -d + 0.6, 0.05, 0.09 + 0.08 * q(2 + i), 0.05, rag(5)); // prettier-ignore
    f.block(0, 0.6, -d + 0.71, 0.5 * s, 0.3, 0.02, rag(dyes[floor(q(3) * dyes.length)]));
    for (let i = 0; i < 5; i++) f.block((q(10 + i) - 0.5) * s, 0, -d + 0.85 + 0.2 * q(20 + i), 0.1, 0.08, 0.1, rag([3, 5, 12][i % 3])); // prettier-ignore
  },
  bench(b, f, { a, d, q }) {
    const L = min(2 * a - 0.15, 1.7);
    if (L > 0.55) {
      b.block(0, 0.38, -d + 0.28, L, 0.08, 0.34, w);
      for (const x of [-1, 1]) b.block(x * L * 0.4, -0.3, -d + 0.28, 0.12, 0.7, 0.28, { mat: q(1) < 0.5 ? STONE : WOOD }); // prettier-ignore
    }
    if (q(2) < 0.5)
      pot(put(f, a - 0.25, 0, -d + 0.3), q(4), { form: 'crock', size: 1.5, plain: true }), herbs(put(f.close ?? f, a - 0.25, 0.38, -d + 0.3), q(5), 0.22, 0.26, 15); // prettier-ignore
    else bucket(put(f, a - 0.25, 0, -d + 0.35), q(3) < 0.3);
  },
  yard(b, f, { a, d, q, y, dyes }) {
    pen(b, f, a, d, y, q, { high: 1.15 });
    const p = put(f, 0, 0, 0, 0),
      line = q(4) < 0.5 && a > 1.6;
    if (line) {
      for (const x of [-1, 1]) b.block(x * (a - 0.5), -0.3, -d * 0.2, 0.09, 2.2, 0.09, w);
      stick(p, [-a + 0.5, 1.8, -d * 0.2], [a - 0.5, 1.82, -d * 0.2], 0.01);
      for (let i = 0; i < 2 * a - 1.4; i += 0.75) if (q(10 + i * 4) < 0.75) p.block(-a + 0.9 + i, 1.05 + 0.2 * q(20 + i * 4), -d * 0.2, 0.55, 0.65, 0.025, rag(dyes[floor(q(30 + i * 4) * dyes.length)])); // prettier-ignore
    }
    const c = q(5);
    if (c < 0.3) stacked(b, f, 0, -d + 0.45, min(2.4, 2 * a - 0.8), 1, q);
    else if (c < 0.55) heap(f, -a * 0.5, 0, -d * 0.5, 0.7, 0.45, q(6));
    else if (c < 0.8)
      stock(put(b, -a + 1.2, 0, -d + 0.65, PI), q(9), { W: min(2, 2 * a - 0.5), D: 0.9, of: ['water', 'crate', 'meal', 'back'], plain: true }); // prettier-ignore
    else hut(put(b, a * 0.4, 0, -d + 0.8), f, { wide: min(1.5, a), deep: 1.2, H: 1.8, mat: WOOD, q });
    if (q(7) < 0.4) bucket(put(f, a * 0.5, 0, d * 0.4), q(8) < 0.3);
  },
  garden(b, f, { a, d, q, y, dry }) {
    pen(b, f, a, d, y, q, { high: 0.9 });
    const n = max(1, floor((2 * a - 0.8) / 1.35)),
      long = 2 * d - 1.2;
    if (long < 0.6) return;
    for (let i = 0; i < n; i++) {
      const x = -a + 0.95 + i * ((2 * a - 1.9) / max(1, n - 1) || 0),
        what = floor(4 * q(10 + i));
      b.block(n > 1 ? x : 0, y(x, 0) - 0.15, 0, 0.95, 0.27, long, { mat: EARTH, ...no, tx: 0.8, tz: 0.93, seed: q(20 + i) }); // prettier-ignore
      const m = floor(long / 0.42);
      for (let j = 0; j < m; j++)
        for (const e of what === 1 ? [0] : [-0.22, 0.22]) {
          if (hash(i * 40 + j, e * 9, 2231) < 0.12) continue;
          const t = 0.75 + 0.5 * hash(i * 40 + j, e * 9 + 1, 2231),
            z = -long / 2 + 0.25 + j * 0.42,
            X = (n > 1 ? x : 0) + e,
            g = y(x, z) + 0.1;
          if (what === 1) f.block(X, g, z, 0.4 * t, 0.24 * t, 0.4 * t, { mat: 20, ...no, tx: 0.5, tz: 0.5, yaw: j });
          else if (what === 2) stick(f, [X, g, z], [X * 1.01, g + 1.1, z], 0.012), f.block(X, g + 0.15, z, 0.2, 0.8 * t, 0.2, { mat: 15, ...no, tx: 0.4, tz: 0.4, yaw: j }); // prettier-ignore
          else f.block(X, g, z, 0.16 * t, (what ? 0.22 : 0.3) * t, 0.16 * t, { mat: dry ? 20 : 15, ...no, tx: 1.5, tz: 1.5, yaw: j }); // prettier-ignore
        }
    }
  },
  tree(b, f, { q }) {
    // the tree itself is one of the forest's (grows.js); here is what stands round it
    for (const [i, [g, r]] of about(7, floor(1e4 * q(8))).entries()) {
      if (q(i) < 0.8) b.block(Math.cos(g) * 0.95 * r, -0.3, Math.sin(g) * 0.95 * r, 0.34, 0.65 + 0.15 * q(9 + i), 0.8, { mat: STONE, yaw: -g, seed: q(20 + i) }); // prettier-ignore
    }
  },
  // Where the messenger birds of the city live (pigeons.js): a tower of clay with pots built into it, or a house of boards on posts, that a marten can't climb.
  loft(b, f, { q, dry }) {
    const hole = (x, y, z, yaw = 0) =>
      f.block(x, y, z, 0.15, 0.19, 0.03, { mat: EARTH, tx: 0.1, ...no, yaw });
    if (dry) {
      const front = y => 1.15 * (1 - 0.2 * ((y + 0.5) / 4.4)) + 0.01;
      b.block(0, -0.5, 0, 2.3, 4.4, 2.3, { mat: DAUB, tx: 0.8, tz: 0.8, seed: q(4) });
      b.block(0, 3.86, 0, 2.1, 0.12, 2.1, { mat: DAUB, seed: q(5) }).block(0, 3.98, 0, 1.4, 0.42, 1.4, { mat: DAUB, seed: q(6), tx: 0.6, tz: 0.6 }); // prettier-ignore
      for (let j = 0; j < 4; j++)
        for (let i = -2; i <= 2; i++) {
          const y = 1.55 + j * 0.52,
            x = i * 0.34 + 0.05 * (q(60 + j * 5 + i) - 0.5);
          hole(x, y, front(y + 0.1));
          if ((i + j) & 1) stick(f, [x, y - 0.03, front(y) - 0.15], [x, y - 0.03, front(y) + 0.3], 0.05);
        }
      b.block(0.1, 0, 1.13, 0.62, 1.05, 0.07, { mat: WOOD, course: 0.3, seed: q(1) });
    } else {
      for (const x of [-1, 1])
        for (const z of [-0.75, 0.75]) {
          b.block(x, -0.6, z, 0.16, 2.6, 0.16, { mat: WOOD, seed: q(x + z + 5) });
          f.block(x, 1.62, z, 0.42, 0.05, 0.42, { mat: IRON, ...no }); // what stops the marten
        }
      b.block(0, 1.95, 0, 2.5, 0.12, 2, { mat: WOOD, seed: q(1) }).block(0, 2.07, 0, 2.3, 1.15, 1.6, { mat: WOOD, course: 0.22, seed: q(2) }); // prettier-ignore
      const e = 1.4, R = [[-e, 3.05, 1.15], [e, 3.05, 1.15], [e, 3.72, 0], [-e, 3.72, 0]]; // prettier-ignore
      for (const s of [1, -1]) {
        const P = (s > 0 ? R : [R[1], R[0], R[3], R[2]]).map(p => [p[0], p[1], p[2] * s]);
        b.hex([...P, ...P.map(p => [p[0], p[1] + 0.1, p[2]])], { mat: WOOD, seed: q(3 + s), course: 0.25 }); // prettier-ignore
        b.hex([[s * 1.15 - 0.05, 3.2, -0.8], [s * 1.15 + 0.05, 3.2, -0.8], [s * 1.15 + 0.05, 3.2, 0.8], [s * 1.15 - 0.05, 3.2, 0.8], [s * 1.15 - 0.05, 3.7, -0.04], [s * 1.15 + 0.05, 3.7, -0.04], [s * 1.15 + 0.05, 3.7, 0.04], [s * 1.15 - 0.05, 3.7, 0.04]], { mat: WOOD, seed: q(9), solid: false }); // prettier-ignore
      }
      for (let j = 0; j < 2; j++) for (let i = -2; i <= 2; i++) hole(i * 0.4, 2.28 + j * 0.48, 0.82);
      f.block(0, 2.12, 0.98, 2.2, 0.06, 0.34, w);
      for (const x of [0.72, 1.12]) stick(f, [x, 0, 1.75], [x, 2.05, 1.05], 0.06);
      for (let i = 1; i < 6; i++) stick(f, [0.68, i * 0.35, 1.75 - i * 0.12], [1.16, i * 0.35, 1.75 - i * 0.12], 0.045); // prettier-ignore
    }
    // the baskets they travel in, with a lid; and what is under a ledge where birds sit
    cages(f, pens(dry), q);
    woven(put(f, dry ? 1.3 : 1.05, 0, dry ? 1.35 : -0.2, 0.3), q(20), { form: 'hamper' });
    woven(put(f, dry ? 1.28 : 1.0, 0.38, dry ? 1.33 : -0.22, 0.6), q(21), { form: 'hamper', size: 0.85 });
    for (let i = 0; i < 9; i++) f.block((q(30 + i) - 0.5) * 2, 0.012, 0.9 + 0.35 * q(40 + i), 0.09, 0.01, 0.13, { mat: DAUB, tx: 1.2, ...no, yaw: 6 * q(50 + i) }); // prettier-ignore
  },
  well(b, f, { q, y, dry }) {
    // older than most of the houses round it
    const o = dug(floor(1e5 * q(1)), {
      age: 40 + 200 * q(2),
      means: 0.5 + 0.4 * q(3),
      wood: 0.2,
      dry,
      folk: 16,
    });
    drawWell(put(b, 0, 0, 0, PI), o, y && ((u, v) => y(-u, -v)));
  },
  trough(b, f, { a, d }) {
    const L = min(2 * a - 0.2, 2.4);
    b.block(0, -0.2, 0, L, 0.62, min(0.7, d), { mat: OLD, course: 0.4 });
    f.block(0, 0.37, 0, L - 0.25, 0.06, min(0.45, d * 0.7), rag(7, { seed: 0.5 }));
  },
  landing(b, f, { a, d, q }) {
    b.block(0, -0.7, 0, 2 * a - 0.1, 0.78, 2 * d - 0.1, { mat: OLD, course: 0.5 });
    for (const x of [-1, 1]) f.block(x * (a - 0.25), 0, -d + 0.25, 0.16, 0.8, 0.16, w);
    if (q(1) < 0.6) woven(put(f, a * 0.3, 0.08, 0), q(4), { form: 'creel', holds: 'fish', plain: true });
    if (q(2) < 0.5) for (let i = 0; i < 3; i++) f.block(-a * 0.4 + i * 0.2, 0.08, d * 0.2, 0.16, 0.09, 0.5, rag([5, 2, 12][i], { yaw: 0.4 * i })); // prettier-ignore
  },
  barrels(b, f, { a, d, q, by }) {
    // beside a tavern what is empty and waits for the brewer; elsewhere whatever the neighbours keep out here
    const l = by?.includes('tavern') ? ['beer', 'beer', 'wine', 'spirit'] : ['water', 'meal', 'beer', 'oil'];
    const n = max(1, floor((2 * a - 0.2) / 0.66));
    for (let j = 0; j * 0.66 < min(1.3, 2 * d - 0.5); j++)
      for (let i = 0; i < n; i++) if (q(i + j * 9) < 0.85) cask(put(b, -a + 0.45 + i * 0.66, 0, -d + 0.4 + j * 0.66, PI), q(40 + i + j * 9), { holds: l[floor(l.length * q(60 + i + j * 9) ** 1.6)], plain: true }); // prettier-ignore
  },
  charcoal(b, f, { a, d, q }) {
    heap(b, 0, 0, -d * 0.2, min(a, d) * 0.7, 0.8, q(1), { mat: 4 });
    for (const x of [-1, 1]) b.block(x * (a - 0.1), -0.3, 0, 0.14, 1.2, 2 * d - 0.2, { mat: STONE });
    for (let i = 0; i < 3; i++) sack(put(f, (i - 1) * 0.5, 0, d - 0.4, i), 14);
  },
  orchard(b, f, { a, d, q, y }) {
    pen(b, f, a, d, y, q, { high: 1.25 });
    if (q(2) < 0.6) for (let i = 0; i < 1 + 2 * q(4); i++) woven(put(f, a * 0.3 + 0.62 * i, 0, d * 0.3 + 0.2 * q(5 + i)), q(8 + i), { form: ['bushel', 'crate', 'back'][floor(3 * q(12 + i))], holds: q(16 + i) < 0.7 ? 'apples' : null, plain: true }); // prettier-ignore
    if (q(3) < 0.4)
      for (const x of [-0.25, 0.25]) stick(f, [a * 0.4 + x, 0, 0], [a * 0.55 + x * 0.7, 2.6, -0.5], 0.03);
  },
  pigs(b, f, { a, d, q, y }) {
    pen(b, f, a, d, y, q, { high: 0.95, kind: q(2) < 0.5 ? 2 : 1, open: false });
    hut(put(b, -a + min(1.1, a * 0.7), 0, -d + 0.9), f, { wide: min(1.9, a * 1.2), deep: 1.4, H: 1.25, mat: WOOD, q, open: true }); // prettier-ignore
    b.block(a * 0.4, 0, d * 0.45, 1.1, 0.3, 0.42, W);
    heap(f, a * 0.35, 0, -d * 0.35, 0.8, 0.22, q(3));
  },
};
// g: one of the gaps. y(u, v): how high the ground lies there, over that of its middle.
export function fill(b, f, g, { k, y = () => 0, dry = false, dyes }) {
  const q = i => hash(k, i, 2232),
    draw = DRAW[g.kind];
  draw?.(b, f, { a: g.wide / 2, d: g.deep / 2, q, k, y, dry, dyes, by: g.by });
}
// Which yard the messenger birds of a city have (pigeons.js): one of those between the houses, near to where there is grain, and where nobody goes to bed early. gaps: as townfill.js has them.
export function yard(gaps, plan, look) {
  const by = ['granary', 'seat', 'granary', 'church'].map(k => plan.place(k)).filter(Boolean),
    p = by[floor(hash(look, 7, 2391) * by.length)];
  if (!p) return null;
  const l = gaps.filter(
      g => ['yard', 'garden', 'tree', 'shed'].includes(g.kind) && min(g.wide, g.deep) > 3.3,
    ),
    far = g => Math.hypot(g.x - p.x, g.z - p.z);
  return l.length ? l.reduce((a, b) => (far(b) < far(a) ? b : a)) : null;
}

// Trees that stand in a city: [{ x, z, s: how big, old }], from its middle.
export const trees = fill =>
  fill.gaps.flatMap((g, i) => {
    const q = n => hash(i, n, 2233);
    if (g.kind === 'tree') return [{ x: g.x, z: g.z, s: 0.75 + 0.3 * q(1) }];
    if (g.kind !== 'orchard') return [];
    const l = [],
      c = Math.cos(g.yaw),
      s = Math.sin(g.yaw),
      n = max(1, round((g.wide - 1.5) / 3.6)),
      m = max(1, round((g.deep - 1.5) / 3.6));
    for (let a = 0; a < n; a++)
      for (let b = 0; b < m; b++) {
        if (q(9 + a * 7 + b) < 0.15) continue;
        const u = ((a + 0.5) / n - 0.5) * (g.wide - 1) + 0.6 * (q(30 + a * 7 + b) - 0.5),
          v = ((b + 0.5) / m - 0.5) * (g.deep - 1) + 0.6 * (q(60 + a * 7 + b) - 0.5);
        l.push({ x: g.x + u * c + v * s, z: g.z - u * s + v * c, s: 0.34 + 0.1 * q(90 + a * 7 + b) });
      }
    return l;
  });

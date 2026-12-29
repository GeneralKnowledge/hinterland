// What stands about a farm besides the house, each in its own frame with its front to -z and drawn with a Mason: barns and sheds put up by whoever needed
// one, out of whatever there was, and what is used there. seed: which one it is; years and means as in handmade.js. All of them stand on y 0, and g(x, z)
// says how the ground lies round about, so that nothing floats.
import { crooked, of, prop, boards } from './handmade.js';
import { stick, put, stacked, billets } from './goods.js';
import { drum, wicker } from './homestead.js';
import { STONE, DAUB, WOOD, THATCH, STRAW, IRON, EARTH, BURNT } from './stuff.js';

const { sin, cos, max, round, abs, hypot } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
  flat = () => 0;

// A wall of upright boards from (x0, z0) to (x1, z1); top(t): how high it is, t from 0 to 1; from: where it begins. Boards are missing where the wind had them.
function planks(b, x0, z0, x1, z1, from, top, h, years, k = 0) {
  const L = hypot(x1 - x0, z1 - z0),
    n = max(1, round(L / 0.34)),
    yaw = Math.atan2(-(z1 - z0), x1 - x0);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      q = h(200 + k * 40 + i);
    if (q < 0.035 * years) continue;
    b.block(x0 + (x1 - x0) * t, from, z0 + (z1 - z0) * t, L / n - 0.012 - 0.02 * q, top(t) - from - 0.05 * h(300 + k * 40 + i), 0.05, { ...w, yaw, seed: h(400 + k * 40 + i), course: q > 0.95 ? 0.8 : 0, roll: 0.02 * (q - 0.5) }); // prettier-ignore
  }
}
// What one bumps into: a wall from (x0, z0) to (x1, z1).
const wall = (b, x0, z0, x1, z1, high) => {
  const L = hypot(x1 - x0, z1 - z0),
    x = (-(z1 - z0) / L) * 0.12,
    z = ((x1 - x0) / L) * 0.12;
  b.solidOnly([-0.5, high].flatMap(y => [[x0 - x, y, z0 - z], [x1 - x, y, z1 - z], [x1 + x, y, z1 + z], [x0 + x, y, z0 + z]])); // prettier-ignore
};
// A slope of thatch: a and b along its foot, c and d along its top, each [x, y, z]; thick at the foot, where the straw is cut.
const slope = (o, a, b, c, d, thick = 0.26, mat = THATCH) => {
  const q = [a, b, c, d, ...[a, b, c, d].map(([x, y, z]) => [x, y + thick, z])];
  o.hex(q, { mat, ...no });
  o.cover(q);
};

// Hay or straw thrown down in a heap with no edges to it, W by D and H high in the middle.
const strewn = (o, x, y, z, W, H, D, seed) => {
  const h = of(seed),
    n = 14;
  o.loft(
    [[0, 1], [0.45, 0.93], [0.8, 0.74], [0.97, 0.4], [1, 0.03]].map(([t, r], j) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * 6.2832,
          [c, s] = [Math.cos(a), Math.sin(a)],
          k = (r * (1 - 0.16 * h(50 + i + n * j))) / 2 / (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** 0.25; // rounder than the walls it lies between
        return [x + W * k * c, y + H * t * (1 - 0.2 * h(150 + i + n * j)), z + D * k * s];
      }),
    ),
    { mat: STRAW, course: 1, seed, above: H < 0.4 },
  ); // prettier-ignore
};
// A barn, w wide (x) and d deep: a stone foot, boards on a frame, thatch, and a doorway in the front wide enough for a cart, one leaf of it standing open.
// full: 0 to 1, how much hay is in it. stone: the walls are of stone up to the roof, for a land without timber.
export function barn(
  b,
  { w: W = 6, d: D = 4.4, seed = 0.5, years = 0.6, means = 0.4, full = 0.5, stone = false } = {},
  g = flat,
) {
  // prettier-ignore
  const h = of(seed),
    H = 2.15 + 0.35 * h(1),
    R = D * (0.5 + 0.1 * h(2)),
    foot = stone ? H : 0.45 + 0.3 * h(3),
    gap = 1.05, // half as wide as the doorway
    at = (h(4) - 0.5) * (W - 2 * gap - 1.4),
    deep = max(0.4, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => 0.25 - g((x * W) / 2, (z * D) / 2))); // prettier-ignore
  crooked(b, { seed, years, means, W, D, H, top: H + R }, o => {
    const S = { mat: STONE, ...no, course: stone ? -2 : -1 },
      [l, r, n, f] = [-W / 2, W / 2, -D / 2, D / 2];
    o.block(0, -deep, f, W + 0.3, deep + foot, 0.36, S);
    for (const e of [l, r]) o.block(e, -deep, 0, 0.36, deep + foot, D, S);
    for (const [a, c] of [[l, at - gap], [at + gap, r]]) o.block((a + c) / 2, -deep, n, c - a + 0.2, deep + foot, 0.36, S); // prettier-ignore
    o.block(at, -deep, n, 2 * gap, deep + 0.03, 0.4, S); // the sill
    for (const x of [l, at - gap, at + gap, r]) o.block(x, 0, n, 0.19, H, 0.19, { ...w, seed: h(5) });
    for (const x of [l, 0, r]) o.block(x, 0, f, 0.19, H, 0.19, { ...w, seed: h(6) });
    if (!stone) {
      planks(o, l, n, at - gap, n, foot, () => H, h, years, 0);
      planks(o, at + gap, n, r, n, foot, () => H, h, years, 1);
      planks(o, r, f, l, f, foot, () => H, h, years, 2);
    }
    const up = t => H + R * (1 - abs(2 * t - 1)) - 0.06;
    planks(o, l, f, l, n, foot, up, h, years, 3);
    planks(o, r, n, r, f, foot, up, h, years, 4);
    o.block(0, H - 0.1, n, W + 0.3, 0.2, 0.2, { ...w, seed: h(7) });
    o.block(0, H - 0.1, f, W + 0.3, 0.2, 0.2, { ...w, seed: h(8) });
    for (const x of [l * 0.4, r * 0.4]) o.block(x, H - 0.06, 0, 0.17, 0.17, D, w); // beams across
    const v = 0.4,
      e = 0.42,
      k = R / (D / 2);
    slope(o, [l - v, H - e * k, n - e], [r + v, H - e * k, n - e], [r + v, H + R, 0.02], [l - v, H + R, 0.02]); // prettier-ignore
    slope(o, [r + v, H - e * k, f + e], [l - v, H - e * k, f + e], [l - v, H + R, -0.02], [r + v, H + R, -0.02]); // prettier-ignore
    o.block(0, H + R + 0.12, 0, W + 2 * v + 0.06, 0.2, 0.5, { mat: STRAW, ...no, tz: 0.4 });
    // two leaves: one shut, one folded back against the wall
    for (const s of [-1, 1]) {
      const open = s === (h(9) < 0.5 ? -1 : 1),
        q = put(o, at + s * gap, 0.04, n - 0.1, open ? 0 : 0);
      for (let i = 0; i < 4; i++)
        q.block((open ? s : -s) * (0.14 + i * 0.255), 0.02 * h(20 + i), open ? -0.05 : 0, 0.24, H - 0.24 - 0.04 * h(24 + i), 0.05, { ...w, seed: h(28 + i) }); // prettier-ignore
      for (const y of [0.4, H - 0.6]) q.block((open ? s : -s) * 0.5, y, open ? -0.1 : -0.05, 0.96, 0.12, 0.04, w); // prettier-ignore
      if (!open) wall(o, at + s * gap, n - 0.1, at, n - 0.1, H);
    }
    if (years > 0.35) boards(put(o, r + 0.05, 0, (h(10) - 0.5) * D * 0.4, -1.5708), 0, 1.3, 0, 0.8, 0.5, h(11)); // prettier-ignore
    // hay to one side, and up under the roof
    if (full > 0.08) {
      const s = at > 0 ? -1 : 1,
        a = W / 2 - 0.3,
        q = 1.1 + 1.6 * full;
      strewn(o, s * (a - q / 2), -0.1, 0.25, q, 0.7 + 1.3 * full, D - 0.8, h(12));
      if (full > 0.5) strewn(o, 0, H + 0.1, 0.2, W * 0.7, 0.7, D * 0.45, h(13));
    }
    wall(o, l, n, at - gap, n, H);
    wall(o, at + gap, n, r, n, H);
    wall(o, r, n, r, f, H);
    wall(o, r, f, l, f, H);
    wall(o, l, f, l, n, H);
  });
  if (years > 0.5 && h(14) < 0.6) prop(b, [W / 2 + 1, g(W / 2 + 1, 0.4), 0.4], [W / 2 + 0.05, H * 0.8, 0.4]); // prettier-ignore
}
// A shed that leans on something: its high side is at z 0, against a wall, a house or two trees, and it comes down towards -z. posts false: whatever it leans on holds
// the high side up. back: whether it has a wall there. beasts: straw on the floor and a rack to eat from; otherwise it is where the tools hang.
export function shed(
  b,
  {
    w: W = 3,
    d: D = 2,
    seed = 0.5,
    years = 0.6,
    means = 0.35,
    posts = true,
    back = true,
    beasts = false,
    high = 2.2,
  } = {},
  g = flat,
) {
  // prettier-ignore
  const h = of(seed),
    low = high - 0.55 - 0.12 * D,
    y = (x, z) => g(x, z) - 0.35,
    [l, r] = [-W / 2, W / 2];
  crooked(b, { seed, years, means, W, D, H: low, top: high, much: 0.8 }, o => {
    for (const x of [l, r]) {
      if (posts) drum(o, [x, y(x, 0), 0], [x + 0.05 * (h(1) - 0.5), high, 0], 0.09, { mat: WOOD, seed: h(2) }, 6); // prettier-ignore
      drum(o, [x, y(x, -D), -D], [x + 0.09 * (h(x > 0 ? 3 : 4) - 0.5), low, -D], 0.085, { mat: WOOD, seed: h(5) }, 6); // prettier-ignore
      stick(o, [x, low + 0.05, -D - 0.25], [x, high + 0.04, 0.1], 0.055, { ...w, thin: 0.9 });
      // side walls: boards, or hazel and clay
      if (h(x > 0 ? 6 : 7) < 0.8) {
        if (beasts || h(8) < 0.5) planks(o, x, -D, x, 0, -0.1, t => low + (high - low) * t - 0.02, h, years, x > 0 ? 5 : 6); // prettier-ignore
        else o.hex([[x - 0.05, -0.3, -D], [x + 0.05, -0.3, -D], [x + 0.05, -0.3, 0], [x - 0.05, -0.3, 0], [x - 0.05, low, -D], [x + 0.05, low, -D], [x + 0.05, high - 0.04, 0], [x - 0.05, high - 0.04, 0]], { mat: DAUB, ...no }); // prettier-ignore
        wall(o, x, -D, x, 0, low);
      }
    }
    stick(o, [l - 0.2, high + 0.02, 0], [r + 0.2, high + 0.05, 0], 0.07, { ...w, thin: 0.9 });
    stick(o, [l - 0.2, low + 0.02, -D], [r + 0.2, low, -D], 0.065, { ...w, thin: 0.9 });
    if (back) {
      planks(o, l, 0.02, r, 0.02, -0.1, () => high - 0.05, h, years, 7);
      wall(o, l, 0.02, r, 0.02, high);
    }
    const turf = means < 0.5 && h(9) < 0.4;
    slope(o, [l - 0.3, low - 0.02, -D - 0.4], [r + 0.3, low - 0.02, -D - 0.4], [r + 0.3, high + 0.1, 0.22], [l - 0.3, high + 0.1, 0.22], 0.17, turf ? EARTH : THATCH); // prettier-ignore
    for (let i = 0; i < 3; i++) {
      // poles over it, and stones on them, against the wind
      const x = l + (i + 0.5) * (W / 3) + 0.2 * (h(10 + i) - 0.5);
      stick(o, [x, low + 0.16, -D - 0.45], [x + 0.15, high + 0.3, 0.25], 0.03, { ...w, course: h(13 + i) < 0.2 ? 0.7 : 0 }); // prettier-ignore
    }
  });
  if (beasts) {
    strewn(b, 0, g(0, -D / 2) - 0.1, -D / 2, W - 0.2, 0.2, D - 0.2, h(15));
    rack(put(b, 0, g(0, -0.3), -0.35), W * 0.6, h);
  } else {
    // a rail with pegs, and what hangs there
    b.block(0, 1.35, -0.06, W - 0.3, 0.09, 0.05, w);
    const l1 = [scythe, rake, fork, flail, sickle].filter((f, i) => h(20 + i) < 0.75);
    l1.forEach((f, i) => f(put(b, l + 0.4 + ((W - 0.8) * (i + 0.5)) / l1.length, 0, -0.14)));
    if (h(26) < 0.6) stacked(put(b, r - 0.45, g(r - 0.45, -D / 2), -D / 2, 1.5708), D * 0.7, 0.7);
    else barrowed(put(b, r - 0.6, g(r - 0.6, -D / 2), -D / 2 - 0.2, 0.4), h);
  }
}

// A roof for a cart, on posts and open to the front (-z), so that what is loaded in the evening is dry in the morning. What stands under it is for others to draw.
export function cartshed(b, { w: W = 2.7, d: D = 3.6, seed = 0.5, years = 0.6, means = 0.4, sand = false } = {}, g = flat) {
  const h = of(seed),
    H = 2.15 + 0.25 * h(1),
    R = 0.55 + 0.45 * h(2),
    [l, r] = [-W / 2, W / 2],
    one = h(3) < 0.4; // one slope, or two that meet
  crooked(b, { seed, years, means, W, D, H, top: H + R, much: 0.9 }, o => {
    const y = z => (one ? H + R * (0.5 - z / D) : H);
    for (const x of [l, r])
      for (const z of [-D / 2, 0.1 * (h(4) - 0.5), D / 2]) {
        const f = g(x, z) - 0.4;
        drum(o, [x, f, z], [x + 0.08 * (h(5 + x + z) - 0.5), y(z), z], 0.08, { mat: WOOD, seed: h(9 + x + z) }, 6);
        if (z && h(12 + x + z) < 0.7) stick(o, [x, y(z) - 0.55, z], [x, y(z) - 0.03, z - Math.sign(z) * 0.5], 0.04, w);
      }
    for (const x of [l, r]) stick(o, [x, y(-D / 2 - 0.2), -D / 2 - 0.2], [x, y(D / 2 + 0.2), D / 2 + 0.2], 0.065, { ...w, thin: 0.9 }); // prettier-ignore
    for (const z of [-D / 2, D / 2]) stick(o, [l - 0.15, y(z) + 0.05, z], [r + 0.15, y(z) + 0.05, z], 0.06, w);
    // boarded up at the back, and on the side the rain comes from as far as the boards went
    planks(o, l, D / 2, r, D / 2, 0.1, () => y(D / 2) - 0.05, h, years, 8);
    wall(o, l, D / 2, r, D / 2, H);
    const e = h(20) < 0.5 ? l : r;
    if (h(21) < 0.7) planks(o, e, D / 2, e, D / 2 - D * (0.4 + 0.5 * h(22)), 0.1, () => H * 0.62, h, years, 9);
    const mat = sand ? STRAW : h(23) < 0.75 ? THATCH : EARTH,
      v = 0.34;
    if (one) slope(o, [r + v, y(D / 2 + 0.35), D / 2 + 0.35], [l - v, y(D / 2 + 0.35), D / 2 + 0.35], [l - v, y(-D / 2 - 0.4), -D / 2 - 0.4], [r + v, y(-D / 2 - 0.4), -D / 2 - 0.4], 0.17, mat); // prettier-ignore
    else {
      const n = -D / 2 - 0.35,
        f = D / 2 + 0.35,
        low = H - 0.12;
      slope(o, [l - v, low, f], [l - v, low, n], [0.02, H + R, n], [0.02, H + R, f], 0.2, mat);
      slope(o, [r + v, low, n], [r + v, low, f], [-0.02, H + R, f], [-0.02, H + R, n], 0.2, mat);
      o.block(0, H + R + 0.1, 0, 0.42, 0.16, D + 0.8, { mat: STRAW, ...no, tx: 0.4 });
    }
  });
}

// ------------------------------------------------------------------ tools, hanging by their heads from 1.4 m or standing about
const hung = (b, long) => stick(b, [0, 1.52, 0], [0.03, 1.52 - long, -0.02], 0.016);
const scythe = b => {
  hung(b, 1.35);
  stick(b, [-0.02, 0.9, 0], [-0.02, 0.9, -0.14], 0.013);
  for (let i = 0; i < 4; i++) {
    const a = i * 0.2,
      c = (i + 1) * 0.2;
    b.block(0.1 + 0.19 * i, 1.5 - 0.5 * a * a - 0.02, 0, 0.21, 0.06 - 0.01 * i, 0.012, { ...I, roll: -(a + c) * 0.5 }); // prettier-ignore
  }
};
const rake = b => {
  hung(b, 1.4);
  stick(b, [-0.3, 1.5, 0], [0.3, 1.5, 0], 0.017);
  for (let i = 0; i < 7; i++) stick(b, [-0.27 + i * 0.09, 1.5, 0], [-0.27 + i * 0.09, 1.51, -0.1], 0.008);
};
const fork = b => {
  hung(b, 1.25);
  for (const e of [-1, 0, 1]) stick(b, [0, 1.5, 0], [e * 0.11, 1.8, -0.02 - 0.03 * abs(e)], 0.011);
};
const flail = b => {
  hung(b, 1.2);
  stick(b, [0.05, 1.5, 0], [0.09, 0.85, -0.03], 0.023);
};
const sickle = b => {
  for (let i = 0; i < 5; i++) {
    const a = -0.4 + i * 0.6,
      c = a + 0.6;
    stick(b, [0.13 * cos(a), 1.32 + 0.13 * sin(a), 0], [0.13 * cos(c), 1.32 + 0.13 * sin(c), 0], 0.012, I);
  }
  stick(b, [0.12, 1.27, 0], [0.13, 1.12, 0], 0.017);
};
// A barrow with one wheel, its handles towards -z, somebody's load of dung or billets still in it.
function barrowed(b, h) {
  for (const e of [-1, 1]) {
    stick(b, [e * 0.24, 0.42, -0.95], [e * 0.13, 0.26, 0.55], 0.026);
    stick(b, [e * 0.22, 0.38, -0.35], [e * 0.25, 0, -0.4], 0.022);
  }
  drum(b, [-0.05, 0.2, 0.58], [0.05, 0.2, 0.58], 0.2, w, 10);
  b.block(0, 0.36, -0.12, 0.52, 0.05, 0.75, w);
  b.block(0, 0.38, 0.26, 0.5, 0.26, 0.04, { ...w, pitch: 0.25 });
  if (h(40) < 0.6) b.block(0, 0.4, -0.08, 0.44, 0.24, 0.6, { mat: EARTH, ...no, tx: 0.5, tz: 0.6 });
  else billets(put(b, 0, 0.42, -0.1), 5, 0.2, 3);
}
export const barrow = (b, seed = 0.5) => barrowed(b, of(seed));
// Hay behind bars, for beasts to pull it out of.
export function rack(b, W = 1.6, h = of(0.5)) {
  for (const e of [-1, 1]) stick(b, [(e * W) / 2, -0.2, 0], [(e * W) / 2, 1.15, 0.05], 0.04);
  for (const y of [0.55, 1.1]) stick(b, [-W / 2 - 0.1, y, -0.05 - 0.3 * (y - 0.55)], [W / 2 + 0.1, y, -0.05 - 0.3 * (y - 0.55)], 0.03); // prettier-ignore
  for (let i = 0; i < W / 0.22; i++) stick(b, [-W / 2 + 0.1 + i * 0.22, 0.5, -0.04], [-W / 2 + 0.1 + i * 0.22, 1.14, -0.24], 0.012); // prettier-ignore
  b.block(0, 0.56, 0, W * 0.92, 0.5 + 0.2 * h(41), 0.3, { mat: STRAW, course: 1, ...no, tz: 1.25, tx: 0.9 });
}
// Bees: baskets of straw on a bench, their little doors to -z, under a board or two.
export function skeps(b, n = 3, seed = 0.5) {
  const h = of(seed),
    L = n * 0.62 + 0.2;
  for (const e of [-1, 1]) b.block(e * (L / 2 - 0.2), -0.2, 0, 0.14, 0.65, 0.36, w);
  b.block(0, 0.44, 0, L, 0.06, 0.52, { mat: WOOD });
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.62,
      r = 0.21 + 0.03 * h(i);
    for (let k = 0; k < 4; k++) drum(b, [x, 0.5 + k * 0.1, 0], [x, 0.605 + k * 0.1, 0], r * [1, 1.02, 0.86, 0.55][k], { mat: STRAW, ...no, seed: h(i + 5), thin: [1.02, 0.86, 0.66, 0.3][k] }); // prettier-ignore
    b.block(x, 0.5, -r * 0.98, 0.09, 0.06, 0.04, { mat: BURNT, ...no });
  }
}
// Dung and old straw, heaped where the cart can get at it, with a fork left standing in it.
export function midden(b, r = 1.1, seed = 0.5) {
  const h = of(seed);
  b.block(0, -0.15, 0, r * 2, 0.75, r * 1.7, { mat: EARTH, tx: 0.45, tz: 0.4, seed: h(1) });
  b.block(0.2, -0.12, 0.25, r * 1.7, 0.72, r * 1.6, { mat: STRAW, ...no, yaw: 0.7, tx: 0.35, tz: 0.4, seed: h(2) }); // prettier-ignore
  stick(b, [0.1, 0.45, 0], [0.35, 1.65, -0.2], 0.016);
}
// A harrow leaning on its edge: a frame of poles with teeth.
export function harrow(b) {
  const o = [];
  for (let i = 0; i < 4; i++) o.push([-0.6 + i * 0.4]);
  for (const [x] of o) stick(b, [x, 0.02, -0.3], [x, 1.15, 0.05], 0.03);
  for (const t of [0.12, 0.5, 0.9]) {
    const y = 0.02 + 1.13 * t,
      z = -0.3 + 0.35 * t;
    stick(b, [-0.72, y, z], [0.72, y, z], 0.026);
    for (const [x] of o) stick(b, [x, y, z], [x, y - 0.04, z - 0.17], 0.013, I);
  }
}
// A ladder against something at z 0, to a height.
export function ladder(b, H = 2.4) {
  for (const e of [-1, 1]) stick(b, [e * 0.2, -0.05, -0.75], [e * 0.17, H, -0.03], 0.028);
  for (let i = 1; i < H / 0.33; i++) {
    const t = (i * 0.33) / H;
    stick(b, [-0.24, H * t, -0.75 + 0.72 * t], [0.24, H * t + 0.015 * (i % 2), -0.75 + 0.72 * t], 0.017);
  }
}
// A house for hens on short legs, with a plank to walk up.
export function coop(b, seed = 0.5) {
  const h = of(seed);
  for (const x of [-0.5, 0.5]) for (const z of [-0.35, 0.35]) b.block(x, -0.2, z, 0.08, 0.6, 0.08, w); // prettier-ignore
  b.block(0, 0.4, 0, 1.2, 0.62, 0.85, { mat: WOOD, seed: h(1) });
  for (const e of [-1, 1]) b.block(0, 0.98, e * 0.26, 1.42, 0.07, 0.66, { ...w, pitch: e * 0.5, seed: h(2) });
  b.block(0.2, 0.42, -0.44, 0.24, 0.32, 0.03, { mat: BURNT, ...no });
  stick(b, [0.2, 0.42, -0.45], [0.25, 0, -1.2], 0.07, { ...w, thin: 1 });
}
// Woven baskets for hens to lay in, eggs and all, or for whatever is being gathered.
export const nest = b => wicker(b, 1, 0.22, 0.2);

// What people build who have nothing to build with: huts of cart sides, old doors, sacking and sods; a cloth over a cart; stalls under a rag; a long roof
// that anybody may sleep under; a wagon ground. Each stands about (0, 0) of its own frame with its front to -z. g(x, z) is the ground there, from 0.
// None is a pattern filled in: its size, what each side is made of, how it leans and what stands about come from `seed`; `years` is how long somebody has
// lived in it (0: put up last week, 1: as good as it gets), and mends show on it.
import { hash } from './random.js';
import { STONE, DAUB, WOOD, THATCH, BURNT, GLOW, STRAW, IRON, EARTH } from './stuff.js';
import {
  put,
  stick,
  rag,
  sack,
  bucket,
  billets,
  stacked,
  stool,
  bench,
  wheel,
  rock,
} from './goods.js';
import { crooked, rough, boards, prop, trinket, TRINKETS } from './handmade.js';
import { patch } from './patches.js';
import { trough, hayheap, straw, loaf, jug, bowls, mug, casks } from './furniture.js';
import { cart } from './homes.js';
import { cask, woven } from './stores.js';

const { sin, cos, floor, min, max, PI } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  T = { mat: STRAW, ...no },
  flat = () => 0,
  DULL = [14, 5, 8, 10, 12, 5, 14, 1], // what cloth looks like that has been out in the rain for years
  of = seed => {
    const k = floor(seed * 65521) + 3;
    return q => hash(k, q, 2311);
  },
  pick = (l, h) => l[min(l.length - 1, floor(h * l.length))],
  bump = (b, x0, x1, y0, y1, z0, z1) => b.solidOnly([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]); // prettier-ignore

// A cloth between four corners, a and b along its front, c and d behind, hanging through in the middle by `sag`. Seen from both sides.
export function cloth(b, a, b2, c, d, dye, { sag = 0.12, n = 4, seed = 0.5, sewn = true } = {}) {
  const h = of(seed),
    m = 3,
    P = (u, v) => {
      const s = [0, 1, 2].map(i => (a[i] * (1 - u) + b2[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v),
        low =
          sag * (4 * u * (1 - u)) * (0.35 + 2.6 * v * (1 - v)) + 0.035 * sin(u * 9 + 6 * seed) * (0.4 + v);
      return [s[0], s[1] - low, s[2]];
    };
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const q = [P(i / n, j / m), P((i + 1) / n, j / m), P((i + 1) / n, (j + 1) / m), P(i / n, (j + 1) / m)];
      b.hex([...q, ...q.map(p => [p[0], p[1] + 0.02, p[2]])], rag(dye, { lay: true, seed: 0.3 }));
    }
  // sewn where it tore
  if (sewn && h(1) < 0.6) {
    const u = 0.2 + 0.5 * h(2),
      v = 0.2 + 0.4 * h(3),
      q = [P(u, v), P(u + 0.2, v), P(u + 0.2, v + 0.3), P(u, v + 0.3)];
    b.hex(
      [...q.map(p => [p[0], p[1] - 0.012, p[2]]), ...q.map(p => [p[0], p[1] + 0.036, p[2]])],
      rag(pick(DULL, h(4))),
    );
  }
}
// One side of a hut, L long and H high at its left end, H2 at its right, looking to -z. Something large is put up first, then whatever closes the rest.
function side(b, x, z, yaw, L, H, H2, h, years, k, door) {
  const o = put(b, x, 0, z, yaw),
    low = min(H, H2);
  // what keeps the wind out, behind it all: sacking or clay
  const back = h(k) < 0.25 + 0.5 * years ? { mat: DAUB, ...no, course: 0.2 } : rag(pick(DULL, h(k + 1))),
    hole = door ? [door[0], door[1]] : null,
    panel = (x0, x1, y0, m, z0, t) => {
      const y = u => H + (H2 - H) * (u / L + 0.5);
      if (x1 - x0 > 0.05)
        o.hex([[x0, y0, z0], [x1, y0, z0], [x1, y0, z0 + t], [x0, y0, z0 + t], [x0, y(x0), z0], [x1, y(x1), z0], [x1, y(x1), z0 + t], [x0, y(x0), z0 + t]], m); // prettier-ignore
    },
    parts = hole ? [[-L / 2, hole[0]], [hole[1], L / 2]] : [[-L / 2, L / 2]]; // prettier-ignore
  for (const [x0, x1] of parts) panel(x0, x1, -0.3, back, 0, 0.05);
  if (hole) panel(hole[0], hole[1], min(low - 0.12, 1.62), back, 0, 0.05);
  parts.forEach(([x0, x1], i) => {
    const wide = x1 - x0;
    if (wide < 0.35) return;
    const n = max(1, Math.round(wide / 1.35));
    for (let j = 0; j < n; j++) {
      const c = x0 + ((j + 0.5) * wide) / n,
        s = h(k + 5 + i * 7 + j),
        W = (wide / n) * 0.98,
        what = pick(['cartside', 'door', 'rack', 'crates', 'table', 'planks', 'planks', 'hurdle'], s),
        tall = (0.55 + 0.35 * h(k + 9 + j)) * low;
      if (what === 'planks') {
        // boards of three carts and a chest, upright
        for (let u = -W / 2 + 0.08, m = 0; u < W / 2; m++) {
          const a = 0.11 + 0.1 * h(k + 60 + m + j * 11),
            y = H + (H2 - H) * ((c + u) / L + 0.5);
          if (h(k + 80 + m) > 0.07)
            o.block(c + u + a / 2 - 0.05, -0.2, -0.045, a - 0.012, (y + 0.17) * (0.86 + 0.16 * h(k + 100 + m + j)), 0.03, { ...w, seed: h(k + 120 + m), roll: 0.05 * (h(k + 140 + m) - 0.5), course: h(k + 160 + m) < 0.12 ? 0.8 : 0 }); // prettier-ignore
          u += a;
        }
      } else if (what === 'hurdle') {
        for (let u = 0; u <= 4; u++) stick(o, [c - W / 2 + (u * W) / 4, -0.2, -0.05], [c - W / 2 + (u * W) / 4, tall + 0.2, -0.05], 0.024); // prettier-ignore
        for (let v = 0; v < tall / 0.13; v++) stick(o, [c - W / 2, 0.05 + v * 0.13, -0.05 - 0.03 * (v % 2)], [c + W / 2, 0.06 + v * 0.13, -0.05 - 0.03 * ((v + 1) % 2)], 0.022, { ...w, seed: h(k + v), thin: 1 }); // prettier-ignore
      } else patch(o, c, 0.02, -0.06, W, tall, s, { what, tied: false });
    }
  });
  // nailed over what was left open, the longer somebody stays the more of it
  if (years * 1.2 > h(k + 30))
    boards(o, (h(k + 31) - 0.5) * L * 0.4, low * 0.75, -0.1, min(1.1, L * 0.5), 0.34, h(k + 32));
  if (door) {
    const [x0, x1] = hole,
      y = min(low - 0.1, 1.64);
    stick(o, [x0, -0.25, -0.07], [x0, y + 0.1, -0.07], 0.045);
    stick(o, [x1, -0.25, -0.07], [x1, y + 0.1, -0.07], 0.045);
    stick(o, [x0 - 0.12, y + 0.03, -0.08], [x1 + 0.12, y + 0.05, -0.08], 0.04);
    o.block((x0 + x1) / 2, 0, 0.09, x1 - x0, y, 0.03, { mat: BURNT, ...no }); // dark in there
    if (years > 0.55 && h(33) < 0.7)
      patch(o, x0 - 0.12, 0.03, -0.32, x1 - x0, y - 0.08, h(34), { what: 'door', tied: false });
    else {
      // a cloth for a door, drawn to one side
      const e = h(35) < 0.5 ? 0.45 : 0.75;
      for (let i = 0; i < 3; i++) o.block(x0 + ((i + 0.5) * (x1 - x0) * e) / 3, 0.12 + 0.05 * i, -0.1 - 0.03 * (i % 2), ((x1 - x0) * e) / 3 + 0.02, y - 0.14 - 0.05 * i, 0.02, rag(pick(DULL, h(36)))); // prettier-ignore
    }
    const s = 0.08;
    for (const [p, q] of parts) if (q - p > 0.2) bump(o, p, q, 0, low, -s, s);
  } else bump(o, -L / 2, L / 2, 0, low, -0.08, 0.08);
}
// A roof from the front eaves to the back: what it is made of, and what keeps it down.
function lid(b, W, D, f, r, h, years) {
  const e = 0.28,
    x = W / 2 + e,
    y = z => f + ((r - f) * (z + D / 2)) / D,
    q = [[-x, y(-D / 2 - e), -D / 2 - e], [x, y(-D / 2 - e), -D / 2 - e], [x, y(D / 2 + e), D / 2 + e], [-x, y(D / 2 + e), D / 2 + e]], // prettier-ignore
    up = t => q.map(p => [p[0], p[1] + t, p[2]]),
    kind = h(50) < 0.3 + 0.35 * years ? 'turf' : h(50) < 0.75 ? 'boards' : 'cloth';
  for (const s of [-1, 0, 1]) stick(b, [s * W * 0.45, y(-D / 2 - e) - 0.05, -D / 2 - e], [s * W * 0.45, y(D / 2 + e) - 0.05, D / 2 + e], 0.045); // prettier-ignore
  if (kind === 'turf') b.hex([...q, ...up(0.17)], { mat: h(51) < 0.5 ? EARTH : THATCH, ...no });
  else if (kind === 'cloth') cloth(b, q[0], q[1], q[2], q[3], pick(DULL, h(52)), { sag: 0.1, seed: h(53) });
  else
    for (let u = -x, i = 0; u < x; i++) {
      const a = 0.16 + 0.16 * h(170 + i),
        c = u + a / 2,
        s = 0.04 * (h(190 + i) - 0.5),
        t = 0.03 * (i % 2),
        [z0, z1] = [-D / 2 - e - 0.15 * h(210 + i), D / 2 + e + 0.15 * h(230 + i)];
      if (h(250 + i) > 0.05)
        b.hex([[c - a / 2, y(z0) + t, z0], [c + a / 2, y(z0) + t, z0], [c + a / 2 + s, y(z1) + t, z1], [c - a / 2 + s, y(z1) + t, z1], [c - a / 2, y(z0) + t + 0.03, z0], [c + a / 2, y(z0) + t + 0.03, z0], [c + a / 2 + s, y(z1) + t + 0.03, z1], [c - a / 2 + s, y(z1) + t + 0.03, z1]], { ...w, seed: h(270 + i), course: h(290 + i) < 0.1 ? 0.8 : 0 }); // prettier-ignore
      u += a - 0.02;
    }
  b.cover([...q, ...up(0.17)]);
  if (kind !== 'cloth' && h(54) < 0.55) {
    // sacking over the place where it comes in
    const a = (h(55) - 0.5) * W * 0.4,
      z = (h(56) - 0.5) * D * 0.3,
      t = kind === 'turf' ? 0.18 : 0.07,
      p = (u, v) => [a + u * W * 0.28, y(z + v * D * 0.3) + t, z + v * D * 0.3],
      l = [p(-1, -1), p(1, -1.1), p(0.9, 1), p(-1.1, 0.9)];
    b.hex([...l, ...l.map(k => [k[0], k[1] + 0.02, k[2]])], rag(pick(DULL, h(57))));
  }
  const high = kind === 'turf' ? 0.18 : 0.08;
  for (let i = 0; i < 2 + 3 * h(58); i++) {
    const u = (h(60 + i) - 0.5) * W,
      z = (h(65 + i) - 0.5) * D;
    if (i === 1) wheel(put(b, u * 0.6, y(z) + high, z, h(70)), 0.4, 1.5);
    else
      b.block(u, y(z) + high - 0.03, z, 0.2 + 0.1 * h(75 + i), 0.13, 0.18, {
        mat: STONE,
        ...no,
        course: -1,
        tx: 0.7,
        tz: 0.7,
        yaw: h(70 + i) * 6,
      });
  }
  return { y, high };
}
// Hoops over a cart that stands at (x, y, z), and a cloth over those.
function hooped(b, x, y, z, yaw, dye, other, L = 0.95) {
  const o = put(b, x, y, z, yaw),
    n = 7,
    arc = (i, w) => [0.62 * cos((i / n) * PI), 0.8 + 0.98 * sin((i / n) * PI), w];
  for (let i = 0; i < n; i++) cloth(o, arc(i, -L), arc(i + 1, -L), arc(i + 1, L + 0.1), arc(i, L + 0.1), i === 2 ? other : dye, { sag: 0.02, n: 1, seed: 0.1, sewn: false }); // prettier-ignore
  for (const w of [-L, L]) for (let i = 0; i < n; i++) stick(o, arc(i, w), arc(i + 1, w), 0.018);
}
// A hut, W wide and D deep. Gives back { door, smoke } in its own frame.
export function hut(b, { W = 3, D = 2.6, seed = 0.5, years = 0.4 } = {}, g = flat) {
  const h = of(seed),
    kind = h(1) < 0.2 - 0.1 * years ? 'tent' : h(1) < 0.36 ? 'cart' : h(1) < 0.5 + 0.1 * years ? 'sods' : 'boards',
    foot = max(0, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => g((u * W) / 2, (v * D) / 2))); // prettier-ignore
  let smoke = null;
  const at = (x, z) => g(x, z);
  if (kind === 'tent') {
    // two crossed poles at each end, a third over them, and a sail that has seen the sea
    const H = 1.55 + 0.3 * h(2),
      dye = pick(DULL, h(3)),
      L = W * 0.46;
    for (const z of [-D / 2, D / 2]) for (const e of [-1, 1]) stick(b, [e * 0.75, at(e * 0.75, z) - 0.1, z], [-e * 0.16, H + 0.22, z + 0.05 * e], 0.032); // prettier-ignore
    stick(b, [0, H, -D / 2 - 0.25], [0, H - 0.08, D / 2 + 0.25], 0.036, { ...w, thin: 1 });
    for (const e of [-1, 1]) cloth(b, [e * L, at(e * L, -D / 2) + 0.05, -D / 2 - 0.1], [e * L, at(e * L, D / 2) + 0.05, D / 2 + 0.1], [0, H, D / 2 + 0.12], [0, H + 0.03, -D / 2 - 0.12], e > 0 || h(4) < 0.6 ? dye : pick(DULL, h(5)), { sag: 0.1, seed: h(6 + e) }); // prettier-ignore
    b.hex([[-L, 0, D / 2], [L, 0, D / 2], [L, 0, D / 2 + 0.03], [-L, 0, D / 2 + 0.03], [-0.02, H - 0.1, D / 2], [0.02, H - 0.1, D / 2], [0.02, H - 0.1, D / 2 + 0.03], [-0.02, H - 0.1, D / 2 + 0.03]], rag(dye)); // prettier-ignore
    for (const e of [-1, 1]) for (const z of [-D / 2, 0, D / 2]) rock(put(b, e * (L + 0.06), at(e * L, z) - 0.03, z, z + e), 0.12 + 0.05 * h(9 + z), 3 + e, false); // prettier-ignore
    straw(put(b, 0.1, at(0, 0), 0.1), 1.1, D * 0.8, h(10));
    b.block(0.15, at(0, 0) + 0.06, 0.2, 0.7, 0.07, 1.4, rag(pick(DULL, h(11)), { yaw: 0.1 }));
    b.cover([[-L, 0, -D / 2], [L, 0, -D / 2], [L, 0, D / 2], [-L, 0, D / 2], [-0.1, H, -D / 2], [0.1, H, -D / 2], [0.1, H, D / 2], [-0.1, H, D / 2]]); // prettier-ignore
  } else if (kind === 'cart') {
    // the cart that brought them here, with hoops over it. It is not going anywhere any more: one wheel has been sold
    const y = foot,
      dye = pick(DULL, h(3)),
      L = 0.95,
      X = -W / 2 + 1.05;
    cart(b, X, y, 0.1, 0.05 * (h(4) - 0.5), { seed: h(5), load: 0 });
    hooped(b, X, y, 0.1, 0, dye, pick(DULL, h(6)), L);
    b.block(X, y + 0.8, L, 1.25, 0.8, 0.03, rag(dye));
    for (const e of [-1, 1])
      stick(b, [X + e * 0.45, at(X, -1.7) - 0.05, -1.5], [X + e * 0.42, y + 0.62, -0.75], 0.03); // on two sticks, to keep it level
    // and a lean-to on the lee side
    const R = X + 0.8,
      to = W / 2;
    if (to - R > 0.8) {
      cloth(b, [R - 0.1, y + 1.42, -D * 0.42], [R - 0.1, y + 1.36, D * 0.42], [to, at(to, D * 0.4) + 0.62, D * 0.46], [to, at(to, -D * 0.4) + 0.7, -D * 0.46], pick(DULL, h(7)), { sag: 0.1, seed: h(8) }); // prettier-ignore
      for (const z of [-0.44, 0.44])
        stick(b, [to, at(to, z * D) - 0.2, z * D], [to, at(to, z * D) + 0.75, z * D], 0.032);
      straw(put(b, (R + to) / 2, at((R + to) / 2, 0), 0), to - R, D * 0.6, h(12));
    }
    bump(b, X - 0.7, X + 0.7, y, y + 1.4, -1, 1);
  } else {
    const F = (kind === 'sods' ? 1.72 : 1.86) + 0.24 * h(2) + 0.14 * years,
      R = F - 0.3 - 0.25 * h(3),
      at0 = (h(4) - 0.5) * (W - 1.5),
      door = [at0 - 0.36, at0 + 0.36],
      o = put(b, 0, foot, 0);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.block((u * W) / 2, g((u * W) / 2, (v * D) / 2) - 0.3, (v * D) / 2, 0.4, foot + 0.36 - g((u * W) / 2, (v * D) / 2), 0.4, { mat: STONE, ...no, course: -1, tx: 0.8, tz: 0.8 }); // prettier-ignore
    crooked(o, { seed, years: 0.5 + 0.5 * h(5), means: 0.05, W, D, H: F, top: F + 0.2, much: 1.15 }, q => {
      if (kind === 'sods') {
        const wall = (x, z, a, d, H) => {
          // sods laid like bricks, wider at the foot
          const n = floor(H / 0.2);
          for (let i = 0; i < n; i++) q.block(x + 0.03 * (h(80 + i) - 0.5), i ? i * 0.2 : -0.35, z, a - 0.014 * i, i ? 0.205 : 0.56, d - 0.016 * i, { mat: EARTH, ...no, seed: h(100 + i), tx: 0.97, tz: 0.95 }); // prettier-ignore
          bump(q, x - a / 2, x + a / 2, 0, H, z - d / 2, z + d / 2);
        };
        wall(-W / 2 + 0.12, 0, 0.5, D, R);
        wall(W / 2 - 0.12, 0, 0.5, D, R);
        wall(0, D / 2 - 0.12, W, 0.5, R);
        side(q, 0, -D / 2, 0, W, F, F, h, years, 300, door);
      } else {
        side(q, 0, -D / 2, 0, W, F, F, h, years, 300, door);
        side(q, 0, D / 2, PI, W, R, R, h, years, 420);
        side(q, W / 2, 0, -PI / 2, D, F, R, h, years, 540);
        side(q, -W / 2, 0, PI / 2, D, R, F, h, years, 660);
      }
      const { y } = lid(q, W, D, F, R, h, years);
      if (years > 0.4 && h(13) < 0.75) {
        // somebody has a hearth in there by now, under half a barrel with no bottom
        const x = (at0 > 0 ? -1 : 1) * W * 0.26,
          z = D * 0.2;
        q.round([x, y(z) - 0.1, z], [x + 0.04, y(z) + 0.62, z], 0.17, 0.14, {
          mat: h(14) < 0.5 ? WOOD : DAUB,
          ...no,
          caps: 2,
        });
        smoke = [x, foot + y(z) + 0.7, z];
      }
    });
    if (h(15) < 0.5) prop(b, [W / 2 + 0.8, g(W / 2 + 0.8, 0), 0.1], [W / 2 + 0.06, foot + R * 0.8, 0.1]);
    if (h(16) < 0.55) trinket(o, pick(Object.keys(TRINKETS).filter(k => ['horseshoe', 'wreath', 'horns', 'herbs', 'onions', 'chime'].includes(k)), h(17)), door[1] + 0.3, F - 0.32, -D / 2 - 0.14, 0, h(18)); // prettier-ignore
  }
  // what stands about: more of it the longer they have been here
  const things = [q => bucket(q, h(20) < 0.2), q => woven(q, h(41), { form: pick(['bushel', 'flat', 'back', 'trug'], h(42)), holds: pick([null, 'onions', 'turnips', 'nuts'], h(43)), full: 0.5 }), q => sack(q), q => billets(q, 6, 0.25, 3), q => stool(q), q => cask(q, h(44), { holds: 'water', full: h(45) }), q => jug(q, h(21)), q => stacked(q, 1.1, 0.5)]; // prettier-ignore
  for (let i = 0; i < 1 + 3.6 * years + h(22); i++) {
    const e = i % 2 ? 1 : -1,
      x = e * (W / 2 - 0.25 - 0.5 * h(23 + i)),
      z = -D / 2 - 0.42 - 0.3 * h(28 + i);
    pick(things, h(33 + i))(put(b, x, g(x, z), z, 0.6 * (h(38 + i) - 0.5)));
  }
  return { smoke, kind };
}

// What a hut turns into when nobody pulls it down: on the same few square metres, and upwards because there is no room beside. The ground floor is of
// field stone or clay by now, but on one side the old boards are still there; each floor hangs out a little over the lane and was built by somebody with
// another idea; the way up is outside. floors: 1 to 3. dry: a land without rain, where roofs are flat and people sleep on them.
export function narrow(
  b,
  { W = 3, D = 2.8, seed = 0.5, floors = 2, years = 0.7, dry = false } = {},
  g = flat,
) {
  const h = of(seed),
    foot = max(0, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => g((u * W) / 2, (v * D) / 2))), // prettier-ignore
    o = put(b, 0, foot, 0),
    at = (h(4) - 0.5) * (W - 1.5), // the door is where it was
    tall = [2.15 + 0.2 * h(1)];
  for (let i = 1; i < floors; i++) tall.push(1.95 + 0.25 * h(1 + i));
  const top = tall.reduce((a, t) => a + t, 0),
    first = dry || h(5) < 0.5 ? DAUB : STONE;
  let smoke;
  crooked(o, { seed, years, means: 0.1, W, D, H: top, top: top + 1.3, much: 0.55 + 0.12 * floors }, q => {
    let y = 0,
      [w0, d0] = [W, D],
      z0 = 0;
    tall.forEach((t, i) => {
      const mat = i ? (h(10 + i) < (dry ? 0.8 : 0.45) ? DAUB : WOOD) : first,
        m = { mat, ...no, course: mat === STONE ? -1 : mat === WOOD ? 1 : 0.1, seed: h(20 + i) },
        e = i ? 0.02 : -0.4 - foot,
        thick = 0.2;
      if (i) {
        // out over the lane, on the ends of its beams
        const out = 0.16 + 0.24 * h(30 + i);
        d0 += out;
        z0 -= out / 2;
        w0 += 0.12 * (h(33 + i) - 0.3);
        for (let u = 0; u < 4; u++) q.block(-w0 / 2 + 0.2 + (u * (w0 - 0.4)) / 3, y - 0.14, z0 - d0 / 2 + 0.3, 0.13, 0.14, 0.72, { ...w, seed: h(36 + u) }); // prettier-ignore
      }
      const F = z0 - d0 / 2,
        B = z0 + d0 / 2;
      q.block(0, y + e, B - thick / 2, w0, t - e, thick, m);
      for (const s of [-1, 1]) q.block(s * (w0 / 2 - thick / 2), y + e, z0, thick, t - e, d0 - 2 * thick, m);
      if (!i) {
        const [a, c] = [at - 0.42, at + 0.42];
        for (const [p, r] of [[-w0 / 2, a], [c, w0 / 2]]) if (r - p > 0.05) q.block((p + r) / 2, y + e, F + thick / 2, r - p, t - e, thick, m); // prettier-ignore
        q.block(at, y + 1.8, F + thick / 2, 0.84, t - 1.8, thick, m);
        q.block(at, y, F + thick, 0.84, 1.8, 0.04, { mat: BURNT, ...no });
        stick(q, [a - 0.12, 1.84, F - 0.03], [c + 0.12, 1.86, F - 0.03], 0.075, { ...w, thin: 1 });
        if (h(40) < 0.7)
          for (let k = 0; k < 4; k++) q.block(a + 0.1 + k * 0.21, 0.03, F + 0.06, 0.2, 1.76 - 0.03 * h(41 + k), 0.05, { ...w, seed: h(44 + k) }); // prettier-ignore
        else q.block(at - 0.12, 0.06, F - 0.02, 0.56, 1.72, 0.025, rag(pick(DULL, h(48))));
        q.block(at, -0.5 - foot, F - 0.25, 1.05, 0.56 + foot, 0.5, { mat: STONE, course: -1 });
        // the side of the first hut, that nobody saw a reason to take away
        const s = h(50) < 0.5 ? -1 : 1;
        side(
          q,
          s * (w0 / 2 + 0.03),
          z0,
          s > 0 ? -PI / 2 : PI / 2,
          d0 * 0.96,
          t * 0.82,
          t * 0.82,
          h,
          0.9,
          540,
        );
        for (const [p, r] of [[-w0 / 2, a], [c, w0 / 2]]) if (r - p > 0.2) bump(q, p, r, 0, t, F, F + thick); // prettier-ignore
        bump(q, -w0 / 2, w0 / 2, 0, t, B - thick, B);
        for (const e of [-1, 1]) bump(q, (e * w0) / 2 - 0.1, (e * w0) / 2 + 0.1, 0, t, F, B);
      } else {
        q.block(0, y + e, F + thick / 2, w0, t - e, thick, m);
        if (mat === DAUB)
          // timbers, no two of them out of the same tree
          for (const x of [-w0 / 2 + 0.06, w0 * (h(52 + i) - 0.5) * 0.5, w0 / 2 - 0.06]) stick(q, [x, y, F - 0.01], [x + 0.1 * (h(55 + i) - 0.5), y + t, F - 0.01], 0.06, { ...w, thin: 1 }); // prettier-ignore
        bump(q, -w0 / 2, w0 / 2, y, y + t, F, B);
      }
      // a window or two, where there was a gap or somebody made one
      const n = i ? 1 + (h(60 + i) < 0.45) : h(63) < 0.5 ? 1 : 0;
      for (let k = 0; k < n; k++) {
        const x = i
            ? (k + 0.5 - n / 2) * w0 * 0.46 + 0.2 * (h(64 + i + k) - 0.5)
            : at > 0
              ? -w0 * 0.27
              : w0 * 0.27,
          Y = y + 0.8 + 0.2 * h(67 + i + k),
          [a, c] = [0.4 + 0.2 * h(70 + i + k), 0.5 + 0.2 * h(73 + k)];
        q.block(x, Y, F - 0.012, a, c, 0.03, { mat: BURNT, ...no });
        for (const v of [Y - 0.05, Y + c])
          q.block(x, v, F - 0.03, a + 0.18, 0.06, 0.06, { ...w, seed: h(76 + k) });
        const s = h(78 + i + k);
        if (s < 0.4) q.block(x + a * 0.8, Y, F - 0.06, a * 0.55, c, 0.03, { ...w, yaw: -0.25, seed: s });
        else if (s < 0.6) boards(q, x, Y + c / 2, F - 0.05, a + 0.2, c * 0.7, s);
        else if (s < 0.75) stick(q, [x, Y - 0.1, F], [x + 0.1, Y + 0.05, F - 1.1], 0.02).block(x + 0.07, Y - 0.62, F - 0.75, 0.03, 0.62, 0.4, rag(pick(DULL, h(81)))); // prettier-ignore
      }
      if (h(84 + i) < 0.5)
        boards(q, (h(87 + i) - 0.5) * w0 * 0.5, y + t * 0.55, F - 0.06, 0.8, 0.4, h(90 + i));
      y += t;
    });
    // the roof
    const X = w0 / 2 + 0.25,
      F = z0 - d0 / 2 - 0.3,
      B = z0 + d0 / 2 + 0.25;
    if (dry) {
      q.block(0, y - 0.02, z0, w0 + 0.1, 0.16, d0 + 0.1, { mat: DAUB, ...no, course: 0.2 });
      for (const [x, z, a, d] of [[0, -d0 / 2, w0, 0.16], [0, d0 / 2, w0, 0.16], [-w0 / 2, 0, 0.16, d0], [w0 / 2, 0, 0.16, d0]]) q.block(x, y + 0.1, z0 + z, a, 0.35 + 0.2 * h(94), d, { mat: DAUB, ...no, course: 0.2 }); // prettier-ignore
      if (h(95) < 0.6) {
        const p = [[-w0 * 0.42, -d0 * 0.4], [w0 * 0.3, -d0 * 0.4], [w0 * 0.3, d0 * 0.4], [-w0 * 0.42, d0 * 0.4]]; // prettier-ignore
        for (const [x, z] of p) stick(q, [x, y, z0 + z], [x, y + 1.9, z0 + z], 0.03);
        cloth(q, ...p.map(([x, z], i) => [x, y + 1.75 + 0.1 * h(96 + i), z0 + z]), pick(DULL, h(99)), {
          sag: 0.2,
          seed: h(98),
        });
      }
      q.cover([[-X, y, F], [X, y, F], [X, y, B], [-X, y, B], [-X, y + 0.2, F], [X, y + 0.2, F], [X, y + 0.2, B], [-X, y + 0.2, B]]); // prettier-ignore
    } else {
      const R = 0.85 + 0.5 * h(93),
        x = w0 * 0.2 * (h(92) - 0.5), // the ridge is not in the middle, and runs back from the lane
        mat = h(91) < 0.6 ? { mat: THATCH, ...no } : { ...w, course: 0.2 },
        t = mat.mat === THATCH ? 0.2 : 0.07;
      for (const s of [-1, 1]) {
        const l = [[s * X, y - 0.18, F], [x, y + R, F], [x, y + R, B], [s * X, y - 0.18, B]], // prettier-ignore
          c = [...l, ...l.map(p => [p[0], p[1] + t, p[2]])];
        q.hex(c, mat);
        q.cover(c);
        if (h(100 + s) < 0.6) {
          const p = (u, v) => [
              s * X + (x - s * X) * u,
              y - 0.18 + (R + 0.18) * u + t + 0.01,
              F + (B - F) * v,
            ],
            u = 0.2 + 0.3 * h(103 + s),
            k = [p(u, 0.3), p(u + 0.35, 0.3), p(u + 0.35, 0.7), p(u, 0.66)];
          q.hex([...k, ...k.map(r => [r[0], r[1] + 0.03, r[2]])], h(105 + s) < 0.5 ? { ...w, course: 0.8 } : rag(pick(DULL, h(106 + s)))); // prettier-ignore
        }
      }
      for (const z of [F + 0.32, B - 0.32]) q.hex([[-w0 / 2, y - 0.02, z], [w0 / 2, y - 0.02, z], [w0 / 2, y - 0.02, z + 0.06], [-w0 / 2, y - 0.02, z + 0.06], [x - 0.03, y + R, z], [x + 0.03, y + R, z], [x + 0.03, y + R, z + 0.06], [x - 0.03, y + R, z + 0.06]], { ...w, course: 0.4, seed: h(108) }); // prettier-ignore
      stick(q, [x, y + R + t, F], [x, y + R + t, B], 0.06);
    }
    const [cx, cz] = [(at > 0 ? -1 : 1) * w0 * 0.27, z0 + d0 * 0.22];
    q.block(cx, y - 0.2, cz, 0.42, 1.6, 0.42, {
      mat: h(110) < 0.5 ? DAUB : STONE,
      ...no,
      course: -1,
      tx: 0.85,
      tz: 0.85,
    });
    smoke = [cx, foot + y + 1.45, cz];
    if (floors > 1) {
      // the way up: a stair of planks along the side, to a door that was cut for it
      const s = h(112) < 0.5 ? -1 : 1,
        x = s * (W / 2 + 0.34),
        n = 9,
        z = i => D / 2 - 0.1 - (i * (D - 0.5)) / n;
      for (const e of [-0.24, 0.24])
        stick(q, [x + e, -0.1, z(0)], [x + e, tall[0], z(n)], 0.045, { ...w, thin: 1 });
      for (let i = 1; i <= n; i++)
        q.block(x, (i * tall[0]) / n - 0.03, z(i), 0.56, 0.04, 0.26, { ...w, seed: h(113 + i) });
      q.block(x - s * 0.36, tall[0], z(n), 0.03, 1.6, 0.66, { mat: BURNT, ...no });
      stick(q, [x + s * 0.26, 0.8, z(0)], [x + s * 0.26, tall[0] + 0.85, z(n)], 0.026);
    }
  });
  const near = [q => bucket(q), q => cask(q, h(136), { holds: 'water', full: h(137) }), q => stacked(q, 1, 0.6), q => stool(q), q => woven(q, h(138), { form: 'bushel', holds: h(139) < 0.5 ? 'turnips' : null, full: 0.6 })];
  for (let i = 0; i < 2 + h(125); i++) {
    const x = (i ? 1 : -1) * (W / 2 - 0.4),
      z = -D / 2 - 0.35;
    if (Math.abs(x - at) > 0.7) pick(near, h(126 + i))(put(b, x, g(x, z), z, h(129 + i) - 0.5));
  }
  return { smoke, top };
}
// A hole that somebody dug in the end, with a kerb of stones and a pole across to let the bucket down.
export function well(b, { seed = 0.5 } = {}, g = flat) {
  const h = of(seed),
    y = g(0, 0);
  for (let i = 0; i < 10; i++)
    for (let k = 0; k < 3; k++) {
      const a = ((i + 0.5 * (k % 2)) / 10) * 6.283;
      b.block(0.72 * cos(a), y - 0.2 + k * 0.27, 0.72 * sin(a), 0.46, 0.27, 0.3, { mat: STONE, ...no, course: -1, yaw: -a + PI / 2, seed: h(i * 3 + k), tx: 0.94 }); // prettier-ignore
    }
  bump(b, -0.85, 0.85, y, y + 0.6, -0.85, 0.85);
  b.block(0, y + 0.06, 0, 1.1, 0.04, 1.1, { mat: BURNT, ...no, tx: 0.7, tz: 0.7 });
  for (const e of [-1, 1]) stick(b, [e * 0.95, y - 0.4, 0], [e * 0.9, y + 1.7, 0.03], 0.06);
  stick(b, [-1.05, y + 1.6, 0.03], [1.05, y + 1.64, 0.03], 0.05, { ...w, thin: 1 });
  stick(b, [0.1, y + 1.6, 0], [0.12, y + 0.72, 0], 0.012, T);
  bucket(put(b, 0.12, y + 0.4, 0));
  bucket(put(b, 0.5, g(0.5, -1.1), -1.1));
}

// ------------------------------------------------------------------ to sell from
const SELLS = {
  bread: (b, h, y) => {
    for (let i = 0; i < 9; i++) if (h(i) > 0.15) loaf(put(b, -0.9 + (i % 5) * 0.42, y + 0.1 * (i > 6), -0.18 + 0.32 * floor((i % 7) / 5), 3 * h(i + 20)), h(i + 40), 1.1); // prettier-ignore
  },
  greens: (b, h, y) => {
    for (let i = 0; i < 5; i++) {
      const o = put(b, -0.9 + i * 0.45, y, 0.05 * (h(i) - 0.5));
      woven(o, h(i + 60), { form: 'market', size: 0.9 });
      for (let k = 0; k < 5; k++) o.block(0.1 * cos(k * 1.3), 0.17 + 0.03 * k, 0.1 * sin(k * 1.3), 0.15, 0.12, 0.15, { ...rag([2, 10, 3, 9][i % 4]), tx: 0.6, tz: 0.6, yaw: k }); // prettier-ignore
    }
  },
  clothes: (b, h, y) => {
    for (let i = 0; i < 6; i++) for (let k = 0; k < 1 + 3 * h(i); k++) b.block(-0.9 + i * 0.36, y + k * 0.06, 0.08 * (h(i + 9) - 0.5), 0.32, 0.06, 0.42, rag(floor(16 * h(i * 5 + k)), { yaw: 0.3 * (h(i + k) - 0.5), tx: 0.95 })); // prettier-ignore
  },
  tools: (b, h, y) => {
    for (let i = 0; i < 8; i++) {
      const x = -0.95 + i * 0.27,
        t = 0.5 * (h(i) - 0.5);
      stick(b, [x - 0.2 * t, y + 0.02, -0.32], [x + 0.2 * t, y + 0.03, 0.22], 0.016);
      b.block(x + 0.2 * t, y + 0.01, 0.24, 0.06 + 0.12 * h(i + 9), 0.03, 0.1, {
        mat: IRON,
        ...no,
        seed: 0.2 + 0.6 * h(i + 20),
      });
    }
  },
  pots: (b, h, y) => {
    for (let i = 0; i < 9; i++) {
      const o = put(b, -0.95 + 0.24 * i, y, 0.25 * (h(i) - 0.5));
      if (i % 3 === 0) bowls(o, h(i));
      else if (i % 3 === 1) jug(o, h(i));
      else mug(o, h(i));
    }
  },
  relics: (b, h, y) => {
    // the finger of a holy man; there are eleven of them on this table
    b.block(0, y, 0, 1.9, 0.02, 0.7, rag(13));
    for (let i = 0; i < 11; i++) stick(b, [-0.8 + i * 0.16, y + 0.03, 0.12 * (h(i) - 0.5)], [-0.78 + i * 0.16, y + 0.035, 0.1 + 0.12 * (h(i) - 0.5)], 0.011, { mat: DAUB, ...no }); // prettier-ignore
    for (const x of [-0.6, 0.5]) b.block(x, y + 0.02, -0.2, 0.22, 0.15, 0.15, { ...w, seed: h(30) });
    b.block(0, y + 0.02, 0.22, 0.1, 0.42, 0.03, w);
    b.block(0, y + 0.28, 0.21, 0.28, 0.07, 0.04, w);
  },
};
export function booth(b, { W = 2.8, seed = 0.5, sells = 'bread' } = {}, g = flat) {
  const h = of(seed),
    dye = floor(16 * h(1)),
    H = 2 + 0.25 * h(2),
    L = min(2.3, W - 0.4),
    y0 = max(g(-L / 2, 0), g(L / 2, 0));
  rough(b, seed, o => {
    // boards on whatever holds them up
    const y = y0 + 0.78;
    for (let i = 0; i < 3; i++) o.block(0.05 * (h(3 + i) - 0.5), y - 0.045, -0.29 + i * 0.29, L + 0.12 * h(6 + i), 0.04, 0.27, { ...w, seed: h(9 + i) }); // prettier-ignore
    for (const e of [-1, 1]) {
      const x = e * L * 0.36,
        q = put(o, x, g(x, 0), 0);
      if (h(12 + e) < 0.4) cask(q, h(18 + e), { holds: 'meal', solid: false });
      else if (h(12 + e) < 0.6)
        for (let k = 0; k < 2; k++) q.block(0, k * 0.37, 0, 0.6 - 0.05 * k, 0.37, 0.55, { ...w, seed: h(14 + k) }); // prettier-ignore
      else
        for (const z of [-1, 1])
          stick(q, [-0.04 * z, -0.05, z * 0.36], [0.04 * z, y - g(x, 0) - 0.04, -z * 0.2], 0.03);
    }
    bump(o, -L / 2, L / 2, y0, y, -0.42, 0.42);
    // the cloth over it, on four sticks that were never the same length
    const p = [[-W / 2, -0.95], [W / 2, -0.95], [W / 2, 0.95], [-W / 2, 0.95]], // prettier-ignore
      top = p.map(([x, z], i) => y0 + H + (z < 0 ? -0.1 : 0.22) + 0.16 * (h(20 + i) - 0.5));
    p.forEach(([x, z], i) =>
      stick(o, [x, g(x, z) - 0.3, z], [x + 0.05 * (h(24 + i) - 0.5), top[i] + 0.08, z], 0.032),
    );
    const c = p.map(([x, z], i) => [x, top[i], z]);
    cloth(o, c[0], c[1], c[2], c[3], dye, { sag: 0.18, n: 5, seed: h(28) });
    if (h(29) < 0.5) for (let i = 0; i < 6; i++) o.block(-W / 2 + ((i + 0.5) * W) / 6, top[0] + ((top[1] - top[0]) * (i + 0.5)) / 6 - 0.26, -0.96, W / 6 - 0.03, 0.26, 0.015, rag(i % 2 ? 5 : dye)); // prettier-ignore
    SELLS[sells](put(o, 0, y - 0.005, -0.04), q => h(q + 40), 0);
    if (sells === 'clothes') {
      stick(o, [-W / 2, y0 + 1.72, 0.9], [W / 2, y0 + 1.74, 0.9], 0.02);
      for (let i = 0; i < 6; i++) o.block(-W / 2 + 0.3 + (i * (W - 0.6)) / 5, y0 + 0.75 + 0.3 * h(80 + i), 0.9, 0.36, 0.98 - 0.3 * h(80 + i), 0.05, rag(floor(16 * h(86 + i)), { tx: 0.8 })); // prettier-ignore
    }
  });
  sack(put(b, W / 2 - 0.35, g(W / 2 - 0.35, 0.6), 0.6));
  if (h(31) < 0.6) stool(put(b, -0.3, g(-0.3, 0.85), 0.85, h(32)));
  if (h(33) < 0.6) woven(put(b, -W / 2 + 0.3, g(-W / 2 + 0.3, 0.55), 0.55), h(34), { form: h(35) < 0.5 ? 'back' : 'hamper' }); // what it was all carried here in
}
// Casks on a trestle under a sail, and somewhere to sit that is mostly logs.
export function alebench(b, { W = 5.6, D = 4.2, seed = 0.5 } = {}, g = flat) {
  const h = of(seed),
    y = max(g(-1.2, 1.2), g(1.2, 1.2)),
    dye = pick([3, 1, 9, 5], h(1)),
    H = 2.3;
  rough(b, seed, o => {
    casks(put(o, 0.2, y, D / 2 - 0.6), 3, h(2), 2);
    const p = [[-W / 2 + 0.3, 0.1], [W / 2 - 0.4, -0.1], [W / 2 - 0.3, D / 2], [-W / 2 + 0.2, D / 2]], // prettier-ignore
      top = p.map((_, i) => y + H + (i > 1 ? 0.35 : -0.05) + 0.2 * (h(3 + i) - 0.5));
    p.forEach(([x, z], i) => stick(o, [x, g(x, z) - 0.3, z], [x, top[i] + 0.12, z], 0.045));
    cloth(o, ...p.map(([x, z], i) => [x, top[i], z]), dye, { sag: 0.3, n: 6, seed: h(8) });
    // a door for a counter
    o.block(-0.9, y + 0.78, 0.65, 2, 0.06, 0.62, { ...w, seed: h(9) });
    for (const x of [-1.6, -0.2]) cask(put(o, x, y - 0.05, 0.65), h(60 + x), { holds: 'beer', solid: false });
    bump(o, -1.95, 0.15, y, y + 0.8, 0.35, 0.95);
    for (let i = 0; i < 4; i++)
      mug(put(o, -1.6 + 0.4 * i, y + 0.84, 0.5 + 0.25 * h(10 + i)), h(14 + i), i === 1);
    for (const [x, z, a] of [
      [-1.5, -1.1, 0.2],
      [1.3, -0.9, -0.3],
      [0, -1.8, 0.05],
    ]) {
      // prettier-ignore
      const q = put(o, x, g(x, z), z, a);
      if (h(20 + x) < 0.5) bench(q);
      else q.round([-0.85, 0.2, 0], [0.85, 0.22, 0.03], 0.21, 0.18, { ...w, seed: h(21) });
    }
  });
  // the bush on a pole that says what this is
  const x = -W / 2 + 0.3;
  stick(b, [x, y + H, 0.1], [x - 0.1, y + H + 1.1, -0.5], 0.028);
  for (let i = 0; i < 6; i++) b.block(x - 0.1 + 0.1 * cos(i), y + H + 0.95 + 0.05 * (i % 3), -0.5 + 0.1 * sin(i), 0.22, 0.2, 0.22, { mat: EARTH, ...no, yaw: i, tx: 0.5, tz: 0.5 }); // prettier-ignore
}
// One long roof on posts of all sorts, shut on three sides, straw on the floor and blankets on that: whoever comes late may lie down in it.
export function shelter(b, { W = 10, D = 4.4, seed = 0.5, years = 0.6 } = {}, g = flat) {
  const h = of(seed),
    n = Math.round(W / 2.3),
    F = 2.15,
    R = 1.55,
    X = i => -W / 2 + (i * W) / n,
    line = (z, H) => i => g(X(i), z) + H;
  const front = line(-D / 2, F),
    back = line(D / 2, R);
  crooked(b, { seed, years: 0.8, means: 0.2, W, D, H: F, top: F + 0.3, much: 0.7 }, o => {
    for (let i = 0; i <= n; i++) {
      stick(
        o,
        [X(i), front(i) - F - 0.35, -D / 2],
        [X(i) + 0.08 * (h(i) - 0.5), front(i), -D / 2],
        0.07 + 0.03 * h(20 + i),
      );
      stick(o, [X(i), back(i) - R - 0.35, D / 2], [X(i), back(i), D / 2], 0.07);
      stick(o, [X(i), front(i) + 0.05, -D / 2 - 0.4], [X(i), back(i) + 0.02, D / 2 + 0.3], 0.055);
      bump(o, X(i) - 0.09, X(i) + 0.09, front(i) - F, front(i), -D / 2 - 0.09, -D / 2 + 0.09);
      if (i === n) break;
      const mat =
          h(40 + i) < 0.55
            ? { mat: THATCH, ...no }
            : h(40 + i) < 0.8
              ? { mat: EARTH, ...no }
              : { ...w, course: 0.3 },
        e = [X(i) - 0.04, X(i + 1) + 0.04],
        q = [[e[0], front(i) + 0.07, -D / 2 - 0.45], [e[1], front(i + 1) + 0.07, -D / 2 - 0.45], [e[1], back(i + 1) + 0.04, D / 2 + 0.35], [e[0], back(i) + 0.04, D / 2 + 0.35]], // prettier-ignore
        t = mat.mat === WOOD ? 0.06 : 0.18;
      o.hex([...q, ...q.map(p => [p[0], p[1] + t, p[2]])], mat);
      o.cover([...q, ...q.map(p => [p[0], p[1] + t, p[2]])]);
      side(
        put(o, 0, back(i) - R, 0),
        X(i) + W / n / 2,
        D / 2,
        PI,
        W / n,
        R,
        R,
        q => h(q + i * 31),
        years,
        700,
      );
    }
    const y0 = g(W / 2, 0),
      y1 = g(-W / 2, 0);
    side(put(o, 0, y0, 0), W / 2, 0, -PI / 2, D, F, R, h, years, 800);
    side(put(o, 0, y1, 0), -W / 2, 0, PI / 2, D, R, F, h, years, 900);
  });
  for (let i = 0; i < W / 1.25 - 1; i++) {
    const x = -W / 2 + 0.95 + i * 1.25,
      z = D / 2 - 1.25,
      y = g(x, z);
    straw(put(b, x, y, z), 1.05, 2, h(60 + i));
    if (h(70 + i) < 0.75) b.block(x + 0.05, y + 0.05, z + 0.1, 0.68, 0.06, 1.55 - 0.4 * h(80 + i), rag(pick(DULL, h(90 + i)), { yaw: 0.2 * (h(100 + i) - 0.5), tx: 0.94 })); // prettier-ignore
    if (h(110 + i) < 0.4) sack(put(b, x + 0.4, y, z + 0.75));
  }
  const p = [W * 0.25, -D / 2 + 0.7];
  stick(b, [p[0], g(...p), p[1]], [p[0], g(...p) + 0.8, p[1]], 0.05);
  bucket(put(b, p[0] + 0.3, g(p[0] + 0.3, p[1]), p[1]));
}
// A fire with whatever there is to sit on round it, and a pot over it.
export function hearth(b, { seed = 0.5, lit = false } = {}, g = flat) {
  const h = of(seed),
    y = g(0, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + 0.3 * h(i),
      [x, z] = [0.46 * cos(a), 0.46 * sin(a)];
    rock(put(b, x, g(x, z) - 0.05, z, a), 0.12 + 0.05 * h(10 + i), i, false);
  }
  b.block(0, y - 0.03, 0, 0.7, 0.06, 0.7, { mat: BURNT, ...no, tx: 0.7, tz: 0.7 });
  billets(put(b, 0, y + 0.02, 0), 5, 0.16, 4);
  if (lit) b.block(0, y + 0.04, 0, 0.3, 0.14, 0.3, { mat: GLOW, ...no, tx: 0.4, tz: 0.4 });
  for (let i = 0; i < 3; i++)
    stick(b, [cos(i * 2.09) * 0.62, y - 0.05, sin(i * 2.09) * 0.62], [0, y + 1.3, 0], 0.022);
  b.round([0, y + 0.5, 0], [0, y + 0.76, 0], 0.15, 0.17, { mat: IRON, ...no, caps: 1 });
  stick(b, [0, y + 1.28, 0], [0, y + 0.76, 0], 0.008, { mat: IRON, ...no });
  for (let i = 0; i < 3; i++) {
    const a = 0.7 + i * 2.1 + 0.5 * h(20 + i),
      [x, z] = [1.25 * cos(a), 1.25 * sin(a)],
      q = put(b, x, g(x, z), z, -a + PI / 2);
    if (h(24 + i) < 0.4) q.round([-0.6, 0.17, 0], [0.6, 0.18, 0], 0.18, 0.15, { ...w, seed: h(27 + i) });
    else if (h(24 + i) < 0.7) stool(q);
    else q.block(0, 0, 0, 0.62, 0.36, 0.42, { ...w, seed: h(30 + i) });
  }
}
// A bench under a cloth where the road is still long, a jug that somebody fills, and the heap of stones to which everybody who gets this far adds one.
export function rest(b, { seed = 0.5 } = {}, g = flat) {
  const h = of(seed);
  rough(b, seed, o => {
    bench(put(o, -0.5, g(-0.5, 0.5), 0.5, 0.05));
    const p = [[-1.5, -0.4], [0.5, -0.5], [0.6, 0.95], [-1.5, 1]], // prettier-ignore
      top = p.map(([x, z], i) => g(x, z) + (i > 1 ? 2 : 1.85) + 0.15 * (h(i) - 0.5));
    p.forEach(([x, z], i) => stick(o, [x, g(x, z) - 0.3, z], [x, top[i] + 0.1, z], 0.036));
    cloth(o, ...p.map(([x, z], i) => [x, top[i], z]), pick(DULL, h(5)), { sag: 0.16, seed: h(6) });
    jug(put(o, 0.35, g(0.35, 0.5) + 0.02, 0.45), h(7));
  });
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4,
      r = 0.62 * Math.sqrt(1 - i / 27) * (0.6 + 0.4 * h(10 + i)),
      [x, z] = [1.3 + r * cos(a), 0.2 + r * sin(a)];
    rock(put(b, x, g(x, z) - 0.05 + (i / 26) * 0.72, z, a), 0.1 + 0.1 * h(40 + i), i, false);
  }
  stick(b, [1.3, g(1.3, 0.2) + 0.5, 0.2], [1.34, g(1.3, 0.2) + 1.5, 0.22], 0.022);
  for (let i = 0; i < 4; i++) b.block(1.36 + 0.08 * i, g(1.3, 0.2) + 1.32 - 0.07 * i, 0.22, 0.12, 0.08, 0.015, rag(floor(16 * h(70 + i)))); // prettier-ignore
}
// Where carts stand for the night: a rail to tie beasts to, a trough, hay, straw and what they leave. carts: [{ x, z, yaw, load, seed }] who is here now.
export function wagons(b, { W = 20, D = 14, seed = 0.5, carts = [], lit = false } = {}, g = flat) {
  const h = of(seed),
    r = -W * 0.24;
  for (const c of carts) {
    const covered = c.seed < 0.5,
      y = g(c.x, c.z);
    cart(b, c.x, y, c.z, c.yaw, { seed: c.seed, load: covered ? 0 : c.load });
    if (covered) hooped(b, c.x, y, c.z, c.yaw, pick([5, 5, 14, 5], c.seed * 2), 14);
    if (c.load > 3) sack(put(b, c.x + 1, g(c.x + 1, c.z + 0.6), c.z + 0.6));
  }
  hearth(put(b, W * 0.08, 0, 0.3), { seed: h(1), lit }, (x, z) => g(x + W * 0.08, z + 0.3));
  rough(b, seed, o => {
    // the rail, at the front so that nobody has to go in among the shafts
    for (let i = 0; i < 4; i++) stick(o, [r + (i - 1.5) * 1.5, g(r + (i - 1.5) * 1.5, -D * 0.28) - 0.3, -D * 0.28], [r + (i - 1.5) * 1.5, g(r + (i - 1.5) * 1.5, -D * 0.28) + 1.05, -D * 0.28], 0.055); // prettier-ignore
    for (let i = 0; i < 3; i++) {
      const [p, q] = [r + (i - 1.5) * 1.5, r + (i - 0.5) * 1.5];
      stick(o, [p, g(p, -D * 0.28) + 0.98, -D * 0.28], [q, g(q, -D * 0.28) + 1, -D * 0.28], 0.042, { ...w, thin: 1, seed: h(2 + i) }); // prettier-ignore
    }
  });
  const T0 = [W * 0.3, -D * 0.38];
  trough(put(b, T0[0], g(...T0), T0[1], 0.06), 2.4, h(6), 0.62, 0.55);
  const T1 = [r + 0.2, -D * 0.28 + 1.1];
  trough(put(b, T1[0], g(...T1), T1[1], -0.05), 2.2, h(7), 0.5, 0.45);
  put(b, T1[0], g(...T1), T1[1], -0.05).block(0, 0.3, 0, 1.9, 0.28, 0.4, { ...T, tx: 0.9, tz: 0.8 }); // hay in the second
  const H = [W * 0.36, D * 0.05];
  hayheap(put(b, H[0], g(...H), H[1]), h(8), 1.1, 1.3);
  for (let i = 0; i < 5; i++) {
    const [x, z] = [(h(10 + i) - 0.5) * W * 0.7, (h(20 + i) - 0.4) * D * 0.6];
    straw(put(b, x, g(x, z), z, 6 * h(30 + i)), 1.2 + 1.4 * h(40 + i), 1 + h(50 + i), h(60 + i));
  }
  for (let i = 0; i < 9; i++) {
    const [x, z] = [(h(70 + i) - 0.5) * W * 0.8, (h(80 + i) - 0.5) * D * 0.7];
    for (let k = 0; k < 4; k++) b.block(x + 0.12 * cos(k * 2), g(x, z) - 0.02, z + 0.12 * sin(k * 2), 0.13, 0.08, 0.12, { mat: EARTH, ...no, yaw: k, tx: 0.6, tz: 0.6 }); // prettier-ignore
  }
}

// High up, where wood has to be carried and stones lie about: the hut of somebody who lives off wild goats. Low walls of piled stone with moss in the
// joints, turf held down with more stones, a bank of earth against the back where the wind comes from. Round it what such a life leaves: horns,
// skins on frames, meat in the wind, a sledge to bring the goats down on, a pen for a kid that was caught. And the piles of stones that show the way up.
//   crag(b, { g, k })      in its own frame, front to -z, as in cabins.js. Gives where one stands and sits, and green: the grass on its roof
//   cairn(b, k, tall)      one pile of stones about (0, 0)
import { hash } from './random.js';
import { STONE, WOOD, STRAW, EARTH, DAUB } from './homes.js';
import {
  put,
  stick,
  stacked,
  chopping,
  hide,
  bucket,
  bench,
  billets,
  skull,
  rag,
  rock,
} from './goods.js';
import { roof, door, pane, INNER } from './cabins.js';
import { grassy } from './climbers.js';
import { cask } from './stores.js';

const { sin, cos, min } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  W = { mat: WOOD },
  BONE = { mat: DAUB, ...no };
export function cairn(b, k = 0, tall = 1) {
  const h = n => hash(k, n, 1721),
    n = 5 + Math.round(3 * h(1));
  let y = -0.12,
    r = 0.42 * (0.8 + 0.3 * tall);
  for (let i = 0; i < n; i++) {
    const t = (0.2 + 0.1 * h(10 + i)) * (0.7 + 0.4 * tall);
    b.block(0.1 * (h(20 + i) - 0.5), y, 0.1 * (h(30 + i) - 0.5), r * 2 * (0.8 + 0.3 * h(40 + i)), t, r * 1.8 * (0.8 + 0.3 * h(50 + i)), { mat: STONE, yaw: 6 * h(60 + i), tx: 0.85, tz: 0.85, solid: i < 2, seed: h(70 + i) }); // prettier-ignore
    y += t * 0.94;
    r *= 0.8;
  }
  for (let i = 0; i < 4; i++) {
    const a = 6.283 * h(80 + i);
    b.block(0.62 * cos(a), -0.08, 0.62 * sin(a), 0.3, 0.22, 0.25, { mat: STONE, ...no, yaw: a, tx: 0.7, tz: 0.7, seed: h(90 + i) }); // prettier-ignore
  }
  // a stick in it, for when snow lies
  if (h(2) < 0.55) stick(b, [0.05, y - 0.5, 0], [0.12 * (h(3) - 0.5), y + 0.7, 0.05], 0.022, w);
}
// The horns of a wild goat: back in a long bow, with knots along the front.
function horns(b, s = 1) {
  for (const e of [-1, 1]) {
    let p = [e * 0.04, 0, 0];
    for (let i = 1; i <= 6; i++) {
      const a = i * 0.3,
        q = [e * (0.04 + 0.035 * i) * s, sin(a) * 0.46 * s, (1 - cos(a)) * 0.42 * s];
      stick(b, p, q, (0.03 - 0.0035 * i) * s, { ...w, thin: 0.9 });
      p = q;
    }
  }
  b.block(0, -0.16, 0.0, 0.11, 0.18, 0.1, { ...BONE, tx: 1.15 });
}
export function crag(b, { g, k = 0 }) {
  const h = n => hash(k, n, 1722),
    { L, D, door: X, pane: P } = INNER.crag(k),
    H = 2.1,
    F = -D / 2 - 0.1,
    low = min(g(-L / 2, -D / 2), g(L / 2, -D / 2), g(-L / 2, D / 2), g(L / 2, D / 2)),
    Q = (x, z, yaw = 0) => put(b, x, g(x, z), z, yaw);
  b.block(0, low - 0.6, 0, L, H + 0.6 - low, D, { mat: STONE, course: 0.25, tx: 0.97, tz: 0.97 });
  // stones that stand out of the walls, none like the next
  for (let i = 0; i < 44; i++) {
    const side = i % 4,
      u = h(100 + i) - 0.5,
      y = low - 0.1 + (H - 0.2 - low) * h(150 + i),
      s = 0.24 + 0.24 * h(200 + i),
      x = side < 2 ? u * L : (side === 2 ? -1 : 1) * (L / 2 - 0.03),
      z = side < 2 ? (side ? 1 : -1) * (D / 2 - 0.03) : u * D;
    if (!side && (Math.abs(x - X) < 0.85 || Math.abs(x - P) < 0.5)) continue;
    b.block(x, y, z, side < 2 ? s : 0.16, 0.13 + 0.09 * h(250 + i), side < 2 ? 0.16 : s, { mat: STONE, ...no, tx: 0.85, tz: 0.85, yaw: 0.12 * (h(300 + i) - 0.5), seed: h(350 + i) }); // prettier-ignore
  }
  for (const e of [-1, 1])
    for (let i = 0; i < 4; i++) b.block(e * (L / 2 - 0.25), H - 0.02 + i * 0.28, 0, 0.46, 0.3, D * (1 - (i + 0.5) / 4.6) * 0.92, { mat: STONE, ...no, course: 0.25, seed: h(9 + i) }); // prettier-ignore
  const R = 1.25,
    over = 0.42;
  roof(b, L, D, H, R, { over, th: 0.2, mat: EARTH });
  const top = (x, z) => H + R * (1 - Math.abs(z) / (D / 2)) + 0.2,
    lawn = [];
  for (const e of [-1, 1]) {
    const z = e * (D / 2 + over),
      x = L / 2 + over;
    lawn.push([[-x, top(0, z), z], [x, top(0, z), z], [x, top(0, 0), 0], [-x, top(0, 0), 0]]); // prettier-ignore
    // a log along the edge keeps the turf from sliding off
    stick(b, [-x, top(0, z) - 0.06, z], [x, top(0, z) - 0.03, z], 0.075, w);
    for (let i = 0; i < 5; i++) {
      const u = (h(20 + i + 9 * e) - 0.5) * L,
        v = e * (0.35 + 1.5 * h(40 + i + 9 * e));
      b.block(u, top(u, v) - 0.09, v, 0.34, 0.2, 0.28, { mat: STONE, ...no, yaw: 6 * h(60 + i), tx: 0.75, tz: 0.75, seed: h(70 + i + e) }); // prettier-ignore
    }
  }
  // earth and stones against the back
  for (let i = 0; i < 9; i++) {
    const x = (i / 8 - 0.5) * L + 0.5 * (h(80 + i) - 0.5),
      z = D / 2 + 0.45 + 0.4 * h(90 + i);
    b.block(x, g(x, z) - 0.4, z, 1 + 1.2 * h(83 + i), 0.75 + 0.95 * h(87 + i), 1 + 0.8 * h(93 + i), { mat: EARTH, tx: 0.35 + 0.3 * h(95 + i), tz: 0.3, yaw: 2.4 * (h(97 + i) - 0.5), seed: h(99 + i) }); // prettier-ignore
  }
  door(put(b, 0, 0.06, 0), X, F, 1.6);
  pane(b, P, 0.95, F, 0.34);
  b.block(X, g(X, F - 0.45) - 0.2, F - 0.45, 1.15, 0.27, 0.6, { mat: STONE });
  horns(put(b, X, 1.98, F - 0.04, Math.PI), 0.8);
  const C = L / 2 + 0.25;
  b.block(C, low - 0.5, 0.3, 0.75, 2.5 - low, 1.05, { mat: STONE, course: 0.3, tx: 0.8, tz: 0.8 });
  b.block(C - 0.02, 1.95, 0.3, 0.55, 1.9, 0.6, { mat: STONE, course: 0.3, tx: 0.9, tz: 0.9, ...no });
  b.block(C - 0.02, 3.87, 0.3, 0.75, 0.08, 0.8, { mat: STONE, ...no });

  // ---- the yard
  stacked(Q(-L / 2 - 0.55, 0, 1.5708), 2.4, 1.2);
  chopping(Q(-L / 2 - 1.5, -3.4, 0.4));
  // rain off the roof runs along a split trunk into the barrel
  const e = top(0, D / 2 + over) - 0.28;
  stick(b, [-L / 2, e + 0.04, F - over + 0.02], [L / 2 + 0.55, e - 0.12, F - over + 0.02], 0.06, w);
  cask(Q(L / 2 + 0.5, F - over + 0.02), hash(k, 7, 1602), { holds: 'water' });
  bucket(Q(L / 2 + 1.05, F - over - 0.35, 1));
  bench(Q(P + 0.15, F - 0.35));
  hide(Q(L / 2 + 2.5, -2.3, -0.7));
  hide(Q(L / 2 + 3.5, -0.3, -1.15));
  {
    const f = Q(-L / 2 - 3.4, 1.7, 0.6); // meat in the wind, too high for a fox
    for (const x of [-1.1, 1.1]) {
      stick(f, [x, -0.2, -0.45], [x, 2.15, 0.02], 0.04, W);
      stick(f, [x, -0.2, 0.45], [x, 2.15, -0.02], 0.04, W);
    }
    stick(f, [-1.3, 2.08, 0], [1.3, 2.08, 0], 0.03, w);
    for (let i = 0; i < 9; i++) {
      const x = -0.95 + i * 0.235,
        l = 0.25 + 0.35 * h(110 + i);
      if (h(120 + i) < 0.2) continue;
      f.block(x, 2.02 - l, 0, 0.1, l, 0.05, rag(i % 3 ? 13 : 3, { tx: 0.6 }));
    }
  }
  {
    const s = Q(2.6, -4.7, 0.9); // the sledge
    for (const e of [-1, 1]) {
      stick(s, [e * 0.32, 0.05, 0.9], [e * 0.32, 0.05, -0.7], 0.035, w);
      stick(s, [e * 0.32, 0.05, -0.7], [e * 0.3, 0.42, -1.1], 0.032, w);
      for (const z of [-0.5, 0.6]) stick(s, [e * 0.32, 0.05, z], [e * 0.32, 0.27, z], 0.025, w);
    }
    for (let i = 0; i < 5; i++) s.block(0, 0.27, -0.6 + 0.32 * i, 0.82, 0.03, 0.2, { ...w, seed: h(130 + i), yaw: 0.06 * (h(135 + i) - 0.5) }); // prettier-ignore
    stick(s, [0.3, 0.42, -1.1], [0.55, 0.04, -1.9], 0.012, { mat: STRAW, ...no });
  }
  {
    // a pen of piled stone, open towards the house, for a kid whose mother was shot
    const [x, z] = [-4.2, 5.4],
      r = 1.75;
    for (let i = 0; i < 17; i++) {
      const a = 2.5 + (i / 16) * 5.35,
        e = r * (1 + 0.16 * Math.sin(2 * a + 6 * h(396)) + 0.1 * Math.sin(3 * a + 6 * h(397))), // round the boulders that were there
        [u, v] = [x + e * cos(a), z + e * sin(a)];
      for (let j = 0; j < 3; j++) b.block(u, g(u, v) - 0.15 + j * 0.29, v, 0.72 - 0.08 * j, 0.32, 0.42 - 0.05 * j, { mat: STONE, solid: j === 1, yaw: -a - 1.5708 + 0.25 * (h(400 + 3 * i + j) - 0.5), tx: 0.88, tz: 0.85, seed: h(460 + 3 * i + j) }); // prettier-ignore
    }
    b.block(x, g(x, z) - 0.02, z, 1.3, 0.07, 1.1, { mat: STRAW, ...no, tx: 0.7, tz: 0.7 });
  }
  // what is left over
  for (let i = 0; i < 4; i++) {
    const p = Q(L / 2 + 1.6 + 1.1 * h(500 + i), 2.2 + 1.3 * h(504 + i), 6 * h(508 + i));
    if (i % 2) skull(p);
    horns(put(p, i % 2 ? 0 : 0.4, 0.13, 0.03), 0.75 + 0.3 * h(512 + i));
  }
  for (let i = 0; i < 6; i++) {
    const a = 6.283 * h(520 + i),
      r = 6 + 3 * h(530 + i),
      p = Q(r * cos(a), r * sin(a), a);
    if (i % 3) rock(p, 0.3 + 0.3 * h(540 + i), i + k);
    else billets(p, 3, 0.8, i + k);
  }
  return {
    half: L / 2,
    deep: D / 2,
    door: [X, F - 0.6],
    seat: [P + 0.15, F - 0.35],
    green: grassy(lawn, { seed: 0.3 + 0.5 * h(6), per: 24 }),
  };
}

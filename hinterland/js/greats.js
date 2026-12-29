// The great buildings of a city: the seat of whoever rules, the armoury, the granary, the brewhouse, and in the sand the temple. How much ground each
// has and where it lies comes from the plan (cities.js); it is built to fit that, so no two cities have the same. Each in its own frame: the front towards
// +z, y = 0 the ground before its door. (The tavern, the smithy and the stable are made in base/hall.js, the cathedral in minster.js.)
import { STONE, DAUB, WOOD, THATCH, GLOW, OLD, IRON, windowOf } from 'base/homes.js';
import { put, sack } from 'base/goods.js';
import { shape, palace, chance, court } from './palace.js';
import { stock, woven } from 'base/stores.js';

const { max, min, round, floor } = Math,
  no = { solid: false },
  stone = { mat: OLD, course: 0.6 };
export { court };
export const THRONE = [0.52, 0.32]; // how high, and how far its edge is from where one sits

// A hall with a pitched roof along x or z, and buttresses where it is tall.
function hall(
  b,
  x,
  z,
  w,
  d,
  H,
  { mat = OLD, seed, rise = 0.55, roof = THATCH, along = w > d ? 'x' : 'z', ribs = 0, course = 0.5, y = 0 },
) {
  // prettier-ignore
  b.block(x, y - 2, z, w, H + 2, d, { mat, seed, course });
  const s = along === 'x' ? d : w,
    h = s * rise;
  b.block(x, y + H - 0.1, z, w + (along === 'x' ? 0.5 : 0.9), h, d + (along === 'x' ? 0.9 : 0.5), { mat: roof, seed: seed + 0.1, tz: along === 'x' ? 0.03 : 1, tx: along === 'x' ? 1 : 0.03, course: 0.4, big: true }); // prettier-ignore
  for (let i = 0; ribs && i <= ribs; i++)
    for (const e of [-1, 1]) {
      const u = (i / ribs - 0.5) * ((along === 'x' ? w : d) - 1.2),
        v = e * (s / 2 + 0.3);
      b.block(along === 'x' ? x + u : x + v, y - 2, along === 'x' ? z + v : z + u, along === 'x' ? 0.9 : 0.7, H * 0.82 + 2, along === 'x' ? 0.7 : 0.9, { mat: OLD, course: 0.5, tx: 0.8, tz: 0.8 }); // prettier-ignore
    }
  return y + H + h;
}
// Tall lights in a wall that looks along z (turn 0) or x (turn 1).
const lights = (b, x, y, z, n, step, w, h, turn = 0) => {
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * step;
    b.block(turn ? x : x + u, y, turn ? z + u : z, turn ? 0.12 : w, h, turn ? w : 0.12, {
      ...windowOf(0.71, 1, (i + 0.5) / n),
      ...no,
    });
  }
};
const dome = (b, x, y, z, R, seed, mat = DAUB) => {
  for (const [i, [r, t]] of [
    [1, 0.9],
    [0.9, 0.8],
    [0.72, 0.62],
    [0.45, 0.1],
  ].entries())
    b.block(x, y + i * R * 0.27, z, 2 * R * r, R * 0.275, 2 * R * r, {
      mat,
      tx: t,
      tz: t,
      seed,
      solid: i < 1,
    });
};
const doorway = (b, z, w, h, y = 0) => {
  for (const s of [-1, 1]) b.block(s * (w / 2 + 0.45), y - 0.5, z + 0.1, 0.9, h + 0.7, 1, stone);
  b.block(0, y + h, z + 0.1, w + 2.2, 0.9, 1.1, { ...stone, ...no });
  for (const s of [-1, 1]) b.block((s * w) / 4, y, z + 0.06, w / 2 - 0.04, h, 0.14, { mat: WOOD, course: 0.3, ...no }); // prettier-ignore
};

export const GREAT = {
  seat(b, p, { q, dry, flag, sign }) {
    const { wide } = p,
      F = court(p),
      S = shape(p, dry), // js/palace.js, which puts the rooms into it
      { front, back, D } = S,
      banner = (x, y, z, w, h) => b.block(x, y, z, w, h, 0.08, { mat: 10 + flag, glyph: sign + 1, ...no });
    // the court before it: paved, one step up, with a piece of low wall at its sides
    for (const e of [-1, 1]) b.block((e * (wide - 1)) / 2, -1, front + 2.5, 1, 1.9, 5, stone);
    if (dry) {
      // a tower in steps, and lower halls with domes leaning on it, more on one side than on the other
      const { T, off } = S,
        z = back + D / 2;
      let y = 0,
        w = T;
      for (const h of [S.h, 10 + 4 * q(3), 12, 10 + 5 * q(4)]) {
        b.block(off, y - (y ? 0 : 2), z, w, h + (y ? 0 : 2), w, {
          mat: OLD,
          course: 1.1,
          tx: 0.91,
          tz: 0.91,
        });
        b.block(off, y + h - 0.5, z, w * 0.96, 1.1, w * 0.96, { mat: OLD, ...no });
        for (const [s, c] of [
          [0, 1],
          [1, 0],
          [0, -1],
          [-1, 0],
        ]) {
          for (const u of [-0.43, 0.43]) b.block(off + s * w * 0.47 + c * u * w, y, z + c * w * 0.47 + s * u * w, 1.7, h + 2.4, 1.7, { mat: OLD, course: 1, tx: 0.7, tz: 0.7, ...no }); // prettier-ignore
          if (c) lights(b, off, y + h * 0.4, z + c * w * 0.483, 3, w * 0.2, 1, h * 0.34);
          else lights(b, off + s * w * 0.483, y + h * 0.4, z, 3, w * 0.2, 1, h * 0.34, 1);
        }
        banner(off, y + h * 0.3, z + w * 0.5, w * 0.1, h * 0.5);
        y += h;
        w *= 0.72 + 0.06 * q(5);
      }
      b.ring(off, y + 8.5, z, 8.4, 1.4, 1.4, { mat: OLD, gap: 0.16, n: 44, solid: false });
      b.block(off, y - 1, z, 2.2, 3, 2.2, { mat: OLD, tx: 0.5, tz: 0.5 });
      b.block(off, y + 2.2, z, 1.2, 1.2, 1.2, { mat: GLOW, ...no });
      for (const { e, side, x, d, h } of S.wings) {
        b.block(x, -2, back + d / 2, side, h + 2, d, { mat: OLD, course: 0.6, seed: q(10 + e) });
        b.block(x, h, back + d / 2, side, 0.7, d, { mat: OLD, ...no });
        lights(b, x, h * 0.45, back + d + 0.02, max(1, round(side / 3)), 2.6, 0.7, h * 0.35);
        const r = min(side, d) / 2 - 0.4,
          n = max(1, floor(d / (2.2 * r)));
        for (let i = 0; i < n; i++) dome(b, x, h + 0.4, back + (d * (i + 0.5)) / n, r * (0.75 + 0.25 * q(12 + i)), 0.2); // prettier-ignore
      }
      doorway(put(b, off, 0, 0), front, 3, 4.6);
      p.tall = y + 17;
    } else {
      // a great hall under a steep roof, a tower at one corner of it, and wings that were built when there was money
      const { e, W1, x, H, t, X, zt, top, wing } = S;
      hall(b, x, back + D / 2, W1, D * 0.82, H, { seed: q(5), rise: 0.75, along: 'x', ribs: 5 });
      lights(b, x, H * 0.35, back + D * 0.91 + 0.02, 5, W1 / 6, 1.1, H * 0.45);
      b.block(X, -2, zt, t, top + 2, t, { mat: OLD, course: 0.7, tx: 0.93, tz: 0.93, seed: q(7) });
      b.block(X, top, zt, t * 1.08, 1, t * 1.08, { mat: OLD, ...no });
      for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) if (u || v) b.block(X + u * t * 0.44, top + 1, zt + v * t * 0.44, 1.2, 1.3, 1.2, { mat: OLD, ...no }); // prettier-ignore
      lights(b, X, top * 0.72, zt + t * 0.48, 2, t * 0.4, 0.8, 3.4);
      lights(b, X, top * 0.3, zt + t * 0.5, 1, 1, 0.6, 2);
      banner(X, top * 0.4, zt + t * 0.51, 1.8, top * 0.26);
      b.ring(X, top + 6.4, zt, 5, 0.9, 0.9, { mat: OLD, gap: 0.16, n: 36, solid: false });
      if (wing) hall(b, wing.x, back + D * 0.35, wing.side, wing.d, wing.h, { seed: q(9), mat: q(10) < 0.5 ? DAUB : OLD, rise: 0.6, roof: q(11) < 0.5 ? WOOD : THATCH, along: 'z' }); // prettier-ignore
      hall(b, x + e * W1 * 0.18, front - 1.6, 6, 3.4, 4.4, { seed: q(12), rise: 0.55, along: 'z' }); // the porch
      doorway(put(b, x + e * W1 * 0.18, 0, 0), front + 0.1, 2.6, 3.4);
      b.block(x - e * W1 * 0.3, H, back + D * 0.3, 1.6, H * 0.9, 1.6, { mat: STONE, ...no });
      p.tall = top + 12;
    }
    // the small windows of the rooms inside, each in its frame
    for (const w of palace(p, dry).own) {
      const x = w.x + w.nx * 0.82,
        z = w.z + w.nz * 0.82,
        at = (v, y, h, o) => b.block(x, y, z, w.nx ? 0.3 : v, h, w.nx ? v : 0.3, { ...no, ...o });
      at(w.wide + 0.36, w.sill - 0.2, w.tall + 0.4, { mat: OLD });
      b.block(x + w.nx * 0.13, w.sill, z + w.nz * 0.13, w.nx ? 0.1 : w.wide, w.tall, w.nx ? w.wide : 0.1, { ...windowOf(0.71, 1, (w.x * 0.37 + w.z * 0.19) % 1), ...no }); // prettier-ignore
    }
    // where whoever rules sits by day, under a cloth
    const s = put(b, 0, 0, F.throne);
    s.block(0, -0.4, 0.06, 1.1, 0.4 + THRONE[0], 0.72, { mat: OLD });
    s.block(0, -0.4, -0.52, 1.3, 1.85, 0.28, { mat: OLD, ...no });
    for (const e of [-1, 1]) s.block(e * 0.56, -0.4, -0.04, 0.2, 1.1, 0.8, { mat: OLD });
    for (const x of [-2.2, 2.2]) for (const z of [-1.4, 1.5]) b.block(x, -0.4, F.throne + z, 0.13, 3.3 - 0.12 * z, 0.13, { mat: WOOD, ...no }); // prettier-ignore
    b.block(0, 2.95, F.throne + 0.05, 4.9, 0.06, 3.5, { mat: 10 + flag, glyph: -1, pitch: 0.06, ...no });
  },
  armoury(b, p, { q, dry, flag, sign }) {
    const { wide: w, deep: d } = p,
      H = 6 + 2 * q(1),
      D = d - 3; // what is left before the door is where the racks stand by day
    if (dry) {
      b.block(0, -2, -1.5, w, H + 2, D, { mat: OLD, course: 0.6, seed: q(2) });
      for (const [x, z, a, c] of [[0, -d / 2 + 0.3, w, 0.6], [0, d / 2 - 3.3, w, 0.6], [-w / 2 + 0.3, -1.5, 0.6, D], [w / 2 - 0.3, -1.5, 0.6, D]]) b.block(x, H, z, a, 0.9, c, { mat: OLD, ...no }); // prettier-ignore
    } else hall(b, 0, -1.5, w, D, H, { seed: q(2), rise: 0.6, ribs: 5 });
    const z = d / 2 - 3;
    doorway(b, z, 2.8, 3.4);
    lights(b, 0, H * 0.72, z + 0.02, 3, w * 0.28, 0.35, 1.1);
    for (const e of [-1, 1]) {
      b.block(e * w * 0.33, 1.6, z + 0.08, 1.3, 3, 0.08, { mat: 10 + flag, glyph: sign + 1, ...no });
      const r = put(b, e * w * 0.36, 0, z + 0.9);
      r.block(0, 0.85, 0, 2.2, 0.08, 0.1, { mat: WOOD, ...no });
      for (const x of [-1, 1]) r.block(x, -0.2, 0, 0.1, 1.15, 0.5, { mat: WOOD });
      for (let i = 0; i < 6; i++) r.block(-0.85 + i * 0.34, 0, 0.1, 0.04, 2.1, 0.04, { mat: WOOD, ...no, pitch: -0.1 }).block(-0.85 + i * 0.34, 2.05, -0.11, 0.07, 0.28, 0.03, { mat: IRON, ...no, tx: 0.1 }); // prettier-ignore
    }
  },
  granary(b, p, { q, dry }) {
    // on feet of stone, so that nothing climbs in
    const { wide: w, deep: d } = p,
      H = 5.5 + 1.5 * q(1),
      z0 = -1.3,
      D = d - 2.6;
    for (let i = 0; i <= 3; i++)
      for (let j = 0; j <= 4; j++) b.block((i / 3 - 0.5) * (w - 1), -1.5, z0 + (j / 4 - 0.5) * (D - 1), 0.8, 2.3, 0.8, { mat: OLD, tx: 0.7, tz: 0.7, solid: i % 3 === 0 || j % 4 === 0 }); // prettier-ignore
    b.block(0, 0.8, z0, w, H, D, { mat: dry ? DAUB : WOOD, seed: q(2), course: dry ? 0 : 0.3 });
    if (dry)
      for (let i = 0; i < 3; i++) dome(b, 0, 0.7 + H, z0 + (i - 1) * (D / 3), min(w / 2, D / 6) * 0.95, 0.25);
    else
      b.block(0, 0.7 + H, z0, w + 1, w * 0.62, D + 0.6, { mat: THATCH, tx: 0.03, seed: q(3), course: 0.4 });
    const z = z0 + D / 2;
    b.block(0, 0.85, z + 0.05, 1.7, 2.3, 0.12, { mat: WOOD, course: 0.3, ...no });
    b.block(0, 0.62, z + 0.7, 3.6, 0.18, 1.4, { mat: WOOD });
    for (let i = 0; i < 3; i++) b.block(-2.2 - 0.3 * i, -0.3, z + 0.7, 0.32, 0.3 + 0.22 * (3 - i), 1.2, { mat: WOOD }); // prettier-ignore
    b.block(0, H * 0.75, z + 0.7, 0.16, 0.16, 1.6, { mat: WOOD, ...no }).block(0, H * 0.4, z + 1.35, 0.03, H * 0.36, 0.03, { mat: WOOD, ...no }); // prettier-ignore
    for (let i = 0; i < 7; i++) sack(put(b, 1.2 + 0.45 * (i % 4), 0.8 * (i < 3) + (i > 4 ? 0.4 : 0), z + (i < 3 ? 0.5 : 1.8), i), 14); // prettier-ignore
    // measured out by the bushel, and carried off on somebody's back
    for (let i = 0; i < 4; i++) woven(put(b, -1.5 - 0.7 * (i % 2) - 0.1 * i, 0.8 * (i < 2), z + (i < 2 ? 0.55 : 1.9)), q(20 + i), { form: ['bushel', 'flat', 'back', 'bushel'][i], holds: i % 2 ? 'nuts' : null }); // prettier-ignore
  },
  brewhouse(b, p, { q, dry }) {
    const { wide: w, deep: d } = p,
      H = 3.1 + 0.5 * q(1),
      D = d - 1.6;
    if (dry) {
      b.block(0, -1.5, -0.8, w, H + 1.5, D, { mat: DAUB, seed: q(2) });
      b.block(0, H, -0.8, w, 0.5, D, { mat: DAUB, seed: q(2), ...no });
    } else hall(b, 0, -0.8, w, D, H, { mat: q(3) < 0.5 ? STONE : DAUB, seed: q(2), rise: 0.62, along: 'x', course: 0 }); // prettier-ignore
    b.block(w * 0.28, H - 0.5, -1.2, 1.7, 4.2, 1.7, { mat: STONE, ...no, tx: 0.75, tz: 0.75 });
    const z = d / 2 - 1.6;
    b.block(-w * 0.12, 0, z + 0.04, 1.9, 2.3, 0.12, { mat: WOOD, course: 0.3, ...no });
    b.block(w * 0.22, 1, z + 0.03, 1, 0.8, 0.1, { ...windowOf(0.3, 0.5), ...no });
    // what goes out stands under a roof of its own until somebody fetches it, and what has come back empty beside it
    const e = w * 0.18 + 1;
    b.block(e, 2.05, z + 0.62, 3.2, 0.1, 1.5, { mat: WOOD, pitch: 0.22, seed: q(5), ...no });
    for (const x of [-1.45, 1.45])
      b.block(e + x, -0.3, z + 1.2, 0.13, 2.3, 0.13, { mat: WOOD, seed: q(6 + x) });
    stock(put(b, e, 0, z + 0.62, Math.PI), q(9), { W: 2.7, D: 1.15, of: ['beer', 'beer', 'beer', 'meal', 'sack', 'spirit', 'sack', 'bushel'], fruit: ['nuts'] }); // prettier-ignore
  },
  // In the sand: a long low hall, a dome over its far end, and columns before the door.
  church(b, p, { q, flag }) {
    const { wide: w, deep: d } = p,
      H = 6.5 + 1.5 * q(1),
      z1 = d / 2 - 4;
    b.block(0, -2, z1 / 2 - d / 4, w, H + 2, d / 2 + z1, { mat: OLD, course: 0.7, seed: q(2) });
    b.block(0, H, z1 / 2 - d / 4, w + 0.5, 0.8, d / 2 + z1 + 0.5, { mat: OLD, ...no });
    const R = w * 0.4,
      z = -d / 2 + w * 0.55;
    b.block(0, H + 0.6, z, 2 * R + 0.8, 2.6, 2 * R + 0.8, { mat: OLD, course: 0.6 });
    for (let i = 0; i < 4; i++) lights(b, i > 1 ? (i - 2.5) * (2 * R + 0.84) : 0, H + 1.2, i > 1 ? z : z + (i - 0.5) * (2 * R + 0.84), 3, R * 0.5, 0.5, 1.4, i > 1); // prettier-ignore
    dome(b, 0, H + 3.2, z, R, 0.15);
    b.ring(0, H + 3.2 + R * 1.08 + 1.9, z, 1.9, 0.35, 0.35, { mat: OLD, gap: 0.16, n: 20, solid: false });
    const n = 4;
    for (let i = 0; i < n; i++) b.pillar((i / (n - 1) - 0.5) * (w - 1.6), -0.5, d / 2 - 1.2, 0.62, 0.5, H * 0.82 + 0.5, { mat: OLD }); // prettier-ignore
    b.block(0, H * 0.82, d / 2 - 2.6, w, 0.9, 4, { mat: OLD, ...no });
    doorway(b, z1, 2.4, 3.6);
    for (const e of [-1, 1]) {
      lights(b, e * (w / 2 + 0.02), H * 0.4, -1, 4, 3.6, 0.6, 2.2, 1);
      b.block(e * w * 0.3, 2.2, z1 + 0.1, 1.2, 3, 0.08, { mat: 10 + flag, ...no });
    }
  },
};
export const raising = (kind, p, how) => b => GREAT[kind](b, p, { ...how, q: chance(p) });

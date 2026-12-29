// What a ruler does to the seat (greats.js) as soon as there is money: better roofs, taller lights, a turret more, a spire, gilding, statues of those who ruled before,
// and a forecourt somebody clips and sweeps. rich: 0..1, how rich the city has been lately (opulence.js); every thing has its price, so a poor ruler has none of
// it, and one who inherits a rich city has it all. Only what one sees and walks round; the rooms behind it are in palace.js.
import { STONE, WOOD, THATCH, GLOW, OLD, IRON, windowOf } from 'base/homes.js';
import { put } from 'base/goods.js';
import { DYE } from 'base/homely.js';
import { MASONRY, whole, skirt, lid, crest, swell } from 'base/towers.js';
import { monument } from 'base/statues.js';
import { clanOf, lineage, reigns } from 'base/ages.js';
import { AGE } from './fabric.js';

const { abs, min, round, PI } = Math,
  no = { solid: false },
  GILT = { mat: 10 + DYE.ochre, glyph: -1, ...no },
  LEAD = { mat: 10 + DYE.slate, glyph: -1, ...no }, // sheets of it, hammered over a steep roof
  LEAF = { mat: 10 + DYE.moss, glyph: -1 };
// What the great roof is covered with, by what it cost: straw, boards, slates.
export const cover = rich => (rich < 0.28 ? THATCH : rich < 0.6 ? WOOD : STONE);
// How wide and high the lights of a hall are.
export const glazed = rich => (rich < 0.45 ? 1.1 : 1.1 + 1.1 * min(1, (rich - 0.45) / 0.4));

// A ball on a point, gilded where that can be paid for.
const finial = (b, x, y, z, s, rich) => {
  const o = rich > 0.55 ? GILT : { mat: IRON, ...no };
  b.block(x, y - 0.3 * s, z, 0.13 * s, 1.5 * s, 0.13 * s, { ...o, tx: 0.5, tz: 0.5 });
  b.block(x, y + 0.35 * s, z, 0.42 * s, 0.2 * s, 0.42 * s, { ...o, tx: 1.25, tz: 1.25, yaw: 0.4 });
  b.block(x, y + 0.55 * s, z, 0.52 * s, 0.22 * s, 0.52 * s, { ...o, tx: 0.5, tz: 0.5, yaw: 0.4 });
};
// A steep roof on an outline, and what is on its tip.
function spire(b, l, y, h, o, rich) {
  const e = swell(l, 0.35),
    m = [0, 1].map(k => e.reduce((s, p) => s + p[k], 0) / e.length);
  lid(b, e, y, { mat: WOOD, seed: 0.4, ...no }, -1);
  skirt(b, e, e.map(p => [m[0] + (p[0] - m[0]) * 0.04, m[1] + (p[1] - m[1]) * 0.04]), y, y + h, o); // prettier-ignore
  finial(b, ...[m[0], y + h, m[1]], 1.3, rich);
}
// A small tree in a tub, clipped to a cone or to balls.
function clipped(b, x, z, k, tall = 1) {
  const f = put(b, x, 0, z, k * 6);
  f.block(0, -0.3, 0, 0.8, 0.85, 0.8, { mat: OLD, tx: 1.12, tz: 1.12, course: 0 });
  f.block(0, 0.5, 0, 0.1, 0.5, 0.1, { mat: WOOD, ...no });
  if (k < 0.5) f.block(0, 0.8, 0, 0.86, 1.7 * tall, 0.86, { ...LEAF, tx: 0.12, tz: 0.12 });
  else
    for (const [i, r] of [0.92, 0.66, 0.42].entries()) {
      f.block(0, 0.75 + i * 0.62 * tall, 0, r * 0.7, 0.24 * tall, r * 0.7, {
        ...LEAF,
        ...no,
        tx: 1.4,
        tz: 1.4,
      });
      f.block(0, 0.98 + i * 0.62 * tall, 0, r, 0.27 * tall, r, { ...LEAF, ...no, tx: 0.6, tz: 0.6 });
    }
}
// Who ruled before, in stone, the last ones first.
const before = (seed, city) => {
  const s = lineage(seed, city),
    l = reigns(s, AGE);
  return l
    .slice(0, -1)
    .reverse()
    .filter(r => r.end === 'died')
    .map(r => ({ q: { of: 'ruler', k: r.k, clan: clanOf(s, r.house), arm: r.just < 0.3 ? false : undefined }, years: AGE - r.to })); // prettier-ignore
};
// The forecourt, for both lands: piers with lamps at its corners, clipped trees along the wall, statues at its sides.
export function forecourt(b, p, { S, rich, door, seed, city, q }) {
  const { wide, deep } = p,
    { front } = S,
    side = wide / 2 - 0.5;
  if (rich > 0.3)
    for (const e of [-1, 1])
      for (const z of [front + 0.6, front + 4.7]) {
        b.block(e * side, -1, z, 1.15, 3, 1.15, { mat: OLD, course: 0.45, seed: q(40) });
        b.block(e * side, 2, z, 1.4, 0.22, 1.4, { mat: OLD, ...no });
        if (z > front + 2 || rich < 0.5) {
          b.block(e * side, 2.22, z, 0.1, 0.5, 0.1, { mat: IRON, ...no });
          b.block(e * side, 2.62, z, 0.34, 0.46, 0.34, { mat: GLOW, ...no, tx: 1.15, tz: 1.15 });
          b.block(e * side, 3.08, z, 0.5, 0.26, 0.5, { mat: IRON, ...no, tx: 0.1, tz: 0.1 });
        } else b.block(e * side, 2.22, z, 0.62, 0.6, 0.62, { mat: OLD, ...no, tx: 0.6, tz: 0.6 });
      }
  if (rich > 0.42) {
    // every one the same distance from the next: somebody is paid for that
    const n = round((wide - 4) / 4.6);
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * (wide - 4);
      if (abs(x - door) > 2.7 && abs(x) > 3.6) clipped(b, x, front + 1.1, q(41), 0.8 + 0.35 * rich);
    }
  }
  if (rich > 0.55) {
    const l = before(seed, city);
    [-1, 1].forEach((e, i) => {
      if (l[i]) monument(put(b, e * (wide / 2 - 2.3), 0.05, deep / 2 - 2.6, PI - e * 0.5), l[i].q, { years: l[i].years, s: 1.35, plinth: 1.7 }); // prettier-ignore
    });
  }
}
// By the forest: a great hall with a tower (greats.js, seat). at: which measures it was built to.
export function hallOf(b, p, { S, rich, last, rise, q, flag, sign, tower }) {
  const { x, W1, H, back, D, e, front } = S,
    d = D * 0.82,
    mid = back + D / 2,
    zf = mid + d / 2,
    h = d * rise,
    new0 = MASONRY[`cut${last.stone}`],
    slate = { mat: cover(rich), course: 0.4, seed: q(50) };
  if (rich > 0.4) {
    // a moulding under the eaves, and pinnacles where the buttresses end
    b.block(x, H - 0.42, mid, W1 + 0.55, 0.42, d + 0.55, { ...new0, course: 0, ...no });
    for (let i = 0; i <= 5; i++)
      for (const s of [-1, 1]) {
        const X = x + (i / 5 - 0.5) * (W1 - 1.2),
          Z = mid + s * (d / 2 + 0.35);
        b.block(X, H * 0.8, Z, 0.75, H * 0.2 + 1.3, 0.75, { ...new0, course: 0, ...no });
        b.block(X, H + 1.3, Z, 0.75, 1.5, 0.75, { ...new0, course: 0, ...no, tx: 0.08, tz: 0.08 });
      }
  }
  if (rich > 0.45) {
    // lights in the roof, each under a little gable of its own
    const n = 3 + (W1 > 22);
    for (let i = 0; i < n; i++) {
      const X = x + ((i + 0.5) / n - 0.5) * W1 * 0.86,
        y = H + h * 0.2,
        z = zf - (d / 2) * 0.2 - 0.9;
      b.block(X, y - 0.6, z, 1.9, 2.5, 2.4, { ...new0, ...no });
      b.block(X, y + 1.85, z, 2.4, 1.7, 2.9, { ...slate, tx: 0.03, ...no });
      b.block(X, y + 0.1, z + 1.23, 1, 1.45, 0.12, { ...windowOf(0.71, 1, (i + 0.4) / n), ...no });
      finial(b, X, y + 3.5, z + 1.35, 0.6, rich);
    }
  }
  if (rich > 0.35) for (const s of [-1, 1]) finial(b, x + s * (W1 / 2 - 0.2), H + h, mid, 1.5, rich);
  if (rich > 0.7)
    for (let i = 1, n = round(W1 / 0.8); i < n; i++) b.block(x + (i / n - 0.5) * W1, H + h - 0.15, mid, 0.26, 0.55, 0.07, { ...GILT, tx: 0.2 }); // prettier-ignore
  if (rich > 0.6) {
    // a second tower on the other corner, resting on the walls of the hall, and a stair turret behind it
    const R = 2.6 + 0.8 * q(51),
      l = whole(last.tower, R, x + e * (W1 / 2 - R + 0.9), zf - R + 0.6),
      top = H + 6 + 5 * rich;
    skirt(b, swell(l, -R * 0.55), l, H * 0.42, H * 0.62, { ...new0, seed: q(52) });
    skirt(b, l, l, H * 0.62, top, { ...new0, seed: q(52) });
    crest(b, l, top, i => q(200 + i), { st: new0, tip: last.tip, free: true, worn: 0 });
    spire(b, swell(l, -0.45), top + 0.4, R * (2.1 + last.roof), LEAD, rich);
    for (let i = 0; i < 2; i++) b.block(x + e * (W1 / 2 - R + 0.9), H + 1.2 + i * 3.2, zf + 0.6 + 0.04, 0.8, 1.9, 0.14, { ...windowOf(0.71, 1, i / 2), ...no }); // prettier-ignore
  }
  if (rich > 0.72)
    spire(b, swell(tower.l, -0.7), tower.top + 0.5, tower.t * (1.15 + 0.5 * last.roof), slate, rich);
  // before the door: steps, columns, and the arms of the house
  const X = x + e * W1 * 0.18;
  if (rich > 0.5) {
    for (const s of [-1, 1]) {
      b.pillar(X + s * 2.75, -0.5, front + 1.25, 0.42, 0.34, 5, { mat: OLD });
      b.block(X + s * 2.75, 4.4, front + 1.25, 1.05, 0.4, 1.05, { mat: OLD, ...no });
      b.block(X + s * 2.75, 4.8, front + 1.25, 0.8, 1.3, 0.8, { mat: OLD, ...no, tx: 0.08, tz: 0.08 });
    }
    b.block(X, 4.55, front + 0.7, 6.4, 0.5, 1.9, { mat: OLD, course: 0, ...no });
    b.block(X, 5.05, front + 0.7, 6.2, 1.7, 1.7, { mat: OLD, course: 0, ...no, tx: 0.05 });
    b.block(X, 5.2, front + 1.58, 1.1, 0.95, 0.08, { mat: 10 + flag, glyph: sign + 1, ...no });
    finial(b, X, 6.8, front + 0.9, 0.9, rich);
  }
  if (rich > 0.38)
    for (let i = 0; i < 4; i++) {
      // between the lights of the hall
      const u = x + ((i - 1.5) * W1) / 6;
      if (abs(u - X) < 3.6) continue;
      b.block(u, H * 0.32, zf + 0.42, 1.05, H * 0.5, 0.07, { mat: 10 + flag, glyph: sign + 1, ...no });
      b.block(u, H * 0.82, zf + 0.42, 1.3, 0.12, 0.12, { ...GILT });
    }
}
// In the sand: a tower in steps (greats.js, seat). l: its steps, [y, height, width].
export function towerOf(b, p, { S, rich, last, q, flag, sign, steps }) {
  const { off, front, T, back, D } = S,
    z = back + D / 2,
    st = MASONRY[`cut${last.stone}`];
  if (rich > 0.45)
    for (const [y, h, w] of steps) {
      // a band of gold under every step, and points at its corners
      b.block(off, y + h - 1.1, z, w * 0.985, 0.5, w * 0.985, GILT);
      if (rich > 0.6)
        for (const e of [-1, 1]) for (const s of [-1, 1]) finial(b, off + e * w * 0.45, y + h + 2.6, z + s * w * 0.45, 1.1, rich); // prettier-ignore
    }
  if (rich > 0.5) {
    // columns before the door, as wide as the tower
    const n = 6;
    for (let i = 0; i < n; i++) {
      const x = off + (i / (n - 1) - 0.5) * T * 0.86;
      b.pillar(x, -0.5, front + 1.5, 0.5, 0.4, 5.7, { mat: OLD });
      b.block(x, 5.1, front + 1.5, 1.2, 0.4, 1.2, { ...(rich > 0.65 ? GILT : { mat: OLD }), ...no });
    }
    b.block(off, 5.5, front + 0.9, T * 0.95, 0.9, 2.6, { ...st, course: 0, ...no });
    b.block(off, 6.4, front + 0.9, T * 0.98, 0.25, 2.9, { mat: OLD, ...no });
  }
  if (rich > 0.38)
    for (const s of [-1, 1]) b.block(off + s * T * 0.3, S.h * 0.55, front + 0.12, 1.4, S.h * 0.4, 0.08, { mat: 10 + flag, glyph: sign + 1, ...no }); // prettier-ignore
}

// What stands round the yard of an inn beside the road (inns.js), besides its taproom and its stable, which are hall.js's: a long low house with three rooms
// and a gallery before them, a barn with the brewhouse at one end and straw at the other, and what lies about between. Kept as PLACES in hall.js are, with
// one thing more: state(w) says what of the inn's own numbers can be seen inside, and is what fit() is given.
import { STONE, DAUB, WOOD, IRON, OLD, THATCH, BURNT, EARTH, GLOW } from './homes.js';
import * as F from './furniture.js';
import { wall, hatch, frame, pitched, flat, tavern, stable } from './hall.js';
import { rug, hanging } from './homely.js';
import { signpost } from './oldways.js';
import { stacked, wheel } from './goods.js';
import { fence, heap } from './handmade.js';
import { hash } from './random.js';

const { put, stick, drum, rag } = F,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  { PI } = Math,
  q = (k, i) => hash(Math.floor(k * 7919) + i, i, 1983);

// ------------------------------------------------------------------ the rooms: the good one, the long one with four beds, and hers
const ROOMS = { W: 15.5, D: 6.2, H: 2.55 },
  CUT = [-2.6, 3.6], // the walls between them
  DOORS = [-3.6, 0.5, 4.7];
const BEDS = [-1.75, -0.3, 1.15, 2.6].map(x => ({ x, z: 1.75 }));
export const rooms = {
  ...ROOMS,
  state: S => ({ lit: S.wood > 0 && S.kept > 0.4, fine: S.kept > 0.4, full: S.beds.bed, rich: Math.min(4, Math.floor(S.coin / 60)) }), // prettier-ignore
  plan() {
    const { W, D, H } = ROOMS,
      f = -D / 2;
    return {
      W,
      D,
      door: [[DOORS[1], f - 2.4], [DOORS[1], f - 0.6], [DOORS[1], f + 1]], // prettier-ignore
      hall: {
        c: [0, H / 2, 0],
        h: [W / 2 - 0.12, H / 2 + 0.05, D / 2 - 0.12],
        dark: 0.82,
        mouth: [DOORS[0], 1.4, f + 0.2],
      },
      lamps: [[-W / 2 + 1.1, 0.7, 0.5, 0.95], [DOORS[1], 2.0, 0.2, 0.42], [6.6, 1.05, -1.2, 0.4], [-4.0, 1.05, -1.5, 0.3]], // prettier-ignore
      spots: {
        host: [
          { x: 5.9, z: -1.5, yaw: -PI / 2, act: 'sitting-idle', seat: [F.SEAT, 0.16] },
          { x: 5.2, z: 0.3, yaw: PI, act: 'interact' },
        ],
        door: DOORS.map(x => ({ x, z: f - 0.75, yaw: 0 })),
        rail: [{ x: -1.6, z: f - 0.85, yaw: 0, act: 'idle-foldarms' }],
      },
    };
  },
  shell(b, { gable = true, k = 0.4, kept = 1 } = {}) {
    const { W, D, H } = ROOMS,
      f = -D / 2,
      th = 0.26,
      daub = { mat: DAUB, seed: q(k, 1) },
      holes = [
        ...DOORS.map(x => ({ x, w: 1.1, y0: 0, y1: 2.05 })),
        ...[-6.1, -1.6, 2.5, 6.6].map(x => ({ x, w: 0.8, y0: 1.05, y1: 1.8 })),
      ];
    b.block(0, -1.5, -0.7, W + 0.1, 1.53, D + 1.6, { mat: OLD, course: 0.5, seed: q(k, 2) });
    b.block(0, 0.02, 0, W - 0.4, 0.03, D - 0.4, { ...w, seed: q(k, 3) });
    wall(b, -W / 2, W / 2, f + th / 2, th, 0, H, holes, daub);
    wall(b, -W / 2, W / 2, -f - th / 2, th, 0, H, [], daub);
    for (const e of [-1, 1]) wall(b, f + th, -f - th, e * (W / 2 - th / 2), th, 0, H, [], daub, true);
    for (const x of CUT) wall(b, f + th, -f - th, x, 0.12, 0, H, [], { mat: DAUB, seed: q(k, 4 + x) }, true);
    // the frame of it, with the daub between
    for (let i = 0; i <= 8; i++) {
      const x = -W / 2 + 0.1 + (i * (W - 0.2)) / 8;
      if (!DOORS.some(d => Math.abs(d - x) < 0.7))
        b.block(x, 0, f, 0.17, H, 0.1, { ...w, seed: q(k, 10 + i) });
      b.block(x, 0, -f, 0.17, H, 0.1, { ...w, seed: q(k, 20 + i) });
      b.block(x, H - 0.16, 0, 0.16, 0.18, D - 0.3, { ...w, seed: q(k, 30 + i) });
    }
    for (const z of [f, -f]) b.block(0, H - 0.1, z, W + 0.1, 0.18, 0.16, { ...w, seed: q(k, 40 + z) });
    DOORS.forEach((x, i) => {
      frame(b, x, f + th / 2, 1.1, 2.05, k + i * 0.1);
      // hers is iron-bound, and all of them stand open by day
      b.block(x + 0.6, 0.05, f + 0.85, 0.055, 1.95, 1.02, { mat: WOOD, seed: q(k, 50 + i) });
      if (i === 2) for (const y of [0.3, 1, 1.7]) b.block(x + 0.6, y, f + 0.85, 0.075, 0.07, 1.0, { mat: IRON, ...no }); // prettier-ignore
      stick(b, [x - 0.4, 2.42, f - 0.02], [x - 0.4, 2.42, f - 0.3], 0.012, { mat: IRON, ...no });
    });
    holes.slice(3).forEach((h, i) => {
      b.block(h.x, h.y0 - 0.07, f, 1, 0.07, 0.34, { ...w, seed: q(k, 60 + i) });
      const shut = kept < 0.4 && i < 2; // nailed up, once nobody pays for that room
      for (const e of [-1, 1])
        b.block(h.x + e * (shut ? 0.21 : 0.64), h.y0 - 0.03, f - 0.07, 0.42, 0.82, 0.045, { ...w, seed: q(k, 64 + i * 2 + e), roll: shut ? 0.05 * e : 0 }); // prettier-ignore
    });
    // the gallery: posts, a rail between them, and the roof come down over it
    const g = f - 1.45;
    b.block(0, 0.0, f - 0.75, W, 0.06, 1.5, { ...w, seed: q(k, 70) });
    for (let i = 0; i <= 6; i++) {
      const x = -W / 2 + 0.15 + (i * (W - 0.3)) / 6;
      b.block(x, 0, g, 0.16, 2.2, 0.16, { mat: WOOD, seed: q(k, 71 + i) });
      const to = x + (W - 0.3) / 6;
      if (i < 6 && !DOORS.some(d => d > x - 0.3 && d < to + 0.3))
        for (const y of [0.45, 0.9]) stick(b, [x, y, g], [to, y + 0.03 * (q(k, 80 + i) - 0.5), g], 0.04);
    }
    b.block(0, 2.15, g, W + 0.1, 0.14, 0.14, { ...w, seed: q(k, 79) });
    const X = W / 2 + 0.35,
      A = [[-X, 2.2, g - 0.3], [X, 2.2, g - 0.3], [X, 2.78, f + 0.1], [-X, 2.78, f + 0.1]]; // prettier-ignore
    b.hex([...A, ...A.map(p => [p[0], p[1] + 0.26, p[2]])], { mat: THATCH, seed: q(k, 78) });
    b.block(0, H, 0, W, 0.08, D, { mat: WOOD, seed: q(k, 77) });
    if (gable) pitched(b, W, D, H + 0.06, 2.5, k);
    else flat(b, W, D, H + 0.06, k);
    b.block(-W / 2 + 0.55, H, 0.5, 0.85, 3.6, 0.8, { mat: STONE, ...no, big: true });
  },
  fit(b, { k = 0.4, lit = true, fine = true, full = 0, rich = 2 } = {}) {
    const { W, D, H } = ROOMS,
      at = (x, z, yaw = 0, y = 0.05) => put(b, x, y, z, yaw);
    // the good room: a fire of its own, a bed one could lose a child in, and curtains round it
    F.fireplace(at(-W / 2 + 0.72, 0.5, -PI / 2), k, { W: 1.6, H: H - 0.08, lit });
    const Bx = -3.65,
      Bz = 1.8;
    if (fine) {
      F.bed(at(Bx, Bz), k, 1.55, 3);
      for (const x of [-1, 1])
        for (const z of [-1, 1]) {
          b.block(Bx + x * 0.86, 0.05, Bz + z * 1.04, 0.08, 2.05, 0.08, { ...w, seed: q(k, 90 + x + z * 2) });
          b.block(Bx + x * 0.86, 0.3, Bz + z * 0.82, 0.09, 1.72, 0.34, { ...rag(3), tx: 0.7, tz: 0.8, seed: q(k, 95 + x + z * 2) }); // prettier-ignore
        }
      b.block(Bx, 2.05, Bz, 1.85, 0.06, 2.2, { ...rag(3), roll: 0.01 });
      for (const z of [-1, 1])
        b.block(Bx, 1.88, Bz + z * 1.09, 1.8, 0.2, 0.03, { ...rag(4), seed: q(k, 99) });
      rug(at(-5.0, 0.1, 0.12), k, 1.7, 1.3, [3, 0, 4]);
      F.table(at(-4.1, -1.5, 0.05), 'square', { L: 0.85, W: 0.7, k });
      F.candle(at(-4.0, -1.5, 0, 0.05 + F.TOP), k);
      F.jug(at(-4.3, -1.62, 0, 0.05 + F.TOP), k);
      F.chair(at(-4.75, -1.35, PI / 2 + 0.2), k);
      hanging(at(-5.4, D / 2 - 0.28), k, 1.3, 1.2, [3, 0, 5], 1);
      F.chest(at(-2.95, -0.3, PI / 2), k, 1.05);
    } else {
      // where the rain comes in now
      F.bucket(at(-4.6, 0.6));
      F.bed(at(-5.2, 1.8), k, 1.55, 11);
      F.straw(at(-3.6, -1), 1.2, 1.2, k);
    }
    // the long room: whoever comes, two to a bed if it must be
    BEDS.forEach((o, i) => {
      F.bed(at(o.x, o.z, 0.03 * (q(k, 100 + i) - 0.5)), k + i * 0.1, 0.92, [11, 6, 2, 9][i]);
      if (i < full) sleeper(at(o.x, o.z, 0, 0.5), [11, 6, 2, 9][i], k + i);
    });
    F.pegs(at(-1.7, -D / 2 + 0.3, PI), 0.5, k);
    F.stool(at(2.9, -0.6), k);
    F.stool(at(-1.9, -0.5), k + 0.3);
    F.bucket(at(3.2, -2.4));
    F.lantern(at(DOORS[1], 0.2, 0, H - 0.1));
    // hers: a table to count on, a chest with two locks, and one good chair
    F.bed(at(6.9, 1.75), k + 0.5, 1.15, 0);
    F.table(at(6.6, -1.5, PI / 2), 'square', { L: 1.1, W: 0.7, k: k + 0.2 });
    F.chair(at(5.9, -1.5, -PI / 2), k + 0.4);
    F.candle(at(6.65, -1.15, 0, 0.05 + F.TOP), k + 0.2);
    for (let i = 0; i < rich * 3; i++)
      drum(b, [6.4 + 0.09 * (i % 3), 0.05 + F.TOP, -1.75 + 0.1 * Math.floor(i / 3)], [6.4 + 0.09 * (i % 3), 0.07 + F.TOP + 0.05 * q(k, 110 + i), -1.75 + 0.1 * Math.floor(i / 3)], 0.022, { mat: 13, ...no }); // prettier-ignore
    F.chest(at(4.25, 1.2, -PI / 2), k + 0.6, 1.15);
    F.shelf(at(5.3, D / 2 - 0.33, 0, 1.5), 1.5, k + 0.7);
    F.pegs(at(4.1, D / 2 - 0.3), 0.8, k + 0.8);
  },
};
// Somebody under a blanket, lying on one side: a shoulder, a hip, feet, and the back of a head at the far end.
function sleeper(b, dye, k) {
  const n = 16,
    side = q(k, 5) < 0.5 ? -1 : 1,
    knees = 0.1 + 0.16 * q(k, 6),
    tall = z => 0.12 + 0.2 * Math.exp(-(((z - 0.42) / 0.22) ** 2)) + 0.15 * Math.exp(-(((z + 0.05) / 0.25) ** 2)) + 0.03 * Math.exp(-(((z + 0.72) / 0.12) ** 2)), // prettier-ignore
    row = (r, y) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * 2 * PI,
          z = -0.12 + Math.sin(a) * 0.76 * (r && 0.4 + 0.6 * r) * (0.94 + 0.12 * q(k, 10 + i)),
          bend = side * knees * Math.exp(-(((z + 0.25) / 0.3) ** 2));
        return [Math.cos(a) * 0.36 * r * (0.88 + 0.24 * q(k, 30 + i)) + bend, y * tall(z), z];
      });
  b.loft([row(1, 0), row(0.9, 0.45), row(0.62, 0.9), row(0.28, 1.05), row(0, 1.08)], { ...rag(dye), seed: q(k, 1) }); // prettier-ignore
  const ball = (r, y) =>
    Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * 2 * PI;
      return [side * 0.05 + Math.cos(a) * r * 0.95, y, 0.74 + Math.sin(a) * r * 1.15];
    });
  b.loft([ball(0.07, 0), ball(0.105, 0.06), ball(0.105, 0.13), ball(0.07, 0.19), ball(0, 0.215)], { ...rag([8, 10, 12][Math.floor(3 * q(k, 3))]), seed: q(k, 2) }); // prettier-ignore
}
// A blanket that somebody has left there as it fell.
function blanket(b, dye, k) {
  const row = (r, y) =>
    Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * 2 * PI,
        f =
          r *
          (0.72 + 0.28 * q(k, 10 + i)) *
          (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** -0.2;
      return [Math.cos(a) * f * 0.36, y * (r ? 0.4 + 1.2 * q(k, 30 + i) : 1), Math.sin(a) * f * 0.6];
    });
  b.loft([row(1, 0), row(0.93, 0.03), row(0.55, 0.055), row(0, 0.05)], { ...rag(dye), above: true, seed: q(k, 1) }); // prettier-ignore
}

// ------------------------------------------------------------------ the barn: brewing at one end, straw for whoever has a coin or two at the other
const BARN = { W: 13.5, D: 8.2, H: 3 },
  STRAW = Array.from({ length: 9 }, (_, i) => ({ x: -6 + 1.12 * (i % 5) + 0.5 * (i > 4), z: i < 5 ? 2.75 : 0.35, yaw: i < 5 ? 0 : PI })); // prettier-ignore
export const barn = {
  ...BARN,
  state: S => ({ hot: S.brew > 0, malt: Math.min(5, Math.ceil(S.grain)), beer: Math.min(5, S.casks), full: S.beds.barn }), // prettier-ignore
  plan() {
    const { W, D } = BARN,
      f = -D / 2;
    return {
      W,
      D,
      door: [[1, f - 1.6], [1, f + 0.3], [1, f + 2]], // prettier-ignore
      hall: { c: [0, 1.5, 0], h: [W / 2 - 0.12, 1.7, D / 2 - 0.12], dark: 0.85, mouth: [1, 1.6, f + 0.2] },
      lamps: [[5.1, 0.5, 2.6, 0.95], [0.6, 2.3, -0.4, 0.45]], // prettier-ignore
      spots: {
        brewer: [
          { x: 3.55, z: 1.35, yaw: PI, act: 'farm-watering' },
          { x: 4.3, z: 2.1, yaw: -2.2, act: 'interact' },
        ],
        straw: STRAW.map(o => ({ ...o, x: o.x + 0.25 })),
        sit: [{ x: -1.6, z: -2.6, yaw: 2.4 }, { x: -3.2, z: -2.9, yaw: -2.6 }, { x: -2.4, z: -1.5, yaw: 0.2 }], // prettier-ignore
      },
    };
  },
  shell(b, { gable = true, k = 0.7 } = {}) {
    const { W, D, H } = BARN,
      f = -D / 2,
      th = 0.2,
      door = { x: 1, w: 2.7, y0: 0, y1: 2.4 },
      planks = { mat: WOOD, seed: q(k, 1) },
      low = { mat: STONE, seed: q(k, 2) };
    b.block(0, -1.5, 0, W, 1.52, D, { mat: 8, seed: 0.55 });
    wall(b, -W / 2, W / 2, f + th / 2, th + 0.1, 0, 0.7, [{ ...door, y1: 0.7 }], low);
    wall(b, -W / 2, W / 2, f + th / 2, th, 0.7, H, [{ ...door, y0: 0.7 }, { x: 5, w: 1.3, y0: 1.4, y1: 2.1 }], planks); // prettier-ignore
    wall(b, -W / 2, W / 2, -f - th / 2, th, 0, H, [], planks);
    for (const e of [-1, 1]) wall(b, f + th, -f - th, e * (W / 2 - th / 2), th, 0, H, [], planks, true);
    frame(b, door.x, f + th / 2, door.w, 2.4, k);
    for (const e of [-1, 1]) {
      const x = door.x + e * (door.w / 2 + 0.75);
      b.block(x, 0.06, f - 0.12, 1.25, 2.25, 0.06, { ...w, seed: q(k, 5 + e), roll: 0.02 * e });
      stick(b, [x - 0.55, 0.2, f - 0.17], [x + 0.55, 2.15, f - 0.17], 0.045);
    }
    // battens on the boards outside, and beams within
    for (let i = 0; i < 14; i++) {
      const x = -W / 2 + ((i + 0.5) * W) / 14;
      if (Math.abs(x - door.x) > door.w / 2 + 1.5)
        b.block(x, 0.7, f - 0.02, 0.07, H - 0.7, 0.05, { ...w, seed: q(k, 10 + i) });
      b.block(x, 0, -f + 0.02, 0.07, H, 0.05, { ...w, seed: q(k, 30 + i) });
    }
    for (let i = 0; i < 6; i++) b.block(-W / 2 + ((i + 0.5) * W) / 6, H - 0.1, 0, 0.18, 0.2, D - 0.2, { ...w, seed: q(k, 50 + i) }); // prettier-ignore
    b.block(-0.45, 0, -0.2, 0.2, H, 0.2, { mat: WOOD, seed: q(k, 57) });
    if (gable) pitched(b, W, D, H, 3.1, k, WOOD);
    else flat(b, W, D, H, k);
    // the lean-to behind, open to the weather on one side, next to where the stable is mucked out to
    const z = -f + 1.15;
    for (const x of [-5.9, -3.4, -1])
      b.block(x, -0.2, z + 0.95, 0.13, 1.75, 0.13, { mat: WOOD, seed: q(k, 60 + x) });
    const A = [[-6.3, 1.5, z + 1.2], [-0.6, 1.42, z + 1.2], [-0.6, 2.2, -f], [-6.3, 2.25, -f]]; // prettier-ignore
    b.hex([...A, ...A.map(p => [p[0], p[1] + 0.07, p[2]])], { mat: WOOD, seed: q(k, 65) });
    F.straw(put(b, -3.6, 0, z), 4.6, 1.5, k);
    for (let i = 0; i < 3; i++)
      blanket(put(b, -5.2 + i * 1.6, 0.06, z, 0.5 * (q(k, 66 + i) - 0.5)), [8, 10, 11][i], k + 0.1 * i);
    heap(b, 1.6, 0, z + 0.9, 1.4, 0.75, k, { mat: EARTH });
    F.fork(put(b, 2.6, 0, z + 0.4, 0.4));
  },
  fit(b, { k = 0.7, hot = true, malt = 2, beer = 3, full = 3 } = {}) {
    const { W, D, H } = BARN,
      at = (x, z, yaw = 0, y = 0.03) => put(b, x, y, z, yaw);
    // a low board between the straw and the rest, to keep feet out of the mash
    b.block(-0.45, 0, 2.1, 0.06, 0.75, 3.6, { mat: WOOD, seed: q(k, 70) });
    F.straw(at(-3.6, 1.55), 6, 4.7, k);
    STRAW.forEach((o, i) => {
      const dye = [8, 10, 11, 6, 9][i % 5];
      if (i < full)
        sleeper(at(o.x, o.z - (o.yaw ? 0.1 : -0.1), o.yaw + 0.25 * (q(k, 71 + i) - 0.5), 0.09), dye, k + i);
      else if (q(k, 80 + i) < 0.6) blanket(at(o.x, o.z, 0.9 * (q(k, 90 + i) - 0.5), 0.09), dye, k + i);
      if (i % 3 === 0) F.sack(at(o.x + 0.5, o.z + (o.yaw ? -0.9 : 0.85), i));
    });
    // the mash tun, with its paddle; the copper on its hearth; the trough where it cools
    drum(b, [3.55, 0.12, 2.35], [3.55, 1.0, 2.35], 0.72, { mat: WOOD, seed: q(k, 100), thin: 1.06 }, 14);
    for (const y of [0.28, 0.62, 0.9]) drum(b, [3.55, y, 2.35], [3.55, y + 0.05, 2.35], 0.765, { mat: IRON, ...no }, 14); // prettier-ignore
    drum(b, [3.55, 0.94, 2.35], [3.55, 1.01, 2.35], 0.66, { ...rag(hot ? 9 : 12) }, 12);
    stick(b, [3.35, 0.5, 2.3], [3.9, 2.0, 1.95], 0.028);
    b.block(5.35, 0, 2.75, 1.7, 0.62, 1.5, { mat: STONE, seed: q(k, 101) });
    b.block(5.35, 0.12, 1.99, 0.6, 0.34, 0.03, { mat: BURNT, ...no });
    if (hot) for (let i = 0; i < 4; i++) b.block(5.15 + 0.13 * i, 0.14, 1.96, 0.1, 0.13 + 0.14 * q(k, 102 + i), 0.05, { mat: GLOW, ...no, tx: 0.2, tz: 0.4 }); // prettier-ignore
    drum(b, [5.35, 0.62, 2.75], [5.35, 1.12, 2.75], 0.55, { mat: IRON, seed: q(k, 106), thin: 1.12 }, 14);
    drum(b, [5.35, 1.1, 2.75], [5.35, 1.13, 2.75], 0.57, { ...rag(9) }, 14);
    F.trough(at(5.9, 0.4, PI / 2), 1.7, k, 0.6, 0.45);
    F.casks(at(4.7, -D / 2 + 0.85, PI), Math.max(1, beer), k, 2);
    for (let i = 0; i < malt; i++) F.sack(at(2.0 + 0.5 * (i % 3), 3.5 - 0.35 * Math.floor(i / 3), i * 1.3));
    F.bucket(at(2.6, 1.3));
    F.bucket(at(4.35, 1.6));
    F.stool(at(2.2, 0.4), k);
    F.pegs(at(-3.6, -D / 2 + 0.28, PI), 1.8, k);
    F.lantern(at(0.6, -0.4, 0, H - 0.12));
  },
};
// ------------------------------------------------------------------ the yard. Its middle is 0, 0, and it is open to -z, where the road is.
// Where each house stands in it: [x, z, yaw].
export const YARD = {
  tavern: {
    at: [1.5, 13.2, 0],
    P: { ...tavern, state: S => ({ lit: S.wood > 0, beer: Math.min(1, S.casks / 4) }) },
  },
  stable: {
    at: [-16.6, -1.5, -PI / 2],
    P: { ...stable, state: S => ({ hay: Math.min(1.2, Math.ceil(S.hay / 2) / 6) }) },
  },
  rooms: { at: [17.2, 0.5, PI / 2], P: rooms },
  barn: { at: [-14.6, 14.6, 0], P: barn },
};
const WELL = [7.4, 1.6],
  STONEAT = [-7.6, 4.4],
  POST = [3.6, -16.4];
export const spots = {
  // where a cart is left for the night, and where one stands that will go on
  carts: [[-4.6, -8.6, 0.35], [-0.4, -9.6, -0.2], [4.2, -8.4, 0.15], [-7.6, -13.4, 0.9]], // prettier-ignore
  guard: {
    door: { x: 2.3, z: 6.6, yaw: 0, act: 'idle-foldarms' },
    grind: { x: STONEAT[0] - 0.05, z: STONEAT[1] - 0.72, yaw: PI, act: 'interact', high: 0.95 },
    wood: { x: -5.6, z: 9.2, yaw: 0.6, act: 'chop-wood' },
    gate: { x: 5.1, z: -14.6, yaw: 0, act: 'idle-foldarms' },
    round: [[-9, -7], [-8.5, 6], [6, 5], [11, -8], [0, -12]], // prettier-ignore
  },
  well: { x: WELL[0] - 0.95, z: WELL[1], yaw: -PI / 2, act: 'interact' },
  bench: [4.0, 4.9].map(x => ({ x, z: 13.2 - 4.5 - 0.95, yaw: 0, seat: [F.SEAT, 0.14] })),
  fire: [6.3, -13.2],
  grind: STONEAT,
  at: WELL,
  gate: [0, -20],
};
// g(x, z): how high the ground is there; roads: which way each road leaves, for the boards on the post; hand: -1 for all of it the other way round; dead: nobody lives there any more.
export function yard(b, { g = () => 0, k = 0.5, kept = 1, roads = [], hand = 1, dead = false }) {
  const at = (x, z, yaw = 0) => put(b, hand * x, g(hand * x, z), z, hand * yaw),
    line = l => l.map(([x, z]) => [hand * x, z]);
  // the well, under a little roof
  const W = at(...WELL);
  drum(W, [0, -0.3, 0], [0, 0.78, 0], 0.72, { mat: STONE, course: 0.24, seed: q(k, 1) }, 12);
  drum(W, [0, 0.74, 0], [0, 0.8, 0], 0.52, { mat: BURNT, ...no }, 12);
  for (const e of [-1, 1]) W.block(e * 0.72, 0, 0, 0.12, 2.1, 0.12, { mat: WOOD, seed: q(k, 2 + e) });
  stick(W, [-0.85, 1.35, 0], [1.0, 1.36, 0], 0.055);
  stick(W, [1.0, 1.36, 0], [1.02, 1.08, 0], 0.02);
  stick(W, [0, 1.3, 0], [0.02, 0.95, 0], 0.012, rag(9));
  F.bucket(put(W, 0.02, 0.62, 0));
  for (const e of [-1, 1]) {
    const A = [[-1.05, 1.95, e * 0.75], [1.05, 1.95, e * 0.75], [1.05, 2.5, 0], [-1.05, 2.5, 0]]; // prettier-ignore
    W.hex([...A, ...A.map(p => [p[0], p[1] + 0.07, p[2]])], { mat: WOOD, seed: q(k, 6 + e) });
  }
  // rails to tie to, with a trough
  for (const [x, z, a] of [
    [-9.6, -7.5, PI / 2],
    [9.4, -7.2, PI / 2],
  ]) {
    const r = at(x, z, a);
    for (const e of [-1, 0, 1])
      r.block(e * 1.6, -0.3, 0, 0.13, 1.35, 0.13, { mat: WOOD, seed: q(k, 10 + e + x) });
    stick(r, [-1.8, 0.98, 0], [1.8, 1.0, 0], 0.055);
    if (!dead) F.trough(put(r, 0.1, 0, 0.55), 1.8, k);
  }
  // the grindstone under the eaves, and what is to be split
  F.grindstone(at(STONEAT[0], STONEAT[1]), k);
  stacked(at(-4.6, 11.8, 0), 2.8, dead ? 0.35 : 1.25);
  drum(at(-5.2, 9.9), [0, -0.1, 0], [0, 0.42, 0], 0.27, { mat: WOOD, seed: q(k, 20) });
  if (!dead) {
    F.casks(at(10.2, 11.2, 0.3), 2, k, 1);
    F.stool(at(5.3, -12.2), k);
    F.stool(at(7.4, -12.6), k + 0.2);
  }
  // a post with a board for every road, and hers
  signpost(at(...POST), k, roads);
  // a fence behind it all and beside the gate, mended with whatever there was
  const how = { seed: k, years: 1 - 0.6 * kept, means: 0.35, solid: true };
  fence(b, line([[-22.5, 20.2], [-10, 21.6], [2, 20.8], [12, 20.6], [19, 16], [22.3, 9.6]]), g, how); // prettier-ignore
  fence(
    b,
    line([
      [-21.6, -11.5],
      [-14, -16],
      [-5.2, -17.4],
    ]),
    g,
    { ...how, seed: k * 0.7 },
  );
  fence(
    b,
    line([
      [5.2, -17.4],
      [13, -15.6],
      [20.8, -9.5],
    ]),
    g,
    { ...how, seed: k * 0.4 },
  );
  // and what has been put down somewhere and stayed there: never the same things, nor in the same places
  const PLACE = [[-9.2, 9.3], [9.6, 7.4], [11.4, -4.6], [-10.4, 2.6], [10.6, 5.2], [-10.2, -5.0], [-5.8, 7.6], [9.0, 13.6]], // prettier-ignore
    THING = [
      o => F.casks(o, 1, k, 1),
      o => F.sack(o),
      o => wheel(put(o, 0, 0.5, 0), 0.5, 0.25, 0.3),
      o => F.trough(o, 1.1, k),
      o => F.hayheap(o, k, 0.7, 0.7),
      o => stacked(o, 1.1, 0.5),
      o => F.bucket(o),
      o => heap(o, 0, 0, 0, 0.8, 0.35, k),
    ],
    from = Math.floor(8 * q(k, 200));
  PLACE.forEach(([x, z], i) => {
    if (q(k, 210 + i) < 0.4) return;
    THING[(from + i * 3) % 8](
      at(x + 0.8 * (q(k, 220 + i) - 0.5), z + 0.8 * (q(k, 230 + i) - 0.5), 6.3 * q(k, 240 + i)),
    );
  });
}

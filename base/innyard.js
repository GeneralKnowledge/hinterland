// What stands round the yard of an inn beside the road (inns.js), besides its taproom and its stable, which are hall.js's: a long low house with three rooms
// and a gallery before them, a barn with the brewhouse at one end and straw at the other, and what lies about between. Kept as PLACES in hall.js are, with
// one thing more: state(w) says what of the inn's own numbers can be seen inside, and is what fit() is given.
import { STONE, DAUB, WOOD, IRON, OLD, THATCH, BURNT, EARTH, GLOW } from './homes.js';
import * as F from './furniture.js';
import { wall, frame, pitched, flat, taproom, stable } from './hall.js';
import { rug, hanging, HUNG } from './homely.js';
import { drying } from './cabins.js';
import { signpost } from './oldways.js';
import { stacked, wheel, hide, antlers } from './goods.js';
import { route, out } from './innplan.js';
import * as annex from './annex.js';
import { coop } from './barns.js';
import { plants } from './belongings.js';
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
    b.hex([...A, ...A.map(p => [p[0], p[1] + (gable ? 0.26 : 0.1), p[2]])], {
      mat: gable ? THATCH : WOOD,
      seed: q(k, 78),
    });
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

// The mash tun, with its paddle; the copper on its hearth. About x 3.5 to 6.2, z 1.6 to 3.5, as they stand in the barn.
function brewing(b, k, hot) {
  drum(b, [3.55, 0.12, 2.35], [3.55, 1.0, 2.35], 0.72, { mat: WOOD, seed: q(k, 100), thin: 1.06 }, 14);
  for (const y of [0.28, 0.62, 0.9]) drum(b, [3.55, y, 2.35], [3.55, y + 0.05, 2.35], 0.765, { mat: IRON, ...no }, 14); // prettier-ignore
  drum(b, [3.55, 0.94, 2.35], [3.55, 1.01, 2.35], 0.66, { ...rag(hot ? 9 : 12) }, 12);
  stick(b, [3.35, 0.5, 2.3], [3.9, 2.0, 1.95], 0.028);
  b.block(5.35, 0, 2.75, 1.7, 0.62, 1.5, { mat: STONE, seed: q(k, 101) });
  b.block(5.35, 0.12, 1.99, 0.6, 0.34, 0.03, { mat: BURNT, ...no });
  if (hot) for (let i = 0; i < 4; i++) b.block(5.15 + 0.13 * i, 0.14, 1.96, 0.1, 0.13 + 0.14 * q(k, 102 + i), 0.05, { mat: GLOW, ...no, tx: 0.2, tz: 0.4 }); // prettier-ignore
  drum(b, [5.35, 0.62, 2.75], [5.35, 1.12, 2.75], 0.55, { mat: IRON, seed: q(k, 106), thin: 1.12 }, 14);
  drum(b, [5.35, 1.1, 2.75], [5.35, 1.13, 2.75], 0.57, { ...rag(9) }, 14);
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
    brewing(b, k, hot);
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
// Without a barn whoever has a coin or two sleeps in the hay at the end of the stable.
const HAY = [[-0.6, 1.2, 0.1], [0.5, 1.5, -0.15], [1.7, 0.7, 1.4], [1.9, -0.4, 1.7], [-0.7, -1.2, 1.5]].map(([x, z, yaw]) => ({ x: 4.6 + x, z, yaw })); // prettier-ignore
const hayloft = {
  ...stable,
  plan() {
    const p = stable.plan();
    return { ...p, spots: { ...p.spots, straw: HAY } };
  },
  fit(b, { k = 0.7, full = 0, ...o } = {}) {
    stable.fit(b, { k, ...o });
    F.straw(put(b, 4.9, 0.03, 0.4), 4, 3.4, k + 0.4);
    HAY.forEach((h, i) => {
      const on = put(b, h.x, 0.08, h.z, h.yaw),
        dye = [8, 10, 11, 6, 9][i];
      if (i < full) sleeper(on, dye, k + i);
      else if (q(k, 80 + i) < 0.5) blanket(on, dye, k + i);
    });
  },
};
// Somebody else's plan the other way round: what was on +x is on -x, for whoever sits there as well.
const mirrored = P => {
  const turn = o =>
    Array.isArray(o)
      ? typeof o[0] === 'number'
        ? [-o[0], ...o.slice(1)]
        : o.map(turn)
      : typeof o === 'object'
        ? { ...o, x: -o.x, yaw: o.yaw === undefined ? undefined : -o.yaw }
        : o;
  return {
    ...P,
    flip: -1,
    pipe: P.pipe && turn(P.pipe),
    shell: (b, o) => (P.shell(b, o), b.mirror()),
    fit: (b, o) => (P.fit(b, o), b.mirror()),
    plan() {
      const p = P.plan();
      return {
        ...p,
        door: turn(p.door),
        hall: { ...p.hall, c: turn(p.hall.c), mouth: turn(p.hall.mouth) },
        more: p.more?.map(m => ({ ...m, c: turn(m.c) })),
        lamps: turn(p.lamps),
        spots: Object.fromEntries(Object.entries(p.spots).map(([n, l]) => [n, turn(l)])),
      };
    },
  };
};
// What hangs over the hearth and the counter where somebody near by fishes or hunts.
function larder(b, gives, k) {
  const hang = (what, x, z, i) => HUNG[what](put(b, x, 2.78, z, q(k, 120 + i) * 0.8), k + i * 0.13);
  if (gives.fish)
    [
      [-4.6, 0.4],
      [-4.5, 1.6],
      [4.2, 1.2],
    ].forEach(([x, z], i) => hang('fish', x, z, i));
  if (gives.game) {
    [
      [-4.5, 0.9],
      [4.3, -0.4],
      [4.3, 0.3],
    ].forEach(([x, z], i) => hang(i ? 'ham' : 'sausages', x, z, 5 + i));
    antlers(put(b, 0.6, 2.2, 4.12, PI), 0, 0, 0);
  }
}
// A house with what was built on to it later (annex.js): their rooms and places are added to its own.
const grown = (P, list, { k, walls, ...how }) => {
  const size = { W: P.W, D: P.D },
    seed = i => (k * (1 + 0.31 * i)) % 1;
  return {
    ...P,
    shell(b, o) {
      P.shell(b, o);
      list.forEach((a, i) => annex.shell(b, a, { ...size, k: seed(i), mat: walls, gable: o.gable }));
    },
    fit(b, o) {
      P.fit(b, o);
      list.forEach((a, i) => annex.fit(b, a, { ...size, ...how, k: seed(i), food: o.food, beer: 4 * (o.beer ?? 0.5) })); // prettier-ignore
    },
    plan() {
      const p = P.plan();
      return {
        ...p,
        more: list.filter(a => a.kind !== 'shed').map(a => annex.within(a, size)),
        spots: Object.assign({ ...p.spots }, ...list.map(a => annex.spots(a, size))),
      };
    },
  };
};
// Cards on the table where the dice are otherwise: a hand before each, a heap in the middle, and what is in it.
function dealt(b, seats, k) {
  const x = seats.reduce((v, q) => v + q.x / seats.length, 0),
    z = seats.reduce((v, q) => v + q.z / seats.length, 0),
    y = 0.055 + F.TOP,
    card = (X, Z, i, up = 0) => b.block(X, y + up, Z, 0.062, 0.003, 0.095, { ...rag(i % 4 ? 5 : 3), yaw: 6.28 * q(k, 400 + i) }); // prettier-ignore
  seats.forEach((s, j) => {
    for (let i = 0; i < 3; i++) card(x + (s.x - x) * 0.5 + 0.05 * (i - 1), z + (s.z - z) * 0.5 + 0.03 * i, j * 5 + i, 0.002 * i); // prettier-ignore
  });
  for (let i = 0; i < 9; i++) card(x + 0.07 * (q(k, 440 + i) - 0.5), z + 0.07 * (q(k, 450 + i) - 0.5), 30 + i, 0.003 * i); // prettier-ignore
  for (let i = 0; i < 6; i++) drum(b, [x + 0.12 + 0.03 * (i % 3), y, z - 0.08 + 0.03 * (i >> 1)], [x + 0.12 + 0.03 * (i % 3), y + 0.006, z - 0.08 + 0.03 * (i >> 1)], 0.013, { mat: 13, ...no }); // prettier-ignore
}
// The four houses of one inn (or three), as whoever built it could afford and had to hand. at: { k, sand, gives, plan: innplan.js's }.
// { kind: { ...h, P } }, h: where innplan.js has put it, P: as PLACES in hall.js.
export function houses({
  k,
  sand = false,
  gives = {},
  plan,
  walls: kind = Math.floor(4 * q(k, 301)),
  floors = q(k, 302) < 0.5 ? 1 : 2,
}) {
  // prettier-ignore
  const h = i => q(k, 300 + i),
    walls = sand
      ? [{ mat: DAUB }, { mat: OLD, course: 0.42 }][kind % 2]
      : [{ mat: OLD, course: 0.42 }, { mat: STONE }, { mat: WOOD }, { mat: DAUB, course: 2 }][kind], // prettier-ignore
    room = taproom({
      floors,
      tables: Math.floor(3 * h(3)),
      walls,
      above: h(4) < 0.4 && !sand ? { mat: WOOD } : { mat: DAUB },
      roof: h(5) < 0.35 ? WOOD : undefined,
      open: (plan.houses.tavern.annex ?? []).map(({ side, at }) => ({ side, at })),
    }),
    P = {
      tavern: {
        ...room,
        state: S => ({ lit: S.wood > 0, beer: Math.min(1, S.casks / 4), stocked: S.food > 0.2, food: Math.min(4, Math.round(S.food * 1.6)), cards: !!S.cards }), // prettier-ignore
        fit(b, o) {
          room.fit(b, o);
          if (o.stocked) larder(b, gives, k);
          if (o.cards) dealt(b, room.plan().spots.dice, k);
        },
      },
      stable: {
        ...(plan.houses.barn ? stable : hayloft),
        state: S => ({ hay: Math.min(1.2, Math.ceil(S.hay / 2) / 6), full: S.beds.barn }),
      },
      rooms,
      barn,
    };
  return Object.fromEntries(
    Object.entries(plan.houses).map(([n, o]) => {
      const Q = o.annex?.length ? grown(P[n], o.annex, { k, walls, gives, sand, witchy: h(6) < 0.35 }) : P[n];
      return [n, { ...o, P: o.flip < 0 ? mirrored(Q) : Q }];
    }),
  );
}
// ------------------------------------------------------------------ the yard, as innplan.js has laid it: its middle is 0, 0, the road is towards -z
// Where people are in it who do something there. Yaw 0 looks to -z.
export function spotsOf(plan) {
  const { houses: H, spots } = plan,
    to = (a, b) => Math.atan2(a[0] - b[0], a[1] - b[1]), // the yaw of somebody at a who looks at b
    side = ([x, z], d, o = {}) => {
      // on that side of a thing where there is most room: towards the middle of the yard
      const l = Math.hypot(x, z) || 1,
        at = [x - (x / l) * d, z - (z / l) * d];
      return { x: at[0], z: at[1], yaw: to(at, [x, z]), ...o };
    },
    door = out(H.tavern, 0.9, -6.4),
    B = plan.brewing,
    G = plan.grind;
  return {
    carts: spots.carts,
    gate: spots.gate,
    guard: {
      door: { x: door[0], z: door[1], yaw: H.tavern.yaw, act: 'idle-foldarms' },
      grind: { ...side(G, 0.72), act: 'interact', high: 0.95 },
      wood: { ...side(plan.wood, 1.9), act: 'chop-wood' },
      gate: { ...side(plan.post, 1.4), yaw: to(plan.post, spots.gate), act: 'idle-foldarms' },
      round: spots.round,
    },
    well: { ...side(plan.well, 1), act: 'interact' },
    fire: plan.fire,
    grind: G,
    at: plan.well,
    brewer: B && [{ ...side([B.x, B.z], 1.9), act: 'farm-watering' }, { ...side([B.x, B.z], 2.2), act: 'interact' }], // prettier-ignore
  };
}
export const way = (plan, a, b) => route(plan.houses, a, b);
export const WELLS = {
  roof(W, k) {
    for (const e of [-1, 1]) W.block(e * 0.72, 0, 0, 0.12, 2.1, 0.12, { mat: WOOD, seed: q(k, 2 + e) });
    stick(W, [-0.85, 1.35, 0], [1.0, 1.36, 0], 0.055);
    stick(W, [1.0, 1.36, 0], [1.02, 1.08, 0], 0.02);
    stick(W, [0, 1.3, 0], [0.02, 0.95, 0], 0.012, rag(9));
    F.bucket(put(W, 0.02, 0.62, 0));
    for (const e of [-1, 1]) {
      const A = [[-1.05, 1.95, e * 0.75], [1.05, 1.95, e * 0.75], [1.05, 2.5, 0], [-1.05, 2.5, 0]]; // prettier-ignore
      W.hex([...A, ...A.map(p => [p[0], p[1] + 0.07, p[2]])], { mat: WOOD, seed: q(k, 6 + e) });
    }
  },
  // a long pole on a forked post, with a stone on its short end
  sweep(W, k) {
    W.block(1.5, -0.4, 0, 0.17, 2.5, 0.17, { mat: WOOD, seed: q(k, 3), roll: 0.03 });
    stick(W, [-0.05, 3.2, 0], [3.1, 1.35, 0.05], 0.05);
    W.block(2.95, 1.1, 0.05, 0.4, 0.32, 0.34, { mat: STONE, ...no, roll: 0.5 });
    stick(W, [-0.05, 3.2, 0], [0, 0.95, 0.03], 0.012, rag(9));
    F.bucket(put(W, 0.02, 0.6, 0));
  },
  // no more than a beam across, with the bucket beside it
  beam(W, k) {
    for (const e of [-1, 1])
      W.block(e * 0.66, 0, 0, 0.22, 1.35, 0.3, { mat: STONE, course: 0.2, seed: q(k, 2 + e) });
    stick(W, [-0.8, 1.38, 0], [0.8, 1.4, 0], 0.07);
    stick(W, [0.15, 1.33, 0], [0.16, 0.4, 0], 0.012, rag(9));
    F.bucket(put(W, -1.05, 0, -0.35));
  },
};
// g(x, z): how high the ground is there; roads: which way each road leaves, for the boards on the post; hot: something is brewing; dead: nobody lives there any more.
export function yard(
  b,
  { plan, g = () => 0, k = 0.5, kept = 1, roads = [], gives = {}, sand = false, hot = false, dead = false },
) {
  // prettier-ignore
  const at = (p, yaw = p[2] ?? 0) => put(b, p[0], g(p[0], p[1]), p[1], yaw),
    W = at(plan.well, 6.28 * q(k, 9));
  drum(W, [0, -0.3, 0], [0, 0.78, 0], 0.72, { mat: STONE, course: 0.24, seed: q(k, 1) }, 12);
  drum(W, [0, 0.74, 0], [0, 0.8, 0], 0.52, { mat: BURNT, ...no }, 12);
  Object.values(WELLS)[Math.floor(3 * q(k, 8))](W, k);
  // rails to tie to, some with a trough
  plan.rails.forEach((p, i) => {
    const r = at(p),
      L = 1.2 + 0.7 * q(k, 14 + i);
    for (const e of q(k, 16 + i) < 0.5 ? [-1, 1] : [-1, 0, 1])
      r.block(e * L, -0.3, 0, 0.13, 1.35, 0.13, { mat: WOOD, seed: q(k, 10 + e + i) });
    stick(r, [-L - 0.2, 0.98, 0], [L + 0.2, 1.0, 0], 0.055);
    if (!dead && (i === 0 || q(k, 18) < 0.5)) F.trough(put(r, 0.1, 0, 0.55), 1.8, k);
  });
  // the grindstone, and what is to be split
  F.grindstone(at(plan.grind, 6.28 * q(k, 19)), k);
  const wood = at(plan.wood, 6.28 * q(k, 21));
  stacked(put(wood, 0, 0, 0.7), 1.8 + 1.2 * q(k, 22), dead ? 0.35 : 0.8 + 0.6 * q(k, 23));
  drum(put(wood, -0.5, 0, -0.8), [0, -0.1, 0], [0, 0.42, 0], 0.27, { mat: WOOD, seed: q(k, 20) });
  if (!dead) {
    // something to sit on round the fire: whatever there was
    const n = 2 + Math.floor(3 * q(k, 24));
    for (let i = 0; i < n; i++) {
      const a = 6.28 * (q(k, 25) + i / n + 0.1 * q(k, 26 + i)),
        o = at([plan.fire[0] + 1.55 * Math.cos(a), plan.fire[1] + 1.55 * Math.sin(a)], a);
      if (q(k, 30 + i) < 0.5) F.stool(o, k + i * 0.2);
      else stick(o, [0, 0.16, -0.75], [0.05, 0.17, 0.75], 0.19, { mat: WOOD });
    }
  }
  if (plan.table) {
    const t = at(plan.table, 6.28 * q(k, 35));
    F.table(put(t, 0, -0.02, 0), 'trestle', { L: 2, k });
    for (const e of [-1, 1]) F.bench(put(t, 0, 0, e * 0.66), 1.9, k + e * 0.2);
    if (sand && !dead) {
      // out of the sun
      for (const x of [-1.5, 1.5]) for (const z of [-1.3, 1.3]) stick(t, [x, -0.2, z], [x * 1.03, 2.2 + 0.15 * q(k, 36 + x + z), z], 0.045); // prettier-ignore
      t.block(0, 2.25, 0, 3.3, 0.05, 2.9, { ...rag(Math.floor(13 * q(k, 37))), roll: 0.04 });
    }
  }
  signpost(at(plan.post), k, roads);
  if (plan.coop) {
    coop(at(plan.coop, 6.28 * q(k, 50)), q(k, 51));
    if (!dead) F.straw(at([plan.coop[0] + 0.3, plan.coop[1] - 0.9], q(k, 52)), 1.4, 1, k);
  }
  if (plan.herbs) {
    // a bed of them with an edge of whatever was at hand: stones, or boards on their sides
    const o = at(plan.herbs, 6.28 * q(k, 53)),
      L = 1.5 + 0.7 * q(k, 54),
      B = 0.8 + 0.4 * q(k, 55);
    for (const [x, z, a, c] of [[0, -B / 2, L, 0.08], [0, B / 2, L, 0.08], [-L / 2, 0, 0.08, B], [L / 2, 0, 0.08, B]]) o.block(x, -0.25, z, a, 0.4 + 0.05 * q(k, 56 + x + z), c, { mat: q(k, 57) < 0.5 ? STONE : WOOD, course: 0.2, seed: q(k, 58 + x + z) }); // prettier-ignore
    if (!dead) for (const e of [-1, 0, 1]) plants(put(o, (e * L) / 3, 0, 0), (k + 0.2 * e + 1) % 1, L / 3 - 0.06, B - 0.12, 0.13); // prettier-ignore
  }
  // the brewing roof of a house without a barn
  if (plan.brewing) {
    const B = at([plan.brewing.x, plan.brewing.z], plan.brewing.yaw),
      o = put(B, -4.7, 0, -2.6);
    brewing(o, k, hot && !dead);
    for (const [x, z] of [[-2.1, -1.5], [2.1, -1.5], [-2.1, 1.7], [2.1, 1.7]]) B.block(x, -0.4, z, 0.15, z > 0 ? 3.1 : 2.6, 0.15, { mat: WOOD, seed: q(k, 40 + x + z) }); // prettier-ignore
    const A = [[-2.5, 2.1, -1.9], [2.5, 2.15, -1.9], [2.5, 2.75, 2.1], [-2.5, 2.7, 2.1]]; // prettier-ignore
    B.hex([...A, ...A.map(p => [p[0], p[1] + 0.09, p[2]])], { mat: sand ? THATCH : WOOD, seed: q(k, 45) });
    F.casks(put(B, -1.5, 0, 0.9, 0.3), dead ? 1 : 2, k, 1);
  }
  // fences as far as they go, each mended with whatever there was
  plan.fences.forEach((l, i) =>
    fence(b, l, g, {
      seed: (k * (1 + 0.37 * i)) % 1,
      years: 1 - 0.6 * kept,
      means: 0.35,
      solid: true,
      bald: sand,
    }),
  );
  // what has been put down somewhere and stayed there, and what those who live near by have brought
  const THING = [
      o => F.casks(o, 1, k, 1),
      o => F.sack(o),
      o => wheel(put(o, 0, 0.5, 0), 0.5, 0.25, 0.3),
      o => F.trough(o, 1.1, k),
      o => F.hayheap(o, k, 0.7, 0.7),
      o => stacked(o, 1.1, 0.5),
      o => F.bucket(o),
      o => heap(o, 0, 0, 0, 0.8, 0.35, k),
    ],
    more = dead ? [] : [gives.fish && (o => drying(o, k)), gives.game && (o => hide(o)), gives.game && (o => hide(o))].filter(Boolean); // prettier-ignore
  plan.litter.forEach((p, i) => (more[i] ?? THING[p[3]])(at(p)));
}

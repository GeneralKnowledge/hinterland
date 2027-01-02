// The house that keeps fighters (school.js), as it is built: a yard of sand under the open sky, and everything round it turned towards it. On three sides a walk under a
// roof, with rooms behind bars where they sleep, the practice arms, the long table, the trough; on top of it, along the same three sides, the places for the city, which
// come in by stairs outside the wall and never meet anybody who fights. On the fourth side, above the sand, the balcony; and behind the balcony the house of whoever
// owns it all, with a court of its own where there is water and where one hears nothing.
// shell(b, o) the walls, floors and stairs; fit(b, o) what stands about in them. Into a Mason, the gate to -z, y 0 is the sand.
//   o: { k: which of its kind, sand: built where it never rains, dye, kept: whether anybody lives by it now, show: whether the gate is open today }
// spots() what others need to know, in the same frame: see there.
import { STONE, DAUB, WOOD, IRON, OLD, THATCH, EARTH, windowOf } from './stuff.js';
import { hash } from './random.js';
import { put, stick, rag } from './goods.js';
import { wall, frame, pitched, flat } from './hall.js';
import { gallery, railing, drape } from './gallery.js';
import { awning } from './awning.js';
import { drum } from './homestead.js';
import * as F from './furniture.js';
import * as H from './homely.js';

const { PI, floor, atan2, abs } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  iron = { mat: IRON, ...no },
  q = (k, i) => hash(floor(k * 7919) + i, i, 3391),
  off = (k, i, by) => (q(k, i) - 0.5) * 2 * by;
export const SX = 13, // the sand, from its middle
  SZ = 11,
  WALK = 4, // how deep the walk round it is
  UP = 3.3, // the floor of the places for the city, and of the balcony
  X1 = SX + WALK, // the walls outside
  Z0 = -SZ - WALK,
  Z1 = 32, // the back of the house
  GATE = 1.7, // half as wide as the gate
  RISE = 0.42, // from one row of places to the next
  TOP = 6.1, // the roof over them
  BAL = { x: 4.6, z: 8.1 }, // the balcony: half its width, and how far out it comes
  HALL = { x: 7.4, z: 18.2 }, // the room behind it
  CELLS = 5,
  SIZE = { x: X1 + 0.5, z0: Z0 - 2.4, z1: Z1 + 2.6 };
// Where the posts stand along the two sides and along the back; and which stretch of each side stands out over the sand, for whoever pays more, and how far.
const SIDE = [-SZ, -6.6, -2.2, 2.2, 6.6, SZ],
  BACK = [-SX, -8.6, -4.3, 4.3, 8.6, SX],
  BOX = { [-1]: 1, 1: 2 },
  OUT = 0.8,
  outAt = (e, z, by = 0) => (abs(z * -e - (SIDE[BOX[e]] + SIDE[BOX[e] + 1]) / 2) < 2.2 - by ? OUT : 0);
const at = (x, z, X, Z, o) => ({ x, y: 0, z, yaw: atan2(x - X, z - Z), ...o });

export function shell(b, { k = 0.4, sand = true, dye = 3 } = {}) {
  const low = sand ? { mat: DAUB, seed: q(k, 1) } : { mat: OLD, course: 0.5, seed: q(k, 1) },
    high = { mat: DAUB, seed: q(k, 2) },
    th = 0.5,
    post = i => ({ mat: WOOD, seed: q(k, 20 + i) });
  // ---- what it stands on
  b.box(-X1 - 0.3, X1 + 0.3, -1.6, -0.02, Z0 - 0.3, Z1 + 0.3, { mat: EARTH, seed: 0.5 });
  b.box(-SX, SX, -0.02, 0.02, -SZ, SZ, { mat: EARTH, ...no, seed: 0.3, big: true });

  // ---- the walls round the yard: blind below, for a reason
  const gate = { x: 0, w: 2 * GATE, y0: 0, y1: 2.9 },
    ins = [-1, 1].map(e => ({ x: e * 5.5, w: 1.5, y0: UP, y1: UP + 1.2 })); // from the stairs outside
  wall(b, -X1, X1, Z0 + th / 2, th, 0, UP + 1.2, [gate, ...ins], low);
  // above the heads of the last row there is only the roof, on posts, and the wind
  for (const e of [-1, 1]) wall(b, Z0 + th, SZ, e * (X1 - th / 2), th, 0, UP + 2 * RISE + 1.05, [], { ...low, seed: q(k, 4 + e) }, true); // prettier-ignore
  for (const e of [-1, 1]) {
    // two stout corners, a little higher than they need to be
    b.block(e * (X1 - 0.9), 0, Z0 + 0.9, 2.5, TOP + 1.7, 2.5, {
      ...low,
      seed: q(k, 7 + e),
      tx: 0.94,
      tz: 0.94,
    });
    b.block(e * (X1 - 0.9), TOP + 1.7, Z0 + 0.9, 2.75, 0.28, 2.75, { ...w, seed: q(k, 9 + e) });
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]]) b.block(e * (X1 - 0.9) + x * 1.05, TOP + 1.98, Z0 + 0.9 + z * 1.05, 0.5, 0.16 + 0.42 * q(k, 985 + 9 * e + 3 * x + z), 0.5, { ...low, ...no, seed: q(k, 11 + x + z), tx: 0.86 + 0.14 * q(k, 960 + x + 3 * z), yaw: off(k, 940 + x + 3 * z, 0.12) }); // prettier-ignore
  }

  // ---- the three sides where the city looks on: floor, posts, rail and roof, each stretch of them as it was put up (gallery.js)
  const g = { up: UP, top: TOP, deep: WALK - th, k, dry: sand, dye };
  for (const e of [-1, 1]) gallery(b, { ...g, x: e * SX, z: 0, yaw: (e * PI) / 2, posts: SIDE, corner: e > 0 ? [false, true] : [true, false], out: { [BOX[e]]: OUT }, high: { [BOX[e]]: 0.45 } }); // prettier-ignore
  gallery(b, { ...g, x: 0, z: -SZ, yaw: PI, posts: BACK, corner: [false, false], high: { 2: 0.5 } });
  for (const e of [-1, 1]) b.box(e > 0 ? SX : -X1 + th, e > 0 ? X1 - th : -SX, UP - 0.22, UP, Z0 + th, -SZ, { mat: WOOD, seed: q(k, 13) }); // prettier-ignore
  // a band painted by somebody who had red and a ladder
  const band = { ...rag(dye), seed: q(k, 130) };
  const rail = (x0, z0, x1, z1, y, k2) => {
    const L = Math.hypot(x1 - x0, z1 - z0),
      a = atan2(x1 - x0, z1 - z0),
      o = put(b, (x0 + x1) / 2, y, (z0 + z1) / 2, a + PI / 2);
    o.block(0, 0.92, 0, L, 0.09, 0.14, { ...w, seed: q(k, k2) });
    o.block(0, 0.1, 0, L, 0.06, 0.08, { ...w, seed: q(k, k2 + 1) });
    for (let n = Math.round(L / 0.62), j = 0; j < n; j++) o.block(-L / 2 + ((j + 0.5) * L) / n, 0.1, 0, 0.055, 0.84, 0.055, { ...w, seed: q(k, k2 + j) }); // prettier-ignore
    o.solidOnly([[-L / 2, 0, -0.07], [L / 2, 0, -0.07], [L / 2, 0, 0.07], [-L / 2, 0, 0.07], [-L / 2, 1, -0.07], [L / 2, 1, -0.07], [L / 2, 1, 0.07], [-L / 2, 1, 0.07]]); // prettier-ignore
  };

  // ---- two rows to sit on behind the rail, and room to stand behind those
  for (const e of [-1, 1])
    for (const r of [1, 2]) {
      const x0 = SX + 1.25 * r - 0.15;
      b.box(e > 0 ? x0 : -X1 + th, e > 0 ? X1 - th : -x0, UP, UP + RISE * r, -SZ - 0.2, SZ - 1.3, { mat: WOOD, seed: q(k, 160 + r + 3 * e) }); // prettier-ignore
    }
  for (const e of [-1, 1]) b.box(e > 0 ? 2.2 : -SX - 1, e > 0 ? SX + 1 : -2.2, UP, UP + RISE, -SZ - 2.6, -SZ - 1.25, { mat: WOOD, seed: q(k, 170 + e) }); // prettier-ignore

  // ---- outside: stairs up to them, on both sides of the gate
  for (const e of [-1, 1]) {
    const n = 11,
      x0 = 11.9,
      run = 0.5;
    for (let j = 0; j < n; j++)
      b.block(e * (x0 - run * (j + 0.5)), 0, Z0 - 0.75, run + 0.01, (UP * (j + 1)) / n, 1.5, { ...low, seed: q(k, 280 + j) }); // prettier-ignore
    b.block(e * (x0 - run * n - 0.9), 0, Z0 - 0.75, 1.8, UP, 1.5, { ...low, seed: q(k, 292 + e) });
    stick(b, [e * x0, 0.95, Z0 - 1.45], [e * (x0 - run * n), UP + 0.95, Z0 - 1.45], 0.045);
    stick(
      b,
      [e * (x0 - run * n), UP + 0.95, Z0 - 1.45],
      [e * (x0 - run * n - 1.8), UP + 0.95, Z0 - 1.45],
      0.045,
    );
    for (let j = 0; j <= 4; j++) { const x = x0 - (run * n * j) / 4, y = (UP * j) / 4; stick(b, [e * x, y, Z0 - 1.45], [e * x, y + 0.97, Z0 - 1.45], 0.035); } // prettier-ignore
  }
  // the gate: two posts as thick as a man, a lintel with a name on it that has been painted over more than once
  for (const e of [-1, 1])
    b.block(e * (GATE + 0.28), 0, Z0 - 0.1, 0.6, 3.1, 0.9, { mat: WOOD, seed: q(k, 300 + e) });
  b.block(0, 2.95, Z0 - 0.12, 2 * GATE + 1.9, 0.5, 0.95, { ...w, seed: q(k, 302) });
  b.block(0, 3.03, Z0 - 0.61, 2.6, 0.3, 0.02, rag(dye));
  for (let j = 0; j < 4; j++) stick(b, [-0.9 + j * 0.6, 3.07, Z0 - 0.63], [-0.72 + j * 0.6, 3.29, Z0 - 0.63], 0.02, rag(5)); // prettier-ignore

  // ---- the side of the house: a wall with one door below; above it the balcony
  const face = { ...high, seed: q(k, 310) };
  wall(b, -X1, X1, SZ + th / 2, th, 0, UP, [{ x: 0, w: 1.5, y0: 0, y1: 2.3 }, { x: -9.5, w: 1.1, y0: 0, y1: 2.1 }], low); // prettier-ignore
  frame(put(b, 0, 0, SZ + th / 2, PI), 0, 0, 1.5, 2.3, k);
  frame(put(b, -9.5, 0, SZ + th / 2, PI), 0, 0, 1.1, 2.1, k + 0.2);
  wall(b, -X1, X1, SZ + th / 2, th, UP, UP + 3.4, [{ x: 0, w: 2.4, y0: UP, y1: UP + 2.4 }, { x: -3.6, w: 1.3, y0: UP + 0.8, y1: UP + 2.2 }, { x: 3.6, w: 1.3, y0: UP + 0.8, y1: UP + 2.2 }], face); // prettier-ignore
  for (const x of [-15, -12.3, -9.6, 9.6, 12.3, 15]) {
    b.block(x, UP + 0.95, SZ + 0.02, 0.85, 1.3, 0.12, { ...windowOf(q(k, 311), 0.9, q(k, 312 + x)), ...no });
    for (const e of [-1, 1]) b.block(x + e * 0.68, UP + 0.9, SZ - 0.06, 0.46, 1.4, 0.05, { ...w, seed: q(k, 320 + x + e) }); // prettier-ignore
  }
  // painted panels between, and a band of colour from end to end
  b.box(-X1, X1, UP + 0.02, UP + 0.26, SZ - 0.03, SZ, band);
  b.box(-X1, X1, UP + 3.0, UP + 3.16, SZ - 0.03, SZ, band);
  for (const x of [-7.4, 7.4]) b.box(x - 0.55, x + 0.55, UP + 0.5, UP + 2.7, SZ - 0.02, SZ, rag(dye === 3 ? 0 : 3, { seed: 0.2 })); // prettier-ignore
  // the balcony, on two carved posts that come up out of the sand, and beams
  const { x: bx, z: bz } = BAL;
  b.box(-bx, bx, UP - 0.26, UP, bz, SZ, { mat: WOOD, seed: q(k, 330) });
  for (let j = 0; j < 7; j++) b.block(-bx + 0.5 + (j * (2 * bx - 1)) / 6, UP - 0.44, (bz + SZ) / 2 + 0.05, 0.18, 0.2, SZ - bz + 0.5, { ...w, seed: q(k, 331 + j) }); // prettier-ignore
  for (const e of [-1, 1]) {
    b.block(e * (bx - 0.35), 0, bz + 0.3, 0.8, 0.55, 0.8, {
      mat: STONE,
      seed: q(k, 340 + e),
      tx: 0.85,
      tz: 0.85,
    });
    b.block(e * (bx - 0.35), 0.55, bz + 0.3, 0.42, UP - 0.95, 0.42, { mat: WOOD, seed: q(k, 342 + e), tx: 0.85, tz: 0.85 }); // prettier-ignore
    for (const y of [0.9, 1.6, 2.3]) b.block(e * (bx - 0.35), y, bz + 0.3, 0.47, 0.1, 0.47, rag(y > 1 && y < 2 ? 0 : dye)); // prettier-ignore
    b.block(e * (bx - 0.1), UP, bz + 0.1, 0.16, 2.75, 0.16, { ...w, seed: q(k, 344 + e) });
  }
  // the boards of it run out over the beam, as long as they were; the rail is the best they had, in three pieces by three hands
  for (let u = -bx, j = 0; u < bx - 0.05; j++) {
    const l = Math.min(bx - u, 0.22 + 0.2 * q(k, 1000 + j));
    b.box(u + 0.006, u + l - 0.006, UP - 0.08, UP + 0.006 * q(k, 1040 + j), bz - 0.05 - 0.2 * q(k, 1060 + j) ** 2, bz + 0.9, { ...w, seed: q(k, 1080 + j) }); // prettier-ignore
    u += l;
  }
  const own = (x0, z0, x1, z1, kind, i) =>
    railing(b, x0, z0, x1, z1, UP, kind, m => q(k, 1100 + i * 140 + m), dye, true);
  for (const [i, kind] of ['bars', 'cross', 'bars'].entries()) own(-bx + (i * 2 * bx) / 3, bz + (i === 1 ? -0.03 : 0.02), -bx + ((i + 1) * 2 * bx) / 3, bz + (i === 1 ? -0.03 : 0.02), kind, i); // prettier-ignore
  own(-bx, SZ, -bx, bz, 'cross', 3);
  own(bx, bz, bx, SZ, 'bars', 4);
  // the cloth over it: good cloth, but it hangs as cloth hangs, and one corner has been let down against the sun
  b.bend(
    ([x, y, z]) => {
      const u = x / (bx + 0.25),
        v = Math.min(1, Math.max(0, (SZ - z) / (SZ - bz + 0.35)));
      return [x, y - 0.2 * Math.sin(PI * v) * (1 - 0.3 * u * u) - v * (0.1 * (1 - u * u) + 0.16 * Math.max(0, u * (k > 0.5 ? 1 : -1))), z]; // prettier-ignore
    },
    o => awning(o, o, q(k, 370), { x0: -bx - 0.25, x1: bx + 0.25, z0: bz - 0.4, z1: SZ, y0: UP + 2.76, y1: UP + 3.12, dyes: [dye, 5], drop: 0.42, kind: 'cloth' }), // prettier-ignore
  );

  // ---- the house. Three ways round a court; the one behind the balcony has the great room, up the stairs
  const hz = HALL.z,
    back = { ...high, seed: q(k, 380) },
    plaster = { ...high, seed: q(k, 381) };
  for (const e of [-1, 1]) wall(b, SZ + th, Z1, e * (X1 - th / 2), th, 0, UP + 3.4, [], back, true);
  wall(b, -X1, X1, Z1 - th / 2, th, 0, UP + 3.4, [{ x: 0, w: 2.2, y0: 0, y1: 2.7 }], back);
  // the floor above from the yard to the court; and the wall of the great room towards it, with a door on to the landing
  b.box(-X1 + th, X1 - th, UP - 0.2, UP, SZ + th, hz, { mat: WOOD, seed: q(k, 382) });
  wall(b, -X1 + th, X1 - th, hz - 0.2, 0.4, 0, UP - 0.2, [{ x: 0, w: 1.5, y0: 0, y1: 2.3 }], { ...plaster, seed: q(k, 383) }); // prettier-ignore
  wall(b, -X1 + th, X1 - th, hz - 0.2, 0.4, UP, UP + 3.4, [{ x: -2.1, w: 1.3, y0: UP, y1: UP + 2.2 }, { x: 2.2, w: 1.4, y0: UP + 0.9, y1: UP + 2.2 }, { x: 5, w: 1.4, y0: UP + 0.9, y1: UP + 2.2 }], { ...plaster, seed: q(k, 384) }); // prettier-ignore
  for (const e of [-1, 1]) {
    // what shuts the great room off from the rooms beside it, and the cellar from the walk to the yard
    wall(b, SZ + th, hz - 0.4, e * HALL.x, 0.3, UP, UP + 3.4, [], { ...plaster, seed: q(k, 385 + e) }, true);
    wall(b, SZ + th, hz - 0.4, e * 1.6, 0.3, 0, UP - 0.2, [{ x: 14.8, w: 1.1, y0: 0, y1: 2.1 }], { ...plaster, seed: q(k, 387 + e) }, true); // prettier-ignore
  }
  // the two wings, open to the court under a roof on posts
  for (const e of [-1, 1]) {
    const x = e * HALL.x;
    wall(b, hz, Z1 - th, x, 0.35, 0, UP + 3.4, [{ x: 21.5, w: 1.3, y0: 0, y1: 2.2 }, { x: 25.6, w: 1.2, y0: 0.9, y1: 2.1 }, { x: 21.5, w: 1.1, y0: UP + 0.9, y1: UP + 2.2 }, { x: 25.6, w: 1.1, y0: UP + 0.9, y1: UP + 2.2 }], { ...plaster, seed: q(k, 390 + e) }, true); // prettier-ignore
    b.box(e > 0 ? HALL.x : -X1 + th, e > 0 ? X1 - th : -HALL.x, UP - 0.2, UP, hz, Z1 - th, { mat: WOOD, seed: q(k, 392 + e) }); // prettier-ignore
    b.box(e > 0 ? HALL.x + 0.2 : -X1 + th, e > 0 ? X1 - th : -HALL.x - 0.2, 0, 0.03, hz, Z1 - th, { mat: STONE, ...no, course: 0.45, seed: q(k, 394 + e) }); // prettier-ignore
    for (const [z, i] of [[21.5, 0], [25.6, 1]]) for (const s of [-1, 1]) b.block(x - e * 0.22, UP + 0.85, z + s * 0.78, 0.05, 1.42, 0.45, { ...w, seed: q(k, 396 + i + s) }); // prettier-ignore
    b.box(x - e * 0.2 - 0.012, x - e * 0.2 + 0.012, 0.0, 0.9, hz, Z1 - 4.4, { ...rag(dye), seed: 0.25 }); // painted as high as a hand
  }
  // the room one comes in through, between the court and the back door
  wall(b, -HALL.x, HALL.x, Z1 - 4.2, 0.35, 0, UP + 3.4, [{ x: 0, w: 2.6, y0: 0, y1: 2.8 }, { x: -4.5, w: 1.1, y0: UP + 0.9, y1: UP + 2.2 }, { x: 4.5, w: 1.1, y0: UP + 0.9, y1: UP + 2.2 }], { ...plaster, seed: q(k, 400) }); // prettier-ignore
  b.box(-HALL.x, HALL.x, UP - 0.2, UP, Z1 - 4.2, Z1 - th, { mat: WOOD, seed: q(k, 401) });
  b.box(-HALL.x, HALL.x, 0, 0.04, hz, Z1 - th, { mat: STONE, course: 0.45, seed: q(k, 402) });
  // the stairs from the court to the great room
  {
    const n = 11,
      run = 0.52;
    for (let j = 0; j < n; j++) b.box(5.3 - run * (j + 1), 5.3 - run * j, 0, (UP * (j + 1)) / n, hz, hz + 1.5, { mat: STONE, seed: q(k, 410 + j) }); // prettier-ignore
    b.box(-3, 5.3 - run * n, UP - 0.25, UP, hz, hz + 1.5, { mat: STONE, seed: q(k, 422) });
    for (const x of [-2.85]) b.block(x, 0, hz + 1.3, 0.34, UP - 0.25, 0.34, { mat: STONE, seed: q(k, 423) });
    stick(b, [5.3, 0.95, hz + 1.45], [5.3 - run * n, UP + 0.95, hz + 1.45], 0.05);
    rail(-3, hz + 1.45, 5.3 - run * n, hz + 1.45, UP, 424);
    rail(-3, hz, -3, hz + 1.45, UP, 428);
  }
  // water in the middle of the court, and a walk of stone round it
  for (const [x, z, a, c] of [[0, 21.3, 4.4, 0.35], [0, 26.1, 4.4, 0.35], [-2.2, 23.7, 0.35, 5.1], [2.2, 23.7, 0.35, 5.1]]) b.block(x, 0, z, a, 0.42, c, { mat: STONE, seed: q(k, 430 + x + z) }); // prettier-ignore
  b.block(0, 0.26, 23.7, 4.2, 0.02, 4.9, { ...rag(7), course: 0.2, seed: 0.13, big: true });
  b.block(0, 0, 23.7, 0.7, 0.9, 0.7, { mat: STONE, seed: q(k, 436), tx: 0.7, tz: 0.7 });
  drum(b, [0, 0.9, 23.7], [0, 1.02, 23.7], 0.55, { mat: STONE, seed: q(k, 437), ...no }, 12);

  // a row of painted posts down both sides of it, carrying a walk one can go along dry, and a band of colour under the roof
  for (const e of [-1, 1]) {
    const x = e * (HALL.x - 1.9);
    for (let j = 0; j < 4; j++) {
      const z = hz + 2.4 + j * 2.35;
      b.block(x, 0.04, z, 0.56, 0.3, 0.56, { mat: STONE, seed: q(k, 520 + j + e) });
      b.block(x, 0.34, z, 0.34, 1, 0.34, rag(dye, { seed: 0.3, tx: 0.95, tz: 0.95 }));
      b.block(x, 1.34, z, 0.32, 1.35, 0.32, { mat: sand ? DAUB : WOOD, seed: q(k, 530 + j + e), tx: 0.86, tz: 0.86 }); // prettier-ignore
      b.block(x, 2.69, z, 0.5, 0.2, 0.5, rag(0, { tx: 1.15, tz: 1.15 }));
    }
    b.box(x - 0.16, x + 0.16, 2.89, 3.09, hz + 1.9, Z1 - 4.4, { ...w, seed: q(k, 540 + e) });
    const A = [[x - e * 0.35, hz + 1.75], [e * (HALL.x - 0.16), hz + 1.75], [e * (HALL.x - 0.16), Z1 - 4.4], [x - e * 0.35, Z1 - 4.4]].map(([X, z]) => [X, 3.1 + 0.25 * Math.abs(X - x + e * 0.35) / 2.1, z]), // prettier-ignore
      up = e > 0 ? A : [...A].reverse();
    b.hex([...up, ...up.map(p => [p[0], p[1] + 0.12, p[2]])], sand ? { ...w, big: true, seed: q(k, 542 + e) } : { mat: THATCH, ...no, big: true, seed: q(k, 542 + e) }); // prettier-ignore
    b.box(e * (HALL.x - 0.21), e * (HALL.x - 0.19), UP + 2.9, UP + 3.15, hz, Z1 - 4.4, band);
  }

  // ---- roofs
  const wing = Z1 - hz,
    // a long roof does not stay level: it has sunk most between the walls that carry it
    settled = ([x, y, z]) => {
      const u = Math.min(1, Math.max(0, (y - UP - 3.2) / (sand ? 0.4 : 3)));
      return [x, y - u * ((sand ? 0.07 : 0.2) * (1 + Math.sin(x * 0.55 + 9 * k)) + (sand ? 0.05 : 0.12) * Math.sin(z * 0.7 + 5 * k)), z]; // prettier-ignore
    };
  if (sand) {
    const tops = o => {
      flat(put(o, 0, UP + 3.4, (SZ + hz) / 2), 2 * X1 + 0.2, hz - SZ, 0, k);
      for (const e of [-1, 1]) flat(put(o, e * (X1 + HALL.x) / 2, UP + 3.4, (hz + Z1) / 2), X1 - HALL.x, wing, 0, k + 0.1 * e); // prettier-ignore
      flat(put(o, 0, UP + 3.4, Z1 - 2.1), 2 * HALL.x, 4.2, 0, k + 0.3);
    };
    b.bend(settled, tops);
    // the low wall round it, raised here and there, and worn round where it was not
    for (const [x0, x1, z] of [[-X1, X1, SZ], [-X1, X1, Z1]]) for (let x = x0, j = 0; x < x1 - 0.5; j++) { const Q = m => q(k, 1900 + j * 5 + m + z * 40), l = Math.min(x1 - x, 0.9 + 2.6 * Q(0)); if (Q(1) < 0.66) b.block(x + l / 2, UP + 3.75, z, l, 0.16 + 0.34 * Q(2), 0.3, { ...high, ...no, seed: Q(3), tx: 0.82 + 0.15 * Q(4), tz: 0.8, big: true }); x += l + 0.02; } // prettier-ignore
    for (const e of [-1, 1]) for (let z = SZ, j = 0; z < Z1 - 0.5; j++) { const Q = m => q(k, 2200 + j * 5 + m + e * 90), l = Math.min(Z1 - z, 0.9 + 2.6 * Q(0)); if (Q(1) < 0.6) b.block(e * (X1 + 0.1), UP + 3.75, z + l / 2, 0.3, 0.16 + 0.3 * Q(2), l, { ...high, ...no, seed: Q(3), tz: 0.82 + 0.15 * Q(4), tx: 0.8, big: true }); z += l + 0.02; } // prettier-ignore
    // and a room on top of it all for the evenings
    const o = put(b, 10.4, UP + 3.64, (SZ + hz) / 2);
    o.block(0, 0, 0, 5.6, 2.5, 4.6, { ...high, seed: q(k, 440), big: true });
    for (const x of [-1.5, 1.5]) o.block(x, 0.7, -2.3, 0.8, 1.2, 0.12, { ...windowOf(q(k, 441), 0.9, q(k, 442 + x)), ...no }); // prettier-ignore
    o.block(0, 2.5, 0, 6, 0.2, 5, { ...w, seed: q(k, 444), big: true });
    o.block(0, 0.2, -2.33, 5.6, 0.14, 0.02, band);
  } else {
    // laid length by length, over many years, each length by another hand; and the timber under it has given way where it is longest
    const lengths = (o, x, z, yaw, W, D, rise, n, i) => {
      for (let j = 0, u = -W / 2; j < n; j++) {
        const l = j === n - 1 ? W / 2 - u : (W / n) * (0.8 + 0.4 * q(k, i + j)),
          up = off(k, i + 20 + j, 0.07);
        pitched(put(put(o, x, UP + 3.4, z, yaw), u + l / 2, 0, 0), l - 0.5 * (j > 0 && j < n - 1), D + off(k, i + 30 + j, 0.16), up, rise + off(k, i + 40 + j, 0.13), k + 0.37 * q(k, i + 50 + j)); // prettier-ignore
        u += l;
      }
    };
    b.bend(settled, o => {
      lengths(o, 0, (SZ + hz) / 2, 0, 2 * X1, hz - SZ, 3.2, 6, 1900);
      for (const e of [-1, 1]) lengths(o, (e * (X1 + HALL.x)) / 2, (hz + Z1) / 2 + 0.4, PI / 2, wing - 0.6, X1 - HALL.x, 3, 3, 2000 + 60 * e); // prettier-ignore
      lengths(o, 0, Z1 - 2.1, 0, 2 * HALL.x - 0.6, 4.2, 1.9, 3, 2100);
    });
    // timber over the plaster, as they build there
    for (let j = 0; j <= 12; j++) { const x = -X1 + (j * 2 * X1) / 12; if (Math.abs(x) > bx + 0.3) b.block(x, UP + 0.26, SZ - 0.02, 0.17, 3.1, 0.1, { ...w, seed: q(k, 450 + j) }); } // prettier-ignore
    for (const e of [-1, 1]) for (let j = 0; j < 8; j++) b.block(e * (X1 + 0.02), UP, SZ + 1 + j * 2.8, 0.1, 3.4, 0.18, { ...w, seed: q(k, 470 + j + e) }); // prettier-ignore
    b.block(-12, UP + 3.2, 15.4, 1, 4.4, 1, { mat: STONE, ...no, big: true, seed: q(k, 480) });
  }
  // ---- the door guests come to, with a roof on four posts and two steps
  b.block(0, -0.3, Z1 + 1, 5.6, 0.34, 2.4, { mat: STONE, seed: q(k, 490) });
  for (const x of [-2.4, -1.4, 1.4, 2.4]) {
    b.block(x, 0.04, Z1 + 1.8, 0.5, 0.3, 0.5, { mat: STONE, seed: q(k, 491 + x) });
    b.block(x, 0.34, Z1 + 1.8, 0.3, 2.7, 0.3, {
      mat: sand ? DAUB : WOOD,
      seed: q(k, 495 + x),
      tx: 0.85,
      tz: 0.85,
    });
    b.block(x, 2.85, Z1 + 1.8, 0.46, 0.2, 0.46, { ...rag(dye), tx: 1.15, tz: 1.15 });
  }
  b.block(0, 3.04, Z1 + 1.05, 6, 0.28, 2.3, { ...w, seed: q(k, 499), big: true });
  frame(put(b, 0, 0, Z1 - th / 2, PI), 0, 0, 2.2, 2.7, k + 0.5);
  // windows to the outside, high up
  for (const e of [-1, 1]) for (const z of [20, 23.5, 27]) b.block(e * X1, UP + 1, z, 0.12, 1.2, 0.8, { ...windowOf(q(k, 500), 0.9, q(k, 501 + z)), ...no }); // prettier-ignore
  for (const x of [-12.5, -9, -4, 4, 9, 12.5]) b.block(x, UP + 1, Z1, 0.8, 1.2, 0.12, { ...windowOf(q(k, 500), 0.9, q(k, 510 + x)), ...no }); // prettier-ignore
  return b;
}

// What stands about. Less of it, and other things, where nobody has lived from it for a while.
export function fit(b, { k = 0.4, sand = true, dye = 3, kept = true, show = false, gate = show } = {}) {
  const S = spots();
  // ---- their rooms, along the left: bars to the walk, straw, a nail
  for (const [i, c] of S.cells.entries()) {
    const z0 = c.z - c.half,
      z1 = c.z + c.half,
      x = -X1 + 2.45; // the front of it
    if (i) b.box(-X1 + 0.5, x, 0, UP - 0.22, z0 - 0.07, z0 + 0.07, { mat: WOOD, seed: q(k, 600 + i) });
    for (let j = 0, n = 10; j <= n; j++) {
      const z = z0 + ((z1 - z0) * j) / n;
      if (Math.abs(z - c.way[1]) < 0.44) continue;
      b.block(x, 0, z, 0.045, UP - 0.22, 0.045, { ...iron, seed: q(k, 610 + j) });
    }
    for (const y of [0.25, 1.3, 2.1]) b.box(x - 0.03, x + 0.03, y, y + 0.05, z0, c.way[1] - 0.45, iron);
    b.solidOnly(block(x - 0.05, x + 0.05, 0, 2.6, z0, c.way[1] - 0.45));
    b.solidOnly(block(x - 0.05, x + 0.05, 0, 2.6, c.way[1] + 0.45, z1));
    // the door of it stands open by day, against the bars
    const o = put(b, x + 0.06, 0, c.way[1] + 0.47, 0);
    for (let j = 0; j < 4; j++) o.block(0, 0.1, 0.1 + j * 0.22, 0.03, 2.05, 0.03, iron);
    for (const y of [0.12, 1.1, 2.1]) o.block(0, y, 0.43, 0.035, 0.05, 0.8, iron);
    for (const bed of c.beds) {
      F.straw(put(b, bed.x, 0, bed.z), 0.95, 1.75, k + i * 0.13 + bed.z);
      if (kept) b.block(bed.x, 0.05, bed.z, 0.72, 0.06, 1.5, { ...rag([9, 12, 8, 1, 10, 9, 14, 11][(i * 2 + (bed.z > c.z ? 1 : 0)) % 8]), yaw: off(k, 620 + i + bed.z, 0.06) }); // prettier-ignore
    }
    b.block(-X1 + 0.56, 1.5, c.z, 0.09, 0.03, 0.03, iron);
    // strokes on the wall: one for every afternoon somebody has lived through
    for (let j = 0, n = floor(q(k, 640 + i) * 19); j < n; j++) b.block(-X1 + 0.515, 1.15 - 0.16 * floor(j / 10), c.z - 0.5 + 0.06 * (j % 10), 0.008, 0.11, 0.013, { ...iron, pitch: off(k, 650 + j, 0.15) }); // prettier-ignore
  }

  // ---- along the right: what they practise with, the long table, water
  const R = X1 - 0.95;
  if (kept) {
    for (const [z, l] of [[-8.9, ['spear', 'spear', 'spear', 'sword', 'sword', 'sword', 'sword']], [-6.1, ['shield', 'shield', 'shield', 'helmet', 'helmet']]]) F.rack(put(b, R + 0.1, 0, z, -PI / 2), 2.3, l); // prettier-ignore
    // round shields on the wall, each painted by whoever has it
    for (let i = 0; i < 6; i++) {
      const z = -9.8 + i * 0.95;
      drum(b, [X1 - 0.52, 1.95, z], [X1 - 0.6, 1.95, z], 0.36, { ...rag([dye, 0, 4, 2, 5, 11][i]), seed: q(k, 700 + i) }, 12); // prettier-ignore
      drum(b, [X1 - 0.6, 1.95, z], [X1 - 0.66, 1.95, z], 0.1, iron, 8);
    }
  }
  for (const [i, t] of S.tables.entries()) {
    b.block(t.x, 0.7, t.z, 0.85, 0.07, 3.6, { mat: WOOD, seed: q(k, 710 + i) });
    for (const e of [-1, 1])
      b.block(t.x, 0, t.z + e * 1.4, 0.7, 0.7, 0.12, { mat: WOOD, seed: q(k, 712 + i + e) });
    for (const e of [-1, 1]) F.bench(put(b, t.x + e * 0.75, 0, t.z, PI / 2), 3.4, k + e);
    if (kept) for (let j = 0; j < 7; j++) [F.bowl, F.mug, F.loaf][j % 3](put(b, t.x + (j % 2 ? 0.22 : -0.22), 0.77, t.z - 1.5 + j * 0.5), k + j * 0.17, j % 2); // prettier-ignore
  }
  F.trough(put(b, S.water.x + 1, 0, S.water.z, PI / 2), 2.2, k, 0.6, 0.6);
  F.bucket(put(b, S.water.x + 0.7, 0, S.water.z + 1.5));
  H.washing(put(b, X1 - 0.8, 2.4, 9, PI / 2), k, 2.4, [1, 1, 0.9], [5, 9, 12]);

  // ---- on the sand: four posts to hit, with arms, and a few things that are heavy
  for (const [i, p] of S.posts.entries()) {
    const o = put(b, p.at[0], 0, p.at[1], off(k, 730 + i, 0.5));
    o.block(0, 0, 0, 0.24, 1.9, 0.24, { mat: WOOD, seed: q(k, 731 + i), tx: 0.9, tz: 0.9 });
    for (const [y, a] of [[1.45, 0.3], [0.95, 1.8]]) o.block(0, y, 0, 1.1, 0.075, 0.075, { ...w, yaw: a, seed: q(k, 740 + i) }); // prettier-ignore
    for (const y of [1.0, 1.28, 1.6]) drum(o, [0, y, 0], [0, y + 0.13, 0], 0.17, { ...rag(y > 1.2 && y < 1.5 ? 9 : 5), seed: q(k, 745 + i) }, 8); // prettier-ignore
    for (let j = 0; j < 7; j++) stick(o, [off(k, 750 + i * 9 + j, 0.5), 0.02, off(k, 790 + i * 9 + j, 0.5)], [off(k, 830 + i * 9 + j, 0.6), 0.03, off(k, 870 + i * 9 + j, 0.6)], 0.012); // prettier-ignore
  }
  for (let i = 0; i < 5; i++) b.block(-11.9, 0, 5.6 + i * 0.85, 0.3 + 0.07 * i, 0.26 + 0.05 * i, 0.3 + 0.06 * i, { mat: OLD, seed: q(k, 900 + i), tx: 0.8, tz: 0.82, yaw: off(k, 905 + i, 0.8) }); // prettier-ignore

  // ---- cloth over the rails when everybody is to come
  if (show) {
    const hang = (x, z, yaw, i, d) => drape(put(b, x, UP + 0.02 - 0.1 * q(k, 915 + i), z, yaw), 1.25 + 0.5 * q(k, 935 + i), 1.05 + 0.5 * q(k, 945 + i), q(k, 955 + i), d); // prettier-ignore
    for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const z = -8.8 + i * 4.4; hang(e * (SX - 0.37 - outAt(e, z)), z + off(k, 925 + i + e, 0.5), (e * PI) / 2, i + 5 * e, i % 2 ? 0 : dye); } // prettier-ignore
    for (const x of [-10.8, -6.4, 6.4, 10.8])
      hang(x + off(k, 970 + x, 0.4), -SZ + 0.37, PI, 12 + x, x > 0 ? dye : 0);
    for (const e of [-1, 1]) {
      stick(b, [e * (X1 - 0.9), TOP + 2.2, Z0 + 0.9], [e * (X1 - 0.9), TOP + 5.4, Z0 + 0.9], 0.05);
      b.block(e * (X1 - 0.9) + 0.75, TOP + 4, Z0 + 0.9, 1.45, 1.25, 0.02, { ...rag(dye), seed: 0.4 });
    }
  }
  b.block(0, UP - 0.72, BAL.z - 0.34, 2.3, 1.55, 0.02, { ...rag(dye), glyph: 4, seed: 0.3 });
  for (const e of [-1, 1]) drape(put(b, e * 2.95, UP + 0.84, BAL.z - 0.33), 1.25, 1.3, q(k, 980 + e), 0);

  // ---- the balcony: two chairs, a small table, something to drink
  for (const s of S.balcony.slice(0, 2)) chairOf(put(b, s.x, UP, s.z, s.yaw + PI), k, dye);
  F.table(put(b, 0, UP, 9.7), { kind: 'round', L: 0.7, k });
  F.jug(put(b, -0.12, UP + 0.76, 9.7), k);
  for (const x of [0.14, 0.02]) F.beaker(put(b, x, UP + 0.76, 9.55 + x), k + x);
  for (const e of [-1, 1]) H.flowers(put(b, e * 4.2, UP, 10.6), k + e);

  // ---- the great room behind it
  H.rug(put(b, 0, UP + 0.004, 14.6), k, 5.4, 3, [dye, 0, 4]);
  F.table(put(b, 0, UP, 14.6), { kind: 'trestle', L: 3, k });
  H.fruitBowl(put(b, 0.1, UP + 0.78, 14.6), sand ? 'fig' : 'apple', k);
  for (const x of [-1, 0.9]) F.setting(put(b, x, UP + 0.78, 14.4), k + x);
  F.candle(put(b, -0.5, UP + 0.78, 14.75), k);
  for (const [x, z, a] of [
    [-1, 13.6, 0],
    [1, 13.6, 0],
    [-1, 15.6, PI],
    [1, 15.6, PI],
  ])
    F.chair(put(b, x, UP, z, a), k + x + z);
  for (const e of [-1, 1]) {
    H.hanging(put(b, e * (HALL.x - 0.2), UP + 0.4, 13.2, (e * PI) / 2), k + e, 1.8, 1.9, [dye, 0, 5]);
    H.brazier(put(b, e * 6.2, UP, 16.8), k, kept);
  }
  H.arms(put(b, 0, UP + 0.3, HALL.z - 0.45), k, dye);
  // everything in here is to be looked at by people who have been brought up to look
  for (const x of [-4.6, 4.6]) H.hanging(put(b, x, UP + 0.5, SZ + 0.56, PI), k + x, 1.2, 1.9, [0, dye, 5]);
  for (const x of [-5.1, 0.1, 6.5])
    H.hanging(put(b, x, UP + 0.7, HALL.z - 0.46), k * 0.7 + x, 0.9, 1.4, [5, dye, 0]);
  for (const z of [SZ + 0.53, HALL.z - 0.43]) b.box(-HALL.x + 0.2, HALL.x - 0.2, UP + 2.85, UP + 3.1, z - 0.012, z + 0.012, rag(dye, { seed: 0.25 })); // prettier-ignore
  for (const e of [-1, 1]) H.rug(put(b, e * 4.9, UP + 0.004, 15.4), k + 0.2 * e, 2, 2.8, [4, 0, dye]);
  F.settle(put(b, -6.6, UP, 15.4, PI / 2), 1.8, k);
  F.casks(put(b, 6.4, UP, 15.2, -PI / 2), 2, k + 0.3, 1, 'wine');
  F.wheelLight(put(b, 0, UP + 3.1, 14.6), k, 0.7, 0.7);
  F.chest(put(b, -5.9, UP, 12.3, PI / 2), k, 1.1);
  F.dresser(put(b, 5.8, UP, 12.1, PI), k);

  // ---- below it, right of the passage, where the bread comes from; left, whoever has the whip
  H.clayOven(put(b, 14.6, 0, 16.3, PI / 2), k, kept);
  F.table(put(b, 9, 0, 14.8), { kind: 'trestle', L: 2.4, k });
  for (let i = 0; i < 4; i++) F.loaf(put(b, 8.1 + i * 0.5, 0.78, 14.8), k + i);
  F.sack(put(b, 5, 0, 12.4), 14);
  F.sack(put(b, 5.8, 0, 12.3), 14);
  F.casks(put(b, 12, 0, 12.2, PI), 2, k, 1, 'water');
  const T = S.whip.bed;
  H.pallet(put(b, T.x, 0, T.z), k, 1.9, 8);
  F.chest(put(b, -7.9, 0, 17.3, PI), k + 0.2, 0.9);
  F.stool(put(b, -6, 0, 14), k);
  F.pegs(put(b, -4, 1.5, HALL.z - 0.45), 1.2, k);

  // ---- the wings, and the court
  H.greatBed(put(b, 13.9, 0.03, 25, -PI / 2), k, dye, true);
  H.rug(put(b, 10.9, 0.034, 25), k + 0.3, 2.4, 1.6, [4, 0, 5]);
  F.chest(put(b, 15.6, 0.03, 21, -PI / 2), k + 0.4, 1.2);
  H.hanging(put(b, X1 - 0.5, 0.3, 28.6, PI / 2), k, 1.6, 1.7, [4, 0, 5]);
  H.desk(put(b, -15.6, 0.03, 23, PI / 2), k);
  F.shelf(put(b, -15.9, 0.03, 27, PI / 2), 1.8, k);
  F.settle(put(b, -9, 0.03, 29.5, -PI / 2), 1.6, k);
  for (const [x, z] of [
    [-5.9, 20.6],
    [5.9, 20.8],
    [-5.9, 26.6],
    [5.9, 26.4],
  ]) {
    drum(b, [x, 0.03, z], [x, 0.55, z], 0.34, { mat: DAUB, seed: q(k, 950 + x + z) }, 10);
    if (kept) for (let i = 0; i < 9; i++) stick(b, [x, 0.5, z], [x + off(k, 960 + i, 0.5), 1.2 + 0.7 * q(k, 970 + i), z + off(k, 980 + i, 0.5)], 0.02, rag(2)); // prettier-ignore
    if (kept) for (let i = 0; i < 14; i++) b.block(x + off(k, 990 + i, 0.5), 1 + 0.9 * q(k, 1010 + i), z + off(k, 1030 + i, 0.5), 0.3, 0.2, 0.3, { ...rag(i % 4 ? 2 : 10), yaw: i, tx: 0.6, tz: 0.6 }); // prettier-ignore
  }
  for (const e of [-1, 1]) F.bench(put(b, e * 3.3, 0.04, 23.7, (e * PI) / 2), 1.8, k + e);
  // ---- the leaves of the gate, drawn back against the wall when it is open
  const open = gate || !kept;
  for (const e of [-1, 1]) {
    const o = open ? put(b, e * (GATE + 0.05), 0, Z0 + 0.55, e > 0 ? -PI / 2 : PI / 2) : put(b, e * GATE, 0, Z0 + 0.3, e > 0 ? PI : 0); // prettier-ignore
    o.block(GATE / 2, 0.06, 0, GATE, 2.75, 0.1, { mat: WOOD, seed: q(k, 1060 + e) });
    for (const y of [0.5, 1.5, 2.4]) o.block(GATE / 2, y, 0, GATE, 0.1, 0.14, { ...iron, seed: 0.3 });
  }
  return b;
}
const block = (x0, x1, y0, y1, z0, z1) => [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]; // prettier-ignore
// A chair for somebody who likes to be looked at.
function chairOf(b, k, dye) {
  b.block(0, 0.06, 0, 0.66, 0.38, 0.6, { mat: WOOD, seed: q(k, 1100) });
  b.block(0, 0.44, 0, 0.6, 0.07, 0.56, rag(dye));
  b.block(0, 0.44, -0.3, 0.7, 1.05, 0.08, { mat: WOOD, seed: q(k, 1101), tx: 0.8 });
  b.block(0, 0.6, -0.25, 0.5, 0.72, 0.03, rag(dye));
  for (const e of [-1, 1]) b.block(e * 0.34, 0.44, 0, 0.08, 0.26, 0.56, { ...w, seed: q(k, 1102 + e) });
}

let known = null;
// Where everybody can be. Places are { x, y, z, yaw, ... }, `seat` as people.js wants it.
//   cells    [{ z, half, way: [x, z] before its door, into: [x, z] behind it, beds: [{ x, y, z, yaw }, two] }]
//   posts    [{ at: [x, z], from: [two places to hit it from] }]; tables: [{ x, z, seats }]; water: beside the trough; lines: where they stand when they are counted
//   whip     { bed, post: on the sand, before the balcony, below: a place under it }; guards: two at the gate, two above
//   balcony  places there, the two chairs first; stairs: the way up from the court, a point at a time
//   seats    [{ x, y, z, yaw, row: 0..2, seat }] for the city, the best first
//   gate, door: outside the gate, and outside the door of the house; arms: before the racks; lamps
export function spots() {
  if (known) return known;
  const cells = [],
    half = (2 * SZ) / CELLS / 2;
  for (let i = 0; i < CELLS; i++) {
    const z = -SZ + half * (2 * i + 1);
    cells.push({
      z,
      half,
      way: [-SX - 0.9, z + 0.2],
      into: [-X1 + 1.9, z + 0.2],
      beds: [-1, 1].map(e => ({ x: -X1 + 1.15, y: 0.1, z: z + e * 1.12, yaw: e > 0 ? 0 : PI })),
    });
  }
  const posts = [[-8.6, -7.4], [8.6, -7.4], [-8.6, 5.8], [8.6, 5.8]].map(([x, z]) => ({ at: [x, z], from: [at(x + 0.95, z + 0.1, x, z), at(x - 0.95, z - 0.1, x, z), at(x + 0.1, z - 0.95, x, z)] })), // prettier-ignore
    tables = [-0.9, 3.2].map(z => ({ x: SX + 1.6, z, seats: [-1.2, -0.4, 0.4, 1.2].flatMap(u => [-1, 1].map(e => at(SX + 1.6 + e * 0.78, z + u, SX + 1.6, z + u, { seat: [F.SEAT, 0.14] }))) })), // prettier-ignore
    seats = [];
  for (let r = 0; r < 3; r++) {
    const y = UP + RISE * r,
      d = [0.62, 1.55, 2.95][r],
      o = r === 1 ? { seat: [0.42, 0.1] } : {};
    for (const e of [-1, 1])
      for (let i = 0, n = 31; i < n; i++) {
        const z = -SZ + 0.3 + ((SZ * 2 - 2.3) * (i + 0.5)) / n;
        seats.push({
          x: e * (SX + d - (r ? 0 : outAt(e, z, 0.45))),
          y,
          z,
          yaw: atan2(e, 0),
          row: r,
          ...o,
          far: Math.abs(z) + 3 * r,
        });
      }
    if (r < 2)
      for (let i = 0, n = 38; i < n; i++) {
        const x = -SX + 0.6 + ((2 * SX - 1.2) * (i + 0.5)) / n;
        if (r && Math.abs(x) < 2.4) continue;
        if (Math.abs(Math.abs(x) - 5.5) < 0.9 && r) continue; // where the stairs come in
        seats.push({ x, y, z: -SZ - [0.62, 1.6][r], yaw: PI, row: r, ...o, far: Math.abs(x) + 2 + 3 * r });
      }
  }
  seats.sort((a, b) => a.far - b.far);
  const lines = [];
  for (let i = 0; i < 14; i++)
    lines.push({ x: -5.2 + (i % 7) * 1.75, y: 0, z: 1.2 - 1.9 * floor(i / 7), yaw: PI });
  return (known = {
    cells,
    posts,
    tables,
    seats,
    lines,
    water: { x: SX + 2, y: 0, z: 7.6, yaw: -PI / 2 },
    arms: [-9.3, -8.3, -6.6, -5.6].map(z => at(SX + 1.9, z, X1, z)),
    whip: {
      bed: { x: -4.4, y: 0.16, z: 15.2, yaw: 0 },
      post: { x: 0, y: 0, z: 6.2, yaw: 0 },
      below: { x: 2.4, y: 0, z: 9.6, yaw: 0 },
    },
    guards: [
      { x: -GATE - 0.9, y: 0, z: Z0 + 1.3, yaw: PI },
      { x: GATE + 0.9, y: 0, z: Z0 + 1.3, yaw: PI },
      { x: -BAL.x + 0.5, y: UP, z: 10.2, yaw: 0 },
      { x: BAL.x - 0.5, y: UP, z: 10.2, yaw: 0 },
    ],
    balcony: [
      { x: -1.05, y: UP, z: 9.5, yaw: 0, seat: [0.5, 0.1] },
      { x: 1.05, y: UP, z: 9.5, yaw: 0, seat: [0.5, 0.1] },
      { x: -0.5, y: UP, z: 8.65, yaw: 0 },
      { x: 0.6, y: UP, z: 8.65, yaw: 0 },
      { x: 2.3, y: UP, z: 8.7, yaw: 0.25 },
      { x: -2.5, y: UP, z: 8.7, yaw: -0.25 },
    ],
    hall: { x: 1.6, y: UP, z: 16.6, yaw: 0.3 },
    court: { x: 3.9, y: 0.04, z: 27, yaw: 0.4 },
    // the stairs outside, and in through the wall: [x, y, z] of somebody's feet
    up: [-1, 1].map(e => [[e * 12.4, 0, Z0 - 0.75], [e * 11.65, 0.3, Z0 - 0.75], [e * 6.65, UP, Z0 - 0.75], [e * 5.5, UP, Z0 - 0.75], [e * 5.5, UP, Z0 + 1.2]]), // prettier-ignore
    gate: [0, Z0 - 3],
    door: [0, Z1 + 4],
    stairs: [[0, Z1 + 3], [0, 29], [3.9, 27], [5.9, 19], [-1.6, 19], [-2.1, 17], [0, 12.4], [0.2, 10.5]],
    lamps: [[0, UP + 1, 14.6, 1], [14.2, 1, 16, 0.8]],
  }); // prettier-ignore
}

// A hole in the wall with three seats, and what lies behind it: a cask that rolls aside, a wee hallway, stairs, and a vault much bigger than the front.
// snug: the front, built with a Mason, front to -z, y 0 at the street, as the houses in hall.js are: shell, fit, plan. tun(): the cask by itself, which moves.
// vault(b, { k, sort, has }): the hallway and the room, for rooms.js, whose way in is at z 0; gives back { floor(x, z), lamps, spots, W, D }. The room lies BEHIND metres
// further back than the middle of the front, and DEEP below the street, so it can be said before anything is built what it lies under.
// SORTS: what goes on in there. No two are laid out alike: k decides where things stand, on which side, and what is missing.
import { STONE, DAUB, WOOD, IRON, OLD, windowOf } from './homes.js';
import { within } from './blocks.js';
import { hash } from './random.js';
import { put, stick, rag, sack } from './goods.js';
import { drum } from './homestead.js';
import { wall, frame, pitched } from './hall.js';
import * as F from './furniture.js';
import * as H from './homely.js';

const { PI, sin, cos, round, floor, max, abs, atan2, hypot } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  iron = { mat: IRON, ...no },
  q = (k, i) => hash(floor(k * 7919) + i, i, 2301),
  off = (k, i, by) => (q(k, i) - 0.5) * 2 * by;

// A flat roof with a low wall round it, and somebody's washing.
function flat(b, W, D, y, k) {
  for (const [x, z, a, c] of [[0, -D / 2 + 0.12, W, 0.24], [0, D / 2 - 0.12, W, 0.24], [-W / 2 + 0.12, 0, 0.24, D], [W / 2 - 0.12, 0, 0.24, D]]) b.block(x, y, z, a, 0.5 + 0.12 * q(k, 70 + x), c, { mat: OLD, ...no, big: true, seed: q(k, 71 + z) }); // prettier-ignore
  const z = off(k, 73, D * 0.25);
  for (const e of [-1, 1]) b.block(e * (W / 2 - 0.4), y, z, 0.09, 1.7, 0.09, w);
  stick(b, [-W / 2 + 0.4, y + 1.6, z], [W / 2 - 0.4, y + 1.6, z], 0.01);
  for (let i = 0; i < 3; i++) b.block(-W / 4 + (i * W) / 4, y + 0.75, z, 0.5 + 0.3 * q(k, 74 + i), 0.85, 0.02, rag([2, 9, 14][i])); // prettier-ignore
}

// ------------------------------------------------------------------ the front
const W = 4.4,
  D = 7.5,
  HIGH = 2.35,
  BACK = 0.35, // where the wall behind the counter is
  WAY = 1.15, // the hole in it, from the middle of the front, and half as wide as it is
  HALF = 0.5;
export const TUN = { x: 1.15, y: 1.05, z: 0.07, R: 1.0, roll: 1.62 }; // where it lies, and how far it goes
export const DOOR = { x: WAY, z: 0, z0: 2.3, w: HALF, tall: 2.6 }; // for rooms.js: from here on one is below
export const DEEP = 3.6,
  BEHIND = 16.8;
const STOOLS = [-1.28, -0.5, 0.26];
export const snug = {
  W,
  D,
  H: HIGH,
  plan() {
    const f = -D / 2;
    return {
      W,
      D,
      door: [[-0.75, f - 1.0], [-0.75, f + 0.3], [-0.6, -2.35]], // prettier-ignore
      hall: { c: [0, 1.15, -0.15], h: [W / 2 - 0.28, 1.25, D / 2 - 0.25], dark: 0.95, mouth: [-0.75, 1.3, f + 0.2] }, // prettier-ignore
      lamps: [[-0.95, 1.33, -0.9, 0.55], [0.75, 1.85, -1.9, 0.34], [WAY, 1.7, 3.1, 0.16]], // prettier-ignore
      spots: {
        sit: STOOLS.map(x => ({ x, z: -1.62, yaw: PI, seat: [F.SEAT, 0.14] })),
        keeper: [
          { x: -0.7, z: -0.42, yaw: 0 },
          { x: 0.1, z: -0.45, yaw: 0.2 },
        ],
        // past the end of the counter, through the hole, and out of sight
        through: [[1.45, -1.75], [1.38, -0.6], [WAY, 0.35], [WAY, 2.6]], // prettier-ignore
        order: { x: -0.5, z: -1.35 },
      },
    };
  },
  shell(b, { gable = true, k = 0.3 } = {}) {
    const f = -D / 2,
      th = 0.28,
      stone = { mat: OLD, course: 0.4, seed: q(k, 1) },
      lime = { mat: DAUB, ...no, seed: q(k, 2) },
      holes = [
        { x: -0.75, w: 0.95, y0: 0, y1: 1.92 },
        { x: 0.95, w: 0.7, y0: 1.15, y1: 1.75 },
      ];
    b.block(0, -1.5, 0, W, 1.52, D, { mat: OLD, course: 0.5, seed: q(k, 3) });
    b.block(0, 0.02, 0, W - 0.4, 0.025, D - 0.4, { mat: STONE, ...no, seed: q(k, 4) });
    wall(b, -W / 2, W / 2, f + th / 2, th, 0, HIGH, holes, stone);
    wall(b, -W / 2, W / 2, D / 2 - th / 2, th, 0, HIGH, [], stone);
    for (const e of [-1, 1]) {
      wall(b, f + th, D / 2 - th, e * (W / 2 - th / 2), th, 0, HIGH, [], stone, true);
      wall(b, f + th, BACK, e * (W / 2 - th - 0.02), 0.05, 0, HIGH, [], { ...lime, seed: q(k, 5 + e) }, true);
      // the wee hallway
      wall(b, BACK + 0.12, D / 2 - th, WAY + e * (HALF + 0.12), 0.18, 0, HIGH, [], { mat: STONE, seed: q(k, 8 + e) }, true); // prettier-ignore
    }
    wall(b, -W / 2 + th, W / 2 - th, f + th + 0.02, 0.05, 0, HIGH, holes, { ...lime, seed: q(k, 10) });
    // the hole is as big as a round cask can hide: over a sill, and with one's head down
    wall(b, -W / 2 + th, W / 2 - th, BACK, 0.14, 0, HIGH, [{ x: WAY, w: HALF * 2, y0: 0.2, y1: HIGH }], { mat: WOOD, seed: q(k, 11) }); // prettier-ignore
    b.box(WAY - HALF, WAY + HALF, 1.78, HIGH, BACK - 0.07, BACK + 0.07, { ...w, seed: q(k, 11) });
    frame(b, -0.75, f + th / 2, 0.95, 1.92, k);
    // the window has a lattice and a board, and hardly lets anything in
    b.block(0.95, 1.08, f - 0.06, 0.9, 0.07, 0.3, w);
    for (const x of [0.78, 0.95, 1.12]) stick(b, [x, 1.15, f + 0.12], [x + off(k, 12, 0.02), 1.75, f + 0.12], 0.013, iron); // prettier-ignore
    b.block(-0.75 - 0.52, 0.05, f + 0.75, 0.05, 1.82, 0.88, { mat: WOOD, seed: q(k, 13) }); // the door, always open
    b.block(0, HIGH, 0, W, 0.13, D, { mat: WOOD, seed: q(k, 14) });
    for (let i = 0; i < 5; i++) b.block(0, HIGH - 0.13, f + 0.6 + i * 0.68, W - 0.5, 0.14, 0.13, { ...w, seed: q(k, 15 + i) }); // prettier-ignore
    // above: one room for somebody, hanging a little over the lane, and a second floor on some
    const floors = q(k, 20) < 0.55 ? 2 : 1;
    let y = HIGH + 0.13,
      d = D + 0.35;
    for (let n = 0; n < floors; n++, d += 0.25) {
      const h = 2.15 - 0.15 * n,
        z = (D - d) / 2;
      b.block(0, y, z, W, h, d, { mat: DAUB, seed: q(k, 21 + n) });
      for (const u of [0, h - 0.15])
        b.block(0, y + u, z, W + 0.1, 0.16, d + 0.12, { ...w, seed: q(k, 23 + n) });
      for (const x of [-1, -0.3, 0.35, 1]) b.block(x * (W / 2 - 0.08), y, z - d / 2, 0.13, h, 0.12, { ...w, seed: q(k, 25 + x + n) }); // prettier-ignore
      const wx = -0.75 + off(k, 30 + n, 0.35);
      b.block(wx, y + 0.8, z - d / 2 - 0.01, 0.5, 0.65, 0.1, { ...windowOf(0.44, 0.3), ...no });
      b.block(wx, y + 0.7, z - d / 2 - 0.08, 0.7, 0.08, 0.24, w);
      y += h;
    }
    d -= 0.25;
    const top = put(b, 0, 0, (D - d) / 2);
    (gable ? pitched : flat)(top, ...(gable ? [W - 0.7, d - 0.5, y, 2.1, k] : [W - 0.1, d - 0.2, y, k]));
    // what says that this is a pub: a mug on a string
    stick(b, [-1.65, 2.3, f], [-1.65, 2.4, f - 0.55], 0.022);
    F.mug(put(b, -1.65, 2.08, f - 0.5), k);
    stick(b, [-1.65, 2.2, f - 0.5], [-1.65, 2.4, f - 0.5], 0.005);
  },
  fit(b, { k = 0.3 } = {}) {
    const at = (x, z, yaw = 0, y = 0.045) => put(b, x, y, z, yaw);
    STOOLS.forEach((x, i) => F.stool(at(x, -1.62, off(k, i, 0.5)), k + i * 0.31));
    F.counter(at(-0.48, -0.98), 2.7, k);
    F.candle(at(-0.95, -0.95, 0, 1.105), k + 0.2);
    for (const [i, x] of [-1.55, -0.62, 0.35].entries()) F.mug(at(x + off(k, 40 + i, 0.08), -1.05, i, 1.105), k + i * 0.17, i !== 1); // prettier-ignore
    F.jug(at(0.62, -0.9, 0, 1.105), k);
    // one real cask to draw from, by the door, and the jugs nobody has asked for
    F.casks(at(-1.5, -2.75, -PI / 2), 1, k + 0.3, 1);
    F.shelf(at(-W / 2 + 0.46, -0.45, -PI / 2, 1.5), 1.2, k);
    F.shelf(at(-W / 2 + 0.46, -0.45, -PI / 2, 1.9), 1.2, k + 0.4);
    F.pegs(at(-1.35, D * -0.5 + 0.42, PI), 0.6, k);
    F.lantern(at(0.75, -1.9, 0, HIGH - 0.12));
    F.bucket(at(1.6, -3.1));
    for (const z of [-0.12, 0.26]) b.block(0.15, 0.02, z, 3.4, 0.07, 0.08, { ...w, seed: q(k, 50 + z) }); // what the great cask lies on
    if (q(k, 51) < 0.7) H.hanging(at(-W / 2 + 0.36, -2.2, -PI / 2), k, 0.7, 0.8, [9, 14, 11]);
  },
};
// The great cask: its middle at 0, its head to -z, so that whoever has it can roll it.
export function tun(b, k = 0) {
  const { R } = TUN,
    n = 10;
  drum(b, [0, 0, -0.1], [0, 0, 0.2], R, { ...w, seed: q(k, 60), thin: 0.97 }, 24);
  for (let i = 0; i < n; i++) {
    const x = -R + ((i + 0.5) * 2 * R) / n,
      h = 2 * Math.sqrt(max(0, (R - 0.05) ** 2 - x * x));
    b.block(x, -h / 2, -0.115, (2 * R) / n - 0.012, h, 0.04, { ...w, seed: q(k, 61 + i) });
  }
  for (const z of [-0.09, 0.12]) drum(b, [0, 0, z], [0, 0, z + 0.05], R + 0.012, iron, 24);
  b.block(0, -0.09, -0.15, 1.7, 0.18, 0.05, { ...w, seed: q(k, 75) });
  stick(b, [0, -0.45, -0.12], [0, -0.45, -0.27], 0.03); // a tap that has never been wet
  stick(b, [0, -0.38, -0.24], [0, -0.54, -0.24], 0.018);
  return b;
}

// ------------------------------------------------------------------ behind it
export const SORTS = {
  dice: { name: 'a gaming house', dyes: [13, 3, 6], music: true },
  feast: { name: 'friends who like a party', dyes: [0, 2, 3], music: true },
  faith: { name: 'people of a faith that is not allowed', dyes: [5, 1, 8] },
  goods: { name: 'people who carry things past the gate', dyes: [9, 10, 12] },
  plot: { name: 'people who want somebody else on the seat', dyes: [4, 8, 13] },
};
const LW = 14,
  LD = 10,
  STEPS = 14,
  S0 = 1.0, // where the stairs begin and end, and where the hall does
  S1 = 5.2,
  Z0 = 8.3,
  SPRING = 1.75,
  CROWN = 3.15,
  // where the front wall of the hall is met by the hallway: never in the middle
  side = k => (q(k, 80) < 0.5 ? -1 : 1) * (2.4 + 2.2 * q(k, 81));
export const middle = k => -side(k); // of the room, from the line of the hallway
export function vault(b, { k = 0.3, sort = 'dice', back = false } = {}) {
  const cx = middle(k),
    X0 = cx - LW / 2,
    X1 = cx + LW / 2,
    Z1 = Z0 + LD,
    Y = -DEEP,
    { dyes } = SORTS[sort],
    stone = { mat: OLD, course: 0.42, seed: q(k, 1) },
    rough = { mat: STONE, seed: q(k, 2) },
    m = q(k, 82) < 0.5 ? -1 : 1, // which way round it is furnished
    at = (x, z, yaw = 0, y = 0) => put(b, cx + m * x, Y + y, Z0 + z, m * yaw);
  const level = z => (z < S0 ? 0 : z > S1 ? -DEEP : (-DEEP * (z - S0)) / (S1 - S0));

  // ---- the way down: the back of the cask, a few paces, the stairs, a few paces more
  tun(put(b, 0, TUN.y, -3.15, PI), k);
  b.block(0, -0.3, -3.5, 2, 2.6, 0.3, rough);
  b.box(-0.6, 0.6, -0.4, 0, -3.4, S0, rough);
  for (let i = 0; i < STEPS; i++) {
    const z = S0 + ((i + 0.5) * (S1 - S0)) / STEPS,
      y = level(z);
    b.block(off(k, 100 + i, 0.02), y - 0.62, z, 1.2, 0.6, (S1 - S0) / STEPS + 0.05, { mat: STONE, ...no, seed: q(k, 100 + i) }); // prettier-ignore
  }
  for (const e of [-1, 1]) {
    b.box(e * 0.55 - (e < 0 ? 0.3 : 0), e * 0.55 + (e > 0 ? 0.3 : 0), Y - 0.4, 2.4, -3.5, Z0, rough);
    b.solidOnly([[e * 0.55, Y - 1, -3.5], [e * 0.9, Y - 1, -3.5], [e * 0.9, Y - 1, Z0], [e * 0.55, Y - 1, Z0], [e * 0.55, 2.4, -3.5], [e * 0.9, 2.4, -3.5], [e * 0.9, 2.4, Z0], [e * 0.55, 2.4, Z0]]); // prettier-ignore
  }
  b.box(-0.7, 0.7, Y - 0.4, Y, S1, Z0 + 0.2, rough);
  // the roof comes down with the stairs, a slab at a time
  for (let z = -3.5; z < Z0 - 0.1; z += 0.7) {
    const y = level(z) + (z > S1 ? 2.05 : 2.12);
    b.block(0, y, z + 0.35, 1.5, 0.5, 0.74, { mat: STONE, ...no, seed: q(k, 120 + round(z * 3)) });
  }
  F.candle(put(b, -0.4, Y + 1.35, S1 + 0.7), k);
  b.block(-0.44, Y + 1.27, S1 + 0.7, 0.2, 0.08, 0.2, { ...rough, ...no });
  // a curtain before the hall, drawn to one side
  H.curtain(put(b, 0, Y + 1.95, Z0 - 0.25), k, 1, 1.9, dyes[0]);

  // ---- the vault: three aisles on two rows of pillars
  b.box(X0, X1, Y - 0.4, Y, Z0, Z1, { mat: STONE, seed: q(k, 3) });
  const door = [{ x: 0, w: 1.0, y0: Y, y1: Y + 2.05 }];
  wall(b, X0 - 0.4, X1 + 0.4, Z0 - 0.15, 0.34, Y, Y + 3.6, door, stone);
  wall(b, X0 - 0.4, X1 + 0.4, Z1 + 0.15, 0.34, Y, Y + 3.6, [], stone);
  for (const x of [X0 - 0.15, X1 + 0.15]) wall(b, Z0, Z1, x, 0.34, Y, Y + 3.6, [], stone, true);
  const aisle = LD / 3,
    N = 8,
    arc = (n, i) => {
      const a = PI * (i / N);
      return [Z0 + aisle * (n + 0.5) - (aisle / 2) * cos(a), Y + SPRING + (CROWN - SPRING) * sin(a)];
    };
  for (let n = 0; n < 3; n++)
    for (let i = 0; i < N; i++) {
      const [za, ya] = arc(n, i),
        [zb, yb] = arc(n, i + 1),
        t = 0.3;
      b.hex([[X0, ya, za], [X1, ya, za], [X1, yb, zb], [X0, yb, zb], [X0, ya + t, za], [X1, ya + t, za], [X1, yb + t, zb], [X0, yb + t, zb]], { mat: OLD, course: 0.34, ...no, seed: q(k, 4 + n) }); // prettier-ignore
    }
  const bays = 4,
    bay = LW / bays,
    pillars = [];
  for (const n of [1, 2]) {
    const z = Z0 + aisle * n;
    for (let i = 1; i < bays; i++) {
      const x = X0 + bay * i;
      pillars.push([x, z]);
      b.block(x, Y, z, 0.66, 0.28, 0.66, { mat: OLD, seed: q(k, 10 + i + n * 4) });
      b.pillar(x, Y + 0.28, z, 0.25, 0.23, 1.05, { mat: OLD });
      b.block(x, Y + 1.32, z, 0.62, 0.2, 0.62, { mat: OLD, ...no, seed: q(k, 20 + i + n * 4) });
      b.block(x, Y + 1.5, z, 0.42, 1.02, 0.47, { mat: OLD, course: 0.34, ...no, seed: q(k, 60 + i + n * 4) });
    }
    // round arches from pillar to pillar, under the feet of the vaults
    for (let i = 0; i < bays; i++)
      for (let j = 0; j < 6; j++) {
        const x = u => X0 + bay * (i + 0.5) - (bay / 2 - 0.12) * cos(PI * u),
          y = u => Y + 1.5 + 0.62 * sin(PI * u),
          [a, c] = [j / 6, (j + 1) / 6];
        b.hex([[x(a), y(a), z - 0.24], [x(c), y(c), z - 0.24], [x(c), y(c), z + 0.24], [x(a), y(a), z + 0.24], ...[[x(a), -0.24], [x(c), -0.24], [x(c), 0.24], [x(a), 0.24]].map(([X, d]) => [X, Y + 2.52, z + d])], { mat: OLD, course: 0.34, ...no, seed: q(k, 30 + i * 6 + j) }); // prettier-ignore
      }
  }
  if (back) {
    // another way out, with a bar across it
    const z = Z0 + LD * 0.72;
    b.block(m > 0 ? X1 - 0.04 : X0 + 0.04, Y, z, 0.1, 1.9, 0.95, { mat: WOOD, seed: q(k, 40) });
    b.block(m > 0 ? X1 - 0.12 : X0 + 0.12, Y + 1, z, 0.08, 0.12, 1.3, w);
  }

  // ---- what they have carried down here. x from -7 to 7, z from 0 at the hallway's wall to 10
  const spots = { sit: [], stand: [], dance: [], play: [], serve: [], watch: [], drink: [] },
    say = (l, x, z, yaw, o = {}) => l.push({ x: cx + m * x, y: Y, z: Z0 + z, yaw: m * yaw, ...o }),
    to = (x, z, X, Z) => atan2(x - X, z - Z),
    // no table where a pillar or the way in is
    clear = (x, z, r) =>
      pillars.every(([a, c]) => hypot(cx + m * x - a, Z0 + z - c) > r + 0.4) &&
      hypot(cx + m * x, z) > r + 0.9;
  const place = (x, z, r) => {
      for (let i = 0; i < 60; i++) {
        const a = i * 2.4,
          e = 0.13 * Math.sqrt(i),
          X = x + e * cos(a),
          Z = z + e * sin(a);
        if (abs(X) < LW / 2 - r - 0.2 && Z > r + 0.25 && Z < LD - r - 0.25 && clear(X, Z, r)) return [X, Z];
      }
      return [x, z];
    },
    table = (kind, x, z, L, i, how = {}) => {
      const yaw = off(k, 200 + i, kind === 'trestle' ? 0.08 : 0.8),
        r = kind === 'trestle' ? 0.8 : L / 2 + 0.35,
        [X, Z] = how.fixed ? [x, z] : place(x + off(k, 210 + i, 0.3), z + off(k, 220 + i, 0.25), r),
        t = at(X, Z, yaw),
        c = cos(yaw),
        s = sin(yaw),
        turn = (u, v) => [X + u * c + v * s, Z - u * s + v * c];
      F.table(t, kind, { L, k: k + i * 0.17 });
      if (kind === 'trestle')
        for (const e of [-1, 1]) F.bench(at(...turn(0, e * 0.64), yaw), L - 0.1, k + i + e * 0.2);
      F.seats(kind, L).forEach(([u, v, a], j) => {
        const [sx, sz] = turn(u, v);
        if (kind !== 'trestle') F.stool(at(sx, sz, a + yaw), k + i * 0.3 + j * 0.07);
        say(spots.sit, sx, sz, a + yaw, { seat: [F.SEAT, 0.14], high: F.TOP, table: i, dice: !!how.dice });
        const [ux, uz] = turn(u * (kind === 'trestle' ? 1 : 0.55), v * (kind === 'trestle' ? 0.38 : 0.55));
        if (q(k, 230 + i * 9 + j) < 0.75) F.mug(at(ux, uz, a, F.TOP), k + j * 0.3, q(k, 240 + j) < 0.6);
      });
      if (how.dice) {
        F.dice(at(X, Z, 0, F.TOP), k + i, 5);
        // what is at stake
        for (let j = 0; j < 7; j++) drum(b, [cx + m * (X + off(k, 250 + j + i * 7, 0.2)), Y + F.TOP, Z0 + Z + off(k, 260 + j + i * 7, 0.2)], [cx + m * (X + off(k, 250 + j + i * 7, 0.2)), Y + F.TOP + 0.012, Z0 + Z + off(k, 260 + j + i * 7, 0.2)], 0.016, iron, 6); // prettier-ignore
        for (let j = 0; j < 3; j++) {
          const a = 0.4 + j * 2.1 + q(k, 270 + i),
            R = L / 2 + 0.95,
            [x1, z1] = [X + R * sin(a), Z + R * cos(a)];
          if (clear(x1, z1, 0.1) && z1 < LD - 0.4 && z1 > 0.4) say(spots.watch, x1, z1, to(x1, z1, X, Z));
        }
      }
      F.candle(at(X + 0.08, Z + 0.05, 0, F.TOP), k + i);
      return [X, Z];
    };
  // drink, along the wall on the left
  const bar = z => {
    F.counter(at(-5.35, z, -PI / 2), 3.4, k);
    F.casks(at(-6.45, z - 0.75, -PI / 2), 3, k, 2);
    F.casks(at(-6.45, z + 0.85, -PI / 2), 2, k + 0.2, 2, 'spirit');
    for (let i = 0; i < 6; i++) [F.mug, F.jug, F.beaker, F.mug][floor(q(k, 280 + i) * 4)](at(-5.3 + off(k, 290 + i, 0.12), z - 1.4 + i * 0.52, i, 1.06), k + i * 0.13, true); // prettier-ignore
    F.lantern(at(-5.2, z + 0.2, 0, 2.7));
    for (const e of [-0.7, 0.8]) say(spots.serve, -5.85, z + e, -PI / 2);
    for (const e of [-1.2, -0.3, 0.7, 1.35]) say(spots.drink, -4.72, z + e, PI / 2);
  };
  const musicians = (x, z) => {
      H.rug(at(x, z, 0.1), k, 2.4, 1.6, dyes);
      for (const [i, act] of ['guitar-playing', 'drumming', 'singing'].entries())
        say(spots.play, x - 0.8 + i * 0.8, z + 0.25 * (i % 2), to(x, z, x - 2.2, z - 2.2), { act });
    },
    dancers = (x, z, n = 6) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + q(k, 300),
          [X, Z] = [x + 1.15 * sin(a), z + 1.05 * cos(a)];
        say(spots.dance, X, Z, a + (i % 2 ? PI / 2 : 0));
      }
    },
    cloths = n => {
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        H.hanging(at(-6 + 12 * u + off(k, 310 + i, 0.4), LD - 0.06, 0, 0.1 + off(k, 320 + i, 0.08)), k + i * 0.3, 1.1 + 0.5 * q(k, 330 + i), 1.3, [dyes[i % 3], dyes[(i + 1) % 3], dyes[(i + 2) % 3]]); // prettier-ignore
      }
    };
  if (sort === 'dice') {
    bar(3.6 + off(k, 90, 0.5));
    table('round', -1.7, 5, 1.5, 1, { dice: true });
    table('round', 2, 8.2, 1.35, 2, { dice: true });
    table('round', 2.1, 4.9, 1.2, 3, { dice: true });
    table('cask', 5.6, 8.6, 0.9, 4);
    musicians(5.2, 5.6);
    F.settle(at(-3.1, 9.2), 1.6, k);
    say(spots.sit, -3.4, 9.15, 0, { seat: [F.SEAT, 0.19], high: 0.6 });
    say(spots.sit, -2.8, 9.15, 0, { seat: [F.SEAT, 0.19], high: 0.6 });
    H.rug(at(-1.7, 5), k + 0.3, 3, 2.6, dyes);
    // the box that everything goes into in the end, and somebody who sits on it
    F.chest(at(-6.3, 8.9, -PI / 2), k);
    say(spots.sit, -6.25, 8.9, -PI / 2, { seat: [0.57, 0.2], high: 0.6, box: true });
    cloths(4);
  } else if (sort === 'feast') {
    bar(6.2 + off(k, 90, 0.5));
    table('trestle', 1.4, 8.7, 3.4, 1);
    table('trestle', 5.4, 8.5, 2.2, 2);
    table('round', -1.9, 8.4, 1.1, 3, { dice: true });
    musicians(5.4, 5.4);
    dancers(0.2, 5, 8);
    cloths(5);
  } else if (sort === 'faith') {
    H.shrine(at(0, LD - 0.45), 'mother', k);
    H.rug(at(0, 7.9), k, 2.6, 1.6, dyes);
    for (const [i, z] of [6.6, 5.0, 2.6].entries())
      for (const e of [-1, 1]) {
        F.bench(at(e * 1.75, z, 0), 2, k + i + e);
        for (const u of [-0.6, 0, 0.6])
          say(spots.sit, e * 1.75 + u, z, PI, { seat: [F.SEAT, 0.14], high: 0.6 });
      }
    say(spots.play, 0.9, 8.3, 0.2, { act: 'singing' });
    F.chest(at(5.9, 8.9, -0.3), k);
    table('square', -5.4, 8.2, 1.1, 4);
    cloths(4);
  } else if (sort === 'goods') {
    for (const [i, [x, z]] of [
      [5.7, 1.3],
      [6, 3.9],
      [5.9, 6.6],
      [3, 9.1],
      [-6, 9],
    ].entries()) {
      H.crates(at(x, z, off(k, 340 + i, 0.5)), k + i * 0.21);
      sack(at(x - 1.1, z + 0.2, i), [14, 11, 9][i % 3]);
    }
    F.casks(at(-0.55, LD - 0.55), 3, k, 2);
    F.casks(at(1.05, LD - 0.55), 2, k + 0.4, 1, 'wine');
    bar(3.4);
    H.scales(at(...table('square', -0.8, 5, 1.4, 1), 0.3, F.TOP));
    table('cask', 2.7, 5.2, 0.9, 2, { dice: true });
  } else {
    table('trestle', 0.2, 5, 4, 1);
    H.desk(at(5.9, 8.4, PI / 2), k);
    F.chest(at(-6.2, 8.6, -PI / 2), k);
    table('round', -4.6, 2, 1, 2);
    cloths(2);
  }
  // for whoever is left over
  for (const [i, [x, z]] of [[-3.3, 1.2], [3.6, 1.1], [5.9, 1.7], [-2.9, 7.1], [4.0, 6.9], [6.2, 9.2], [0.3, 9.3], [-5.6, 7]].entries()) if (clear(x, z, 0.35)) say(spots.stand, x + off(k, 350 + i, 0.2), z, off(k, 360 + i, PI)); // prettier-ignore
  // nobody stands in somebody else, in a table or in the wall: whoever sits comes first
  const taken = [],
    here = { x: 0, y: 0, z: 0, yaw: 0 };
  for (const n of ['sit', 'play', 'serve', 'drink', 'dance', 'watch', 'stand'])
    spots[n] = spots[n].filter(
      p =>
        abs(p.x - cx) < LW / 2 - 0.3 &&
        abs(p.z - Z0 - LD / 2) < LD / 2 - 0.3 &&
        taken.every(o => hypot(o.x - p.x, o.z - p.z) > 0.45) &&
        (p.seat || !within(b.solids, here, p.x, Y + 0.7, p.z)) &&
        taken.push(p),
    );
  const L = [cx + m * 0.3, Y + 2.35, Z0 + 5 + off(k, 95, 0.4)];
  F.wheelLight(put(b, L[0], Y + CROWN - 0.05, L[2], 0.3), k, 0.72, 0.6);
  return {
    W: LW,
    D: LD,
    at: { x: cx, y: Y, z: Z0 + LD / 2 },
    floor: (x, z) => level(z),
    spots,
    // over the middle, by the drink, and the candle in the hallway
    lamps: [
      { at: L, c: [2.5, 1.35, 0.55], r: 4.4, flicker: 0.05 },
      {
        at: [cx - m * 5, Y + 2.2, Z0 + (sort === 'dice' ? 3.7 : 6.2)],
        c: [1.7, 0.85, 0.32],
        r: 2.9,
        flicker: 0.07,
      },
      { at: [-0.3, Y + 1.55, S1 + 0.7], c: [1.0, 0.48, 0.16], r: 2.2, flicker: 0.1 },
    ],
    stairs: [S0, S1, Z0],
  };
}

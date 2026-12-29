// Buildings one walks into from the street, without a door to load behind: a tavern, a smithy, a stable. Each is a shell of walls, floor and roof that is always
// there, and a fitting-out (furniture.js) that is only made when somebody comes near. Both are built with a Mason, front to -z, y 0 at the street.
// PLACES[kind] = { W, D, shell(b, o), fit(b, o), plan(o) }. o: { gable: pitched roofs or flat ones, k: which of its kind, cloth: a dye, has: what the smith has on the rack ... }
// plan() says what others need to know, all in the building's own frame:
//   door   [[x, z], ...] the way in from the street, a point at a time
//   hall   { c: [x, y, z], h: [half sizes], dark: 0..1, mouth: [x, y, z] where daylight comes in } the inside, for the light (lightHall) and for the walker
//   lamps  [[x, y, z, how strong]] fires and candles, the strongest first
//   spots  { name: [{ x, z, yaw, ... }] } where people sit, stand and work
import { STONE, DAUB, WOOD, IRON, OLD, THATCH, windowOf } from './homes.js';
import { hash } from './random.js';
import * as F from './furniture.js';
import { sign } from './oldways.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  { put, stick, drum, rag } = F,
  { PI, atan2 } = Math,
  to = (x, z, X, Z) => atan2(x - X, z - Z), // the yaw of somebody at x, z who looks at X, Z
  q = (k, i) => hash(Math.floor(k * 7919) + i, i, 1961);

// ------------------------------------------------------------------ walls with holes in them
// A wall along x from x0 to x1 at z, th thick, from y0 to y1, with openings [{ x, w, y0, y1 }].
export function wall(b, x0, x1, z, th, y0, y1, holes, o, turned) {
  const box = (a, c, l, h) => {
    if (c - a < 0.02 || h - l < 0.02) return;
    if (turned) b.box(z - th / 2, z + th / 2, l, h, a, c, o);
    else b.box(a, c, l, h, z - th / 2, z + th / 2, o);
  };
  let x = x0;
  for (const h of [...holes].sort((a, b) => a.x - b.x)) {
    const a = h.x - h.w / 2,
      c = h.x + h.w / 2;
    box(x, a, y0, y1);
    box(a, c, y0, h.y0);
    box(a, c, h.y1, y1);
    x = c;
  }
  box(x, x1, y0, y1);
}
// An unglazed window with two shutters as shops had them: the upper one hooked up as a little roof, the lower let down as a board to put things on.
export function hatch(b, x, z, wide, y0, y1, k) {
  const half = (y1 - y0) / 2;
  b.block(x, y0 - 0.06, z - 0.2, wide + 0.2, 0.07, 0.5, { ...w, seed: q(k, 1) });
  b.block(x, y1 - 0.02, z - 0.2 - half * 0.45, wide + 0.1, 0.045, half, {
    ...w,
    pitch: -0.42,
    seed: q(k, 2),
  });
  b.block(x, y0 - 0.05, z - 0.2 - half * 0.5, wide + 0.06, 0.045, half, { ...w, seed: q(k, 3) });
  for (const e of [-1, 1]) {
    stick(
      b,
      [x + e * wide * 0.45, y0 - 0.5, z - 0.17],
      [x + e * wide * 0.45, y0 - 0.06, z - half * 0.8 - 0.2],
      0.018,
    );
    b.block(x + e * (wide / 2 + 0.05), y0 - 0.06, z, 0.11, y1 - y0 + 0.15, 0.34, { ...w, seed: q(k, 5 + e) });
  }
}
export function frame(b, x, z, wide, y1, k) {
  for (const e of [-1, 1])
    b.block(x + e * (wide / 2 + 0.07), 0, z, 0.16, y1 + 0.05, 0.42, { ...w, seed: q(k, 9 + e) });
  b.block(x, y1, z, wide + 0.5, 0.2, 0.44, { ...w, seed: q(k, 11) });
}
// A pitched roof over W by D, from height y, thick with straw, and its gable ends.
export function pitched(b, W, D, y, rise, k, mat = DAUB, cover = THATCH) {
  const over = 0.5,
    th = 0.34,
    s = rise / (D / 2);
  for (const e of [-1, 1]) {
    const z0 = e * (D / 2 + over),
      y0 = y - over * s,
      x = W / 2 + 0.35;
    const A = [[-x, y0, z0], [x, y0, z0], [x, y + rise, 0], [-x, y + rise, 0]]; // prettier-ignore
    b.hex([...A, ...A.map(p => [p[0], p[1] + th, p[2]])], { mat: cover, seed: q(k, 20) });
    const X = e * (W / 2 - 0.12),
      G = [[X - 0.12, y, -D / 2], [X + 0.12, y, -D / 2], [X + 0.12, y, D / 2], [X - 0.12, y, D / 2]]; // prettier-ignore
    b.hex([...G, ...G.map(([a, , c]) => [a, y + rise, c * 0.02])], { mat, seed: q(k, 21), ...no, big: true });
  }
  b.block(0, y + rise + th - 0.12, 0, W + 0.8, 0.18, 0.36, {
    mat: cover === THATCH ? 6 : cover,
    ...no,
    big: true,
  });
}

// The same where it seldom rains: beams, a flat roof of earth, and a low wall round it.
export function flat(b, W, D, y, k, mat = DAUB) {
  b.block(0, y, 0, W + 0.2, 0.24, D + 0.3, { mat, seed: q(k, 40) });
  for (const e of [-1, 1]) {
    b.block(0, y + 0.22, e * (D / 2), W + 0.2, 0.42 + 0.1 * q(k, 41 + e), 0.3, { mat, ...no, big: true, seed: q(k, 43 + e) }); // prettier-ignore
    b.block(e * (W / 2), y + 0.22, 0, 0.3, 0.4 + 0.1 * q(k, 45 + e), D, { mat, ...no, big: true, seed: q(k, 47 + e) }); // prettier-ignore
  }
  for (let i = 0; i < Math.round(W / 1.3); i++)
    b.block(-W / 2 + 0.7 + 1.3 * i + 0.3 * (q(k, 50 + i) - 0.5), y - 0.16, -D / 2 - 0.3, 0.13, 0.14, 0.7, { ...w, seed: q(k, 70 + i) }); // prettier-ignore
}

// ------------------------------------------------------------------ the tavern: one big room below, beds for guests above
const TAVERN = { W: 14, D: 9, H: 3.25, door: -1.6 };
export const WAY = 0.98; // how wide a doorway is that was broken through later
// The ways the tables stand: one table of each is for the dice.
const TABLES = [
  [
    { kind: 'trestle', x: -0.3, z: 2.65, L: 3.1, yaw: 0 },
    { kind: 'round', x: -4.0, z: -2.35, L: 1.1, yaw: 0.2, dice: true },
    { kind: 'round', x: 1.6, z: -2.5, L: 1.0, yaw: 0.9 },
    { kind: 'cask', x: 4.6, z: -3.05, L: 0.9, yaw: 0.1 },
  ],
  [
    { kind: 'trestle', x: 2.3, z: -2.65, L: 2.6, yaw: 0.05 },
    { kind: 'round', x: -1.2, z: 2.75, L: 1.1, yaw: 0.6, dice: true },
    { kind: 'round', x: 1.7, z: 2.6, L: 0.95, yaw: 0.2 },
    { kind: 'cask', x: -4.7, z: -2.9, L: 0.9, yaw: 0.5 },
  ],
  [
    { kind: 'trestle', x: -4.5, z: -2.6, L: 2.1, yaw: 1.5 },
    { kind: 'round', x: 1.8, z: -2.6, L: 1.15, yaw: 0.4, dice: true },
    { kind: 'trestle', x: 0.2, z: 2.75, L: 2.4, yaw: -0.06 },
    { kind: 'cask', x: 4.6, z: -3.05, L: 0.9, yaw: 0.8 },
  ],
];
// The same room as different people built it: floors: 1 or 2, tables: which way they stand, walls and above: what it is made of (as a block's), roof: of
// straw (nothing said) or of boards (WOOD), open: doorways through its walls into whatever was built on later: [{ side: 'left', 'right' or 'back', at }] (annex.js).
export const taproom = ({
  floors = 2,
  tables = 0,
  walls = { mat: OLD, course: 0.42 },
  above = { mat: DAUB },
  roof,
  open = [],
} = {}) => ({
  // prettier-ignore
  ...TAVERN,
  pipe: [-6.05, floors > 1 ? 10.4 : 7.4, 1.2],
  plan() {
    const { W, D, H, door } = TAVERN,
      sit = [],
      dice = [];
    TABLES[tables].forEach((t, n) => {
      const c = Math.cos(t.yaw),
        s = Math.sin(t.yaw);
      F.seats(t.kind, t.L).forEach(([x, z, a], i) => {
        const o = {
          x: t.x + x * c + z * s,
          z: t.z - x * s + z * c,
          yaw: a + t.yaw,
          table: n,
          i,
          seat: [F.SEAT, 0.14],
        }; // on the middle of it: see seat.js
        (t.dice ? dice : sit).push(o);
      });
    });
    // free floor, the warmest first: for whoever has found no stool
    const floor = [];
    for (let x = -5.5; x < 3; x += 0.95)
      for (let z = -3.7; z < 4; z += 0.85) {
        const clear = (X, Z, r) => Math.hypot(x - X, z - Z) > r;
        if (x < -4 && z > -1 && z < 3.4) continue; // the settles, and what is between them and the fire
        if (Math.abs(x - door) < 0.75 && z < -1.5) continue;
        if (![-2.75, 2.5].every(X => clear(X, 0.1, 0.5))) continue;
        if (TABLES[tables].some(t => {
          const c = Math.cos(t.yaw), s = Math.sin(t.yaw), u = (x - t.x) * c - (z - t.z) * s, v = (x - t.x) * s + (z - t.z) * c; // prettier-ignore
          return t.kind === 'trestle' ? Math.abs(u) < t.L / 2 + 0.35 && Math.abs(v) < 1.05 : Math.hypot(u, v) < t.L / 2 + 0.7; // prettier-ignore
        })) continue; // prettier-ignore
        floor.push({ x, z, yaw: Math.atan2(x + 5.6, z - 1.2) });
      }
    floor.sort((a, b) => Math.hypot(a.x + 5.6, a.z - 1.2) - Math.hypot(b.x + 5.6, b.z - 1.2));
    const hearth = [];
    for (const [x, z] of [[-5.2, -0.48], [-4.55, -0.48], [-5.2, 2.93], [-4.55, 2.93]]) hearth.push({ x, z, yaw: z < 1 ? PI : 0, seat: [F.SEAT, 0.19] }); // prettier-ignore
    return {
      W,
      D,
      door: [[door, -D / 2 - 1.6], [door, -D / 2 - 0.2], [door, -D / 2 + 1.1], [door + 0.3, 0.35]], // prettier-ignore
      hall: { c: [0, H / 2, 0], h: [W / 2 - 0.12, H / 2 + 0.05, D / 2 - 0.12], dark: 0.93, mouth: [door, 1.4, -D / 2 + 0.2] }, // prettier-ignore
      lamps: [[-6.1, 0.75, 1.2, 1.15], [-0.3, 2.45, 0.6, 0.8], [4.9, 1.7, 0.6, 0.42], [-4, 1.05, -2.35, 0.34]], // prettier-ignore
      spots: {
        dice,
        sit,
        hearth,
        floor,
        bar: [-1.3, -0.35, 0.6].map(z => ({ x: 3.55, z: z + 0.4, yaw: -PI / 2 })),
        keeper: [{ x: 5.15, z: 0.3, yaw: PI / 2 }, { x: 5.3, z: 1.4, yaw: -PI / 2 }, { x: 5.2, z: -0.9, yaw: PI / 2 }], // prettier-ignore
        server: [{ x: 3.2, z: 1.9, yaw: -2.4 }, { x: -2.4, z: 1.5, yaw: -2.6 }, { x: -2.6, z: -1.2, yaw: 0.8 }, { x: 0.6, z: -1.3, yaw: 0.1 }], // prettier-ignore
        pupil: [
          { x: 1.4, z: 0.4, yaw: 2.2, act: 'sweep' },
          { x: -2.4, z: 1.5, yaw: -2.6, act: 'interact' },
          { x: 0.6, z: -1.3, yaw: 0.1, act: 'interact' },
        ],
        brawl: [
          { x: -0.6, z: -0.5 },
          { x: 0.9, z: 0.1 },
        ],
        bench: [
          { x: 2.2, z: -D / 2 - 0.95, yaw: 0, seat: [F.SEAT, 0.14] },
          { x: 3.0, z: -D / 2 - 0.95, yaw: 0, seat: [F.SEAT, 0.14] },
        ],
      },
    };
  },
  // up: how far its floor lies above the ground before it, where the hill behind is higher than the yard: the bench stays down there, and steps lead to the door;
  // foot: what it stands on
  shell(b, { gable = true, k = 0.3, cloth = 3, up = 0, foot = { mat: OLD, course: 0.5 } } = {}) {
    const { W, D, H, door } = TAVERN,
      th = 0.34,
      stone = { ...walls, seed: q(k, 1) },
      holes = [{ x: door, w: 1.35, y0: 0, y1: 2.2 }, { x: -4.9, w: 1.7, y0: 1.05, y1: 2.05 }, { x: 3.4, w: 2.1, y0: 1.05, y1: 2.05 }]; // prettier-ignore
    // a bush on a pole over the door: there is ale. And a bench in the sun.
    const bush = () => {
      stick(b, [door + 1.05, 2.75, -D / 2], [door + 1.05, 3.0, -D / 2 - 1.7], 0.035);
      for (let i = 0; i < 9; i++) stick(b, [door + 1.05, 2.95, -D / 2 - 1.55], [door + 1.05 + 0.4 * (q(k, 80 + i) - 0.5), 2.45 + 0.75 * q(k, 90 + i), -D / 2 - 1.55 + 0.4 * (q(k, 100 + i) - 0.5)], 0.035, rag(2)); // prettier-ignore
      F.bench(put(b, 2.6, -up, -D / 2 - 0.95), 1.9, k);
    };
    const way = side => open.filter(o => o.side === side).map(o => ({ x: o.at, w: WAY, y0: 0, y1: 2 })),
      ends = [way('left'), way('right')];
    b.block(0, -1.5, 0, W + 0.1, 1.53, D + 0.1, { ...foot, seed: q(k, 2) });
    for (let y = 0, i = 1; y > 0.12 - up; i++) {
      y -= 0.16;
      b.block(door + 0.05 * (q(k, 20 + i) - 0.5), y - 0.6, -D / 2 - 0.3 * i + 0.1, 1.45 + 0.25 * i, 0.6, 0.5, { mat: STONE, ...no, seed: q(k, 24 + i) }); // prettier-ignore
    }
    b.block(0, 0.02, 0, W - 0.5, 0.03, D - 0.5, { ...w, seed: q(k, 3) }); // floor boards
    wall(b, -W / 2, W / 2, -D / 2 + th / 2, th, 0, H, holes, stone);
    wall(b, -W / 2, W / 2, D / 2 - th / 2, th, 0, H, way('back'), stone);
    for (const e of [-1, 1])
      wall(b, -D / 2 + th, D / 2 - th, e * (W / 2 - th / 2), th, 0, H, ends[(e + 1) / 2], stone, true);
    // limewashed inside, a long time ago
    const lime = { mat: DAUB, ...no, seed: q(k, 5) };
    wall(b, -W / 2 + th, W / 2 - th, -D / 2 + th + 0.02, 0.05, 0, H, holes, lime);
    wall(b, -W / 2 + th, W / 2 - th, D / 2 - th - 0.02, 0.05, 0, H, way('back'), { ...lime, seed: q(k, 6) });
    for (const e of [-1, 1]) wall(b, -D / 2 + th, D / 2 - th, e * (W / 2 - th - 0.02), 0.05, 0, H, ends[(e + 1) / 2], { ...lime, seed: q(k, 7 + e) }, true); // prettier-ignore
    for (let i = 0; i < 6; i++) {
      const x = -W / 2 + 0.55 + (i * (W - 1.1)) / 5;
      b.block(x, 0, D / 2 - th - 0.06, 0.17, H, 0.1, {
        ...w,
        seed: q(k, 14 + i),
        roll: 0.02 * (q(k, 8 + i) - 0.5),
      });
    }
    wall(b, -W / 2 + 0.35, W / 2 - 0.35, D / 2 - th - 0.06, 0.08, 0.95, 1.08, way('back').map(h => ({ ...h, y1: 1.08 })), { ...w, seed: q(k, 13) }); // prettier-ignore
    frame(b, door, -D / 2 + th / 2, 1.35, 2.2, k);
    for (const h of holes.slice(1)) hatch(b, h.x, -D / 2 + th / 2, h.w, h.y0, h.y1, k + h.x);
    // the door stands open, against the wall inside
    b.block(door - 0.72, 0.05, -D / 2 + 1.0, 0.06, 2.1, 1.25, { mat: WOOD, seed: q(k, 12) });
    // beams across, two posts under the long one, and the floor above
    for (let i = 0; i < 9; i++) b.block(-W / 2 + ((i + 0.5) * W) / 9, H - 0.2, 0, 0.2, 0.22, D - 0.4, { ...w, seed: q(k, 30 + i) }); // prettier-ignore
    b.block(0, H - 0.42, 0.1, W - 0.5, 0.24, 0.26, { ...w, seed: q(k, 40) });
    for (const x of [-2.75, 2.5]) {
      b.block(x, 0, 0.1, 0.24, H - 0.4, 0.24, { mat: WOOD, seed: q(k, 41 + x) });
      for (const e of [-1, 1]) stick(b, [x, H - 1.05, 0.1], [x + e * 0.6, H - 0.35, 0.1], 0.06);
    }
    b.block(0, H, 0, W, 0.14, D, { mat: WOOD, seed: q(k, 42) });
    if (floors < 2) {
      if (gable) {
        pitched(b, W, D, H + 0.14, 3.3, k, walls.mat === WOOD ? WOOD : DAUB, roof);
        b.block(-W / 2 + 0.95, H, 1.2, 1.1, 4.3, 0.9, { mat: STONE, ...no, big: true });
      } else {
        flat(b, W, D, H + 0.14, k, walls.mat);
        b.block(-W / 2 + 0.95, H, 1.2, 1, 1.9, 0.9, { mat: STONE, ...no, big: true });
      }
      bush();
      return;
    }
    // upstairs: timber and daub, standing out a little over the street
    const y = H + 0.14,
      h = 2.6,
      z = -0.3,
      d = D + 0.5,
      f = z - d / 2;
    b.block(0, y, z, W + 0.1, h, d, { ...above, seed: q(k, 43) });
    for (const u of [0, h - 0.18])
      b.block(0, y + u, z, W + 0.26, 0.2, d + 0.18, { ...w, seed: q(k, 44 + u) });
    for (let i = 0; i <= 7; i++) {
      const x = -W / 2 + (i * W) / 7;
      b.block(x, y, f, 0.18, h, 0.14, { ...w, seed: q(k, 50 + i) });
      if (i < 7 && i % 2 === 0) stick(b, [x + 0.15, y + 0.2, f], [x + W / 7 - 0.15, y + h - 0.2, f], 0.07);
    }
    for (const i of [1, 3, 5]) {
      const x = -W / 2 + ((i + 0.5) * W) / 7;
      b.block(x, y + 0.95, f - 0.01, 0.75, 0.95, 0.12, { ...windowOf(q(k, 58), 0.8, i / 7), ...no });
      for (const e of [-1, 1])
        b.block(x + e * 0.6, y + 0.9, f - 0.05, 0.42, 1.05, 0.05, { ...w, seed: q(k, 60 + i + e) });
      b.block(x, y + 0.86, f - 0.1, 0.95, 0.09, 0.26, w);
    }
    if (gable) {
      pitched(b, W, D + 0.4, y + h, 3.4, k, above.mat, roof);
      b.block(-W / 2 + 0.95, y + h, 1.2, 1.1, 4.6, 0.9, { mat: STONE, ...no, big: true });
    } else {
      for (const [x, zz, a, c] of [[0, f + 0.15, W, 0.3], [0, z + d / 2 - 0.15, W, 0.3], [-W / 2 + 0.15, z, 0.3, d], [W / 2 - 0.15, z, 0.3, d]]) b.block(x, y + h, zz, a, 0.65, c, { mat: OLD, ...no, big: true, seed: q(k, 70) }); // prettier-ignore
      b.block(-W / 2 + 0.95, y + h, 1.2, 1, 1.9, 0.9, { mat: STONE, ...no, big: true });
      for (const x of [0.6, 4.6]) for (const e of [-1, 1]) b.block(x, y + h, e * 1.8, 0.11, 2.2, 0.11, w); // prettier-ignore
      b.block(2.6, y + h + 2.2, 0, 4.7, 0.07, 4.3, { ...rag(cloth), roll: 0.03 });
    }
    bush();
  },
  fit(b, { k = 0.3, lit = true, beer = 1 } = {}) {
    const { D, H, W } = TAVERN,
      at = (x, z, yaw = 0, y = 0.05) => put(b, x, y, z, yaw);
    F.fireplace(at(-W / 2 + 0.85, 1.2, -PI / 2), k, { W: 2.3, H: H - 0.08, lit });
    F.settle(at(-4.88, -0.5, PI), 1.5, k + 0.1);
    F.settle(at(-4.88, 2.95), 1.5, k + 0.2);
    TABLES[tables].forEach((t, n) => {
      F.table(at(t.x, t.z, t.yaw), t.kind, { L: t.L, k: k + n * 0.17 });
      const c = Math.cos(t.yaw),
        s = Math.sin(t.yaw),
        S = F.seats(t.kind, t.L),
        turn = (x, z) => [t.x + x * c + z * s, t.z - x * s + z * c];
      if (t.kind === 'trestle')
        for (const e of [-1, 1]) F.bench(at(...turn(0, e * 0.64), t.yaw), t.L - 0.1, k + n + e * 0.2);
      S.forEach(([x, z, a], i) => {
        if (t.kind !== 'trestle')
          F.stool(at(...turn(x, z), a + t.yaw + 0.3 * q(k, i)), k + n * 0.3 + i * 0.07);
        const r = t.kind === 'trestle' ? 0.52 : 0.55,
          x1 = t.kind === 'trestle' ? x : x * r,
          z1 = z * (t.kind === 'trestle' ? 0.38 : r);
        if (!t.dice) F.setting(at(...turn(x1, z1), a + t.yaw, 0.05 + F.TOP), k + n * 0.21 + i * 0.13);
        else F.mug(at(...turn(x * 0.62, z * 0.62), a, 0.05 + F.TOP), k + i * 0.3, true);
      });
      if (t.dice) F.dice(at(t.x, t.z, 0, 0.05 + F.TOP), k);
      if (t.kind !== 'cask') F.candle(at(t.x + 0.06, t.z - 0.05, 0, 0.05 + F.TOP), k + n);
      if (t.kind === 'trestle') {
        F.jug(at(...turn(-0.5, 0), 0, 0.05 + F.TOP), k);
        F.loaf(at(...turn(0.62, 0.02), 0.4, 0.05 + F.TOP), k);
      }
    });
    F.counter(at(4.25, 0.35, PI / 2), 3.6, k);
    for (let i = 0; i < 7; i++) [F.mug, F.jug, F.mug, F.beaker][Math.floor(q(k, 110 + i) * 4)](at(4.15 + 0.2 * q(k, 120 + i), -1.2 + i * 0.5, i, 1.11), k + i * 0.11, true); // prettier-ignore
    F.candle(at(4.3, 1.95, 0, 1.11), k + 0.4);
    F.casks(at(W / 2 - 0.85, 0.7, PI / 2), Math.max(1, Math.round(4 * beer)), k, 2);
    F.shelf(at(W / 2 - 0.47, -1.6, PI / 2, 1.5), 1.6, k);
    F.shelf(at(W / 2 - 0.47, -1.6, PI / 2, 1.95), 1.6, k + 0.5);
    F.dresser(at(5.4, D / 2 - 0.65), k, 1.5);
    const free = (side, x) => !open.some(o => o.side === side && Math.abs(o.at - x) < 1.3);
    F.pegs(at(free('back', -3.6) ? -3.6 : -5.2, D / 2 - 0.36), 1.4, k);
    if (free('back', 2.4)) F.pegs(at(2.4, D / 2 - 0.36), 1.1, k + 0.3);
    if (free('right', -3)) {
      F.bucket(at(6.3, -3.6));
      F.sack(at(6.2, -2.7, 0.5));
    }
    F.wheelLight(at(-0.3, 0.6, 0.3, H - 0.4), k, 0.55, 0.55);
    // hams, herbs and a string of onions over the hearth, where it can all be watched
    for (let i = 0; i < 6; i++) {
      const o = at(-6.0 + 0.35 * (i % 2), -0.9 + i * 0.62, i, H - 0.25);
      stick(o, [0, 0, 0], [0, -0.2, 0], 0.006);
      if (i % 3 === 0) drum(o, [0, -0.62, 0], [0, -0.2, 0], 0.09, { ...rag(11), thin: 0.45 });
      else if (i % 3 === 1) o.block(0, -0.55, 0, 0.1, 0.36, 0.1, { ...rag(2), tx: 0.3, tz: 0.3 });
      else for (let j = 0; j < 4; j++) o.block(0.03 * (j % 2 ? 1 : -1), -0.32 - j * 0.09, 0, 0.09, 0.08, 0.09, { mat: 6, ...no, tx: 0.7, tz: 0.7 }); // prettier-ignore
    }
  },
});
export const tavern = taproom();

// ------------------------------------------------------------------ the smithy: open to the street, dark enough inside to judge the colour of the iron
const SMITHY = { W: 16, D: 8.4, H: 3.1, in: 10 }; // the roofed part is on -x; the yard beside it on +x
const FORGE = { x: -4.4, z: 2.6 },
  ANVIL = { x: -3.3, z: 0.35 };
export const smithy = {
  ...SMITHY,
  plan() {
    const { W, D, H, in: L } = SMITHY,
      x = -W / 2 + L / 2,
      f = -D / 2;
    return {
      W,
      D,
      door: [[x + 1.4, f - 1.4], [x + 1.4, f + 1.2], [x + 1.2, -0.6]], // prettier-ignore
      hall: {
        c: [x, 1.55, 0.15],
        h: [L / 2 - 0.12, 1.75, D / 2 - 0.25],
        dark: 0.85,
        mouth: [x + 0.6, 1.6, f + 0.3],
      },
      lamps: [
        [FORGE.x, 1.25, FORGE.z - 0.35, 1.25],
        [x + 3.6, 1.9, 2.9, 0.3],
      ],
      spots: {
        smith: [
          { x: ANVIL.x + 0.02, z: ANVIL.z + 0.55, yaw: 0, act: 'smith', high: 0.77 },
          { x: FORGE.x + 0.1, z: FORGE.z - 1.0, yaw: PI, act: 'interact' },
          { x: 1.0, z: -3.0, yaw: 0.2, act: 'idle-foldarms' },
        ],
        striker: [
          { x: FORGE.x + 2.62, z: FORGE.z + 0.12, yaw: PI / 2, act: 'bellows', high: 1.1 },
          { x: 0.45, z: 0.75, yaw: PI / 2, act: 'fixing-kneeling' },
        ],
        // whoever learns there: the broom, and near enough to see how it is done
        pupil: [
          { x: -1.5, z: -2.2, yaw: 0.6, act: 'sweep' },
          { x: -2.0, z: 1.5, yaw: 0.9, act: 'idle-listening' },
          { x: -0.4, z: 1.9, yaw: PI, act: 'fixing-kneeling' },
        ],
        look: [{ x: 4.4, z: -1.35, yaw: PI }, { x: 0.2, z: -5.3, yaw: PI }], // prettier-ignore
      },
    };
  },
  shell(b, { gable = true, k = 0.6 } = {}) {
    const { W, D, H, in: L } = SMITHY,
      x0 = -W / 2,
      x1 = x0 + L,
      x = (x0 + x1) / 2,
      f = -D / 2,
      th = 0.36,
      stone = { mat: STONE, seed: q(k, 1) },
      Q = put(b, x, 0, 0);
    sign(put(b, x1 - 0.35, 0, f), 'hammer', 2.6, Math.floor(k * 99));
    b.block(0, -1.5, 0, W, 1.52, D, { mat: 8, seed: 0.4 });
    wall(b, x0, x1, D / 2 - th / 2, th, 0, H, [{ x: x + 2.6, w: 1.2, y0: 1.3, y1: 2.1 }], stone);
    wall(b, f + 0.3, D / 2 - th, x0 + th / 2, th, 0, H, [], stone, true);
    wall(b, f + 0.3, D / 2 - th, x1 - th / 2, th, 0, H, [{ x: 0.6, w: 1.3, y0: 0, y1: 2.15 }], stone, true); // out to the yard
    // open in front: posts, a low wall on one side with the shutter let down as a counter
    for (const p of [x0 + 0.15, x0 + 3.6, x1 - 2.1, x1 - 0.15]) b.block(p, 0, f + 0.2, 0.26, H, 0.26, { mat: WOOD, seed: q(k, 20 + p) }); // prettier-ignore
    b.box(x0 + 0.3, x0 + 3.5, 0, 0.95, f + 0.05, f + 0.35, stone);
    b.block(x0 + 1.9, 0.95, f + 0.1, 3.3, 0.06, 0.6, { ...w, seed: q(k, 30) });
    b.block(x, H - 0.05, f + 0.2, L + 0.2, 0.26, 0.3, { mat: WOOD, seed: q(k, 31) });
    for (let i = 0; i < 6; i++)
      b.block(x0 + ((i + 0.5) * L) / 6, H, 0, 0.16, 0.18, D, { ...w, seed: q(k, 32 + i) });
    b.block(x, H + 0.16, 0, L, 0.06, D, { mat: WOOD, seed: q(k, 39) }); // boards over the beams, black with smoke
    if (gable) pitched(Q, L, D, H + 0.2, 2.6, k, DAUB);
    else {
      b.block(x, H + 0.18, 0, L + 0.3, 0.22, D + 0.4, { mat: DAUB, seed: q(k, 40) });
      for (const e of [-1, 1])
        b.block(x, H + 0.4, e * (D / 2 + 0.05), L + 0.3, 0.4, 0.3, { mat: OLD, ...no, big: true });
    }
    b.block(FORGE.x, H - 0.2, FORGE.z + 0.35, 0.95, 4.4, 0.85, { mat: STONE, seed: q(k, 41) }); // the chimney
    // the yard: a fence on the street side, open at the end nearest the smithy
    for (let i = 0; i <= 5; i++) b.block(x1 + 0.3 + i * 1.06, 0, D / 2 - 0.15, 0.13, 1.5 + 0.15 * q(k, 50 + i), 0.13, { ...w, seed: q(k, 60 + i) }); // prettier-ignore
    for (const y of [0.45, 0.95, 1.35]) b.block(x1 + 2.95, y, D / 2 - 0.15, 5.7, 0.13, 0.05, { ...w, seed: q(k, 70 + y * 3), roll: 0.012 * (y - 0.9) }); // prettier-ignore
    b.solidOnly([[x1, 0, D / 2 - 0.25], [W / 2, 0, D / 2 - 0.25], [W / 2, 0, D / 2], [x1, 0, D / 2], [x1, 1.4, D / 2 - 0.25], [W / 2, 1.4, D / 2 - 0.25], [W / 2, 1.4, D / 2], [x1, 1.4, D / 2]]); // prettier-ignore
  },
  // has: what hangs finished on the rack; iron: bars in store; lit: whether there is a fire
  fit(b, { k = 0.6, lit = true, has = [], iron = 8 } = {}) {
    const { W, D, in: L } = SMITHY,
      x0 = -W / 2,
      x1 = x0 + L,
      at = (x, z, yaw = 0, y = 0.03) => put(b, x, y, z, yaw);
    F.forge(at(FORGE.x, FORGE.z), k, { H: 3.1, lit });
    F.anvil(at(ANVIL.x, ANVIL.z, 0.12), k);
    F.trough(at(-5.7, 0.4, PI / 2), 1.3, k, 0.55, 0.55);
    F.toolwall(at(-0.6, D / 2 - 0.42), 2.2, k);
    F.table(at(0.2, 2.9), 'square', { L: 1.9, W: 0.75, k });
    F.hammer(at(-0.2, 2.85, 1, 0.03 + F.TOP), k);
    F.knife(at(0.4, 2.8, 2, 0.03 + F.TOP), k);
    F.candle(at(0.85, 3.05, 0, 0.03 + F.TOP), k);
    F.grindstone(at(1.1, 0.75, PI / 2), k);
    F.bars(at(-7.0, 2.4), iron, k);
    F.charcoal(at(-7.1, 3.6 - 0.3), k, 0.9);
    F.rack(at(4.4, 0.35, 0), 3.4, has);
    const small = has.slice(14);
    small
      .slice(0, 4)
      .forEach(
        (n, i) =>
          i < 4 && F.WARES[n] && F.WARES.pot && F.jug(at(x0 + 0.9 + i * 0.6, -D / 2 + 0.1, 0, 1.01), k + i),
      );
    // in the yard: what is waiting to be mended
    F.casks(at(x1 + 4.9, 2.9), 1, k, 1, 'oil'); // blades are quenched in it
    for (let i = 0; i < 3; i++)
      drum(
        b,
        [x1 + 3.4 + i * 0.1, 0.45, 3.7],
        [x1 + 3.42 + i * 0.1, 0.47, 3.76],
        0.4,
        { mat: IRON, ...no, thin: 0.98 },
        14,
      ); // hoops
    F.stool(at(x1 + 1.2, 2.6), k);
    F.trough(at(x1 + 4.7, -2.4, 0.1), 1.6, k + 0.2);
    F.bucket(at(-4.95, 1.0));
    stick(b, [x0 + 0.5, 2.55, -1], [x0 + 0.5, 2.55, 1.6], 0.012, { mat: IRON, ...no });
    for (let i = 0; i < 5; i++) F.tongs(at(x0 + 0.5, -0.8 + i * 0.5, PI / 2, 2.52));
    F.lantern(at(x0 + L / 2 + 3.6, 2.9, 0, 2.95));
  },
};

// ------------------------------------------------------------------ the stable: a wide door, stalls along the back, hay under the roof
const STABLE = { W: 16, D: 8.4, H: 2.9, stalls: 5 };
const berth = i => -STABLE.W / 2 + 0.6 + (i + 0.5) * 2.45;
export const stable = {
  ...STABLE,
  plan() {
    const { W, D, H, stalls } = STABLE,
      f = -D / 2;
    return {
      W,
      D,
      door: [[1.2, f - 1.4], [1.2, f + 0.8], [1.2, -1.6]], // prettier-ignore
      hall: {
        c: [0, 1.5, 0],
        h: [W / 2 - 0.12, 1.65, D / 2 - 0.12],
        dark: 0.85,
        mouth: [1.2, 1.6, f + 0.2],
      },
      lamps: [
        [1.2, 2.15, -1.2, 0.5],
        [-4.5, 2.15, -1.2, 0.35],
      ],
      spots: {
        berth: Array.from({ length: stalls }, (_, i) => ({ x: berth(i), z: 2.0, yaw: 0 })),
        ostler: [
          { x: berth(1) + 0.9, z: -0.6, yaw: PI, act: 'shovel-dig' },
          { x: 5.6, z: 0.6, yaw: 2.6, act: 'farm-harvest' },
          { x: 2.9, z: -3.1, yaw: 0.3, act: 'idle-foldarms' },
        ],
      },
    };
  },
  shell(b, { gable = true, k = 0.8 } = {}) {
    const { W, D, H } = STABLE,
      f = -D / 2,
      th = 0.3,
      low = { mat: STONE, seed: q(k, 1) };
    b.block(0, -1.5, 0, W, 1.52, D, { mat: 8, seed: 0.7 });
    const door = { x: 1.2, w: 3.1, y0: 0, y1: 2.45 };
    wall(b, -W / 2, W / 2, f + th / 2, th, 0, 1.2, [{ ...door, y1: 1.2 }], low);
    wall(b, -W / 2, W / 2, f + th / 2, th - 0.12, 1.2, H, [{ ...door, y0: 1.2 }, { x: -4.6, w: 2.4, y0: 1.5, y1: 2.2 }, { x: 5.4, w: 1.6, y0: 1.5, y1: 2.2 }], { mat: WOOD, seed: q(k, 2) }); // prettier-ignore
    wall(b, -W / 2, W / 2, D / 2 - th / 2, th, 0, H, [], low);
    for (const e of [-1, 1]) wall(b, f + th, D / 2 - th, e * (W / 2 - th / 2), th, 0, H, [], low, true);
    frame(b, door.x, f + th / 2, door.w, 2.45, k);
    // two leaves, folded back against the front
    for (const e of [-1, 1]) {
      const x = door.x + e * (door.w / 2 + 0.85);
      b.block(x, 0.06, f - 0.08, 1.45, 2.3, 0.06, { ...w, seed: q(k, 5 + e) });
      stick(b, [x - 0.65, 0.2, f - 0.13], [x + 0.65, 2.2, f - 0.13], 0.045);
      for (const y of [0.35, 1.95]) b.block(x, y, f - 0.13, 1.4, 0.12, 0.04, { ...w, seed: q(k, 8 + y) });
    }
    for (let i = 0; i < 8; i++) b.block(-W / 2 + ((i + 0.5) * W) / 8, H - 0.1, 0, 0.18, 0.2, D - 0.3, { ...w, seed: q(k, 10 + i) }); // prettier-ignore
    for (const x of [-4.7, -0.4, 4.6]) b.block(x, 0, -0.1, 0.2, H, 0.2, { mat: WOOD, seed: q(k, 20 + x) });
    // the loft, where the hay is, with a hole to throw it down through and a ladder
    const [hx, hz] = [6.3, -0.9],
      board = i => ({ mat: WOOD, seed: q(k, 30 + i) });
    b.box(-W / 2, hx - 0.6, H + 0.08, H + 0.14, -D / 2, D / 2, board(0));
    b.box(hx + 0.6, W / 2, H + 0.08, H + 0.14, -D / 2, D / 2, board(1));
    b.box(hx - 0.6, hx + 0.6, H + 0.08, H + 0.14, -D / 2, hz - 0.55, board(2));
    b.box(hx - 0.6, hx + 0.6, H + 0.08, H + 0.14, hz + 0.55, D / 2, board(3));
    for (const e of [-1, 1])
      stick(b, [hx + e * 0.22, 0.02, hz - 0.5], [hx + e * 0.22, H + 0.5, hz + 0.35], 0.035);
    for (let i = 0; i < 9; i++) {
      const u = (i + 0.7) / 9.5,
        y = u * (H + 0.45),
        z = hz - 0.5 + 0.85 * u;
      stick(b, [hx - 0.22, y, z], [hx + 0.22, y + 0.03 * (q(k, 33 + i) - 0.5), z], 0.02);
    }
    b.block(hx, H + 0.6, hz, 1.9, 0.5, 1.8, { mat: 6, ...no, big: true, tx: 0.7, tz: 0.7 });
    if (gable) pitched(b, W, D, H + 0.14, 3, k, WOOD);
    else {
      b.block(0, H + 0.1, 0, W + 0.2, 0.22, D + 0.3, { mat: DAUB, seed: q(k, 40) });
      for (const e of [-1, 1])
        b.block(0, H + 0.32, e * (D / 2), W + 0.2, 0.4, 0.3, { mat: DAUB, ...no, big: true });
    }
  },
  fit(b, { k = 0.8, hay = 1 } = {}) {
    const { W, D, H, stalls } = STABLE,
      at = (x, z, yaw = 0, y = 0.03) => put(b, x, y, z, yaw);
    for (let i = 0; i < stalls; i++) {
      F.manger(at(berth(i), D / 2 - 0.62), 2.1, k + i * 0.1, hay * (0.6 + 0.5 * q(k, i)));
      F.straw(at(berth(i), 1.9), 2, 2.4, k + i * 0.13);
      F.stall(at(berth(i) + 1.225, 2.2), 2.9, k + i * 0.07);
    }
    F.hayheap(at(6.4, 2.6), k, 1.5, 0.5 + 1.2 * hay);
    F.trough(at(-6.6, -2.9, 0), 2, k);
    F.bucket(at(-5.1, -3.0));
    F.pegs(at(-2.2, -D / 2 + 0.42, PI), 1.8, k);
    F.sack(at(4.0, -3.5, 0.3));
    F.sack(at(4.6, -3.4, 1.1));
    F.fork(at(3.45, -3.6, 0.5));
    F.stool(at(3.5, -2.9), k);
    F.chest(at(6.7, -3.4), k);
    for (const x of [1.2, -4.5]) F.lantern(at(x, -1.2, 0, H - 0.12));
  },
};

export const PLACES = { tavern, smithy, stable };
// ------------------------------------------------------------------ the light inside
const world = (d, [x, y, z]) => {
  const c = Math.cos(d.yaw),
    s = Math.sin(d.yaw);
  return [d.x + x * c + z * s, d.y + y, d.z - x * s + z * c];
};
// Says that somebody can see into a house: at = { d: { x, y, z, yaw } where it stands, plan, lamps: how strong each of plan.lamps burns, day: how much daylight the door
// lets in }, or nothing when there is no more to see. key: whoever asks. The graphics card knows of one inside at a time, the nearest of all that were asked for.
export function lightHall(stage, key, at) {
  let main = stage;
  while (!Object.hasOwn(main, 'U')) main = Object.getPrototypeOf(main); // parts of a stage share the light of the whole
  if (!main.halls) {
    if (!at) return;
    main.halls = new Map();
    main.before.push(() => shine(main));
  }
  if (at) main.halls.set(key, at);
  else main.halls.delete(key);
}
function shine({ U, eye, halls }) {
  let best = null,
    least = 90;
  for (const h of halls.values()) {
    const far = Math.hypot(h.d.x - eye.x, h.d.y - eye.y, h.d.z - eye.z);
    if (far < least) {
      least = far;
      best = h;
    }
  }
  if (!best) return void (U.uHallC.value.w = 0);
  const { d, plan, lamps = [1, 1, 1, 1], day = 1 } = best,
    t = U.uTime.value,
    set = (v, [x, y, z], w) => v.set(x - eye.x, y - eye.y, z - eye.z, w);
  set(U.uHallC.value, world(d, plan.hall.c), plan.hall.dark);
  U.uHallH.value.set(...plan.hall.h, d.yaw);
  set(U.uHallD.value, world(d, plan.hall.mouth), day);
  U.uHallL.value.forEach((v, i) => {
    const l = plan.lamps[i];
    if (!l) return void v.set(0, 0, 0, 0);
    const flick =
      1 + 0.07 * Math.sin(t * 9.1 + i * 2) + 0.06 * Math.sin(t * 14.3 + i * 5) * Math.sin(t * 3.7 + i);
    set(v, world(d, l), l[3] * (lamps[i] ?? 1) * flick);
  });
}

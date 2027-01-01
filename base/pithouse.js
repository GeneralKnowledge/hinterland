// A fighting pit: a tall timber house in a town where two people box with bare fists and everybody who can get in shouts at them. From inside to outside: the ring
// (ropes on four posts, sand), a gap where only seconds and buckets have any business, a barrier of planks, and behind it the crowd on its feet. Above that a
// balcony all the way round, and above that another, where there are cushions, and from where the fight can be seen and the floor cannot be smelt.
// front: as the houses of hall.js are: shell(b, { gable, k, cloth }), plan(). Built with a Mason, front to -z, y 0 at the street.
// inside(b, { k, dyes }): the one great room, for rooms.js, whose way in is at z 0; gives back { floor(x, z), spots, lamps, ring: [x, y, z] its middle on the sand }.
//   great: a night for which there are no ropes. People stand round the sand shoulder to shoulder and are the ring, and everywhere else there is no room left either.
//   spots  { rail, floor: the rabble below; mid: the first balcony; high: the second, some with a seat; bar, serve, book: who takes the bets; second: one for each
//            corner; gate: through the barrier, a point at a time; door; up: the stairs, each a way of points } each { x, y, z, yaw, seat? }
//            and on a great night ring: the wall of people, and ring2: those who stand behind them and hold them
// No two are alike: k decides what was mended, hung, spilt and nailed over, and on which side the bar is.
import { STONE, DAUB, WOOD, IRON, OLD, STRAW, EARTH, windowOf } from './stuff.js';
import { within } from './blocks.js';
import { hash } from './random.js';
import { put, stick, rag } from './goods.js';
import { wall, frame } from './hall.js';
import { sign } from './oldways.js';
import { yard, WAY } from './pityard.js';
import * as F from './furniture.js';
import * as H from './homely.js';

const { PI, abs, sin, cos, hypot, atan2, floor, max, min, round } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  iron = { mat: IRON, ...no },
  q = (k, i) => hash(floor(k * 7919) + i, i, 2311),
  off = (k, i, by) => (q(k, i) - 0.5) * 2 * by;

// ------------------------------------------------------------------ from the street
const W = 15.6,
  D = 15.6,
  f = -D / 2,
  H0 = 3.1, // of stone, up to here
  H1 = 2.6;
export const DOOR = { x: 0, z: f, z0: 1.15, w: 0.85, tall: 2.4 }; // for rooms.js: from here on one is inside
export const front = {
  W,
  D,
  H: H0,
  plan: () => ({
    W,
    D,
    door: [[0.1, f - 2.2], [0, f - 0.3], [0, f + 1.5]], // prettier-ignore
    spots: {
      doorman: [{ x: 1.35, z: f - 0.75, yaw: 0.35 }],
      bill: [{ x: -2.35, z: f - 0.75, yaw: PI }],
      // those who have no way in, and somebody who has a pass too many
      wait: [[-1.2, -2.3, 0.4], [2.6, -1.7, 1.0], [-3.4, -1.9, -0.8], [3.7, -1.2, 0.2], [-4.6, -1.1, 0.1], [0.9, -3.2, 2.6]].map(([x, z, yaw]) => ({ x, z: f + z, yaw })), // prettier-ignore
      hurt: [{ x: 5.4, z: f - 0.7, yaw: 0, seat: [F.SEAT, 0.14] }],
    },
  }),
  shell(b, { gable = true, k = 0.4, cloth = 3 } = {}) {
    const th = 0.4,
      stone = { mat: OLD, course: 0.45, seed: q(k, 1) },
      hole = { x: 0, w: 1.7, y0: 0, y1: 2.4 };
    b.block(0, -1.6, 0, W + 0.1, 1.63, D + 0.1, { mat: OLD, course: 0.5, seed: q(k, 2) });
    wall(b, -W / 2, W / 2, f + th / 2, th, 0, H0, [hole], stone);
    wall(b, -W / 2, W / 2, -f - th / 2, th, 0, H0, [], stone);
    for (const e of [-1, 1]) {
      wall(b, f + th, -f - th, e * (W / 2 - th / 2), th, 0, H0, [], stone, true);
      // the passage into the dark
      b.box(e > 0 ? 0.85 : -1.1, e > 0 ? 1.1 : -0.85, 0, 2.5, f + th, f + 3, {
        mat: WOOD,
        seed: q(k, 4 + e),
      });
    }
    b.block(0, 2.4, f + 1.7, 2.2, 0.1, 2.6, { mat: WOOD, seed: q(k, 6) });
    b.block(0, 0, f + 3.05, 2.2, 2.5, 0.1, { mat: WOOD, seed: q(k, 7) });
    b.block(0, 0.02, f + 1.4, 1.7, 0.03, 2.8, { ...w, seed: q(k, 8) });
    H.curtain(put(b, 0, 2.3, f + 1.0), k, 1.6, 2.2, cloth);
    F.lantern(put(b, -0.62, 2.36, f + 0.75));
    frame(b, 0, f + th / 2, 1.7, 2.4, k);
    // two storeys of timber and daub, each a hand further over the street, the shutters nailed shut: the light is not to be seen, nor the noise heard. It is both
    let y = H0;
    for (let n = 0; n < 2; n++) {
      const o = 0.22 * (n + 1),
        w1 = W + 2 * o - 0.1,
        d1 = D + 2 * o - 0.1;
      b.block(0, y, 0, w1, H1, d1, { mat: DAUB, seed: q(k, 10 + n) });
      for (const u of [0, H1 - 0.2])
        b.block(0, y + u, 0, w1 + 0.14, 0.22, d1 + 0.14, { ...w, seed: q(k, 12 + n + u) });
      for (let s = 0; s < 4; s++) {
        const p = put(b, 0, y, 0, (s * PI) / 2),
          z = -(s % 2 ? w1 : d1) / 2,
          L = s % 2 ? d1 : w1,
          many = 8;
        for (let i = 0; i <= many; i++) {
          const x = -L / 2 + (i * L) / many;
          p.block(x + off(k, 20 + i + 9 * s, 0.06), 0, z, 0.19, H1, 0.13, { ...w, seed: q(k, 60 + i + s) });
          if (i < many && q(k, 90 + i + 9 * s + 40 * n) < 0.4) {
            const e = q(k, 130 + i + s) < 0.5 ? 1 : -1;
            stick(
              p,
              [x + (e > 0 ? 0.2 : L / many - 0.2), 0.2, z],
              [x + (e > 0 ? L / many - 0.2 : 0.2), H1 - 0.2, z],
              0.07,
            );
          } else if (i < many && q(k, 170 + i + 9 * s + 40 * n) < 0.5) {
            const c = x + L / many / 2,
              lit = q(k, 210 + i + 9 * s + 40 * n);
            p.block(c, 0.85, z - 0.01, 0.8, 1.05, 0.1, { ...windowOf(q(k, 9), 0.7, lit), ...no });
            for (let j = 0; j < 4; j++) if (q(k, 250 + j + i * 5 + s * 41 + n * 7) > 0.14) p.block(c - 0.32 + j * 0.215, 0.8 + off(k, 300 + j + i, 0.03), z - 0.07, 0.2, 1.15, 0.03, { ...w, seed: q(k, 330 + j + i), roll: off(k, 360 + j + i, 0.03) }); // prettier-ignore
            p.block(c, 1.28 + off(k, 390 + i, 0.2), z - 0.1, 0.98, 0.09, 0.03, {
              ...w,
              roll: off(k, 400 + i, 0.12),
            });
          }
        }
      }
      y += H1;
    }
    // the roof runs up to a little house of slats, out of which the smoke and the shouting go
    const R = W / 2 + 0.95,
      r = 1.35,
      rise = gable ? 3.4 : 0.9,
      up = { mat: gable ? 3 : DAUB, seed: q(k, 14) };
    for (let s = 0; s < 4; s++) {
      const p = put(b, 0, y, 0, (s * PI) / 2),
        A = [[-R, -0.35, -R], [R, -0.35, -R], [r, rise, -r], [-r, rise, -r]]; // prettier-ignore
      p.hex([...A, ...A.map(([x, h, z]) => [x, h + 0.32, z])], up);
      p.block(0, rise + 0.2, -r + 0.06, 2 * r, 1.15, 0.05, { ...windowOf(q(k, 9), 0.9, 0.6), ...no });
      for (let i = 0; i < 9; i++) p.block(-r + 0.14 + i * 0.3, rise + 0.2, -r - 0.02, 0.11, 1.2, 0.06, { ...w, seed: q(k, 410 + i + s) }); // prettier-ignore
      const B = [[-r - 0.4, rise + 1.3, -r - 0.4], [r + 0.4, rise + 1.3, -r - 0.4], [0.1, rise + 2.3, -0.1], [-0.1, rise + 2.3, -0.1]]; // prettier-ignore
      p.hex([...B, ...B.map(([x, h, z]) => [x, h + 0.16, z])], { ...up, ...no });
    }
    // what says what it is: two fists on a board, tonight's bill, and a bench for whoever has had enough
    sign(put(b, 1.35, 0, f), 'fists', 2.75, floor(k * 99));
    b.block(-2.35, 1.1, f - 0.05, 1.15, 0.95, 0.06, { ...w, seed: q(k, 15), roll: off(k, 16, 0.05) });
    for (let i = 0; i < 3; i++) b.block(-2.7 + i * 0.34 + off(k, 420 + i, 0.03), 1.24 + 0.1 * q(k, 423 + i), f - 0.09, 0.28, 0.42 + 0.2 * q(k, 426 + i), 0.012, { ...rag(5), roll: off(k, 429 + i, 0.09), seed: 0.4 }); // prettier-ignore
    F.bench(put(b, 5.4, 0, f - 0.6), 1.9, k);
    F.casks(put(b, -6.1, 0, f - 0.55, PI), 2, k, 1);
    F.bucket(put(b, 4.05, 0, f - 0.5));
    H.rushes(put(b, 0, 0.02, f - 1.1), k, 2.6, 1.6, 22);
  },
};

// ------------------------------------------------------------------ inside
const Z0 = 0.75, // where the great room begins, from the doorway
  IN = 7.6, // from the middle to the walls
  ZC = Z0 + IN,
  P = 3.72, // to the barrier
  LOW = -0.72, // the sand
  RING = 2.55, // to the ropes
  G = 5.45, // to the rail of the balconies
  UP = [0, 3.0, 5.75],
  TOP = 8.35,
  STAIR = { from: -3.6, to: 0.9, r: 6.62 }; // along its wall, and how near the wall
export const SIZE = { IN, P, LOW, RING, G, UP, ZC };
const under = (x, z) => max(abs(x), abs(z - ZC)) < P - 0.02;
// back: another Mason, for what is behind the door in the wall behind the bar (pityard.js); then there is one, and .yard in what is given back.
export function inside(b, { k = 0.4, dyes = [3, 0, 13], great = false, back = null } = {}) {
  const m = q(k, 80) < 0.5 ? -1 : 1, // on which side the stairs go up
    planks = { mat: WOOD, seed: q(k, 1) },
    side = (s, y = 0) => put(b, 0, y, ZC, (s * PI) / 2), // along the wall is x, away from the ring is +z
    from = (s, t, r) => {
      const a = (s * PI) / 2;
      return [t * cos(a) + r * sin(a), ZC - t * sin(a) + r * cos(a)];
    },
    spots = { ring: [], ring2: [], rail: [], floor: [], mid: [], high: [], bar: [], serve: [], book: [], second: [], gate: [], door: [], up: [] }, // prettier-ignore
    say = (l, s, t, r, y, o = {}) => {
      const [x, z] = from(s, t, r),
        i = 500 + round(abs(t) * 37) + round(r * 91) + s * 13;
      l.push({ x, y, z, yaw: atan2(x - off(k, i, 0.5), z - ZC - off(k, i + 1, 0.5)), ...o });
    },
    A = m > 0 ? 1 : 3, // the first stairs, and those above them on the wall across
    B = m > 0 ? 3 : 1;

  // ---- the way in, under the first balcony
  for (const e of [-1, 1]) b.box(e > 0 ? 0.9 : -1.2, e > 0 ? 1.2 : -0.9, 0, 2.6, -3.2, Z0, planks);
  b.box(-1.2, 1.2, -0.4, 0, -3.2, Z0 + 0.1, planks);
  b.box(-1.2, 1.2, 2.45, 2.7, -3.2, Z0, planks);
  b.box(-1.2, 1.2, 0, 2.7, -3.5, -3.2, planks); // solid, or whoever has just come in is looked at from behind it
  H.curtain(put(b, 0, 2.35, Z0 - 0.35), k, 1.7, 2.3, dyes[0]);

  // ---- the floor, and the pit in it
  for (const [x0, x1, z0, z1] of [[-IN, IN, -IN, -P], [-IN, IN, P, IN], [-IN, -P, -P, P], [P, IN, -P, P]]) b.box(x0, x1, -0.35, 0, ZC + z0, ZC + z1, planks); // prettier-ignore
  b.box(-P - 0.3, P + 0.3, LOW - 0.4, LOW, ZC - P - 0.3, ZC + P + 0.3, { mat: EARTH, seed: 0.32 });
  for (let s = 0; s < 4; s++) side(s).box(-P - 0.2, P + 0.2, LOW, -0.02, P, P + 0.2, { mat: OLD, course: 0.36, seed: q(k, 3 + s) }); // prettier-ignore
  H.rushes(put(b, 0, 0.002, ZC + 5.6), k + 0.1, 12, 2.6, 90);
  H.rushes(put(b, 0, 0.002, ZC - 5.6), k + 0.2, 12, 2.6, 90);
  F.straw(put(b, 1.1, LOW, ZC - 3.1, 0.2), 2.4, 0.8, k);

  // ---- the ring: four posts nobody would call upright, three ropes that have been mended
  const post = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z], i) => [x * RING + off(k, 10 + i, 0.04), z * RING + off(k, 14 + i, 0.04)]); // prettier-ignore
  for (const [i, [x, z]] of great ? [] : post.entries()) {
    b.block(x, LOW - 0.2, ZC + z, 0.17, 1.66, 0.17, {
      mat: WOOD,
      seed: q(k, 18 + i),
      roll: off(k, 22 + i, 0.035),
    });
    for (const y of [0.42, 0.82, 1.2])
      b.block(x, LOW + y - 0.04, ZC + z, 0.2, 0.1, 0.2, { ...rag(5), seed: 0.2 });
    const [X, Z] = post[(i + 1) % 4];
    for (const [j, y] of [0.42, 0.82, 1.2].entries()) {
      const n = 5,
        at = u => [
          x + (X - x) * u,
          LOW + y - 0.16 * u * (1 - u) * (1 + q(k, 26 + i * 3 + j)),
          ZC + z + (Z - z) * u,
        ];
      for (let e = 0; e < n; e++) stick(b, at(e / n), at((e + 1) / n), 0.021, { mat: STRAW, ...no });
      if (q(k, 40 + i * 3 + j) < 0.4) {
        const c = at(0.2 + 0.6 * q(k, 52 + i * 3 + j));
        b.block(c[0], c[1] - 0.05, c[2], 0.09, 0.1, 0.09, rag(5)); // a knot
      }
    }
  }
  // what the seconds have down there
  for (const e of [-1, 1]) {
    const [x, z] = [e * (RING + 0.55), e * (RING + 0.5)];
    if (!great) F.bucket(put(b, x, LOW, ZC + z));
    F.stool(put(b, e * 1.95, LOW, ZC + e * 1.95, (e * PI) / 4), k + e);
    if (!great) b.block(x - e * 0.35, LOW, ZC + z + 0.05 * e, 0.34, 0.03, 0.26, { ...rag(5), yaw: 0.4 });
    spots.second.push({ x: e * (RING + 0.35), y: LOW, z: ZC + e * (RING - 0.15), yaw: atan2(e, e) });
  }

  // ---- the barrier: planks on posts, kicked in and nailed up again, with a gate at the back for those who are to fight
  for (let s = 0; s < 4; s++) {
    const o = side(s),
      gap = s ? 0 : 0.5;
    for (const [a, c] of gap
      ? [
          [-P - 0.1, -gap],
          [gap, P + 0.1],
        ]
      : [[-P - 0.1, P + 0.1]]) {
      // prettier-ignore
      const n = round((c - a) / 1.25);
      for (let i = 0; i <= n; i++) o.block(a + ((c - a) * i) / n, -0.1, P + 0.1, 0.12, 1.13 + 0.06 * q(k, 60 + i + s * 9), 0.12, { ...w, seed: q(k, 61 + i + s) }); // prettier-ignore
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < n; i++)
          if (q(k, 100 + i + j * 9 + s * 37) > 0.05)
            o.block(a + ((c - a) * (i + 0.5)) / n, 0.03 + j * 0.245, P + 0.03 + (q(k, 101 + i + j * 9 + s * 37) < 0.12 ? 0.05 : 0), (c - a) / n + 0.02, 0.2 + 0.035 * q(k, 102 + i + j), 0.04, { ...w, seed: q(k, 103 + i * 3 + j * 11 + s), roll: off(k, 104 + i + j * 5 + s * 7, 0.022) }); // prettier-ignore
      o.block((a + c) / 2, 1.02, P + 0.09, c - a + 0.08, 0.06, 0.17, { ...w, seed: q(k, 70 + s) });
      o.solidOnly([[a, -0.4, P], [c, -0.4, P], [c, -0.4, P + 0.18], [a, -0.4, P + 0.18], [a, 1.08, P], [c, 1.08, P], [c, 1.08, P + 0.18], [a, 1.08, P + 0.18]]); // prettier-ignore
    }
  }
  // the gate stands ajar, and three steps go down
  put(b, 0.5, 0, ZC + P + 0.1, -1.1).block(-0.45, 0.05, 0, 0.9, 0.95, 0.05, { ...w, seed: q(k, 72) });
  for (let i = 0; i < 3; i++) b.box(-0.5, 0.5, LOW - 0.1, -0.02 - 0.24 * (i + 1) + 0.06, ZC + P - 0.28 * (i + 1), ZC + P - 0.28 * i, planks); // prettier-ignore
  spots.gate.push([2.2, 0, ZC + 5.1], [0, 0, ZC + 4.6], [0, 0, ZC + P], [0, LOW, ZC + P - 0.95], [0, LOW, ZC + RING + 0.35]); // prettier-ignore

  // ---- walls: stone below, boards and posts above
  for (let s = 0; s < 4; s++) {
    const o = side(s);
    wall(o, -IN - 0.4, IN + 0.4, IN + 0.2, 0.4, LOW, UP[1], s === 2 ? [{ x: 0, w: 1.8, y0: LOW, y1: 2.45 }] : !s && back ? [{ x: m * WAY.x, w: WAY.w, y0: LOW, y1: WAY.tall }] : [], { mat: OLD, course: 0.42, seed: q(k, 74 + s) }); // prettier-ignore
    o.block(0, UP[1], IN + 0.2, 2 * IN + 0.8, TOP - UP[1] + 0.2, 0.4, { mat: DAUB, seed: q(k, 78 + s) });
    for (let i = 0; i <= 8; i++) o.block(-IN + (i * IN) / 4, UP[1], IN - 0.05, 0.2, TOP - UP[1], 0.14, { ...w, seed: q(k, 82 + i + s) }); // prettier-ignore
  }

  // ---- the balconies
  for (const n of [1, 2]) {
    const y = UP[n],
      th = 0.16,
      flight = n === 1 ? A : B, // the wall on which the stairs come up through this floor
      fine = n === 2;
    for (let s = 0; s < 4; s++) {
      const o = side(s, y),
        L = s % 2 ? G : IN, // two run the whole length, and the other two between them
        boards = { mat: WOOD, seed: q(k, 140 + n * 4 + s) };
      if (s === flight) {
        o.box(-L, L, -th, 0, G - 0.12, STAIR.r - 0.08, boards);
        o.box(-L, STAIR.from + 1.0, -th, 0, STAIR.r - 0.08, IN, boards);
        o.box(STAIR.to, L, -th, 0, STAIR.r - 0.08, IN, boards);
        // a rail round the hole
        const a = STAIR.from + 1.0,
          c = STAIR.to;
        o.block((a + c) / 2, 0.92, STAIR.r - 0.1, c - a, 0.07, 0.07, { mat: WOOD, seed: q(k, 150) });
        for (let i = 0; i <= 4; i++) o.block(a + ((c - a) * i) / 4, 0, STAIR.r - 0.1, 0.07, 0.95, 0.07, { mat: WOOD, seed: q(k, 151 + i) }); // prettier-ignore
        o.block(a, 0.92, (STAIR.r + IN) / 2 - 0.05, 0.07, 0.07, IN - STAIR.r, w);
        o.solidOnly([[a, 0, STAIR.r - 0.13], [c, 0, STAIR.r - 0.13], [c, 0, STAIR.r - 0.07], [a, 0, STAIR.r - 0.07], [a, 1, STAIR.r - 0.13], [c, 1, STAIR.r - 0.13], [c, 1, STAIR.r - 0.07], [a, 1, STAIR.r - 0.07]]); // prettier-ignore
        o.solidOnly([[a - 0.05, 0, STAIR.r - 0.1], [a, 0, STAIR.r - 0.1], [a, 0, IN], [a - 0.05, 0, IN], [a - 0.05, 1, STAIR.r - 0.1], [a, 1, STAIR.r - 0.1], [a, 1, IN], [a - 0.05, 1, IN]]); // prettier-ignore
      } else o.box(-L, L, -th, 0, G - 0.12, IN, boards);
      // joists, the beam they lie on, and its posts with braces
      for (let i = 0; i < 10; i++) o.block(-IN + 0.8 + i * 1.55 + off(k, 160 + i + s, 0.08), -th - 0.17, (G + IN) / 2, 0.13, 0.17, IN - G + 0.3, { ...w, seed: q(k, 170 + i + s * 3) }); // prettier-ignore
      o.block(0, -th - 0.36, G, 2 * G + 0.3, 0.24, 0.24, { ...w, seed: q(k, 180 + s + n * 4) });
      for (const t of [-G, -1.85, 1.85]) {
        const h = n === 1 ? UP[1] : UP[2] - UP[1];
        o.block(t, -h, G, 0.24, h - 0.4, 0.24, {
          mat: WOOD,
          seed: q(k, 184 + s + t + n),
          roll: off(k, 190 + s, 0.008),
        });
        for (const e of t < -G + 0.1 ? [1] : [-1, 1])
          stick(o, [t, -1.05, G], [t + e * 0.55, -0.42, G], 0.055);
      }
      // the rail one leans on: planks below, and above turned rods with cloth hung over them
      o.block(0, 0.93, G - 0.02, 2 * G + 0.1, 0.075, fine ? 0.2 : 0.15, { ...w, seed: q(k, 196 + s + n) });
      o.block(0, 0.08, G - 0.02, 2 * G, 0.07, 0.09, { ...w, seed: q(k, 200 + s + n) });
      const rods = fine ? 34 : 22;
      for (let i = 0; i < rods; i++) {
        const t = -G + ((i + 0.5) * 2 * G) / rods;
        if (q(k, 210 + i + s * 41 + n * 7) < 0.04) continue;
        o.block(t + off(k, 211 + i + s, fine ? 0.01 : 0.05), 0.12, G - 0.02, fine ? 0.055 : 0.26, 0.82, fine ? 0.055 : 0.03, { ...w, seed: q(k, 212 + i + s * 3), roll: off(k, 213 + i + s, fine ? 0 : 0.03) }); // prettier-ignore
      }
      o.solidOnly([[-G, 0, G - 0.1], [G, 0, G - 0.1], [G, 0, G + 0.06], [-G, 0, G + 0.06], [-G, 1.0, G - 0.1], [G, 1.0, G - 0.1], [G, 1.0, G + 0.06], [-G, 1.0, G + 0.06]]); // prettier-ignore
      if (fine)
        for (let i = 0; i < 3; i++) {
          const t = -3.6 + i * 3.6 + off(k, 230 + i + s * 3, 0.5);
          if (q(k, 240 + i + s * 3) < 0.72) H.hanging(put(o, t, -0.93, G - 0.06, 0), k + i * 0.2 + s, 1.3 + 0.5 * q(k, 250 + i + s), 0.8, [dyes[(i + s) % 3], dyes[(i + s + 1) % 3], dyes[(i + s + 2) % 3]]); // prettier-ignore
        }
      // people at it
      const list = fine ? spots.high : spots.mid;
      if (great)
        for (const [r, by, L] of [
          [5.77, 0.47, 5.0],
          [6.24, 0.5, 5.4],
          [6.74, 0.56, 5.9],
          [7.2, 0.62, 6.4],
        ])
          // prettier-ignore
          for (let t = -L; t < L; t += by) {
            const i = 260 + round(t * 9) + s * 19 + n + round(r * 31);
            say(list, s, t + off(k, i, 0.07), r + off(k, i + 1, r < 6 ? 0.02 : 0.08), y, { fine, back: r > 6, row: r });
          }
      for (let t = great ? 9 : -4.95; t < 5; t += fine ? 0.92 : 0.78) {
        const j = t + off(k, 260 + round(t * 9) + s * 19 + n, 0.12);
        if (fine && q(k, 270 + round(t * 9) + s * 19) < 0.55)
          say(list, s, j, 6.02, y, { seat: [F.SEAT, 0.14], fine });
        else say(list, s, j, 5.78 + 0.05 * q(k, 271 + round(t * 5) + s), y, { fine });
      }
      // and behind them, where one hears more than one sees
      if (s !== flight && !great) for (let t = -4.6; t < 4.8; t += 1.15) say(list, s, t + off(k, 280 + round(t * 9) + s, 0.2), 6.55, y, { back: true, fine }); // prettier-ignore
      if (!fine && s !== flight) F.bench(put(o, 3.6 * (s === 2 ? -1 : 1), 0, IN - 0.4), 1.9, k + s);
    }
  }
  for (const p of spots.high) if (p.seat) F.stool(put(b, p.x, p.y, p.z, p.yaw), k + p.x), H.cushion(put(b, p.x, p.y + F.SEAT, p.z, p.yaw), k + p.z); // prettier-ignore

  // ---- the stairs
  for (const [n, s] of [
    [0, A],
    [1, B],
  ]) {
    const o = side(s, UP[n]),
      h = UP[n + 1] - UP[n],
      { from: a, to: c, r } = STAIR,
      many = 14,
      step = (c - a) / many;
    for (let i = 0; i < many; i++) {
      const y = (h * (i + 1)) / many;
      o.box(a + i * step, a + (i + 1) * step + 0.04, y - 0.07 - (i > 8 ? 0 : 0), y, r, IN, { mat: WOOD, seed: q(k, 300 + i + n * 20), course: q(k, 301 + i + n) < 0.15 ? 1 : 0 }); // prettier-ignore
      o.solidOnly([[a + i * step, max(0, y - 0.5), r], [a + (i + 1) * step, max(0, y - 0.5), r], [a + (i + 1) * step, max(0, y - 0.5), IN], [a + i * step, max(0, y - 0.5), IN], [a + i * step, y, r], [a + (i + 1) * step, y, r], [a + (i + 1) * step, y, IN], [a + i * step, y, IN]]); // prettier-ignore
    }
    for (const z of [r + 0.03, IN - 0.05]) stick(o, [a - 0.05, -0.05, z], [c, h - 0.12, z], 0.075);
    stick(o, [a + 0.2, 1.0, r], [c - 0.1, h + 0.9, r], 0.035);
    for (const u of [0.05, 0.36, 0.67])
      stick(o, [a + (c - a) * u, h * u, r], [a + (c - a) * u, h * u + 1.0, r], 0.03);
    spots.up.push([[a - 0.5, 0], [a + 0.1, 0.1], [(a + c) / 2, h / 2], [c + 0.15, h], [c + 0.7, h]].map(([t, y]) => { const [x, z] = from(s, t, r + 0.5); return [x, UP[n] + y, z]; })); // prettier-ignore
  }

  // ---- the roof
  for (let s = 0; s < 4; s++) {
    const o = side(s, TOP),
      R = IN + 0.3,
      r = 1.3,
      A = [[-R, 0, R], [R, 0, R], [r, 3.1, r], [-r, 3.1, r]]; // prettier-ignore
    o.hex([...A, ...A.map(([x, h, z]) => [x, h + 0.25, z])], {
      mat: WOOD,
      ...no,
      big: true,
      seed: q(k, 320 + s),
    });
    for (let i = 0; i < 7; i++) {
      const t = (i - 3) / 3;
      stick(o, [t * R * 0.95, -0.05, R - 0.1], [t * r, 3.0, r + 0.1], 0.08, {
        ...w,
        seed: q(k, 324 + i + s),
      });
    }
    o.block(0, -0.15, G + 0.4, 2 * IN, 0.22, 0.22, { ...w, seed: q(k, 331 + s) });
    o.block(0, 3.05, r, 2 * r + 0.2, 1, 0.08, { ...w, seed: q(k, 332 + s) });
  }
  b.block(0, TOP + 4, ZC, 2.9, 0.1, 2.9, w);
  for (const e of [-1, 1])
    b.block(0, TOP - 0.1, ZC + e * 1.2, 2 * IN, 0.26, 0.2, { ...w, seed: q(k, 336 + e) });
  // over the ring hang two wheels, one in the other, with everything on them that burns
  const light = TOP - 0.1 - 3.15;
  F.wheelLight(put(b, 0, TOP, ZC, 0.2), k, 3.25, 1.25);
  F.wheelLight(put(b, 0, TOP, ZC, 0.5), k + 0.3, 2.85, 0.65);

  // ---- the bar, along the back wall, and the table where the bets are written down, by the way in
  {
    const o = side(0),
      t = -m * 3.1;
    F.counter(put(o, t, 0, 6.12, 0), 3.6, k);
    F.casks(put(o, t - 1, 0, IN - 0.45), 3, k, 2);
    F.casks(put(o, t + 1.1, 0, IN - 0.45), 2, k + 0.2, 2);
    for (let i = 0; i < 7; i++) [F.mug, F.jug, F.mug, F.beaker][floor(q(k, 340 + i) * 4)](put(o, t - 1.5 + i * 0.5, 1.06, 6.1 + off(k, 350 + i, 0.1)), k + i * 0.13, true); // prettier-ignore
    F.lantern(put(o, t + 0.4, 2.62, 6.12));
    for (const e of [-0.8, 0.9]) {
      const [x, z] = from(0, t + e, 6.58);
      spots.serve.push({ x, y: 0, z, yaw: 0 });
    }
    for (const e of [-1.4, -0.5, 0.3, 1.2]) {
      const [x, z] = from(0, t + e, 5.62);
      spots.bar.push({ x, y: 0, z, yaw: PI + off(k, 360 + e * 10, 0.3), high: 1.06 });
    }
    const O = side(2),
      u = m * 3.3;
    F.table(put(O, u, 0, 6.15), 'square', { L: 1.25, k });
    F.chest(put(O, u + 1.1, 0, IN - 0.45), k);
    F.candle(put(O, u + 0.3, F.TOP, 6.1), k);
    O.block(u - 0.15, F.TOP, 6.1, 0.36, 0.035, 0.26, { ...rag(5), yaw: 0.2 });
    for (let i = 0; i < 9; i++) O.block(u - 0.45 + off(k, 370 + i, 0.12), F.TOP, 6.2 + off(k, 380 + i, 0.12), 0.03, 0.012 + 0.01 * (i % 3), 0.03, { ...iron, yaw: i }); // prettier-ignore
    // the slate: two names, and strokes
    O.block(u, 1.35, IN - 0.06, 1.7, 0.95, 0.05, { mat: STONE, ...no, course: -1, seed: 0.1 });
    for (let i = 0; i < 2; i++) for (let j = 0; j < 7; j++) O.block(u - 0.62 + j * 0.16, 1.5 + i * 0.42, IN - 0.095, j < 3 ? 0.11 : 0.018, j < 3 ? 0.035 : 0.16, 0.01, { ...rag(5), roll: off(k, 390 + i * 7 + j, 0.15) }); // prettier-ignore
    for (const e of [-0.35, 0.5]) {
      const [x, z] = from(2, u + e, 7.12);
      spots.book.push({ x, y: 0, z, yaw: PI });
    }
    const [x, z] = from(2, u, 5.25);
    spots.book.push({ x, y: 0, z, yaw: 0, ask: true });
  }
  // what is left lying about, and what is on the walls
  for (let i = 0; i < 9; i++) {
    const s = floor(q(k, 400 + i) * 4),
      [x, z] = from(s, off(k, 410 + i, 5), 5.2 + 0.8 * q(k, 420 + i));
    put(b, x, 0.03, z, i).block(0, 0, 0, 0.09, 0.1, 0.1, { ...w, seed: q(k, 430 + i), roll: 1.45 });
  }
  for (const [s, t] of [[1, 3.4], [3, -3.1], [0, m * 4.6], [2, -m * 4]]) F.lantern(put(side(s), t, 2.5, G + 0.35)); // prettier-ignore
  for (const [s, t] of [[0, 2.4], [2, -2.2], [1, 3.4], [3, 3.2]]) F.candle(put(side(s, UP[2]), t, 0.97, G - 0.02), k + s); // prettier-ignore

  // ---- the rabble
  if (great)
    for (let s = 0; s < 4; s++)
      for (const [n, r, by, L, y] of [
        ['ring', 2.8, 0.45, 2.8, LOW],
        ['ring2', 3.28, 0.47, 3.28, LOW],
        ['rail', 4.17, 0.46, 4.15, 0],
        ['floor', 4.62, 0.48, 4.6, 0],
        ['floor', 5.08, 0.48, 5.05, 0],
        ['floor', 5.56, 0.5, 5.5, 0],
        ['floor', 6.05, 0.52, 6.0, 0],
        ['floor', 6.55, 0.55, 6.5, 0],
        ['floor', 7.05, 0.6, 7.0, 0],
      ])
        // from one corner to just before the next, so that nobody stands in it twice
        for (let i = 0; i < round((2 * L) / by); i++) {
          const j = 700 + i * 7 + s * 131 + round(r * 97),
            t = -L + (i * 2 * L) / round((2 * L) / by) + off(k, j, r < 3 ? 0.04 : 0.08);
          // the way in, and as much of the way to the bar as elbows can keep open
          if (y === 0 && s === 2 && abs(t) < 0.6 && r > 5.8) continue;
          say(spots[n], s, t, r + off(k, j + 1, r < 3 ? 0.03 : 0.07), y, { row: r });
        }
  for (let s = 0; s < (great ? 0 : 4); s++) {
    for (let t = -4.0; t < 4.1; t += 0.6)
      if (s || abs(t) > 0.95) say(spots.rail, s, t + off(k, 440 + round(t * 7) + s * 23, 0.09), 4.2 + 0.05 * q(k, 441 + round(t * 7) + s), 0, { leans: 1.05 }); // prettier-ignore
    for (const [r, by, L] of [
      [4.82, 0.68, 4.8],
      [5.42, 0.95, 5.2],
      [6.05, 1.5, 6.2],
    ])
      for (let t = -L; t < L; t += by) {
        const j = t + off(k, 450 + round(t * 7) + s * 23 + round(r * 9), 0.16);
        if ((s === 2 && abs(j) < 0.75) || (s === 0 && abs(j) < 1.1)) continue;
        say(spots.floor, s, j, r + off(k, 451 + round(t * 7) + s * 23 + round(r * 9), 0.09), 0);
      }
  }
  spots.door.push([0, 0, 1.6], [0, 0, ZC - 5.4]);
  const behind = back && yard(back, { k, m, z: ZC + IN + 0.4 });
  if (behind) frame(put(b, m * WAY.x, 0, ZC + IN), 0, 0, WAY.w, WAY.tall, k);
  // nobody stands in somebody else, in a post, or in the table with the money: whoever has something to do there comes first
  if (great) spots.second = [];
  const taken = [...spots.second],
    here = { x: 0, y: 0, z: 0, yaw: 0 };
  for (const n of ['serve', 'book', 'bar', 'ring', 'ring2', 'rail', 'floor', 'mid', 'high'])
    spots[n] = spots[n].filter(
      p =>
        max(abs(p.x), abs(p.z - ZC)) < IN - 0.25 &&
        !(behind && p.y < 1 && hypot(p.x - m * WAY.x, p.z - ZC - IN) < 1.15) && // the way to the door behind
        taken.every(o => abs(o.y - p.y) > 1 || hypot(o.x - p.x, o.z - p.z) > (great ? 0.36 : 0.46)) &&
        !within(b.solids, here, p.x, p.y + (p.seat ? 1.1 : 0.7), p.z) &&
        // not on the foot of the stairs, nor in the hole above them
        spots.up.every(l =>
          l.every(
            ([x, y, z], i) =>
              abs(y - p.y) > 1.6 ||
              (hypot(x - p.x, z - p.z) > 0.5 &&
                (!i || hypot((x + l[i - 1][0]) / 2 - p.x, (z + l[i - 1][2]) / 2 - p.z) > 0.6)),
          ),
        ) && // prettier-ignore
        taken.push(p),
    );
  return {
    W: 2 * IN,
    D: 2 * IN,
    at: { x: 0, y: 0, z: ZC },
    ring: [0, LOW, ZC],
    floor: (x, z) => (under(x, z) ? LOW : 0),
    spots,
    yard: behind,
    // a pool of light over the sand, and round it as much as one needs to find one's mug
    lamps: [
      { at: [0, light - 0.35, ZC], c: [4.0, 2.75, 1.5], r: 3.7, flicker: 0.03 },
      { at: [-m * 2.7, 2.2, ZC + 6.0], c: [1.25, 0.6, 0.22], r: 1.9, flicker: 0.07 },
      { at: [m * 1.5, UP[2] + 1.5, ZC - 6.0], c: [1.2, 0.62, 0.26], r: 2.1, flicker: 0.05 },
    ],
  };
}

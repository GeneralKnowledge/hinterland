// What lies behind the great room of a fighting pit (pithouse.js), through the low door beside the barrels: where those live who are not asked when they would like to go.
// A yard with a roof over it, sand in the middle to train on, a straw man, a sack on a chain, stones to lift, a rope; a tub that is filled once a day; a table; and along the far
// wall six rooms, each as large as a bed and as much again, with straw in it and nothing else.
// yard(b, { k, m, z }): into a Mason, m: on which side the door is (1 or -1), z: where the wall ends that it is in. Gives back
//   { door: [x, z], spots, lamps, far }, with spots
//   cells  six of { x, z: the middle, way: [x, z] before its opening, bed: { x, y, z, yaw }, sits: { ... } on the straw }
//   sack, dummy, stones, rope: where one stands to use it; lifts: where the stone lies; sand: [x, y, z] the middle of the sand; bath: in the tub; wash: beside it
//   hangs: [x, z] of the sack, hook: [x, y, z] what it hangs from; butt: for the water, `is` where it stands, from and to how high the water can be; broom; table: six seats; pot, slate; leans: against the walls
import { DAUB, WOOD, IRON, OLD, STRAW, EARTH, GLOW } from './stuff.js';
import { hash } from './random.js';
import { put, stick, rag } from './goods.js';
import { wall, frame } from './hall.js';
import { drum } from './homestead.js';
import * as F from './furniture.js';
import * as H from './homely.js';

const { PI, floor, atan2, sin, cos, abs, max } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  iron = { mat: IRON, ...no },
  q = (k, i) => hash(floor(k * 7919) + i, i, 3321),
  off = (k, i, by) => (q(k, i) - 0.5) * 2 * by;
export const WIDE = 7.6, // from the middle to the walls at the sides
  DEEP = 11,
  CELL = 2.4,
  HIGH = 3.25,
  ROOMS = 6,
  WAY = { x: 5.75, w: 1.0, tall: 2.1 }; // the door
// Somebody who stands at x, z and looks at X, Z.
const at = (x, z, X, Z, o) => ({ x, y: 0, z, yaw: atan2(x - X, z - Z), ...o });

export function yard(b, { k = 0.4, m = 1, z: z0 }) {
  const far = z0 + DEEP,
    front = far - CELL,
    mid = z0 + 4.4,
    stone = { mat: OLD, course: 0.42 },
    planks = i => ({ mat: WOOD, seed: q(k, i) }),
    spots = { cells: [], table: [], leans: [] };
  // ---- floor, walls, and a roof that lets out the smoke and lets in a little of the day
  b.box(-WIDE - 0.4, WIDE + 0.4, -0.35, 0, z0 - 0.45, far + 0.4, { mat: EARTH, seed: 0.55 });
  b.box(-WIDE - 0.4, WIDE + 0.4, 0, HIGH, far, far + 0.4, { ...stone, seed: q(k, 1) });
  for (const e of [-1, 1]) {
    b.box(e > 0 ? WIDE : -WIDE - 0.4, e > 0 ? WIDE + 0.4 : -WIDE, 0, HIGH, z0 - 0.1, far, {
      ...stone,
      seed: q(k, 2 + e),
    });
  }
  // this side of the wall one came through is daubed, and leaned on
  wall(b, -WIDE, WIDE, z0 + 0.03, 0.06, 0, HIGH, [{ x: m * WAY.x, w: WAY.w, y0: 0, y1: WAY.tall }], { mat: DAUB, seed: q(k, 4) }); // prettier-ignore
  frame(put(b, m * WAY.x, 0, z0 + 0.06, PI), 0, 0, WAY.w, WAY.tall, k);
  b.block(0, HIGH, z0 + DEEP / 2 - 0.1, 2 * WIDE + 0.8, 0.2, DEEP + 0.8, { ...w, seed: q(k, 5) });
  for (let i = 0; i < 7; i++) b.block(-6.6 + i * 2.2 + off(k, 10 + i, 0.1), HIGH - 0.24, z0 + DEEP / 2, 0.2, 0.24, DEEP, { ...w, seed: q(k, 20 + i), yaw: off(k, 30 + i, 0.01) }); // prettier-ignore
  b.block(0, HIGH - 0.02, mid, 2.2, 0.03, 1.5, { mat: GLOW, ...no, course: 0.2, seed: 0.3 });
  for (let i = 0; i < 9; i++) b.block(-1.1 + i * 0.275, HIGH - 0.08, mid, 0.1, 0.05, 1.6, { ...w, seed: q(k, 40 + i) }); // prettier-ignore
  for (const e of [-1, 1])
    for (const z of [mid - 2.3, mid + 2.3]) {
      b.block(e * 3.35, 0, z, 0.24, HIGH, 0.24, { ...planks(50 + e + z), roll: off(k, 52 + e, 0.012) });
      for (const s of [-1, 1])
        stick(b, [e * 3.35, HIGH - 0.95, z], [e * 3.35 + s * 0.6, HIGH - 0.25, z], 0.055);
    }

  // ---- the sand, with a kerb of old beams round it, worn down where everybody steps over
  b.block(0, 0, mid, 6.2, 0.035, 4.2, { mat: EARTH, ...no, seed: 0.32 });
  for (const e of [-1, 1]) {
    b.block(0, 0, mid + e * 2.16, 6.4, 0.07, 0.16, { ...w, seed: q(k, 60 + e), yaw: off(k, 61 + e, 0.008) });
    b.block(e * 3.14, 0, mid, 0.16, 0.07, 4.3, { ...w, seed: q(k, 62 + e) });
  }
  spots.sand = [0, 0.035, mid];

  // ---- a man of straw on a post, who has been hit more often than anybody and has still a face
  {
    const x = -m * 4.6,
      z = mid - 1.6,
      o = put(b, x, 0, z, m * 0.5);
    o.block(0, 0, 0, 0.13, 1.95, 0.13, planks(70));
    drum(o, [0, 0.82, 0], [0, 1.5, 0], 0.2, { mat: STRAW, seed: q(k, 71), ...no, thin: 1.12 }, 9);
    drum(o, [0, 1.56, 0], [0, 1.84, 0], 0.115, { ...rag(5), seed: 0.3 }, 9);
    for (const y of [0.9, 1.15, 1.4])
      drum(o, [0, y, 0], [0, y + 0.03, 0], 0.215 + 0.02 * (y - 0.9), { ...rag(9) }, 9);
    stick(o, [-0.5, 1.42, 0], [0.5, 1.46, 0], 0.045, { mat: STRAW, ...no });
    for (const e of [-1, 1]) o.block(e * 0.045, 1.72, -0.112, 0.026, 0.026, 0.02, { ...iron }); // nails, for eyes
    o.block(0.01, 1.64, -0.112, 0.07, 0.014, 0.02, { ...rag(3) });
    H.rushes(put(b, x, 0.004, z), k + 0.4, 1.7, 1.5, 26);
    const f = m * 0.5;
    spots.dummy = at(x - sin(f) * 0.86, z - cos(f) * 0.86, x, z);
  }
  // ---- the sack, on a chain from the beam: it hangs still when nobody has hit it for a while
  {
    const x = m * 4.7,
      z = mid + 1.2;
    // the sack itself moves, so it is drawn by whoever shows the people (`punchbag` in held.js)
    b.block(x, HIGH - 0.27, z, 0.1, 0.06, 0.1, iron);
    spots.sack = at(x - m * 0.72, z - 0.32, x, z);
    spots.hangs = [x, z];
    spots.hook = [x, HIGH - 0.25, z];
  }
  // ---- stones, each a little heavier than the last one, and nobody has ever lifted that one
  for (let i = 0; i < 5; i++) {
    const r = 0.13 + 0.035 * i,
      z = mid - 1.4 + i * 0.75;
    b.block(-m * (WIDE - 0.38), 0, z, 2 * r, 1.7 * r, 1.8 * r, { mat: OLD, seed: q(k, 80 + i), course: -1, yaw: off(k, 85 + i, 0.7), tx: 0.8, tz: 0.82 }); // prettier-ignore
  }
  spots.stones = at(-m * (WIDE - 1.5), mid + 0.9, 0, mid + 0.9);
  // ---- a rope to climb, which is burnt black where the hands go
  {
    const x = m * 4.5,
      z = mid - 1.9;
    stick(b, [x, 0.15, z], [x + 0.02, HIGH - 0.2, z], 0.024, { mat: STRAW, ...no });
    for (const y of [0.18, 1.0, 1.75, 2.4]) b.block(x, y, z, 0.085, 0.09, 0.085, rag(5));
    spots.rope = at(x - m * 0.1, z - 0.32, x, z);
  }
  // ---- the tub, big enough for one who is not proud, and for two who are friends
  {
    const x = -m * 5.9,
      z = z0 + 1.35,
      R = 0.78;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * 2 * PI;
      b.block(x + cos(a) * R, 0, z + sin(a) * R, 0.29, 0.62 + 0.02 * q(k, 90 + i), 0.05, { mat: WOOD, seed: q(k, 91 + i), yaw: PI / 2 - a }); // prettier-ignore
    }
    for (const y of [0.1, 0.46]) for (let i = 0; i < 18; i++) { const a = (i / 18) * 2 * PI; b.block(x + cos(a) * (R + 0.03), y, z + sin(a) * (R + 0.03), 0.3, 0.035, 0.012, { ...iron, yaw: PI / 2 - a }); } // prettier-ignore
    drum(b, [x, 0, z], [x, 0.05, z], R, planks(110), 18);
    drum(b, [x, 0.44, z], [x, 0.47, z], R - 0.03, { ...rag(8), seed: 0.7 }, 18); // it was clean at noon
    // and the butt beside it, out of which everybody washes, drinks and cooks. How full it is changes (pitday.js)
    const X = -m * (WIDE - 0.52),
      Z = z0 + 2.62;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 2 * PI;
      b.block(X + cos(a) * 0.34, 0, Z + sin(a) * 0.34, 0.165, 0.86 + 0.02 * q(k, 94 + i), 0.045, { mat: WOOD, seed: q(k, 95 + i), yaw: PI / 2 - a, ...no }); // prettier-ignore
    }
    for (const y of [0.12, 0.66]) drum(b, [X, y, Z], [X, y + 0.035, Z], 0.375, iron, 14);
    drum(b, [X, 0, Z], [X, 0.06, Z], 0.33, planks(112), 14);
    b.solidOnly([[X - 0.34, 0, Z - 0.34], [X + 0.34, 0, Z - 0.34], [X + 0.34, 0, Z + 0.34], [X - 0.34, 0, Z + 0.34], [X - 0.34, 0.86, Z - 0.34], [X + 0.34, 0.86, Z - 0.34], [X + 0.34, 0.86, Z + 0.34], [X - 0.34, 0.86, Z + 0.34]]); // prettier-ignore
    spots.butt = at(X + m * 0.82, Z + 0.12, X, Z, { is: [X, Z], from: 0.1, to: 0.8 });
    F.bucket(put(b, x + m * 1.15, 0, z - 0.45));
    F.bucket(put(b, x + m * 1.35, 0, z + 0.25));
    F.stool(put(b, x + m * 1.1, 0, z + 0.85), k);
    b.block(x + m * 1.1, F.SEAT, z + 0.85, 0.36, 0.07, 0.3, { ...rag(5), yaw: 0.3 });
    H.washing(put(b, x + m * 0.4, 2.3, z0 + 0.35), k, 3.4, [1, 0.8, 1], [5, 9, 5]);
    spots.bath = at(x + 0.12 * m, z, x + 3 * m, z + 2, { y: 0.16 });
    spots.wash = at(x + m * 1.15, z + 0.35, x, z);
  }
  // ---- the table, two benches, a pot that is never quite empty and never washed
  {
    const x = m * 1.5,
      z = z0 + 1.35;
    b.block(x, 0.7, z, 2.7, 0.07, 0.75, planks(120));
    for (const e of [-1, 1]) b.block(x + e * 1.05, 0, z, 0.12, 0.7, 0.62, planks(121 + e));
    for (const e of [-1, 1]) F.bench(put(b, x, 0, z + e * 0.68, e > 0 ? 0 : PI), 2.5, k + e);
    for (let i = 0; i < 5; i++) [F.bowl, F.mug, F.jug][i % 3](put(b, x - 1 + i * 0.5, 0.77, z + off(k, 130 + i, 0.2)), k + i * 0.17, i % 2); // prettier-ignore
    F.candle(put(b, x + 0.2, 0.77, z + 0.05), k);
    for (const e of [-0.85, 0, 0.85])
      for (const s of [-1, 1]) spots.table.push(at(x + e, z + s * 0.72, x + e, z, { seat: [F.SEAT, 0.14] }));
    const X = x - m * 2.35;
    // a hearth built up against the wall, and what hangs over it
    b.block(X, 0, z0 + 0.45, 1.1, 0.4, 0.75, { mat: OLD, course: 0.3, seed: q(k, 140) });
    b.block(X, 1.75, z0 + 0.4, 1.15, HIGH - 1.75, 0.66, { mat: DAUB, seed: q(k, 141), tx: 0.55, tz: 0.6, ...no }); // prettier-ignore
    for (let i = 0; i < 4; i++) stick(b, [X - 0.25 + i * 0.16, 0.42, z0 + 0.35], [X - 0.1 + i * 0.07, 0.5, z0 + 0.6], 0.03, { mat: 4, ...no }); // prettier-ignore
    b.block(X, 0.41, z0 + 0.47, 0.42, 0.09, 0.26, { mat: GLOW, ...no, seed: 0.7 });
    drum(b, [X, 0.66, z0 + 0.48], [X, 0.94, z0 + 0.48], 0.19, { ...iron, thin: 1.1 }, 10);
    stick(b, [X, 0.94, z0 + 0.48], [X, 1.8, z0 + 0.48], 0.012, iron);
    spots.pot = at(X, z0 + 1.35, X, z0 + 0.4);
    spots.fire = [X, 0.9, z0 + 0.75];
  }
  // ---- beside the door, a slate with who is to box, and marks somebody has cut into the daub: a stroke for each, and most rows end
  {
    const x = m * (WAY.x - 1.55);
    b.block(x, 1.15, z0 + 0.09, 0.95, 0.75, 0.04, { mat: 0, ...no, course: -1, seed: 0.1 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (q(k, 150 + i * 5 + j) > 0.2) b.block(x - 0.32 + j * 0.2, 1.28 + i * 0.145, z0 + 0.115, 0.13, 0.02, 0.008, { ...rag(5), roll: off(k, 170 + i * 5 + j, 0.12) }); // prettier-ignore
    spots.slate = at(x, z0 + 0.85, x, z0);
    for (let i = 0; i < 23; i++) b.block(-m * (2.2 + 0.075 * (i % 12)), 1.25 - 0.17 * floor(i / 12), z0 + 0.064, 0.014, 0.11, 0.008, { ...iron, roll: off(k, 190 + i, 0.16) }); // prettier-ignore
  }

  // ---- a broom, against the wall where whoever comes in sees it first
  spots.broom = at(m * (WIDE - 0.72), z0 + 1.7, m * WIDE, z0 + 1.7, { is: [m * (WIDE - 0.14), z0 + 1.7], lean: m }); // prettier-ignore

  // ---- the rooms: boards on both sides that stop short of the roof, an opening, straw
  const W = (2 * WIDE) / ROOMS;
  for (let i = 0; i <= ROOMS; i++) {
    const x = -WIDE + i * W;
    if (i && i < ROOMS) for (let j = 0; j < 8; j++) b.block(x + off(k, 200 + i * 9 + j, 0.012), 0, front + 0.15 + j * 0.3, 0.05, 2.1 + 0.14 * q(k, 201 + i * 9 + j), 0.29, { mat: WOOD, seed: q(k, 202 + i * 9 + j) }); // prettier-ignore
    b.block(Math.max(-WIDE + 0.08, Math.min(WIDE - 0.08, x)), 0, front, 0.17, HIGH, 0.17, planks(290 + i));
  }
  b.block(0, 2.12, front, 2 * WIDE, 0.16, 0.13, { ...w, seed: q(k, 300) });
  for (let i = 0; i < ROOMS; i++) {
    const x = -WIDE + (i + 0.5) * W,
      e = q(k, 310 + i) < 0.5 ? -1 : 1, // the opening is on this side of its front
      gap = x + e * (W / 2 - 0.62),
      a = e > 0 ? x - W / 2 : gap + 0.45,
      c = e > 0 ? gap - 0.45 : x + W / 2,
      n = 5,
      z = far - 0.52,
      head = q(k, 320 + i) < 0.5 ? 1 : -1;
    for (let j = 0; j < n; j++) b.block(a + ((c - a) * (j + 0.5)) / n, 0, front, (c - a) / n - 0.01, 2.05 - 0.1 * q(k, 330 + i * 7 + j), 0.045, { mat: WOOD, seed: q(k, 331 + i * 7 + j), roll: off(k, 332 + i * 7 + j, 0.008) }); // prettier-ignore
    if (q(k, 380 + i) < 0.5)
      H.curtain(put(b, gap, 2.05, front + 0.02), k + i, 0.88, 0.5 + 0.5 * q(k, 381 + i), 9);
    F.straw(put(b, x, 0, z), 2.2, 0.95, k + i * 0.13);
    b.block(x - head * 0.2, 0.05, z + 0.02, 1.5, 0.06, 0.72, { ...rag([9, 12, 8, 1, 10, 9][i]), yaw: off(k, 390 + i, 0.07), tx: 0.94, tz: 0.9 }); // prettier-ignore
    // and a nail, on which hangs all they have
    b.block(x + head * 0.7, 1.45, far - 0.02, 0.03, 0.03, 0.09, iron);
    if (i % 2) b.block(x + head * 0.7, 0.95, far - 0.07, 0.4, 0.52, 0.06, { ...rag([5, 1, 7][i >> 1]), tx: 0.6 }); // prettier-ignore
    spots.cells.push({
      x,
      z: far - 1.35,
      way: [gap, front - 0.5],
      into: [gap, front + 0.4],
      bed: { x, y: 0.1, z, yaw: (head * PI) / 2 },
      sits: at(x, far - 0.62, x, front, { y: 0.06 }),
      bench: [gap, front + 0.12],
    });
  }
  for (const [x, z, X, Z] of [
    [-m * 2.9, z0 + 0.42, 0, mid],
    [m * (WIDE - 0.4), mid - 0.4, 0, mid],
    [-m * (WIDE - 0.4), mid + 3.2, 0, mid],
    [m * 3.05, front - 0.3, 0, mid],
  ])
    spots.leans.push(at(x, z, X, Z));
  for (const [x, z] of [[-m * 3.35, mid - 2.3], [m * 3.35, mid + 2.3]]) F.lantern(put(b, x + 0.2, 2.35, z)); // prettier-ignore
  return {
    door: [m * WAY.x, z0 - 0.2],
    front,
    far,
    spots,
    lamps: [
      { at: spots.fire, c: [1.9, 0.85, 0.3], r: 2.4, flicker: 0.09 },
      { at: [m * 3.1, 2.2, mid + 2.1], c: [1.7, 1.05, 0.5], r: 3.2, flicker: 0.05 },
      { at: [0, HIGH - 0.6, mid], c: [1.5, 1.5, 1.45], r: 3.6, flicker: 0.012 },
    ],
  };
}
// From one place to the next, round what stands in the way and in and out of the rooms by their openings.
export function way(plan, o, q) {
  const { spots, front } = plan,
    l = [],
    out = z => z > front,
    of = (x, z) => spots.cells.reduce((a, c) => (abs(c.x - x) < abs(a.x - x) ? c : a));
  if (out(o.z)) l.push(of(o.x).into, of(o.x).way);
  // not across the sand, where two may be at it
  const mid = spots.sand[2],
    a = out(o.z) ? of(o.x).way : [o.x, o.z],
    b = out(q.z) ? of(q.x).way : [q.x, q.z];
  if ((a[1] - mid) * (b[1] - mid) < 0 && abs(a[0] + b[0]) / 2 < 3.6) {
    const e = a[0] + b[0] < 0 ? -1 : 1;
    l.push([e * 3.85, mid + (a[1] < mid ? -2.4 : 2.4)], [e * 3.85, mid + (a[1] < mid ? 2.4 : -2.4)]);
  }
  // nor through the hearth, or over the table, between them and the tub
  if (!l.length && max(a[1], b[1]) < mid - 1.9 && abs(a[0] - b[0]) > 1.2)
    l.push([a[0], mid - 1.85], [b[0], mid - 1.85]);
  if (out(q.z)) l.push(of(q.x).way, of(q.x).into);
  l.push([q.x, q.z]);
  // and round the posts and the sack, on the side that is nearer
  const posts = [...[-1, 1].flatMap(e => [-2.3, 2.3].map(z => [e * 3.35, mid + z])), spots.hangs];
  for (let i = 0, p = [o.x, o.z]; i < l.length; p = l[i++]) {
    const [dx, dz] = [l[i][0] - p[0], l[i][1] - p[1]],
      long = Math.hypot(dx, dz) || 1,
      by = posts
        .map(([x, z]) => [
          ((x - p[0]) * dx + (z - p[1]) * dz) / long,
          ((x - p[0]) * dz - (z - p[1]) * dx) / long,
          x,
          z,
        ]) // prettier-ignore
        .filter(([on, off]) => on > 0.2 && on < long - 0.2 && abs(off) < 0.34)
        .sort((u, v) => u[0] - v[0])[0];
    if (!by) continue;
    const [, off, x, z] = by,
      e = off > 0 ? -0.5 : 0.5;
    l.splice(i, 0, [x + (e * dz) / long, z - (e * dx) / long]);
  }
  return l;
}

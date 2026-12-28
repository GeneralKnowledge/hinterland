// Brewing before somebody's own door, as it was done in most villages: a different house every week, whoever had grain to spare. One day of hot work
// round a tun and a pot, a day in which it is left alone, and then a pole with a bush on it is stuck out over the door, which says that there is ale
// here until it is gone. What stands where, for whoever fills it with people, is aleplace(); what it looks like at each stage is brewday().
//   STAGES: 'mash' it is being made, 'wait' it stands under a cloth, 'ready' the pole is out
// All of it is in the frame of the house (homes.js): front to -z, the door at x `door`.
import { WOOD, IRON, STONE, STRAW, BURNT, GLOW } from './homes.js';
import { drum, mug } from './homestead.js';
import { stick, put, rag, bucket, sack, bench, stool, billets } from './goods.js';
import { rough } from './handmade.js';
import { hash } from './random.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
  T = { mat: STRAW, ...no },
  { cos, sin, PI, floor, hypot, max, min } = Math;
export const TUN = 0.665; // how far from the middle of the tun one stands to stir it

// p: { w, d, seed } the house; k: which brewing this is, so that no two are set up alike.
//   { door, side, tun, fire, stand: [x, z, turned], benches: [{ x, z, yaw, low }], room: [[x, z]] to stand in, serve: [x, z], pole, reach }
export function aleplace(p, k = 0) {
  const h = q => hash(floor(p.seed * 9999) + k * 31, q, 1981),
    door = max(-0.5, min(0.5, p.seed - 0.5)) * p.w * 0.35,
    s = door > 0 ? -1 : 1, // where there is more wall
    F = -p.d / 2,
    X = door + s * (1.55 + 0.35 * h(1)),
    tun = [X, F - 1.75 - 0.4 * h(2)],
    fire = [X + s * (1.65 + 0.35 * h(3)), F - 2.2 - 0.6 * h(4)],
    stand = [X + s * (1.0 + 0.4 * h(5)), F - 0.95 - 0.15 * h(6), 0.25 * (h(7) - 0.5)],
    mid = [X + s * (0.7 + 0.5 * h(8)), F - 3.1 - 0.3 * h(9)],
    hard = [
      [...tun, 1.2],
      [...stand, 1.7],
      [...fire, 1.35],
      [stand[0], stand[1] - 0.95, 1.1],
      [door, F - 0.6, 1.5],
    ],
    benches = [];
  // They stand at the edge of the room there is, and whoever sits on one looks to the middle.
  for (let i = 0, most = 1 + (h(10) < 0.7); i < 24 && benches.length < most; i++) {
    const a = PI + s * (0.5 * (h(11) - 0.5) + (benches.length ? 1.6 : 0) + 0.3 * i * (i % 2 ? 1 : -1)),
      r = 1.45 + 0.4 * h(13 + benches.length) + 0.03 * i,
      q = { x: mid[0] + sin(a) * r, z: mid[1] + cos(a) * r, yaw: a, low: h(15 + benches.length) < 0.3 };
    if (hard.every(o => hypot(o[0] - q.x, o[1] - q.z) > o[2]) && benches.every(o => hypot(o.x - q.x, o.z - q.z) > 1.7)) benches.push(q); // prettier-ignore
  }
  const solid = [[...tun, 0.75], [...stand, 1.25], [...fire, 0.75], ...benches.map(q => [q.x, q.z, 1.0]), [door, F - 0.6, 1.1]], // prettier-ignore
    room = [];
  for (let i = 0; i < 40 && room.length < 7; i++) {
    const a = i * 2.4 + 6 * h(20),
      r = 0.7 + 0.055 * i,
      q = [mid[0] + sin(a) * r, mid[1] + cos(a) * r];
    if (solid.every(o => hypot(o[0] - q[0], o[1] - q[1]) > o[2]) && room.every(o => hypot(o[0] - q[0], o[1] - q[1]) > 0.85)) room.push(q); // prettier-ignore
  }
  return { door, side: s, tun, fire, stand, benches, room, mid, serve: [stand[0], stand[1] - 0.95], pole: [door + s * (0.75 + 0.2 * h(21)), F], h }; // prettier-ignore
}

// The bush: whatever was green nearest, tied to the end of a pole. Its foot at 0, up and out to -z.
function sign(b, h) {
  const out = 1.5 + 0.8 * h(30),
    up = 0.75 + 0.5 * h(31),
    a = [0, 1.72, 0.12],
    e = [0.25 * (h(32) - 0.5), 1.8 + up, -out];
  stick(b, a, e, 0.032, { ...w, thin: 0.7 });
  stick(b, [0, 1.42, 0.02], [e[0] * 0.4, a[1] + up * 0.42, -out * 0.4], 0.02); // what holds it up
  // hung by its cut end, so most of it points down; twigs with their leaves still on, and one or two that stand out
  const dry = h(34) < 0.35,
    n = 30 + floor(14 * h(35)),
    big = 0.24 + 0.1 * h(36);
  for (let i = 0; i < n; i++) {
    const q = r => hash(i, r + floor(h(33) * 999), 1982),
      t = i * 2.4,
      r = big * Math.sqrt((i + 0.5) / n) * (0.8 + 0.5 * q(1)),
      a = [e[0] + 0.25 * cos(t) * r, e[1] - 0.02 - 0.1 * q(2), e[2] + 0.25 * sin(t) * r],
      c = [e[0] + cos(t) * r, e[1] - 0.16 - 0.5 * big * q(3) - 0.9 * (big - r), e[2] + sin(t) * r];
    stick(b, a, c, 0.055 + 0.03 * q(4), rag(dry && i % 3 ? 14 : i % 5 ? 2 : 10, { thin: 0.5, course: 3, seed: 0.2 + 0.7 * q(5) })); // prettier-ignore
  }
  stick(b, [e[0] - 0.06, e[1] - 0.07, e[2]], [e[0] + 0.06, e[1] + 0.05, e[2]], 0.05, rag(5));
}
function tun(b, h, at) {
  const r = 0.34 + 0.05 * h(40),
    top = 0.6 + 0.08 * h(41);
  drum(b, [0, -0.08, 0], [0, top, 0], r, { ...w, thin: 1.1, seed: h(42) }, 12);
  for (const y of [0.1, top - 0.14]) drum(b, [0, y, 0], [0, y + 0.032, 0], r * (1.02 + 0.08 * y), I, 12);
  b.solidOnly(
    [0, top].flatMap(y => [
      [-r, y, -r],
      [r, y, -r],
      [r, y, r],
      [-r, y, r],
    ]),
  );
  if (at === 'mash') drum(b, [0, top - 0.09, 0], [0, top - 0.05, 0], r * 1.02, { ...T, seed: 0.7 }, 12);
  else if (at === 'wait') {
    // under a cloth, with a board and a stone on it so that nothing gets in
    drum(b, [0, top - 0.02, 0], [0, top + 0.035, 0], r * 1.14, rag(5, { seed: 0.6 }), 12);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + h(43);
      b.block(cos(a) * r * 1.13, top - 0.2 - 0.06 * h(44 + i), sin(a) * r * 1.13, 0.2, 0.22, 0.02, { ...rag(5), yaw: PI / 2 - a, tx: 1.1 }); // prettier-ignore
    }
    b.block(0, top + 0.03, 0, r * 1.7, 0.03, 0.2, { ...w, yaw: h(49) * 3 });
    b.block(0.05, top + 0.06, 0, 0.2, 0.12, 0.17, { mat: STONE, course: -2, ...no, yaw: h(50), tx: 0.8, tz: 0.8 }); // prettier-ignore
  } else {
    // what is left at the bottom goes to the pigs
    drum(b, [0, 0.1, 0], [0, 0.17, 0], r, { ...T, seed: 0.35 }, 12);
    stick(b, [r * 0.6, 0.2, 0.05], [r * 1.05, 1.15, -0.12], 0.017, { ...w, thin: 0.8 });
  }
}
function pot(b, h, hot) {
  const n = 7 + floor(4 * h(60)),
    R = 0.46 + 0.1 * h(61);
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5 * h(62 + i)) / n) * 2 * PI;
    b.block(cos(a) * R, -0.08, sin(a) * R, 0.24 + 0.1 * h(70 + i), 0.2 + 0.1 * h(80 + i), 0.2, { mat: STONE, course: -2, yaw: 1.57 - a, tx: 0.75, tz: 0.75, solid: i % 3 === 0 }); // prettier-ignore
  }
  b.block(0, -0.04, 0, 0.7, 0.07, 0.7, { mat: BURNT, ...no, yaw: 0.6 });
  billets(b, hot ? 4 : 1, 0.2, floor(h(63) * 99));
  if (!hot) return;
  for (let i = 0; i < 4; i++) b.block(0.12 * cos(i * 1.7), 0.03, 0.12 * sin(i * 1.7), 0.17, 0.1, 0.13, { mat: GLOW, ...no, yaw: i }); // prettier-ignore
  const a0 = h(64) * 2;
  for (let i = 0; i < 3; i++) {
    const a = a0 + i * 2.094;
    stick(b, [cos(a) * 0.72, -0.05, sin(a) * 0.72], [-cos(a) * 0.05, 1.5 + 0.1 * h(65 + i), -sin(a) * 0.05], 0.026); // prettier-ignore
  }
  stick(b, [0, 1.42, 0], [0, 0.78, 0], 0.008, I);
  drum(b, [0, 0.3, 0], [0, 0.46, 0], 0.2, { ...I, thin: 1.3 }, 10);
  drum(b, [0, 0.46, 0], [0, 0.7, 0], 0.26, { ...I, thin: 0.96 }, 10);
  drum(b, [0, 0.67, 0], [0, 0.705, 0], 0.245, rag(9, { seed: 0.4 }), 10);
}
// Casks on a stand, the one that is tapped with its foot to -z.
function casks(b, h) {
  const n = 1 + (h(90) < 0.6);
  for (const e of [-1, 1]) drum(b, [-0.45 * n, 0.14, e * 0.24], [0.45 * n, 0.14 + 0.03 * (h(91) - 0.5), e * 0.24], 0.075); // prettier-ignore
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.76,
      r = 0.25 + 0.05 * h(92 + i),
      y = 0.2 + r,
      o = { ...w, seed: h(94 + i) };
    drum(b, [x, y, -0.4], [x, y, -0.13], r * 0.82, { ...o, thin: 1.2 }, 10);
    drum(b, [x, y, -0.13], [x, y, 0.13], r, o, 10);
    drum(b, [x, y, 0.4], [x, y, 0.13], r * 0.82, { ...o, thin: 1.2 }, 10);
    for (const z of [-0.37, -0.14, 0.11, 0.34]) drum(b, [x, y, z], [x, y, z + 0.028], r * (0.86 + 0.18 * (Math.abs(z) < 0.2)), I, 10); // prettier-ignore
    if (!i) {
      stick(b, [x, y - r * 0.55, -0.38], [x, y - r * 0.55, -0.52], 0.02);
      stick(b, [x, y - r * 0.4, -0.48], [x, y - r * 0.75, -0.48], 0.013);
    }
  }
  const X = 0.42 * n;
  b.solidOnly([[-X, 0, -0.4], [X, 0, -0.4], [X, 0, 0.4], [-X, 0, 0.4], [-X, 0.75, -0.4], [X, 0.75, -0.4], [X, 0.75, 0.4], [-X, 0.75, 0.4]]); // prettier-ignore
  for (let i = 0; i < 2 + floor(3 * h(96)); i++) mug(put(b, (h(97 + i) - 0.5) * 0.8 * n, 0.2 + 0.0 * i, -0.3 + 0.03 * i, i), i, i === 0); // prettier-ignore
}

// b in the frame of the house, y 0 the ground at its door; g(x, z): how high the ground is there. at: one of STAGES.
export function brewday(b, p, k, at, g = () => 0) {
  const o = aleplace(p, k),
    { h } = o,
    on = (x, z, yaw = 0) => put(b, x, g(x, z), z, yaw);
  rough(b, h(99), q => {
    const at2 = (x, z, yaw = 0) => put(q, x, g(x, z), z, yaw);
    tun(at2(...o.tun), h, at);
    if (at === 'mash') {
      sack(at2(o.stand[0], o.stand[1] + 0.1, h(100)), 14);
      if (h(101) < 0.6) sack(at2(o.stand[0] + 0.5 * o.side, o.stand[1] - 0.05, 2 * h(102)), 5);
      bucket(at2(o.tun[0] + 0.62 * o.side, o.tun[1] + 0.35, h(103)));
      if (h(104) < 0.5) bucket(at2(o.fire[0] - 0.3, o.fire[1] - 0.95, h(105)), h(106) < 0.3);
    }
    if (at === 'ready') {
      for (const s of o.benches) {
        if (s.low)
          for (const x of [-0.42, 0.42]) stool(put(q, s.x + cos(s.yaw) * x, g(s.x, s.z), s.z - sin(s.yaw) * x, s.yaw + x)); // prettier-ignore
        else bench(at2(s.x, s.z, s.yaw));
      }
      sign(put(q, o.pole[0], 0, o.pole[1]), h);
    }
  });
  pot(on(...o.fire), h, at === 'mash');
  if (at === 'ready') casks(on(o.stand[0], o.stand[1], o.stand[2]), h);
  return o;
}

// The place out at the back of a house where nobody lingers. Everybody made their own out of what was left over: a hut of boards that leans, three sides of
// wattle with a cloth, a rail over a ditch behind some branches, or only a spade and a spot behind a bush. When the pit is full it is filled in and
// another is dug a few steps on; the old one stays to be seen, and nothing grows better than on it.
//   spots(house, k, n, ok)            up to n places for it, the first the oldest: behind the house, in its own frame (its front looks to -z)
//   outhouse(b, { k, means, years, sort, g, pits })   draws one that stands about (0, 0) and opens to -z; pits: where it stood before
//                                     Gives { sort, green, door: where one stands before it }
import { hash } from './random.js';
import { STONE, WOOD, THATCH, STRAW, EARTH, BURNT } from './stuff.js';
import { put, stick, rag, bucket, spade } from './goods.js';
import { grassy } from './climbers.js';
import { crooked } from './handmade.js';

const { floor, cos, sin, hypot, atan2, max, abs } = Math,
  no = { solid: false },
  W = { mat: WOOD },
  w = { mat: WOOD, ...no },
  DARK = { mat: BURNT, ...no };
// What sort somebody makes: who has little makes do with less.
export const sortOf = (k, means = 0.3) => {
  const u = hash(k, 1, 1901) + 0.45 * (means - 0.3);
  return u > 0.5 ? 'hut' : u > 0.3 ? 'wattle' : u > 0.13 ? 'rail' : 'bush';
};
// half, deep: half the house's length and depth; from, to: how far off. ok(x, z): whether the ground there is free, dry and level.
export function spots({ half, deep, from = 6.5, to = 11 }, k, n, ok) {
  const l = [];
  for (let i = 0; i < 80 && l.length < n; i++) {
    const a = (hash(k, i, 1902) - 0.5) * 3.7, // round the back, from one side to the other
      r = from + (to - from) * hash(k, i, 1903),
      x = sin(a) * r,
      z = cos(a) * r;
    if (abs(x) < half + 2.4 && z < deep + 3) continue;
    if (l.some(p => hypot(p.x - x, p.z - z) < 2.3) || !ok(x, z)) continue;
    l.push({ x, z, yaw: atan2(x, z) + 0.7 * (hash(k, i, 1904) - 0.5) });
  }
  return l;
}
// Which of them is in use after so many years: [the one, those before it].
export function inUse(l, k, years) {
  const n = floor(years / 3 + 2.4 * hash(k, 2, 1901)), // when all have been used, the first has long been good earth again
    now = l[n % l.length];
  return [
    now,
    [n - 2, n - 1]
      .filter(i => i >= 0)
      .map(i => l[i % l.length])
      .filter((p, i, a) => p !== now && a.indexOf(p) === i),
  ];
}
export function outhouse(b, { k, means = 0.3, years = 1, sort = sortOf(k, means), g = () => 0, pits = [] }) {
  const h = i => hash(k, i, 1905),
    lawn = [],
    P = (x, z, yaw = 0) => put(b, x, g(x, z), z, yaw),
    tall = 1.85 + 0.25 * h(1),
    wide = 0.98 + 0.2 * h(2),
    deep = 1.05 + 0.25 * h(3),
    low = Math.min(g(-wide / 2, 0), g(wide / 2, 0), g(0, deep / 2), g(0, -deep / 2)),
    // a few stalks round something: where nettles like it
    nettles = (x, z, r, n) => {
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + h(200 + i),
          q = r * (0.35 + 0.75 * h(210 + i)),
          [X, Z] = [x + cos(a) * q, z + sin(a) * q],
          s = 0.2 + 0.12 * h(220 + i);
        lawn.push([[-s, -s], [s, -s], [s, s], [-s, s]].map(([u, v]) => [X + u, g(X + u, Z + v) + 0.02, Z + v])); // prettier-ignore
      }
    };
  if (sort === 'hut') {
    const lean = h(4) < 0.4 ? 3.4 : 1.2,
      gable = h(5) < 0.35,
      roof = h(6) < 0.45 ? 'boards' : h(6) < 0.75 ? 'turf' : 'straw',
      shut = h(7) < 0.4,
      back = gable ? tall : tall - 0.28;
    crooked(
      b,
      { seed: h(8), years: 0.9, means: 0.1, W: wide, D: deep, H: tall, top: tall + 0.4, much: lean },
      b => {
        // prettier-ignore
        const boards = (n, at, high, q) => {
        for (let i = 0; i < n; i++) {
          if (h(q + i) < 0.05) continue; // one is missing, and nobody has seen to it
          at((i + 0.5) / n - 0.5, 0.94 / n, high - 0.1 * h(q + i + 10), { ...w, seed: h(q + i + 20), course: h(q + i + 30) < 0.15 ? 0.7 : 0 }); // prettier-ignore
        }
      };
        boards(5, (u, s, H, m) => b.block(u * wide, low - 0.2, deep / 2, s * wide, H - low + 0.2, 0.035, m), back, 20); // prettier-ignore
        for (const e of [-1, 1])
        boards(4, (u, s, H, m) => b.block((e * wide) / 2, low - 0.2, u * deep, 0.035, H - low + 0.2, s * deep, m), tall - 0.14, 60 + 40 * e); // prettier-ignore
        for (const x of [-wide / 2, wide / 2])
        for (const z of [-deep / 2, deep / 2]) b.block(x, g(x, z) - 0.4, z, 0.085, tall + 0.4 - g(x, z) - (z > 0 ? tall - back : 0), 0.085, W); // prettier-ignore
        b.block(0, tall - 0.12, -deep / 2, wide, 0.1, 0.07, w);
        // walls to bump into
        b.solidOnly([[-wide / 2, 0, deep / 2 - 0.04], [wide / 2, 0, deep / 2 - 0.04], [wide / 2, 0, deep / 2 + 0.04], [-wide / 2, 0, deep / 2 + 0.04]].flatMap((p, i, l) => (i ? [] : [...l, ...l.map(q => [q[0], back, q[2]])])), WOOD); // prettier-ignore
        for (const e of [-1, 1]) {
          const x = (e * wide) / 2,
          l = [[x - 0.04, 0, -deep / 2], [x + 0.04, 0, -deep / 2], [x + 0.04, 0, deep / 2], [x - 0.04, 0, deep / 2]]; // prettier-ignore
          b.solidOnly([...l, ...l.map(q => [q[0], tall - 0.2, q[2]])], WOOD);
        }
        // the door, on two straps of leather
        const a = shut ? 0.03 : 0.5 + 1.1 * h(9),
          D = put(b, -wide / 2 + 0.05, 0, -deep / 2 - 0.03, a),
          dw = wide - 0.12;
        for (let i = 0; i < 4; i++)
        D.block((dw * (i + 0.5)) / 4, 0.09 + 0.05 * h(130 + i), 0, dw / 4 - 0.014, tall - 0.34 - 0.08 * h(134 + i), 0.035, { ...w, seed: h(138 + i), solid: shut && !i }); // prettier-ignore
        for (const y of [0.35, tall - 0.6]) D.block(dw / 2, y, 0.03, dw - 0.05, 0.1, 0.03, { ...w, seed: h(142), roll: 0.03 * (h(143) - 0.5) }); // prettier-ignore
        if (h(10) < 0.5) D.block(dw * 0.52, tall - 0.62, -0.022, 0.13, 0.13, 0.008, { ...DARK, roll: 0.785 }); // cut out to let some light in
        // the seat, and the hole
        b.block(0, low - 0.1, deep / 2 - 0.27, wide - 0.08, 0.5 - low, 0.5, W);
        b.block(0, 0.4, deep / 2 - 0.27, 0.3, 0.012, 0.28, DARK);
        if (h(11) < 0.6) stick(b, [wide * 0.3, 0.42, deep / 2 - 0.12], [wide * 0.32, 0.47, deep / 2 - 0.38], 0.06, { mat: STRAW, ...no }); // prettier-ignore
        // overhead
        const o = 0.16 + 0.1 * h(12),
          X = wide / 2 + o,
          Z = deep / 2 + o,
          mat = roof === 'turf' ? { mat: EARTH } : roof === 'straw' ? { mat: THATCH } : W,
          th = roof === 'boards' ? 0.04 : 0.13;
        const sheet = c => {
          b.hex([...c, ...c.map(p => [p[0], p[1] + th, p[2]])], { ...mat, seed: h(13) });
          if (roof === 'turf') lawn.push(c.map(p => [p[0], p[1] + th, p[2]]));
        };
        if (gable) {
        for (const e of [-1, 1]) sheet([[-0.01 * e, tall + 0.38, -Z], [e * X, tall - 0.12, -Z], [e * X, tall - 0.12, Z], [-0.01 * e, tall + 0.38, Z]]); // prettier-ignore
        for (const z of [-deep / 2, deep / 2]) b.block(0, tall - 0.06, z, wide, 0.42, 0.03, { ...w, tx: 0.08 });
      } else sheet([[-X, tall + 0.04, -Z], [X, tall + 0.02, -Z], [X, back - 0.06, Z], [-X, back - 0.04, Z]]); // prettier-ignore
        if (roof === 'boards' && !gable)
        for (let i = 0; i < 3; i++) b.block((h(150 + i) - 0.5) * wide, tall - 0.05, (h(153 + i) - 0.3) * deep * 0.6, 0.2, 0.13, 0.17, { mat: STONE, ...no, yaw: 6 * h(156 + i), tx: 0.7, tz: 0.7 }); // prettier-ignore
      },
    );
    if (h(4) < 0.4) {
      // it has begun to go, and somebody has put a pole against it
      const e = h(8) < 0.5 ? -1 : 1;
      stick(b, [e * (wide / 2 + 0.75), g(e * (wide / 2 + 0.75), 0.2), 0.2], [e * (wide / 2 + 0.05), tall * 0.8, 0.1], 0.04, w); // prettier-ignore
    }
  } else if (sort === 'wattle') {
    const high = 1.3 + 0.3 * h(14),
      R = 0.72 + 0.15 * h(15),
      n = 7,
      at = i => [cos(0.35 + (i / (n - 1)) * 2.45) * R, sin(0.35 + (i / (n - 1)) * 2.45) * R * 1.15 - 0.2];
    for (let i = 0; i < n; i++) {
      const [x, z] = at(i);
      stick(b, [x, g(x, z) - 0.3, z], [x + 0.08 * (h(20 + i) - 0.5), high + 0.18 * h(30 + i), z], 0.03, w);
      if (!i) continue;
      const [a, c] = at(i - 1);
      for (let j = 0; j < 9; j++) {
        const y = 0.08 + (j * (high - 0.15)) / 9 + 0.03 * h(j + 9 * i),
          s = 0.035 * ((i + j) % 2 ? 1 : -1);
        stick(b, [a, g(a, c) + y, c + s], [x, g(x, z) + y + 0.02, z - s], 0.022, {
          ...w,
          seed: h(40 + j),
          thin: 1,
        });
      }
      b.solidOnly([[a, 0, c - 0.05], [x, 0, z - 0.05], [x, 0, z + 0.05], [a, 0, c + 0.05]].flatMap((p, q, l) => (q ? [] : [...l, ...l.map(v => [v[0], high, v[2]])])), WOOD); // prettier-ignore
    }
    const [x0, z0] = at(0),
      [x1, z1] = at(n - 1);
    stick(b, [x0, high + 0.12, z0], [x1, high + 0.08, z1], 0.025, w);
    b.block((x0 + x1) / 2 + 0.2, 0.28, (z0 + z1) / 2, abs(x0 - x1) * 0.52, high - 0.2, 0.025, rag([3, 1, 13, 7][floor(4 * h(16))], { roll: 0.03 })); // prettier-ignore
    b.block(0, low - 0.1, 0.32, 0.95, 0.44 - low, 0.34, W).block(0, 0.34, 0.32, 0.28, 0.012, 0.22, DARK);
    if (h(17) < 0.5) for (let i = 0; i < 6; i++) stick(b, [-0.8 + 0.3 * i, high + 0.12, -0.25 + 0.1 * h(50 + i)], [-0.7 + 0.28 * i, high + 0.2, 0.85], 0.03, { ...w, seed: h(60 + i) }); // prettier-ignore
  } else if (sort === 'rail') {
    // a ditch, and a rail to sit on over it, polished by use
    b.block(0, low - 0.1, 0.32, 1.7, 0.115 - low, 0.55, DARK);
    for (let i = 0; i < 6; i++) b.block(-0.9 + 0.36 * i, low - 0.15, 0.82 + 0.1 * h(20 + i), 0.45, 0.3 + 0.12 * h(30 + i) - low, 0.4, { mat: EARTH, ...no, tx: 0.5, tz: 0.4, yaw: h(40 + i) }); // prettier-ignore
    for (const e of [-1, 1]) {
      stick(b, [e * 0.85, g(e * 0.85, 0) - 0.3, 0.02], [e * 0.8, 0.5, 0.06], 0.045, w);
      stick(b, [e * 0.72, g(e * 0.72, 0) - 0.3, 0.14], [e * 0.86, 0.52, 0.04], 0.035, w);
    }
    stick(b, [-1.05, 0.44, 0.05], [1.02, 0.47, 0.05], 0.05, { ...w, thin: 0.9 });
    // branches stuck in the ground on the side where the house is
    for (let i = 0; i < 9; i++) {
      const x = -1.15 + 0.29 * i,
        z = -0.75 + 0.12 * h(50 + i);
      stick(b, [x, g(x, z) - 0.2, z], [x + 0.3 * (h(60 + i) - 0.5), 1.05 + 0.5 * h(70 + i), z + 0.1], 0.026, { ...w, seed: h(80 + i) }); // prettier-ignore
      lawn.push([[x - 0.16, 0.5 + 0.5 * h(90 + i), z], [x + 0.16, 0.55 + 0.4 * h(90 + i), z], [x + 0.18, 0.85 + 0.3 * h(95 + i), z + 0.08], [x - 0.14, 0.9 + 0.3 * h(95 + i), z + 0.08]]); // prettier-ignore
    }
  } else {
    // nothing at all, but one can see where
    b.block(0, low - 0.1, 0.1, 0.42, 0.115 - low, 0.34, { ...DARK, yaw: 0.3 });
    b.block(0.1, low - 0.1, 0.55, 0.7, 0.26 - low, 0.45, { mat: EARTH, ...no, tx: 0.4, tz: 0.4 });
    nettles(0, 0.4, 1.1, 9);
  }
  // what stands by it: a spade for the ashes, a bucket, dry moss on a stick
  const e = h(18) < 0.5 ? -1 : 1;
  if (sort !== 'hut' || h(19) < 0.6) spade(P(e * (wide / 2 + 0.3), 0.15, 1.2), 0.1);
  if (h(21) < 0.55) bucket(P(-e * (wide / 2 + 0.32), -0.45, h(22) * 6));
  if (h(23) < 0.5 && sort !== 'hut') {
    const [x, z] = [-e * 0.75, -0.1];
    stick(b, [x, g(x, z) - 0.1, z], [x, g(x, z) + 0.75, z], 0.016, w);
    b.block(x, g(x, z) + 0.6, z, 0.16, 0.2, 0.15, { mat: STRAW, ...no, tx: 0.6, tz: 0.6 });
  }
  nettles(0, deep / 2 + 0.35, 0.8, years > 1 ? 6 : 3);
  // where it was before
  pits.forEach(({ x, z }, i) => {
    const y = g(x, z),
      old = pits.length - i; // the first is the oldest: it has sunk in
    b.block(x, y - 0.2, z, 1.25, 0.2 + 0.26 / old, 1.05, { mat: EARTH, tx: 0.55, tz: 0.5, yaw: 6 * h(160 + i), ...no }); // prettier-ignore
    nettles(x, z, 0.75, 11);
    if (h(170 + i) < 0.5) stick(b, [x - 0.5, y + 0.12, z + 0.2], [x + 0.6, y + 0.16, z - 0.1], 0.07, { ...w, seed: h(171) }); // prettier-ignore
  });
  return {
    sort,
    green: lawn.length ? grassy(lawn, { seed: 0.05 + 0.9 * h(24), per: 9 }) : null,
    door: [0, -deep / 2 - 0.75],
  };
}

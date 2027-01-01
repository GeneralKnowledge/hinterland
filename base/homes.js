// What people have built, drawn from how their world (world.js) stands: houses, stores, fields, graves, banners, the span over the bridge, and
// what is left lying about when things have gone badly. Nothing here decides anything. It reads the world and shows it.
import * as THREE from './vendor/three.module.min.js';
import { Mason, given } from './blocks.js';
import { homeV, homeF, glowV, glowF } from './glsl-folk.js';
import { overgrow, leafMat, leafShade } from './climbers.js';
import { Puffs } from './water.js';
import { about, hash, smooth } from './random.js';
import { YEAR } from './world.js';
import { plate, filled, marked } from './patches.js';
import { ordered, lodging } from './again.js';
import { STONE, DAUB, WOOD, THATCH, BURNT, GLOW, STRAW, IRON, EARTH, OLD, windowOf } from './stuff.js';
import { put, stick, rock, firestones } from './goods.js';
import {
  heap,
  of,
  crooked,
  shifted,
  boards,
  prop,
  door,
  shutters,
  keepsakes,
  trinket,
  fence,
  fenceFor,
  rick,
  rough,
} from './handmade.js';
import { lasting, PICKED } from './salvage.js';

export { STONE, DAUB, WOOD, THATCH, BURNT, GLOW, STRAW, IRON, EARTH, OLD, windowOf };
// Dyes there are to be had: ochre, slate, moss, madder, indigo, bone, plum, teal, soot, clay, olive, rust, ash blue, wine, straw, black.
export const DYES = [
  0x85693a, 0x4a5058, 0x2f4a26, 0x6e2a1f, 0x262f52, 0xa39a84, 0x4a2a44, 0x1f4c4a, 0x2c2a28, 0x9a5f45,
  0x55562a, 0x7c3f1c, 0x5d7280, 0x481a24, 0xa08a50, 0x16151a,
];
// Which dye and which sign a people goes by. A setting may say (dye, sign); peoples that come to be later take whatever is to hand.
export function colours(world, f) {
  const d = world.def(f),
    k = d?.colour ?? 0;
  return { dye: d?.dye ?? 3 + (k % 13), sign: d?.sign ?? d?.dye ?? 3 + (Math.floor(k / 13) % 6) };
}
// Under whose crown a town is, for the banner on its pole: { dye, sign }, or null where there is none but its own people.
const crown = (world, id) => {
  const c = world.books?.[id]?.().crown;
  return c?.dye === undefined ? null : c;
};
export const cloth = (world, f) => {
  const c = colours(world, f);
  return { mat: 10 + c.dye, glyph: c.sign + 1 };
};
const turn = (d, x, z) => {
  const c = Math.cos(d.yaw),
    s = Math.sin(d.yaw);
  return [d.x + x * c + z * s, d.z - x * s + z * c];
};
// Where each house of a place stands, the same however many there are. No two places are laid out alike: the first house stands where the first
// people liked it, and each one after it is put where it suited somebody then: on the road, or beside a neighbour, or on the side towards which
// this place has always grown. So some are a row along a road, some a huddle, some a few yards far apart, and the fire is seldom in the middle.
export function plots(h, road, most = 10) {
  const l = [],
    H = (i, k) => hash(Math.round(h.x) + i * 7, Math.round(h.z) - i * 13, k),
    clear = (x, z, r) =>
      Math.hypot(x, z) > r + 6.5 &&
      road(h.x + x, h.z + z) > r - 1.2 &&
      h.fields.every(f => Math.abs(x - f.x) > f.w + r - 2 || Math.abs(z - f.z) > f.d + r - 2) &&
      (h.spots ?? []).every(p => Math.hypot(p.x - x, p.z - z) > p.r + r) &&
      l.every(p => Math.hypot(p.x - x, p.z - z) > r + p.r),
    grows = H(1, 811) * 6.283, // the side towards which it has grown, how much so, how near they like to be to each other, and to the road
    much = 0.05 + 0.3 * H(2, 811),
    close = 1.5 + 7 * H(3, 811) ** 1.5,
    onRoad = H(4, 811) < 0.65 ? 0.5 + 0.7 * H(5, 811) : 0.1,
    gx = Math.cos(grows),
    gz = Math.sin(grows);
  for (let n = 0; n < most; n++) {
    const big = n ? 4.4 : 5.6;
    let best = null,
      e = 1e9;
    for (let i = 0; i < 90; i++) {
      const a = H(n * 100 + i, 812) * 6.283,
        q = n ? 11 + 30 * Math.sqrt(H(n * 100 + i, 813)) : 13 + 5 * H(i, 813),
        x = Math.cos(a) * q,
        z = Math.sin(a) * q;
      if (q > 41 || !clear(x, z, big)) continue;
      const way = Math.min(24, road(h.x + x, h.z + z)),
        gap = l.length ? Math.min(...l.map(p => Math.hypot(p.x - x, p.z - z) - p.r - big)) : 0,
        v =
          0.16 * q -
          much * (x * gx + z * gz) +
          onRoad * Math.abs(way - big - 1.5) * (way < 24 ? 1 : 0.7) +
          0.55 * Math.abs(gap - close) +
          3 * H(n * 100 + i, 814);
      if (v < e) {
        e = v;
        best = { x, z, way };
      }
    }
    if (!best) break;
    // The door looks at the road where that is near, otherwise at the nearest neighbour's yard or at the fire, and never quite straight.
    const { x, z, way } = best,
      t = 0.8,
      R = (u, v) => road(h.x + x + u, h.z + z + v),
      near =
        l.length && l.reduce((a, p) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(a.x - x, a.z - z) ? p : a)),
      [u, w] =
        way < 13 && onRoad > 0.2
          ? [R(t, 0) - R(-t, 0), R(0, t) - R(0, -t)]
          : near && H(n, 815) < 0.35
            ? [x - near.x, z - near.z]
            : [x, z];
    l.push({
      x,
      z,
      r: big,
      yaw: Math.atan2(u, w) + (H(n, 816) - 0.5) * 0.6,
      w: n ? 4.9 + 1.7 * H(n, 817) : 7.8 + 0.8 * H(n, 817),
      d: n ? 4 + 0.7 * H(n, 818) : 4.8 + 0.4 * H(n, 818),
      h: n ? 1.9 + 0.4 * H(n, 819) : 2.35 + 0.3 * H(n, 819),
      seed: H(n, 820),
    });
  }
  return l;
}
// How many of its house spots have a house on them now, never less than one. After those that are meant for houses come the outer ones, where somebody who has
// none may put up a hut (trade.js says how many).
export const standing = h => Math.max(1, Math.min(h.plots.length, h.world?.s.places[h.id]?.houses ?? 99));
export const isHut = (h, i, q) => {
  const first = h.plots.filter(p => !p.out).length + (q.more ?? 0);
  return i >= first && i < first + (q.huts ?? 0);
};
// What such a family builds: small, low and crooked, of whatever was to be had.
export const hut = p => ({ ...p, w: 3 + 0.9 * p.seed, d: 2.6 + 0.5 * p.seed, h: 1.5 + 0.2 * p.seed });
// How far from the fire the wall of a place runs, towards a. It goes from stake to stake, straight, round what there is to keep: the outermost
// houses, the store, the well, the graves. Where nothing stands it cuts across, so it has corners where houses have corners, and is never a circle.
export function wallOf(h) {
  const H = (i, k) => hash(Math.round(h.x) + i * 5, Math.round(h.z) - i * 3, k),
    all = [
      ...h.plots.slice(0, Math.max(standing(h), h.plots.filter(p => !p.out).length)).map(p => ({ x: p.x, z: p.z, r: p.r + 2.5 })), // prettier-ignore
      ...[h.store, h.pile, h.well, h.graves].filter(Boolean).map(p => ({ x: p.x, z: p.z, r: 5.5 })),
      { x: 0, z: 0, r: 11 },
    ].flatMap((p, i) => {
      const t = 6.283 * H(i, 824);
      return [0, 1, 2, 3, 4].map(k => {
        const a = t + k * 1.2566,
          r = p.r * (1 + 0.35 * H(i * 5 + k, 825));
        return [p.x + Math.cos(a) * r, p.z + Math.sin(a) * r];
      });
    });
  // the string round all of them
  all.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const turn = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]),
    half = l => {
      const o = [];
      for (const p of l) {
        while (o.length > 1 && turn(o.at(-2), o.at(-1), p) <= 0) o.pop();
        o.push(p);
      }
      o.pop();
      return o;
    },
    line = [...half(all), ...half([...all].reverse())];
  return a => {
    const c = Math.cos(a),
      s = Math.sin(a);
    let far = 11;
    line.forEach(([x, z], i) => {
      const [u, w] = line[(i + 1) % line.length],
        dx = u - x,
        dz = w - z,
        det = c * dz - s * dx;
      if (Math.abs(det) < 1e-9) return;
      const r = (x * dz - z * dx) / det,
        t = (x * s - z * c) / det;
      if (r > 0 && t >= 0 && t <= 1) far = Math.max(far, r);
    });
    return far;
  };
}
// Everything a place needs room for, once: h has { id, x, z, y, side, fields }. road(x, z): how far the nearest road is.
// homes: the house spots, where the place has a plan (township.js); without one they are found here, `most` of them.
export function layOut(h, road, most, homes) {
  h.plots = homes ? homes.map(p => ({ ...p })) : plots(h, road, most);
  h.yaw = 0;
  const turned = 6.283 * hash(Math.round(h.x), Math.round(h.z), 821);
  // each on a side of its own and as near as it happened to suit them, so that no two greens are the same one turned round
  const own = k => hash(Math.round(h.x) + k, Math.round(h.z), 824);
  const free = (h.free = (r0, r, k) => {
    for (let i = 0; i < 90; i++) {
      const a = i * 2.399 + 6.283 * own(k),
        q = r0 * (0.9 + 0.5 * own(k + 20)) + i * 0.12,
        x = Math.cos(a) * q,
        z = Math.sin(a) * q;
      if (
        road(h.x + x, h.z + z) > r + 1.5 &&
        h.plots.every(p => Math.hypot(p.x - x, p.z - z) > p.r + r) &&
        h.fields.every(f => Math.abs(x - f.x) > f.w + r || Math.abs(z - f.z) > f.d + r) &&
        (h.spots ?? []).every(p => Math.hypot(p.x - x, p.z - z) > p.r + r)
      )
        return ((h.spots ??= []).push({ x, z, r }), { x, z });
    }
    return { x: 20, z: 20 };
  });
  h.store = free(11, 3, 1);
  h.pile = free(12, 2.6, 3);
  h.dig = free(20, 3.5, 5);
  h.graves = free(33, 6, 2);
  const pole = 3 + 2.2 * own(9);
  h.pole = { x: pole * Math.cos(turned), z: pole * Math.sin(turned) };
}

// One house, p: { x, z, yaw, w, d, h, seed } in the frame of its place, y 0 the yard, front to -z of its own.
// o: gone (0 to 1, how far it has fallen in since they left), burnt, years and means (see handmade.js), dye (whose colour the door has),
// by: who mended it after it had stood empty, or built it in the way of their own, { build: { fill, roof, dye }, all } (again.js).
export function house(b, p, o) {
  const { w, d, h, seed } = p,
    H = of(seed),
    me = put(b, p.x, 0, p.z, p.yaw),
    gone = o.gone ?? 0,
    years = Math.min(1, (o.years ?? 0.25 + 0.7 * H(41)) + gone * 0.5),
    means = gone ? 0 : (o.means ?? 0.15 + 0.6 * H(42)),
    r = rises(p),
    at = Math.max(-0.5, Math.min(0.5, seed - 0.5)) * w * 0.35,
    wall = o.burnt ? 0.4 + 0.7 * seed : h * (gone > 0.75 ? 0.75 : 1),
    foot = Math.min(wall, 0.85);
  if (o.burnt) {
    me.block(0, -1, 0, w, foot + 1, d, { mat: STONE, tx: 0.985, tz: 0.98 });
    const k = Math.round(seed * 999);
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
      [0, -1],
    ])
      if (hash(k, x * 3 + z, 821) > 0.2)
        me.block(x * (w / 2 - 0.2), 0, z * (d / 2 - 0.2), 0.2, 1 + 1.9 * hash(k, x + z * 5, 822), 0.2, {
          mat: BURNT,
          pitch: 0.12 * z,
          roll: 0.14 * x,
          solid: false,
        });
    me.block(0.3, wall - 0.3, 0.2, w * 0.7, 0.24, 0.22, { mat: BURNT, yaw: 0.6, roll: 0.25, solid: false });
    me.block(-0.6, 0, 0, w * 0.6, wall * 0.45, d * 0.6, { mat: BURNT, tx: 0.6, tz: 0.5, solid: false });
    return;
  }
  const how = { seed, years, means, W: w, D: d, H: wall, top: wall + r };
  if (gone > 0.55) return crooked(me, how, q => shell(q, { w, d, h, r, at, H, gone }));
  crooked(me, how, q =>
    frame(q, { w, d, wall, foot, r, at, H, gone, years, means, seed, dye: o.dye ?? null, by: o.by ?? null }),
  );
}
// A house nobody has lived in for more than a year: the roof has gone in, and the walls come after it, the corners last. One can walk in at the door.
// foot, walls: what its lower and its upper walls are made of.
export function shell(
  b,
  { w, d, h, r, at, H, gone, foot = { mat: STONE }, walls = { mat: DAUB }, low = 0.85 },
) {
  const no = { solid: false },
    left = 1.15 - 0.75 * gone, // how much of the upper walls
    T = 0.34,
    side = (x0, z0, x1, z1, k) => {
      const L = Math.hypot(x1 - x0, z1 - z0),
        n = Math.max(2, Math.round(L / 1.1)),
        yaw = Math.atan2(z0 - z1, x1 - x0);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n,
          x = x0 + (x1 - x0) * u,
          z = z0 + (z1 - z0) * u,
          end = Math.abs(u - 0.5) * 2, // the corners hold one another up
          q = H(300 + k * 20 + i),
          up = low * (0.55 + 0.5 * q);
        b.block(x, -1, z, L / n + 0.03, 1 + up, T + 0.08, { ...foot, yaw, tx: 0.97, tz: 0.92, seed: q });
        const t = h * clamp01(left * (0.35 + 0.75 * end) + 0.5 * (H(310 + k * 20 + i) - 0.5)) - up;
        if (t > 0.25) b.block(x, up, z, (L / n) * 0.98, t, T * 0.8, { ...walls, yaw, tx: 0.72 + 0.25 * q, tz: 0.8, seed: q, course: -0.4 }); // prettier-ignore
      }
    },
    X = w / 2 - T / 2,
    Z = d / 2 - T / 2;
  if (at - 0.6 > -X + 0.3) side(-X, -Z, at - 0.6, -Z, 0);
  if (at + 0.6 < X - 0.3) side(at + 0.6, -Z, X, -Z, 1);
  side(X, -Z, X, Z, 2);
  side(X, Z, -X, Z, 3);
  side(-X, Z, -X, -Z, 4);
  const timber = { mat: WOOD, ...no, course: -0.3 };
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const q = H(400 + x * 2 + z);
      if (q > gone * 0.75)
        b.block(x * X, 0, z * Z, 0.19, h * (0.6 + 0.45 * q), 0.19, {
          ...timber,
          roll: 0.07 * x * q,
          pitch: 0.05 * z,
        });
    }
  // a gable that is still up, now and then, and the rafters: a few lean where they always did, most lie inside
  for (const e of [-1, 1]) if (H(410 + e) > gone * 0.9) for (const z of [-1, 1]) stick(b, [e * X, h * 0.95, z * Z], [e * X * 0.97, h + r * 0.95, 0], 0.07, timber); // prettier-ignore
  for (let i = 0; i < 7; i++) {
    const x = (i / 6 - 0.5) * (w - 0.8) + 0.3 * (H(420 + i) - 0.5),
      e = H(430 + i) < 0.5 ? -1 : 1;
    if (H(440 + i) > gone) stick(b, [x, h * 0.9, e * Z], [x + 0.2, h + r, -0.1 * e], 0.06, timber);
    else stick(b, [x, 0.1, -e * Z * 0.7], [x + 1.6 * (H(450 + i) - 0.5), 0.3 + (1.35 - gone) * h * H(460 + i), e * Z * 0.9], 0.07, timber); // prettier-ignore
  }
  // what came down with it
  for (let i = 0; i < 6; i++) b.block((H(470 + i) - 0.5) * (w - 1.4), -0.1, (H(480 + i) - 0.5) * (d - 1.3), 0.9 + 0.9 * H(490 + i), 0.18 + 0.3 * H(500 + i), 0.8 + 0.6 * H(510 + i), { mat: i % 3 ? THATCH : EARTH, ...no, course: -0.8, yaw: 6 * H(520 + i), tx: 0.55, tz: 0.55 }); // prettier-ignore
  for (let i = 0; i < 4; i++) b.block((H(530 + i) - 0.5) * (w + 1.6), -0.12, (H(540 + i) < 0.5 ? -1 : 1) * (d / 2 + 0.5), 0.4, 0.2 + 0.15 * H(550 + i), 0.35, { ...foot, ...no, yaw: 6 * H(560 + i), tx: 0.8, tz: 0.8 }); // prettier-ignore
}
const clamp01 = v => Math.max(0, Math.min(1, v));
// How high the ridge stands over the walls.
const rises = p => p.d * (0.52 + 0.12 * p.seed),
  OVER = 0.55, // how far the thatch comes out over the wall
  THICK = 0.34;
// The thatch of a house as house() draws it, for whoever works on it. o: as for house(). e: which slope, -1 the front; x: along the ridge; u: 0 at the
// eaves, 1 at the ridge; out: so far above the straw.
//   on(e, x, u, out)          that point, [x, y, z] in the frame of the house, wherever the roof has sagged to
//   lay(b, e, x0, x1, u0, u1, { thick, course, seed })   new straw over the old, b in the same frame. course: 1 bright and new, 0 as old as the rest
export function roofOf(p, o = {}) {
  const { w, d, h, seed } = p,
    H = of(seed),
    r = rises(p),
    k = r / (d / 2),
    how = { seed, years: o.years ?? 0.25 + 0.7 * H(41), means: o.means ?? 0.15 + 0.6 * H(42), W: w, D: d, H: h, top: h + r }, // prettier-ignore
    at = (e, x, u, t) => [x, h - OVER * k + (r + OVER * k) * u + t, e * (d / 2 + OVER) * (1 - u)];
  return {
    half: w / 2 + 0.4,
    on: (e, x, u, out = 0) => shifted(how, at(e, x, u, THICK + out)),
    lay(b, e, x0, x1, u0, u1, { thick = 0.07, course = 1, seed: s = 0.5 } = {}) {
      const A = [at(e, x0, u0, THICK - 0.03), at(e, x1, u0, THICK - 0.03), at(e, x1, u1, THICK - 0.03), at(e, x0, u1, THICK - 0.03)]; // prettier-ignore
      crooked(
        b,
        how,
        q =>
        q.hex([...A, ...A.map(c => [c[0], c[1] + thick + 0.03, c[2]])], { mat: THATCH, solid: false, course, seed: s }), // prettier-ignore
      );
    },
  };
}
function frame(b, { w, d, wall, foot, r, at, H, gone, years, means, seed, dye, by }) {
  const no = { solid: false },
    timber = { mat: WOOD, ...no },
    F = -d / 2,
    bad = years * (1.25 - means),
    ridge = wall + r;
  b.block(0, -1, 0, w, foot + 1, d, { mat: STONE, tx: 0.985, tz: 0.98 });
  b.block(0, foot, 0, w - 0.1, wall - foot, d - 0.1, { mat: DAUB });
  // posts, no two hewn alike, and the beam that lies on them
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const k = H(x * 2 + z + 60),
        t = 0.17 + 0.07 * k;
      b.block(x * (w / 2 - 0.06), foot - 0.1, z * (d / 2 - 0.06), t, wall - foot + 0.15, t, {
        ...timber,
        tx: 0.8 + 0.25 * k,
        dx: 0.05 * (k - 0.5),
      });
    }
  for (const z of [-1, 1])
    b.block(0, wall - 0.1, (z * d) / 2, w + 0.1 + 0.2 * H(65 + z), 0.18, 0.14, { ...timber, true: true });
  if (gone < 0.75) b.block(0, wall, 0, w - 0.16, r, d - 0.1, { mat: DAUB, tz: 0.02, ...no });
  // the timbers one sees in the gable and along the front
  for (const e of [-1, 1]) {
    const X = e * (w / 2 - 0.03);
    b.block(X, wall - 0.05, 0, 0.12, 0.16, d - 0.2, timber);
    if (gone < 0.75) b.block(X, wall, 0.1 * (H(67 + e) - 0.5), 0.12, r * 0.86, 0.13, timber);
    if (H(70 + e) < 0.6)
      stick(
        b,
        [e * (w / 2 - 0.12), foot + 0.05, F - 0.01],
        [e * (w / 2 - 0.75), wall - 0.05, F - 0.01],
        0.055,
        timber,
      );
  }
  door(b, at, F - 0.03, { seed: H(71), years, means, dye: means > 0.55 ? dye : null });
  b.block(at + 0.06, -0.3, F - 0.42, 1.05, 0.38, 0.5, {
    mat: STONE,
    ...no,
    yaw: 0.12 * (H(72) - 0.5),
    tx: 0.92,
    tz: 0.85,
  });
  if (!gone)
    for (const [i, x] of [at + 1.35, at - 1.5].entries())
      if (Math.abs(x) < w / 2 - 0.5) {
        const y = 1.05 + 0.09 * (H(73 + i) - 0.5),
          s = 0.38 + 0.09 * H(75 + i);
        if (H(77 + i) < 0.3 * bad) {
          boards(b, x, y + s / 2, F - 0.02, s + 0.25, s + 0.12, H(79 + i)); // it broke in some storm, and glass or horn costs money
          continue;
        }
        b.block(x, y, F, s, s, 0.12, { ...windowOf(H(70), means, H(68 + i)), ...no });
        b.block(x, y + s * 0.45, F - 0.03, s + 0.04, 0.05, 0.14, timber);
        b.block(x + 0.02, y, F - 0.03, 0.045, s, 0.14, timber);
        b.block(x, y - 0.08, F - 0.06, s + 0.3, 0.08, 0.2, timber);
        shutters(b, x, y, F - 0.04, { s, seed: H(81 + i), years, means, dye: means > 0.45 ? dye : null });
      }
  // where the wall has been seen to: fresh daub, or boards over a hole
  for (let i = 0; i < 4; i++) {
    if (H(85 + i) > 0.55 * bad) continue;
    const e = H(90 + i) < 0.5 ? -1 : 1,
      side = put(b, e * (w / 2 - 0.05), 0, (H(95 + i) - 0.5) * d * 0.45, e > 0 ? -Math.PI / 2 : Math.PI / 2),
      back = put(b, (H(95 + i) - 0.5) * w * 0.6, 0, d / 2 - 0.05, Math.PI),
      f = i < 2 ? side : back,
      y = foot + 0.35 + 0.35 * H(100 + i);
    if (i % 2 === 0 && H(135 + i) < 0.55)
      plate(f, 0, y - 0.3, 0, 0.95 + 0.5 * H(105 + i), 0.72 + 0.3 * H(110 + i), H(115 + i));
    else if (i % 2 === 0)
      boards(f, 0, y, -0.02, 0.75 + 0.5 * H(105 + i), 0.45 + 0.25 * H(110 + i), H(115 + i));
    else
      for (const j of [0, 1])
        f.block(0.25 * j, y - 0.25 + 0.1 * j, 0.02, 0.75 - 0.2 * j, 0.55, 0.06 + 0.012 * j, {
          mat: DAUB,
          ...no,
          course: H(120 + i) < 0.5 ? 0.6 : -0.5,
          tx: 0.8,
          dx: 0.06,
          roll: 0.15 * j,
        });
  }
  if (by) rewalled(b, { w, d, wall, foot, at, H, by });
  if (bad > 0.62 && H(125) < 0.6) {
    const e = H(126) < 0.5 ? -1 : 1,
      z = (H(127) - 0.5) * d * 0.5;
    prop(b, [e * (w / 2 + 0.95), 0, z], [e * (w / 2 - 0.02), wall * 0.88, z], 0.07);
  }
  roof(b, { w, d, wall, r, ridge, H, gone, bad, seed, by });
  if (gone < 0.4)
    keepsakes(b, {
      seed: H(130),
      at,
      z: F,
      eaves: wall - 0.28,
      out: 0.42,
      half: w / 2,
      busy: gone ? 0.2 : 0.55 + 0.35 * means,
    });
  if (!gone && H(131) < 0.12) trinket(b, 'bird', -w / 2 - 0.2, ridge + 0.4, 0, 0, H(132));
  b.solidOnly([
    [-w / 2, wall, -d / 2],
    [w / 2, wall, -d / 2],
    [w / 2, wall, d / 2],
    [-w / 2, wall, d / 2],
    [-w / 2, ridge, -0.1],
    [w / 2, ridge, -0.1],
    [w / 2, ridge, 0.1],
    [-w / 2, ridge, 0.1],
  ]);
}
// The walls that had come down, shut again by people from elsewhere the way they know it: what was left of the old house is still to be seen between.
function rewalled(b, { w, d, wall, foot, at, H, by }) {
  const { fill, dye } = by.build,
    F = -d / 2,
    y = foot - 0.04,
    h = wall - foot,
    far = at > 0 ? -1 : 1, // the front on the side with more wall
    from = at + far * 1.95,
    L = w / 2 - Math.abs(from);
  if (L > 0.5) filled(b, far * (w / 2 - L / 2), y, F - 0.02, L - 0.1, h * (by.all ? 1 : 0.75 + 0.25 * H(201)), H(202), fill, dye); // prettier-ignore
  const ends = by.all ? [-1, 1] : [H(203) < 0.5 ? -1 : 1];
  for (const e of ends) {
    const k = by.all ? 1 : 0.55 + 0.35 * H(204);
    filled(put(b, e * (w / 2 - 0.03), y, by.all ? 0 : (H(205) - 0.5) * d * (1 - k), e > 0 ? -Math.PI / 2 : Math.PI / 2), 0, 0, 0, d * k - 0.1, h * (by.all ? 1 : 0.8), H(206 + e), fill, dye); // prettier-ignore
  }
  const k = by.all ? 1 : 0.35 + 0.4 * H(208);
  filled(put(b, by.all ? 0 : (H(209) - 0.5) * w * (1 - k), y, d / 2 - 0.03, Math.PI), 0, 0, 0, w * k - 0.1, h, H(210), fill, dye); // prettier-ignore
}
// What a people lays on a roof, one piece of a slope: the stuff, how thick, and whether it lies on top of what was there.
const ROOFS = {
  straw: { mat: THATCH, course: 1 },
  turf: { turf: true },
  boards: { rows: 7 },
  tiles: { rows: 9, tile: [EARTH, EARTH, EARTH, 10 + 9, EARTH, EARTH, EARTH, 10 + 11] },
  slate: { rows: 8, tile: [10 + 1, STONE, 10 + 1, STONE] },
  cloth: { cloth: true },
  hides: { cloth: true, hides: true },
  hull: { rows: 5, hull: true },
};
function roof(b, { w, d, wall, r, ridge, H, gone, bad, seed, by }) {
  const over = OVER,
    k = r / (d / 2),
    th = THICK,
    no = { solid: false },
    n = Math.round(seed * 999),
    // a piece of the slope on side e, from x0 to x1 and from u0 (the eaves) to u1 (the ridge), standing out by `out`
    slope = (e, x0, x1, u0, u1, out, thick, m) => {
      const P = (x, u, t) => [x, wall - over * k + (r + over * k) * u + t, e * (d / 2 + over) * (1 - u)],
        A = [P(x0, u0, out), P(x1, u0, out), P(x1, u1, out), P(x0, u1, out)];
      b.hex([...A, ...A.map(q => [q[0], q[1] + thick, q[2]])], { mat: THATCH, ...no, ...m });
    };
  for (const e of [-1, 1]) {
    if (by) {
      // the pieces that had fallen in, closed with what they know; the old straw between them, if any was worth keeping
      const at = (x, u, t) => [x, wall - over * k + (r + over * k) * u + t, e * (d / 2 + over) * (1 - u)],
        n4 = 4,
        new4 = i => by.all || i === Math.floor(4 * H(212 + e)) || H(214 + i + e * 5) < 0.5;
      for (let i = 0; i < n4; i++) {
        const x0 = -w / 2 - 0.4 + ((w + 0.8) * i) / n4,
          x1 = x0 + (w + 0.8) / n4;
        if (!new4(i)) slope(e, x0, x1, 0, 1, 0, th, { seed: seed * 0.9 + i * 0.02 });
        else laid(b, by.build, at, x0, x1, th, q => H(220 + i * 10 + e * 50 + q));
      }
      continue;
    }
    const parts = gone ? 4 : 1;
    for (let i = 0; i < parts; i++) {
      if (gone && hash(n + i, e + 2, 823) < gone) continue;
      const x0 = -w / 2 - 0.4 + ((w + 0.8) * i) / parts;
      slope(e, x0, x0 + (w + 0.8) / parts, 0, 1, 0, th, { seed: seed * 0.9 + i * 0.02 });
    }
    if (gone) {
      for (let i = 0; i < 6; i++) {
        const x = -w / 2 + 0.2 + ((w - 0.4) * i) / 5;
        if (hash(i, n, 824) > gone * 0.8)
          stick(b, [x, wall + 0.05, (e * d) / 2], [x, ridge + 0.05, 0], 0.07, {
            mat: WOOD,
            ...no,
            thin: 0.9,
          });
      }
      continue;
    }
    // straw laid where it leaked, this year's or last year's
    for (let i = 0; i < 2; i++)
      if (H(140 + i + e * 3) < 0.25 + 0.5 * bad) {
        const x = (H(145 + i + e * 3) - 0.5) * (w - 1),
          a = 0.5 + 0.55 * H(150 + i + e * 3),
          u = 0.12 + 0.45 * H(155 + i + e * 3);
        slope(e, x - a, x + a, u, u + 0.22 + 0.15 * H(160 + i + e * 3), th - 0.02, 0.06, {
          course: 0.35 + 0.65 * H(165 + i + e * 3),
          seed: H(170 + i + e * 3),
        });
      }
    // poles and a stone or two, where the wind once had it
    if (H(175 + e) < 0.35 * bad + 0.08) {
      const y = u => wall - over * k + (r + over * k) * u + th + 0.05,
        z = u => e * (d / 2 + over) * (1 - u);
      stick(b, [-w / 2 - 0.3, y(0.3), z(0.3)], [w / 2 + 0.2, y(0.36), z(0.36)], 0.035, { mat: WOOD, ...no });
      for (let i = 0; i < 3; i++)
        rock(put(b, (H(180 + i) - 0.5) * w, y(0.32) + 0.03, z(0.32) + 0.1 * e, i), 0.13, i + n, false);
    }
  }
  if (gone) return;
  // the ridge: straw folded over, pinned down with crossed sticks
  for (let i = 0; i < 3; i++) {
    const L = (w + 0.9) / 3;
    b.block((i - 1) * L, ridge + th - 0.14 + 0.03 * H(185 + i), 0, L + 0.04, 0.2, 0.42 + 0.08 * H(188 + i), {
      mat: STRAW,
      ...no,
      tz: 0.7,
      seed: H(191 + i),
    });
  }
  const m = Math.round((w + 0.6) / 0.75);
  for (let i = 0; i < m; i++) {
    const x = -w / 2 - 0.2 + ((w + 0.4) * (i + 0.3 + 0.4 * hash(n, i, 825))) / m,
      s = 0.1 * (hash(n, i, 826) - 0.5);
    for (const e of [-1, 1])
      stick(b, [x + s, ridge + th - 0.16, e * 0.34], [x + 0.1 * e, ridge + th + 0.2, -e * 0.1], 0.018, {
        mat: WOOD,
        ...no,
        thin: 0.7,
      });
  }
}
// One piece of a slope in the way of a people, from x0 to x1. at(x, u, t): a point on the roof.
function laid(b, { roof: what, dye }, at, x0, x1, th, h) {
  const R = ROOFS[what] ?? ROOFS.straw,
    no = { solid: false },
    piece = (a, c, u0, u1, t0, t1, m) => {
      const A = [at(a, u0, t0), at(c, u0, t0), at(c, u1, t0), at(a, u1, t0)];
      b.hex([...A, ...A.map(q => [q[0], q[1] + t1 - t0, q[2]])], { ...no, ...m });
    };
  if (R.rows) {
    // boards lying over each other like scales; those who came by sea lay the strakes of a boat, and the whole bulges
    const n = R.rows,
      c = R.tile;
    for (let i = 0; i < n; i++) {
      const up = R.hull ? 0.2 * Math.sin((Math.PI * (i + 0.5)) / n) : 0.02 * h(i);
      const w = (x1 - x0) / 3;
      if (c) for (let j = 0; j < 3; j++) piece(x0 + j * w, x0 + (j + 1) * w, i / n, Math.min(1, (i + 1.18) / n), 0.1 + 0.03 * h(i + j * 4), 0.16 + 0.03 * h(i + j * 4), { mat: c[Math.floor((c.length - 0.01) * h(i + j * 3 + 3))], glyph: -1, seed: h(i + j + 1) }); // prettier-ignore
      else piece(x0 - 0.02, x1 + 0.02, i / n, Math.min(1, (i + 1.18) / n), 0.1 + up, 0.17 + up, { mat: WOOD, seed: h(i + 1), course: 0.2 + 0.7 * h(i + 2) }); // prettier-ignore
    }
    if (R.hull) for (const x of [x0 + 0.1, x1 - 0.1]) piece(x - 0.05, x + 0.05, 0.02, 1, 0.2, 0.42, { mat: WOOD, seed: h(8) }); // prettier-ignore
  } else if (R.cloth) {
    for (const u of [0.02, 0.5]) piece(x0, x1, u, u + 0.05, 0.02, 0.1, { mat: WOOD });
    const n = R.hides ? 3 : 1;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < (R.hides ? 2 : 1); j++) {
        const W = (x1 - x0) / n,
          v = R.hides ? 0.5 : 1;
        piece(x0 + i * W - 0.04, x0 + (i + 1) * W + 0.04, j * v, Math.min(1, (j + 1) * v + 0.06), 0.1 + 0.02 * ((i + j) % 2), 0.13 + 0.02 * ((i + j) % 2), { mat: 10 + (R.hides ? [0, 9, 11][Math.floor(2.99 * h(i + j * 3))] : dye), glyph: -1 }); // prettier-ignore
      }
    for (const x of [x0 + 0.25, x1 - 0.25]) piece(x - 0.03, x + 0.03, 0, 1, 0.14, 0.18, { mat: WOOD });
  } else if (R.turf) {
    for (let i = 0; i < 4; i++) piece(x0, x1, i / 4, (i + 1.04) / 4, 0, th * 0.9 + 0.05 * h(i), { mat: EARTH, seed: h(i + 4) }); // prettier-ignore
    for (let i = 0; i < 5; i++) {
      const x = x0 + (x1 - x0) * h(i + 5),
        u = 0.1 + 0.8 * h(i + 1.5);
      piece(x - 0.35, x + 0.35, u - 0.07, u + 0.07, th * 0.9, th + 0.09, { mat: 10 + 2, glyph: -1, tx: 0.8 });
    }
  } else piece(x0, x1, 0, 1, 0, th + 0.05, { mat: THATCH, course: 1, seed: h(3) });
}
// picked: what is left of a broken one when whoever came by has had it. 1: no wheels, no load, no good boards any more; 2: hardly anything.
export function cart(b, x, y, z, yaw, o = {}) {
  rough(b, o.seed ?? 0.37, q => wagon(q, x, y, z, yaw, o));
  if (o.broken || o.picked) return;
  // one side was stove in once, and boarded up
  boards(
    put(b, x, y, z, yaw + ((o.seed ?? 0) < 0.5 ? 1.5708 : -1.5708)),
    0.15,
    0.78,
    -0.5,
    0.62,
    0.22,
    o.seed ?? 0.37,
  );
}
// picked: what is left of a broken one when whoever came by has had it. 1: no wheels, no load, no good boards any more; 2: hardly anything.
function wagon(b, x, y, z, yaw, { broken, picked = 0, load = 0 }) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    at = (u, v, w, W, H, D, m = {}) =>
      b.block(x + u * c + w * s, y + v, z - u * s + w * c, W, H, D, {
        ...m,
        yaw: yaw + (m.yaw ?? 0),
        solid: false,
      }),
    tip = broken ? 0.42 : 0,
    timber = (u, v, w, W, H, D, m) => at(u, v, w, W, H, D, { mat: WOOD, ...m });
  if (picked) {
    if (picked < 2) {
      timber(0, 0.02, 0, 0.95, 0.07, 1.5, { roll: 0.1, tz: 0.9 });
      timber(-0.46, 0.06, 0, 0.05, 0.28, 1.45, { roll: 0.1 });
      timber(0.66, -0.02, 0.3, 0.05, 0.26, 0.9, { roll: 1.4, yaw: 0.3 }); // the other side has been prised off
      timber(0.4, 0.03, -1.4, 0.05, 0.05, 1.3, { yaw: 0.1 });
    }
    timber(-0.1, 0.02, 1.05, 1.35, 0.1, 0.1, { yaw: -0.2 }); // the axle, sawn through
    for (let i = 0; i < 3; i++) timber(0.9 - 0.8 * i, 0, -0.5 + 0.7 * hash(i, 1, 1731), 0.09, 0.03, 0.4 + 0.3 * hash(i, 2, 1731), { yaw: i * 1.3 }); // prettier-ignore
    return;
  }
  at(0, broken ? 0.12 : 0.55, 0, 0.95, 0.08, 1.5, { mat: WOOD, roll: tip });
  for (const u of [-1, 1])
    at(u * 0.46, (broken ? 0.2 : 0.62) - u * tip * 0.4, 0, 0.05, 0.3, 1.5, { mat: WOOD, roll: tip });
  for (const u of [-1, 1])
    if (broken && u > 0) at(1.5, 0.02, 0.6, 0.09, 0.9, 0.9, { mat: WOOD, roll: 1.45 });
    else {
      // a wheel of boards on its hub
      const to = U => [x + u * U * c, y + 0.47, z - u * U * s];
      b.round(to(0.49), to(0.58), 0.47, 0.47, { mat: WOOD, seed: 0.5 + 0.1 * u }, 12);
      b.round(to(0.58), to(0.67), 0.1, 0.07, { mat: WOOD, caps: 2 }, 6);
    }
  // the shafts: whoever pulls it walks between them, a hand on each (`cart` in held.js says where)
  for (const u of [-1, 1])
    if (broken) at(u * 0.36, 0.1, -1.35, 0.05, 0.05, 1.4, { mat: WOOD, pitch: 0.1 });
    else {
      const ring = (w, v, r) => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([p, q]) => [u * 0.36 + p, v + q, w]), // prettier-ignore
        put = q => q.map(([U, v, w]) => [x + U * c + w * s, y + v, z - U * s + w * c]);
      for (const [a, e] of [
        [ring(-0.6, 0.6, 0.032), ring(-1.5, 0.87, 0.026)],
        [ring(-1.5, 0.87, 0.026), ring(-1.62, 0.89, 0.019)],
        [ring(-1.62, 0.89, 0.019), ring(-2.02, 0.9, 0.018)],
      ])
        b.hex(put([...a, ...e]), { mat: WOOD, solid: false, course: 0 });
    }
  for (let i = 0; i < load; i++)
    at(
      ((i % 2) - 0.5) * 0.42,
      0.62 + Math.floor(i / 4) * 0.3,
      ((Math.floor(i / 2) % 2) - 0.5) * 0.66,
      0.42,
      0.34,
      0.6,
      { mat: STRAW, course: 0.5, tx: 0.75, tz: 0.8 },
    );
}

const THIN = 65; // from how far off thin things are still drawn
// How far a house has fallen in that nobody has lived in since that day.
export const fallen = (world, day) => Math.max(0.05, Math.min(0.95, 0.15 + ((world.day - day) / YEAR) * 0.4));
// What stands before the first house of a part, on the side where there is room. g: how high the ground is.
export function markOf(b, p, build, g, seed = p.seed) {
  const e = seed < 0.5 ? -1 : 1,
    u = e * (p.w / 2 + 0.6),
    v = -p.d / 2 - 1.9,
    c = Math.cos(p.yaw),
    s = Math.sin(p.yaw),
    x = p.x + u * c + v * s,
    z = p.z - u * s + v * c;
  marked(b, build.mark, x, g(x, z), z, p.yaw, seed, build.dye);
}
export class Homes {
  // land: { homes, road(x, z), sample(x, z), dry(x, z) }. Each home carries its own world, so there can be many worlds side by side.
  constructor(stage, land) {
    this.stage = stage;
    this.land = land;
    this.list = land.homes;
    this.U = {
      uFolk: { value: DYES.map(c => new THREE.Color(c)) },
      uOld: { value: new THREE.Color(0x8c7a5e) },
      uDaub: { value: new THREE.Color(land.daub ?? 0xaa9a80) },
      uBare: { value: land.bare ?? 0 },
      uBounce: { value: new THREE.Vector3(...(land.bounce ?? [0.035, 0.035, 0.035])) },
      uFire: { value: new THREE.Vector4(0, 0, 0, 0) },
      uHome: { value: 0 },
      uEven: { value: new THREE.Vector2() },
    };
    this.mat = stage.mat(homeV, homeF, this.U, { defines: { FOLKS: 16 } });
    this.flag = stage.mat(homeV, homeF, this.U, { side: THREE.DoubleSide, defines: { FLAG: 1, FOLKS: 16 } });
    this.leaf = leafMat(stage);
    this.shade = leafShade(stage);
    this.shown = new Map();
    this.slight = new Map(); // what is drawn of thin things, and how far it reaches round its place
    this.fires = [];
    this.carts = [];
    this.thin = land.smoke ?? 1;
    this.smoke = new Puffs(stage, 36, 9);
    this.smoke.list = this.puffs = Array.from({ length: 30 }, (_, i) => ({
      i,
      x: 0,
      y: -999,
      z: 0,
      w: 1,
      h: 1,
      thick: 0,
      climb: 0,
      seed: hash(i, 7, 831),
    }));
    const g = (this.glow = new THREE.InstancedBufferGeometry());
    g.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
    );
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aAt', (this.glowAt = new THREE.InstancedBufferAttribute(new Float32Array(16 * 4), 4)));
    g.setAttribute('aSeed', (this.glowHow = new THREE.InstancedBufferAttribute(new Float32Array(16), 1)));
    g.instanceCount = 0;
    this.from = { value: new THREE.Vector3() };
    const m = new THREE.Mesh(
      g,
      stage.mat(
        glowV,
        glowF,
        { uFrom: this.from },
        { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true },
      ),
    );
    m.frustumCulled = false;
    m.renderOrder = 12;
    stage.scene.add(m);
    stage.before.push(() => {
      this.from.value.set(0, 0, 0);
      for (const p of this.slight.keys()) {
        const near = this.#close(p);
        if (near === p.object.visible) continue;
        p.object.visible = near;
        stage.dirty();
      }
      this.#lights();
    });
    this.empty = []; // carts with nothing on them, made when one is asked for
    for (let i = 0; i < 10; i++) this.#cart(this.carts, i, 4 + (i % 4));
  }
  #cart(list, i, load) {
    const b = new Mason(0.3 + i * 0.05);
    cart(b, 0, 0, 0, 0, { load, seed: hash(i, 9, 831) });
    const o = new THREE.Mesh(b.geometry(), this.mat),
      at = { x: 0, y: -999, z: 0 };
    o.visible = false;
    o.rotation.order = 'YXZ';
    this.stage.put(o, at);
    list.push({ o, at, i, load });
  }
  // One that is like no other: { id, sig: what it looks like now, make(b): builds it, going towards -z }.
  #own(carts) {
    const own = (this.owned ??= new Map());
    for (const [id, c] of own)
      if (!carts.some(w => w.id === id && w.sig === c.sig)) {
        this.stage.take(c.p);
        c.o.geometry.dispose();
        own.delete(id);
      }
    for (const w of carts) {
      let c = own.get(w.id);
      if (!c) {
        const b = new Mason(0.4),
          at = { x: 0, y: -999, z: 0 };
        w.make(b);
        const o = new THREE.Mesh(b.geometry(), this.mat);
        o.rotation.order = 'YXZ';
        own.set(w.id, (c = { o, at, sig: w.sig, p: this.stage.put(o, at) }));
      }
      Object.assign(c.at, { x: w.x, y: w.y, z: w.z });
      c.o.rotation.set(0, w.yaw, -(w.tip ?? 0));
    }
  }
  // What lay on carts that were thrown over (heaved.js).
  #spilt(carts) {
    const l = carts.flatMap(w => w.spilt ?? []);
    if (!l.length && !this.sacks) return;
    this.sacks ??= [];
    while (this.sacks.length < Math.min(24, l.length)) {
      const b = new Mason(0.4);
      b.block(0, 0, 0, 0.42, 0.34, 0.6, { mat: STRAW, course: 0.5, tx: 0.75, tz: 0.8 });
      const o = new THREE.Mesh(b.geometry(), this.mat),
        at = { x: 0, y: -999, z: 0 };
      o.rotation.order = 'YXZ';
      this.stage.put(o, at);
      this.sacks.push({ o, at });
    }
    this.sacks.forEach(({ o, at }, i) => {
      const q = l[i];
      o.visible = !!q;
      if (!q) return;
      at.x = q.x;
      at.y = q.y + (q.tip ? 0.21 : 0);
      at.z = q.z;
      o.rotation.set(0, q.yaw, q.tip);
    });
  }
  // The same stuff in a room underground, by the light of its lamps.
  get deep() {
    return (this.deep_ ??= this.stage.mat(homeV, homeF, { ...this.U, ...this.stage.deepU }, { side: THREE.DoubleSide, defines: { FOLKS: 16, DEEP: 1, WITHIN: 1 } })); // prettier-ignore
  }
  drop(id) {
    const e = this.shown.get(id);
    if (!e) return;
    for (const p of e.on) {
      this.stage.take(p);
      this.slight.delete(p);
      p.object.geometry.dispose();
    }
    this.shown.delete(id);
  }
  #close(p) {
    const { eye } = this.stage;
    return Math.hypot(p.at.x - eye.x, p.at.z - eye.z) < this.slight.get(p).r + THIN;
  }
  thing(id, d, b, { flags = [], green, reach, bare }) {
    this.drop(id);
    const { stage } = this,
      on = [],
      thin = b.slight.reduce((a, [p, q]) => a + q - p, 0),
      split = thin > 600 && thin < b.p.length / 3; // rails, nails and sticks apart, to be left out from far off
    for (const part of split ? [false, true] : [undefined]) {
      if (!b.p.length) break;
      const m = new THREE.Mesh(given(b.geometry(part)), this.mat);
      m.rotation.y = d.yaw ?? 0;
      m.renderOrder = 1;
      const p = stage.put(m, d);
      on.push(p);
      if (part) {
        const { center: c, radius } = m.geometry.boundingSphere;
        this.slight.set(p, { r: Math.hypot(c.x, c.z) + radius });
        m.visible = this.#close(p);
      }
    }
    if (green) {
      const l = new THREE.Mesh(green, this.leaf);
      l.rotation.y = d.yaw ?? 0;
      on.push(stage.put(l, d, false));
    }
    for (const f of flags) {
      const c = new Mason(f.seed ?? 0.4),
        n = 6;
      for (let i = 0; i < n; i++)
        c.box(-f.w / 2, f.w / 2, (-f.h * (i + 1)) / n, (-f.h * i) / n, -0.01, 0.01, {
          ...((c => c && { mat: 10 + c.dye, glyph: c.sign + 1 })(f.of && crown(f.world, f.of)) ||
            cloth(f.world, f.folk)),
          seed: 0.4,
        });
      const o = new THREE.Mesh(c.geometry(), this.flag);
      o.rotation.y = f.yaw;
      o.renderOrder = 1;
      on.push(stage.put(o, f.at));
    }
    const e = {
      d: { ...d, yaw: d.yaw ?? 0 },
      solids: b.solids,
      covers: b.covers,
      rooms: [],
      on,
      reach,
      bare,
    };
    this.shown.set(id, e);
    return e;
  }
  // Brings everything into line with the world. all: also what someone standing there would see jump.
  tend(eye, all, far = 1e9) {
    let left = all ? 99 : 1;
    const worlds = (this.worlds = [...new Set(this.list.map(h => h.world))]);
    for (const h of this.list) {
      const { world } = h,
        q = world.s.places[h.id],
        A = world.books?.[h.id]?.().again,
        D = Math.hypot(eye.x - h.x, eye.z - h.z);
      ordered(h, A);
      if (D > far) {
        if (h.sig) {
          this.drop(h.id);
          h.sig = null;
        }
        continue;
      }
      const near = !all && D < 150,
        away = q.folk ? 0 : q.left === null ? -1 : (world.day - q.left) / YEAR,
        n = q.folk ? 1 : 0,
        sig = [
          q.folk,
          near && h.sig
            ? h.sig[1]
            : [
                q.houses,
                q.burnt,
                q.huts,
                q.wall,
                Math.min(26, q.graves),
                Math.min(6, Math.round(world.days(h.id) / 14)) * n,
                Math.min(5, Math.round(q.stock.timber / 14)) * n,
                away < 0 ? -1 : Math.min(8, Math.ceil(away * 5)),
                !!q.dig * n,
                A && [h.parts, A.fell.map(f => Math.min(8, Math.ceil(((world.day - f) / YEAR) * 5)))].join(),
              ].join(),
        ];
      sig[0] += crown(world, h.id)?.dye ?? ''; // another banner is up at once, even while one looks
      if ((h.sig && h.sig[0] === sig[0] && h.sig[1] === sig[1]) || left < 1) continue;
      left--;
      h.sig = sig;
      this.home(h, q, world, away, A);
    }
    this.more?.(all, () => left-- > 0);
    const marks = worlds
        .flatMap(w => w.s.marks.slice(-24).map(m => ({ ...m, world: w })))
        .filter(
          m => Math.hypot(m.at[0] - eye.x, m.at[1] - eye.z) < far && (m.kind !== 'wreck' || this.#left(m)),
        ),
      sig = marks.map(m => m.kind[0] + m.day + Math.round(m.at[0]) + (m.stage ?? '')).join();
    if (sig !== this.markSig && left > 0) {
      this.markSig = sig;
      for (const k of [...this.shown.keys()]) if (k.startsWith('mark')) this.drop(k);
      marks.forEach((m, i) => this.mark(m, i));
    }
  }
  // Whether anything is left by now of a cart that broke down, and how much: { stage }, see salvage.js.
  #left(m) {
    const people = Math.min(9e3, ...this.list.filter(h => h.world === m.world && h.world.s.places[h.id].folk).map(h => Math.hypot(h.x - m.at[0], h.z - m.at[1]) - 30)), // prettier-ignore
      { days } = lasting('cart', { people, busy: 0.4 }, hash(m.day, Math.round(m.at[0]), 874), hash(m.day, Math.round(m.at[1]), 875)), // prettier-ignore
      old = m.world.day - m.day;
    m.stage = old > PICKED * days ? 1 : 0;
    return old < days;
  }
  home(h, q, world, away, A) {
    const b = new Mason(hash(Math.round(h.x), 3, 841)),
      weeds = [], // where things grow in a town that is lived in
      lost = on => (A && on ? A.fell.length : 0), // houses somebody left, and nobody has taken yet
      d = { x: h.x, y: h.y, z: h.z, yaw: 0 },
      on = q.folk,
      gone = away > 0 ? Math.min(0.95, 0.15 + away * 0.4) : 0,
      flags = [];
    if (away < 0 && !q.burnt) {
      this.drop(h.id);
      return;
    }
    const g = (x, z) => this.land.sample(h.x + x, h.z + z) - h.y;
    h.plots.forEach((p, i) => {
      const L = on && i < q.houses && lodging(A, i);
      if (L) {
        const { build } = L.w;
        house(b, p, {
          dye: build.dye,
          years: L.mended ? 0.75 : 0.3,
          means: 0.5,
          by: { build, all: !L.mended },
        });
        if (L.first) markOf(b, p, build, g);
      } else if (i < q.houses)
        house(b, p, { gone, dye: on ? colours(world, on).dye : null, ...(i ? {} : { means: 0.8 }) });
      else if (i < q.houses + lost(on)) {
        const s = b.solids.length;
        house(b, p, { gone: fallen(world, A.fell[i - q.houses]) });
        weeds.push(...b.solids.slice(s));
      } else if (isHut(h, i, q)) house(b, hut(p), { gone, means: 0, years: 0.6 });
      else if (i < q.houses + lost(on) + q.burnt) house(b, p, { burnt: true });
    });
    firestones(b, 0.85, Math.round(h.x + h.z));
    if (on) {
      for (let i = 0; i < 4; i++)
        b.block(0, 0.05 + i * 0.06, 0, 0.9, 0.12, 0.14, {
          mat: i % 2 ? GLOW : BURNT,
          yaw: i * 0.9,
          solid: false,
        });
      const K = Math.round(h.x * 3 + h.z);
      for (const [i, [a, r]] of about(5, K).entries()) {
        b.block(
          Math.cos(a) * 2.7 * r,
          -0.05,
          Math.sin(a) * 2.7 * r,
          1.15 + 0.6 * hash(K, i, 825),
          0.34 + 0.1 * hash(K, i, 826),
          0.38,
          {
            mat: WOOD,
            yaw: -a + Math.PI / 2 + 0.5 * (hash(K, i, 827) - 0.5),
            tx: 0.98,
            tz: 0.8,
          },
        );
      }
    }
    if (on) {
      // what they have in store, for anyone to see
      const { store: s, pile: t } = h,
        stacks = Math.min(6, Math.round(world.days(h.id) / 14)),
        logs = Math.min(5, Math.round(q.stock.timber / 14));
      // the store: up on stones, so that the mice stay out, and boarded over wherever they got in
      const K = of(hash(Math.round(h.z), Math.round(h.x), 858));
      crooked(
        put(b, s.x, 0, s.z, 0),
        { seed: K(0), years: 0.6, means: 0.4, W: 3.1, D: 3.1, H: 2, top: 3.7 },
        o => {
          for (const x of [-1, 1])
            for (const z of [-1, 1])
              o.block(x * 1.3, -0.2, z * 1.3, 0.3, 0.75, 0.3, { mat: STONE, tx: 0.7, tz: 0.7 });
          o.block(0, 0.5, 0, 3.1, 1.5, 3.1, { mat: WOOD, true: true });
          for (const x of [-1, 1])
            for (const z of [-1, 1])
              o.block(x * 1.52, 0.42, z * 1.52, 0.17, 1.66, 0.17, {
                mat: WOOD,
                solid: false,
                seed: K(5 + x + z * 3),
              });
          door(put(o, 0, 0.5, 0), 0.3, -1.6, { W: 0.8, H: 1.2, seed: K(1), years: 0.7, means: 0.3 });
          boards(put(o, -1.56, 0, 0.3, 1.5708), 0, 1.15, 0, 0.9, 0.5, K(2));
          stick(o, [0.3, -0.1, -2.5], [0.3, 0.52, -1.62], 0.05, { mat: WOOD, solid: false });
          for (const u of [0.35, 0.7])
            o.block(0.3, -0.1 + 0.62 * u - 0.03, -2.5 + 0.88 * u, 0.5, 0.05, 0.12, {
              mat: WOOD,
              solid: false,
            });
          o.block(0, 2, 0, 3.9, 1.7, 3.9, { mat: THATCH, tx: 0.05, tz: 0.05, solid: false });
        },
      );
      for (let i = 0; i < stacks; i++) {
        const a = i * 1.05 + 0.6;
        rick(b, s.x + Math.cos(a) * 3.4, 0, s.z + Math.sin(a) * 3.4, 1.3, 1.9, K(10 + i));
      }
      for (let i = 0; i < logs * 3; i++) {
        const row = i % 5,
          up = Math.floor(i / 5);
        b.block(t.x + (row - 2 + up * 0.5) * 0.36, up * 0.3, t.z, 0.32, 0.3, 3.2, {
          mat: WOOD,
          tx: 0.8,
          solid: i < 5,
        });
      }
      if (q.dig) {
        for (let i = 0; i < 7; i++)
          heap(
            b,
            h.dig.x + (hash(i, 1, 851) - 0.5) * 4,
            0,
            h.dig.z + (hash(i, 2, 851) - 0.5) * 4,
            0.35 + 0.45 * hash(i, 3, 851),
            0.15 + 0.4 * hash(i, 4, 851),
            hash(i, 5, 851),
            { mat: i % 3 ? EARTH : IRON },
          );
        b.block(h.dig.x, -0.2, h.dig.z + 2.6, 1.5, 1.3, 1.3, { mat: STONE, tx: 0.7, tz: 0.7 });
        b.block(h.dig.x, 0.3, h.dig.z + 1.92, 0.5, 0.45, 0.12, { mat: GLOW, solid: false });
      }
      const p = h.pole;
      b.block(p.x, -0.4, p.z, 0.16, 6.6, 0.16, { mat: WOOD, tx: 0.7, tz: 0.7 });
      b.block(p.x, 5.75, p.z, 1.5, 0.09, 0.09, { mat: WOOD, solid: false });
      flags.push({
        at: { x: h.x + p.x, y: h.y + 5.74, z: h.z + p.z + 0.07 },
        w: 1.2,
        h: 2.5,
        yaw: h.side > 0 ? 0.6 : -0.6,
        folk: on,
        of: h.id,
        world,
      });
      const m = h.plots[0],
        c = Math.cos(m.yaw),
        S = Math.sin(m.yaw);
      flags.push({
        at: {
          x: h.x + m.x - (m.d / 2 + 0.75) * S + 1.9 * c,
          y: h.y + m.h + 0.2,
          z: h.z + m.z - (m.d / 2 + 0.75) * c - 1.9 * S,
        },
        w: 0.8,
        h: 1.4,
        yaw: m.yaw,
        folk: on,
        world,
      });
      if (q.unrest > 0.5) flags.length = 1;
    }
    const e = h.graves;
    for (let i = 0; i < Math.min(26, q.graves); i++) {
      const x = e.x + ((i % 6) - 2.5) * 1.5 + 0.4 * hash(i, 1, 852),
        z = e.z + (Math.floor(i / 6) - 1.5) * 2.1 + 0.3 * hash(i, 2, 852),
        y = g(x, z);
      b.block(x, y - 0.3, z, 0.42, 0.75 + 0.35 * hash(i, 3, 852), 0.2, {
        mat: STONE,
        yaw: (hash(i, 4, 852) - 0.5) * 0.5,
        roll: (hash(i, 5, 852) - 0.5) * (0.15 + gone * 0.5),
        tx: 0.8,
      });
      b.block(x, y - 0.12, z + 0.75, 0.7, 0.24, 1.3, { mat: EARTH, tx: 0.6, tz: 0.8, solid: false });
    }
    if (q.wall) {
      // put up in a hurry, by whoever was there, each stretch in their own way
      const n = 60,
        R = wallOf(h),
        P = i => [
          Math.cos((i / n) * 6.283) * R((i / n) * 6.283),
          Math.sin((i / n) * 6.283) * R((i / n) * 6.283),
        ],
        k = Math.round(h.x + h.z);
      for (let i = 0; i < n; i++) {
        const [x, z] = P(i),
          part = Math.floor(i / 4);
        if (
          hash(part, k, 853) > [0, 0.45, 0.8, 1.1][q.wall] ||
          this.land.road(h.x + x, h.z + z) < 5.5 ||
          h.open?.(h.x + x, h.z + z) ||
          h.fields.some(f => Math.abs(x - f.x) < f.w + 2.5 && Math.abs(z - f.z) < f.d + 2.5) ||
          (gone && hash(i, 7, 854) < gone)
        )
          continue;
        const seed = hash(part, k, 856);
        fence(b, [P(i), P(i + 1)], g, {
          seed: hash(i, k, 857),
          kind: q.wall > 2 && seed < 0.7 ? 'pales' : fenceFor(seed, 0.35),
          high: 1 + 0.22 * q.wall,
          years: 0.4 + gone * 0.6,
          means: 0.35,
        });
      }
    }
    const green =
      gone > 0.2
        ? overgrow(b.solids, {
            seed: hash(Math.round(h.x), Math.round(h.z), 822),
            floor: g,
            strands: Math.round(90 * gone),
            ivy: Math.round(40 * gone),
            tufts: Math.round(130 * gone),
            long: 2.6,
          })
        : weeds.length
          ? overgrow(weeds, { seed: 0.37, floor: g, strands: 9 * lost(on), ivy: 5 * lost(on), tufts: 15 * lost(on), long: 2 }) // prettier-ignore
          : null;
    this.thing(h.id, d, b, { flags, green, reach: 75 });
  }
  mark(m, i) {
    const side = hash(m.day, i, 871) > 0.5 ? 1 : -1;
    const at = [m.at[0] + side * 3.2, m.at[1] + 2],
      [x, z] = this.land.dry?.(...at) ?? at,
      y = this.land.sample(x, z),
      b = new Mason(hash(m.day, 1, 872)),
      age = (m.world.day - m.day) / YEAR;
    if (m.kind === 'wreck') cart(b, 0, 0, 0, hash(m.day, 2, 872) * 6, { broken: true, picked: m.stage });
    else {
      for (let k = 0; k < 16; k++) {
        const a = k * 2.4,
          r = 0.75 * Math.sqrt(1 - k / 17);
        b.block(Math.cos(a) * r, -0.1 + k * 0.06, Math.sin(a) * r, 0.5, 0.3, 0.4, {
          mat: STONE,
          yaw: a,
          tx: 0.8,
          tz: 0.8,
          roll: 0.1,
          solid: k < 4,
        });
      }
      for (let k = 0; k < (m.n ?? 1); k++)
        b.block((k - ((m.n ?? 1) - 1) / 2) * 0.55, 0.4, -0.15, 0.06, 1.5, 0.06, {
          mat: WOOD,
          roll: (hash(k, m.day, 873) - 0.5) * 0.3,
          solid: false,
        });
    }
    const green =
      age > 0.7
        ? overgrow(b.solids.length ? b.solids : new Mason(0.4).block(0, 0, 0, 1.6, 0.5, 1.6).solids, {
            seed: hash(m.day, 3, 872),
            floor: () => 0,
            strands: 6,
            ivy: 5,
            tufts: 14,
            long: 1,
          })
        : null;
    this.thing('mark' + i, { x, y, z, yaw: 0 }, b, { green, reach: 4 });
  }
  around(x, z, r) {
    const l = [];
    for (const e of this.shown.values()) if (Math.hypot(e.d.x - x, e.d.z - z) < r + e.reach) l.push(e);
    return l;
  }
  // Smoke by day, firelight by night, crops by the season, and carts where their people are ({ x, y, z, yaw, empty, or make for one that is like no other }; and tip, spilt, see heaved.js). fires: camps on the road.
  update(dt, day, carts, camps, wind) {
    const { eye, U } = this.stage,
      dark = (this.dark = smooth(0.12, -0.05, this.stage.sky.sun.y)),
      part = day - Math.floor(day),
      lamps = (this.lamps = []),
      near = [];
    for (const h of this.list) {
      const e = Math.hypot(h.x - eye.x, h.z - eye.z),
        on = h.world.s.places[h.id].folk;
      if (e > 900) continue;
      if (on && h.fire !== false) {
        lamps.push([h.x, h.y + 0.55, h.z, 1.7, 0.35 + 0.9 * dark]);
        for (const l of h.lamps ?? [])
          lamps.push([h.x + l[0], h.y + l[1], h.z + l[2], l[3] ?? 0.8, (0.2 + 0.7 * dark) * (l[4] ?? 1)]);
        near.push([e, h]);
      }
    }
    for (const c of camps) lamps.push([c.x, c.y + 0.35, c.z, c.wide ?? 1.2, c.hot ?? 0.9]);
    near.sort((a, b) => a[0] - b[0]);
    const ask = lamps.map(l => [Math.hypot(l[0] - eye.x, l[2] - eye.z), l]).sort((a, b) => a[0] - b[0])[0];
    this.fire = ask && ask[0] < 160 ? ask[1] : null;
    this.U.uEven.value.set(part, dark);
    this.U.uHome.value = 0.12 + dark * (part > 0.74 && part < 0.97 ? 0.35 : 1.4);
    for (const p of this.puffs) {
      const h = near[Math.floor(p.i / 5)]?.[1];
      if (!h) {
        p.thick = 0;
        p.y = -999;
        continue;
      }
      const t = (U.uTime.value * 0.05 + (p.i % 5) / 5) % 1,
        up = 1.4 + t * 15;
      p.x = h.x + wind.x * t * t * 26 + Math.sin(p.i * 2 + t * 5) * 0.7;
      p.z = h.z + wind.y * t * t * 26;
      p.y = h.y + up;
      p.w = 0.7 + t * 4.2;
      p.h = 0.8 + t * 3;
      p.thick = 0.55 * this.thin * smooth(0, 0.12, t) * (1 - t) * (part > 0.7 ? 0.35 : 1);
    }
    this.#own(carts.filter(w => w.make));
    carts = carts.filter(w => !w.make);
    const bare = carts.filter(w => w.empty),
      full = bare.length ? carts.filter(w => !w.empty) : carts;
    while (this.empty.length < Math.min(4, bare.length)) this.#cart(this.empty, this.empty.length, 0);
    const put = (c, w) => {
      c.o.visible = !!w;
      if (w) {
        // rolled over the outside of one wheel
        const { yaw, tip = 0 } = w,
          e = 0.67 * Math.sign(tip) * (1 - Math.cos(tip));
        c.at.x = w.x + e * Math.cos(yaw);
        c.at.y = w.y + 0.67 * Math.abs(Math.sin(tip));
        c.at.z = w.z - e * Math.sin(yaw);
        c.o.rotation.set(0, yaw, -tip);
      }
    };
    this.carts.forEach((c, i) => {
      const w = full[i];
      // the same one without its load
      if (w?.spilt && !c.bare) (this.#cart((this.bared ??= []), i, 0), (c.bare = this.bared.at(-1)));
      put(c, w?.spilt ? null : w);
      if (c.bare) put(c.bare, w?.spilt ? w : null);
    });
    this.#spilt(full);
    this.empty.forEach((c, i) => put(c, bare[i]));
    this.also?.(dt, day);
  }
  #lights() {
    const { eye } = this.stage,
      l = this.lamps ?? [];
    let n = 0;
    for (const [x, y, z, w, k] of l) {
      if (n >= 16) break;
      if (Math.hypot(x - eye.x, z - eye.z) > 900) continue;
      this.glowAt.setXYZW(n, x - eye.x, y - eye.y, z - eye.z, w);
      this.glowHow.setX(n, k);
      n++;
    }
    this.glow.instanceCount = n;
    this.glowAt.needsUpdate = this.glowHow.needsUpdate = true;
    const f = this.fire,
      U = this.U.uFire.value;
    if (f)
      U.set(
        f[0] - eye.x,
        f[1] + 0.3 - eye.y,
        f[2] - eye.z,
        (0.1 + 0.55 * (this.dark ?? 0)) * (this.warm ?? 1),
      );
    else U.set(0, 0, 0, 0);
  }
}

// The harbour town's waterside, as it is seen: the quay and its steps, the two moles, the black huts where nets hang dry, boats, tables, racks, the fire
// at the end of the long mole, and the people whose day is the tide's (fleet.js). The houses behind are a place of the forest like others (weald/js/shire.js).
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { STONE, WOOD, BURNT, THATCH, IRON, OLD } from 'base/stuff.js';
import { put, stick, rock, barrel, basket, rag, billets, stool } from 'base/goods.js';
import { board } from 'base/handmade.js';
import { smack, DRAFT } from 'base/ships.js';
import { GEAR } from 'base/crowd.js';
import { TOUCH } from 'base/stage.js';
import { hash, smooth, lerp } from 'base/random.js';
import { weighs } from '../fromsea.js';
import { HAVEN, MEAN, shelter } from '../coast.js';
import { says } from 'base/ordinary.js';
import { because } from './reasons.js';
import { sample } from '../map.js';
import { bench, BOATS, GLEANERS, SALTERS, BERTHS, HUT, boat, hand, gleaner, salter, keeper, burns, table, tells } from './fleet.js'; // prettier-ignore

const { hypot, sin, cos, max, min, floor, atan2, PI, round } = Math,
  Q = HAVEN.quay,
  AT = { x: Q.x, y: MEAN, z: HAVEN.z },
  SEEN = 1500,
  W = { mat: WOOD },
  w = { mat: WOOD, solid: false },
  t = { mat: BURNT, solid: false },
  h = (i, k) => hash(i, k, 2950);

// ------------------------------------------------------------------ what is built: everything in metres from AT
function quay(b) {
  const a = Q.from - AT.z,
    e = Q.to - AT.z,
    front = (x0, z0, x1, z1, foot, seed) => {
      // courses of big stones, no two of a length, a little out of line; those the tide reaches are black with weed
      const L = hypot(x1 - x0, z1 - z0),
        [dx, dz] = [(x1 - x0) / L, (z1 - z0) / L],
        yaw = atan2(-dz, dx);
      let y = foot;
      for (let j = 0; y < Q.y - 0.3; j++) {
        const high = min(0.56 + 0.18 * h(j, seed), Q.y - 0.24 - y);
        for (let u = -0.7 * h(j, seed + 1); u < L;) {
          const long = 0.9 + 1.1 * h(floor(u * 7) + j * 91, seed + 2),
            c = min(L, u + long),
            s = max(0, u),
            m = (s + c) / 2,
            o = 0.07 * (h(floor(u * 5), j + seed) - 0.5) + 0.05 * (Q.y - y) * 0.6;
          if (c - s > 0.15) b.block(x0 + dx * m + dz * o, y, z0 + dz * m - dx * o, c - s - 0.03, high - 0.03, 1.7, { mat: y < 0.35 ? BURNT : y < 1.2 ? OLD : STONE, course: -1, yaw, solid: false, seed: h(floor(u * 3), j) }); // prettier-ignore
          u += long;
        }
        y += high;
      }
      for (let u = 0; u < L;) {
        // the stones along the edge, worn round by ropes
        const long = min(L - u, 1.3 + 0.8 * h(floor(u * 3), seed + 9)),
          m = u + long / 2;
        b.block(x0 + dx * m + dz * -0.1, Q.y - 0.26, z0 + dz * m + dx * 0.1, long - 0.04, 0.3 + 0.03 * h(floor(u), 3), 1.0, { mat: OLD, course: -1, yaw, solid: false, seed: h(floor(u), 7) }); // prettier-ignore
        u += long;
      }
    };
  front(-1.05, e, -1.05, a, -2.9, 10);
  front(-1.05, a - 0.9, 11, a - 0.9, -1.2, 40);
  front(11, e + 0.9, -1.05, e + 0.9, -1.2, 60);
  // paved, by many hands over many years: big flat stones near the water, smaller ones behind, a few gone
  for (let x = -0.55, j = 0; x < 11.4; j++) {
    const deep = (x < 3 ? 1.15 : 0.8) + 0.35 * h(j, 90);
    for (let z = a - 0.6 - h(j, 91); z < e + 0.6;) {
      const long = (x < 3 ? 1.5 : 1) + 1.1 * h(floor(z * 5) + 700, j + 100),
        gone = smooth(6, 12, x) * 0.5 + 0.03;
      if (h(floor(z * 7) + 900, j + 130) > gone)
        b.block(x + deep / 2, Q.y - 0.3 + 0.05 * h(floor(z * 3) + 700, j + 160), z + long / 2, deep - 0.05, 0.32, long - 0.05, { mat: h(floor(z * 5) + 700, j + 190) < 0.35 * smooth(5, 11, x) ? STONE : OLD, course: -1, solid: false, yaw: 0.04 * (h(floor(z * 9) + 900, j) - 0.5), roll: 0.02 * (h(floor(z * 9) + 900, j + 50) - 0.5), seed: h(floor(z * 9) + 700, j + 20) }); // prettier-ignore
      z += long;
    }
    x += deep;
  }
  b.solidOnly([[-1.6, -3, a - 1.5], [0.2, -3, a - 1.5], [0.2, -3, e + 1.5], [-1.6, -3, e + 1.5], [-1.6, Q.y, a - 1.5], [0.2, Q.y, a - 1.5], [0.2, Q.y, e + 1.5], [-1.6, Q.y, e + 1.5]]); // prettier-ignore
  // two flights of steps down its face, which end in the mud
  for (const z0 of [-40, 26])
    for (let i = 0; i < 17; i++) {
      const y = Q.y - 0.27 * (i + 1);
      b.block(-2.35, y - 0.9, z0 + i * 0.33, 1.25, 1.14, 0.36, { mat: y < 0.35 ? BURNT : OLD, course: -1, solid: false, seed: h(i, 11) }); // prettier-ignore
    }
  // posts to tie up at, and ladders where there are no steps
  for (let z = a + 5, i = 0; z < e - 3; z += 8 + 3 * h(i++, 12)) {
    b.pillar(-0.45 + 0.2 * h(i, 13), Q.y - 0.4, z, 0.17, 0.14, 1.1 + 0.2 * h(i, 14), { mat: WOOD, course: 0, lean: 0.06, leanTo: 6 * h(i, 15) }); // prettier-ignore
    stick(b, [-0.6, Q.y + 0.42, z], [-0.1, Q.y + 0.5, z + 0.05], 0.05, rag(14));
  }
  for (const z of [-58, -13, 8])
    for (const s of [-0.24, 0.24]) {
      stick(b, [-2.15, -2.2, z + s], [-2.0, Q.y + 0.5, z + s], 0.045, w);
      if (s > 0) for (let i = 0; i < 16; i++) stick(b, [-2.1, -1.9 + 0.31 * i, z - 0.28], [-2.1, -1.9 + 0.31 * i, z + 0.28], 0.028, w); // prettier-ignore
    }
  // the crane: a post that turns, a long arm, a rope with a barrel in its sling
  const c = put(b, 1.1, Q.y, -24, 0.35);
  c.block(0, 0, 0, 1.6, 0.35, 1.6, W);
  c.block(0, 0, 0, 0.42, 5.2, 0.42, { ...W, tx: 0.7, tz: 0.7 });
  stick(c, [1.3, 3.3, 0], [-4.2, 6.4, 0], 0.15, w);
  stick(c, [0, 1.6, 0], [-2.4, 5.3, 0], 0.1, w);
  stick(c, [-4.15, 6.35, 0], [-4.15, 2.0, 0], 0.022, { ...rag(14), thin: 1 });
  stick(c, [1.25, 3.35, 0], [0.7, 0.9, 0.35], 0.022, { ...rag(14), thin: 1 });
  barrel(put(c, -4.15, 1.05, 0), false);
  for (let i = 0; i < 8; i++)
    stick(c, [0.25, 0.95, 0], [0.25, 0.95 + 0.62 * cos(i * 0.785), 0.62 * sin(i * 0.785)], 0.03, w);
}
// Tall and narrow, tarred black, boards outside and nets within: each family has one, and there was no room to build them any wider.
function hut(b, i) {
  const [x, z] = HUT(i),
    wide = 3 + 0.7 * h(i, 20),
    deep = 3.6 + 0.8 * h(i, 21),
    high = 5 + 1.8 * h(i, 22),
    peak = 1.7 + 0.5 * h(i, 23),
    o = put(b, x - AT.x, sample(x, z) - MEAN - 0.15, z - AT.z, -PI / 2 + 0.09 * (h(i, 24) - 0.5)), // its door to the water
    lean = 0.05 * (h(i, 25) - 0.5),
    X = wide / 2,
    Z = deep / 2,
    wall = (n, from, to, thick, top) => {
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n,
          px = lerp(from[0], to[0], u),
          pz = lerp(from[1], to[1], u),
          L = hypot(to[0] - from[0], to[1] - from[1]) / n;
        o.block(px, 0, pz, L + 0.015, top(u) - 0.12 * h(i * 40 + k, 26 + round(px * 3)), thick, { ...t, yaw: atan2(-(to[1] - from[1]), to[0] - from[0]), dx: lean, seed: h(k, 27 + i) }); // prettier-ignore
      }
    };
  wall(9, [-X, -Z], [X, -Z], 0.07 + 0.02, u => high + peak * (1 - Math.abs(u - 0.5) * 2));
  wall(9, [-X, Z], [X, Z], 0.08, u => high + peak * (1 - Math.abs(u - 0.5) * 2));
  wall(10, [-X, -Z], [-X, Z], 0.08, () => high);
  wall(10, [X, -Z], [X, Z], 0.08, () => high);
  o.solidOnly([[-X, 0, -Z], [X, 0, -Z], [X, 0, Z], [-X, 0, Z], [-X, high, -Z], [X, high, -Z], [X, high, Z], [-X, high, Z]]); // prettier-ignore
  for (const e of [-1, 1]) {
    const P = [[e * (X + 0.28), high - 0.32, -Z - 0.3], [e * (X + 0.28), high - 0.32, Z + 0.3], [0, high + peak + 0.04, Z + 0.3], [0, high + peak + 0.04, -Z - 0.3]].map(p => [p[0] + lean, p[1], p[2]]); // prettier-ignore
    o.hex([...P, ...P.map(p => [p[0], p[1] + 0.13, p[2]])], { mat: h(i, 28) < 0.35 ? THATCH : WOOD, course: 0.1, solid: false }); // prettier-ignore
  }
  // the door, a hatch above it with a beam to hoist by, sometimes painted
  const paint = h(i, 29) < 0.5 ? rag([7, 12, 11, 3][i % 4]) : w;
  o.block(-0.2, 0.05, -Z - 0.05, 0.95, 1.95, 0.07, paint);
  o.block(0.05, high * 0.55, -Z - 0.05, 0.85, 1.05, 0.07, paint);
  stick(o, [lean, high + peak * 0.35, -Z + 0.3], [lean, high + peak * 0.4, -Z - 1.1], 0.07, w);
  stick(o, [lean, high + peak * 0.4, -Z - 1.0], [0.1, 2.6, -Z - 0.7], 0.014, { ...rag(14), thin: 1 });
  // what leans and lies about outside
  if (h(i, 30) < 0.7) barrel(put(o, X - 0.4, 0.1, -Z - 0.6));
  if (h(i, 31) < 0.6) basket(put(o, -X + 0.1, 0.1, -Z - 0.7));
  for (let k = 0; k < 3; k++) stick(o, [X + 0.12 + 0.12 * k, 0, -Z + 0.6 + 0.2 * k], [X + 0.06, 3.2 + 0.5 * h(k, i), -Z + 1.1 + 0.3 * k], 0.035, w); // prettier-ignore
}
// Nets hung out to dry on a line of posts, and split fish on racks.
function nets(b, x, z, yaw, n, seed) {
  const o = put(b, x, sample(AT.x + x, AT.z + z) - MEAN - 0.05, z, yaw);
  for (let i = 0; i <= n; i++)
    stick(o, [i * 2.4, -0.2, 0], [i * 2.4 + 0.1 * (h(i, seed) - 0.5), 1.95, 0.05], 0.05, w);
  for (let i = 0; i < n; i++) {
    stick(
      o,
      [i * 2.4 - 0.1, 1.86, 0.02],
      [i * 2.4 + 2.5, 1.86 + 0.06 * (h(i, seed + 1) - 0.5), 0.02],
      0.04,
      w,
    );
    for (let k = 0; k < 13; k++) {
      const u = i * 2.4 + 0.12 + k * 0.17,
        low = 0.35 + 0.35 * sin(u * 1.3 + seed) ** 2;
      stick(o, [u, 1.88, 0.05], [u + 0.1 * sin(k), low, 0.14 + 0.05 * sin(k * 2.2)], 0.012, rag(8));
      if (k % 2 === 0) stick(o, [u - 0.1, low + 0.25 + 0.1 * k * 0.8, 0.13], [u + 0.4, low + 0.15 + 0.1 * k * 0.8, 0.13], 0.01, rag(8)); // prettier-ignore
    }
  }
}
function racks(b, x, z, yaw, n, seed) {
  const o = put(b, x, sample(AT.x + x, AT.z + z) - MEAN - 0.05, z, yaw);
  for (let i = 0; i <= n; i++)
    for (const e of [-1, 1]) stick(o, [i * 1.9, -0.2, e * 0.75], [i * 1.9, 2.1, e * 0.08], 0.045, w);
  for (const [y, e] of [
    [2.05, 0],
    [1.45, -0.3],
    [1.45, 0.3],
    [0.9, -0.5],
    [0.9, 0.5],
  ]) {
    stick(o, [-0.2, y, e], [n * 1.9 + 0.2, y, e], 0.03, w);
    for (let k = 0; k < n * 9; k++) {
      if (hash(k + seed * 100, round(y * 10 + e * 10), 2951) < 0.22) continue;
      const u = 0.1 + k * 0.21;
      // two and two, tied by the tail
      o.block(u, y - 0.4, e + 0.03, 0.1, 0.38, 0.035, { mat: 15, glyph: -1, solid: false, tx: 0.45, yaw: 0.5 * (h(k, seed) - 0.5), roll: 0.1 * (h(k, seed + 1) - 0.5) }); // prettier-ignore
    }
  }
}
function moles(b) {
  for (const [q, m] of HAVEN.moles.entries()) {
    let run = 0;
    for (let i = 1; i < m.way.length; i++) {
      const [ax, az] = m.way[i - 1],
        dx = m.way[i][0] - ax,
        dz = m.way[i][1] - az,
        L = hypot(dx, dz),
        yaw = atan2(-dz, dx),
        at = (u, s) => [ax + (dx * u) / L - (dz / L) * s - AT.x, az + (dz * u) / L + (dx / L) * s - AT.z];
      for (let u = 0; u < L;) {
        // flat stones to walk on, laid across, some sunk
        const long = 0.85 + 0.7 * h(run++, 41 + q);
        for (const e of [-1, 0, 1]) {
          const s = e * m.half * 0.62,
            [x, z] = at(u + long / 2, s);
          b.block(x, m.y - 0.38 - 0.06 * h(run, 42 + e), z, long - 0.04, 0.42, m.half * 0.62 - 0.03, { mat: OLD, course: -1, yaw: yaw + 0.05 * (h(run, 45 + e) - 0.5), solid: false, roll: 0.04 * (h(run, 47 + e) - 0.5), seed: h(run, 44 + e) }); // prettier-ignore
        }
        u += long;
      }
      for (let u = 0, k = 0; u < L; u += TOUCH ? 1.7 : 1.05, k++)
        for (const e of [-1, 1]) {
          // and blocks tipped down on either side, for the sea to wear out before it gets at the rest
          const n = run * 7 + k * 3 + (e + 1),
            s = e * (m.half + 0.7 + 4.2 * h(n, 50)),
            [x, z] = at(u, s),
            y = sample(AT.x + x, AT.z + z) - MEAN;
          if (y < -3.4 || y > m.y + 0.1) continue;
          const r = 0.45 + 0.55 * h(n, 51);
          b.block(x, y - r * 0.7, z, r * 2, r * (1.1 + 0.4 * h(n, 52)), r * 1.5, { mat: y < 0.1 ? BURNT : STONE, course: -1, yaw: 6 * h(n, 53), pitch: 0.5 * (h(n, 54) - 0.5), roll: 0.6 * (h(n, 55) - 0.5), tx: 0.72, tz: 0.7, solid: false, seed: h(n, 56) }); // prettier-ignore
        }
    }
  }
  // the fire that boats come home by: a round tower, twice as high as a man, and an iron basket on it
  const [fx, fz] = HAVEN.moles[0].way.at(-1),
    y = HAVEN.moles[0].y,
    o = put(b, fx - AT.x, y - 0.1, fz - AT.z);
  for (let i = 0; i < 9; i++)
    o.round(
      [0, i * 0.52, 0],
      [0, i * 0.52 + 0.53, 0],
      1.62 - 0.07 * i,
      1.57 - 0.07 * i,
      { mat: STONE, course: 0.27, caps: 0 },
      14,
    );
  o.solidOnly(
    [0, 4.7].flatMap(v => [
      [-1.25, v, -1.25],
      [1.25, v, -1.25],
      [1.25, v, 1.25],
      [-1.25, v, 1.25],
    ]),
  );
  o.block(0, 4.62, 0, 2.5, 0.16, 2.5, { mat: OLD, course: -1, yaw: 0.4 });
  for (let i = 0; i < 9; i++) stick(o, [0.42 * cos(i * 0.7), 4.85, 0.42 * sin(i * 0.7)], [0.66 * cos(i * 0.7), 5.6, 0.66 * sin(i * 0.7)], 0.03, { mat: IRON, solid: false }); // prettier-ignore
  billets(put(o, 0, 4.95, 0), 6, 0.4, 3);
  for (let i = 0; i < 15; i++)
    stick(o, [1.72 - 0.032 * i, 0.32 * i, -0.24], [1.72 - 0.032 * i, 0.32 * i, 0.24], 0.03, w);
  for (const e of [-0.24, 0.24]) stick(o, [1.74, 0, e], [1.24, 5.2, e], 0.04, w);
}
function yard(b) {
  nets(b, 9, 47, 0.15, 5, 3);
  nets(b, 12, 53, 0.1, 4, 5);
  nets(b, 24, -66, 1.45, 3, 8);
  racks(b, 22, 47, 0.2, 5, 1);
  racks(b, 23.5, 55, 0.12, 4, 2);
  racks(b, 25, 62, 0.25, 4, 4);
  for (let k = 0; k < BOATS; k++)
    for (const i of [0, 1]) {
      const [x, z] = bench(k, i);
      stool(put(b, x - AT.x, sample(x, z) - MEAN, z - AT.z, PI / 2));
    }
  for (let i = 0; i < SALTERS; i++) {
    const [x, z] = table(i),
      o = put(b, x + 0.75 - AT.x, sample(x + 0.75, z) - MEAN, z - AT.z);
    o.block(0, 0.72, 0, 0.8, 0.07, 2.1, W);
    for (const e of [-0.9, 0.9])
      for (const f of [-0.3, 0.3]) stick(o, [f, 0, e], [f * 0.8, 0.74, e], 0.04, w);
    for (let k = 0; k < 7; k++) o.block(0.2 * (h(k, 60 + i) - 0.5), 0.79, -0.8 + 0.26 * k, 0.34, 0.05, 0.1, { mat: 22, glyph: -1, solid: false, tz: 0.6, yaw: 0.8 * (h(k, 61) - 0.5) }); // prettier-ignore
    barrel(put(o, 1, 0, -0.7));
    barrel(put(o, 1.1, 0, 0.1));
    basket(put(o, 0.95, 0, 1));
  }
  // chests, barrels, coils of rope, timber, an anchor: whatever a quay collects
  for (let i = 0; i < 26; i++) {
    const u = h(i, 70),
      z = lerp(Q.from + 3, Q.to - 3, h(i, 71)) - AT.z,
      x = i % 3 ? 11.5 + 2 * h(i, 72) : 2 + 1.2 * h(i, 72),
      o = put(b, x, Q.y, z, 6 * h(i, 73));
    if (Math.abs(z + 24) < 4) continue;
    if (u < 0.3) barrel(o);
    else if (u < 0.5) basket(o);
    else if (u < 0.75)
      for (let k = 0; k < 22; k++) {
        const a = k * 0.72,
          r = 0.36 - 0.004 * k;
        stick(o, [r * cos(a), 0.04 + 0.012 * k, r * sin(a)], [r * cos(a + 0.75), 0.05 + 0.012 * k, r * sin(a + 0.75)], 0.032, { ...rag(14), thin: 1 }); // prettier-ignore
      }
    else
      for (let k = 0; k < 4; k++)
        board(o, 0, 0.05 + 0.05 * k, 0.05 * k, 2 + h(k, i), 0.1 * (h(k, 75) - 0.5), h(k, 74));
  }
  // an old boat that will not go out again, upside down, and somebody's shed now
  for (let i = 0; i < 5; i++) rock(put(b, 30 + 3 * h(i, 80), sample(AT.x + 30, AT.z + 50 + 6 * i) - MEAN, 50 + 6 * i), 0.35 + 0.3 * h(i, 81), i, false); // prettier-ignore
}

// ------------------------------------------------------------------ the part of the game
// Who lives there, which boats there still are and which of them stay in is not worked out here but in base/ports.js, whether anybody stands there or not.
export class Harbour {
  constructor(g) {
    Object.assign(this, { g, stage: g.edge.stage, built: null, boats: [], folk: new Map(), clock: 0 });
  }
  get port() {
    return this.g.roads.trade?.ports?.of(HAVEN.id) ?? null;
  }
  get stay() {
    return this.port?.stay ?? (() => false);
  }
  get day() {
    return this.g.date();
  }
  #build() {
    const mat = this.g.edge.homes.mat,
      part = (seed, ...draw) => {
        const b = new Mason(seed);
        for (const f of draw) f(b);
        const m = new THREE.Mesh(b.geometry(), mat);
        m.renderOrder = 1;
        this.stage.put(m, AT);
        return { mesh: m, solids: b.solids };
      };
    this.built = [
      part(0.31, quay),
      part(0.52, moles),
      part(0.23, b => { for (let i = 0; i < 7; i++) hut(b, i); }), // prettier-ignore
      part(0.71, yard),
    ];
    const kinds = Array.from({ length: BOATS }, (_, k) => k).map(k =>
      ['furled', 'set'].map(sail => {
        const b = new Mason(0.4);
        smack(b, { sail, k });
        this.hull = b.solids;
        return b.geometry();
      }),
    );
    this.boats = kinds.map((l, k) => {
      const at = { x: 0, y: -999, z: 0 };
      return {
        k,
        at,
        on: l.map(q => {
          const m = new THREE.Mesh(q, mat);
          m.rotation.order = 'YXZ';
          m.renderOrder = 1;
          m.visible = false;
          this.stage.put(m, at);
          return m;
        }),
      };
    });
  }
  show(on) {
    for (const p of this.built ?? []) p.mesh.visible = on;
    if (!on) for (const b of this.boats) for (const m of b.on) m.visible = false;
  }
  // How a boat lies at this moment: on the water as the waves have it, or on its keel and one side in the mud.
  #lies(b, dt) {
    const { ocean } = this.g.sea,
      o = boat(b.k, this.day, this.stay),
      time = this.clock,
      { at } = b;
    Object.assign(b, { o, x: o.x, z: o.z, yaw: o.yaw });
    if (o.out || b.bed === undefined) b.bed = sample(o.x, o.z);
    if (!o.out && b.was?.out) b.bed = sample(o.x, o.z);
    b.was = o;
    const s = sin(o.yaw),
      c = cos(o.yaw),
      y = (d, e) => ocean.height(o.x - s * d + c * e, o.z - c * d - s * e, b.bed),
      bow = y(3, 0),
      stern = y(-3, 0),
      right = y(0, 1.3),
      left = y(0, -1.3),
      open = 1 - shelter(o.x, o.z),
      float = (bow + stern + right + left) / 4,
      lies = b.bed + DRAFT + 0.1,
      dry = smooth(-0.05, 0.42, lies - float),
      // it follows the water slowly, for it is heavy
      k = dt ? 1 - Math.exp(-dt * 2.6) : 1,
      up = max(float, lies - 0.22 * dry);
    b.y = b.y === undefined || !dt || Math.abs(b.y - up) > 3 ? up : b.y + (up - b.y) * k;
    const pitch = (1 - dry) * (atan2(bow - stern, 6) * 0.8 + 0.012 * sin(time * 0.9 + b.k)),
      roll = dry * 0.21 * (BERTHS[b.k].side ?? 1) + (1 - dry) * (atan2(right - left, 2.6) * 0.7 + (0.02 + 0.05 * open) * sin(time * 1.25 + b.k * 2) + (o.sails ? 0.11 : 0)); // prettier-ignore
    b.pitch = dt ? (b.pitch ?? pitch) + (pitch - (b.pitch ?? pitch)) * k : pitch;
    b.roll = dt ? (b.roll ?? roll) + (roll - (b.roll ?? roll)) * k : roll;
    Object.assign(at, { x: o.x, y: b.y, z: o.z });
    b.on.forEach((m, i) => {
      m.visible = i === (o.sails ? 1 : 0);
      m.rotation.set(b.pitch, o.yaw, b.roll);
    });
    // its wake
    if (o.out && !o.nets && dt) this.stage.ripples?.body?.(b, o.x, b.y - 0.3, o.z, 0.9, 1);
  }
  update(dt, seen = true) {
    const { eye } = this.stage,
      near = hypot(eye.x - AT.x, eye.z - AT.z) < SEEN && seen;
    this.clock += dt;
    if (!near) {
      if (this.on) this.show((this.on = false));
      return;
    }
    if (!this.built) this.#build();
    if (!this.on) this.show((this.on = true));
    for (const b of this.boats) {
      b.gone = !!this.port?.boats[b.k]?.gone;
      if (b.gone) for (const m of b.on) m.visible = false;
      else this.#lies(b, dt);
    }
  }
  around(x, z, r) {
    if (!this.on || hypot(x - AT.x, z - AT.z) > 260 + r) return [];
    return [
      ...this.built.map(p => ({ d: { ...AT, yaw: 0 }, solids: p.solids })),
      ...this.boats.filter(b => !b.gone && hypot(b.x - x, b.z - z) < r + 6).map(b => ({ d: { ...b.at, yaw: b.yaw }, solids: this.hull })),
    ]; // prettier-ignore
  }
  // The fire at the end of the mole, and lanterns in the boats that are out after dark.
  lit(day) {
    if (!this.on) return [];
    const l = [];
    if (burns(day - floor(day))) {
      const [x, z] = HAVEN.moles[0].way.at(-1);
      l.push({ x, y: MEAN + HAVEN.moles[0].y + 4.9, z, wide: 2.6, hot: 2.2 });
    }
    // and a lantern in every boat that is out in the dark, so that they can count each other
    if (day % 1 > 0.6 || day % 1 < 0.01)
      for (const b of this.boats) if (b.o?.out && !b.gone) l.push({ x: b.x + 3.3 * sin(b.yaw), y: b.y + 0.95, z: b.z + 3.3 * cos(b.yaw), wide: 0.4, hot: 0.7 }); // prettier-ignore
    return l;
  }
  // Whoever has that place now (ports.js, slot), as somebody one can see and talk to; null where it is empty.
  #who(slot, job) {
    const { port } = this,
      q = port?.at(slot);
    if (!q || !port.fit(q)) return null;
    const n = 880000 + q.id,
      { s } = this.g.edge.loners.world;
    let p = this.folk.get(q.id);
    if (!p) {
      for (const id of this.folk.keys()) if (!port.find(id)) (delete s.people[880000 + id], this.folk.delete(id)); // prettier-ignore
      p = s.people[n] = {
        id: n,
        name: q.name,
        sex: q.sex,
        folk: 'alone',
        home: null,
        health: 1,
        bold: 0.6 * hash(n, 3, 2953),
        grudge: {},
        parents: [],
        dye: [6, 12, 8, 1, 10, 0, 7, 11][floor(hash(n, 5, 2953) * 8)],
        seat: port.name(q.id), // and that is their name in the book too
        job: 'fisher',
      };
      this.folk.set(q.id, p);
    }
    p.sea = job;
    p.slot = slot;
    p.born = -port.age(q);
    return p;
  }
  // Hands everybody of the waterside to whoever draws people (loners.js).
  people(add, world, day) {
    if (!this.on) return;
    const { eye } = this.stage;
    if (hypot(eye.x - AT.x, eye.z - AT.z) > 520 && !this.boats.some(b => hypot(b.x - eye.x, b.z - eye.z) < 260)) return; // prettier-ignore
    const as = (p, o, doing) => p && o && add(world, p, { x: o.x, z: o.z, yaw: o.yaw, act: o.goes ? (o.act ?? undefined) : o.act, gear: GEAR[o.gear] ?? GEAR.none, doing, ...(o.sits && !o.goes && { seat: this.#stool(o) }) }); // prettier-ignore
    for (const b of this.boats)
      for (const i of [0, 1]) {
        const p = b.gone ? null : this.#who(`b${b.k}.${i}`, 'boat'),
          o = p && hand(b.k, i, day, this.stay);
        if (!o) continue;
        if (!o.aboard) as(p, o, 'on the quay');
        else {
          const s = sin(b.yaw),
            c = cos(b.yaw),
            d = i ? -0.45 : -2.75, // one at the tiller, one amidships
            at = b.o?.nets && i ? 1.3 : d,
            // at: metres towards the bow
            x = b.x - s * at,
            z = b.z - c * at,
            y = b.y + 0.3 + b.pitch * at;
          add(world, p, { x, z, yaw: b.yaw + (i ? PI : 0), y: b.y - 0.12, act: 'sitting-idle', seat: { x, y, z, lip: 0.15, floor: b.y - 0.1 }, rides: true, gear: GEAR.none, doing: 'fishing' }); // prettier-ignore
        }
      }
    for (let i = 0; i < GLEANERS; i++) as(this.#who(`s${i}`, 'sands'), gleaner(i, day), 'on the sands');
    for (let i = 0; i < SALTERS; i++) as(this.#who(`t${i}`, 'tables'), salter(i, day), 'at the tables');
    as(this.#who('f0', 'fire'), keeper(day), 'keeping the fire');
  }
  #stool(o) {
    const y = sample(o.x, o.z);
    return { x: o.x, y: y + 0.42, z: o.z, lip: 0.16, floor: y };
  }
  // Why they do what one sees them do (reasons.js).
  #why(p, o) {
    const [kind, k, , i] = p.slot,
      { day, stay } = this,
      does =
        kind === 'b' ? hand(+k, +i, day, stay) : kind === 's' ? gleaner(+k, day) : kind === 't' ? salter(+k, day) : keeper(day); // prettier-ignore
    return (
      does &&
      because(this.port, p.slot, { ...does, ...o, mate: kind === 'b' && hand(+k, 1 - i, day, stay)?.does })
    );
  }
  // What they say to whoever stops beside them.
  says(p, n) {
    const now = tells(this.day),
      out = this.boats.filter(b => b.o?.out).length,
      { swell } = this.g.sea,
      night = this.day % 1 > 0.62,
      on = this.port ? weighs(this.port, p.slot, id => this.g.roads.name1(id)) : [],
      why = says(this.#why(p, { now, swell, out })),
      L = [on[0], why, ...on.slice(1, 3), now.text].filter(Boolean); // first what weighs on them, then what they are doing and why, then the sea
    if (p.sea === 'boat') {
      const k = +p.slot[1],
        next = boat(k, this.day, this.stay).trip,
        b = this.boats[k];
      if (b?.o?.out) return n % 2 ? 'Sit still. No, stiller.' : 'You would frighten less if you were a fish.';
      if (swell > 1.8) L.push('Look at it. Nobody goes out in that. The fish can have a holiday.');
      else if (next && next.off - this.day < 0.12) L.push('We go with this tide. If we miss it we sit here looking foolish for half a day.');
      else L.push('She draws two feet of water and there is none. So I mend nets.');
      L.push('The ebb takes us out and the flood brings us back. All we do is argue with it at the edges.', now.big ?? 'Every hole in this net let something go. I remember most of them.', 'My father could not swim either. It only makes it longer.'); // prettier-ignore
    } else if (p.sea === 'sands')
      L.push(now.up ? 'It has turned. When it comes, it comes behind you first, so watch the low places.' : 'You follow it out, and you keep one ear on it.', 'Two little holes side by side, there. Dig quick.', now.big ?? 'Best when the moon is full. Then there is sand to walk on that nobody has seen for a week.', 'I leave when the birds leave.'); // prettier-ignore
    else if (p.sea === 'fire')
      L.push(out ? `${['No boats', 'One boat', 'Two boats', 'Three boats', 'Four boats', 'Five boats', 'Six boats', 'Seven boats', 'All eight'][out]} out. I count them as they come in, and then I sleep.` : 'They are all in. I light it anyway. There are other harbours.', 'From out there it is all one black line. This is the only full stop in it.', 'It eats a cartload of wood in a week.'); // prettier-ignore
    else L.push('Salt on the fish, salt on the hands, salt in the bread. We hardly notice.', out ? 'When they come in there will be no time to talk, so talk now.' : 'What is in these barrels will be eaten in Hartholm by people who have never seen where it came from.', 'Gulls are only cousins one did not invite.'); // prettier-ignore
    if (night) L.push('You should be asleep. So should I, but the tide does not ask.');
    return L[(n + (p.id % 2)) % L.length];
  }
  // Where gulls sit: on the posts, the ridges of the huts, the mole, and in the wake of whatever smells of fish.
  perches(n) {
    const l = [];
    for (let i = 0; i < n; i++) {
      const u = Math.random();
      if (u < 0.3) {
        const [x, z] = HUT(floor(Math.random() * 7));
        l.push({ x, y: sample(x, z) + 5.6 + 3 * Math.random(), z });
      } else if (u < 0.7) {
        const m = HAVEN.moles[floor(Math.random() * 2)],
          q = floor(Math.random() * (m.way.length - 1)),
          v = Math.random();
        l.push({
          x: lerp(m.way[q][0], m.way[q + 1][0], v),
          z: lerp(m.way[q][1], m.way[q + 1][1], v),
          y: MEAN + m.y + 0.03,
        });
      } else {
        const z = lerp(Q.from, Q.to, Math.random());
        l.push({ x: Q.x - 1.2 + 0.4 * Math.random(), z, y: MEAN + Q.y + 0.05 });
      }
    }
    return l;
  }
}

// The two mills and the wheels somebody puts in the brook: built with a Mason, their moving parts turned by wheels.js.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { WOOD, STONE, THATCH, IRON, STRAW, DAUB } from 'base/homes.js';
import { stick, put, bucket, basket } from 'base/goods.js';
import { MILL, MILL2, RACE2, WEIR, LEAT, mid, sample, bedAt, riverBed } from './land.js';
import { Wheel, WORK } from './wheels.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  W = { mat: WOOD },
  S = { mat: STONE },
  I = { mat: IRON, ...no };
const Z = new THREE.Vector3(0, 0, 1);

// A wheel round the z axis: rings, arms, and buckets or paddles.
function wheelShape(b, r, wide, kind) {
  const n = kind === 'river' ? 20 : kind === 'over' ? 18 : 12,
    arms = kind === 'river' ? 8 : 6,
    rim = kind === 'over' ? 0.22 : 0.14;
  for (const s of [-1, 1]) {
    const z = (s * (wide - 0.1)) / 2;
    b.ring(0, 0, z, r - rim / 2 - (kind === 'over' ? 0 : 0.26), rim, 0.08, { n: n * 2, gap: 0, ...w });
    if (kind === 'river') b.ring(0, 0, z, r * 0.62, 0.1, 0.07, { n: 16, gap: 0, ...w });
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * 6.2832;
      stick(b, [0, 0, z], [Math.cos(a) * (r - 0.12), Math.sin(a) * (r - 0.12), z], 0.055, w);
    }
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832,
      c = Math.cos(a),
      s = Math.sin(a),
      q = (u, v, z) => [c * u - s * v, s * u + c * v, z],
      h = (wide - 0.12) / 2;
    if (kind === 'over') {
      // a floor and a slanting front make a bucket that is open where it goes up to the flume
      const f = [q(r - 0.24, -0.02, -h), q(r - 0.24, 0.02, -h), q(r - 0.24, 0.02, h), q(r - 0.24, -0.02, h)];
      const g = [q(r, 0.17, -h), q(r, 0.21, -h), q(r, 0.21, h), q(r, 0.17, h)];
      b.hex([...f, ...g], w);
    } else {
      const d = kind === 'river' ? 0.62 : 0.36,
        f = [q(r - d, -0.025, -h), q(r - d, 0.025, -h), q(r - d, 0.025, h), q(r - d, -0.025, h)],
        g = [q(r, -0.025, -h), q(r, 0.025, -h), q(r, 0.025, h), q(r, -0.025, h)];
      b.hex([...f, ...g], w);
    }
  }
  if (kind === 'over') b.pillar(0, 0, 0, 0.01, 0.01, 0.01, w);
}
const shaft = (b, z0, z1, r) => {
  for (let i = 0; i < 8; i++) {
    const p = (i / 8) * 6.2832,
      q = ((i + 1) / 8) * 6.2832,
      c = (a, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
    b.hex([[0, 0, z0], c(p, z0), c(q, z0), [0, 0.001, z0], [0, 0, z1], c(p, z1), c(q, z1), [0, 0.001, z1]], w);
  }
};
function roof(b, x, y, z, wide, deep, rise, mat = THATCH) {
  // its ridge runs along z
  const th = 0.24,
    o = 0.45;
  for (const s of [-1, 1]) {
    const A = [
      [x + s * (wide / 2 + o), y - (o * rise) / (wide / 2), z - deep / 2 - o],
      [x + s * (wide / 2 + o), y - (o * rise) / (wide / 2), z + deep / 2 + o],
      [x, y + rise, z + deep / 2 + o],
      [x, y + rise, z - deep / 2 - o],
    ];
    b.hex([...A, ...A.map(p => [p[0], p[1] + th, p[2]])], { mat, ...no });
  }
}
// Posts and a loft, open towards the water so that one sees what goes on inside. side: which x is open.
function shed(b, wide, deep, high, side) {
  for (const x of [-1, 1]) for (const z of [-1, -0.33, 0.33, 1]) b.block((x * wide) / 2, -0.8, (z * deep) / 2, 0.2, high + 0.8, 0.2, W);
  for (const z of [-1, 1]) b.block(0, high - 0.16, (z * deep) / 2, wide + 0.3, 0.18, 0.2, w);
  for (const x of [-1, 1]) b.block((x * wide) / 2, high - 0.02, 0, 0.2, 0.18, deep + 0.3, w);
  b.block(0, -0.25, 0, wide, 0.27, deep, { mat: WOOD });
  const boards = Math.round(deep / 0.3);
  for (let i = 0; i < boards; i++)
    b.block((-side * wide) / 2, 0, -deep / 2 + (i + 0.5) * 0.3, 0.05, high - 0.05, 0.285, { ...w, seed: (i * 0.37) % 1 });
  b.solidOnly([[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([x, z]) => [[(-side * wide) / 2 + x * 0.1, 0, (z * deep) / 2]]).concat([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [(-side * wide) / 2 + x * 0.1, high, (z * deep) / 2]))); // prettier-ignore
  roof(b, 0, high + 0.12, 0, wide, deep, wide * 0.42);
}
const sacks = (b, x, z, n) => {
  for (let i = 0; i < n; i++) b.block(x + (i % 3) * 0.44, Math.floor(i / 3) * 0.32, z + 0.05 * (i % 2), 0.42, 0.34, 0.6, { mat: DAUB, tx: 0.8, tz: 0.8, ...no });
};

export class Mills {
  constructor(stage, mat, feeds) {
    Object.assign(this, { stage, mat, things: [], wheels: [], sound: () => {} });
    this.#brook(feeds.over);
    this.#river(feeds.river);
    this.#weir();
  }
  #mesh(f, at, moving = false) {
    const b = new Mason(0.37);
    f(b);
    const m = new THREE.Mesh(b.geometry(), this.mat);
    m.renderOrder = 1;
    if (moving) m.frustumCulled = false;
    this.stage.put(m, at);
    if (!moving) this.things.push({ d: { yaw: 0, ...at }, solids: b.solids, mesh: m });
    return m;
  }
  #brook(feed) {
    const { house: H, wheel: K, bed, flumeEnd, leatEnd, z } = MILL,
      at = { x: K.x, y: K.y, z },
      wheel = new Wheel({ kind: 'over', r: K.r, wide: K.wide, feed, work: ['stone', 'hammer'] }),
      deep = 6.4,
      z0 = H.z - deep / 2,
      ax = K.y - H.y; // the shaft lies this high over the floor
    this.#mesh(b => {
      // the flume on its trestles
      const u = (flumeEnd + leatEnd) / 2 - K.x - 0.1,
        l = leatEnd - flumeEnd + 0.3,
        y = bed - K.y;
      b.block(u, y - 0.1, 0, l, 0.1, 1.5, W);
      for (const s of [-1, 1]) b.block(u, y - 0.08, s * 0.72, l, 0.62, 0.07, w);
      for (const x of [flumeEnd + 0.9, flumeEnd + 3]) {
        const g = sample(x, z) - K.y;
        for (const s of [-1, 1]) stick(b, [x - K.x, g - 0.3, s * 0.9], [x - K.x, y + 0.6, s * 0.76], 0.085, W);
        b.block(x - K.x, y - 0.22, 0, 0.14, 0.13, 1.8, w);
      }
      // the bearing on the far side
      for (const s of [-1, 1]) stick(b, [s * 0.45, MILL.pit - K.y - 0.3, -0.85], [s * 0.06, -0.05, -0.85], 0.09, W);
      b.block(0, -0.17, -0.85, 0.5, 0.12, 0.26, w);
    }, at);
    const turn = this.#mesh(
      b => {
        wheelShape(b, K.r, K.wide, 'over');
        shaft(b, -1, 5.4, 0.13);
        // cams that lift the hammer, and the wheel that drives the stones
        for (let i = 0; i < WORK.hammer.cams; i++) {
          const a = (i / WORK.hammer.cams) * 6.2832;
          stick(b, [0, 0, 4.9], [Math.cos(a) * 0.34, Math.sin(a) * 0.34, 4.9], 0.055, w);
        }
        b.ring(0, 0, 2.75, 0.62, 0.12, 0.1, { n: 20, gap: 0, ...w });
        for (let i = 0; i < 4; i++) stick(b, [0, 0, 2.75], [Math.cos(i * 1.5708) * 0.6, Math.sin(i * 1.5708) * 0.6, 2.75], 0.04, w);
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * 6.2832;
          stick(b, [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 2.78], [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 2.95], 0.024, w);
        }
      },
      at,
      true,
    );
    const house = { x: H.x, y: H.y, z: H.z };
    this.#mesh(b => {
      shed(b, 5.4, deep, 2.5, -1);
      // the frame that bears the stones
      const o = put(b, K.x - H.x, 0, z + 3.35 - H.z);
      for (const x of [-0.75, 0.75]) for (const q of [-0.35, 0.95]) o.block(x, 0, q, 0.15, 1.1, 0.15, w);
      o.block(0, 1.08, 0.3, 1.8, 0.12, 1.55, w);
      b.pillar(K.x - H.x, 1.2, z + 3.65 - H.z, 0.58, 0.58, 0.2, { mat: STONE, course: 0 });
      // the anvil
      b.pillar(K.x - H.x - 1.65, 0, z + 4.9 - H.z, 0.24, 0.24, 0.42, w);
      b.block(K.x - H.x - 1.65, 0.42, z + 4.9 - H.z, 0.3, 0.14, 0.22, I);
      for (const s of [-1, 1]) b.block(K.x - H.x - 0.72, 0, z + 4.9 + s * 0.18 - H.z, 0.12, 0.72, 0.1, w);
      sacks(b, 1.2, -1.2, 5);
      sacks(b, 1.4, -0.3, 2);
      bucket(put(b, -1.9, 0, -2));
    }, house);
    const stone = this.#mesh(
      b => {
        b.pillar(0, 0, 0, 0.56, 0.55, 0.17, { mat: STONE, course: 0 });
        b.pillar(0, 0.1, 0, 0.06, 0.06, 0.7, w);
        b.block(0.33, 0.17, 0, 0.09, 0.05, 0.09, { mat: IRON, ...no });
        b.block(0, -0.8, 0, 0.07, 0.8, 0.07, w);
      },
      { x: K.x, y: H.y + 1.42, z: z + 3.65 },
      true,
    );
    const hammer = this.#mesh(
      b => {
        b.block(-0.35, -0.06, 0, 2.0, 0.13, 0.12, w);
        b.block(-0.93, -0.19, 0, 0.2, 0.34, 0.18, I);
      },
      { x: K.x - 0.72, y: H.y + 0.66, z: z + 4.9 },
      true,
    );
    this.mill = { wheel, turn, stone, hammer, name: 'The mill by the brook', x: H.x, z: H.z, sacks: 0 };
    this.mill.move = dt => {
      const k = wheel.on;
      turn.rotation.z = wheel.turn % 6.2832;
      if (k.includes('stone')) {
        stone.rotation.y -= wheel.spin * WORK.stone.gear * dt * 0.5;
        this.mill.sacks += (dt * wheel.watts) / 2.2e6;
      }
      // a cam pushes the tail down and lets it go, and the head falls
      const p = ((wheel.turn * WORK.hammer.cams) / 6.2832) % 1,
        up = k.includes('hammer') ? (p < 0.72 ? p / 0.72 : Math.max(0, 1 - ((p - 0.72) / 0.1) ** 2)) : 0;
      if (this.mill.was > 0.72 && p < this.mill.was && k.includes('hammer')) this.mill.struck = false;
      if (p > 0.82 && !this.mill.struck && k.includes('hammer')) {
        this.mill.struck = true;
        this.sound('clang', K.x, z + 4.9);
      }
      this.mill.was = p;
      hammer.rotation.z = -0.34 * up;
    };
    this.wheels.push(this.mill);
  }
  #river(feed) {
    const { wheel: K, x, z, bed, x0, x1, z0, z1 } = RACE2,
      y = bed + K.r + 0.14,
      at = { x, y, z },
      floor = MILL2.y + 0.55,
      wheel = new Wheel({ kind: 'river', r: K.r, wide: K.wide, feed, work: ['stone', 'saw', 'fulling'] });
    this.#mesh(b => {
      // piles and planks on both sides of the race; the row that gathers water slants out into the stream
      for (let q = x0; q <= x1; q += 0.95) {
        b.block(q - x, bed - y - 0.8, z0 - z - 0.12, 0.2, MILL2.y - bed + 1.1, 0.2, W);
        if (q < x1 - 3) b.block(q - x, bed - y - 0.8, z1 - z + 0.4, 0.24, 3.1 + 0.15 * Math.sin(q * 7), 0.24, W);
      }
      for (let i = 0; i < 6; i++) {
        b.block((x0 + x1) / 2 - x, bed - y + i * 0.33, z0 - z - 0.02, x1 - x0, 0.31, 0.06, w);
        if (i < 6) b.block((x0 + x1 - 3) / 2 - x, bed - y + i * 0.33, z1 - z + 0.26, x1 - x0 - 3, 0.31, 0.06, w);
      }
      for (let q = x0 - 6.4; q < x0 + 1; q += 0.34) {
        const out = (x0 + 1 - q) * 0.62;
        b.block(q - x, riverBed(q) - y - 0.6, z1 - z + 0.45 + out, 0.2, 1.75 + 0.16 * Math.sin(q * 9), 0.2, { ...W, roll: 0.05 * Math.sin(q * 5) });
      }
      // what carries the shaft on the water's side
      for (const s of [-1, 1]) stick(b, [s * 0.95, bed - y, z1 - z + 0.42], [s * 0.1, -0.05, z1 - z + 0.42], 0.12, W);
      b.block(0, -0.28, z1 - z + 0.42, 0.7, 0.17, 0.3, w);
    }, at);
    const len = z - MILL2.z,
      turn = this.#mesh(
        b => {
          wheelShape(b, K.r, K.wide, 'river');
          shaft(b, -len - 0.5, 1.45, 0.21);
          b.ring(0, 0, -len + 1.6, 1.0, 0.16, 0.14, { n: 26, gap: 0, ...w });
          for (let i = 0; i < 6; i++) stick(b, [0, 0, -len + 1.6], [Math.cos(i * 1.0472) * 0.95, Math.sin(i * 1.0472) * 0.95, -len + 1.6], 0.055, w);
          for (let i = 0; i < 30; i++) {
            const a = (i / 30) * 6.2832;
            stick(b, [Math.cos(a), Math.sin(a), -len + 1.55], [Math.cos(a), Math.sin(a), -len + 1.32], 0.032, w);
          }
        },
        at,
        true,
      );
    this.#mesh(b => {
      const d = y - floor;
      shed(b, 8.6, 7.4, 3.3, -1);
      for (const s of [-1, 1]) for (const q of [-1.15, 0.85]) b.block(s * 1.05, 0, q - 0.2, 0.2, d + 1.3, 0.2, w);
      b.block(0, d + 1.22, -0.35, 2.7, 0.14, 2.5, w);
      b.pillar(0, d + 1.36, 0.2, 0.68, 0.68, 0.24, { mat: STONE, course: 0 });
      // the saw's frame, and a trunk on its bed
      for (const s of [-1, 1]) b.block(-2.7, 0, -1.9 + s * 0.55, 0.16, 2.6, 0.16, w);
      b.block(-2.7, 2.5, -1.9, 0.2, 0.16, 1.4, w);
      for (const s of [-1, 1]) b.block(-2.7, 0.35, -1.9 + s * 0.34, 5, 0.14, 0.14, w);
      stick(b, [-4.8, 0.72, -1.9], [-0.9, 0.72, -1.9], 0.24, w);
      for (let i = 0; i < 7; i++) b.block(-2.6 + 0.04 * i, 0.02 + i * 0.07, 2.4, 3.2, 0.06, 0.36, { ...w, yaw: 0.02 * (i % 3) });
      sacks(b, 2.4, -2.2, 6);
      sacks(b, 2.2, 1.6, 4);
      basket(put(b, 3.4, 0, 0.2));
    }, { x: MILL2.x, y: floor, z: MILL2.z });
    const stone = this.#mesh(
        b => {
          b.pillar(0, 0, 0, 0.66, 0.65, 0.2, { mat: STONE, course: 0 });
          b.pillar(0, 0.1, 0, 0.07, 0.07, 0.9, w);
          b.block(0.4, 0.2, 0, 0.1, 0.05, 0.1, I);
        },
        { x: MILL2.x, y: y + 1.62, z: MILL2.z + 0.2 },
        true,
      ),
      saw = this.#mesh(
        b => {
          b.block(0, 0, 0, 0.02, 1.3, 0.16, I);
          for (const e of [0, 1.24]) b.block(0, e, 0, 0.1, 0.09, 0.96, w);
          for (const s of [-1, 1]) b.block(0, 0, s * 0.44, 0.07, 1.3, 0.07, w);
        },
        { x: MILL2.x - 2.7, y: floor + 0.5, z: MILL2.z - 1.9 },
        true,
      ),
      sawAt = [...this.stage.placed].pop().at,
      low = sawAt.y;
    const m = { wheel, turn, stone, saw, name: 'The large mill on the river', x: MILL2.x, z: MILL2.z };
    m.move = dt => {
      // the stream runs towards +x under it, so its top comes back towards -x
      turn.rotation.z = wheel.turn % 6.2832;
      if (wheel.on.includes('stone')) stone.rotation.y -= wheel.spin * WORK.stone.gear * dt;
      if (wheel.on.includes('saw')) {
        const a = wheel.turn * WORK.saw.gear;
        sawAt.y = low + 0.22 + 0.22 * Math.sin(a);
        if (Math.floor(a / 3.1416) !== m.beat) {
          m.beat = Math.floor(a / 3.1416);
          this.sound('saw', MILL2.x - 2.7, MILL2.z - 1.9);
        }
      }
    };
    this.wheels.push(m);
  }
  // The sill of the spillway with its posts and a plank to walk on, and the board that shuts the leat.
  #weir() {
    const x = mid(WEIR.z),
      y = WEIR.crest;
    this.#mesh(b => {
      for (let i = -4; i <= 4; i++) b.block(i * 0.78, bedAt(WEIR.z) - y - 0.7, 0, 0.17, 1.6 + (i % 4 ? -0.02 : 1.1), 0.17, w);
      for (let i = 0; i < 5; i++) b.block(0, -0.95 + i * 0.19, 0.06, 6.6, 0.18, 0.12, w);
      b.block(0, 0.98, 0, 8.4, 0.08, 0.5, W);
    }, { x, y, z: WEIR.z });
    const g = LEAT[7],
      yaw = -Math.atan2(LEAT[8][1] - LEAT[6][1], LEAT[8][0] - LEAT[6][0]);
    this.gateAt = { x: g[0], y: MILL.bed + 0.55, z: g[1] };
    const o = { yaw };
    this.#mesh(b => {
      for (const s of [-1, 1]) {
        const k = put(b, 0, 0, 0, yaw);
        k.block(0, -0.4, s * 0.95, 0.2, 2.1, 0.2, w);
      }
      put(b, 0, 0, 0, yaw).block(0, 1.6, 0, 0.18, 0.16, 2.2, w);
    }, { x: g[0], y: MILL.bed, z: g[1] });
    this.gate = this.#mesh(b => {
      const k = put(b, 0, 0, 0, yaw);
      k.block(0, 0, 0, 0.07, 0.85, 1.75, w);
      k.block(0, 0.8, 0, 0.09, 0.9, 0.09, w);
    }, this.gateAt, true);
    this.open = 1;
  }
  // Somebody's own wheel: at { x, y: its middle, z }, yaw: which way the water runs. side: towards which end of the shaft the bank is, reach: how
  // far off; there a small floor on posts carries what the wheel drives, so that one sees what it is good for.
  own(site, at, yaw, feed, { side = 1, reach = 1.2, floor = -0.8 } = {}) {
    const wheel = new Wheel({ kind: site.kind, r: site.r, wide: site.wide, feed, work: ['knocker', 'hammer', 'stone'] }),
      h = site.wide / 2 + 0.18,
      big = site.watts > 200, // a hammer and stones, or only a clapper
      z0 = side * (h + reach),
      far = side * (h + reach + (big ? 2.3 : 0.5)),
      C = Math.cos(yaw),
      N = Math.sin(yaw),
      world = (x, y, z) => ({ x: at.x + x * C + z * N, y: at.y + y, z: at.z - x * N + z * C }),
      meshes = [];
    const made = (f, p, moving) => {
      const m = this.#mesh(f, p, moving);
      meshes.push(m);
      if (moving) {
        m.rotation.order = 'YXZ';
        m.rotation.y = yaw;
      }
      return m;
    };
    made(b => {
      for (const s of [-1, 1]) {
        const o = put(b, 0, 0, 0, yaw);
        o.block(0, -site.r - 0.9, s * h, 0.17, site.r + 1.0, 0.17, w);
        o.block(0, -0.2, s * h, 0.36, 0.1, 0.2, w);
      }
      const o = put(b, 0, 0, 0, yaw);
      if (site.kind === 'dam') {
        // the planked notch and the chute out of it
        const y = site.lip - at.y;
        o.block(-site.r * 0.62 - 0.35, y - 0.09, 0, site.r * 0.75 + 0.7, 0.07, site.wide + 0.1, w);
        for (const s of [-1, 1]) o.block(-site.r * 0.62 - 0.35, y - 0.06, s * (site.wide / 2 + 0.06), site.r * 0.75 + 0.7, 0.4, 0.06, w);
      }
      if (big) {
        const m = (z0 + far) / 2;
        for (let i = 0; i < 8; i++) o.block(0.1, floor - 0.07, m + (i - 3.5) * 0.3, 2.7, 0.07, 0.285, w);
        for (const x of [-1.1, 1.3]) for (const e of [z0, far]) o.block(x, floor - 2.4, e, 0.15, 2.4, 0.15, w);
        // the frame under the stones, the anvil, and the hammer's bearing
        const zs = side * (h + reach + 1.65);
        for (const x of [-0.55, 0.55]) for (const q of [-0.5, 0.5]) o.block(x, floor, zs + q, 0.11, 0.62 - floor, 0.11, w);
        o.block(0, 0.58, zs, 1.35, 0.09, 1.25, w);
        const zh = side * (h + reach + 0.4);
        o.block(-1.3, floor, zh, 0.36, 0.42, 0.34, w);
        o.block(-1.3, floor + 0.42, zh, 0.27, 0.13, 0.2, I);
        for (const s of [-1, 1]) o.block(-0.55, floor, zh + s * 0.16, 0.1, 0.66, 0.08, w);
        o.block(0.95, floor, zs - side * 0.3, 0.36, 0.42, 0.5, { mat: DAUB, tx: 0.8, tz: 0.8, ...no });
        o.block(1.0, floor, zs + side * 0.32, 0.38, 0.4, 0.5, { mat: DAUB, tx: 0.8, tz: 0.8, ...no });
      } else o.block(0.28, -0.75, far - side * 0.12, 0.06, 0.9, 0.16, w);
    }, at);
    const turn = made(b => {
      wheelShape(b, site.r, site.wide, site.kind === 'dam' ? 'over' : site.kind);
      shaft(b, Math.min(-h - 0.12, far), Math.max(h + 0.12, far), site.kind === 'small' ? 0.075 : 0.1);
      const cams = side * (big ? h + reach + 0.4 : h + reach + 0.38);
      for (let i = 0; i < 3; i++) stick(b, [0, 0, cams], [Math.cos(i * 2.0944) * 0.3, Math.sin(i * 2.0944) * 0.3, cams], 0.035, w);
      if (big) b.ring(0, 0, side * (h + reach + 1.15), 0.42, 0.09, 0.08, { n: 16, gap: 0, ...w });
    }, at, true);
    const hammer = big && made(b => {
          b.block(-0.2, -0.05, 0, 1.55, 0.11, 0.1, w);
          b.block(-0.75, -0.16, 0, 0.17, 0.28, 0.15, I);
        }, world(-0.55, floor + 0.6, side * (h + reach + 0.4)), true), // prettier-ignore
      stone = big && made(b => {
          b.pillar(0, 0, 0, 0.46, 0.45, 0.15, { mat: STONE, course: 0 });
          b.pillar(0, 0.1, 0, 0.05, 0.05, 0.5, w);
          b.block(0.28, 0.15, 0, 0.08, 0.05, 0.08, I);
        }, world(0, 0.86, side * (h + reach + 1.65)), true); // prettier-ignore
    if (big)
      made(b => b.pillar(0, 0, 0, 0.48, 0.48, 0.17, { mat: STONE, course: 0 }), world(0, 0.67, side * (h + reach + 1.65)));
    const m = { wheel, name: 'Your wheel', x: at.x, z: at.z, meshes, yours: true, notch: site.notch };
    m.move = dt => {
      turn.rotation.z = (site.kind === 'dam' ? -1 : 1) * (wheel.turn % 6.2832);
      const p = ((wheel.turn * 3) / 6.2832) % 1,
        on = wheel.on.includes('hammer');
      if (hammer) hammer.rotation.z = on ? -0.4 * (p < 0.72 ? p / 0.72 : Math.max(0, 1 - ((p - 0.72) / 0.12) ** 2)) : 0;
      if (stone && wheel.on.includes('stone')) stone.rotation.y -= wheel.spin * 5 * dt;
      if (p < (m.was ?? 0) && (on || wheel.on.includes('knocker'))) this.sound(on ? 'clang' : 'knock', at.x, at.z);
      m.was = p;
    };
    this.wheels.push(m);
    return m;
  }
  remove(m) {
    this.wheels.splice(this.wheels.indexOf(m), 1);
    for (const o of m.meshes) {
      const e = [...this.stage.placed].find(p => p.object === o);
      this.stage.take(e);
      o.geometry.dispose();
    }
    this.things = this.things.filter(t => !m.meshes.includes(t.mesh));
  }
  update(dt) {
    for (const m of this.wheels) {
      let left = Math.min(dt, 3);
      while (left > 0) {
        const s = Math.min(0.05, left);
        m.wheel.step(s);
        left -= s;
      }
      m.move(Math.min(dt, 0.1));
    }
    const y = MILL.bed + (this.open ? 0.95 : 0.02);
    this.gateAt.y += (y - this.gateAt.y) * (1 - Math.exp(-dt * 3));
  }
}

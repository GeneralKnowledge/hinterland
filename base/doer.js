// Somebody whose whole day can be watched from close by: the traveller's own kind of figure (traveller.js), with a face, who walks, sits, works,
// eats, drinks, laughs and swims, and has the right thing in the hand for it. A crowd (crowd.js) is for the many; this is for the few.
//   const d = new Doer(stage, { mat, look: { tunic, body, head, beard } });   mat: what things built with goods.js are drawn with
//   every frame: d.update(dt, { x, y, z, yaw, do: 'drink' }, { under, wind });   what there is to do is in DOES
import * as THREE from './vendor/three.module.min.js';
import { Traveller } from './traveller.js';
import { Mason } from './blocks.js';
import { PACE } from './gait.js';
import { TOOLS as MADE } from './homestead.js';
import { CARVED, knife } from './whittle.js';
import { hash, noise, smooth, lerp } from './random.js';

const TOOLS = { ...MADE, ...CARVED, knife };
const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  bell = (u, a, b, c, d) => smooth(a, b, u) * (1 - smooth(c, d, u)),
  { sin, cos, PI } = Math;
// Which parts of moves.js: everything, the upper body, the head.
const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
  UPPER = [5, 6, 7, 8, 9, 10, 11, 12],
  HEAD = [9];

// What there is to do. clip: a movement from moves.js that goes on for as long as they are at it; rate: how fast; low: how much lower than standing the
// ground is for it (somebody who sits on a log); tool: what is in the right hand, and other: in the left, upright; laugh, nod: 0..1.
// hands(p, t, k): where the hands go, in the body's own frame [right, up, forward] from the ground they stand on, each [x, y, z, w, how near the mouth], right first; t in
// seconds, k: a number of their own. bend: how far the back is bent. aim(p, t, k): which way what is in the hand points, as [right, up, forward].
export const DOES = {
  stand: {},
  look: { clip: 'idle-listening' },
  talk: { clip: 'idle-talking' },
  fold: { clip: 'idle-foldarms' },
  sit: { clip: 'sitting-idle', seat: 1 },
  chat: { clip: 'sitting-talking', seat: 1 },
  // sitting on the ground, leaning back on the hands
  lie: { clip: 'sit-ground-idle' },
  laugh: { clip: 'sitting-idle', seat: 1, laugh: 1, hands: (t, k) => [
    [0.2, 0.6 + 0.02 * sin(t * 13), 0.3, 0.85],
    k ? [-0.02, 1.02, 0.2, 0.8] : [-0.3, 0.62, 0.32, 0.85],
  ] }, // prettier-ignore
  // from the knee to the mouth, a long pull, and down again
  drink: { clip: 'sitting-idle', seat: 1, tool: 'mug', hands: (t, k) => {
    const u = ((t + k * 2.3) % 6.5) / 6.5, m = bell(u, 0.18, 0.32, 0.55, 0.7);
    return [[lerp(0.24, 0.05, m), lerp(0.66, 1.17, m), lerp(0.36, 0.25, m), 1, m], [-0.2, 0.58, 0.36, 0.7]];
  }, aim: (t, k) => {
    const u = ((t + k * 2.3) % 6.5) / 6.5, m = bell(u, 0.24, 0.36, 0.52, 0.64);
    return [-0.25 * m, 1 - 0.55 * m, -0.75 * m];
  }, back: (t, k) => 0.2 * bell(((t + k * 2.3) % 6.5) / 6.5, 0.2, 0.36, 0.52, 0.66) }, // prettier-ignore
  // two mugs that meet in the middle: `side` says on which side the other sits, 1 right, -1 left
  cheers: { clip: 'sitting-idle', seat: 1, tool: 'mug', laugh: 0.5, hands: (t, k, side) => {
    const m = smooth(0, 0.7, t) * (1 - smooth(1.7, 2.6, t)), clink = 0.03 * bell(t, 0.7, 0.85, 0.85, 1.1);
    return [[lerp(0.24, (side > 0 ? 0.67 : -0.31) - side * clink, m), lerp(0.66, 1.16, m), lerp(0.36, 0.34, m), 1], [-0.2, 0.58, 0.36, 0.7]];
  } }, // prettier-ignore
  eat: { clip: 'sitting-idle', seat: 1, tool: 'fishstick', hands: (t, k) => {
    const u = ((t + k * 1.7) % 4) / 4, m = bell(u, 0.2, 0.4, 0.6, 0.8);
    return [[lerp(0.2, 0.06, m), lerp(0.72, 1.12, m), lerp(0.38, 0.27, m), 1, m], [-0.12, lerp(0.7, 0.8, m), 0.36, 0.9]];
  }, aim: () => [-0.8, 0.35, 0.2] }, // prettier-ignore
  roast: { clip: 'sitting-idle', seat: 1, tool: 'fishstick', hands: t => [
    [0.12, 0.74 + 0.01 * sin(t), 0.44, 1], [-0.12, 0.62, 0.36, 0.9],
  ], aim: () => [-0.1, -0.06, 1] }, // prettier-ignore
  // both hands on the rod; now and then it is lifted a little
  fish: { clip: 'sitting-idle', seat: 1, tool: 'rod', hands: (t, k) => {
    const l = 0.05 * bell((t / 7 + k * 0.4) % 1, 0.5, 0.56, 0.6, 0.72);
    return [[0.1, 0.78 + l, 0.36, 1], [0.085, 0.87 + l * 1.7, 0.55, 1]];
  }, aim: (t, k) => [-0.08, 0.42 + 0.5 * bell((t / 7 + k * 0.4) % 1, 0.5, 0.56, 0.6, 0.72), 1] }, // prettier-ignore
  // something is on the line: up on both feet, the rod bent back
  haul: { tool: 'rod', bend: -0.16, hands: t => [
    [0.12, 1.02 + 0.05 * sin(t * 5), 0.3, 1], [0.1, 1.2 + 0.06 * sin(t * 5), 0.47, 1],
  ], aim: t => [0.12 * sin(t * 2.1), 1.1 + 0.18 * sin(t * 5), 1] }, // prettier-ignore
  weave: { clip: 'sitting-idle', seat: 1, laugh: 0, bend: 0.2, gaze: 0.35, hands: t => [
    [0.13 + 0.05 * sin(t * 3.1), 0.74 + 0.05 * sin(t * 3.1 + 1), 0.4 + 0.07 * cos(t * 3.1), 1],
    [-0.14 + 0.015 * sin(t * 1.5), 0.72, 0.38, 1],
  ] }, // prettier-ignore
  // a knife in one hand and something small in the other: a long cut away from the body, and now and then a look at it
  whittle: { clip: 'sitting-idle', seat: 1, tool: 'knife', other: 'horse', bend: 0.18, gaze: 0.4, hands: t => {
    const q = (t * 0.8) % 1, cut = q < 0.62 ? smooth(0, 0.62, q) : 1 - smooth(0.62, 1, q), m = bell((t % 11) / 11, 0.72, 0.78, 0.9, 0.97);
    return [[lerp(0.14, 0.07, cut), 0.76 - 0.06 * m, lerp(0.3, 0.44, cut) - 0.1 * m, 1], [-0.06, 0.74 + 0.13 * m, 0.36, 1]];
  }, aim: () => [-0.8, 0.25, 0.35] }, // prettier-ignore
  chop: { clip: 'chop-tree', tool: 'axe' },
  split: { tool: 'axe', long: 2.1, hands: t => {
    const u = (t % 2.1) / 2.1, up = bell(u, 0.05, 0.42, 0.5, 0.62);
    return [[lerp(0.1, 0.12, up), lerp(0.74, 1.68, up), lerp(0.42, -0.06, up), 1], [lerp(-0.02, -0.06, up), lerp(0.7, 1.6, up), lerp(0.24, -0.02, up), 1]];
  }, aim: t => {
    const u = (t % 2.1) / 2.1, a = lerp(-0.04, 2.2, bell(u, 0.05, 0.42, 0.5, 0.62));
    return [0, sin(a), cos(a)];
  }, bend: t => lerp(0.42, -0.12, bell((t % 2.1) / 2.1, 0.05, 0.42, 0.5, 0.62)) }, // prettier-ignore
  saw: { bend: 0.4, hands: t => [
    [0.1, 0.95, 0.42 + 0.14 * sin(t * 5), 1], [-0.12, 1.0, 0.36, 0.9],
  ], tool: 'saw', aim: () => [0, -0.12, 1] }, // prettier-ignore
  hammer: { clip: 'hammering', tool: 'hammer' },
  dig: { clip: 'shovel-dig', tool: 'spade' },
  plant: { clip: 'farm-plantseed' },
  harvest: { clip: 'farm-harvest' },
  water: { clip: 'farm-watering', tool: 'can' },
  tie: { clip: 'fixing-kneeling' },
  pick: { clip: 'pick-up' },
  // stirring what is in the tub
  stir: { bend: 0.24, gaze: 0.4, tool: 'paddle', hands: t => [
    [0.1 + 0.09 * cos(t * 2.4), 1.12, 0.36 + 0.08 * sin(t * 2.4), 1],
    [-0.02 + 0.07 * cos(t * 2.4), 0.96, 0.4 + 0.07 * sin(t * 2.4), 1],
  ], aim: t => [-0.12 * cos(t * 2.4), -1, 0.12 - 0.1 * sin(t * 2.4)] }, // prettier-ignore
  pour: { bend: 0.22, tool: 'bucket', hands: t => [
    [0.1, 0.98, 0.46, 1], [-0.12, 0.9 + 0.12 * smooth(0, 1.5, t), 0.42, 1],
  ], aim: t => [0, 1 - 1.35 * smooth(0.2, 1.6, t), 0.9 * smooth(0.2, 1.6, t)] }, // prettier-ignore
  // down on one knee at the water's edge with a bucket
  scoop: { clip: 'kneel', still: 0.96, tool: 'bucket', bend: 0.45, hands: t => {
    const m = bell((t % 5) / 5, 0.1, 0.35, 0.5, 0.8);
    return [[0.14, lerp(0.5, 0.12, m), lerp(0.42, 0.62, m), 1], [-0.16, 0.52, 0.3, 0.8]];
  }, aim: t => { const m = bell((t % 5) / 5, 0.1, 0.3, 0.36, 0.52); return [0, 1 - 0.7 * m, 0.7 * m]; } }, // prettier-ignore
  sip: { clip: 'kneel', still: 0.96, bend: 0.35, hands: t => {
    const m = bell((t % 4.4) / 4.4, 0.35, 0.55, 0.75, 0.9), y = lerp(0.1, 0.98, m), z = lerp(0.6, 0.3, m);
    return [[0.045, y, z, 1], [-0.045, y, z, 1]];
  } }, // prettier-ignore
  // a log on the shoulder, one hand up to steady it
  shoulder: {
    walks: true,
    other: null,
    tool: 'log',
    hands: () => [[0.21, 1.5, 0.3, 1], null],
    aim: () => [0, 0.03, 1],
  },
  bring: { walks: true, tool: 'bucket', hands: () => [[0.3, 0.86, 0.06, 0.9], null], aim: () => [0, 1, 0] },
  carry: {
    walks: true,
    clip: 'walk-carry',
    tool: 'armful',
    hands: () => [
      [0.16, 1.02, 0.34, 1],
      [-0.16, 1.02, 0.34, 1],
    ],
    aim: () => [0, 1, 0],
  },
  basket: { walks: true, tool: 'catch', hands: () => [[0.27, 0.92, 0.12, 1], null], aim: () => [0, 1, 0] },
  bow: { tool: 'bow', walks: true, hands: () => [[0.26, 0.95, 0.12, 0.7], null], aim: () => [0.1, 1, 0.2] },
  cheer: { clip: 'cheer-two-arms' },
  wave: { clip: 'greeting' },
  dance: { clip: 'dance-simple' },
  strum: { clip: 'guitar-playing' },
  sleep: { clip: 'sleeping' },
  // in the water: y is the height of the surface. The body hangs forward and the arms pull.
  swim: { swims: true, lay: 1.02, under: 0.62, hands: t => {
    const a = t * 2.5, s = i => {
      const b = a + i * PI, up = sin(b), f = cos(b);
      return [i ? -0.24 : 0.24, 1.38 + 0.52 * f, 0.02 + 0.3 * up, 1];
    };
    return [s(0), s(1)];
  } }, // prettier-ignore
  tread: { swims: true, lay: 0.12, under: 1.42, hands: t => [
    [0.42 + 0.14 * sin(t * 2.2), 1.28, 0.3 + 0.12 * cos(t * 2.2), 1],
    [-0.42 - 0.14 * sin(t * 2.2), 1.28, 0.3 + 0.12 * cos(t * 2.2), 1],
  ] }, // prettier-ignore
  // knees up, arms round them, over the water
  leap: {
    clip: 'jump-air',
    flies: true,
    tuck: 1,
    hands: () => [
      [0.12, 0.72, 0.36, 1],
      [-0.12, 0.72, 0.36, 1],
    ],
  },
};

export class Doer {
  constructor(stage, { mat, look = {}, id = 0, tall = 1 }) {
    Object.assign(this, { stage, mat, id, tall });
    this.one = new Traveller(stage);
    this.one.dress({ cloak: false, head: 'bare', ...look });
    this.at = { x: 0, y: 0, z: 0 };
    this.body = { vx: 0, vz: 0, due: 0, side: 1, strideNow: 0.8, slide: 0 };
    this.on = stage.put(this.one.mesh, this.at);
    (stage.figures ??= []).push(this.one.mesh);
    this.held = {};
    this.doing = null;
    this.t = 0;
    this.mood = 0;
    this.bent = 0;
    this.fresh = true;
    this.arms = [0, 1].map(() => ({ at: [0, 0, 0], w: 0 }));
    this.one.touch = (A, M) => this.#touch(A, M);
    this.grip = { x: 0, y: 0, z: 0 };
    this.left = { x: 0, y: 0, z: 0 };
    this.hide();
  }
  hide() {
    this.one.mesh.visible = false;
    for (const k in this.held) this.held[k].visible = false;
    this.fresh = true;
  }
  // Something for the hand, built the first time it is wanted. Its handle is at 0 and it points along +y.
  #thing(name, at = this.grip) {
    if (!this.held[name]) {
      const b = new Mason(0.31 + 0.1 * this.id);
      TOOLS[name](b);
      const m = (this.held[name] = new THREE.Mesh(b.geometry(), this.mat));
      m.frustumCulled = false;
      m.renderOrder = 1;
      m.visible = false;
      this.stage.put(m, at);
      this.stage.figures.push(m);
    }
    return this.held[name];
  }
  // How the pose of the clip is bent for what is being done: the back, the head, laughter, and lying in the water.
  #touch(A, M) {
    const { what: W, one, stage } = this,
      t = stage.U.uTime.value + this.id * 1.7,
      m = this.mood;
    if (this.bent) M.turn(A, UPPER, -this.bent);
    if (this.down) M.turn(A, HEAD, -this.down);
    if (m > 0.01) {
      // the shoulders shake, in bursts, and the head goes back
      const fit = 0.35 + 0.65 * smooth(0.2, 0.7, 0.5 + noise(t * 0.55, this.id, 1911)),
        shake = sin(t * 27) * fit;
      M.turn(A, UPPER, m * (-0.05 * shake + 0.13 * fit * sin(t * 1.9 + this.id)));
      M.turn(A, HEAD, m * fit * 0.3);
    }
    one.merry = m;
    if (W.lay && this.wet > 0) {
      M.turn(A, ALL, -W.lay * this.wet);
      M.turn(A, HEAD, W.lay * this.wet * 0.85);
      if (W.lay > 0.5)
        for (const [i, s] of [
          [1, 0],
          [2, 1],
        ])
          M.turn(A, [i, i + 2, i + 12], 0.22 * sin(t * 9 + s * PI));
    }
    if (W.tuck) {
      M.turn(A, [1, 2], 1.5);
      M.turn(A, [3, 4, 13, 14], -0.3);
    }
  }
  // q: { x, y, z, yaw, do, gaze, side }, y: what they stand on, or the water they are in. Walking follows from their being somewhere else than before.
  // time: how long they have been at it, if that is to be told and not counted.
  update(dt, q, { under, wind = [0, 0], time }) {
    const { one, at, body } = this,
      name = q.do in DOES ? q.do : 'stand',
      W = (this.what = DOES[name]),
      jump = this.fresh || Math.hypot(q.x - at.x, q.z - at.z) > 3;
    if (name !== this.doing) {
      this.doing = name;
      this.t = 0;
      if (W.clip && !W.walks) {
        one.play(W.clip, { hold: true, rate: W.rate ?? 1 });
        one.act.t = W.still ? 0 : hash(this.id, name.length, 1912) * one.act.long;
      } else one.act = null;
    }
    this.t = time ?? this.t + dt;
    const { t } = this,
      e = k => (jump ? 1 : 1 - Math.exp(-dt * k)),
      moved = Math.hypot(q.x - at.x, q.z - at.z);
    if (W.still && one.act) one.act.t = Math.min(one.act.t + dt, one.act.long * W.still);
    this.wet = (this.wet ?? 0) + ((W.swims ? 1 : 0) - (this.wet ?? 0)) * e(5);
    this.mood += (Math.max(W.laugh ?? 0, q.laugh ?? 0) - this.mood) * e(4);
    this.bent +=
      ((typeof W.bend === 'function' ? W.bend(t) : (W.bend ?? 0)) - (W.back?.(t, this.id) ?? 0) - this.bent) *
      e(14);
    this.down = (this.down ?? 0) + ((W.gaze ?? 0) - (this.down ?? 0)) * e(4);
    const y =
      q.y - (W.swims ? W.under - 0.03 * sin(t * 2.1 + this.id) : 0) + (W.seat ? (q.seat ?? 0.42) - 0.45 : 0);
    one.carried = !!(W.swims || W.flies || (W.clip && !W.walks));
    if (jump) {
      Object.assign(at, { x: q.x, y, z: q.z });
      const act = one.act;
      one.place(at, q.yaw);
      one.act = act;
      body.due = 0;
      this.fresh = false;
    } else if (dt > 0) {
      const v = moved / dt;
      body.vx = (q.x - at.x) / dt;
      body.vz = (q.z - at.z) / dt;
      body.strideNow = PACE[0].stride(v);
      body.due += moved;
      if (body.due > body.strideNow) {
        body.due = 0;
        body.side *= -1;
      }
      Object.assign(at, { x: q.x, y, z: q.z });
    }
    one.yaw += wrap(q.yaw - one.yaw) * e(7);
    const s = sin(one.yaw),
      c = cos(one.yaw),
      out = ([x, h, f]) => [at.x + x * c - f * s, at.y + h * this.tall, at.z - x * s - f * c],
      way = ([x, h, f]) => [x * c - f * s, h, -x * s - f * c],
      H = W.hands?.(t, this.id, q.side ?? 1) ?? [null, null];
    // reach is [left, right]; what is to be done names the right hand first
    this.arms.forEach((a, i) => {
      const h = H[1 - i],
        k = e(9);
      a.w += ((h?.[3] ?? 0) - a.w) * k;
      if (h) {
        const p = W.swims ? this.#laid(h, W) : h,
          to = q.hold?.[1 - i] ?? out(p),
          near = a.w > 0.02 && !jump && a.was === name ? 1 : k > 0.99 ? 1 : k;
        if (h[4] && one.J?.head && !jump) {
          // where the mouth really is, a hand's length off
          const o = way([0.07, -0.12, 0.17]);
          for (let j = 0; j < 3; j++) to[j] = lerp(to[j], one.J.head[j] + o[j], h[4]);
        }
        for (let j = 0; j < 3; j++) a.at[j] += (to[j] - a.at[j]) * (a.w < 0.08 ? 1 : near);
        a.was = name;
      }
    });
    one.reach = this.arms;
    one.fist = !!(q.tool === undefined ? W.tool : q.tool);
    one.mesh.visible = true;
    one.mesh.scale.setScalar(1);
    one.update(dt, at, body, { under, air: false, wind, gaze: q.gaze ?? 0 });
    // what is in the hand
    const tool = q.tool === undefined ? W.tool : q.tool;
    for (const k in this.held) this.held[k].visible = k === tool || k === W.other;
    if (W.other) {
      const m = this.#thing(W.other, this.left),
        [, , wrist, tip] = one.J.arms[0];
      m.visible = true;
      m.rotation.set(0, one.yaw + 1.2, 0);
      Object.assign(this.left, {
        x: lerp(wrist[0], tip[0], 0.7),
        y: lerp(wrist[1], tip[1], 0.7),
        z: lerp(wrist[2], tip[2], 0.7),
      });
    }
    if (tool) {
      const m = this.#thing(tool),
        J = one.J,
        [, , wrist, tip] = J.arms[1],
        aim = W.aim && way(W.aim(t, this.id)),
        up = new THREE.Vector3(...(aim ?? J.hand?.along ?? [0, 1, 0])).normalize(),
        side = new THREE.Vector3(c, 0, -s);
      m.visible = true;
      Object.assign(this.grip, {
        x: lerp(wrist[0], tip[0], 0.62),
        y: lerp(wrist[1], tip[1], 0.62),
        z: lerp(wrist[2], tip[2], 0.62),
      });
      side.addScaledVector(up, -side.dot(up)).normalize();
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, side.clone().cross(up)));
      this.dir = up;
    }
    return one.J;
  }
  // The same place on a body that lies forward in the water.
  #laid([x, h, f, w], W) {
    const a = W.lay * this.wet,
      y = h - 0.95;
    return [x, 0.95 + y * cos(a) - f * sin(a), y * sin(a) + f * cos(a), w];
  }
}

// A mug lifted by the traveller, once: const sip = new Sip(stage, one, mat); sip.start(); every frame, before the traveller moves, sip.update(dt).
export class Sip {
  constructor(stage, one, mat) {
    Object.assign(this, { stage, one, mat, t: 9, at: { x: 0, y: 0, z: 0 }, arm: { at: [0, 0, 0], w: 0 } });
  }
  start() {
    if (!this.mug) {
      const b = new Mason(0.31);
      TOOLS.mug(b);
      this.mug = new THREE.Mesh(b.geometry(), this.mat);
      Object.assign(this.mug, { frustumCulled: false, renderOrder: 1 });
      this.stage.put(this.mug, this.at);
    }
    this.t = 0;
    this.one.reach = [this.arm, { at: [0, 0, 0], w: 0 }]; // the left: there may be something in the right
  }
  update(dt) {
    if (this.t > 4) return;
    this.t += dt;
    const { one, arm, mug, t } = this,
      J = one.J;
    mug.visible = t < 4;
    if (t >= 4) {
      one.reach = null;
      return;
    }
    if (!J?.head) return;
    const s = sin(one.yaw),
      c = cos(one.yaw),
      m = bell(t, 0.5, 1.1, 2.4, 3.1),
      put = (x, y, f) => [J.head[0] + x * c - f * s, J.head[1] + y, J.head[2] - x * s - f * c],
      [a, b] = [put(-0.2, -0.52, 0.34), put(-0.07, -0.12, 0.17)];
    arm.w = bell(t, 0, 0.45, 3.4, 4);
    arm.at = a.map((v, i) => lerp(v, b[i], m));
    const [, , wrist, tip] = J.arms[0];
    Object.assign(this.at, {
      x: lerp(wrist[0], tip[0], 0.62),
      y: lerp(wrist[1], tip[1], 0.62),
      z: lerp(wrist[2], tip[2], 0.62),
    });
    mug.rotation.order = 'YXZ';
    mug.rotation.set(0.85 * bell(t, 0.9, 1.3, 2.2, 2.6), one.yaw, 0);
  }
}

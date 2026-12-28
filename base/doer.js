// Somebody whose whole day can be watched from close by: the traveller's own kind of figure (traveller.js), with a face, who walks, sits, works,
// eats, drinks, laughs and swims, and has the right thing in the hand for it. A crowd (crowd.js) is for the many; this is for the few.
//   const d = new Doer(stage, { mat, look: { tunic, body, head, beard } });   mat: what things built with goods.js are drawn with
//   every frame: d.update(dt, { x, y, z, yaw, do: 'drink' }, { under, wind });   what there is to do is in DOES
import * as THREE from './vendor/three.module.min.js';
import { Traveller } from './traveller.js';
import { PACE } from './gait.js';
import { THINGS, shapeOf } from './held.js';
import { Seated, home as homed } from './seat.js';
import { USES, Worker, arm, handle, nearest, spot, turned, curl, add, unit } from './uses.js';
import { cross, sub } from './grips.js';
import { chest, shoulder, lean, led } from './atwork.js';
import { hash, noise, smooth, lerp } from './random.js';

const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  bell = (u, a, b, c, d) => smooth(a, b, u) * (1 - smooth(c, d, u)),
  { sin, cos, PI } = Math;
// Which parts of moves.js: everything, the upper body, the head.
const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
  UPPER = [5, 6, 7, 8, 9, 10, 11, 12],
  HEAD = [9],
  // the traveller's arms: upper, fore, and from the wrist to the middle of the fist
  ARM = { upper: 0.27, fore: 0.25, palm: 0.072, right: [1, 0, 0], up: [0, 1, 0], ahead: [0, 0, -1] },
  LONG = ARM.upper + ARM.fore + ARM.palm;

const raised = t => smooth(0, 0.7, t) * (1 - smooth(1.7, 2.6, t)); // two mugs, when they are drunk to
// What there is to do. clip: a movement from moves.js that goes on for as long as they are at it; rate: how fast; low: how much lower than standing the
// ground is for it (somebody who sits on a log); laugh: 0..1. use: a way of using things, from USES in uses.js, which has everything about hands, tools
// and back; any name in USES can also be asked for as it is. What only waves the hands about is said here:
// tool: what is in the right hand, one of THINGS in held.js; with a clip and no hands, the clip's right hand leads it.
// hands(p, t, k): where the hands go, in the body's own frame [right, up, forward] from the ground they stand on, each [x, y, z, w, how near the mouth], right first; t in
// seconds, k: a number of their own. bend: how far the back is bent. aim(p, t, k): which way what is in the hand points, as [right, up, forward].
// face(t): which way its front looks then, in the space of the body.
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
  drink: { use: 'drink' },
  // two mugs that meet in the middle: `side` says on which side the other sits, 1 right, -1 left
  cheers: { clip: 'sitting-idle', seat: 1, tool: 'mug', laugh: 0.5, hands: (t, k, side) => {
    const m = raised(t), apart = 0.075 - 0.045 * bell(t, 0.7, 0.85, 0.85, 1.1);
    return [[lerp(0.24, side > 0 ? 0.83 - apart : apart - 0.17, m), lerp(0.66, 1.08, m), lerp(0.36, 0.38, m), 1], [-0.2, 0.58, 0.36, 0.7]];
  }, aim: () => [0, 1, 0], face: t => [-sin((raised(t) * PI) / 2), 0, -cos((raised(t) * PI) / 2)] }, // prettier-ignore
  eat: { clip: 'sitting-idle', seat: 1, tool: 'fishstick', hands: (t, k) => {
    const u = ((t + k * 1.7) % 4) / 4, m = bell(u, 0.2, 0.4, 0.6, 0.8);
    return [[lerp(0.2, 0.06, m), lerp(0.72, 1.12, m), lerp(0.38, 0.27, m), 1, m], [-0.12, lerp(0.7, 0.8, m), 0.36, 0.9]];
  }, aim: () => [-0.8, 0.35, 0.2] }, // prettier-ignore
  roast: { clip: 'sitting-idle', seat: 1, tool: 'fishstick', hands: t => [
    [0.12, 0.74 + 0.01 * sin(t), 0.44, 1], [-0.12, 0.62, 0.36, 0.9],
  ], aim: () => [-0.1, -0.06, 1] }, // prettier-ignore
  // both hands on the rod; now and then it is lifted a little
  fish: { use: 'fish' },
  // something is on the line: up on both feet, the rod bent back
  haul: { use: 'haul' },
  weave: { clip: 'sitting-idle', seat: 1, laugh: 0, bend: 0.2, gaze: 0.35, hands: t => [
    [0.13 + 0.05 * sin(t * 3.1), 0.74 + 0.05 * sin(t * 3.1 + 1), 0.4 + 0.07 * cos(t * 3.1), 1],
    [-0.14 + 0.015 * sin(t * 1.5), 0.72, 0.38, 1],
  ] }, // prettier-ignore
  chop: { clip: 'chop-tree', tool: 'axe' },
  split: { use: 'split' },
  saw: { use: 'saw' },
  hammer: { clip: 'hammering', tool: 'hammer' },
  dig: { clip: 'shovel-dig', tool: 'spade' },
  plant: { clip: 'farm-plantseed' },
  harvest: { clip: 'farm-harvest' },
  water: { clip: 'farm-watering', tool: 'can' },
  tie: { clip: 'fixing-kneeling' },
  pick: { clip: 'pick-up' },
  // stirring what is in the tub
  stir: { use: 'stir', gaze: 0.2 },
  pour: { use: 'pour' },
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
  bring: { use: 'bucket' },
  carry: { use: 'armful' },
  basket: { use: 'catch' },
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

// All there is to know about something to do.
const known = {},
  own = p => [p[0], p[1], -p[2]],
  BASIS = new THREE.Matrix4(),
  TURN = new THREE.Quaternion(),
  V = [0, 1, 2].map(() => new THREE.Vector3());
function what(name) {
  if (!known[name]) {
    const D = DOES[name] ?? { use: name },
      { clip, seat, walks } = USES[D.use] ?? {};
    known[name] = { clip, seat, walks, ...D };
  }
  return known[name];
}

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
    this.one.grips = (S, put) => this.#hold(S, put);
    this.one.closed = [0, 0];
    this.work = new Worker(id);
    this.sits = new Seated(id);
    this.hide();
  }
  hide() {
    this.one.mesh.visible = false;
    for (const k in this.held) this.held[k].visible = false;
    this.fresh = true;
  }
  // A thing in its place in the world, its shape built the first time it is wanted.
  #show(name, T, open, n) {
    for (let half = 0; half < (THINGS[name].parts ?? 1); half++) {
      const k = name + half + n;
      if (!this.held[k]) {
        const m = (this.held[k] = new THREE.Mesh(shapeOf(name, half), this.mat));
        m.frustumCulled = false;
        m.renderOrder = 1;
        m.userData.at = { x: 0, y: 0, z: 0 };
        this.stage.put(m, m.userData.at);
        this.stage.figures.push(m);
      }
      const m = this.held[k];
      m.visible = true;
      Object.assign(m.userData.at, { x: T.at[0], y: T.at[1], z: T.at[2] });
      m.quaternion.setFromRotationMatrix(
        BASIS.makeBasis(V[0].fromArray(T.X), V[1].fromArray(T.Y), V[2].fromArray(T.Z)),
      );
      if (open) m.quaternion.multiply(TURN.setFromAxisAngle(V[0].set(0, 0, 1), half ? open : -open));
    }
  }
  // What is in the hands, and the hands on it. S: the body as it stands, in the world; put: see traveller.js.
  #hold(S, put) {
    const { one, what: W, work: w, dt, at } = this,
      s = sin(one.yaw),
      c = cos(one.yaw),
      dir = v => [c * v[0] + s * v[2], v[1], c * v[2] - s * v[0]],
      home = v => [c * v[0] - s * v[2], v[1], s * v[0] + c * v[2]], // the other way about
      out = p => add(dir(p), [at.x, at.y, at.z]),
      into = p => home(sub(p, [at.x, at.y, at.z])),
      world = T => ({ at: out(T.at), X: dir(T.X), Y: dir(T.Y), Z: dir(T.Z) }),
      give = (i, g, k) => put(i, { e: out(g.e), w: out(g.w), f: dir(g.f), back: dir(g.back) }, k),
      shoulders = () => S.arms.map(a => into(a[0])),
      shut = r => (r < 0 ? 0 : curl(r)),
      // a hand as it is now, in the body's space: which way something of it goes, and the middle of its fist round something r thick
      hand = i => {
        const [, , h, tip, , x] = S.arms[i],
          f = home(unit(sub(tip, h))),
          raw = home(x ?? S.cr),
          X = unit(add(raw, f, -(raw[0] * f[0] + raw[1] * f[1] + raw[2] * f[2]))),
          th = cross(X, f);
        return {
          way: v => add(add(X.map(e => e * v[0]), f, -v[1]), th, -v[2]), // prettier-ignore
          fist: r => add(add(into(h), f, ARM.palm), X, (i ? -1 : 1) * Math.max(0.004, r - 0.004)),
        };
      };
    for (const k in this.held) this.held[k].visible = false;
    one.closed[0] = one.closed[1] = 0;
    this.has = null;
    this.mouth = add(add(into(S.head), home(S.Hu), -0.055), home(S.hf), 0.1); // for the next moment
    const tool = this.tool,
      show = (name, T, open = 0, n = 0) => {
        const t = world(T);
        this.#show(name, t, open, n);
        this.has ??= { name, T: t, end: spot(t, THINGS[name].end) };
      };
    if (W.use) {
      w.reach(shoulders(), ARM, dt);
      for (const i of [0, 1]) if (w.want[i]) give(i, w.arms[i], w.w[i]);
      for (const [thing, i] of w.hung) {
        // the weight pulls the arm straight, and it swings less than an empty one
        const m = i ? 1 : -1,
          [sh, , h] = S.arms[i],
          v = home(sub(h, sh)),
          to = unit([0.13 * m, -1, 0.42 * v[2]]),
          a = into(sh),
          q = { e: add(a, to, 0.268), w: add(a, to, 0.516), f: unit([0, -1, 0.3 * to[2]]), back: [m, 0, 0] };
        give(i, q, 1);
        const n = hand(i);
        w.hang(thing, i, n.fist(THINGS[thing].grips[0].r), n.way([0, 0, -1]), dt);
      }
      w.list.forEach((o, n) => THINGS[o.thing].bare || show(o.thing, o.T, o.open, n));
      w.shut.forEach((r, i) => (one.closed[i] = shut(r) * (w.hung.some(h => h[1] === i) ? 1 : w.w[i])));
      return;
    }
    if (!tool) return;
    const [h, h2] = THINGS[tool].grips;
    let T;
    if (W.aim) {
      const a = this.arms[1];
      T = turned(own(W.aim(this.t, this.id)), W.face?.(this.t) ?? [0, 0, -1]);
      T.at = [0, 0, 0];
      T.at = add(into(a.at), spot(T, h.at), -1);
      this.was = arm(shoulders()[1], 1, handle(T, h), ARM, this.was);
      T.at = add(T.at, this.was.off); // too far: it comes to the hand
      give(1, this.was, a.w);
      if (a.w < 0.95) {
        // still on its way there: the thing goes along with the hand
        T.at = [0, 0, 0];
        T.at = add(hand(1).fist(h.r), spot(T, h.at), -1);
      }
    } else {
      const n = hand(1);
      T = led(THINGS[tool], n.way, n.fist(h.r));
      w.want = [
        h2 ? { T, h: h2, slide: nearest(T, h2, hand(0).fist(h2.r)), fast: true } : null,
        THINGS[tool].level === undefined ? null : { T, h, slide: 0, fast: true },
      ];
      w.hung = [];
      w.reach(shoulders(), ARM, dt);
      for (const i of [0, 1]) if (w.want[i]) give(i, w.arms[i], w.w[i]);
      if (h2) one.closed[0] = shut(h2.r) * w.w[0];
    }
    one.closed[1] = shut(h.r);
    show(tool, T);
  }
  // How the pose of the clip is bent for what is being done: the back, the head, laughter, and lying in the water.
  #touch(A, M) {
    const { what: W, one, stage } = this,
      t = stage.U.uTime.value + this.id * 1.7,
      m = this.mood,
      { yaw } = one,
      lie = W.clip === 'sit-ground-idle';
    if (W.seat || lie || this.sits.k > 0.01) {
      const { at, seat: q } = this,
        mine = !q ? null : q.high === undefined ? homed(q, { ...at, yaw }, 0.975) : { x: 0, y: q.high, z: 0.287, lip: 0.17 }; // prettier-ignore
      this.sits.pose(M, A, this.dt, W.seat ? 'seat' : lie ? 'ground' : null, mine, (x, z) => {
        const y = this.under?.(at.x + cos(yaw) * x + sin(yaw) * z, at.z + cos(yaw) * z - sin(yaw) * x, at.y);
        return Number.isFinite(y) ? Math.min(0.5, y - at.y) : 0;
      });
    } else this.sits.by = [0, 0, 0];
    if (W.use) {
      const { work: w } = this,
        c = chest(A),
        ground = this.under && ((x, z) => {
          const y = this.under(this.at.x + cos(yaw) * x + sin(yaw) * z, this.at.z + cos(yaw) * z - sin(yaw) * x, this.at.y);
          return Number.isFinite(y) ? Math.max(-0.4, Math.min(0.4, y - this.at.y)) : 0;
        }); // prettier-ignore
      w.begin(W.use, this.dt, {
        high: this.high,
        mouth: this.mouth,
        by: this.sits.by,
        ground,
        time: this.told,
      });
      if (w.want[0] || w.want[1]) {
        w.back(c, [shoulder(A, 0, c), shoulder(A, 1, c)], LONG, this.dt);
        lean(M, A, w);
      }
    }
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
      name = q.do in DOES || q.do in USES ? q.do : 'stand',
      W = (this.what = what(name)),
      moved = Math.hypot(q.x - at.x, q.z - at.z),
      jump = this.fresh || moved > 3 || (dt > 0 && moved > 0.4 && moved > 10 * dt); // nobody runs that fast: they are put there
    if (name !== this.doing) {
      this.doing = name;
      this.t = 0;
      if (W.clip && !W.walks) {
        one.play(W.clip, { hold: true, rate: W.rate ?? 1 });
        one.act.t = W.still ? 0 : hash(this.id, name.length, 1912) * one.act.long;
      } else one.act = null;
    }
    this.t = time ?? this.t + dt;
    this.dt = dt;
    this.told = time;
    this.high = q.high;
    this.under = under;
    this.tool = q.tool === undefined ? W.tool : q.tool;
    const { t } = this,
      e = k => (jump ? 1 : 1 - Math.exp(-dt * k));
    if (W.still && one.act) one.act.t = Math.min(one.act.t + dt, one.act.long * W.still);
    this.wet = (this.wet ?? 0) + ((W.swims ? 1 : 0) - (this.wet ?? 0)) * e(5);
    this.mood += (Math.max(W.laugh ?? 0, q.laugh ?? 0) - this.mood) * e(4);
    this.bent +=
      ((typeof W.bend === 'function' ? W.bend(t) : (W.bend ?? 0)) - (W.back?.(t, this.id) ?? 0) - this.bent) *
      e(14);
    this.down = (this.down ?? 0) + ((W.gaze ?? 0) - (this.down ?? 0)) * e(4);
    const y = q.y - (W.swims ? W.under - 0.03 * sin(t * 2.1 + this.id) : 0);
    // what they sit on: a seat (seat.js), or only how high one is, just where the movement has them
    this.seat = !W.seat ? null : typeof (q.seat ?? 0) === 'number' ? { high: q.seat ?? 0.42 } : q.seat;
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
      b = this.sits.by,
      out = ([x0, h, f0], x = x0 + b[0], f = f0 - b[2]) => [at.x + x * c - f * s, at.y + (h + b[1]) * this.tall, at.z - x * s - f * c], // prettier-ignore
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
      this.mug = new THREE.Mesh(shapeOf('mug'), this.mat);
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

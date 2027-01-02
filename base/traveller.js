// The one who walks, as a figure: seen from behind in third person, and only as a shadow in first.
// Unless a game has recorded movement (`stage.moves`, see moves.js), nothing is a recorded animation; and even then the feet are not. They land where the ground is and stay there until they lift,
// the legs reach for them, the rest of the body answers, and the cloak is cloth.
// Heading: yaw 0 looks along -z. Forward is (-sin, -cos), right is (cos, -sin), as for the eye.
import { Player } from './acting.js';
import { keeps } from './bags.js';
import * as THREE from 'base/vendor/three.module.min.js';
import * as SH from './glsl.js';
import { smooth, lerp } from './random.js';
import { STUFF, head as skull, locks, hand } from './anatomy.js';
import { ANKLE, TIP, HIGH, along, rolled } from './stride.js';
import { PART, PARTS, LANDS, Jolts, Broken } from './moves.js';
import { crown, GILT, JEWEL } from './finery.js';
import { strike, TAKES } from './swing.js';
import { Seated, home as homed } from './seat.js';

const CLOAK = 0,
  TUNIC = 1,
  WRAP = 2,
  LEATHER = 3,
  SKIN = 4,
  IRON = 5,
  MAIL = 6,
  HAIR = 7,
  STRAW = 8,
  LIPS = 9,
  TEETH = 10,
  GOLD = 11,
  STONE = 12,
  BAND = 13;
const THIGH = 0.44,
  SHIN = 0.43,
  HIP = 0.967,
  SEG = 12;
const W = 15,
  H = 11,
  LAPS = 5; // the cloak: threads across, threads down, how often it is put right each step
const UPPER = [5, 6, 7, 8, 9, 10, 11, 12],
  UP = [0, 0, 0, 0, 0, 1, 1, 1, 1, 0.6, 1, 1, 1, 0, 0],
  ARM = [0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0], // parts of moves.js
  LEGS = [1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1];
const NOW = { y: 0, slant: 0 };
const LINEN = [0.36, 0.285, 0.2],
  FAIR = [0.27, 0.155, 0.095],
  DARK = [0.055, 0.034, 0.022];
const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853);
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = a => {
    const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
// Heads, hair and hands are ready-made (anatomy.js) and only put in their places; what they are of, in the numbers used here.
const OF = {
    [STUFF.skin]: SKIN,
    [STUFF.hair]: HAIR,
    [STUFF.white]: TEETH,
    [STUFF.iris]: LEATHER,
    [STUFF.lips]: LIPS,
    [STUFF.mouth]: LEATHER,
    [GILT]: GOLD,
    [JEWEL]: STONE,
  },
  made = {},
  ready = (name, make) =>
    (made[name] ??= (o => ({
      P: Float64Array.from(o.P),
      N: Float64Array.from(o.N),
      G: Float64Array.from(o.G),
      M: o.M,
      I: o.I,
    }))(make()));
// A pose whose arms swing k times as far.
const swung = (a, k) => {
  for (const i of [5, 6, 7, 8]) for (let c = 0; c < 3; c++) a[3 + i * 4 + c] *= k;
  return a;
};
// Where a knee or an elbow goes: a to c with bones l1 and l2, bending towards pole. Returns [joint, end].
export function bend(a, c, l1, l2, pole) {
  let v = sub(c, a),
    d = Math.hypot(...v);
  const far = (l1 + l2) * 0.998;
  if (d > far) {
    c = add(a, v, far / d);
    v = sub(c, a);
    d = far;
  }
  const u = unit(v),
    k = (l1 * l1 - l2 * l2 + d * d) / (2 * d || 1),
    h = Math.sqrt(Math.max(0, l1 * l1 - k * k)),
    p = unit(add(pole, u, -dot(pole, u)));
  return [add(add(a, u, k), p, h), c];
}

// A circle in so many parts: cosine and sine, one after the other.
const rounds = {},
  round = seg =>
    (rounds[seg] ??= Float64Array.from({ length: (seg + 1) * 2 }, (_, i) =>
      (i % 2 ? Math.sin : Math.cos)(((i >> 1) / seg) * 6.2831853),
    ));

// The skin and the cloth are worked out afresh every frame, a few thousand sums each: those loops use plain
// numbers and flat lists, because small arrays and Math.hypot there cost half of a whole frame's work.
export class Traveller {
  // cloth: the cloak's colour; dust: what the ground leaves on its hem. dress() changes clothes later on.
  constructor(stage, { cloth = [0.235, 0.105, 0.07], dust = [0.55, 0.39, 0.24] } = {}) {
    this.stage = stage;
    this.moves = stage.moves;
    this.yaw = 0;
    this.lean = 0;
    this.stoop = 0; // how far down under a low roof: walker.js says (low)
    this.tilt = 0;
    this.go = 0;
    this.fast = 0;
    this.pel = HIP;
    this.air = 0;
    this.gaze = 0;
    this.clock = 0;
    this.feet = [-1, 1].map(s => ({
      s,
      p: s < 0 ? 0 : 0.5, // how far through its two steps: from 0, where the heel comes down
      mode: 'still',
      at: [0, 0, 0], // the ankle, less how high an ankle is
      land: { x: 0, y: 0, z: 0, slant: 0 }, // where it stands, or will
      from: { x: 0, y: 0, z: 0, slant: 0 },
      off: [0, 0, 0, 0, 0],
      step: 1,
      tip: 0, // toes up, beyond what the ground does
      slant: 0,
      over: 0,
    }));
    this.sway = [0, 0];
    this.uShade = { value: 1 };
    this.worn = { cloak: true, head: 'hood', body: null, beard: null, hair: 'short' };
    const c = (this.cloth = {
      x: new Float64Array(W * H * 3),
      o: new Float64Array(W * H * 3),
      pin: [],
      links: [],
    });
    this.home = { x: 0, y: 0, z: 0 };
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const k = j * W + i,
          L = (a, b, s) =>
            c.links.push([k, b * W + a, Math.hypot(...sub(this.#cone(i, j), this.#cone(a, b))), s]);
        if (i + 1 < W) L(i + 1, j, 1);
        if (j + 1 < H) L(i, j + 1, 1);
        if (i + 1 < W && j + 1 < H) L(i + 1, j + 1, 0.35);
        if (i > 0 && j + 1 < H) L(i - 1, j + 1, 0.35);
        if (j + 2 < H) L(i, j + 2, 0.12);
        if (i + 2 < W) L(i + 2, j, 0.12);
      }
    const free = k => (k < 2 * W ? 0 : 1),
      L = c.links.filter(l => free(l[0]) + free(l[1]));
    c.ends = Int32Array.from(L.flatMap(l => [l[0] * 3, l[1] * 3]));
    c.hold = Float64Array.from(
      L.flatMap(([a, b, long, w]) => [long, w / (free(a) + free(b)), w < 1 ? 0.4 : 1, free(a), free(b)]),
    );
    delete c.links;
    c.top = Array.from({ length: 2 * W }, (_, k) => this.#cone(k % W, Math.floor(k / W)));
    this.place({ x: 0, y: 0, z: 0 }, 0);
    const g = (this.g = new THREE.BufferGeometry());
    this.#build();
    const o = { side: THREE.DoubleSide },
      worn = {
        uShade: this.uShade,
        uGore: (this.uGore = stage.goreOfMine ??= { value: new THREE.Vector4() }),
        uCloth: { value: new THREE.Vector3(...cloth) },
        uTunic: { value: new THREE.Vector3(...LINEN) },
        uDust: { value: new THREE.Vector3(...dust) },
        uSkin: { value: new THREE.Vector3(...FAIR) },
        uHair: { value: new THREE.Vector3(...DARK) },
        uBand: { value: new THREE.Vector3() },
        uBent: (this.uBent = { value: new THREE.Vector4() }),
        uSwing: (this.uSwing = { value: new THREE.Vector3() }),
      };
    this.outside = stage.mat(SH.builtV, SH.figF, worn, o);
    this.within = stage.mat(SH.builtV, SH.figF, { ...worn, ...stage.deepU }, { ...o, defines: { DEEP: 1 } });
    this.mesh = new THREE.Mesh(g, this.outside);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    const twin = new THREE.Mesh(g, this.within);
    stage.rehearse(twin);
  }
  // Other clothes. cloth, tunic: colours as [r, g, b]. cloak: whether there is one. head: 'hood', 'bare', 'straw', 'helmet', or 'crown' and which one. body: what is worn over the tunic: 'leather', 'mail', 'plates' or null.
  // beard: 'full', 'short' or null. locks: how the hair is cut, 'short', 'long' or 'bald'. skin, hair: colours.
  dress({
    cloth,
    tunic = LINEN,
    skin = FAIR,
    hair = DARK,
    cloak = true,
    head = 'hood',
    body = null,
    beard = null,
    locks = 'short',
  }) {
    if (cloth) this.outside.uniforms.uCloth.value.set(...cloth);
    this.outside.uniforms.uTunic.value.set(...tunic);
    this.outside.uniforms.uSkin.value.set(...skin);
    this.outside.uniforms.uHair.value.set(...hair);
    const was = this.worn;
    if (
      was.cloak === cloak &&
      was.head === head &&
      was.body === body &&
      was.beard === beard &&
      was.hair === locks
    )
      return;
    this.worn = { cloak, head, body, beard, hair: locks };
    this.g.dispose();
    this.#build();
  }
  // A strip of cloth by which others know whom they belong to, as in clothes.js (banded): how: 0 upper arms, 1 wrists, 2 brow, 3 neck, null: none; hue: 0xrrggbb.
  ties(how = null, hue = 0) {
    const is = how === null ? null : `${how}/${hue}`;
    if (is === (this.band?.is ?? null)) return;
    this.band = is && { is, how };
    this.outside.uniforms.uBand.value.set(...[16, 8, 0].map(k => 0.75 * (((hue >> k) & 255) / 255) ** 2)); // prettier-ignore
    this.g.dispose();
    this.#build();
  }
  // Which points and triangles there are follows from what is worn; where they are is worked out again each frame.
  #build() {
    this.fixed = { f: [], m: [], ix: [] };
    this.P = new Float32Array(24000);
    this.N = new Float32Array(24000);
    this.n = 0;
    this.building = true;
    this.#shape();
    this.building = false;
    const { g, fixed: F } = this;
    g.setAttribute(
      'position',
      (this.aP = new THREE.BufferAttribute(this.P.slice(0, this.n * 3), 3).setUsage(THREE.DynamicDrawUsage)),
    );
    g.setAttribute(
      'normal',
      (this.aN = new THREE.BufferAttribute(this.N.slice(0, this.n * 3), 3).setUsage(THREE.DynamicDrawUsage)),
    );
    g.setAttribute('aFace', new THREE.BufferAttribute(new Float32Array(F.f), 4));
    g.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(F.m), 4));
    g.setIndex(F.ix);
    this.P = this.aP.array;
    this.N = this.aN.array;
  }
  // Rest shape of the cloak round an upright body, from the feet: thread i of W, row j of H.
  #cone(i, j) {
    const t = i / (W - 1),
      a = (t - 0.5) * 2 * (j ? 2.05 : 2.3),
      q = Math.max(0, j - 1) / (H - 2),
      rx = j ? 0.258 + 0.167 * q : 0.095,
      rz = j ? 0.15 + 0.23 * q : 0.1;
    return [
      Math.sin(a) * rx,
      j ? 1.4 - 1.05 * q - 0.02 * Math.abs(Math.sin(a)) : 1.53,
      Math.cos(a) * rz + (j ? 0.01 : 0.015),
    ];
  }
  // Puts the traveller somewhere, standing, all at once.
  place(p, yaw) {
    this.act = null;
    this.yaw = yaw;
    this.go = this.fast = this.lean = this.tilt = this.air = 0;
    // all that is carried over from one frame to the next, so that nothing that went wrong is brought along
    this.gaze = this.low = this.fall = 0;
    this.v = undefined;
    this.sway = [0, 0];
    this.shut = this.jolts = null;
    this.pel = HIP;
    this.ride = p.y;
    this.rises = 0;
    this.way = null;
    this.home = { x: p.x, y: p.y, z: p.z };
    const f = [-Math.sin(yaw), -Math.cos(yaw)],
      r = [Math.cos(yaw), -Math.sin(yaw)];
    this.was = { x: p.x, z: p.z };
    for (const q of this.feet) {
      q.at = [p.x + r[0] * q.s * 0.1 + f[0] * q.s * 0.05, p.y, p.z + r[1] * q.s * 0.1 + f[1] * q.s * 0.05];
      Object.assign(q.land, { x: q.at[0], y: p.y, z: q.at[2], slant: 0 });
      Object.assign(q.from, q.land);
      q.off.fill(0);
      q.mode = 'still';
      q.step = 1;
      q.tip = q.slant = q.over = 0;
    }
    this.#pose(p, 0, 0);
    const { x, o } = this.cloth;
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const c = this.#cone(i, j),
          k = (j * W + i) * 3;
        x[k] = o[k] = p.x + r[0] * c[0] - f[0] * c[2];
        x[k + 1] = o[k + 1] = p.y + c[1];
        x[k + 2] = o[k + 2] = p.z + r[1] * c[0] - f[1] * c[2];
      }
  }
  // Moved along by whatever they sit in, such as a boat: feet and cloak come too, and no step is taken.
  carry(dx, dy, dz) {
    const d = [dx, dy, dz];
    for (const q of this.feet) {
      for (let i = 0; i < 3; i++) q.at[i] += d[i];
      for (const l of [q.land, q.from]) {
        l.x += dx;
        l.y += dy;
        l.z += dz;
      }
    }
    this.ride += dy;
    for (const l of [this.cloth.x, this.cloth.o]) for (let i = 0; i < l.length; i++) l[i] += d[i % 3];
    this.was.x += dx;
    this.was.z += dz;
    this.home.x += dx;
    this.home.y += dy;
    this.home.z += dz;
  }
  // A recorded movement, once: a blow, a stagger. lands: in how many seconds a blow should arrive. hold: stay as it ends, until place() or play() again.
  // loop: go round and round, as somebody does who sits by a fire.
  // from, to: which stretch of it, 0 to 1. whole: the legs too, also on the move.
  // Another movement in the middle of one: on from where that had got to.
  #breaks() {
    if (this.act) (this.broken ??= new Broken()).breaks(this.yaw, this.jolts);
  }
  play(
    name,
    { lands, hold = false, loop = false, rate = 1, arms = false, from = 0, to = 1, whole = false } = {},
  ) {
    if (!this.moves?.has(name)) return;
    this.#breaks();
    this.act = {
      name,
      t: from * this.moves.long(name),
      whole,
      rate: lands && LANDS[name] ? LANDS[name] / lands : rate,
      long: to * this.moves.long(name),
      hold: hold || loop,
      loop,
      since: 0,
      arms,
    };
  }
  // A blow through a chosen spot (swing.js), which may still be moved while it is under way.
  blow(swing) {
    if (this.moves) this.#breaks();
    if (this.moves) this.act = { swing, t: 0, since: 0, rate: 1, long: swing.lands + TAKES };
  }
  // A blow is felt. hit: { part, side } (solid.js); dx, dz: which way it went; force: 1 is a good one.
  feel(hit, dx, dz, force) {
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    (this.jolts ??= new Jolts()).push(hit, c * dx - s * dz, s * dx + c * dz, force);
  }
  // Their own blow has been turned aside: the arm comes back the way it went.
  rebound() {
    if (this.act) this.act.back = 0.16;
  }
  // body: the Walker. under(x, z, y): the height of what a foot would stand on. onPlant(x, z, yaw, side) each time one lands.
  // sit 0..1 kneels; air: off the ground; wind [x, z] in metres a second; slope [dy/dx, dy/dz] underfoot.
  update(dt, p, body, { under, onPlant, sit = 0, air = false, wind = [0, 0], slope = [0, 0], gaze = 0 }) {
    this.stoop = body.low ?? 0;
    if (Math.hypot(p.x - this.was.x, p.z - this.was.z) > 3 || Math.abs(p.y - this.home.y) > 6)
      this.place(p, this.yaw);
    if (dt <= 0) {
      this.home = { x: p.x, y: p.y, z: p.z };
      return this.#draw();
    }
    this.clock += dt;
    const v = Math.hypot(p.x - this.was.x, p.z - this.was.z) / dt,
      f = [-Math.sin(this.yaw), -Math.cos(this.yaw)],
      r = [Math.cos(this.yaw), -Math.sin(this.yaw)],
      ease = k => 1 - Math.exp(-dt * k);
    this.was = { x: p.x, z: p.z };
    const moving = v > 0.3 && !air && sit < 0.3 && !this.carried;
    this.go += ((moving ? 1 : 0) - this.go) * ease(8);
    this.fast += (smooth(2.6, 4.6, v) - this.fast) * ease(5);
    this.air += ((air ? 1 : 0) - this.air) * ease(air ? 7 : 12);
    const push = Math.max(-1.5, Math.min(1.5, (v - (this.v ?? v)) / dt));
    this.v = (this.v ?? v) + (v - (this.v ?? v)) * ease(5);
    const climb = slope[0] * f[0] + slope[1] * f[1];
    this.lean +=
      ((0.045 + 0.17 * this.fast) * this.go +
        0.03 * push * this.go +
        Math.max(-0.1, Math.min(0.34, climb * 0.5)) * (0.35 + 0.65 * this.go) -
        this.lean) *
      ease(4);
    const turning = wrap(this.yaw - (this.lastYaw ?? this.yaw)) / dt;
    this.lastYaw = this.yaw;
    this.tilt += (Math.max(-0.16, Math.min(0.16, turning * v * 0.018)) - this.tilt) * ease(5);
    // How high the body rides: over the ground as a whole, not over every stone in it. It knows how fast the ground rises, so it does not lag on a slope.
    if (this.air > 0.02 || !dt) {
      this.ride = p.y;
      this.rises = 0;
    } else {
      const a = ease(9),
        e = p.y - (this.ride + this.rises * dt);
      this.ride += this.rises * dt + e * a;
      this.rises += (e * a * a * 0.3) / dt;
      this.ride = Math.max(p.y - 0.3, Math.min(p.y + 0.22, this.ride));
    }
    // Which way the steps go: as the body goes, which is not always as it faces.
    const way =
        v > 0.4
          ? [body.vx / (Math.hypot(body.vx, body.vz) || 1), body.vz / (Math.hypot(body.vx, body.vz) || 1)]
          : f,
      m = (this.way = unit(mix(this.way ?? [f[0], 0, f[1]], [way[0] || f[0], 0, way[1] || f[1]], ease(12)))),
      ahead = m[0] * f[0] + m[2] * f[1];
    const stride = (this.long = lerp(this.long ?? 0.8, body.strideNow || 0.8, ease(10))),
      u = Math.min(1, body.due / (body.strideNow || 0.8)),
      lead = -body.side,
      cycle = 2 * stride,
      D = lerp(0.57, 0.3, this.fast),
      half = D * cycle * 0.5,
      front = half - 0.04,
      small = Math.min(1, cycle / 1.35),
      wide = lerp(0.07, 0.04, this.fast) + 0.05 * sit;
    this.u = u;
    this.lead = lead;
    // What a foot would stand on there: how high it is under the ankle, and how it slopes from heel to ball. Over the edge of a step a foot stands level.
    const rest = (x, z, o) => {
      const h = under(x - f[0] * 0.05, z - f[1] * 0.05, p.y),
        t = under(x + f[0] * 0.13, z + f[1] * 0.13, p.y),
        d = t - h;
      o.y = Math.abs(d) > 0.11 ? Math.max(h, t) : h + d * 0.28;
      o.slant = Math.abs(d) > 0.11 ? 0 : Math.max(-0.5, Math.min(0.5, d / 0.18));
    };
    for (const q of this.feet) {
      const spot = (go, side = wide) => [
          p.x + m[0] * go + r[0] * q.s * side,
          p.z + m[2] * go + r[1] * q.s * side,
        ],
        land = q.land,
        was = q.mode;
      let x,
        y,
        z,
        tip = 0,
        slant;
      if (this.air > 0.5) {
        q.mode = 'air';
        const back = 0.12 + 0.12 * Math.sin(this.clock * 2.3 + q.s);
        x = p.x + r[0] * q.s * 0.13 - f[0] * back;
        z = p.z + r[1] * q.s * 0.13 - f[1] * back;
        y = p.y + 0.165 + 0.05 * q.s;
        tip = -0.7;
        slant = 0;
        Object.assign(land, { x, y: p.y, z, slant: 0 });
      } else if (moving) {
        q.p = q.s === lead ? u / 2 : 0.5 + u / 2;
        // the foot as somebody walking on the flat has it, from curves; a small step has less of everything
        const run = this.fast,
          at = q.p * 32;
        tip = along(TIP, at, run) * small * Math.max(-1, Math.min(1, ahead * 1.2));
        if (q.p < D) {
          if (was !== 'down') {
            if (was === 'up' || was === 'air') {
              [land.x, land.z] = spot(front);
              rest(land.x, land.z, land);
              onPlant?.(land.x, land.z, this.yaw, q.s);
            }
            q.mode = 'down';
          }
          if (body.slide > 0.1) {
            land.x += body.vx * dt * body.slide * 0.6;
            land.z += body.vz * dt * body.slide * 0.6;
            rest(land.x, land.z, land);
          }
          if (Math.hypot(land.x - p.x, land.z - p.z) > half + 0.3) {
            [land.x, land.z] = spot(front - q.p * cycle); // turned about: do not leave a leg behind
            rest(land.x, land.z, land);
            q.mode = 'again';
          }
          // over the heel, flat, then up on the ball
          slant = land.slant;
          const [X, Y] = rolled(tip, slant);
          x = land.x + f[0] * X;
          z = land.z + f[1] * X;
          y = land.y + Y;
        } else {
          if (was !== 'up') {
            q.mode = 'up';
            const [X, Y] = rolled(q.tip, q.slant);
            Object.assign(q.from, {
              x: q.at[0] - f[0] * X,
              y: q.at[1] + ANKLE - Y,
              z: q.at[2] - f[1] * X,
              slant: q.slant,
            });
          }
          const t = (q.p - D) / (1 - D),
            left = (1 - q.p) * cycle,
            [X, Z] = spot(left + front),
            from = q.from,
            e = t * t * (3 - 2 * t),
            s = lerp(t, e, 0.8);
          rest(X, Z, NOW);
          const k = was === 'up' ? ease(t > 0.7 ? 10 : 16) : 1;
          land.y += (NOW.y - land.y) * k;
          land.slant += (NOW.slant - land.slant) * k;
          land.x = X;
          land.z = Z;
          const rise = land.y - from.y,
            up = rise > 0 ? 1 - (1 - t) ** 2.4 : t ** 2; // early over a step up, late down one
          slant = lerp(from.slant, land.slant, e);
          const [X0] = rolled(along(TIP, D * 32, run) * small, from.slant),
            [X1] = rolled(along(TIP, 0, run) * small, land.slant);
          x = lerp(from.x, X, s) + f[0] * lerp(X0, X1, e);
          z = lerp(from.z, Z, s) + f[1] * lerp(X0, X1, e);
          const line = lerp(from.y, land.y, up),
            over = Math.max(0, under(x, z, p.y) - line) * (1 - t) * Math.min(1, t * 4);
          q.over += (over - q.over) * ease(14);
          const h =
            ANKLE + (along(HIGH, at, run) - ANKLE) * lerp(0.35, 1, small) + 0.03 * Math.sin(Math.PI * t);
          y = line + h + q.over;
        }
      } else {
        // standing: a foot that is out of place takes one small step
        const [X, Z] =
            sit > 0.3
              ? spot(-0.27, 0.12)
              : [
                  p.x + f[0] * q.s * 0.045 + r[0] * q.s * 0.095,
                  p.z + f[1] * q.s * 0.045 + r[1] * q.s * 0.095,
                ],
          other = this.feet[q.s < 0 ? 1 : 0],
          step = () => {
            q.step = 0;
            q.from = { x: q.at[0], y: q.at[1], z: q.at[2], slant: q.slant };
            Object.assign(land, { x: X, z: Z });
            rest(X, Z, land);
          };
        if (q.mode !== 'still') {
          if (q.mode === 'up' || q.mode === 'air') step();
          q.mode = 'still';
        }
        if (q.step >= 1 && Math.hypot(land.x - X, land.z - Z) > 0.14 && other.step >= 1) step();
        x = land.x;
        z = land.z;
        y = land.y + ANKLE;
        slant = land.slant;
        if (q.step < 1) {
          q.step = Math.min(1, q.step + dt / 0.38);
          const e = smooth(0, 1, q.step);
          x = lerp(q.from.x, x, e);
          z = lerp(q.from.z, z, e);
          y = lerp(q.from.y + ANKLE, y, e) + 0.055 * Math.sin(Math.PI * q.step);
          slant = lerp(q.from.slant, slant, e);
          if (q.step >= 1 && sit < 0.1) onPlant?.(land.x, land.z, this.yaw, q.s);
        }
        tip = -1.25 * sit;
        if (sit > 0.3) y += 0.03;
      }
      if (q.mode !== 'still') q.step = 1;
      // From one thing to the next the foot never jumps: what it is off by is kept and wears away.
      y -= ANKLE;
      const off = q.off;
      if (q.mode !== was) {
        off[0] = q.at[0] - x;
        off[1] = q.at[1] - y;
        off[2] = q.at[2] - z;
        off[3] = q.tip - tip;
        off[4] = q.slant - slant;
      }
      const k = 1 - ease(13);
      for (let i = 0; i < 5; i++) off[i] *= k;
      q.at[0] = x + off[0];
      q.at[1] = y + off[1];
      q.at[2] = z + off[2];
      q.tip = tip + off[3];
      q.slant = slant + off[4];
    }
    this.gaze = (this.gaze ?? 0) + (Math.max(-1, Math.min(1, gaze)) - (this.gaze ?? 0)) * ease(3);
    const ba = [(p.x - this.home.x) / dt, (p.z - this.home.z) / dt];
    for (const i of [0, 1]) this.sway[i] += (ba[i] - this.sway[i]) * ease(6);
    this.fall = (p.y - this.home.y) / dt;
    this.home = { x: p.x, y: p.y, z: p.z };
    this.#pose(p, dt, this.seat && this.moves ? 0 : sit, sit);
    if (this.worn.cloak) this.#cloak(dt, wind, slope);
    this.#draw();
  }
  // Hips, spine, head and hands from where the feet are.
  // sit: how far on their knees; sat: how far down on `this.seat` (seat.js), if whoever moves them has set that
  #pose(p, dt, sit, sat = 0) {
    const y = this.yaw,
      F = [-Math.sin(y), 0, -Math.cos(y)],
      R = [Math.cos(y), 0, -Math.sin(y)],
      u = this.u ?? 0,
      q = Math.cos(Math.PI * u) * (this.lead ?? 1) * this.go,
      { fast, go } = this,
      breath = Math.sin(this.clock * 1.5) * (1 - go);
    const bob = -Math.cos(6.2832 * (u - lerp(0.1, 0.36, fast))) * lerp(0.022, 0.04, fast) * go;
    const own =
      HIP - lerp(0.012, lerp(0.027, 0.055, fast), go) + bob - 0.6 * sit - 0.4 * this.stoop + 0.004 * breath;
    // Lower, if a leg would not reach the ground otherwise: never far, and never at once. A leg that is still too short is simply straight.
    let low = 0;
    for (const g of this.feet)
      if (g.mode === 'down' || g.mode === 'still') {
        const dx = g.at[0] - p.x,
          dz = g.at[2] - p.z,
          reach = Math.sqrt(Math.max(0.1, 0.862 ** 2 - Math.min(0.4, dx * dx + dz * dz)));
        low = Math.max(low, this.ride + own - 0.02 - (g.at[1] + ANKLE + reach) - 0.02);
      }
    const most = Math.min(0.15, low);
    this.low = dt
      ? (this.low ?? 0) + (most - (this.low ?? 0)) * (1 - Math.exp(-dt * (most > (this.low ?? 0) ? 12 : 6)))
      : most;
    this.pel = dt ? own - this.low : HIP;
    p = { x: p.x, y: this.ride ?? p.y, z: p.z };
    const S = (this.J ??= {});
    const lean = this.lean + 0.1 * sit + 0.85 * this.stoop,
      Up = unit(add(add([0, 1, 0], F, Math.tan(lean)), R, this.tilt - 0.03 * q * (1 - fast))),
      hip = (S.hip = add(
        add([p.x, p.y + this.pel, p.z], F, -0.05 * fast - 0.02),
        R,
        0.018 * (this.lead ?? 1) * Math.sin(Math.PI * u) * go * (1 - fast),
      ));
    const spin = (k, a = F, b = R) => {
        const c = Math.cos(k),
          s = Math.sin(k);
        return [
          add(
            a.map(v => v * c),
            b,
            -s,
          ),
          add(
            b.map(v => v * c),
            a,
            s,
          ),
        ];
      },
      [, hr] = spin(0.1 * q),
      [cf, cr] = spin(-(0.1 + 0.1 * fast) * q); // hips turn with the leg, shoulders against it
    S.F = F;
    S.R = R;
    S.Uh = Up;
    S.hand = null;
    S.hr = hr;
    S.cr = cr;
    S.cf = cf;
    S.Up = Up;
    S.waist = add(hip, Up, 0.16);
    S.chest = add(add(hip, Up, 0.36), F, 0.012 * breath + 0.02 * fast);
    S.neck = add(add(hip, Up, 0.52), F, 0.015 + 0.02 * fast);
    const nod = lerp(0.35, 0.75, fast),
      Hu = (S.Hu = unit(mix(Up, [0, 1, 0], nod)));
    S.head = add(add(S.neck, Hu, 0.17), F, 0.025);
    [S.hf, S.hR] = spin(this.gaze * 0.75);
    S.legs = this.feet.map(g => {
      const h = add(add(hip, hr, g.s * 0.088), [0, 1, 0], -0.02),
        a = [g.at[0], g.at[1] + ANKLE, g.at[2]],
        [k, e] = bend(h, a, THIGH, SHIN, add(add(F, R, g.s * 0.12), [0, 1, 0], 0.9 * sit));
      return [h, k, e, g];
    });
    S.arms = [-1, 1].map(s => {
      const sh = add(add(S.neck, cr, s * 0.178), Up, -0.075),
        sw = -q * s * lerp(0.42, 0.75, fast) + 0.06 * fast,
        el = lerp(0.28, 1.35, fast) * go + 0.22 * (1 - go) + 0.35 * Math.max(0, sw) * go,
        out = 0.13 + 0.05 * fast;
      let ua = unit(
          add(
            add(
              Up.map(v => -v * Math.cos(sw)),
              cf,
              Math.sin(sw),
            ),
            cr,
            s * out,
          ),
        ),
        fa = unit(
          add(
            add(
              Up.map(v => -v * Math.cos(sw + el)),
              cf,
              Math.sin(sw + el),
            ),
            cr,
            s * (out - 0.28 * el),
          ),
        );
      if (sit > 0) {
        ua = unit(
          mix(
            ua,
            add(
              Up.map(v => -v),
              cf,
              0.45,
            ),
            sit,
          ),
        );
        fa = unit(
          mix(
            fa,
            add(
              add(
                Up.map(v => -v * 0.45),
                cf,
                0.9,
              ),
              cr,
              -s * 0.2,
            ),
            sit,
          ),
        );
      }
      if (this.air > 0) {
        const w = 0.35 * Math.sin(this.clock * 3.1 + s * 1.3);
        ua = unit(
          mix(
            ua,
            add(
              cr.map(v => v * s),
              Up,
              0.35 + w,
            ),
            this.air,
          ),
        );
        fa = unit(
          mix(
            fa,
            add(
              add(
                cr.map(v => v * s),
                Up,
                0.8 + w,
              ),
              cf,
              0.4,
            ),
            this.air,
          ),
        );
      }
      if (s > 0 && this.swing > 0 && !this.moves) {
        const t = this.swing,
          up = t < 0.4 ? t / 0.4 : Math.max(0, 1 - (t - 0.4) / 0.25),
          w = Math.min(1, t * 6, (1 - t) * 4),
          a = lerp(0.5, 2.7, up),
          side = lerp(-0.45, 0.35, up);
        ua = unit(
          mix(
            ua,
            add(
              add(
                Up.map(v => -v * Math.cos(a)),
                cf,
                Math.sin(a),
              ),
              cr,
              side,
            ),
            w,
          ),
        );
        fa = unit(
          mix(
            fa,
            add(
              add(
                Up.map(v => -v * Math.cos(a + 0.5)),
                cf,
                Math.sin(a + 0.5),
              ),
              cr,
              side,
            ),
            w,
          ),
        );
      } // striking: up over the shoulder and down across
      const e = add(sh, ua, 0.27),
        h = add(e, fa, 0.25);
      return [sh, e, h, add(h, fa, 0.13), fa];
    });
    if (this.moves) this.#recorded(p, dt, sit, this.seat ? sat : 0);
    if (this.grip) this.#hold(S, this.grip);
  }
  // Arms that are busy with something held up, whatever the rest of the body does (fight.js says what): a shield or a weapon in the way of a blow (guard, 0 to 1), or
  // a bow or crossbow pointed at something (up: 0 to 1, draw: how far the string is back, pitch).
  #hold(S, { guard = 0, shield, both, shot, up = 0, draw = 0, pitch = 0, high = 0, side = 0 }) {
    if (guard < 0.01 && up < 0.01) return;
    const { F, R } = S,
      Y = [0, 1, 0],
      reach = (i, want, w, pole) => {
        const [sh, e, h] = S.arms[i],
          bent = sub(e, mix(sh, h, 0.5)),
          [e1, h1] = bend(sh, mix(h, want, w), 0.27, 0.25, mix(bent, pole, w)),
          fa = unit(sub(h1, e1));
        S.arms[i] = [sh, e1, h1, add(h1, fa, 0.13), fa];
      };
    if (up > 0.01) {
      // side on to a bow, nearly square to a crossbow
      const a = (shot === 'bow' ? 1.05 : 0.3) * up,
        c = Math.cos(a),
        s = Math.sin(a),
        { cr, cf } = S,
        aim = add(
          F.map(v => v * Math.cos(pitch)),
          Y,
          Math.sin(pitch),
        );
      S.cr = add(
        cr.map(v => v * c),
        cf,
        -s,
      );
      S.cf = add(
        cf.map(v => v * c),
        cr,
        s,
      );
      S.arms = S.arms.map((l, i) => {
        const by = sub(add(add(S.neck, S.cr, (i ? 1 : -1) * 0.178), S.Up, -0.075), l[0]);
        return [...l.slice(0, 4).map(p => add(p, by)), l[4]];
      });
      if (shot === 'bow') {
        const hand = add(add(S.arms[0][0], aim, 0.49), Y, 0.05);
        reach(0, hand, up, add(Y, R, -0.6));
        reach(1, add(add(hand, aim, -(0.13 + 0.41 * draw)), Y, 0.015), up, add(add(Y, R, 1.4), F, -0.5));
      } else {
        const butt = add(S.arms[1][0], aim, 0.2);
        reach(1, add(butt, Y, -0.04), up, add(R, Y, -0.8));
        reach(
          0,
          add(add(butt, aim, 0.24), Y, -0.02),
          up,
          add(
            R.map(v => -v),
            Y,
            -1,
          ),
        );
      }
      S.aim = aim;
    } else if (shield) {
      reach(
        0,
        add(add(add(S.chest, F, 0.36), R, -0.03 + 0.12 * side), S.Up, 0.03 + (high < 0 ? 0.42 : 0.2) * high),
        guard,
        add(
          R.map(v => -v),
          Y,
          -0.9,
        ),
      );
    } else {
      const hand = add(add(add(S.chest, F, 0.34), R, 0.14), S.Up, -0.02 + (high < 0 ? 0.36 : 0.2) * high);
      reach(1, hand, guard, add(R, Y, -0.9));
      if (both)
        reach(
          0,
          add(add(hand, R, -0.17), S.Up, 0.12),
          guard,
          add(
            R.map(v => -v),
            Y,
            -0.9,
          ),
        );
    }
  }
  // Back, arms and head as people really carry them, from recorded walks, runs and ways of standing, in step with these feet; and the whole body when it strikes.
  #recorded(p, dt, sit, sat) {
    const M = this.moves,
      S = this.J,
      { go, fast } = this,
      out = (this.scratch ??= new Float32Array(PARTS * 8)),
      left = this.feet[0].p,
      A = (this.A ??= new Float64Array(M.a.length)),
      B = M.b;
    const step = (n, o) => M.sample(n, (left + M.beat(n)) * M.long(n), o);
    if (go < 0.02) this.idle = (this.idle ?? 0) + dt;
    else this.idle = 0;
    const rest = this.held
      ? 'idle-torch'
      : this.wary
        ? this.armed
          ? (this.stance ?? 'idle-sword')
          : 'fighting-idle'
        : ['idle-a', 'idle-subtle', 'idle-a', 'idle-foldarms'][
            this.armed ? 0 : Math.floor((this.idle ?? 0) / 14) % 4
          ];
    if (rest !== this.stood) {
      this.stoodWas = this.stood;
      this.stood = rest;
      this.turned = 0;
    }
    this.turned = Math.min(1, (this.turned ?? 1) + dt / 0.7);
    M.sample(this.stood, this.clock, A);
    if (this.turned < 1 && this.stoodWas) {
      M.sample(this.stoodWas, this.clock, B);
      M.mix(A, B, 1 - smooth(0, 1, this.turned));
    }
    if (go > 0.01) {
      // the recording ambles: at this pace the arms swing further
      M.mix(A, swung(step('walk-relaxed', B), 1 + 0.4 * Math.min(1, this.v / 2)), Math.min(1, go * 1.2));
      if (fast > 0.01) M.mix(A, step('sprint', B), go * fast);
      if (this.held) M.mix(A, M.sample('idle-torch', this.clock, B), 0.85, ARM);
    }
    M.turn(A, UPPER, -Math.max(-0.2, Math.min(0.4, this.lean - (0.045 + 0.17 * fast) * go)));
    // bent double, but looking where they are going
    if (this.stoop > 0.01) M.spin(A, UPPER, [1, 0, 0], -1.05 * this.stoop);
    let w = 0,
      legs = 0;
    const act = this.act;
    if (act) {
      // for a moment nothing moves as a blow meets something
      if (this.caught > 0) this.caught -= dt;
      else {
        act.t += dt * act.rate * (act.back ? -0.55 : 1);
        act.since += dt;
      }
      if (act.loop) act.t %= act.long;
      if (act.back && !(this.caught > 0) && (act.back -= dt) <= 0) act.t = act.long;
      const end = (act.long - act.t) / act.rate;
      w = Math.min(1, act.since / 0.07) * (act.hold ? 1 : smooth(0, 0.22, end));
      if (!act.hold && end <= 0) {
        this.act = null;
        w = 0;
      } else if (!act.swing) {
        legs = act.arms ? 0 : act.whole ? w : w * (1 - Math.min(1, go * 1.5));
        M.sample(act.name, act.t, B);
        if (act.up) M.raise(B, act.name, act.up * Math.min(1, act.t / 0.15));
        M.mix(A, B, w, act.arms ? UP : legs > 0.5 ? null : UP);
      }
    }
    // thrown forward at somebody, arms first
    this.dives = (this.dives ?? 0) + ((this.dive ? 1 : 0) - (this.dives ?? 0)) * (1 - Math.exp(-dt * 16));
    if (this.dives > 0.01) {
      const k = this.dives;
      M.spin(A, UPPER, [1, 0, 0], -0.95 * k);
      M.spin(A, [PART.hips], [1, 0, 0], -0.5 * k);
      for (const [i, s] of [
        [0, -1],
        [1, 1],
      ]) {
        M.point(A, PART.armL + i, [0.25 * s, -0.25, -1], [1, 0, 0], k);
        M.point(A, PART.foreL + i, [-0.2 * s, -0.05, -1], [1, 0, 0], k);
      }
    }
    if (sat > 0.01 || this.on?.k > 0.01) {
      M.mix(A, M.sample('sitting-idle', this.clock, B), sat * (1 - w));
      M.mix(A, B, sat, LEGS);
      (this.on ??= new Seated()).pose(
        M,
        A,
        dt,
        sat > 0.01 ? 'seat' : null,
        homed(this.seat, { x: p.x, y: p.y, z: p.z, yaw: this.yaw }, 0.975),
      );
      legs = Math.max(legs, sat, this.on.k);
    }
    const swings = this.act?.swing && strike(M, A, this.act.swing, this.act.t, out, 0, 1 - sat);
    if (this.act?.swing) {
      w = swings?.w ?? 0;
      legs = Math.max(legs, w * (1 - Math.min(1, go * 1.5)));
    }
    if (this.act || this.broken?.t < 0.3) {
      this.broken ??= new Broken();
      this.broken.joins(A, dt);
      this.broken.keeps(A, this.yaw);
    }
    this.jolts?.bend(M, A, dt);
    this.twisted = (this.twisted ?? 0) + ((this.twist ?? 0) - (this.twisted ?? 0)) * (1 - Math.exp(-dt * 14));
    // a movement made of key poses (acts.js), as others have them: plays { name, t, ... }
    const free = this.mount && (w > 0 || this.grip?.up > 0.01) && (this.sits ??= new Float64Array(A.length));
    if (free) free.set(A);
    if (this.plays || this.player)
      (this.player ??= new Player()).bend(M, A, { plays: this.plays }, dt, this.clock);
    const aloft = this.player?.aloft ?? 0; // the legs too, then, and nobody waves their arms about
    legs = Math.max(legs, aloft);
    // In a saddle the legs hold on, and everything above them is free for a blow, to whichever side it goes.
    if (free) {
      M.mix(A, free, Math.max(w, this.grip?.up ?? 0) * aloft, UP);
      M.spin(A, UPPER, [0, 1, 0], Math.max(-1.7, Math.min(1.7, this.twisted)));
    }
    this.touch?.(A, M); // whoever moves this body may bend the pose once more: base/doer.js does
    const at = M.write(A, out, 0),
      y = this.yaw,
      c = Math.cos(y),
      s = Math.sin(y),
      v3 = (i, x, y0, z) => {
        const o = i * 8,
          X = out[o],
          Y = out[o + 1],
          Z = out[o + 2],
          W = out[o + 3],
          tx = 2 * (Y * z - Z * y0),
          ty = 2 * (Z * x - X * z),
          tz = 2 * (X * y0 - Y * x),
          a = x + W * tx + Y * tz - Z * ty,
          b = y0 + W * ty + Z * tx - X * tz,
          d = z + W * tz + X * ty - Y * tx;
        return [c * a + s * d, b, -s * a + c * d];
      };
    const spot = i => {
        const x = at[i * 3],
          z = at[i * 3 + 2];
        return [p.x + (c * x + s * z) * 0.975, p.y + at[i * 3 + 1] * 0.975, p.z + (-s * x + c * z) * 0.975];
      },
      K = (1 - Math.min(1, sit * 2)) * (1 - this.air * (1 - aloft)),
      to = (a, b, k = K) => mix(a, b, k),
      dir = (a, b, k = K) => unit(mix(a, b, k));
    const hip = (S.hip = to(S.hip, spot(0), legs));
    S.Uh = dir(S.Uh, v3(0, 0, 1, 0));
    const Uc = dir(S.Up, v3(10, 0, 1, 0)),
      was = S.neck;
    S.hr = dir(S.hr, v3(0, 1, 0, 0));
    S.cr = dir(S.cr, v3(10, 1, 0, 0));
    S.cf = dir(S.cf, v3(10, 0, 0, -1));
    S.waist = add(hip, S.Uh, 0.16);
    S.chest = add(add(S.waist, unit(add(S.Uh, Uc)), 0.2), S.cf, 0.015);
    S.neck = add(S.chest, Uc, 0.16);
    S.Up = Uc;
    S.Hu = dir(S.Hu, v3(9, 0, 1, 0));
    const g = this.gaze * 0.75,
      cg = Math.cos(g),
      sg = Math.sin(g),
      f = v3(9, 0, 0, -1),
      q = v3(9, 1, 0, 0);
    S.hf = dir(
      S.hf,
      add(
        f.map(e => e * cg),
        q,
        -sg,
      ),
    );
    S.hR = dir(
      S.hR,
      add(
        q.map(e => e * cg),
        f,
        sg,
      ),
    );
    S.head = add(add(S.neck, S.Hu, 0.17), S.hf, 0.025);
    S.arms = S.arms.map((a, i) => {
      const sh = add(add(S.neck, S.cr, (i ? 1 : -1) * 0.178), Uc, -0.075),
        ua = dir(unit(sub(a[1], a[0])), v3(5 + i, 0, -1, 0)),
        fa = dir(a[4], v3(7 + i, 0, -1, 0)),
        ha = dir(a[4], v3(11 + i, 0, -1, 0)),
        e = add(sh, ua, 0.27),
        h = add(e, fa, 0.25);
      // a hand that is wanted at a place in the world, `reach[i]` = { at, w, dir: which way its fingers point, pole: where the elbow goes }
      const r = this.reach?.[i];
      if (r?.w > 0) {
        const pole = r.pole ?? add(add([0, -1, 0], S.cr, i ? 0.55 : -0.55), S.cf, -0.25),
          [E, H] = bend(sh, r.at, 0.27, 0.25, pole),
          e1 = mix(e, E, r.w),
          h1 = mix(h, H, r.w),
          f1 = unit(sub(h1, e1));
        return [sh, e1, h1, add(h1, dir(ha, r.dir ?? f1, r.w), 0.13), f1];
      }
      // the back of the hand looks the way it did when this was recorded
      return [sh, e, h, add(h, ha, 0.13), fa, this.act || this.grips ? v3(11 + i, 1, 0, 0) : undefined];
    });
    S.hand = { w: w * K, along: v3(12, 0, 0, -1), edge: v3(12, 0, -1, 0) };
    // Whoever knows what is in these hands says where they have to be: grips(S, put), with put(i, g, k) for arm i (0 left) as arm() in grips.js gave it,
    // k of the way there. doer.js and fight.js do.
    this.grips?.(S, (i, g, k = 1) => {
      const [sh, e, h, tip] = S.arms[i],
        s = i ? 1 : -1,
        w1 = mix(h, g.w, k),
        [e1, h1] = bend(sh, w1, 0.27, 0.25, sub(mix(e, g.e, k), mix(sh, w1, 0.5))),
        f = unit(mix(unit(sub(tip, h)), g.f, k));
      S.arms[i] = [sh, e1, h1, add(h1, f, 0.13), unit(sub(h1, e1)), unit(mix(S.arms[i][5] ?? S.cr, g.back.map(v => v * s), k))]; // prettier-ignore
    });
    void was;
    if (legs > 0)
      S.legs = S.legs.map((l, i) => {
        const d = v3(13 + i, 0, 0, -1),
          a = Math.atan2(d[1], Math.hypot(d[0], d[2])),
          g = l[3];
        return [
          to(l[0], spot(1 + i), legs),
          to(l[1], spot(3 + i), legs),
          to(l[2], spot(13 + i), legs),
          { slant: lerp(g.slant, a, legs), tip: lerp(g.tip, 0, legs) },
        ];
      });
    else {
      const h = this.feet;
      S.legs = h.map(g => {
        const o = add(add(hip, S.hr, g.s * 0.088), [0, 1, 0], -0.02),
          a = [g.at[0], g.at[1] + ANKLE, g.at[2]],
          [k, e] = bend(o, a, THIGH, SHIN, add(add(S.F, S.R, g.s * 0.12), [0, 1, 0], 0.9 * sit));
        return [o, k, e, g];
      });
    }
  }
  #cloak(dt, wind, slope) {
    const { x, o, ends, hold, top } = this.cloth,
      S = this.J,
      n = Math.max(1, Math.min(4, Math.ceil(dt * 59))),
      h = dt / n,
      home = this.home,
      drop = add(add(S.waist, S.Uh, -0.5), [this.sway[0] * -0.025, 0, this.sway[1] * -0.025]),
      keep = Math.pow(0.16, h),
      t = this.clock,
      fall = this.fall * this.air * 0.75,
      blow = 0.35 * Math.sqrt(wind[0] * wind[0] + wind[1] * wind[1]);
    // The body as capsules: from, along, one over length squared, first radius, how much the second differs.
    const body = (this.solid ??= new Float64Array(10 * 9));
    let nb = 0;
    const solid = (p, q, r0, r1) => {
      const ux = q[0] - p[0],
        uy = q[1] - p[1],
        uz = q[2] - p[2];
      body[nb++] = p[0];
      body[nb++] = p[1];
      body[nb++] = p[2];
      body[nb++] = ux;
      body[nb++] = uy;
      body[nb++] = uz;
      body[nb++] = 1 / (ux * ux + uy * uy + uz * uz);
      body[nb++] = r0 + 0.018;
      body[nb++] = r1 - r0;
    };
    const thick = this.worn.body ? 0.035 : 0; // what is worn under it
    solid(S.hip, S.neck, 0.15 + thick, 0.125 + thick);
    solid(S.waist, drop, 0.14, 0.215);
    for (const l of S.legs) {
      solid(l[0], l[1], 0.115, 0.1);
      solid(l[1], l[2], 0.1, 0.085);
    }
    // Arms and legs are under it. A thread that lies over them goes outside them and nowhere else, or one that was once pressed in by a load or a gust would stay
    // on the inner side with the sleeve sticking out through it. hangs: how far that holds for each half of a limb; one that is stretched out comes free.
    const hangs = (this.hangs ??= new Float64Array(8)),
      free = (p, q) => smooth(0.5, 0.8, -dot(unit(sub(q, p)), S.Up));
    S.legs.forEach((l, i) => {
      hangs[2 * i] = free(l[0], l[1]);
      hangs[2 * i + 1] = hangs[2 * i] * smooth(0.1, 0.5, -dot(unit(sub(l[2], l[1])), S.Up));
    });
    S.arms.forEach((a, i) => {
      solid(a[0], a[1], 0.075, 0.08);
      solid(a[1], a[3], 0.08, 0.07);
      hangs[2 * i + 4] = free(a[0], a[1]);
      hangs[2 * i + 5] = hangs[2 * i + 4] * free(a[1], a[3]);
    });
    const round = (this.round ??= Array.from({ length: W }, () => [0, 0, 0]));
    round.forEach((d, i) => {
      const a = (i / (W - 1) - 0.5) * 4.1;
      for (let k = 0; k < 3; k++) d[k] = S.cr[k] * Math.sin(a) - S.cf[k] * Math.cos(a);
    });
    const under = this.load?.length ? keeps(S, this.load) : []; // what they carry lies on it
    const pins = top.map((c, k) =>
      add(
        add(add(S.neck, S.cr, c[0]), S.cf, -c[2] + (k < W ? 0.01 : 0) - thick * Math.max(0, c[2] * 7)),
        S.Up,
        c[1] - 1.445,
      ),
    );
    for (let s = 1; s <= n; s++) {
      for (let k = 0; k < W * H; k++) {
        const a = k * 3;
        if (k < 2 * W) {
          for (let i = 0; i < 3; i++) {
            o[a + i] = x[a + i];
            x[a + i] += (pins[k][i] - x[a + i]) / (n - s + 1);
          }
          continue;
        }
        const j = Math.floor(k / W),
          i = k % W,
          gx =
            wind[0] * (1 + 0.55 * Math.sin(t * 5.1 + i * 0.55 - j * 0.8) + 0.3 * Math.sin(t * 8.7 + i * 1.3)),
          gz = wind[1] * (1 + 0.55 * Math.sin(t * 4.7 + i * 0.6 - j * 0.7) + 0.3 * Math.sin(t * 9.3 + i)),
          vx = (x[a] - o[a]) / h,
          vy = (x[a + 1] - o[a + 1]) / h,
          vz = (x[a + 2] - o[a + 2]) / h,
          d = 1.7;
        const ax = (gx - vx) * d,
          ay = -9.8 - (vy - fall) * d + blow * (0.5 + 0.5 * Math.sin(t * 6.3 + i * 0.7 - j)),
          az = (gz - vz) * d;
        o[a] = x[a];
        o[a + 1] = x[a + 1];
        o[a + 2] = x[a + 2];
        x[a] += vx * h * keep + ax * h * h;
        x[a + 1] += vy * h * keep + ay * h * h;
        x[a + 2] += vz * h * keep + az * h * h;
      }
      for (let it = 0; it < LAPS; it++)
        for (let k = 0, m = 0; k < ends.length; k += 2, m += 5) {
          const A = ends[k],
            B = ends[k + 1],
            L = hold[m],
            dx = x[B] - x[A],
            dy = x[B + 1] - x[A + 1],
            dz = x[B + 2] - x[A + 2],
            l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6,
            e = ((l - L) / l) * hold[m + 1] * (l < L ? hold[m + 2] : 1),
            ea = e * hold[m + 3],
            eb = e * hold[m + 4];
          x[A] += dx * ea;
          x[A + 1] += dy * ea;
          x[A + 2] += dz * ea;
          x[B] -= dx * eb;
          x[B + 1] -= dy * eb;
          x[B + 2] -= dz * eb;
        }
      for (let a = 6 * W; a < W * H * 3; a += 3) {
        let X = x[a],
          Y = x[a + 1],
          Z = x[a + 2];
        const i = (a / 3) % W,
          off = i - (W - 1) / 2,
          side = Math.abs(off) > 2.5,
          mine = off < 0 ? 6 : off > 0 ? 8 : 99, // the arm on its side
          [rx, ry, rz] = round[i];
        for (const { c, n, a: A, b: B, l, w } of under) {
          if (side) break; // what lies round the arms is not under it
          const dx = X - c[0],
            dy = Y - c[1],
            dz = Z - c[2],
            out = dx * n[0] + dy * n[1] + dz * n[2];
          if (out < 0 || out > 0.45 || Math.abs(dx * A[0] + dy * A[1] + dz * A[2]) > l || Math.abs(dx * B[0] + dy * B[1] + dz * B[2]) > w) continue; // prettier-ignore
          X -= n[0] * out;
          Y -= n[1] * out;
          Z -= n[2] * out;
        }
        for (let b = 0; b < nb; b += 9) {
          const px = X - body[b],
            py = Y - body[b + 1],
            pz = Z - body[b + 2],
            ux = body[b + 3],
            uy = body[b + 4],
            uz = body[b + 5],
            m = Math.max(0, Math.min(1, (px * ux + py * uy + pz * uz) * body[b + 6])),
            dx = px - ux * m,
            dy = py - uy * m,
            dz = pz - uz * m,
            dd = dx * dx + dy * dy + dz * dz,
            R = body[b + 7] + body[b + 8] * m;
          const limb = b / 9,
            k =
              limb < 2 || (limb < 6 ? Math.abs(off) > 4 : limb !== mine && limb !== mine + 1)
                ? 0
                : hangs[limb - 2];
          if (k > 0) {
            const out = dx * rx + dy * ry + dz * rz,
              past = R * R - (dd - out * out); // how much of the arm is before it, looking outwards
            if (past > 0 && out > -0.3) {
              const e = Math.min(0.12, Math.sqrt(past) - out) * k;
              if (e > 0) {
                X += rx * e;
                Y += ry * e;
                Z += rz * e;
              }
              if (k > 0.5) continue;
            }
          }
          if (dd < R * R && dd > 1e-10) {
            const d = Math.sqrt(dd),
              e = (R - d) / d;
            X += dx * e;
            Y += dy * e;
            Z += dz * e;
          }
        }
        x[a] = X;
        x[a + 1] = Y;
        x[a + 2] = Z;
        // Sitting, the ground and the legs push it up from below: it may bunch, but not stand up over the head.
        if (Y > S.neck[1] && this.air < 0.5 && S.hip[1] - home.y < 0.6) {
          x[a + 1] = Y = S.neck[1];
          o[a + 1] = Y;
        }
        const g = home.y + 0.03 + (X - home.x) * slope[0] + (Z - home.z) * slope[1];
        if (this.air < 0.5 && Y < g) {
          x[a + 1] = g;
          o[a] += (X - o[a]) * 0.5;
          o[a + 2] += (Z - o[a + 2]) * 0.5;
        }
      }
    }
  }
  #draw() {
    this.n = 0;
    this.#shape();
    this.#creases();
    this.aP.needsUpdate = this.aN.needsUpdate = true;
  }
  // What pulls at the clothes now, for ruffle.js.
  #creases() {
    const { legs, arms, F, Up } = this.J,
      half = (a, b) => Math.sqrt(Math.max(0, 1 - dot(a, b)) / 2),
      lifts = arms.map(([sh, e]) => unit(sub(e, sh))),
      { home, trod } = this,
      far = trod ? Math.hypot(home.x - trod.x, home.z - trod.z) : 0;
    this.uBent.value.set(
      ...arms.map(([, e, h], i) => half(lifts[i], unit(sub(h, e)))),
      ...lifts.map(l =>
        half(
          l,
          Up.map(v => -v),
        ),
      ),
    );
    this.trod = { x: home.x, z: home.z };
    this.uSwing.value.set(
      ...legs.map(([h, k]) => dot(unit(sub(k, h)), F) / 2),
      (this.uSwing.value.z + (far < 1 ? far / 0.75 : 0)) % 64,
    );
  }
  // One point of the skin and which way it faces (made one long here). The first time through it also notes what it is made of.
  #v(x, y, z, nx, ny, nz, u, v, mat, seed, part = 0, round = 0) {
    const { P, N, home } = this,
      k = this.n++ * 3,
      l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    P[k] = x - home.x;
    P[k + 1] = y - home.y;
    P[k + 2] = z - home.z;
    N[k] = nx * l;
    N[k + 1] = ny * l;
    N[k + 2] = nz * l;
    if (this.building) {
      this.fixed.f.push(u, v, part, round);
      this.fixed.m.push(mat, 0, seed, 0);
    }
  }
  // Rings along a line of points: [centre, half width, half depth]. right says which way width is. clear: capsules
  // [from, along, 1 / length squared, radius] the skin is kept out of, from a little below its top. part: which creases it gets (figF in glsl.js).
  #tube(rings, right, mat, { seg = SEG, clear, part } = {}) {
    const n0 = this.n,
      m = rings.length,
      turn = round(seg);
    let along = 0;
    for (let i = 0; i < m; i++) {
      const [c, rx, rz] = rings[i],
        a = rings[Math.max(0, i - 1)],
        b = rings[Math.min(m - 1, i + 1)],
        ab = sub(b[0], a[0]),
        long = Math.sqrt(dot(ab, ab)) || 1,
        t = unit(ab),
        B = unit(add(right, t, -dot(right, t))),
        A = cross(t, B);
      if (i) {
        const v = sub(c, a[0]);
        along += Math.sqrt(dot(v, v));
      }
      const g = (-(b[1] - a[1]) / long) * Math.min(rx, rz),
        [cx, cy, cz] = c,
        [bx, by, bz] = B,
        [ax, ay, az] = A,
        gx = t[0] * g,
        gy = t[1] * g,
        gz = t[2] * g,
        off = clear && i / (m - 1) > 0.15,
        // written straight into the buffers: this is done for a thousand points in every picture, and a phone feels each call
        { P, N, home, building } = this,
        [hx, hy, hz] = [home.x, home.y, home.z];
      for (let s = 0; s <= seg; s++) {
        const cs = turn[s * 2],
          sn = turn[s * 2 + 1],
          p = rx * cs,
          q = rz * sn,
          k = rz * cs,
          l = rx * sn;
        let x = cx + bx * p + ax * q,
          y = cy + by * p + ay * q,
          z = cz + bz * p + az * q;
        if (off)
          for (let j = 0; j < clear.length; j++) {
            const e = clear[j],
              f = e[0],
              v = e[1],
              one = e[2],
              r = e[3],
              px = x - f[0],
              py = y - f[1],
              pz = z - f[2],
              h = Math.max(0, Math.min(1, (px * v[0] + py * v[1] + pz * v[2]) * one)),
              dx = px - v[0] * h,
              dy = py - v[1] * h,
              dz = pz - v[2] * h,
              d = Math.sqrt(dx * dx + dy * dy + dz * dz);
            if (d < r) {
              const e = r / (d || 1) - 1;
              x += dx * e;
              y += dy * e;
              z += dz * e;
            }
          }
        const nx = bx * k + ax * l + gx,
          ny = by * k + ay * l + gy,
          nz = bz * k + az * l + gz,
          at = this.n * 3;
        if (building) {
          this.#v(
            x,
            y,
            z,
            nx,
            ny,
            nz,
            ((s / seg) * 6.28 * (rx + rz)) / 2,
            along,
            mat,
            0.2 + mat * 0.13,
            part,
            (s / seg) * 2 * Math.PI,
          );
          continue;
        }
        const u = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
        P[at] = x - hx;
        P[at + 1] = y - hy;
        P[at + 2] = z - hz;
        N[at] = nx * u;
        N[at + 1] = ny * u;
        N[at + 2] = nz * u;
        this.n++;
      }
    }
    if (this.building)
      for (let i = 0; i < m - 1; i++)
        for (let s = 0; s < seg; s++) {
          const a = n0 + i * (seg + 1) + s,
            b = a + 1,
            c = a + seg + 1,
            d = c + 1;
          this.fixed.ix.push(a, c, b, b, c, d);
        }
  }
  #shape() {
    const S = this.J,
      { hip, waist, chest, neck, head, Up, F, R, Hu, hf, hR } = S,
      dn = (p, k) => add(p, S.Uh, -k),
      up = S.Uh;
    for (const [h, k, e, g] of S.legs) {
      this.#tube(
        [
          [add(h, [0, 1, 0], 0.02), 0.085, 0.09],
          [mix(h, k, 0.35), 0.082, 0.088],
          [mix(h, k, 0.8), 0.062, 0.066],
          [k, 0.056, 0.06],
          [mix(k, e, 0.2), 0.056, 0.062],
          [mix(k, e, 0.42), 0.053, 0.06],
          [mix(k, e, 0.8), 0.039, 0.042],
          [e, 0.041, 0.045],
        ],
        R,
        WRAP,
      );
      const a = g.slant + g.tip,
        d = add(
          F.map(v => v * Math.cos(a)),
          [0, 1, 0],
          Math.sin(a),
        ),
        un = unit(cross(d, R)).map(v => v * (cross(d, R)[1] < 0 ? -1 : 1)),
        at = (z, y) => add(add(e, d, z), un, y);
      this.#tube(
        [
          [at(-0.075, -0.03), 0.012, 0.014],
          [at(-0.065, -0.038), 0.032, 0.036],
          [at(-0.01, -0.03), 0.042, 0.05],
          [at(0.07, -0.046), 0.046, 0.034],
          [at(0.14, -0.056), 0.045, 0.024],
          [at(0.18, -0.06), 0.03, 0.016],
          [at(0.195, -0.06), 0.008, 0.008],
        ],
        R,
        LEATHER,
        { seg: 10 },
      );
    }
    const cr = S.cr;
    this.#tube(
      [
        [dn(hip, 0.1), 0.13, 0.1],
        [hip, 0.158, 0.115],
        [waist, 0.138, 0.1],
        [add(waist, up, 0.09), 0.146, 0.106],
        [chest, 0.168, 0.118],
        [add(chest, Up, 0.09), 0.172, 0.105],
        [add(chest, Up, 0.118), 0.162, 0.094],
        [add(chest, Up, 0.138), 0.125, 0.076],
        [neck, 0.062, 0.062],
        [add(neck, Hu, 0.012), 0.058, 0.06],
        [add(neck, Hu, 0.014), 0.05, 0.052],
      ],
      unit(mix(S.hr, cr, 0.6)),
      TUNIC,
      { seg: 16, part: 1 },
    );
    this.#tube(
      [
        [add(waist, up, -0.03), 0.143, 0.106],
        [add(waist, up, -0.028), 0.153, 0.115],
        [add(waist, up, 0.022), 0.153, 0.115],
        [add(waist, up, 0.024), 0.143, 0.106],
      ],
      S.hr,
      LEATHER,
      { seg: 16 },
    );
    // The skirt hangs from the belt; over thighs that are raised, sitting or lying, it lies along them as a lap.
    const drift = [-this.sway[0] * 0.028, 0, -this.sway[1] * 0.028],
      legs = S.legs,
      down = unit(mix(up, [0, 1, 0], 0.7)),
      belt = add(waist, up, -0.02),
      hips = mix(legs[0][0], legs[1][0], 0.5),
      knees = mix(legs[0][1], legs[1][1], 0.5),
      thigh = sub(knees, hips),
      apart = sub(legs[1][1], legs[0][1]),
      wide = Math.sqrt(dot(apart, apart)),
      far = Math.sqrt(dot(thigh, thigh)) || 1,
      drop = sub(hips, belt),
      deep = Math.sqrt(dot(drop, drop)),
      lap = smooth(-0.85, -0.45, dot(thigh, down) / far),
      side = dot(apart, S.hr) / (wide || 1),
      skirt = Array.from({ length: 7 }, (_, i) => {
        const t = i / 6,
          hang = add(add(belt, down, -0.53 * t), drift, t * t * 1.3),
          over = Math.max(0, 0.53 * t - deep) / THIGH,
          lies = over ? add(hips, thigh, over) : add(belt, drop, (0.53 * t) / deep);
        return [
          mix(hang, lies, lap),
          lerp(0.146 + 0.085 * t, Math.max(0.146 + 0.04 * t, 0.1 + lerp(0.1, wide / 2, over)), lap),
          lerp(0.108 + 0.1 * t, 0.122, lap),
        ];
      });
    this.#tube(skirt, side > 0.3 ? unit(mix(S.hr, apart, lap)) : S.hr, TUNIC, {
      seg: 20,
      part: 2,
      clear: legs.flatMap(l =>
        [
          [l[0], l[1], 0.1],
          [l[1], l[2], 0.085],
        ].map(([a, b, r]) => {
          const v = sub(b, a);
          return [a, v, 1 / dot(v, v), r];
        }),
      ),
    });
    for (const [arm, [sh, e, h, tip]] of S.arms.entries()) {
      this.#tube(
        [
          [mix(sh, e, -0.2), 0.0005, 0.0005],
          [mix(sh, e, -0.185), 0.026, 0.028],
          [mix(sh, e, -0.11), 0.045, 0.05],
          [sh, 0.057, 0.063],
          [mix(sh, e, 0.5), 0.053, 0.057],
          [e, 0.047, 0.05],
          [mix(e, h, 0.4), 0.048, 0.05],
          [mix(e, h, 0.95), 0.052, 0.054],
        ],
        S.cr,
        TUNIC,
        { seg: 10, part: 3 + arm },
      );
      this.#hand(arm, h, unit(sub(tip, h)), S.arms[arm][5] ?? S.cr);
    }
    this.#over(S);
    const hd = (y, z) => add(add(head, Hu, y), hf, z);
    if (this.band) this.#band(S, hd);
    const { cloak, head: on, beard } = this.worn;
    this.#tube(
      [
        [add(neck, Up, -0.03), 0.05, 0.05],
        [add(neck, Hu, 0.03), 0.047, 0.05],
        [hd(-0.085, -0.008), 0.045, 0.05],
        [hd(-0.05, -0.012), 0.04, 0.05],
      ],
      hR,
      SKIN,
      { seg: 10 },
    );
    this.#solid(ready('head', skull), head, hR, Hu, hf, this.merry ?? 0);
    if (beard)
      this.#solid(
        ready('beard ' + beard, () => locks(beard === 'full' ? 'full' : 'stubble')),
        head,
        hR,
        Hu,
        hf,
        this.merry ?? 0,
      );
    if (on === 'helmet')
      this.#tube(
        [
          [hd(-0.045, -0.012), 0.083, 0.094],
          [hd(0.012, -0.004), 0.088, 0.108],
          [hd(0.02, -0.003), 0.095, 0.116],
          [hd(0.034, -0.003), 0.095, 0.116],
          [hd(0.04, -0.004), 0.087, 0.107],
          [hd(0.085, -0.004), 0.074, 0.092],
          [hd(0.125, -0.006), 0.045, 0.056],
          [hd(0.15, -0.006), 0.006, 0.008],
        ],
        hR,
        IRON,
        { seg: 16 },
      );
    else if (on === 'straw')
      this.#tube(
        [
          // pushed back, so that the eyes are seen
          [hd(0.062, -0.012), 0.205, 0.215],
          [hd(0.084, -0.024), 0.09, 0.106],
          [hd(0.136, -0.05), 0.076, 0.09],
          [hd(0.16, -0.062), 0.05, 0.058],
          [hd(0.165, -0.064), 0.006, 0.006],
        ],
        hR,
        STRAW,
        { seg: 18 },
      );
    if (on.startsWith('crown'))
      this.#solid(
        ready(on, () => crown(+on.slice(5))),
        head,
        hR,
        Hu,
        hf,
      );
    if (on === 'bare' || on.startsWith('crown') || on === 'straw' || (on === 'hood' && !cloak))
      this.#solid(
        ready(this.worn.hair, () => locks(this.worn.hair)),
        head,
        hR,
        Hu,
        hf,
      );
    if (!cloak) return;
    if (on === 'hood') this.#hood(head, Hu, hf, hR);
    this.#sheet(this.cloth.x, W, H, CLOAK, 0.085, 5);
  }
  // A ready-made piece at `at`, its x, y and z along X, Y and Z. laugh: 0 to 1. to, k: the same piece in another shape, and how far it is on the way there.
  #solid({ P, N, G, M, I }, at, X, Y, Z, laugh = 0, to, k = 0) {
    const n0 = this.n,
      { home } = this,
      [x0, x1, x2] = X,
      [y0, y1, y2] = Y,
      [z0, z1, z2] = Z,
      ax = at[0] - home.x,
      ay = at[1] - home.y,
      az = at[2] - home.z,
      p = this.P,
      n = this.N;
    for (let i = 0, o = n0 * 3; i < P.length; i += 3, o += 3) {
      let x = P[i],
        y = P[i + 1],
        z = P[i + 2],
        u = N[i],
        v = N[i + 1],
        w = N[i + 2];
      if (laugh) {
        x += G[i] * laugh;
        y += G[i + 1] * laugh;
        z += G[i + 2] * laugh;
      }
      if (k) {
        x += (to.P[i] - x) * k;
        y += (to.P[i + 1] - y) * k;
        z += (to.P[i + 2] - z) * k;
        u += (to.N[i] - u) * k;
        v += (to.N[i + 1] - v) * k;
        w += (to.N[i + 2] - w) * k;
      }
      p[o] = ax + x0 * x + y0 * y + z0 * z;
      p[o + 1] = ay + x1 * x + y1 * y + z1 * z;
      p[o + 2] = az + x2 * x + y2 * y + z2 * z;
      n[o] = x0 * u + y0 * v + z0 * w;
      n[o + 1] = x1 * u + y1 * v + z1 * w;
      n[o + 2] = x2 * u + y2 * v + z2 * w;
    }
    this.n += M.length;
    if (!this.building) return;
    for (let i = 0; i < M.length; i++) {
      this.fixed.f.push(P[i * 3] + P[i * 3 + 2], P[i * 3 + 1], 9, 9);
      this.fixed.m.push(OF[M[i]], 0, 0.2 + OF[M[i]] * 0.13, 0);
    }
    for (const i of I) this.fixed.ix.push(n0 + i);
  }
  // arm: 0 left, 1 right. It hangs half open, and closes when there is something in it.
  #hand(arm, wrist, along, right) {
    const s = arm ? 1 : -1,
      out = unit(add(right, along, -dot(right, along))),
      G = this.grip,
      holds = arm
        ? this.armed || this.held || this.fist || G?.up > 0.3
        : G?.shield || G?.up > 0.3 || (G?.both && G.guard > 0.3),
      c = (this.shut ??= [0, 0]);
    c[arm] += ((this.closed?.[arm] ?? (holds ? 1 : 0)) - c[arm]) * 0.2; // closed: how far each hand is, for whoever says so
    this.#solid(
      ready('open' + s, () => hand(s, 0)),
      wrist,
      out,
      [-along[0], -along[1], -along[2]],
      cross(out, along),
      0,
      ready('shut' + s, () => hand(s, 1)),
      c[arm],
    );
  }
  #band(S, hd) {
    const { how } = this.band,
      round = (l, r, seg = 12) => this.#tube(l, r, BAND, { seg });
    if (how < 2)
      for (const [sh, e, h] of S.arms)
        round(how ? [[mix(e, h, 0.66), 0.049, 0.051], [mix(e, h, 0.68), 0.058, 0.06], [mix(e, h, 0.92), 0.06, 0.062], [mix(e, h, 0.94), 0.05, 0.052]] : [[mix(sh, e, 0.4), 0.054, 0.058], [mix(sh, e, 0.43), 0.063, 0.067], [mix(sh, e, 0.7), 0.061, 0.065], [mix(sh, e, 0.73), 0.05, 0.054]], S.cr); // prettier-ignore
    else if (how === 2) {
      const o = this.worn.head === 'hood' ? 0.02 : 0;
      round([[hd(0.03, -0.004), 0.083 + o, 0.103 + o], [hd(0.034, -0.004), 0.094 + o, 0.114 + o], [hd(0.07, -0.006), 0.09 + o, 0.11 + o], [hd(0.074, -0.006), 0.078 + o, 0.097 + o]], S.hR, 16); // prettier-ignore
    } else round([[add(S.neck, S.Up, -0.05), 0.1, 0.098], [add(S.neck, S.Up, -0.02), 0.086, 0.09], [add(S.neck, S.Hu, 0.035), 0.068, 0.073], [add(S.neck, S.Hu, 0.05), 0.05, 0.053]], S.hR); // prettier-ignore
  }
  // What is worn over the tunic: a leather jerkin, a shirt of rings down to the thigh, or plates on chest and shoulders.
  #over(S) {
    const { body } = this.worn;
    if (!body) return;
    const { waist, chest, neck, Up, Uh, hip } = S,
      mat = { leather: LEATHER, mail: MAIL, plates: IRON }[body],
      wide = unit(mix(S.hr, S.cr, 0.6)),
      big = body === 'plates' ? 0.022 : 0.019,
      ring = (c, x, z) => [c, x + big, z + big];
    this.#tube(
      [
        ...(body === 'plates'
          ? [ring(add(waist, Uh, 0.005), 0.144, 0.108)]
          : [ring(add(hip, Uh, -0.16), 0.2, 0.158), ring(add(hip, Uh, -0.02), 0.17, 0.13)]),
        ring(add(waist, Uh, 0.03), 0.143, 0.106),
        ring(add(waist, Uh, 0.1), 0.148, 0.109),
        ring(chest, 0.171, 0.123),
        ring(add(chest, Up, 0.085), 0.174, 0.108),
        ring(add(chest, Up, 0.128), 0.135, 0.085),
        ring(add(neck, Up, -0.012), 0.078, 0.074),
      ],
      wide,
      mat,
      { seg: 16 },
    );
    if (body === 'leather') return;
    for (const [sh, e] of S.arms)
      this.#tube(
        body === 'plates'
          ? [
              [add(sh, Up, 0.066), 0.012, 0.014],
              [add(sh, Up, 0.05), 0.06, 0.066],
              [add(sh, Up, 0.005), 0.087, 0.092],
              [mix(sh, e, 0.28), 0.086, 0.088],
              [mix(sh, e, 0.42), 0.078, 0.08],
            ]
          : [
              [add(sh, Up, 0.035), 0.035, 0.036],
              [sh, 0.071, 0.075],
              [mix(sh, e, 0.5), 0.065, 0.068],
              [mix(sh, e, 0.82), 0.063, 0.065],
            ],
        S.cr,
        mat,
        { seg: 10 },
      );
  }
  // Drawn up over the head, open at the front, its peak falling back a little.
  #hood(head, up, f, r) {
    const A = 14,
      B = 9,
      k = (this.hood ??= Array.from({ length: (A + 1) * (B + 1) }, (_, n) => {
        const a = ((n % (A + 1)) / A - 0.5) * 2 * 2.32,
          t = Math.floor(n / (A + 1)) / B,
          ph = 0.08 + t * 2.25,
          s = Math.sin(Math.min(ph, 1.75)),
          y = t < 0.72 ? Math.cos(ph) * 0.15 : Math.cos(0.08 + 0.72 * 2.25) * 0.15 - (t - 0.72) * 0.36,
          w = t < 0.72 ? 0.108 * s : lerp(0.108, 0.125, (t - 0.72) / 0.28),
          front = Math.cos(a);
        return [y + 0.012, Math.sin(a) * w, 0.018 - front * w * 1.18 - 0.035 * Math.max(0, front) * (1 - t)];
      })),
      g = (this.hoodAt ??= new Float64Array(k.length * 3));
    for (let n = 0; n < k.length; n++)
      for (let i = 0; i < 3; i++) g[n * 3 + i] = head[i] + up[i] * k[n][0] + r[i] * k[n][1] + f[i] * k[n][2];
    this.#sheet(g, A + 1, B + 1, CLOAK, 0.021);
  }
  // A net of points, w across and h down, as one flat list.
  #sheet(g, w, h, mat, size, part = 0) {
    const n0 = this.n;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const k = (j * w + i) * 3,
          a = i ? k - 3 : k,
          b = i < w - 1 ? k + 3 : k,
          c = j ? k - w * 3 : k,
          d = j < h - 1 ? k + w * 3 : k,
          px = g[b] - g[a],
          py = g[b + 1] - g[a + 1],
          pz = g[b + 2] - g[a + 2],
          qx = g[c] - g[d],
          qy = g[c + 1] - g[d + 1],
          qz = g[c + 2] - g[d + 2];
        this.#v(
          g[k],
          g[k + 1],
          g[k + 2],
          py * qz - pz * qy,
          pz * qx - px * qz,
          px * qy - py * qx,
          i * size * 0.6,
          j * size,
          mat,
          0.31,
          part,
          (i / (w - 1) - 0.5) * 4.1,
        );
      }
    if (this.building)
      for (let j = 0; j < h - 1; j++)
        for (let i = 0; i < w - 1; i++) {
          const a = n0 + j * w + i,
            b = a + 1,
            c = a + w,
            d = c + 1;
          this.fixed.ix.push(a, c, b, b, c, d);
        }
  }
}

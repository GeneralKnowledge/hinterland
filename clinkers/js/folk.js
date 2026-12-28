// The bodies of whoever is near enough to be seen, all drawn together. One of them is described by where it stands, what it does and how long it has
// been doing it; nothing here decides anything. No movement is recorded: feet and knuckles are put down where the body will be and stay there, and
// hands go from one key place to the next.
import * as THREE from 'base/vendor/three.module.min.js';
import { Limbs, reach, add, sub, dot, cross, unit, mix, len } from 'base/flesh.js';
import { smooth } from 'base/random.js';
import { STEPS, body, GEAR } from './shapes.js';
import { limbsV, thingV, thingF, blotV, blotF, KIND } from './look.js';

const TAU = 6.2831853,
  sin = Math.sin,
  cos = Math.cos,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  frac = v => v - Math.floor(v),
  ease = t => t * t * (3 - 2 * t);
// What is worn, and on which part of the body. These are made for each body; everything else is the same for all of them.
const WORN = {
  apron: 'body',
  belt: 'body',
  shawl: 'body',
  shelves: 'body',
  plate: 'body',
  goggles: 'head',
  helm: 'head',
};

// Many copies of one shape, each with its place and who it belongs to.
export class Copies {
  constructor(geometry, mat, max) {
    this.mesh = new THREE.InstancedMesh(geometry.clone(), mat, max);
    this.mesh.frustumCulled = false;
    this.who = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(
      THREE.DynamicDrawUsage,
    );
    this.mesh.geometry.setAttribute('aWho', this.who);
    this.max = max;
    this.n = 0;
    this.mesh.count = 0;
  }
  // r, u, f: the three ways it lies; s its size (or three of them); who: [seed, heat, eyes, stuff]
  put(c, r, u, f, s = 1, who = [0, 0, 0, 0]) {
    if (this.n >= this.max) return;
    const e = this.mesh.instanceMatrix.array,
      i = this.n * 16,
      [a, b, d] = typeof s === 'number' ? [s, s, s] : s;
    e[i] = r[0] * a;
    e[i + 1] = r[1] * a;
    e[i + 2] = r[2] * a;
    e[i + 3] = 0;
    e[i + 4] = u[0] * b;
    e[i + 5] = u[1] * b;
    e[i + 6] = u[2] * b;
    e[i + 7] = 0;
    e[i + 8] = f[0] * d;
    e[i + 9] = f[1] * d;
    e[i + 10] = f[2] * d;
    e[i + 11] = 0;
    e[i + 12] = c[0];
    e[i + 13] = c[1];
    e[i + 14] = c[2];
    e[i + 15] = 1; // prettier-ignore
    this.who.array.set(who, this.n * 4);
    this.n++;
  }
  show() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = this.who.needsUpdate = true;
    this.n = 0;
  }
}

// ------------------------------------------------------------------ what hands do
// Each gives, for a moment t of it: r and l, where the hands are ([to the right, up from the floor, forwards], for one 0.72 m tall), shaft and face, how
// the thing in the right hand lies, lean and squat of the body, and where the head points (nod, turn). `both`: the left hand is on the same shaft, so far down.
const beat = (t, per, hit = 0.62) => {
  // up slowly, down fast, a rest on the anvil
  const p = frac(t / per);
  return p < hit ? ease(p / hit) : p < hit + 0.13 ? 1 - ((p - hit) / 0.13) ** 2 : 0;
};
const REST = { r: [0.17, 0.12, 0.2], l: [-0.17, 0.12, 0.2] };
export const DOES = {
  stand: (t, s) => ({ ...REST, nod: 0.05 * sin(t * 0.7 + s * 9), turn: 0.7 * sin(t * 0.23 + s * 20) * smooth(0.2, 0.8, sin(t * 0.31 + s * 5)) }),
  dig(t) {
    const k = beat(t, 1.15);
    return { r: mix([0.03, 0.3, 0.3], [0.08, 0.6, 0.08], k), shaft: mix([0, 0.25, 1], [0.05, 0.9, -0.5], k), face: mix([0, -1, 0.3], [0, 0.4, 1], k), both: 0.12, lean: 0.35 - 0.45 * k, squat: 0.03, nod: 0.1 };
  },
  hammer(t) {
    const k = beat(t, 0.78, 0.55);
    return { r: mix([0.07, 0.33, 0.27], [0.15, 0.6, 0.12], k), l: [-0.11, 0.33, 0.27], shaft: mix([-0.1, 0.12, 1], [0, 0.95, -0.2], k), face: mix([0, -1, 0.1], [0, 0.2, 1], k), hold: 'tongs', lean: 0.18 - 0.1 * k, nod: 0.3 };
  },
  bellows(t) {
    const k = 0.5 + 0.5 * sin(t * 3.1);
    return { r: [0.09, 0.22 + 0.26 * k, 0.3], l: [-0.09, 0.22 + 0.26 * k, 0.3], shaft: [1, 0, 0], face: [0, 0, 1], lean: 0.5 - 0.4 * k, nod: 0.1, grip: 1 };
  },
  rake(t) {
    const k = 0.5 + 0.5 * sin(t * 1.9);
    return { r: [0.05, 0.36, 0.12 + 0.2 * k], shaft: [0, -0.1, 1], face: [0, -1, 0], both: 0.17, lean: 0.1 + 0.25 * k, nod: 0.05 };
  },
  stir: t => ({ r: [0.05 + 0.06 * cos(t * 2.2), 0.46, 0.24 + 0.06 * sin(t * 2.2)], l: [-0.14, 0.34, 0.2], shaft: [0.2 * cos(t * 2.2), -1, 0.2 * sin(t * 2.2)], face: [0, 0, 1], lean: 0.12, nod: 0.35 }),
  tend(t) {
    const a = sin(t * 2.4), b = sin(t * 2.4 + 2);
    return { r: [0.1, 0.07 + 0.05 * a, 0.27 + 0.05 * b], l: [-0.09, 0.07 + 0.05 * b, 0.25 - 0.05 * a], lean: 0.55, squat: 0.09, nod: 0.1 };
  },
  eat(t) {
    const k = ease(0.5 + 0.5 * sin(t * 2.1));
    return { r: mix([0.06, 0.24, 0.24], [0.04, 0.4, 0.33], k), l: [-0.05, 0.22, 0.25], shaft: [0, 0, 1], squat: 0.12, lean: 0.05, nod: 0.25, sit: 1, hold: 'bowl' };
  },
  sit: (t, s) => ({ r: [0.11, 0.17, 0.16], l: [-0.1, 0.16, 0.17], squat: 0.14, sit: 1, nod: 0.1 + 0.06 * sin(t * 0.9 + s), turn: 0.5 * sin(t * 0.21 + s * 11) }),
  talk(t, s) {
    const go = smooth(-0.2, 0.3, sin(t * 0.45 + s * 30)), q = sin(t * 5.1 + s) * go;
    return { r: mix([0.15, 0.18, 0.2], [0.14, 0.42 + 0.06 * q, 0.27], go), l: mix([-0.15, 0.18, 0.2], [-0.12, 0.36 - 0.05 * q, 0.27], go), squat: 0.03, lean: -0.05, nod: 0.12 * q, turn: 0.1 * sin(t * 1.3), jaw: go };
  },
  drum(t, s) {
    const a = beat(t + s * 0.02, 0.62, 0.5), b = beat(t + 0.31, 0.62, 0.5);
    return { r: [0.1, 0.17 + 0.14 * a, 0.27], l: [-0.1, 0.17 + 0.14 * b, 0.27], shaft: [0, 0.2 + 0.6 * a, 1], face: [0, 1, 0], squat: 0.13, sit: 1, nod: 0.15 * a };
  },
  carry: () => ({ r: [0.1, 0.3, 0.25], l: [-0.1, 0.3, 0.25], up: 1, load: 1, lean: -0.12 }),
  lug: () => ({ r: [0.1, 0.5, 0.1], l: [-0.06, 0.48, 0.12], up: 1, back: 1, lean: 0.35 }),
  hold: () => ({ r: [0.14, 0.42, 0.24], l: REST.l, shaft: [0, 1, 0], face: [0, 0, 1], up: 1 }),
  gaze: (t, s) => ({ r: [0.06, 0.12, 0.28], l: [-0.07, 0.12, 0.27], lean: 0.3, squat: 0.05, nod: 0.05 + 0.04 * sin(t * 0.6), turn: 0.15 * sin(t * 0.37 + s) }),
  cower: t => ({ r: [0.055, 0.29 + 0.006 * sin(t * 23), 0.36], l: [-0.055, 0.29 + 0.006 * sin(t * 19), 0.36], squat: 0.1, lean: 0.5, nod: 0.7, shut: 1, fists: 0.1 }),
  rant(t, s) {
    const a = sin(t * 7 + s), b = sin(t * 5.3);
    return { r: [0.2, 0.62 + 0.1 * a, 0.1], l: [-0.2, 0.6 + 0.12 * b, 0.12], lean: -0.2 + 0.1 * a, nod: -0.4 + 0.2 * b, turn: 0.5 * b, squat: 0.03 + 0.03 * a, jaw: 1 };
  },
  brawl(t, s) {
    const a = beat(t + s, 0.6, 0.45), b = beat(t + s + 0.3, 0.6, 0.45);
    return { r: mix([0.05, 0.36, 0.42], [0.17, 0.55, 0.12], a), l: mix([-0.05, 0.36, 0.42], [-0.17, 0.55, 0.12], b), shaft: mix([0, 0.1, 1], [0.2, 0.9, -0.3], a), face: [0, 0, 1], lean: 0.25 - 0.2 * a, nod: -0.05, turn: 0.2 * (a - b), jaw: 1 };
  },
  mourn: (t, s) => ({ r: [0.05, 0.1, 0.2], l: [-0.05, 0.1, 0.2], squat: 0.14, sit: 1, lean: 0.55, nod: 0.6 + 0.05 * sin(t * 1.1 + s) }),
  sleep: () => ({ r: [0.08, 0.08, 0.2], l: [-0.02, 0.06, 0.24], squat: 0.2, sit: 1, lean: 0.75, nod: 0.75, roll: 1.15, shut: 1 }),
  dead: () => ({ r: [0.25, 0.03, 0.15], l: [-0.1, 0.05, 0.3], squat: 0.2, sit: 1, lean: 0.35, nod: 0.3, roll: 1.35, shut: 1 }),
}; // prettier-ignore

export class Folk {
  // mat(vertex, fragment, defines): see Limbs. max: how many at once.
  constructor(mat, max = 40) {
    this.max = max;
    this.mat = mat;
    this.group = new THREE.Group();
    this.m = mat(thingV, thingF, {});
    this.gear = {};
    for (const k in GEAR) if (!WORN[k]) this.gear[k] = this.#copies(GEAR[k](), max * (k === 'guard' ? 4 : 2));
    const flat = mat(blotV, blotF, {});
    flat.transparent = true;
    flat.depthWrite = false;
    this.blot = new Copies(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), flat, max * 3);
    this.blot.mesh.renderOrder = 3;
    this.group.add(this.blot.mesh);
    this.rigs = [];
    this.n = 0;
  }
  #copies(g, n = this.max) {
    const c = new Copies(g, this.m, n);
    this.group.add(c.mesh);
    return c;
  }
  // Everything that is of one body's shape, for all who have that shape: made when the first of them is seen, or before (warm).
  rig(i) {
    if (this.rigs[i]) return this.rigs[i];
    const b = body(STEPS[i]),
      narrow = 1 - 0.36 * STEPS[i],
      hide = g => {
        const a = g.attributes.aLook;
        for (let i = 0; i < a.count; i++) a.setY(i, KIND.hide);
        return g;
      },
      eye = new THREE.SphereGeometry(b.eye, 10, 8),
      limb = o => {
        const l = new Limbs((v, f, d) => this.mat(limbsV, thingF, { ...d, LIMB: 1 }), this.max * 2, {
          own: { girth: o.girth, end: o.end() },
        });
        this.group.add(l.mesh);
        return l;
      };
    eye.deleteAttribute('uv');
    eye.setAttribute(
      'aLook',
      new THREE.Float32BufferAttribute(
        Array.from({ length: eye.attributes.position.count * 2 }, (_, i) => (i % 2 ? KIND.eye : 1)),
        2,
      ),
    );
    const r = {
      b,
      n: 0,
      torso: this.#copies(hide(b.torso())),
      head: this.#copies(b.head()),
      ear: this.#copies(b.ear(), this.max * 2),
      eye: this.#copies(eye, this.max * 2),
      arms: limb(b.arm),
      legs: limb(b.leg),
      worn: {},
    };
    for (const k in WORN)
      r.worn[k] = this.#copies(
        k === 'plate'
          ? b.plate()
          : k === 'helm'
            ? b.helm()
            : GEAR[k](b).scale(narrow, 1, k === 'goggles' ? 1 - 0.25 * STEPS[i] : narrow),
      );
    return (this.rigs[i] = r);
  }
  // w: { p: [x, y, z] on the floor, f: the way it faces, u: the way that is up for it (a wall can be a floor), size, seed, act, t, gone: how far it has walked, moving 0..1,
  //      long: 0..1 where its body is between the two ends, wild: 0..1, pale: 0..1, kit: { claws, helm, plate, arms }: the stuff each is made of (see KIND),
  //      tool, load, gear: [names], stuff: what its metal is, heat, look: { nod, turn } on top, eyes 0..1 }
  add(w) {
    if (this.n >= this.max) return;
    const rig = this.rig(Math.round(clamp(w.long ?? 0, 0, 1) * (STEPS.length - 1))),
      { b } = rig,
      kit = w.kit ?? {},
      wild = w.wild ?? 0,
      K = w.size ?? 1,
      k = K * (b.tall / 0.72),
      s = w.seed ?? 0,
      F0 = unit(w.f ?? [0, 0, 1]),
      U = unit(w.u ?? [0, 1, 0]),
      R = unit(cross(U, F0)),
      F = cross(R, U);
    const go = clamp(w.moving ?? 0, 0, 1),
      t = (w.t ?? 0) + s * 7,
      A = (DOES[w.act] ?? DOES.stand)(t, s),
      four = b.knuckles && !A.up ? go : 0,
      stride = (0.3 + 0.12 * go) * k,
      ph = (w.gone ?? 0) / (stride * 2);
    // the body: how high, how far forward it leans, how it rolls from foot to foot
    const bob = go * 0.014 * K * sin(ph * TAU * 2),
      breath = 0.004 * sin(t * 1.9),
      H = (b.hip - (A.squat ?? 0) * (b.hip / 0.27) * (1 - go) + 0.012 * four) * K + bob + 0.006 * K,
      tilt = (A.lean ?? 0) * (1 - go) + go * (four ? 0.42 : b.lean * 0.5 + (A.lean ?? 0)) + breath,
      roll = (A.roll ?? 0) * (1 - go) + go * 0.1 * sin(ph * TAU),
      sway = go * 0.018 * K * sin(ph * TAU);
    const spin = (v, a, x, y) => [0, 1, 2].map(i => x[i] * cos(a) + y[i] * sin(a));
    let u1 = spin(0, tilt, U, F),
      f1 = unit(
        sub(
          F,
          u1.map(v => v * dot(F, u1)),
        ),
      ),
      r1 = spin(0, roll, R, u1);
    u1 = unit(
      sub(
        u1,
        r1.map(v => v * dot(u1, r1)),
      ),
    );
    f1 = cross(r1, u1);
    const at = (r, u, f) => [0, 1, 2].map(i => w.p[i] + R[i] * r + U[i] * u + F[i] * f),
      hip = at(sway + (A.roll ? 0.05 * K : 0), A.roll ? Math.max(0.1 * K, H) : H, -0.05 * four * K),
      on = (c, x, r, u, f, q = K) => [0, 1, 2].map(i => c[i] + (r[i] * x[0] + u[i] * x[1] + f[i] * x[2]) * q);
    const who = [s, w.heat ?? 0, 0, w.stuff ?? 0],
      skin = [s, 0, w.pale ?? 0, 0],
      own = k => [s, 0, 0, kit[k]],
      wide = [K * (1 + 0.14 * wild), K, K * (1 + 0.1 * wild)];
    rig.torso.put(hip, r1, u1, f1, wide, skin);
    if (kit.plate) rig.worn.plate.put(hip, r1, u1, f1, wide, own('plate'));
    this.blot.put(at(0, 0.015, 0.03 * K), R, U, F, [0.24 * k, 1, 0.27 * k]);
    // the head: kept level by the neck, turned by what it looks at
    const nod =
        (A.nod ?? 0) * (1 - go) +
        (w.look?.nod ?? 0) +
        (A.roll ? 0 : -tilt * 0.0) +
        0.08 * go * sin(ph * TAU * 2 + 1),
      turn = (A.turn ?? 0) * (1 - go) + (w.look?.turn ?? 0),
      level = A.roll ? [r1, u1, f1] : [r1, unit(mix(U, u1, 0.25)), null];
    let hu = level[1],
      hf = A.roll
        ? f1
        : unit(
            sub(
              F,
              hu.map(v => v * dot(F, hu)),
            ),
          ),
      hr = cross(hu, hf);
    hf = spin(0, turn, hf, hr);
    hr = cross(hu, hf);
    const hf2 = [0, 1, 2].map(i => hf[i] * cos(nod) - hu[i] * sin(nod));
    hu = cross(hf2, hr);
    hf = hf2;
    const neck = on(hip, b.neck, r1, u1, f1),
      hc = on(neck, [0, 0.0, 0.03], hr, hu, hf);
    rig.head.put(hc, hr, hu, hf, K, skin);
    if (kit.helm) rig.worn.helm.put(hc, hr, hu, hf, K, own('helm'));
    const shut = A.shut || frac(t * 0.23 + s * 3) < 0.03;
    for (const e of [-1, 1]) {
      rig.eye.put(
        on(hc, [e * b.eyes[0], b.eyes[1], b.eyes[2]], hr, hu, hf),
        hr,
        hu,
        hf,
        [K, K * (shut ? 0.12 : 1), K],
        [s, 0, (w.eyes ?? 1) * (shut ? 0 : 1), 0],
      );
      // ears turn towards sound, lie flat when it is afraid
      const tw =
          (0.25 * sin(t * 1.3 + e * 2 + s * 40) * smooth(0.5, 0.9, sin(t * 0.7 + e + s * 17)) +
            (w.fear ?? 0) * 0.8) *
          1,
        o = b.earOut + tw * 0.4,
        eu = unit([0, 1, 2].map(i => hr[i] * e * sin(o) + hu[i] * cos(o) - hf[i] * (0.35 + tw))),
        ef0 = unit([0, 1, 2].map(i => hf[i] * 0.85 + hr[i] * e * 0.5)),
        ef = unit(
          sub(
            ef0,
            eu.map(v => v * dot(ef0, eu)),
          ),
        ),
        ec = on(hc, [e * b.earAt[0], b.earAt[1], b.earAt[2]], hr, hu, hf);
      rig.ear.put(ec, cross(eu, ef), eu, ef, K, skin);
      if (e > 0 && w.gear?.includes('ring'))
        this.gear.ring.put(on(ec, [0, 0.11, 0], cross(eu, ef), eu, ef), cross(eu, ef), eu, ef, K, who);
    }
    for (const g of w.gear ?? [])
      if (WORN[g] === 'head') rig.worn[g].put(hc, hr, hu, hf, K, who);
      else if (WORN[g] === 'body') rig.worn[g].put(hip, r1, u1, f1, wide, who);
    // legs: knees forward, heels off the ground
    const i2 = rig.n * 2,
      guard = (a, c, out) => {
        // along a forearm or a shin
        const d = unit(sub(c, a)),
          o = unit(
            sub(
              out,
              d.map(v => v * dot(out, d)),
            ),
          ),
          l = len(sub(c, a));
        this.gear.guard.put(
          a,
          cross(d, o),
          d,
          o,
          [K * (1.05 - 0.35 * (w.long ?? 0)), l, K * (1.05 - 0.35 * (w.long ?? 0))],
          own('arms'),
        );
      };
    for (const e of [-1, 1]) {
      const p = frac(ph + (e > 0 ? 0 : 0.5)),
        lift = p > 0.6 ? sin(((p - 0.6) / 0.4) * Math.PI) : 0,
        fwd = p < 0.6 ? 0.5 - p / 0.6 : -0.5 + ease((p - 0.6) / 0.4),
        side = b.hipAt[0] * 1.25 * K * e,
        toe =
          A.sit && !go
            ? at(side * 1.6, 0.012 * K, 0.13 * K)
            : A.roll && !go
              ? at(side, 0.05 * K, 0.12 * K)
              : at(
                  side,
                  0.012 * K + go * lift * 0.07 * K,
                  go * fwd * stride + 0.03 * K + (four ? -0.05 * K : 0),
                ),
        fl = 0.115 * b.footSize * K,
        up = 0.75 - 0.35 * go * lift,
        hock = [0, 1, 2].map(i => toe[i] + U[i] * fl * up - F[i] * fl * (0.66 + 0.3 * go * lift)),
        top = on(hip, [b.hipAt[0] * e, b.hipAt[1], b.hipAt[2]], r1, u1, f1),
        [knee, end] = reach(top, hock, b.legs[0] * K, b.legs[1] * K, add(F, R, e * 0.35)),
        to = unit(sub(toe, end));
      this.blot.put(
        [0, 1, 2].map(i => toe[i] + U[i] * 0.008),
        R,
        U,
        F,
        [0.065 * K, 1, 0.085 * K],
      );
      if (kit.arms) guard(end, knee, F);
      rig.legs.set(i2 + (e > 0 ? 1 : 0), top, knee, end, unit(add(U, F, 0.6)), to, {
        size: b.footSize * K,
        side: e,
        curl: -0.045,
        seed: s,
        stir: w.pale ?? 0,
      });
    }
    // arms
    const holding = w.tool && this.gear[w.tool];
    let grip = null;
    const shaftOf = q => {
      const d = unit([0, 1, 2].map(i => R[i] * q.shaft[0] + U[i] * q.shaft[1] + F[i] * q.shaft[2])),
        z0 = q.face ?? [0, 0, 1],
        z1 = [0, 1, 2].map(i => R[i] * z0[0] + U[i] * z0[1] + F[i] * z0[2]);
      let z = sub(
        z1,
        d.map(v => v * dot(z1, d)),
      );
      z = len(z) < 1e-3 ? unit(cross(d, R)) : unit(z);
      return [cross(d, z), d, z];
    };
    for (const e of [1, -1]) {
      const sh = on(hip, [b.shoulder[0] * e, b.shoulder[1], b.shoulder[2]], r1, u1, f1),
        mine = e > 0 ? A.r : A.l;
      let q = null,
        curl = 0.25,
        to,
        up;
      if (four > 0.01 && !(holding && e > 0)) {
        // on its knuckles, each across from the foot that is down
        const p = frac(ph + (e > 0 ? 0.55 : 0.05)),
          lift = p > 0.62 ? sin(((p - 0.62) / 0.38) * Math.PI) : 0,
          fwd = p < 0.62 ? 0.5 - p / 0.62 : -0.5 + ease((p - 0.62) / 0.38),
          g = at(b.shoulder[0] * 1.25 * K * e, 0.055 * K + lift * 0.075 * K, 0.27 * K + fwd * stride * 1.05),
          h = mine ? at(mine[0] * k, mine[1] * k, mine[2] * k) : g;
        q = mix(h, g, four);
        to = unit([0, 1, 2].map(i => -F[i] * 0.55 - U[i] * 0.8));
        up = unit([0, 1, 2].map(i => F[i] * 0.8 - U[i] * 0.4));
        curl = 0.75;
      } else if (e < 0 && (A.both || (grip && !mine)) && grip) {
        q = [0, 1, 2].map(i => grip.c[i] - grip.d[i] * (A.both ?? 0.1) * k - grip.to[i] * 0.05 * K);
        to = grip.to;
        up = grip.up;
        curl = 0.95;
      } else {
        const m = mine ?? REST[e > 0 ? 'r' : 'l'],
          walk = go * (1 - four) * (A.load || A.back ? 0 : 1);
        q = at(
          m[0] * k + sway,
          m[1] * k + bob,
          m[2] * k + walk * 0.1 * K * sin(ph * TAU + (e > 0 ? Math.PI : 0)),
        );
        const v = unit(sub(q, sh));
        to = unit(
          mix(
            v,
            [0, 1, 2].map(i => F[i] * 0.8 - U[i] * 0.4 - R[i] * e * 0.25),
            0.65,
          ),
        );
        up = unit(add(U, R, e * 0.5));
        if (A.fists !== undefined) curl = A.fists;
        if (A.load || A.grip) {
          to = unit([0, 1, 2].map(i => F[i] - R[i] * e * 0.55));
          up = unit([0, 1, 2].map(i => R[i] * e - U[i] * 0.3));
          curl = 0.5;
        }
      }
      if (e > 0 && holding) {
        const S = A.shaft ? shaftOf(A) : shaftOf({ shaft: [0.25, 0.5, 0.8], face: [0, -1, 0.5] }),
          d = S[1],
          inward = [0, 1, 2].map(i => -R[i] * 0.85 + F[i] * 0.5);
        to = unit(
          sub(
            inward,
            d.map(v => v * dot(inward, d)),
          ),
        );
        up = cross(d, to);
        if (dot(up, R) < 0) up = up.map(v => -v);
        curl = 1;
        const c = add(q, to, 0.05 * K);
        grip = { c, d, to: unit(to.map((v, i) => v + 0)), up, S };
        grip.to = unit(add(to, R, 1.7)); // the other hand takes it from the other side
        grip.to = unit(
          sub(
            grip.to,
            d.map(v => v * dot(grip.to, d)),
          ),
        );
        grip.up = cross(d, grip.to);
        if (dot(grip.up, R) > 0) grip.up = grip.up.map(v => -v);
      }
      const [el, end] = reach(
        sh,
        q,
        b.arms[0] * K,
        b.arms[1] * K,
        [0, 1, 2].map(i => R[i] * e * 0.9 - F[i] * (four ? -0.1 : 0.7) - U[i] * 0.45),
      );
      if (e > 0 && grip) {
        const c = add(end, to, 0.05 * K);
        grip.c = c;
        this.gear[w.tool].put(c, ...grip.S, K, who);
      }
      if (e < 0 && A.hold && !go) {
        const S = A.hold === 'bowl' ? [R, U, F] : shaftOf({ shaft: [0.35, -0.1, 1], face: [0, 1, 0] });
        this.gear[A.hold].put(add(end, to, 0.07 * K), ...S, K, who);
      }
      if (kit.arms) {
        guard(
          end,
          el,
          unit(
            add(
              [0, 1, 2].map(i => R[i] * e),
              U,
              0.3,
            ),
          ),
        );
        const pu = unit([0, 1, 2].map(i => u1[i] * 0.8 + r1[i] * e * 0.6)),
          pf = unit(
            sub(
              f1,
              pu.map(v => v * dot(f1, pu)),
            ),
          );
        this.gear.pauldron.put(
          add(sh, pu, 0.012 * K),
          cross(pu, pf),
          pu,
          pf,
          K * (1.05 - 0.4 * (w.long ?? 0)),
          own('arms'),
        );
      }
      if (kit.claws) {
        const cu = unit(
          sub(
            up,
            to.map(v => v * dot(up, to)),
          ),
        );
        this.gear.claws.put(end, cross(to, cu), to, cu, K * b.handSize, own('claws'));
      }
      rig.arms.set(i2 + (e > 0 ? 1 : 0), sh, el, end, up, to, {
        size: b.handSize * K,
        side: e,
        curl: kit.claws ? Math.min(curl, 0.8) : curl,
        seed: s,
        stir: w.pale ?? 0,
      });
    }
    if (w.load && this.gear[w.load]) {
      const c = A.back ? on(hip, [0.02, 0.27, -0.14], r1, u1, f1) : at(0, 0.31 * k, 0.29 * k);
      this.gear[w.load].put(c, ...(A.back ? [r1, u1, f1] : [R, U, F]), K, who);
    }
    rig.n++;
    this.n++;
    this.grip = grip; // where its tool is, for whoever wants to hang a light there
  }
  show() {
    for (const c of [this.blot, ...Object.values(this.gear)]) c.show();
    for (const r of this.rigs) {
      if (!r) continue;
      for (const c of [r.torso, r.head, r.ear, r.eye, ...Object.values(r.worn)]) c.show();
      r.arms.show(r.n * 2);
      r.legs.show(r.n * 2);
      r.arms.mesh.visible = r.legs.mesh.visible = r.n > 0;
      r.n = 0;
    }
    this.n = 0;
  }
}

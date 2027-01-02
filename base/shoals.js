// Fish, many together or one by itself, in clear water. There is one way of swimming for all of them, and every kind is a row of dials in KINDS: how many
// keep together, how close, how far they turn as one, how shy they are, how fast a fright goes round. A new kind is a new row, and no new rule.
//
// What is known of the real ones, and which dial it became:
//   Fish of one kind keep their neighbours about a body length off, closer when something hunts them (gap; fear closes it). A shoal at ease mills about,
//   each with its nose where it likes, and becomes a school, all one way, when it travels or is frightened (even, and `tense` of the shoal, 0 to 1).
//   A hunter among minnows: they burst apart from the point where it came through, go round it on both sides and close again behind it; the fright goes from
//   one to the next faster than it swims (rash). A few dare to go and look at a pike that lies still, and come back (dares). Magurran and Pitcher 1987, royalsocietypublishing.org/doi/10.1098/rspb.1987.0004
//   Perch hunt in loose bands, bream go slowly over the bottom in heavy shoals, trout each keep a place of their own in the current with the head
//   upstream (own, holds), a pike lies still by itself until it does not.
// Salmon on their way up a river are run.js, drawn by the same Fish.
import * as THREE from './vendor/three.module.min.js';
import { fishV, fishF } from './glsl-fish.js';

const { sin, cos, hypot, atan2, max, min, floor, ceil, exp, sqrt, PI, abs } = Math,
  random = () => Math.random(), // asked each time, so that a test can say what luck there is
  R = (a, b) => a + (b - a) * random(),
  cap = (v, a, b) => min(b, max(a, v)),
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  of = l => R(l[0], l[1]);

// n: how many together. long: how long one is, in metres (the small ones half as long again as in life, or nobody would see them).
// gap: body lengths to the next. even: 0..1 how far they turn as one while at ease. own: 0..1 how little the others matter to it. pace, dart: body lengths a second,
// at ease and in fright. coast: 0..1 how much it swims by a few strokes and a glide. shy: metres. rash: 0..1 how fast fright is passed on. dares: 0..1 how
// gladly one goes to look at a hunter. deep: 0 at the top, 1 on the ground. holds: 0..1 how much it stands with its head to the current. rises: how often
// one comes up to feed, in an hour. hunts: how far off it goes for smaller ones, 0 not at all. room: how many metres they roam.
// look: tall, wide (of its length), back, side, fins, mark (1 bars, 2 spots), how much of the side is silver.
export const KINDS = {
  minnow: { n: [26, 60], long: [0.1, 0.16], gap: 0.9, even: 0.55, own: 0.05, pace: 2.2, dart: 13, coast: 0.7, shy: 2.6, rash: 0.95, dares: 0.5, deep: 0.35, holds: 0.15, rises: 30, hunts: 0, room: 3, look: [0.2, 0.12, 0x4a4a26, 0x9a9468, 0x6a5a34, 0, 0.35] }, // prettier-ignore
  roach: { n: [16, 34], long: [0.2, 0.32], gap: 1.1, even: 0.45, own: 0.12, pace: 1.1, dart: 8, coast: 0.45, shy: 3.6, rash: 0.8, dares: 0.2, deep: 0.45, holds: 0.1, rises: 14, hunts: 0, room: 5, look: [0.31, 0.12, 0x2c3a34, 0xa8b0a4, 0xb4401c, 0, 0.85] }, // prettier-ignore
  bream: { n: [9, 20], long: [0.38, 0.56], gap: 1.0, even: 0.6, own: 0.1, pace: 0.45, dart: 4.5, coast: 0.2, shy: 5, rash: 0.6, dares: 0, deep: 0.85, holds: 0, rises: 1, hunts: 0, room: 9, look: [0.42, 0.11, 0x3a3420, 0x8c7a48, 0x3a3228, 0, 0.45] }, // prettier-ignore
  perch: { n: [7, 16], long: [0.2, 0.34], gap: 1.7, even: 0.25, own: 0.3, pace: 0.9, dart: 9, coast: 0.6, shy: 3, rash: 0.55, dares: 0.3, deep: 0.55, holds: 0.05, rises: 3, hunts: 3.2, room: 6, look: [0.3, 0.15, 0x26301a, 0x7c8440, 0xc84818, 1, 0.2] }, // prettier-ignore
  trout: { n: [1, 4], long: [0.3, 0.48], gap: 4.5, even: 0.05, own: 0.85, pace: 0.5, dart: 11, coast: 0.3, shy: 5.5, rash: 0.25, dares: 0, deep: 0.6, holds: 0.9, rises: 22, hunts: 1.2, room: 4, look: [0.24, 0.13, 0x33301a, 0x90793e, 0x5a4a28, 2, 0.15] }, // prettier-ignore
  pike: { n: [1, 1], long: [0.75, 1.15], gap: 9, even: 0, own: 1, pace: 0.12, dart: 7, coast: 0, shy: 2.2, rash: 0, dares: 0, deep: 0.5, holds: 0.3, rises: 0, hunts: 4.5, room: 7, look: [0.15, 0.1, 0x28341a, 0x66703a, 0x6a4a24, 2, 0.05] }, // prettier-ignore
  // long and thin, by itself, along the bed
  eel: { n: [1, 3], long: [0.45, 0.8], gap: 3, even: 0, own: 1, pace: 0.22, dart: 4, coast: 0.25, shy: 2.4, rash: 0.4, dares: 0, deep: 0.97, holds: 0.2, rises: 0, hunts: 0, room: 5, look: [0.07, 0.055, 0x1a2014, 0x8a7c40, 0x252a18, 0, 0] }, // prettier-ignore
  salmon: { n: [5, 12], long: [0.7, 1.0], gap: 2.2, even: 0.5, own: 0.7, pace: 1.1, dart: 6, coast: 0.15, shy: 3.4, rash: 0.4, dares: 0, deep: 0.55, holds: 1, rises: 3, hunts: 0, room: 5, look: [0.23, 0.13, 0x2e2a26, 0x8a5a48, 0x4a342c, 2, 0.35] }, // prettier-ignore
};
const NAMES = Object.keys(KINDS),
  CELL = 0.8;
export const kindNo = k => max(0, NAMES.indexOf(k));

function body() {
  // a fish one long, its nose at -z, one high and one wide in the middle; the shader gives each kind its own height and width
  const P = [],
    N = [],
    F = [],
    I = [],
    v = (x, y, z, n, fin = 0) => (P.push(x, y, z), N.push(...n), F.push(fin), P.length / 3 - 1),
    at = [[-0.5, 0.06], [-0.46, 0.3], [-0.36, 0.68], [-0.2, 0.96], [-0.02, 1], [0.14, 0.74], [0.28, 0.36], [0.37, 0.21]], // prettier-ignore
    S = 6,
    rings = at.map(([z, r]) =>
      Array.from({ length: S }, (_, i) => {
        const a = (i / S) * 2 * PI + PI / 2;
        return v(cos(a) * r * 0.5, sin(a) * r * 0.5, z, [cos(a), sin(a), z < -0.3 ? -0.5 : 0.1]);
      }),
    );
  for (let j = 0; j + 1 < rings.length; j++)
    for (let i = 0; i < S; i++) {
      const [a, b, c, d] = [rings[j][i], rings[j][(i + 1) % S], rings[j + 1][i], rings[j + 1][(i + 1) % S]];
      I.push(a, b, c, b, d, c);
    }
  const both = (a, b, c, n) => I.push(a, b, c, a, c, b) && n;
  // tail, back fin, the one under it, and a pair behind the head
  const t = [[0.1, 0.35], [-0.1, 0.35], [0.56, 0.5], [-0.56, 0.5], [0, 0.43]].map(([y, z]) => v(0, y, z, [1, 0, 0], 1)); // prettier-ignore
  both(t[0], t[2], t[4]);
  both(t[1], t[3], t[4]);
  both(t[0], t[4], t[1]);
  const d = [[0.46, -0.06], [0.8, 0.02], [0.38, 0.14]].map(([y, z]) => v(0, y, z, [1, 0, 0], 1)); // prettier-ignore
  both(...d);
  const u = [[-0.34, 0.12], [-0.62, 0.2], [-0.2, 0.25]].map(([y, z]) => v(0, y, z, [1, 0, 0], 1)); // prettier-ignore
  both(...u);
  for (const s of [-1, 1]) {
    const q = [[0.4, -0.16, -0.24], [1.05, -0.34, -0.12], [0.42, -0.26, -0.15]].map(([x, y, z]) => v(s * x, y, z, [0, 1, 0], 1)); // prettier-ignore
    both(...q);
  }
  const g = new THREE.InstancedBufferGeometry();
  for (const [k, l, n] of [['position', P, 3], ['normal', N, 3], ['aFin', F, 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(l), n)); // prettier-ignore
  g.setIndex(I);
  return g;
}

// Draws them. A fish: { kind, x, y, z, yaw, long, seed } and, where it matters, pitch, roll, beat (where its tail is in a stroke), stroke (how hard, 0..1), bend (-1..1),
// level: the height of the water over it. Without a level it is in the air, or in somebody's hand.
export class Fish {
  constructor(stage, max = 200) {
    Object.assign(this, { stage, max });
    const g = (this.g = body());
    for (const [k, n] of [['aAt', 4], ['aHow', 4], ['aBody', 4], ['aLook', 2]]) { // prettier-ignore
      this[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n);
      this[k].setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, this[k]);
    }
    g.instanceCount = 0;
    const c = h => new THREE.Vector3(...new THREE.Color(h).toArray()),
      L = NAMES.map(k => KINDS[k].look),
      many = f => ({ value: L.map(f) });
    this.from = { value: new THREE.Vector3() };
    this.mesh = new THREE.Mesh(
      g,
      stage.mat(
        fishV,
        fishF,
        {
          uFrom: this.from,
          uShape: many(l => new THREE.Vector4(l[1], l[0], l[5], l[6])),
          uBack: many(l => c(l[2])),
          uSide: many(l => c(l[3])),
          uFin: many(l => c(l[4])),
        },
        { transparent: true, depthWrite: false, defines: { FISH: NAMES.length } },
      ),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7.5; // over the water, which has hidden whatever is in it
    stage.scene.add(this.mesh);
    this.ball = new THREE.Sphere();
  }
  draw(list) {
    const { eye, frustum } = this.stage,
      from = this.from.value.set(-eye.x, -eye.y, -eye.z),
      { ball } = this;
    let k = 0;
    for (const b of list) {
      if (k >= this.max) break;
      ball.center.set(b.x + from.x, b.y + from.y, b.z + from.z);
      ball.radius = b.long;
      if (!frustum.intersectsSphere(ball)) continue;
      this.aAt.setXYZW(k, b.x, b.y, b.z, b.long);
      this.aHow.setXYZW(k, b.yaw, b.pitch ?? 0, b.roll ?? 0, b.bend ?? 0);
      this.aBody.setXYZW(k, b.beat ?? 0, b.stroke ?? 0, b.level ?? -1e5, b.seed ?? 0.5);
      this.aLook.setXY(k, kindNo(b.kind), b.fade ?? 1);
      k++;
    }
    this.g.instanceCount = k;
    this.mesh.visible = k > 0;
    if (k) this.aAt.needsUpdate = this.aHow.needsUpdate = this.aBody.needsUpdate = this.aLook.needsUpdate = true;
  }
}

// How one turns, strokes and glides towards (x, z), at `v` metres a second. For whoever swims, here and in run.js.
export function swim(b, x, z, v, quick, dt, coast = 0) {
  const off = hypot(x, z) > 1e-4 ? wrap(atan2(-x, -z) - b.yaw) : 0,
    turn = cap(off * (1 - exp(-dt * quick)), -dt * quick * 1.4, dt * quick * 1.4);
  b.yaw += turn;
  b.bend = (b.bend ?? 0) + (cap((turn / dt) * 0.22, -1, 1) - (b.bend ?? 0)) * (1 - exp(-dt * 9));
  // a few strokes, then a glide: the speed dies away until it strokes again
  if (coast && (b.glide = (b.glide ?? 0) - dt) < 0) b.glide = b.kick ? ((b.kick = false), R(0.3, 1.1) * coast) : ((b.kick = true), R(0.25, 0.7)); // prettier-ignore
  const push = !coast || b.kick || v > 5 * b.long;
  b.v += ((push ? v * (1 + 0.5 * coast) : v * (1 - 0.8 * coast)) - b.v) * (1 - exp(-dt * (v > b.v ? 7 : 1.6)));
  const hard = push ? cap(0.25 + (0.12 * b.v) / b.long, 0.2, 1) : 0.08;
  b.stroke += (max(hard, abs(b.bend) * 0.5) - b.stroke) * (1 - exp(-dt * 6));
  b.beat += dt * (3 + min(34, (5.5 * b.v) / b.long)) * (push ? 1 : 0.4);
}

export class Shoals {
  // water: { schools(x, z, r): [{ id, kind, x, z, n, r }] where they are at home now, always the same id for the same ones, the nearest first; level(x, z): how high the water stands,
  //   h(x, z): the ground under it }. n, r: how many and how far they roam, if not as their kind does; flow: { x, z } the way the current runs, if there is one
  // ring(x, z, size): something breaks the water. dark(): 0..1, when they sink and stand still.
  constructor(stage, water, { fish, share = 1, reach = 34, ring = () => {}, dark = () => 0, most = 170 } = {}) {
    Object.assign(this, { stage, water, share, reach, ring, dark, most, schools: new Map(), held: [], frights: [], also: [], t: 0, look: 0 }); // prettier-ignore
    this.fish = fish ?? new Fish(stage, most + 40);
    this.gone = new Map(); // how many of a school have been taken
    this.cells = new Map();
  }
  // How deep it is, remembered in squares: asking the land itself for every fish in every frame would cost too much.
  deep(x, z) {
    const i = Math.round(x / CELL),
      j = Math.round(z / CELL),
      key = i * 1e6 + j;
    let c = this.cells.get(key);
    if (c === undefined) {
      if (this.cells.size > 9000) this.cells.clear();
      const y = this.water.level(i * CELL, j * CELL);
      this.cells.set(key, (c = { y, d: max(0, y - this.water.h(i * CELL, j * CELL)) }));
    }
    return c;
  }
  #make(q) {
    const D = KINDS[q.kind],
      n = max(1, Math.round((q.n ?? of(D.n)) * (D.n[1] > 4 ? this.share : 1))) - (this.gone.get(q.id) ?? 0),
      s = { ...q, D, r: q.r ?? D.room, tense: 0, list: [], gx: q.x, gz: q.z, wait: 0, way: R(0, 6.28), going: false }; // prettier-ignore
    const wide = min(s.r * 0.7, 0.35 * D.gap * of(D.long) * sqrt(max(1, n)) * 2 + 0.3);
    for (let i = 0; i < n; i++) {
      let x = q.x,
        z = q.z;
      for (let k = 0; k < 6; k++) {
        const a = R(0, 6.28),
          d = wide * sqrt(random());
        if (this.deep(q.x + sin(a) * d, q.z + cos(a) * d).d < 0.25) continue;
        [x, z] = [q.x + sin(a) * d, q.z + cos(a) * d];
        break;
      }
      s.list.push(this.one(q.kind, x, z, { s, yaw: s.way + R(-1, 1) * (1 - D.even) }));
    }
    return s;
  }
  one(kind, x, z, o = {}) {
    const c = this.deep(x, z);
    return { kind, x, z, y: c.y - c.d * 0.5, level: c.y, long: of(KINDS[kind].long), yaw: R(0, 6.28), v: 0, beat: R(0, 6), stroke: 0.2, bend: 0, pitch: 0, roll: 0, seed: random(), fear: 0, late: 0, up: 0, side: random() < 0.5 ? -1 : 1, ...o }; // prettier-ignore
  }
  // Something frightens whatever is within r of there: a stone, a paw, a bird's beak.
  scare(x, z, r = 2.5) {
    this.frights.push({ x, z, r });
  }
  // Those within r, the nearest first; and one of them taken out of the water: what comes back is drawn wherever it is put (x, y, z, yaw, pitch, roll) until drop().
  near(x, z, r, kind) {
    const l = [];
    for (const s of this.schools.values())
      for (const b of s.list) if ((!kind || b.kind === kind) && hypot(b.x - x, b.z - z) < r) l.push(b);
    for (const b of this.also) if ((!kind || b.kind === kind) && !b.air && hypot(b.x - x, b.z - z) < r) l.push(b);
    return l.sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z));
  }
  take(b) {
    const { s } = b;
    if (s) {
      s.list = s.list.filter(o => o !== b);
      this.gone.set(s.id, (this.gone.get(s.id) ?? 0) + 1);
    }
    b.taken = true;
    const h = { kind: b.kind, x: b.x, y: b.y, z: b.z, yaw: b.yaw, long: b.long, seed: b.seed, pitch: 0, roll: 0, beat: 0, stroke: 0.9, bend: 0, fresh: 1 }; // prettier-ignore
    this.held.push(h);
    return h;
  }
  drop(h) {
    this.held = this.held.filter(o => o !== h);
  }
  // The nearest shoal to a place: { x, z, kind, n }.
  nearest(x, z) {
    let best = null;
    for (const s of this.schools.values()) {
      if (!s.list.length) continue;
      const b = s.list[0],
        d = hypot(b.x - x, b.z - z);
      if (!best || d < best.d) best = { d, x: b.x, z: b.z, kind: s.kind, n: s.list.length };
    }
    return best;
  }
  hide() {
    this.fish.draw([]);
  }
  // who: the walker { x, z }, how fast it goes. others: whatever else fish fear, [{ x, z, r }].
  update(dt, who, speed = 0, others = []) {
    dt = cap(dt, 1e-4, 0.1);
    this.t += dt;
    if ((this.look -= dt) < 0) {
      this.look = 0.8;
      const seen = new Set();
      let left = this.most;
      for (const q of this.water.schools(who.x, who.z, this.reach)) {
        if (left <= 0) break;
        seen.add(q.id);
        const s = this.schools.get(q.id);
        if (s) Object.assign(s, { x: q.x, z: q.z });
        else this.schools.set(q.id, this.#make(q));
        left -= this.schools.get(q.id).list.length;
      }
      for (const [k, s] of this.schools)
        if (!seen.has(k) && !s.list.some(b => hypot(b.x - who.x, b.z - who.z) < this.reach)) this.schools.delete(k); // prettier-ignore
      this.hunters = [...this.schools.values()].filter(s => s.D.hunts).flatMap(s => s.list);
    }
    for (const s of this.schools.values()) this.#school(s, dt, who, speed, others);
    this.frights.length = 0;
    for (const h of this.held) if (h.fresh > 0) ((h.fresh -= dt / 9), (h.beat += dt * 22), (h.stroke = max(0, h.fresh)), (h.bend = 0.6 * h.fresh * sin(h.beat * 0.23))); // prettier-ignore
    const l = [...this.held, ...this.also];
    for (const s of this.schools.values()) l.push(...s.list);
    this.fish.draw(l);
  }
  #school(s, dt, who, speed, others) {
    const { D, list } = s,
      dark = this.dark(),
      n = list.length;
    if (!n) return;
    // where they are bound for: here and there about their home, feeding for a while and then on, all together
    if ((s.wait -= dt) < 0) {
      s.going = !s.going && random() < 0.45 + 0.4 * D.even;
      s.wait = s.going ? R(4, 9) : R(8, 30);
      for (let k = 0; k < 6; k++) {
        const a = R(0, 6.28),
          d = s.r * sqrt(random()),
          [x, z] = [s.x + sin(a) * d, s.z + cos(a) * d];
        if (this.deep(x, z).d < 0.4) continue;
        [s.gx, s.gz] = [x, z];
        break;
      }
    }
    s.tense = max(0, s.tense - dt / 14);
    const want = max(s.going ? 0.55 : 0, s.tense);
    s.tight = (s.tight ?? 0) + (want - (s.tight ?? 0)) * (1 - exp(-dt * 1.5));
    const even = D.even + (1 - D.even) * (1 - D.own) * s.tight,
      hunter = D.hunts ? null : this.hunters?.find(p => p.long > list[0].long * 1.8 && hypot(p.x - list[0].x, p.z - list[0].z) < 7); // prettier-ignore
    // now and then a few of them go to look at the pike that lies there
    if (hunter && !s.scouts && hunter.v < 0.4 && random() < dt * 0.12 * D.dares) s.scouts = { t: R(4, 8), of: hunter, l: [...list].sort((a, b) => hypot(a.x - hunter.x, a.z - hunter.z) - hypot(b.x - hunter.x, b.z - hunter.z)).slice(0, ceil(3 * random())) }; // prettier-ignore
    if (s.scouts && ((s.scouts.t -= dt) < 0 || s.tense > 0.6)) s.scouts = null;
    for (const b of list) {
      const long = b.long,
        gap = D.gap * long * (1 - 0.4 * s.tight),
        { flow } = s;
      // the seven nearest and nobody else, as with birds (kin.js); in a small shoal that is all of them
      let ax = 0, az = 0, cx = 0, cz = 0, px = 0, pz = 0, m = 0, heard = 0; // prettier-ignore
      const reach = (5 * gap) ** 2;
      for (let i = 0; i < n; i++) {
        const o = list[i];
        if (o === b) continue;
        const X = o.x - b.x,
          Z = o.z - b.z,
          q = X * X + Z * Z;
        if (q > reach) continue;
        m++;
        ax -= sin(o.yaw);
        az -= cos(o.yaw);
        cx += X;
        cz += Z;
        if (o.fear > 0.35 && o.fear > heard) heard = o.fear;
        if (q < gap * gap) {
          const d = sqrt(q) || 1e-3,
            w = (gap - d) / (d * gap);
          px -= X * w;
          pz -= Z * w;
        }
      }
      let x = (s.gx - b.x) * 0.22 * (s.going ? 1.6 : 0.6),
        z = (s.gz - b.z) * 0.22 * (s.going ? 1.6 : 0.6);
      const home = hypot(x, z);
      if (home > 1) ((x /= home), (z /= home));
      if (m) {
        const k = (1 - D.own) / m;
        x += (ax * even * 1.7 + (cx / gap) * 0.3) * k;
        z += (az * even * 1.7 + (cz / gap) * 0.3) * k;
      } else if (n > 1 && D.own < 0.5) {
        // it has lost the others
        x += (list[0].x - b.x) * 0.6;
        z += (list[0].z - b.z) * 0.6;
      }
      x += px * 2.6;
      z += pz * 2.6;
      let v = D.pace * long * (0.55 + 0.9 * b.seed) * (s.going ? 1.7 : 1) * (1 - 0.6 * dark),
        quick = 2.4;
      // at ease each looks for food where it likes
      const idle = (1 - s.tight) * (1 - 0.5 * D.even);
      x += idle * 0.8 * sin(this.t * (0.3 + 0.3 * b.seed) + b.seed * 90);
      z += idle * 0.8 * cos(this.t * (0.26 + 0.3 * b.seed) + b.seed * 57);
      if (flow && !s.going && D.holds > b.seed * 0.9) {
        const f = hypot(flow.x, flow.z) || 1;
        x = x * 0.25 - (flow.x / f) * 1.4;
        z = z * 0.25 - (flow.z / f) * 1.4;
        v = 0.02 + home * 0.3 * long; // the stroke only holds its place
        b.stroke = max(b.stroke, 0.3);
      }
      if (s.scouts?.l.includes(b)) {
        const p = s.scouts.of,
          d = hypot(p.x - b.x, p.z - b.z) || 1,
          k = d > 5 * long + 0.5 && s.scouts.t > 2 ? 1 : -1;
        x = ((p.x - b.x) / d) * k * 2;
        z = ((p.z - b.z) / d) * k * 2;
        v = D.pace * long * 1.4;
      }
      // hunting: it lies still, comes slowly nearer, and then goes
      if (D.hunts) [x, z, v, quick] = this.#hunt(b, D, dt, x, z, v, quick);
      // fright: away from whoever it is, but to one side of it, so that a shoal parts and closes behind; the others take it from those next to them
      const f = this.#fear(b, D, who, speed, others);
      if (f) {
        if (b.fear < 0.5) ((b.flee = wrap(atan2(b.x - f.x, b.z - f.z) + b.side * R(0.2, 1.1) * (1 - D.own * 0.7))), (s.tense = 1), (s.from = { x: f.x, z: f.z })); // prettier-ignore
        b.fear = 1;
      } else if (heard > 0.5 && b.fear < 0.3 && random() < dt * 34 * D.rash) {
        b.fear = heard * 0.98;
const X = b.x - (s.from?.x ?? b.x),
          Z = b.z - (s.from?.z ?? b.z),
          d = hypot(X, Z) + 0.2;
        b.flee = atan2(X / d + ax * 0.06 - 0.2 * sin(b.yaw), Z / d + az * 0.06 - 0.2 * cos(b.yaw)) + R(-0.35, 0.35); // apart, from where it came
        s.tense = 1;
      }
      if (b.fear > 0) {
        b.fear = max(0, b.fear - dt / (0.5 + 0.5 * b.seed));
        if (b.fear > 0.25) {
          const k = 3 * b.fear;
          x = x * 0.3 + sin(b.flee) * k;
          z = z * 0.3 + cos(b.flee) * k;
          v = D.dart * long * (0.35 + 0.65 * b.fear);
          quick = 13;
        }
      }
      // the bank: whichever way it is deeper
      const least = min(0.6, 0.16 + long * 0.35),
        ah = max(0.5, v * 0.35);
      if (this.deep(b.x - sin(b.yaw) * ah, b.z - cos(b.yaw) * ah).d < least) {
        const l = this.deep(b.x - sin(b.yaw + 1) * ah, b.z - cos(b.yaw + 1) * ah).d,
          r = this.deep(b.x - sin(b.yaw - 1) * ah, b.z - cos(b.yaw - 1) * ah).d,
          a = b.yaw + (l > r ? 1.6 : -1.6);
        x = -sin(a) * 3;
        z = -cos(a) * 3;
        quick = max(quick, 6);
        if (b.fear) b.flee = a + PI;
      }
      swim(b, x, z, v, quick, dt, b.fear > 0.25 ? 0 : D.coast);
      const X = b.x - sin(b.yaw) * b.v * dt,
        Z = b.z - cos(b.yaw) * b.v * dt,
        c = this.deep(X, Z);
      if (c.d > 0.12) ((b.x = X), (b.z = Z)); // prettier-ignore
      else ((b.yaw += dt * 5 * b.side), (b.v *= 0.8)); // prettier-ignore
      // up and down: each keeps its own height, goes up to feed, and down when frightened
      const { y, d } = this.deep(b.x, b.z);
      if (!b.up && D.rises && random() < (dt * D.rises * (1 - s.tense)) / (3600 / 12)) b.up = 1; // each of a dozen, `rises` times in an hour
      if (b.up > 0) b.up = max(0, b.up - dt / 2.2);
      const lies = cap(D.deep + (b.seed - 0.5) * 0.5 + 0.35 * s.tense * (1 - D.deep) + 0.2 * dark, 0.08, 0.93),
        down = b.up > 0 ? 0.03 : max(long * 0.28, lies * d),
        to = y - min(down, max(0.05, d - long * 0.16)),
        was = b.y;
      b.y += (to - b.y) * (1 - exp(-dt * (b.up > 0 ? 2.6 : 0.9)));
      if (b.up > 0 && b.up < 0.45 && !b.rose) {
        b.rose = true;
        this.ring(b.x, b.z, 0.3 + long);
      } else if (!b.up) b.rose = false;
      b.level = y;
      b.pitch += (cap((b.y - was) / (dt * max(0.25, b.v)), -0.7, 0.7) - b.pitch) * (1 - exp(-dt * 4));
      b.roll += (b.bend * 0.35 + (D.look[6] > 0.5 ? 0.5 * max(0, sin(this.t * 0.7 + b.seed * 80) - 0.93) * 10 : 0) - b.roll) * (1 - exp(-dt * 6)); // prettier-ignore
    }
  }
  #hunt(b, D, dt, x, z, v, quick) {
    b.rest = (b.rest ?? R(2, 20)) - dt;
    if (b.strike > 0) {
      b.strike -= dt;
      return [-sin(b.aim) * 3, -cos(b.aim) * 3, D.dart * b.long, 12];
    }
    if (b.rest > 0) return [x, z, v, quick];
    let prey = null,
      best = D.hunts;
    for (const s of this.schools.values())
      if (s.list[0]?.long < b.long * 0.6)
        for (const o of s.list) {
          const d = hypot(o.x - b.x, o.z - b.z);
          if (d < best) ((best = d), (prey = o)); // prettier-ignore
        }
    if (!prey) {
      b.rest = R(3, 9);
      return [x, z, v, quick];
    }
    const way = atan2(b.x - prey.x, b.z - prey.z);
    if (best < b.long * 1.6 + 0.4 || random() < dt * 0.05) {
      b.aim = way;
      b.strike = 0.35 + 0.25 * best;
      b.rest = R(14, 50);
      b.now = 0.8;
      this.frights.push({ x: prey.x, z: prey.z, r: 1.1 });
      if (b.level - b.y < 0.7) this.ring(prey.x, prey.z, 0.9);
    }
    return [-sin(way) * 2, -cos(way) * 2, b.long * 0.3, 1.5];
  }
  #fear(b, D, who, speed, others) {
    const d = hypot(b.x - who.x, b.z - who.z);
    if (d < D.shy * (speed > 3 ? 1.3 : speed > 0.4 ? 1 : 0.35)) return who;
    for (const o of others) if (hypot(b.x - o.x, b.z - o.z) < (o.r ?? D.shy)) return o;
    for (const o of this.frights) if (hypot(b.x - o.x, b.z - o.z) < o.r) return o;
    if (this.hunters)
      for (const p of this.hunters)
        if (p !== b && p.long > b.long * 1.5 && (p.strike > 0 || p.v > 1.2) && hypot(b.x - p.x, b.z - p.z) < 0.8 + p.long) return p; // prettier-ignore
    return null;
  }
}

// Butterflies near the walker, and what their few weeks are about. A male either keeps a patch of sun (`holds`) and rises at every other that comes, the two of them
// circling each other upwards until one gives in, nearly always the stranger; or he goes up and down looking (`roams`). A female he finds is followed, he dances round her in the way of his
// kind, and most say no by sitting with her wings spread. If not they sit tail to tail for a long while, and afterwards she goes from leaf to leaf, low down, tries each with her feet and leaves one egg.
// It is all in KINDS as dials; there is no line below for any one of them.
// Territories: https://pmc.ncbi.nlm.nih.gov/articles/PMC1914333/ ; kinds and months: https://www.forestryengland.uk/woodland-butterfly-guide
import * as THREE from 'base/vendor/three.module.min.js';
import { wingV, wingF } from './glsl-insects.js';

// broods: when in the year (0..1 from spring) there are most of them, and for how long; wood: 0 open meadow .. 1 under trees; holds: how many males keep a place; rival: seconds
// such a round lasts; dance: 'spiral' both upwards, 'loop' he round her as she flies on, 'hover' over her where she sits; yes: how often she is willing; pace: metres a second;
// high: how far up it goes; sips: how often it stops at a flower; size: half as wide as it is, in metres, as in life; eye, dull: marks on the wing, and how grey it is underneath.
export const KINDS = {
  orangetip: { a: [0.55, 0.53, 0.44], b: [0.55, 0.2, 0.02], hers: [0.12, 0.11, 0.1], broods: [[0.14, 0.12]], wood: 0.4, holds: 0, rival: 3, dance: 'hover', yes: 0.3, pace: 1.7, high: 1.0, sips: 0.35, size: 0.026, dull: 0.5 },
  brimstone: { a: [0.5, 0.47, 0.1], b: [0.46, 0.44, 0.12], hers: [0.42, 0.44, 0.3], broods: [[0.08, 0.14], [0.42, 0.14]], wood: 0.45, holds: 0, rival: 4, dance: 'spiral', yes: 0.35, pace: 2.1, high: 1.6, sips: 0.4, size: 0.031, dull: 0.1 },
  speckled: { a: [0.11, 0.07, 0.035], b: [0.36, 0.3, 0.17], broods: [[0.16, 0.1], [0.4, 0.1], [0.58, 0.1]], wood: 0.85, holds: 0.75, rival: 22, dance: 'hover', yes: 0.4, pace: 1.4, high: 1.5, sips: 0.12, size: 0.024, eye: 0.5, dull: 0.6 },
  fritillary: { a: [0.4, 0.17, 0.03], b: [0.07, 0.035, 0.015], hers: [0.12, 0.1, 0.03], broods: [[0.4, 0.13]], wood: 0.6, holds: 0.1, rival: 5, dance: 'loop', yes: 0.45, pace: 2.6, high: 1.9, sips: 0.45, size: 0.034, dull: 0.4 },
  blue: { a: [0.10, 0.17, 0.52], b: [0.45, 0.47, 0.52], hers: [0.13, 0.08, 0.05], broods: [[0.24, 0.1], [0.48, 0.12]], wood: 0.05, holds: 0.5, rival: 6, dance: 'hover', yes: 0.4, pace: 1.5, high: 0.5, sips: 0.5, size: 0.02, dull: 0.7 },
  peacock: { a: [0.36, 0.07, 0.03], b: [0.10, 0.05, 0.05], broods: [[0.08, 0.1], [0.46, 0.13]], wood: 0.3, holds: 0.6, rival: 12, dance: 'loop', yes: 0.3, pace: 2.3, high: 1.4, sips: 0.6, size: 0.032, eye: 1, dull: 0.95 },
}; // prettier-ignore
// How many of a kind there are at a time of year, 0..1: none, then more every day, and gone again when they have laid their eggs.
export const about = (k, year) =>
  Math.min(
    1,
    k.broods.reduce((s, [at, wide]) => s + Math.max(0, 1 - ((year - at) / wide) ** 2), 0),
  );

const PINS = 36, // so many more can be drawn in cases
  R = (a, b) => a + Math.random() * (b - a),
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  { sin, cos } = Math;
function wings() {
  const P = [],
    N = [],
    C = [],
    I = [],
    dot = (x, y, z, n, c) => (P.push(x, y, z), N.push(...n), C.push(...c), P.length / 3 - 1);
  for (const e of [-1, 1]) {
    const q = [[0, 0.25], [0.95, 0.75], [1.05, 0.25], [0.55, -0.05], [0.7, -0.6], [0.15, -0.65], [0, -0.3]].map(([x, z]) => dot(x * e, 0, z, [0, 1, 0], [x, e, z, 0])); // prettier-ignore
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3], [0, 3, 6], [3, 4, 5], [3, 5, 6]]) I.push(q[a], q[b], q[c]); // prettier-ignore
  }
  // and a thin body between them
  const r = [[0.02, 0.5], [0.075, 0.3], [0.06, 0], [0.02, -0.6]].map(([w, z]) => [0, 1, 2].map(i => dot(cos(i * 2.094 + 0.5) * w, sin(i * 2.094 + 0.5) * w, z, [cos(i * 2.094 + 0.5), sin(i * 2.094 + 0.5), 0], [0, 0, z, 1]))); // prettier-ignore
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const k = (i + 1) % 3; I.push(r[j][i], r[j][k], r[j + 1][i], r[j][k], r[j + 1][k], r[j + 1][i]); } // prettier-ignore
  return { P, N, C, I };
}
export class Butterflies {
  // land: { h(x, z), warm(): 0..1, year(): 0..1, place(x, z): null where none may be, or how far it is under trees, 0..1 }
  constructor(stage, land, { many = 14, mesh = true } = {}) {
    // pins: those in a case, [{ kind, her, odd, x, y, z, way, up, size }], for whoever has one (hinterland/js/cabinet.js)
    Object.assign(this, { stage, land, many, list: [], pins: [], wait: 0, t: 0, scare: 1.5 });
    if (!mesh) return;
    const s = wings(),
      g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(s.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(s.N, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(s.C, 4));
    g.setIndex(s.I);
    for (const k of ['aAt', 'aHow', 'aTint', 'aEdge']) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array((many + PINS) * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, a);
    }
    this.mesh = new THREE.Mesh(g, stage.mat(wingV, wingF, {}, { side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 2;
    stage.scene.add(this.mesh);
  }
  hide() {
    if (this.mesh) this.mesh.visible = false;
  }
  add(kind, x, z, o = {}) {
    const k = KINDS[kind],
      her = o.her ?? Math.random() < 0.45,
      f = { kind, k, her, x, z, y: this.land.h(x, z) + 0.8, hx: x, hz: z, keeps: !her && Math.random() < k.holds, does: 'roams', t: 0, for: 0, way: R(0, 6.28), up: 0, sits: 0, v: 0, luck: R(0, 60), size: k.size * R(0.9, 1.15), calm: R(4, 14), odd: Math.random() < 0.003, ...o }; // prettier-ignore
    this.list.push(f);
    return f;
  }
  #new(who) {
    const { land } = this,
      a = R(0, 6.28),
      d = R(4, 21),
      x = who.x + sin(a) * d,
      z = who.z + cos(a) * d,
      wood = land.place(x, z);
    if (wood == null) return;
    const year = land.year(),
      l = Object.entries(KINDS).map(([n, k]) => [
        n,
        about(k, year) * Math.max(0.04, 1 - 1.6 * Math.abs(k.wood - wood)),
      ]),
      all = l.reduce((s, [, w]) => s + w, 0);
    if (all < 0.05) return;
    let u = Math.random() * Math.max(all, 0.7); // few kinds about means few of them
    for (const [n, w] of l) if ((u -= w) < 0) { this.add(n, x, z); break; } // prettier-ignore
  }
  // Off to a place: { x, z, up: over the ground }, and what then.
  #go(f, x, z, up, does = 'roams') {
    Object.assign(f, { tx: x, tz: z, tup: up, does, sits: 0, t: 0 });
  }
  #next(f) {
    const { k } = f,
      u = Math.random();
    if (f.eggs > 0) {
      // from leaf to leaf, all of them low
      f.eggs--;
      f.then = { does: 'lays', for: R(1.1, 2.2), sits: 1 };
      return this.#go(f, f.x + R(-1.3, 1.3), f.z + R(-1.3, 1.3), R(0.12, 0.35));
    }
    if (f.keeps && u < 0.55) {
      f.then = { does: 'rests', for: R(6, 22), sits: 2 };
      return this.#go(f, f.hx, f.hz, 0.5 * k.high);
    }
    if (u < k.sips) f.then = { does: 'rests', for: R(3, 9), sits: Math.random() < 0.5 ? 1 : 2 };
    else f.then = null;
    const far = f.keeps ? 2.5 : 6,
      [x, z] = [f.hx + R(-far, far), f.hz + R(-far, far)];
    this.#go(f, x, z, f.then ? R(0.2, 0.45) : k.high * R(0.4, 1.2));
    if (!f.keeps && Math.random() < 0.3) Object.assign(f, { hx: f.hx + R(-3, 3), hz: f.hz + R(-3, 3) });
  }
  // Two of a kind come near each other.
  #meet(f) {
    for (const o of this.list) {
      if (o === f || o.kind !== f.kind || o.calm > 0 || D(o, f) > 3.4 || Math.abs(o.y - f.y) > 2) continue;
      if (o.does !== 'roams' && o.does !== 'rests') continue;
      if (!o.her) {
        // the one whose place it is wins
        const mine = f.keeps && !(o.keeps && D(o, { x: o.hx, z: o.hz }) < D(f, { x: f.hx, z: f.hz })),
          secs = f.k.rival * R(0.5, 1.4) * (f.keeps || o.keeps ? 1 : 0.4),
          pair = { x: (f.x + o.x) / 2, z: (f.z + o.z) / 2, y: (f.y + o.y) / 2, turn: 0 };
        Object.assign(f, { does: 'rival', with: o, pair, side: 0, t: 0, for: secs, wins: mine, sits: 0 });
        Object.assign(o, {
          does: 'rival',
          with: f,
          pair,
          side: 3.1416,
          t: 0,
          for: secs,
          wins: !mine,
          sits: 0,
        });
        return;
      }
      if (o.had) continue; // once is enough for her
      Object.assign(f, { does: 'courts', with: o, t: 0, for: R(7, 13), sits: 0, turn: 0 });
      Object.assign(o, {
        does: 'courted',
        with: f,
        t: 0,
        for: f.for,
        sits: f.k.dance === 'hover' ? 2 : 0,
        up0: o.y,
      });
      if (f.k.dance === 'hover') o.y = Math.max(this.land.h(o.x, o.z) + 0.25, o.y - 0.4);
      return;
    }
  }
  #free(f, calm = R(8, 20)) {
    Object.assign(f, { with: null, pair: null, calm, sits: 0 });
    this.#next(f);
  }
  #one(f, who, dt) {
    const { land } = this,
      { k } = f,
      o = f.with;
    f.t += dt;
    f.calm -= dt;
    if (o && !this.list.includes(o)) this.#free(f);
    const near = D(f, who);
    if (f.sits && near < this.scare && f.does !== 'pair') this.#free(f, 6); // up again before anybody can touch it
    switch (f.does) {
      case 'rests':
      case 'lays':
        if (f.t > f.for) this.#next(f);
        else if (f.keeps && f.calm <= 0) this.#meet(f);
        return;
      case 'rival': {
        // round each other and up, tighter and faster
        const p = f.pair;
        if (f.side === 0) {
          p.turn += dt * (7 + 3 * sin(f.t * 1.3));
          p.y += dt * (f.t < f.for * 0.75 ? 0.32 : -0.1);
          p.x += dt * 0.35 * sin(f.t * 0.6 + f.luck);
          p.z += dt * 0.35 * cos(f.t * 0.5 + f.luck);
        }
        const r = 0.16 + 0.1 * sin(f.t * 2.1 + f.luck * 0),
          a = p.turn + f.side,
          e = Math.min(1, dt * 14);
        f.x += (p.x + sin(a) * r - f.x) * e;
        f.z += (p.z + cos(a) * r - f.z) * e;
        f.y += (p.y + 0.05 * sin(a * 2) - f.y) * e;
        f.way = a + 1.5708;
        f.up = 0.35;
        if (f.t > f.for) {
          const won = f.wins;
          this.#free(f, won ? 5 : 16);
          if (won)
            ((f.then = { does: 'rests', for: R(8, 20), sits: 2 }), this.#go(f, f.hx, f.hz, 0.5 * k.high));
          else {
            // away, and he does not come back
            const a = R(0, 6.28);
            Object.assign(f, { hx: f.x + sin(a) * 14, hz: f.z + cos(a) * 14, keeps: false, then: null });
            this.#go(f, f.hx, f.hz, k.high * 1.3);
          }
        }
        return;
      }
      case 'courted': {
        if (k.dance !== 'hover') {
          // she flies on, straight for once, or up with him
          f.way += dt * 0.35 * sin(f.t * 0.8 + f.luck);
          const v = k.dance === 'loop' ? k.pace * 0.75 : 0.5;
          f.x += sin(f.way) * v * dt;
          f.z += cos(f.way) * v * dt;
          const g = land.h(f.x, f.z);
          f.y += (k.dance === 'loop' ? g + k.high - f.y : 0.55 * (f.t < f.for * 0.6 ? 1 : -1)) * dt;
          f.y = Math.max(f.y, g + 0.3);
        }
        return; // he decides when it is over
      }
      case 'courts': {
        const a = f.t * (k.dance === 'loop' ? 5.2 : k.dance === 'spiral' ? 6.5 : 3.4),
          p =
            k.dance === 'loop'
              ? {
                  x: o.x + sin(o.way) * cos(a) * 0.42,
                  y: o.y + sin(a) * 0.34,
                  z: o.z + cos(o.way) * cos(a) * 0.42,
                } // under her, up before her, and back over her
              : k.dance === 'spiral'
                ? { x: o.x + sin(a) * 0.24, y: o.y - 0.06, z: o.z + cos(a) * 0.24 }
                : { x: o.x + sin(a) * 0.2, y: o.y + 0.17 + 0.06 * sin(f.t * 9), z: o.z + cos(a) * 0.2 },
          e = Math.min(1, dt * (f.t < 1 ? 5 : 13));
        f.way = k.dance === 'loop' ? o.way : Math.atan2(o.x - f.x, o.z - f.z);
        f.x += (p.x - f.x) * e;
        f.y += (p.y - f.y) * e;
        f.z += (p.z - f.z) * e;
        f.up = k.dance === 'loop' ? 0.5 * cos(a) : 0.1;
        if (f.t > f.for) {
          if (Math.random() < k.yes) {
            const secs = R(45, 110),
              x = o.x,
              z = o.z,
              y = land.h(x, z) + R(0.25, 0.5),
              way = o.way,
              s = f.size * 0.62;
            // tail to tail, each looking away from the other
            Object.assign(o, { does: 'pair', t: 0, for: secs, sits: 1, x: x + sin(way) * s, z: z + cos(way) * s, y, up: 0, had: true }); // prettier-ignore
            Object.assign(f, { does: 'pair', t: 0, for: secs, sits: 1, x: x - sin(way) * s, z: z - cos(way) * s, y, way: way + 3.1416, up: 0 }); // prettier-ignore
          } else {
            this.#free(o, 25);
            this.#free(f, 12);
          }
        }
        return;
      }
      case 'pair':
        if (f.t > f.for) {
          if (f.her) f.eggs = 5 + Math.floor(R(0, 6));
          this.#free(f, 40);
        }
        return;
    }
    if (f.tx == null) this.#next(f);
    const dx = f.tx - f.x,
      dz = f.tz - f.z,
      d = Math.hypot(dx, dz),
      g = land.h(f.x, f.z) + f.tup;
    if (d < 0.14 && Math.abs(g - f.y) < 0.12) {
      if (f.then) Object.assign(f, f.then, { t: 0, then: null, v: 0, up: f.then.does === 'lays' ? -0.4 : 0 });
      else this.#next(f);
      return;
    }
    if (f.calm <= 0 && !f.her) this.#meet(f);
    if (f.does !== 'roams') return;
    // never straight: it tumbles along, less so in the last half metre
    const loose = Math.min(1, d / 0.7);
    f.way =
      Math.atan2(dx, dz) + loose * (0.8 * sin(this.t * 4.6 + f.luck) + 0.5 * sin(this.t * 7.9 + f.luck * 2));
    f.v += (Math.min(k.pace, 0.35 + d * 1.4) - f.v) * Math.min(1, dt * 3);
    f.x += sin(f.way) * f.v * dt;
    f.z += cos(f.way) * f.v * dt;
    f.y += (g - f.y) * Math.min(1, dt * 2.4) + sin(this.t * 9 + f.luck * 3) * 0.4 * loose * dt;
    f.y = Math.max(f.y, land.h(f.x, f.z) + 0.05);
    f.up = 0.25 * loose;
  }
  // The nearest that are doing something, for a film: what is 'rival', 'courts', 'pair', 'lays' or nothing for any.
  nearest(what, x, z) {
    const l = this.list.filter(f => !what || f.does === what).sort((a, b) => D(a, { x, z }) - D(b, { x, z }));
    return l[0] ? { x: l[0].x, y: l[0].y, z: l[0].z, kind: l[0].kind, does: l[0].does } : null;
  }
  // For whoever has a net: those near a place, and one of them is caught.
  within(x, z, r) {
    return this.list.filter(f => D(f, { x, z }) < r);
  }
  lift(f) {
    const n = this.list.length;
    this.list = this.list.filter(o => o !== f);
    return this.list.length < n;
  }
  // speed: how fast whoever it is goes; soft: creeping, and what sits lets them come nearer.
  update(dt, who, speed = 0, soft = false) {
    this.scare = soft ? 1.1 : Math.min(2.6, 1.5 + 0.28 * speed);
    const { land, list } = this,
      warm = land.warm();
    this.t += dt;
    if ((this.wait -= dt) < 0) {
      this.wait = 0.35;
      this.list = warm < 0.3 ? [] : list.filter(f => D(f, who) < 30);
      if (warm >= 0.3 && this.list.length < this.many * Math.min(1, warm * 1.4)) this.#new(who);
    }
    for (const f of this.list) this.#one(f, who, dt);
    if (this.mesh) this.#draw();
  }
  #draw() {
    const { eye } = this.stage,
      a = this.mesh.geometry.attributes,
      all = [...this.list.slice(0, this.many), ...this.pins.slice(0, PINS)],
      n = all.length;
    for (let i = 0; i < n; i++) {
      const f = all[i],
        k = f.k ?? KINDS[f.kind];
      a.aAt.setXYZW(i, f.x - eye.x, f.y - eye.y, f.z - eye.z, f.size);
      a.aHow.setXYZW(i, f.way, f.sits + (f.odd ? 0.25 : 0), f.luck, f.up);
      a.aTint.setXYZW(i, ...k.a, k.eye ?? 0);
      a.aEdge.setXYZW(i, ...((f.her && k.hers) || k.b), k.dull);
    }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) for (const q of ['aAt', 'aHow', 'aTint', 'aEdge']) a[q].needsUpdate = true;
  }
}

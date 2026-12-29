// The ground, the light, somebody to see the size by, and the things put on it. Everything is drawn as the game draws it.
import * as THREE from 'base/vendor/three.module.min.js';
import { Stage } from 'base/stage.js';
import { sandV } from 'base/glsl.js';
import { turfF } from 'base/glsl-green.js';
import { greenery } from 'base/plants.js';
import { Moves } from 'base/moves.js';
import { Homes } from 'base/homes.js';
import { Doer } from 'base/doer.js';
import { Mason } from 'base/blocks.js';
import { noise } from 'base/random.js';
import { rock, put } from 'base/goods.js';
import { crooked } from 'base/handmade.js';
import { STONE, DAUB, WOOD, STRAW } from 'base/stuff.js';
import { Measured } from './judge.js';
import { drawThing } from './draw.js';

export class Scene {
  constructor(canvas) {
    const out = { h: 0, rock: 0, hue: 0.5 },
      sample = (x, z) => {
        out.rock = 0.02;
        out.hue = 0.18 + 0.2 * noise(x / 7, z / 7, 4);
        const far = Math.max(0, Math.hypot(x, z) - 16);
        return (out.h =
          0.02 * noise(x / 3, z / 3, 5) * Math.min(1, far) +
          far * 0.02 * (1 + noise(x / 40, z / 40, 6)) * Math.min(1, far / 10) * 2);
      };
    this.stage = new Stage(canvas, {
      sample,
      out,
      moss: 'mixed',
      wind: [0.45, 0.89],
      land: { v: sandV, f: turfF },
      tall: 400,
      dust: [0.5, 0.55, 0.58],
      haze: 0.007,
      gain: 1.8,
      uniforms: greenery({ snow: 1e5 }),
    });
    this.stage.moves = new Moves();
    this.sample = sample;
    this.homes = new Homes(this.stage, { homes: [], road: () => 99, sample, dry: () => 1 });
    this.homes.U.uFolk.value[14].set(0x6a563c); // raw hide
    this.man = new Doer(this.stage, {
      mat: this.homes.mat,
      look: { tunic: [0.09, 0.11, 0.07], beard: 'stubble' },
      id: 2,
    });
    this.at = new Map();
    this.look = { x: 0, y: 0.7, z: 0, yaw: 0.6, up: 0.25, far: 4.5 };
    this.T = 0.36;
    this.stage.settle(0);
  }
  ground(sandy) {
    if (this.sandy === sandy) return;
    this.sandy = sandy;
    this.stage.settle(0);
  }
  mesh(key, draw, at = {}) {
    this.drop(key);
    const b = new Mason(0.4);
    draw(b);
    const m = new THREE.Mesh(b.geometry(), this.homes.mat),
      d = { x: 0, y: 0, z: 0, ...at };
    m.rotation.y = at.yaw ?? 0;
    m.castShadow = m.receiveShadow = true;
    const e = this.stage.put(m, d);
    this.at.set(key, { m, d, e, tris: b.p.length / 9 });
    return this.at.get(key);
  }
  drop(key) {
    const o = this.at.get(key);
    if (!o) return;
    this.stage.take(o.e);
    o.m.geometry.dispose();
    this.at.delete(key);
  }
  clear() {
    for (const k of [...this.at.keys()]) this.drop(k);
  }
  thing(key, t, at, seed = 0.5) {
    return this.mesh(key, b => drawThing(b, t, new Measured(t.pieces, t.fixed ?? []), seed), at);
  }
  // The house, the tree and the boulders of a yard.
  yard(y, HOUSE) {
    const { x, z, w, d } = HOUSE,
      h = y.r0 ?? y.seed;
    this.mesh('house', b =>
      crooked(b, { seed: h, years: 0.6, means: 0.3, W: w, D: d, H: 2.2, top: 4 }, b => {
        const f = -d / 2, k = d / 2, e = 0.34; // prettier-ignore
        for (const s of [-1, 1]) {
          b.box(s < 0 ? -w / 2 : 0.55, s < 0 ? -0.55 : w / 2, 0, 0.5, f, f + e, { mat: STONE, course: 0.24 });
          b.box(s < 0 ? -w / 2 : 0.5, s < 0 ? -0.5 : w / 2, 0.45, 2.3, f + 0.04, f + e - 0.05, { mat: DAUB });
          b.box(s * w / 2 - (s > 0 ? e : 0), s * w / 2 + (s > 0 ? 0 : e), 0, 0.5, f, k, { mat: STONE, course: 0.24 });
          b.box(s * w / 2 - (s > 0 ? e - 0.05 : -0.04), s * w / 2 + (s > 0 ? -0.04 : e - 0.05), 0.45, 2.3, f + 0.05, k - 0.05, { mat: DAUB });
          b.block(s * 0.56, 0, f + 0.14, 0.15, 2.3, 0.3, { mat: WOOD });
          for (const q of [w / 2 - 0.08, w / 4 + 0.2]) b.block(s * q, 0.45, f + 0.1, 0.16, 1.85, 0.2, { mat: WOOD });
          // the gable
          b.hex([[s * (w / 2 - 0.05), 2.25, f + 0.06], [s * (w / 2 - 0.25), 2.25, f + 0.06], [s * (w / 2 - 0.25), 2.25, k - 0.06], [s * (w / 2 - 0.05), 2.25, k - 0.06], [s * (w / 2 - 0.05), 3.9, -0.06], [s * (w / 2 - 0.25), 3.9, -0.06], [s * (w / 2 - 0.25), 3.9, 0.06], [s * (w / 2 - 0.05), 3.9, 0.06]], { mat: DAUB });
        }
        b.box(-w / 2, w / 2, 0, 2.3, k - e, k, { mat: DAUB });
        b.box(-0.6, 0.6, 2.02, 2.32, f + 0.02, f + 0.3, { mat: WOOD });
        b.box(-w / 2 - 0.1, w / 2 + 0.1, 2.24, 2.42, f, f + 0.2, { mat: WOOD });
        b.box(-0.5, 0.5, 0, 2.05, f + 0.16, f + 0.22, { mat: WOOD, course: 0.2 });
        // thatch, thick at the eaves
        for (const s of [-1, 1]) {
          const X = w / 2 + 0.35, Z = d / 2 + 0.5, y0 = 2.05, y1 = 4.05; // prettier-ignore
          for (let i = 0; i < 3; i++) {
            const a = i / 3, c = (i + 1) / 3 + 0.04, P = (t, o) => [y0 + (y1 - y0) * t + o, s * Z * (1 - t)]; // prettier-ignore
            const [p, q, u, v] = [P(a, 0), P(c, 0), P(a, 0.3 - i * 0.03), P(Math.min(1, c), 0.24 - i * 0.03)];
            b.hex([[-X, p[0], p[1]], [X, p[0], p[1]], [X, q[0], q[1]], [-X, q[0], q[1]], [-X, u[0], u[1]], [X, u[0], u[1]], [X, v[0], v[1]], [-X, v[0], v[1]]], { mat: 3, course: 0.1 });
          }
        }
        b.box(-w / 2 - 0.36, w / 2 + 0.36, 4.12, 4.36, -0.22, 0.22, { mat: 3, course: 0.2 });
      }), { x, z }); // prettier-ignore
    const s = y.tree.x > 0 ? -1 : 1;
    this.mesh('tree', b => tree(b, s), { x: y.tree.x, z: y.tree.z });
    this.mesh('rocks', b => {
      for (const q of y.rocks)
        rock(put(b, q.x, -0.06, q.z, q.k * 6), q.r * 1.15, 3 + Math.floor(q.k * 40), false);
    });
  }
  // What it is fastened to: a stretch of wall, or a tree's bough.
  beside(kind, back = 0.5) {
    this.drop('beside');
    if (kind === 'wall')
      this.mesh('beside', b => {
        b.block(0, 0, back + 0.24, 4.4, 0.45, 0.5, { mat: STONE, course: 0.24 });
        b.block(0, 0.4, back + 0.22, 4.3, 2.2, 0.36, { mat: DAUB });
        for (const x of [-2.05, -0.75, 0.75, 2.05])
          b.block(x, 0.4, back + 0.2, 0.17, 2.25, 0.38, { mat: WOOD });
        b.block(0, 2.55, back + 0.2, 4.6, 0.2, 0.42, { mat: WOOD });
      });
    if (kind === 'bough')
      this.mesh(
        'beside',
        b => {
          tree(b, 1);
        },
        { x: -1.95 },
      );
  }
  person(at, what = 'stand', dt = 0.03) {
    this.who = at;
    if (at) this.man.update(dt, { x: at.x, y: 0, z: at.z, yaw: at.yaw ?? 0, do: what }, { under: () => 0 });
    else this.man.hide();
  }
  frame(dt, full = false) {
    const { stage, look: l } = this,
      c = Math.cos(l.up),
      e = stage.eye;
    // yaw 0 looks at a thing's front, from -z
    e.x = l.x - Math.sin(l.yaw) * c * l.far;
    e.z = l.z - Math.cos(l.yaw) * c * l.far;
    e.y = Math.max(0.12, l.y + Math.sin(l.up) * l.far);
    e.yaw = l.yaw + Math.PI;
    e.pitch = -l.up;
    const cam = stage.camera ?? stage.cam,
      wide = cam.aspect ?? 1,
      fov = wide < 0.8 ? 44 : 32;
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    stage.U.uTime.value += dt;
    if (this.who) this.person(this.who, 'stand', dt);
    stage.light(this.T, dt || 60);
    stage.draw(0, { full });
  }
}

// An old tree with one long bough, to the side s, and leaves in lumps.
function tree(b, s) {
  const o = { mat: WOOD, course: 0, seed: 0.3 },
    r = (p, q, a, c, n) => b.round([p[0] * s, p[1], p[2]], [q[0] * s, q[1], q[2]], a, c, o, n);
  r([-0.12, -0.3, 0.06], [0, 1.6, 0], 0.3, 0.2, 12);
  r([0, 1.55, 0], [0.62, 2.7, 0], 0.2, 0.12, 11);
  r([0.58, 2.66, 0], [2.3, 2.79, 0], 0.115, 0.075, 9);
  r([2.3, 2.79, 0], [3.7, 3.05, 0.1], 0.075, 0.03, 8);
  r([0, 1.6, 0], [-0.5, 3.5, 0.25], 0.16, 0.08, 9);
  r([-0.5, 3.5, 0.25], [-0.9, 4.8, 0.1], 0.08, 0.03, 7);
  r([-0.3, 2.8, 0.15], [0.4, 4.5, 0.7], 0.07, 0.03, 7);
  r([1.5, 2.73, 0], [1.9, 3.8, -0.5], 0.05, 0.02, 7);
}

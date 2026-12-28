// Dams, lodges and what is carried, all drawn from three shapes many times over: a peeled stick, a log, and a lump of mud.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { WOOD, EARTH, STRAW } from 'base/homes.js';
import { hash } from 'base/random.js';

const MOST = { stick: 7000, log: 900, mud: 1100 };
export class Sticks {
  constructor(stage, mat, flow, dams) {
    Object.assign(this, { stage, flow, dams, at: { x: 0, y: 0, z: 0 } });
    const shape = f => {
      const b = new Mason(0.3);
      f(b);
      return b.geometry();
    };
    const G = {
      stick: shape(b => b.block(0, -0.5, 0, 1, 1, 1, { mat: WOOD, tx: 0.6, tz: 0.6, solid: false })),
      log: shape(b => b.pillar(0, -0.5, 0, 0.5, 0.46, 1, { mat: WOOD, course: 0 })),
      mud: shape(b => b.block(0, -0.5, 0, 1, 1, 1, { mat: EARTH, tx: 0.55, tz: 0.5, solid: false })),
    };
    this.sets = {};
    for (const k in G) {
      const m = (this.sets[k] = new THREE.InstancedMesh(G[k], mat, MOST[k]));
      m.count = 0;
      m.frustumCulled = false;
      m.renderOrder = 1;
      stage.put(m, this.at);
    }
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler(0, 0, 0, 'YXZ');
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this.stale = true;
  }
  // The middle of it, how long and thick, and which way: yaw round, tip from upright.
  #add(kind, x, y, z, long, thick, yaw, tip, wide = thick) {
    const M = this.sets[kind];
    if (M.count >= MOST[kind]) return;
    this.q.setFromEuler(this.e.set(tip, yaw, 0));
    M.setMatrixAt(M.count++, this.m.compose(this.p.set(x, y, z), this.q, this.s.set(wide, long, thick)));
  }
  // Everything that stands is laid out again when something changed; what is carried comes last, every frame.
  update(lodges, carried) {
    const { sets, dams, flow: f } = this,
      many = lodges.reduce((n, l) => n + l.done, 0);
    if (dams.changed.size || this.stale || many !== this.many) {
      for (const k in sets) sets[k].count = 0;
      for (const [c, o] of dams.at) this.#square(c, o);
      for (const l of lodges) this.#lodge(l);
      dams.changed.clear();
      this.many = many;
      this.still = Object.fromEntries(Object.entries(sets).map(([k, m]) => [k, m.count]));
      this.stale = false;
      this.stage.dirty();
    }
    for (const k in sets) sets[k].count = this.still[k];
    for (const o of carried) this.#add('stick', o.x, o.y, o.z, o.long ?? 1.3, 0.05, o.yaw, 1.5708);
    for (const k in sets) sets[k].instanceMatrix.needsUpdate = true;
  }
  #square(c, o) {
    if (o.top < 0.04) return;
    const [x, z] = this.flow.at(c),
      y0 = this.flow.ground[c],
      r = k => hash(c, k, 1401);
    if (o.kind === 'log') {
      // logs laid across, one on another, between stakes
      const n = Math.max(1, Math.round(o.top / 0.24));
      for (let i = 0; i < n; i++) {
        const t = 0.25 + 0.05 * r(i);
        if ((c + i) % 2 === 0 || n - i < 2)
          this.#add('log', x + 0.2 * (r(i + 20) - 0.5), y0 + 0.1 + i * (o.top / n), z + 0.09 * (r(i + 40) - 0.5), 1.75, t, 1.5708 + 0.05 * (r(i + 60) - 0.5), 1.5708); // prettier-ignore
      }
      if (c % 2) for (const s of [-1, 1]) this.#add('stick', x, y0 + o.top / 2 - 0.1, z + s * 0.24, o.top + 0.75, 0.1, r(3), s * 0.06);
      this.#add('mud', x, y0 + o.top * 0.33, z - 0.42, o.top * 0.75, 0.6, 0.2 * r(5), 0, 0.95);
      return;
    }
    // sticks every way, most with their thick end upstream and leaning on the slope below; mud and stones on the pond's side
    const n = Math.min(46, Math.ceil(o.top * 22));
    for (let i = 0; i < n; i++) {
      const h = (i + r(i)) / n,
        out = (1 - h) * (0.55 + 0.5 * o.top),
        along = r(i + 30) < 0.42;
      this.#add(
        'stick',
        x + 0.85 * (r(i + 60) - 0.5),
        y0 + h * o.top + 0.02,
        z + (r(i + 90) - 0.35) * out,
        0.8 + 1.1 * r(i + 120),
        0.035 + 0.055 * r(i + 150) ** 2,
        along ? 1.5708 + 0.9 * (r(i + 180) - 0.5) : 0.9 * (r(i + 180) - 0.5),
        along ? 1.5708 + 0.25 * (r(i + 210) - 0.5) : 1.15 + 0.5 * r(i + 210),
      );
    }
    if (o.top > 0.3) this.#add('mud', x + 0.2 * (r(8) - 0.5), y0 + o.top * 0.4, z - 0.12, o.top * 0.9, 0.9 + 0.3 * r(9), 1.4 * (r(7) - 0.5), 0.2 * (r(6) - 0.5), 1.0);
  }
  #lodge(l) {
    const n = Math.round(240 * l.done),
      R = 2.1,
      H = 1.75;
    if (!n) return;
    // lumps of mud heaped up and turned every way, so that it is a mound and not a box
    for (let i = 0, m = Math.round(26 * l.done); i < m; i++) {
      const a = i * 2.39996 + 1,
        k = 1 - (i + 0.5) / 26,
        w = hash(i, 6, 1402),
        rr = R * 0.82 * Math.sqrt(k),
        high = H * 0.88 * (1 - 0.8 * k * k) * (0.85 + 0.25 * w);
      this.#add('mud', l.x + Math.cos(a) * rr, l.y + high / 2 - 0.15, l.z + Math.sin(a) * rr, high, 0.8 + 0.5 * w, a + w, 0.12 * (w - 0.5), 0.9 + 0.4 * hash(i, 7, 1402)); // prettier-ignore
    }
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996,
        k = Math.sqrt((i + 0.5) / 240),
        w = hash(i, 3, 1402),
        rr = R * (1 - k) + 0.12;
      this.#add('stick', l.x + Math.cos(a) * rr, l.y + H * k * 0.95, l.z + Math.sin(a) * rr, 1 + 1.1 * w, 0.045 + 0.05 * w * w, -a + 1.5708 + 1.1 * (hash(i, 4, 1402) - 0.5), 0.9 + 0.7 * hash(i, 5, 1402)); // prettier-ignore
    }
  }
}

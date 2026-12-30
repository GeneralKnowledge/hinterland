// Houses where the map says people settled. They only stand for the towns: how many live there says how many houses, dry level ground says where, and
// the nearest road which way they look. The towns of the game itself are another matter (base/townplan.js).
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { house, DYES } from 'base/homes.js';
import { homeV, homeF } from 'base/glsl-folk.js';
import { hash } from 'base/random.js';
import { land, sample, out, townsNear, river } from './land.js';

const { hypot, max, min, sqrt, round } = Math,
  SEEN = 1500,
  MOST = 70;
export class Towns {
  constructor(stage) {
    this.stage = stage;
    this.shown = new Map();
    this.job = null;
    const v = (x, y, z) => ({ value: new THREE.Vector3(x, y, z) });
    this.mat = stage.mat(
      homeV,
      homeF,
      {
        uFolk: { value: DYES.map(c => new THREE.Color(c)) },
        uOld: { value: new THREE.Color(0x8c7a5e) },
        uDaub: { value: new THREE.Color(0xaa9a80) },
        uBare: { value: 0 },
        uBounce: v(0.035, 0.035, 0.035),
        uFire: { value: new THREE.Vector4() },
        uHome: { value: 0 },
      },
      { defines: { FOLKS: 16 } },
    );
  }
  // One place after another, { x, z, yaw, w, d, h, y, seed }, from the middle out.
  static lay(p) {
    const l = [],
      many = p.small ? max(1, min(2, round(p.n / 6))) : min(MOST, max(4, round(p.n / 5.5))),
      k = p.id * 13 + 7;
    for (let i = 0; l.length < many && i < 900; i++) {
      const r = (p.small ? 5 : 9) + 3.1 * sqrt(i) * (0.85 + 0.3 * hash(i, k, 21)),
        a = i * 2.39996 + 0.9 * hash(i, k, 22),
        x = p.x + Math.cos(a) * r,
        z = p.z + Math.sin(a) * r,
        big = i === 0 || hash(i, k, 23) > 0.9,
        w = (big ? 7.4 : 5) + 1.8 * hash(i, k, 24),
        d = (big ? 5 : 4) + 0.7 * hash(i, k, 25),
        room = hypot(w, d) / 2 + 1.2;
      if (l.some(q => hypot(q.x - x, q.z - z) < room + q.room)) continue;
      const R = river(x, z);
      if (R && R.d < R.w + 7) continue;
      const y = sample(x, z);
      if (out.water > -1e8 || out.rock < -0.1) continue;
      let low = y,
        high = y;
      for (const [u, v] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) ((low = min(low, sample(x + u, z + v))), (high = max(high, out.h))); // prettier-ignore
      if (high - low > 1.7) continue;
      l.push({ x, z, room, w, d, h: 2 + 0.5 * hash(i, k, 26), y: (low + y) / 2, seed: hash(i, k, 27), yaw: Math.atan2(x - p.x, z - p.z) + (hash(i, k, 28) - 0.5) * 0.9 });
    }
    return l;
  }
  *#build(p) {
    const l = Towns.lay(p),
      y0 = l[0]?.y ?? 0,
      b = new Mason(hash(p.id, 3, 29)),
      solids = [];
    for (const q of l) {
      const from = b.p.length,
        first = b.solids.length;
      house(b, { ...q, x: q.x - p.x, z: q.z - p.z }, { years: min(1, 0.15 + 0.8 * hash(p.id, round(q.x), 30)), means: min(0.95, 0.2 + p.n / 700) });
      const dy = q.y - y0;
      for (let i = from + 1; i < b.p.length; i += 3) b.p[i] += dy;
      solids.push({ d: { x: p.x, y: q.y, z: p.z, yaw: 0 }, at: q, solids: b.solids.slice(first) });
      yield;
    }
    if (!l.length) return { solids };
    const m = new THREE.Mesh(b.geometry(), this.mat);
    m.renderOrder = 1;
    return { e: this.stage.put(m, { x: p.x, y: y0, z: p.z }), solids };
  }
  // Once a frame, a house or two. full: everything that is wanted now.
  tend(full) {
    const { eye, lift = 0 } = this.stage,
      far = lift > 100 ? SEEN * 1.8 : SEEN;
    for (const [p, o] of this.shown)
      if (hypot(p.x - eye.x, p.z - eye.z) > far + 500) {
        if (o.e) {
          o.e.object.geometry.dispose();
          this.stage.take(o.e);
        }
        this.shown.delete(p);
      }
    for (let k = full ? 1e9 : 1; k > 0; k--) {
      if (!this.job) {
        const p = townsNear(eye.x, eye.z, far)
          .filter(q => !this.shown.has(q))
          .sort((a, b) => hypot(a.x - eye.x, a.z - eye.z) - hypot(b.x - eye.x, b.z - eye.z))[0];
        if (!p) return;
        this.job = { p, run: this.#build(p) };
      }
      const r = this.job.run.next();
      if (!r.done) continue;
      this.shown.set(this.job.p, r.value);
      this.job = null;
    }
  }
  around(x, z, r) {
    const l = [];
    for (const o of this.shown.values()) for (const s of o.solids) if (hypot(s.at.x - x, s.at.z - z) < r + 6) l.push(s);
    return l;
  }
}
export const whole = () => land.towns.filter(p => !p.small);

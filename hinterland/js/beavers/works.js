// How the beavers' work looks: the dam and the lodge, laid of sticks, more of them the further they have got; the trees they brought down, pointed stumps,
// trunks with the bark off; grey dead trees standing in the pond; and the water finding its way over the top. Where all of it is comes from pond.js.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { WOOD, OLD, STRAW } from 'base/stuff.js';
import { hash, smooth, lerp } from 'base/random.js';
import { TOUCH } from 'base/stage.js';
import { Water } from 'base/water.js';
import { DAM, now, across, on, top, reach, lodge, homely, mound, deep, shores, snags } from './pond.js';
import { sample } from '../map.js';

const { hypot, sin, cos, sqrt, floor, round, min, max, PI } = Math,
  MANY = TOUCH ? 2200 : 4600,
  HOUSE = TOUCH ? 380 : 700,
  FELLED = 30, // trees they bring down for the dam
  LYING = TOUCH ? 3 : 6, // of those, how many still lie there
  UP = new THREE.Vector3(0, 1, 0),
  V = (x, y, z) => new THREE.Vector3(x, y, z);

const known = new Map();
// The same tree with only so much of its leaves, 0 to 1: whole sprays go, not single leaves.
function stripped(g, keep) {
  const k = `${g.id} ${keep}`;
  if (known.has(k)) return known.get(k);
  const o = new THREE.BufferGeometry(),
    leaf = g.attributes.aLeaf,
    pos = g.attributes.position,
    from = g.index?.array ?? Uint32Array.from({ length: pos.count }, (_, i) => i),
    l = [],
    part = a => floor(a * 1.4);
  for (const a in g.attributes) o.setAttribute(a, g.attributes[a]);
  for (let i = 0; i < from.length; i += 3) {
    const v = from[i];
    if (leaf.getZ(v) < 0 || hash(part(pos.getX(v)), part(pos.getY(v)), part(pos.getZ(v))) < keep)
      l.push(from[i], from[i + 1], from[i + 2]);
  }
  o.setIndex(l);
  known.set(k, o);
  return o;
}

export class Works {
  constructor(stage, mat, grove) {
    Object.assign(this, {
      Q: new THREE.Quaternion(),
      stage,
      grove,
      built: -1,
      wait: 0,
      down: [],
      extra: [],
      plan: null,
      runs: [],
    });
    this.at = { x: DAM.x, y: DAM.low, z: DAM.z };
    this.water = new Water(stage);
    this.water.freezes.value = 1;
    this.water.trees.value.set(0.62, 0);
    const shape = m => {
        const b = new Mason(0.3);
        b.block(0, -0.5, 0, 1, 1, 1, { mat: m, tx: 0.62, tz: 0.62, solid: false });
        return b.geometry();
      },
      set = (g, n) => {
        const m = new THREE.InstancedMesh(g, mat, n);
        m.count = 0;
        m.frustumCulled = false;
        m.renderOrder = 1;
        stage.put(m, this.at);
        return m;
      },
      looks = [OLD, STRAW].map(shape); // with the bark on, and pale where they have eaten it
    this.dam = looks.map((g, i) => ({ m: set(g, round(MANY * [0.92, 0.13][i]) + 9), l: [] }));
    this.house = looks.map((g, i) => ({ m: set(g, round(HOUSE * [0.92, 0.13][i]) + 9), l: [] }));
    this.held = set(looks[1], 12);
    this.held.castShadow = false;
    const b = new Mason(0.6);
    b.pillar(0, -0.3, 0, 1, 0.9, 0.55, { mat: WOOD, course: 0 });
    b.pillar(0, 0.25, 0, 0.9, 0.12, 0.3, { mat: STRAW, course: 0 });
    this.stumps = set(b.geometry(), 60);
    this.cut = new Map(); // which trees are gone, by place
    this.M = new THREE.Matrix4();
    this.#dam();
    this.#house();
    for (const k of ['dam', 'house'])
      for (const o of this[k]) {
        o.l.sort((a, b) => a[0] - b[0]);
        o.l = o.l.slice(0, o.m.instanceMatrix.count);
        o.l.forEach(([, m], i) => o.m.setMatrixAt(i, m));
        o.m.instanceMatrix.needsUpdate = true;
      }
  }
  // p: its middle, d: which way it points, both from the place it hangs on
  #stick(p, d, long, thick) {
    return new THREE.Matrix4().compose(
      V(p[0] - this.at.x, p[1] - this.at.y, p[2] - this.at.z),
      new THREE.Quaternion()
        .setFromUnitVectors(UP, V(...d).normalize())
        .multiply(this.Q.setFromAxisAngle(UP, 37 * (p[0] + p[2]))),
      V(thick, long, thick * 0.9),
    );
  }
  #dam() {
    const [a, b] = reach(),
      full = DAM.full + 0.16;
    for (let i = 0, n = 0; n < MANY && i < MANY * 9; i++) {
      const r = q => hash(i, q, 2941),
        t = a + (b - a) * r(1),
        s = r(2) < 0.75 ? -0.7 + 6.8 * r(3) : -1.4 + 1.6 * r(3),
        [x, z] = on(s, t),
        h = sample(x, z),
        y = top(s, t, full);
      if (y === null || y < h - 0.05) continue;
      if (r(4) > 0.6 + 0.4 * (y - h)) continue; // more of them where it is high
      n++;
      const inner = r(5) < 0.3 ? r(6) : 1, // some deep inside: they are its face while it is still low
        lies = h + (y - h) * inner + 0.03 + 0.09 * r(7),
        // down the slope with the thick end in the bed, or along it, wedged between the others
        e = 0.8,
        [x1, z1] = on(s + e, t + (r(8) - 0.5) * 1.3),
        [x2, z2] = on(s + 0.7 * (r(8) - 0.5), t + e),
        slope = s > 0.5 ? -0.5 * e : s < -0.4 ? 1.1 * e : 0.2 * (r(9) - 0.5),
        d =
          r(10) < 0.56
            ? [x1 - x, slope + 0.5 * (r(11) - 0.35), z1 - z]
            : [x2 - x, 0.45 * (r(11) - 0.5), z2 - z],
        long = 0.7 + 1.9 * r(12) ** 1.6,
        w = r(13);
      this.dam[w < 0.9 ? 0 : 1].l.push([
        lies,
        this.#stick([x, lies, z], d, long, 0.03 + 0.075 * r(14) ** 2.4),
      ]);
    }
  }
  #house() {
    const o = lodge();
    if (!o) return;
    for (let i = 0; i < HOUSE; i++) {
      const r = q => hash(i, q, 2942),
        a = i * 2.39996,
        k = sqrt((i + 0.5) / HOUSE),
        d = o.r * 1.02 * k,
        x = o.x + cos(a) * d,
        z = o.z + sin(a) * d,
        y = mound(x, z, 1) + 0.06 + 0.08 * r(1),
        // most lie up the slope, the rest any way they were dragged
        turn = a + PI + (r(2) < 0.55 ? 1.3 * (r(3) - 0.5) : 6.28 * r(3)),
        rise =
          max(
            -1.1,
            min(
              1.1,
              (mound(x + 0.4 * cos(turn), z + 0.4 * sin(turn), 1) -
                mound(x - 0.4 * cos(turn), z - 0.4 * sin(turn), 1)) /
                0.8,
            ),
          ) +
          0.3 * (r(7) - 0.4),
        w = r(4);
      this.house[w < 0.88 ? 0 : 1].l.push([
        (y - o.y) / (o.top - o.y),
        this.#stick([x, y, z], [cos(turn), rise, sin(turn)], 0.8 + 1.3 * r(5), 0.035 + 0.06 * r(6) ** 2),
      ]);
    }
  }
  // Water that finds its way over the top, in a few thin runs, more of them where the brook is.
  #overflow() {
    for (const e of this.runs) {
      this.stage.take(e);
      e.object.geometry.dispose();
    }
    this.runs = [];
    if (now.built < 0.15) return;
    // when the brook is high it goes over in many places at once, and broader
    const { flood } = now,
      [a, b] = reach(),
      more = Array.from({ length: round(11 * smooth(0.25, 0.9, flood)) }, (_, i) => lerp(a + 3, b - 3, (i + 0.3 + 0.4 * hash(i, 2, 2944)) / 11)), // prettier-ignore
      full = smooth(0.2, 0.8, flood);
    for (const [i, t] of [0.4, -3.1, 4.6, 11.5, -9.8, ...more].entries()) {
      const rows = [];
      for (let s = -1.1; s < 6.4; s += 0.35) {
        const T = t + 0.35 * (1 - 0.65 * full) * sin(s * 1.9 + i * 2),
          [x, z] = on(s, T),
          [x1, z1] = on(s + 0.3, T),
          over = full && s < 0.9 ? top(s, T) : null,
          y = max(s < 0 ? now.level + 0.02 : sample(x, z) + 0.075 + 0.05 * full, over === null ? -99 : lerp(now.level, over + 0.05, full)); // prettier-ignore
        rows.push({
          x,
          z,
          y: () => y,
          half: (0.24 - 0.035 * min(i, 4)) * (0.75 + 0.1 * s) * (1 + 3.2 * full),
          dx: x1 - x,
          dz: z1 - z,
          speed: s < 0 ? 0.5 + full : 2.2 + 1.2 * full,
          white: u => (s < 0.2 ? 0 : 0.05 + 0.5 * full + (0.08 + 0.15 * full) * sin(s * 5 + u * 7 + i)),
        });
      }
      this.runs.push(this.water.ribbon(rows, 5, 0.12));
    }
  }
  #surface() {
    if (this.pool) {
      this.pool.at.y = now.level;
      this.pool.object.visible = now.built >= 0.02;
      return;
    }
    // one level sheet over all that will be under water: where the ground is higher it isn't seen
    const [x, z, far] = shores();
    this.pool = this.water.disc(x, now.level, z, far, undefined, 16);
  }
  // The trees: which of them they have had, and which will be next. They have to stand before one can choose.
  #trees() {
    if (!this.plan) {
      const l = this.grove.about(DAM.x - 25, DAM.z, 95);
      if (l.length < 40) return;
      const cost = t =>
        shores.far(t.x, t.z) +
        70 * max(0, this.thick(t) - 0.12) +
        14 * hash(round(t.x * 9), round(t.z * 9), 2943);
      this.plan = l.map(t => [cost(t), { ...t, key: `${t.x.toFixed(1)} ${t.z.toFixed(1)}` }]).filter(([c, t]) => c < 60 && across(t.x, t.z)[0] < -3).sort((a, b) => a[0] - b[0]).map(q => q[1]); // prettier-ignore
      for (const [i, p] of snags().entries()) {
        const kind = this.grove.kinds.findIndex(k => k.name === ['oak', 'birch', 'oak', 'beech'][i % 4]),
          t = { x: p.x, y: p.y - 0.1, z: p.z, s: 0.42 + 0.3 * p.k, yaw: p.k * 40, kind: max(0, kind) },
          m = this.grove.single(t);
        m.geometry = stripped(m.geometry, 0);
        m.rotation.set(0.12 * (p.k - 0.5), t.yaw, 0.16 * (hash(i, 3, 2944) - 0.5));
        this.stage.put(m, { x: t.x, y: t.y, z: t.z });
      }
    }
    const n = round(FELLED * min(1, now.built) ** 0.8),
      gone = [...this.plan.slice(0, n), ...this.extra];
    for (const [i, t] of gone.entries()) {
      const e = this.grove.at(t.x, t.z);
      if (e) this.grove.take(e);
      if (!this.cut.has(t.key)) this.#stump(t);
      if (i >= n - LYING && i < n && !this.down.some(f => f.t === t)) this.#lay(t, 1.5);
    }
    for (const f of [...this.down]) if (!gone.slice(-LYING - 3).includes(f.t) && f.a >= 1.5) this.#clear(f);
  }
  thick(t) {
    return this.grove.kinds[t.kind].trunk * t.s;
  }
  #stump(t) {
    this.cut.set(t.key, t);
    const { stumps: m } = this,
      r = max(0.09, this.thick(t) * 0.9);
    if (m.count >= m.instanceMatrix.count) return;
    m.setMatrixAt(
      m.count++,
      this.M.compose(
        V(t.x - this.at.x, t.y + 0.26 - this.at.y, t.z - this.at.z),
        this.Q.identity(),
        V(r, 0.72, r),
      ),
    );
    m.instanceMatrix.needsUpdate = true;
    this.stage.dirty();
  }
  #lay(t, a) {
    const m = this.grove.single(t),
      whole = m.geometry,
      k = a < 1 ? 1 : 0.5 * hash(round(t.x), round(t.z), 2945);
    if (k < 1) m.geometry = stripped(whole, round(k * 4) / 4);
    const [x, z] = shores.next(t.x, t.z), // it comes down towards the water, where most of its branches were
      f = {
        t,
        m,
        whole,
        a,
        v: 0.05,
        dir: Math.atan2(x - t.x, z - t.z) + 0.8 * (hash(round(t.x), 5, 2946) - 0.5),
        old: 0,
      };
    f.e = this.stage.put(m, { x: t.x, y: t.y + 0.25, z: t.z }, true);
    this.#turn(f);
    this.down.push(f);
    return f;
  }
  #turn(f) {
    f.m.quaternion
      .setFromAxisAngle(V(cos(f.dir), 0, -sin(f.dir)), f.a)
      .multiply(this.Q.setFromAxisAngle(UP, f.t.yaw));
  }
  #clear(f) {
    this.stage.take(f.e);
    this.down.splice(this.down.indexOf(f), 1);
  }
  // Where there is wood: trunks lying about with something left on them, and one tree that is next. { x, z, r, lies, t }
  wood() {
    if (!this.plan) return [];
    const n = round(FELLED * now.built ** 0.8),
      t =
        this.extra.length < 8
          ? this.plan.slice(n).find(q => !this.extra.includes(q) && this.thick(q) < 0.34)
          : null,
      l = this.down
        .filter(f => f.a >= 1.5)
        .map(f => {
          const d = 1.5 + 0.35 * this.grove.kinds[f.t.kind].high * f.t.s * hash(round(f.t.x), 7, 2947);
          return { x: f.t.x + sin(f.dir) * d, z: f.t.z + cos(f.dir) * d, r: 0.25, lies: true, t: f.t };
        });
    if (t) l.push({ x: t.x, z: t.z, r: this.thick(t), lies: false, t });
    return l;
  }
  // A beaver is through with a tree: it leans, and comes down.
  fell(t) {
    if (this.extra.includes(t)) return;
    this.extra.push(t);
    const e = this.grove.at(t.x, t.z);
    if (e) this.grove.take(e);
    this.#stump(t);
    this.#lay(t, 0.02);
  }
  // carried: [{ x, y, z, yaw, long }], what they have in their mouths. onFall(x, z): one has hit the ground.
  update(dt, carried, onFall = () => {}) {
    const { held } = this;
    if (Math.abs(now.built - this.built) > 0.002) {
      this.built = now.built;
      const show = (l, k) => {
        for (const o of l) {
          let n = 0;
          while (n < o.l.length && o.l[n][0] < k) n++;
          o.m.count = n;
        }
      };
      show(this.dam, now.crest + 0.12);
      show(this.house, homely() * 1.1 - 0.02);
      this.#surface();
      this.wait = 0;
      this.stage.dirty();
    }
    if ((this.wait -= dt) < 0) {
      this.wait = 0.8;
      this.#trees();
      if (Math.abs((this.ran ?? -9) - now.level) > 0.03 || Math.abs(this.high - now.flood) > 0.08) {
        this.ran = now.level;
        this.high = now.flood;
        this.#overflow();
      }
    }
    for (const f of this.down)
      if (f.a < 1.5) {
        f.v += sin(f.a) * 1.5 * dt;
        f.a = min(1.5, f.a + f.v * dt);
        this.#turn(f);
        this.stage.dirty();
        if (f.a >= 1.5) onFall(f.t.x, f.t.z);
      }
    held.count = 0;
    for (const o of carried)
      if (held.count < 12)
        held.setMatrixAt(
          held.count++,
          this.#stick([o.x, o.y, o.z], [sin(o.yaw), o.tip ?? 0, cos(o.yaw)], o.long, o.thick ?? 0.045),
        );
    held.instanceMatrix.needsUpdate = true;
  }
}

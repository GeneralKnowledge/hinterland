// Small things lying about over endless land: the same one always lies in the same place, until somebody picks it up.
// kinds: { name: { can: what one can take it as, far: seen from further off, low: flat enough to lie in the road itself (with verge), wide: needing room beside it, long: half its length along z, if it must not lie across a road, make(mason) } }. choose(i, j, x, z, h): what lies in one
// square of 22 m, [n, k => the name of the k-th], or null; h is that square's own luck. road, waysNear: see lanes.js.
// ok(x, z), if given: whether anything may lie just there. verge, 0..1: how many of the things within reach of a road lie right beside it.
import * as THREE from './vendor/three.module.min.js';
import { Mason } from './blocks.js';
import { rough } from './handmade.js';
import { hash } from './random.js';
import { handed } from './handed.js';

// Where nothing lies about, or not that kind of thing (test(x, z, kind)): a larger game with places of its own among the lands' may say.
export const swept = { test: () => false };
// What does not lie for ever. of(kind, x, z, a, b, day): null for what stays, otherwise what salvage.js says of that place on that day (turnOf);
// a, b are whole numbers of its own. A thing is drawn as `kind stage` where kinds has that, and swapped only while nobody looks, unless
// somebody has come for it (ends). What stays for good (stays) keeps its place, and may be another thing altogether (as: a kind). Whoever sets it says who that is.
export const passing = { of: null, sort: () => null, day: () => 0 };
const UNSEEN = 120,
  RETRY = 0.01;
const BIG = 22,
  MOST = 46,
  CLOSE = 105; // whose shadow the nearest and sharpest of the shadow maps can still show
export class Things {
  constructor(stage, mat, taken, { kinds, choose, sample, road, waysNear, ok, verge = 0 }) {
    Object.assign(this, { kinds, choose, sample, road, waysNear, ok, verge, names: Object.keys(kinds) });
    this.stage = stage;
    this.taken = taken;
    this.sets = {};
    this.cells = new Map();
    this.solidsOf = {};
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler();
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this.base = { x: 0, y: 0, z: 0 };
    this.n = 0;
    this.names.forEach((k, i) => {
      const b = new Mason((i * 0.37) % 1);
      rough(b, (i * 0.61) % 1, q => kinds[k].make(q), 0.01); // whatever was made was made by hand
      this.solidsOf[k] = b.solids;
      const m = new THREE.InstancedMesh(b.geometry(), mat, MOST);
      m.frustumCulled = false;
      m.count = 0;
      m.visible = false;
      m.renderOrder = 1;
      m.userData = { all: 0, close: 0 };
      m.onBeforeRender = (r, scene, cam) => (m.count = cam.right < CLOSE ? m.userData.close : m.userData.all);
      stage.put(m, this.base);
      this.sets[k] = m;
    });
    this.last = null;
    this.day = 0;
    this.next = Infinity; // the day on which something in sight changes
    this.amount = 1;
  }
  // What lies in one cell: nothing, one thing, or a few. Worked out once.
  cell(i, j) {
    const key = i + ',' + j;
    const was = this.cells.get(key);
    if (was && !(this.day >= was.until)) return was;
    if (this.cells.size > 6000) this.cells.clear();
    const c = [],
      watched =
        was && Math.hypot((i + 0.5) * BIG - this.stage.eye.x, (j + 0.5) * BIG - this.stage.eye.z) < UNSEEN;
    c.until = Infinity;
    this.cells.set(key, c);
    const { kinds, sample, road } = this,
      got = this.choose(i, j, (i + 0.5) * BIG, (j + 0.5) * BIG);
    if (!got) return c;
    const [n, which] = got;
    for (let k = 0; k < n; k++) {
      let h = q => hash(i * 7 + k, j, 784 + q),
        kind = which(h);
      if (!kind) continue;
      let x = (i + h(3)) * BIG,
        z = (j + h(4)) * BIG,
        name = kind;
      const t = passing.of?.(kind, x, z, i * 7 + k, j, this.day);
      if (t) {
        c.until = Math.min(c.until, t.until);
        const old = watched && was.find(o => o.k === k);
        let { stage } = t;
        if (watched && stage !== null && (old?.turn !== t.turn || old.stage !== stage)) {
          c.until = Math.min(c.until, this.day + RETRY);
          if (old?.turn !== t.turn) continue; // it will be there when one comes back
          stage = old.stage;
        }
        if (stage === null) continue;
        const at = as => `${as.replace(/ dry$/, '')} ${stage}`;
        if (t.stays) {
          const as = t.as && kinds[t.as] ? t.as : kind;
          kind = name = kinds[at(as)] ? at(as) : as;
        } else {
          // another time it is another thing of the same sort, and it lies a little elsewhere
          const sort = passing.sort(kind);
          h = q => hash(i * 7 + k + t.turn * 8191, j, 784 + q);
          for (let n = 0; n < 9; n++) {
            const other = which(q => hash(i * 7 + k + t.turn * 8191, j, 7840 + n * 10 + q));
            if (other && passing.sort(other) === sort) {
              kind = other;
              break;
            }
          }
          x = (i + h(3)) * BIG;
          z = (j + h(4)) * BIG;
          name = stage && kinds[at(kind)] ? at(kind) : kind;
        }
        t.stage = stage;
      }
      const d = road(x, z);
      if (d < 3.6 || (d < 14 && h(8) < this.verge)) {
        const w = this.#beside(
          x,
          z,
          !this.verge
            ? 4.4
            : kinds[kind].low
              ? 0.3 + 2.1 * h(9)
              : kinds[kind].wide
                ? 5 + 2 * h(9)
                : 2.2 + 3 * h(9) ** 1.8,
        );
        x = w[0];
        z = w[1];
      }
      if (swept.test(x, z, kind) || (this.ok && !this.ok(x, z))) continue;
      const o = kinds[kind],
        e = o.wide ? 2.2 : 0.7,
        by = [sample(x + e, z), sample(x - e, z), sample(x, z + e), sample(x, z - e)],
        slope = [by[0] - by[1], by[2] - by[3]].map(v => v / e / 2);
      if (Math.hypot(...slope) > (o.wide ? 0.3 : 0.5)) continue;
      let y = sample(x, z);
      if (o.wide) {
        const flat = (by[0] + by[1] + by[2] + by[3]) / 4;
        if (Math.abs(flat - y) > 0.3) continue;
        y = Math.min(y, flat) - 0.05;
      } // what is wide lies on the ground all round, or not at all
      // what is long and has come down across a road has been turned out of the way
      let yaw = h(6) * 6.283;
      if (o.long) {
        const over = a => [-1, -0.6, 0.6, 1].some(u => road(x + Math.sin(a) * o.long * u, z + Math.cos(a) * o.long * u) < 2.4); // prettier-ignore
        let n = 0;
        while (n < 8 && over(yaw + n * 0.3927)) n++;
        if (n === 8) continue;
        yaw += n * 0.3927;
      }
      const bury = o.wide ? 0 : o.far ? 0.35 * h(5) ** 2 : 0.05 * h(5);
      c.push({
        id: key + ':' + k + (t ? '~' + t.turn : ''),
        ...(t && { k, turn: t.turn, stage: t.stage, ends: t.ends }),
        kind: name,
        x,
        z,
        y: y - bury,
        yaw,
        slope,
        can: o.can,
        far: !!o.far,
        d: { x, y: y - bury, z, yaw },
      });
    }
    return c;
  }
  #beside(x, z, off) {
    let b = null,
      e = 1e9;
    for (const s of this.waysNear(x, z, this.verge ? 16 : 8)) {
      const vx = s[2] - s[0],
        vz = s[3] - s[1],
        t = Math.max(0, Math.min(1, ((x - s[0]) * vx + (z - s[1]) * vz) / (vx * vx + vz * vz || 1))),
        px = s[0] + vx * t,
        pz = s[1] + vz * t,
        d = Math.hypot(x - px, z - pz);
      if (d < e) {
        e = d;
        const l = Math.hypot(vx, vz) || 1,
          side = (x - px) * -vz + (z - pz) * vx > 0 ? 1 : -1;
        b = [px - (vz / l) * off * side, pz + (vx / l) * off * side];
      }
    }
    return b ?? [x, z];
  }
  near(x, z, r) {
    const l = [];
    if (passing.of) this.day = passing.day();
    for (let i = Math.floor((x - r) / BIG); i <= Math.floor((x + r) / BIG); i++)
      for (let j = Math.floor((z - r) / BIG); j <= Math.floor((z + r) / BIG); j++) {
        const c = this.cell(i, j);
        this.next = Math.min(this.next, c.until);
        for (const o of c) if (!this.taken[o.id] && Math.hypot(o.x - x, o.z - z) < r) l.push(o);
      }
    return l;
  }
  around(x, z, r) {
    return this.near(x, z, r + 3)
      .filter(o => this.solidsOf[o.kind].length)
      .map(o => ({ d: { ...o.d }, solids: this.solidsOf[o.kind], rooms: [] }));
  }
  update(force) {
    const { eye } = this.stage,
      cx = Math.floor(eye.x / 11),
      cz = Math.floor(eye.z / 11),
      key = cx + ',' + cz + ',' + this.n;
    if (!force && this.last === key && !(passing.of && passing.day() >= this.next)) return;
    this.last = key;
    this.next = Infinity;
    const R = 175 * (0.5 + 0.5 * this.amount),
      r = 78 * (0.5 + 0.5 * this.amount),
      count = {},
      close = {};
    this.base.x = cx * 11;
    this.base.z = cz * 11;
    this.base.y = this.sample(this.base.x, this.base.z);
    const all = this.near(eye.x, eye.z, R)
      .map(o => [Math.hypot(o.x - eye.x, o.z - eye.z), o])
      .filter(([d, o]) => d < (o.far ? R : r))
      .sort((a, b) => a[0] - b[0]);
    for (const [d, o] of all) {
      const n = count[o.kind] ?? 0;
      if (n >= MOST) continue;
      count[o.kind] = n + 1;
      if (d < CLOSE) close[o.kind] = n + 1;
      this.e.set(-Math.atan(o.slope[1]), 0, Math.atan(o.slope[0]));
      this.q.setFromEuler(this.e);
      this.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.yaw));
      this.m.compose(
        this.p.set(o.x - this.base.x, o.y - this.base.y, o.z - this.base.z),
        this.q,
        this.s.setScalar(1),
      );
      this.sets[o.kind].setMatrixAt(n, this.m);
    }
    for (const k of this.names) {
      const m = this.sets[k],
        n = count[k] ?? 0;
      m.count = m.userData.all = n;
      m.userData.close = close[k] ?? 0;
      m.visible = n > 0;
      handed(m.instanceMatrix, n);
    }
    this.shown = all.length;
    this.stage.dirty();
  }
  take(o) {
    this.taken[o.id] = 1;
    this.n++;
    this.update(true);
  }
}

// Cutting trees down: blows on a trunk, the cut they leave in it, the fall, the log's worth of wood, and the stump that stays until the tree has grown back,
// years later. What was cut is in the ledger (ledger.js), also what was only begun, so it stays cut when its square is planted again. The Grove must be made
// with `stands`.
//   new Felling(stage, grove, () => ledger, { years(x, z, tree), sound, spare(tree), ground(x, z) })     spare: true for one that is not to be cut, a corner post say
// How a cut looks is in notch.js. Whoever fells a tree, blow(tree, side, day) is one blow: everybody then sees how far it has got.
import * as THREE from './vendor/three.module.min.js';
import { Spray, STUFF } from './spray.js';
import { YEAR } from './world.js';
import { hash, smooth } from './random.js';
const UP = new THREE.Vector3(0, 1, 0),
  HIGH = 0.78, // metres over the ground where an axe meets the trunk
  HOLDS = 0.74, // how far through a tree that still stands is cut at the most
  RIGHT = 0.9, // an axe comes round from the right, and goes in there and not straight ahead, where one's own back would hide it
  LOOK = 0.5, // seconds between looks for others that somebody has begun
  MANY = 10, // drawn by themselves at the most, the nearest
  CHIPS = 11, // for a blow, and the days they can be seen
  LIE = 20,
  name = t => t.x.toFixed(1) + ',' + t.z.toFixed(1);
export class Felling {
  constructor(stage, grove, ledger, { years = () => 6, sound, spare = () => false, ground, onWood, onHit }) {
    Object.assign(this, { stage, grove, ledger, years, sound, spare, ground, onWood, onHit });
    this.begun = new Map(); // trees with a cut in them that are near enough to see it: { name: { t, m, e, chips, ... } }
    this.litter = []; // chips of those that have come down
    this.down = [];
    this.axis = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    this.wait = 0;
  }
  thick(t) {
    return this.grove.kinds[t.kind].trunk * t.s;
  }
  // What a first blow needs on the graphics card is made ready as soon as somebody with an axe stands before a tree, or the picture would stand still.
  readies(t) {
    if (this.grove.readies(t) && !this.ready) {
      this.ready = new Spray(this.stage, { x: t.x, y: t.y, z: t.z }, [{ t: 1e6, p: [0, 0, 0], v: [0, 0, 0], size: 0.01, lands: 1, stuff: 0 }]); // prettier-ignore
      this.grove.compiles(this.ready.mesh);
    }
  }
  // The blows it takes.
  need(t) {
    return Math.min(9, 2 + this.thick(t) * 6);
  }
  // The trunk in front of somebody, if there is one within reach.
  before(st, yaw, reach = 1.5) {
    let best = null,
      b = 1e9;
    for (const e of this.grove.around(st.x, st.z, reach + 2.2)) {
      const dx = e.d.x - st.x,
        dz = e.d.z - st.z,
        t = this.grove.at(e.d.x, e.d.z),
        d = Math.hypot(dx, dz) - (t ? this.thick(t) : 0);
      if (!t || d > reach || this.spare(t)) continue;
      const a = Math.abs(((Math.atan2(-dx, -dz) - yaw + 9.424778) % 6.2831853) - 3.1415927);
      if (a < 1.1 && d < b) {
        b = d;
        best = t;
      }
    }
    return best;
  }
  // One blow, n strong. Returns the tree, and true once it falls.
  hit(st, yaw, day, n = 1) {
    const t = this.before(st, yaw);
    if (!t) return null;
    const from = Math.atan2(st.x - t.x, st.z - t.z);
    return this.blow(t, from + RIGHT, day, n, from);
  }
  // The same on a tree one knows, into a side of it: an angle as seen from the tree. from: where whoever does it stands, for it falls away from them.
  blow(t, side, day, n = 1, from = side) {
    const need = this.need(t),
      cuts = this.ledger().cut(t.x, t.z, day, side, n),
      c = cuts.reduce((v, q) => v + q[1], 0);
    this.sound?.thud?.(0.5);
    const o = this.#shown(t, cuts, day, c >= need);
    o.shake = 1;
    o.from = from;
    this.#chips(o, cuts, side);
    if (c < need) return { tree: t, done: c / need };
    this.begun.delete(name(t));
    this.grove.take(t);
    this.ledger().fell(t.x, t.z, day, this.years(t.x, t.z, t), 'you', this.thick(t));
    if (o.chips) this.litter.push({ ...o.chips, x: t.x, z: t.z });
    o.m.visible = true;
    o.m.frustumCulled = false; // it is turned over
    // it breaks where it was cut, and what is below stays as the stump
    const h = this.grove.stem(t, o.y) ? o.y : 0.6;
    o.m.material.uniforms.uFoot.value = h / t.s;
    this.down.push({ m: o.m, e: o.e, t, at: o.at, foot: { ...o.at }, h, a: 0.02, v: 0.05, dir: from + Math.PI + (Math.random() - 0.5) * 0.5, left: 9 }); // prettier-ignore
    return { tree: t, done: 1, wood: Math.max(2, Math.min(12, Math.round(this.thick(t) * t.s * 9))) };
  }
  // A tree with these cuts in it, by itself instead of in the forest.
  #shown(t, cuts, day, through) {
    const k = name(t);
    let o = this.begun.get(k);
    if (o && o.t !== t) {
      // its square was planted again in the meantime
      t.alone = true;
      o.t = t;
    }
    if (!o) {
      const m = this.grove.single(t),
        at = { x: t.x, y: t.y, z: t.z };
      o = { t, m, at, e: this.stage.put(m, at, false), y: Math.max(0.2, (this.ground?.(t.x, t.z) ?? t.y + 0.28) + HIGH - t.y), shake: 0.02, from: cuts[0][0] - RIGHT, done: 0 }; // prettier-ignore
      t.alone = true;
      this.begun.set(k, o);
    }
    const need = this.need(t),
      all = cuts.reduce((v, c) => v + c[1], 0);
    o.done = Math.min(1, all / need);
    const most = through && this.grove.stem(t, o.y) ? 1 : HOLDS * o.done; // the last poles of a coppice come down together
    // the later cuts are a little higher, as when somebody wants it to fall the other way
    this.grove.carve(o.m, t, cuts.map(([dir, n], i) => ({ dir, y: o.y + 0.07 * i, share: (n / all) * most })), 0); // prettier-ignore
    o.was = JSON.stringify(cuts);
    o.day = day;
    return o;
  }
  #drop(k, o) {
    o.chips?.s.end();
    this.grove.uncarve(o.m);
    this.stage.take(o.e);
    o.t.alone = false;
    this.begun.delete(k);
  }
  // What has flown out of a tree: some for every blow, the last of them just now. Those of earlier blows lie where they fell.
  #chips(o, cuts, side) {
    const fresh = side !== undefined;
    const { t, at, y } = o,
      r = this.thick(t),
      drops = [],
      h = (i, k) => hash(Math.round(t.x * 10) + i, Math.round(t.z * 10) + k, 509),
      all = Math.ceil(cuts.reduce((v, c) => v + c[1], 0));
    o.chips?.s.end();
    let i = 0;
    for (const [dir, n] of cuts)
      for (let b = 0; b < Math.ceil(n); b++)
        for (let c = 0; c < CHIPS; c++, i++) {
          const now = fresh && dir === this.#nearest(cuts, side) && b === Math.ceil(n) - 1,
            a = dir + (h(i, 1) - 0.5) * 2.4,
            go = 0.3 + 1.7 * h(i, 2),
            p = [Math.sin(dir) * r, y, Math.cos(dir) * r],
            v = [Math.sin(a) * go, 0.4 + 2.2 * h(i, 3), Math.cos(a) * go];
          // down to where the ground is
          let s = 0.6;
          for (let k = 0; k < 4; k++) {
            const g = (this.ground?.(at.x + p[0] + v[0] * s, at.z + p[2] + v[2] * s) ?? t.y + 0.28) - t.y;
            s = (v[1] + Math.sqrt(Math.max(0.01, v[1] * v[1] + 19.62 * (p[1] - g - 0.04)))) / 9.81;
          }
          drops.push({
            t: now ? 0 : -60,
            p,
            v,
            size: 0.02 + 0.035 * h(i, 4) ** 2,
            lands: s,
            stuff: STUFF.chip,
          });
        }
    o.chips = all ? { s: new Spray(this.stage, at, drops), t: fresh ? 0 : 60 } : null;
    o.chips?.s.show(o.chips.t);
  }
  #nearest(cuts, dir) {
    const off = c => 1 - Math.cos(c[0] - dir);
    return cuts.reduce((a, b) => (off(b) < off(a) ? b : a))[0];
  }
  // The trees round the eye that somebody has begun, now or years ago.
  #look(day) {
    const { eye } = this.stage,
      near = this.grove.near,
      l = this.ledger()
        .cuts(eye.x, eye.z, near, day)
        .map(c => ({ ...c, d: Math.hypot(c.x - eye.x, c.z - eye.z) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, MANY),
      seen = new Set();
    for (const c of l) {
      const t = this.grove.at(c.x, c.z);
      if (!t) continue;
      const k = name(t),
        was = this.begun.get(k);
      seen.add(k);
      if (!was || was.t !== t || was.was !== JSON.stringify(c.cuts)) {
        const o = this.#shown(t, c.cuts, c.day);
        if (day - c.day < LIE && !o.chips) this.#chips(o, c.cuts);
      }
      const o = this.begun.get(k);
      o.m.material.uniforms.uWood.value.w = 0.9 * smooth(0.05, 1, (day - c.day) / YEAR);
      if (o.chips && day - c.day >= LIE) {
        o.chips.s.end();
        o.chips = null;
      }
    }
    for (const [k, o] of this.begun) if (!seen.has(k)) this.#drop(k, o);
    this.litter = this.litter.filter(c => {
      const stays = Math.hypot(c.x - eye.x, c.z - eye.z) < 70;
      if (!stays) c.s.end();
      return stays;
    });
  }
  update(dt, day) {
    if (day !== undefined && (this.wait -= dt) < 0) {
      this.wait = LOOK;
      this.#look(day);
    }
    const { eye } = this.stage;
    for (const o of this.begun.values()) {
      o.m.visible = Math.hypot(o.at.x - eye.x, o.at.z - eye.z) < this.grove.near;
      if (o.chips && o.chips.t < 9) o.chips.s.show((o.chips.t += dt));
      // it trembles under a blow, the more the less still holds it, and in the end it leans
      if (o.shake < 0.01) continue;
      o.shake *= Math.exp(-3.5 * dt);
      o.time = (o.time ?? 0) + dt;
      const a = o.from + Math.PI;
      this.axis.set(Math.cos(a), 0, -Math.sin(a));
      o.m.quaternion
        .setFromAxisAngle(
          this.axis,
          0.05 * Math.min(1, 0.25 / this.thick(o.t)) * smooth(0.4, 1, o.done) +
            (0.002 + 0.005 * o.done) * o.shake * Math.sin(o.time * 21),
        ) // prettier-ignore
        .multiply(this.q.setFromAxisAngle(UP, o.t.yaw));
    }
    for (const c of this.litter) if (c.t < 9) c.s.show((c.t += dt));
    for (const f of [...this.down]) {
      f.v += Math.sin(f.a) * 1.5 * dt;
      const was = f.a;
      f.a = Math.min(1.5, f.a + f.v * dt);
      if (was < 1.5 && f.a >= 1.5) this.sound?.thud?.(1.4);
      if (f.a >= 1.5) f.left -= dt;
      if (f.left < 2) f.sunk = (f.sunk ?? 0) + dt * 1.2;
      // round the place where it was cut, and off the stump as it comes down
      const { h, foot } = f,
        off = h * (1 - (f.a / 1.5) ** 4) - h * Math.cos(f.a);
      f.at.x = foot.x - Math.sin(f.dir) * Math.sin(f.a) * h;
      f.at.z = foot.z - Math.cos(f.dir) * Math.sin(f.a) * h;
      f.at.y = foot.y + off - (f.sunk ?? 0);
      this.axis.set(Math.cos(f.dir), 0, -Math.sin(f.dir));
      f.m.quaternion.setFromAxisAngle(this.axis, f.a).multiply(this.q.setFromAxisAngle(UP, f.t.yaw));
      if (f.left < 0) {
        this.grove.uncarve(f.m);
        this.stage.take(f.e);
        this.down.splice(this.down.indexOf(f), 1);
      }
    }
  }
  // Stumps within r, for whoever draws them: [{ x, z, r }]
  stumps(x, z, r, day) {
    return this.ledger().stumps(x, z, r, day);
  }
}

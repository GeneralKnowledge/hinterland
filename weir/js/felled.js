// Trees that beavers bring down: they topple towards the water, lie there while the wood is carried off, and leave a pointed stump.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { hash } from 'base/random.js';
import { WOOD, STRAW } from 'base/homes.js';

// The same tree with only some of its leaves (0..1): beavers strip the branches first, and the bare trunk is what is left lying there.
const bare = new Map();
function stripped(g, keep) {
  const k = `${g.id} ${keep}`;
  if (bare.has(k)) return bare.get(k);
  const o = new THREE.BufferGeometry(),
    leaf = g.attributes.aLeaf,
    pos = g.attributes.position,
    from = g.index?.array ?? Uint32Array.from({ length: pos.count }, (_, i) => i),
    l = [];
  for (const a in g.attributes) o.setAttribute(a, g.attributes[a]);
  for (let i = 0; i < from.length; i += 3) {
    const v = from[i];
    // whole sprays go, not single leaves
    if (leaf.getZ(v) < 0 || hash(Math.floor(pos.getX(v) * 1.4), Math.floor(pos.getY(v) * 1.4), Math.floor(pos.getZ(v) * 1.4)) < keep)
      l.push(from[i], from[i + 1], from[i + 2]);
  }
  o.setIndex(l);
  bare.set(k, o);
  return o;
}
const UP = new THREE.Vector3(0, 1, 0);
export class Felled {
  constructor(stage, grove, mat, sound) {
    Object.assign(this, { stage, grove, sound, down: [], cut: [], dead: [] });
    const b = new Mason(0.6);
    b.pillar(0, -0.3, 0, 1, 0.9, 0.55, { mat: WOOD, course: 0 });
    b.pillar(0, 0.25, 0, 0.9, 0.12, 0.3, { mat: STRAW, course: 0 });
    this.mesh = new THREE.InstancedMesh(b.geometry(), mat, 80);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.at = { x: 0, y: 0, z: 0 };
    stage.put(this.mesh, this.at);
    this.m = new THREE.Matrix4();
    this.axis = new THREE.Vector3();
    this.q = new THREE.Quaternion();
  }
  thick(t) {
    return (t.r ??= this.grove.kinds[t.kind].trunk * t.s);
  }
  // to: which way it falls. Gives how many loads are in it.
  fell(t, to) {
    const n = Math.max(4, Math.min(16, Math.round(this.thick(t) * 85)));
    this.grove.take(t);
    this.cut.push([t.x, t.z]);
    if (this.mesh.count < 80) {
      const r = Math.max(0.09, t.r * 0.9);
      this.m.compose(new THREE.Vector3(t.x, t.y + 0.28, t.z), new THREE.Quaternion(), new THREE.Vector3(r, 0.7, r));
      this.mesh.setMatrixAt(this.mesh.count++, this.m);
      this.mesh.instanceMatrix.needsUpdate = true;
    }
    const m = this.grove.single(t),
      at = { x: t.x, y: t.y + 0.25, z: t.z },
      e = this.stage.put(m, at, false);
    this.down.push({ m, e, at, t, n, old: 0, g: m.geometry, keep: 1, a: 0.02, v: 0.05, dir: Math.atan2(to.x - t.x, to.z - t.z) });
    return n;
  }
  // The pond has come up round one: it dies on its feet, and stands there grey for years.
  drown(t) {
    if (this.dead.length > 27) return;
    this.grove.take(t);
    this.cut.push([t.x, t.z]);
    const m = this.grove.single(t);
    m.geometry = stripped(m.geometry, 0);
    m.rotation.y = t.yaw;
    this.dead.push(this.stage.put(m, { x: t.x, y: t.y, z: t.z }));
  }
  // What the beavers have taken of it by now. logs: theirs.
  // old: how much time has gone by for the leaves, where that is more than was drawn.
  update(dt, logs, old = dt) {
    for (const f of [...this.down]) {
      const log = logs.find(l => l.x === f.t.x && l.z === f.t.z);
      if (f.a < 1.5) {
        f.v += Math.sin(f.a) * 1.5 * dt;
        f.a = Math.min(1.5, f.a + f.v * dt);
        if (f.a >= 1.5) this.sound('fall', f.at.x, f.at.z);
      } else if (!log) f.at.y -= dt * 0.7;
      f.old += f.a < 1.5 ? 0 : old;
      const part = f.a < 1.5 ? 1 : Math.max(0, Math.min(1, ((log?.left ?? 0) / f.n - 0.35) / 0.6, 1.3 - f.old / 260)),
        keep = Math.ceil(part * 4) / 4;
      if (keep !== f.keep) f.m.geometry = keep === 1 ? f.g : stripped(f.g, (f.keep = keep) * 0.8);
      this.axis.set(Math.cos(f.dir), 0, -Math.sin(f.dir));
      f.m.quaternion.setFromAxisAngle(this.axis, f.a).multiply(this.q.setFromAxisAngle(UP, f.t.yaw));
      if (f.at.y < f.t.y - 2.5) {
        this.stage.take(f.e);
        this.down.splice(this.down.indexOf(f), 1);
      }
    }
  }
  clear() {
    for (const f of this.down) this.stage.take(f.e);
    for (const e of this.dead) this.stage.take(e);
    this.dead.length = 0;
    this.down.length = 0;
    this.cut.length = 0;
    this.mesh.count = 0;
  }
}

// Draws bees by the hundred for next to nothing: see glsl-insects.js for what they can be told to do.
import * as THREE from 'base/vendor/three.module.min.js';
import { beeV, beeF } from './glsl-insects.js';

export const DOES = { fields: 0, looks: 1, hangs: 2, core: 3, flies: 4, told: 5 };
export function beeShape() {
  const P = [],
    N = [],
    C = [],
    I = [],
    dot = (x, y, z, n, c) => (P.push(x, y, z), N.push(...n), C.push(...c), P.length / 3 - 1),
    // [radius, along, stripe, furry]: from the head to the sting
    rows = [
      [0.05, -0.5, 1, 0],
      [0.13, -0.42, 1, 0],
      [0.09, -0.3, 0, 1],
      [0.19, -0.16, 0, 1],
      [0.1, -0.01, 0.6, 1],
      [0.18, 0.12, 0, 0],
      [0.17, 0.22, 1, 0],
      [0.13, 0.34, 0.1, 0],
      [0.02, 0.5, 1, 0],
    ],
    S = 6;
  rows.forEach(([r, z, st, fur]) => {
    for (let i = 0; i < S; i++) {
      const a = (i / S) * 6.2832;
      dot(Math.cos(a) * r, Math.sin(a) * r, z, [Math.cos(a), Math.sin(a), 0], [0, 0, st, fur]);
    }
  });
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < S; i++) {
      const a = j * S + i,
        b = j * S + ((i + 1) % S);
      I.push(a, b, a + S, b, b + S, a + S);
    }
  for (const e of [-1, 1]) {
    const q = [[0.04, -0.12], [0.62, -0.02], [0.55, 0.2], [0.06, 0.06]].map(([x, z]) => dot(x, 0.16, z, [0, 1, 0], [1, e, 0, 0])); // prettier-ignore
    I.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  return { P, N, C, I };
}
export class Swarm {
  constructor(stage, max = 420) {
    const s = beeShape(),
      g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(s.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(s.N, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(s.C, 4));
    g.setIndex(s.I);
    for (const k of ['aAt', 'aWay']) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, a);
    }
    Object.assign(this, { stage, max, g, n: 0, from: { value: new THREE.Vector3() }, warm: { value: 1 } });
    this.mesh = new THREE.Mesh(g, stage.mat(beeV, beeF, { uFrom: this.from, uWarm: this.warm }, { side: THREE.DoubleSide })); // prettier-ignore
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 2;
    stage.scene.add(this.mesh);
  }
  // Begin a picture, put into it what is there, and show it.
  begin() {
    this.n = 0;
  }
  put(x, y, z, seed, yaw, size, lively, does) {
    if (this.n >= this.max) return;
    this.g.attributes.aAt.array.set([x, y, z, seed], this.n * 4);
    this.g.attributes.aWay.array.set([yaw, size, lively, does], this.n * 4);
    this.n++;
  }
  // A swarm that hangs from a place, `long` metres from top to bottom, of so many bees that are seen one by one, and some that still fly about it.
  hang({ x, y, z, seed = 0.3 }, long, n) {
    const c = y - long / 2;
    this.put(x, c, z, seed, 0, long * 0.98, long / 2, DOES.core);
    for (let i = 0; i < n; i++) this.put(x, c, z, (seed + i * 0.61803) % 1, 0, 0.034, long / 2, i % 7 ? DOES.hangs : DOES.flies); // prettier-ignore
  }
  end() {
    const { eye } = this.stage,
      a = this.g.attributes;
    this.from.value.set(-eye.x, -eye.y, -eye.z);
    this.g.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const k of ['aAt', 'aWay']) {
      a[k].clearUpdateRanges?.();
      a[k].addUpdateRange?.(0, this.n * 4);
      a[k].needsUpdate = true;
    }
  }
}

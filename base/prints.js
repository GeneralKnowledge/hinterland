// Footprints that the wind takes away.
import * as THREE from 'base/vendor/three.module.min.js';
import * as SH from './glsl.js';
export class Prints {
  // shape: a line of shader, float shape(vec2 p), for tracks that are not a person's: 1 where the ground is pressed in, p from -1 to 1 across
  // and along. size: half its width and length. ink: a line of shader, vec3, the colour of what is pressed in, and lit of an edge that the light catches; vB is the `bare` it was added with. deep: how dark, 0.13 for a foot in sand.
  constructor(stage, n = 2600, { shape, size = [0.19, 0.32], ink, lit, deep } = {}) {
    this.stage = stage;
    this.max = n;
    this.n = 0;
    this.ox = this.oz = 0;
    this.wear = 0;
    const g = (this.g = new THREE.InstancedBufferGeometry());
    g.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([-1, 0, -1.1, 1, 0, -1.1, 1, 0, 1.1, -1, 0, 1.1]), 3),
    );
    g.setIndex([0, 2, 1, 0, 3, 2]);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.how = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    g.setAttribute('aAt', this.at);
    g.setAttribute('aHow', this.how);
    this.o = { value: new THREE.Vector3() };
    let frag = shape ? SH.footF.replace(/float shape\(vec2 p\)\{[^]*?\n\}/, () => shape) : SH.footF;
    if (ink) frag = frag.replace('vec3(.05,.03,.02)', () => `(${ink})`);
    if (lit) frag = frag.replace('film(uLightCol*vec3(.3,.21,.14)*.5)', () => `(${lit})`);
    if (deep) frag = frag.replace('h*.13*vA,-.42', () => `h*${deep.toFixed(3)}*vA,-.9`);
    const m = (this.mesh = new THREE.Mesh(
      g,
      stage.mat(
        SH.footV,
        frag,
        { uFootO: this.o, uFootS: { value: new THREE.Vector2(...size) } },
        { transparent: true, depthWrite: false, side: THREE.DoubleSide },
      ),
    ));
    m.frustumCulled = false;
    m.renderOrder = 7;
    stage.scene.add(m);
  }
  add(x, z, heading, side, bare = 0) {
    if (!this.n || Math.hypot(x - this.ox, z - this.oz) > 6000) {
      this.ox = Math.round(x);
      this.oz = Math.round(z);
      this.how.array.fill(0);
      this.n = 0;
    }
    const y = this.stage.sample(x, z, this.stage.clip.lv[0].T);
    if (this.stage.clip.out.rock > 0.3) return;
    const k = this.n++ % this.max;
    this.at.setXYZW(k, x - this.ox, y, z - this.oz, 0);
    this.how.setXYZW(k, heading, side, 1, bare);
    this.at.needsUpdate = this.how.needsUpdate = true;
  }
  // All of them anew, for tracks that somebody else keeps (trail.js): [{ x, z, yaw, side, k: how plain, 0 to 2, kind }].
  show(list) {
    const { ox, oz } = this;
    if (list.length && Math.hypot(list[0].x - ox, list[0].z - oz) > 600) {
      this.ox = Math.round(list[0].x);
      this.oz = Math.round(list[0].z);
    }
    this.n = Math.min(this.max, list.length);
    for (let k = 0; k < this.n; k++) {
      const m = list[k];
      this.at.setXYZW(k, m.x - this.ox, m.y, m.z - this.oz, 0);
      this.how.setXYZW(k, m.yaw, m.side, m.k, m.kind ?? 0);
    }
    this.at.needsUpdate = this.how.needsUpdate = true;
  }
  // Only where they are: nothing wears away.
  place() {
    const e = this.stage.eye;
    this.o.value.set(this.ox - e.x, -e.y, this.oz - e.z);
    this.g.instanceCount = this.n;
  }
  update(dt, wind) {
    // wind: how fast they wear, 1 is an ordinary day
    const e = this.stage.eye;
    this.o.value.set(this.ox - e.x, -e.y, this.oz - e.z);
    this.g.instanceCount = Math.min(this.max, this.n);
    this.wear += dt * wind;
    this.due = (this.due ?? 0) + dt;
    if (this.due < 0.7) return;
    this.due = 0;
    const a = this.how.array;
    for (let k = 0; k < Math.min(this.max, this.n); k++)
      a[k * 4 + 2] = Math.max(0, a[k * 4 + 2] - this.wear / 560);
    this.wear = 0;
    this.how.needsUpdate = true;
  }
}

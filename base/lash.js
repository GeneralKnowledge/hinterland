// A whip in somebody's hand: a short stock and a long thin lash, which hangs, trails over the ground behind whoever walks, and goes out straight when it is used. Not a
// recorded movement but a line of points that fall and are held together, so it does by itself what such a thing does.
//   const l = new Lash(scene);  l.update(dt, { x, y, z, way }, ground, eye) every frame: where the hand is, and which way the stock points;  l.cracks([x, z], y): at whom
import * as THREE from 'base/vendor/three.module.min.js';

const N = 16, // points
  LONG = 2.7, // metres
  STOCK = 0.34;
export class Lash {
  constructor(scene) {
    this.p = new Float32Array(N * 3);
    this.o = new Float32Array(N * 3);
    const g = (this.g = new THREE.BufferGeometry());
    this.at = new Float32Array((N + 1) * 6);
    g.setAttribute('position', new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage));
    const I = [];
    for (let i = 0; i < N; i++) I.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    g.setIndex(I);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x1d120b, side: THREE.DoubleSide, fog: true })); // prettier-ignore
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.scene = scene;
    scene.add(this.mesh);
    this.aim = null;
  }
  hide() {
    this.mesh.visible = false;
    this.fresh = true;
  }
  cracks([x, z], y) {
    this.aim = { x, y, z, t: 0 };
  }
  update(dt, hand, ground, eye) {
    const { p, o } = this,
      L = Math.hypot(...hand.way) || 1,
      w = hand.way.map(v => v / L),
      seg = LONG / (N - 1);
    dt = Math.min(dt, 0.04);
    const tip = [hand.x + w[0] * STOCK, hand.y + w[1] * STOCK, hand.z + w[2] * STOCK];
    if (this.fresh !== false || Math.hypot(p[0] - tip[0], p[2] - tip[2]) > 3)
      for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = o[i * 3 + k] = tip[k] - (k === 1 ? Math.min(i * seg, tip[1] - ground) : 0) + (k === 0 ? i * 0.03 : 0); // prettier-ignore
    this.fresh = false;
    const { aim } = this;
    if (aim && (aim.t += dt) > 0.22) this.aim = null;
    for (let i = 1; i < N; i++)
      for (let k = 0; k < 3; k++) {
        const j = i * 3 + k,
          v = (p[j] - o[j]) * (aim ? 0.9 : 0.965);
        o[j] = p[j];
        p[j] += v - (k === 1 ? 9.8 * dt * dt : 0);
        // thrown: each point goes for its place on the straight line to whoever it is meant for
        if (aim) {
          const to = [aim.x, aim.y, aim.z],
            d = Math.hypot(to[0] - tip[0], to[1] - tip[1], to[2] - tip[2]) || 1,
            s = Math.min(1, (i * seg) / d);
          p[j] += (tip[k] + (to[k] - tip[k]) * s - p[j]) * Math.min(1, 26 * dt);
        }
      }
    for (let n = 0; n < 9; n++) {
      p.set(tip, 0);
      for (let i = 1; i < N; i++) {
        const a = (i - 1) * 3,
          b = i * 3,
          x = p[b] - p[a],
          y = p[b + 1] - p[a + 1],
          z = p[b + 2] - p[a + 2],
          d = Math.hypot(x, y, z) || 1e-6,
          f = (d - seg) / d,
          h = i === 1 ? 0 : 0.5;
        for (const [k, v] of [x, y, z].entries()) ((p[a + k] += v * f * h), (p[b + k] -= v * f * (1 - h)));
        if (p[b + 1] < ground) ((p[b + 1] = ground), (o[b] = p[b]), (o[b + 2] = p[b + 2])); // it lies there, and does not slide
      }
    }
    // a strip that always shows its broad side
    const all = [[hand.x, hand.y, hand.z], ...Array.from({ length: N }, (_, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]])]; // prettier-ignore
    for (let i = 0; i <= N; i++) {
      const c = all[i],
        q = all[i === 1 ? 1 : Math.min(N, i + 1)], // the stock is straight to its end
        r = all[Math.max(0, i - 1)],
        d = [q[0] - r[0], q[1] - r[1], q[2] - r[2]],
        e = [c[0] - eye.x, c[1] - eye.y, c[2] - eye.z],
        x = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]],
        l = Math.hypot(...x) || 1,
        wide = i < 2 ? 0.016 : 0.012 * (1 - (0.75 * i) / N);
      for (let k = 0; k < 3; k++) {
        const v = e[k];
        this.at[i * 6 + k] = v + (x[k] / l) * wide;
        this.at[i * 6 + 3 + k] = v - (x[k] / l) * wide;
      }
    }
    this.g.attributes.position.needsUpdate = true;
    this.mesh.position.set(0, 0, 0);
    this.mesh.visible = true;
  }
}

// A few of them side by side on a plain floor, for looking at how they are made. Only for tools/designs.mjs.
import * as THREE from 'base/vendor/three.module.min.js';
import { Stage } from 'base/stage.js';
import { Folk } from './folk.js';
import { rockV, rockF } from './look.js';

export async function sheet(canvas, w, h) {
  const stage = new Stage(canvas, { sample: () => 0, out: { h: 0, rock: 0, hue: 0 } });
  stage.fixed = { w, h, px: 1 };
  const n = [40, 16, 24],
    d = new Uint8Array(n[0] * n[1] * n[2] * 4),
    t = new THREE.Data3DTexture(d, ...n);
  for (let z = 0; z < n[2]; z++)
    for (let y = 0; y < n[1]; y++)
      for (let x = 0; x < n[0]; x++) {
        const i = ((z * n[1] + y) * n[0] + x) * 4,
          k = 0.1 + 0.16 * Math.max(0, (y - 1) / 14);
        d[i] = 255 * k * 1.0;
        d[i + 1] = 255 * k * 0.86;
        d[i + 2] = 255 * k * 0.72;
      }
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  const own = {
      tGlow: { value: t },
      uGlowSize: { value: new THREE.Vector3(16, 6.4, 9.6) },
      uCut: { value: new THREE.Vector4() },
      uHole: { value: new THREE.Vector3() },
    },
    mat = (v, f, defines = {}) =>
      stage.mat(
        v,
        f,
        { ...stage.deepU, ...own },
        { defines, side: defines.LIMB ? THREE.DoubleSide : THREE.FrontSide },
      );
  const g = new THREE.Group(),
    floor = new THREE.PlaneGeometry(16, 9, 100, 60).rotateX(-Math.PI / 2).translate(8, 0, 4.5),
    wall = new THREE.PlaneGeometry(16, 6, 100, 40).rotateY(Math.PI).translate(8, 3, 6.6);
  for (const q of [floor, wall]) {
    const c = q.attributes.position.count,
      p = q.attributes.position;
    for (let i = 0; i < c; i++) {
      const b =
        0.05 * Math.sin(p.getX(i) * 3.1 + p.getY(i) * 2) * Math.sin(p.getZ(i) * 2.7 + p.getY(i) * 3.3);
      if (q === wall) p.setZ(i, p.getZ(i) + b * 3);
    }
    q.computeVertexNormals();
    q.setAttribute(
      'aRock',
      new THREE.Float32BufferAttribute(
        Array.from({ length: c * 4 }, (_, i) => (i % 4 === 3 && q === floor ? 0.8 : 0)),
        4,
      ),
    );
    q.setAttribute(
      'aOpen',
      new THREE.Float32BufferAttribute(
        Array.from({ length: c * 2 }, (_, i) => (i % 2 ? 0 : 1)),
        2,
      ),
    );
    g.add(new THREE.Mesh(q, mat(rockV, rockF)));
  }
  for (const m of g.children) m.material.side = THREE.DoubleSide;
  const folk = new Folk(mat, 24);
  g.add(folk.group);
  stage.put(g, { x: 0, y: 0, z: 0 }, false);
  stage.enter({
    objects: [g],
    ambient: [0.02, 0.022, 0.03],
    fog: [0, 0, 0],
    thick: 0.01,
    lamps: [
      { at: [5, 2.6, 0.6], c: [2.4, 1.75, 1.25], r: 1.9 },
      { at: [12, 1.7, 4.6], c: [2.6, 1.1, 0.4], r: 1.5 },
      { at: [4, 1.2, 5.2], c: [0.5, 0.62, 0.9], r: 2 },
    ],
  });
  stage.exposure = 1;
  stage.U.uExp.value = 1.15;
  return {
    stage,
    folk,
    draw(eye) {
      Object.assign(stage.eye, eye);
      folk.show();
      stage.U.uTime.value = 3;
      stage.U.uExp.value = 1.15;
      stage.draw(0, {});
    },
  };
}

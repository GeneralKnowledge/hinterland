// Running water. A game says where the middle of a river is, how wide and how high; this lays the surface,
// hangs a sheet where it falls, and raises the spray.
import * as THREE from 'base/vendor/three.module.min.js';
import * as G from './glsl-green.js';
import { stirred } from './ripples.js';
import { iced } from './frost.js';

const attr = (g, name, d, n) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(d), n));
function strip(rows, cols) {
  const I = [];
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i;
      I.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
    }
  return I;
}

// Water that gives back what is really there: the picture as it stands before any water is drawn is kept, and water looks into it.
// One for each stage. stage.glass 0..1 says how much; at 0, as it begins, it costs nothing.
function glass(stage) {
  while (Object.hasOwn(stage, 'show')) stage = Object.getPrototypeOf(stage); // from a part to the whole
  if (stage.mirror) return stage.mirror;
  const none = new THREE.DataTexture(new Uint8Array(4), 1, 1),
    m = (stage.mirror = {
      tex: { value: none },
      how: { value: new THREE.Vector4(1, 1, 0, 1) },
    });
  none.needsUpdate = true;
  const o = new THREE.Mesh(
    new THREE.PlaneGeometry(1e-6, 1e-6),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, colorWrite: false }),
  );
  let copy = null;
  o.frustumCulled = false;
  o.renderOrder = 6.5; // after the sky and the stars, before the water
  const size = new THREE.Vector2();
  o.onBeforeRender = r => {
    r.getDrawingBufferSize(size);
    if (copy?.image.width !== size.x || copy.image.height !== size.y) {
      copy?.dispose();
      copy = new THREE.FramebufferTexture(size.x, size.y);
      copy.minFilter = copy.magFilter = THREE.LinearFilter;
      m.tex.value = copy;
    }
    r.copyFramebufferToTexture(copy);
  };
  o.visible = false;
  stage.scene.add(o);
  stage.before.push(() => {
    let k = stage.glass ?? 0;
    if (k > 0 && (stage.U.uUnder.value.x || !inSight(stage))) k = 0; // no water to be seen, no picture to be kept
    o.visible = k > 0;
    const c = stage.cam;
    m.how.value.set(c.aspect, 1, k, 1 / Math.tan((c.fov * Math.PI) / 360));
  });
  return m;
}

const BALL = new THREE.Sphere();
function inSight({ stirring, frustum }) {
  for (const { object: o } of stirring?.waters ?? []) {
    if (!o.parent || !o.visible) continue;
    const { center, radius } = o.geometry.boundingSphere;
    BALL.center.copy(center).add(o.position);
    BALL.radius = radius;
    if (!frustum || frustum.intersectsSphere(BALL)) return true;
  }
  return false;
}

export class Water {
  constructor(stage) {
    this.stage = stage;
    this.trees = { value: new THREE.Vector2(0.16, 0) };
    this.freezes = { value: 0 }; // 1: it can turn to ice (frost.js)
    const stir = (this.stir = stirred(stage));
    this.mat = stage.mat(
      G.waterV,
      G.waterF,
      { uTrees: this.trees, tGlass: glass(stage).tex, uGlass: glass(stage).how, tStir: stir.tex, uStir: stir.how, uDrops: stir.rain, uIce: iced(stage).how, uHoles: iced(stage).holes, uFreeze: this.freezes }, // prettier-ignore
      { transparent: true, depthWrite: true, side: THREE.DoubleSide },
    );
    this.sheet = stage.mat(
      G.waterV.replace('vP.y+=.0009*d;', ''),
      G.fallF,
      {},
      { transparent: true, depthWrite: false, side: THREE.DoubleSide },
    );
    this.reaches = new Map();
  }
  #mesh(P, F, R, I, at, mat, order) {
    const g = new THREE.BufferGeometry();
    attr(g, 'position', P, 3);
    attr(g, 'aFlow', F, 4);
    attr(g, 'aRun', R, 2);
    g.setIndex(I);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.renderOrder = order;
    const e = this.stage.put(m, at, false);
    if (mat === this.mat) this.stir.waters.add(e);
    return e;
  }
  // path: rows of { x, z, y(side), half, dx, dz, speed, white(side) }: side runs from -half to half across it.
  ribbon(rows, cols = 11, over = 4) {
    const at = { x: rows[0].x, y: rows[0].y(0), z: rows[0].z },
      P = [],
      F = [],
      R = [];
    let run = 0,
      last = rows[0];
    for (const r of rows) {
      run += Math.hypot(r.x - last.x, r.z - last.z);
      last = r;
      const l = Math.hypot(r.dx, r.dz) || 1,
        fx = r.dx / l,
        fz = r.dz / l;
      for (let i = 0; i < cols; i++) {
        const u = ((i / (cols - 1)) * 2 - 1) * (r.half + over),
          x = r.across ? r.x + u : r.x - fz * u,
          z = r.across ? r.z : r.z + fx * u,
          s = Math.max(0, 1 - (u / (r.half + 1)) ** 2);
        P.push(x - at.x, r.y(u) - at.y, z - at.z);
        F.push(fx, fz, r.speed * (0.25 + 0.75 * s), r.white?.(u) ?? 0);
        R.push(u, run);
      }
    }
    return this.#mesh(P, F, R, strip(rows.length, cols), at, this.mat, 7);
  }
  // Still water made of squares: the middles of them, how wide each is, and { x, y, z } for the middle of all.
  still(squares, size, { x, y, z }) {
    const P = [],
      F = [],
      R = [],
      I = [],
      known = new Map(),
      corner = (a, b) => {
        const k = `${Math.round(a)},${Math.round(b)}`;
        if (!known.has(k)) {
          known.set(k, P.length / 3);
          P.push(a - x, 0, b - z);
          F.push(1, 0, 0.12, 0);
          R.push(a - x, b - z);
        }
        return known.get(k);
      },
      h = size / 2;
    for (const [a, b] of squares) {
      const [p, q, r, s] = [
        corner(a - h, b - h),
        corner(a + h, b - h),
        corner(a - h, b + h),
        corner(a + h, b + h),
      ];
      I.push(p, r, q, q, r, s);
    }
    return this.#mesh(P, F, R, I, { x, y, z }, this.mat, 7);
  }
  // r: how far out it goes, or a function that says so for each direction, for a lake of any shape
  disc(x, y, z, r, white = () => 0, n = 12) {
    const P = [],
      F = [],
      R = [],
      I = [],
      k = r.call ? 90 : 36,
      far = Array.from({ length: k + 1 }, (_, i) => (r.call ? r(((i % k) / k) * 6.2832) : r));
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= k; i++) {
        const a = (i / k) * 6.2832,
          q = (far[i] * j) / n,
          X = Math.cos(a) * q,
          Z = Math.sin(a) * q;
        P.push(X, 0, Z);
        F.push(Math.cos(a), Math.sin(a), 0.5, white(X, Z));
        R.push(X, Z);
      }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < k; i++) {
        const a = j * (k + 1) + i;
        I.push(a, a + 1, a + k + 1, a + 1, a + k + 2, a + k + 1);
      }
    return this.#mesh(P, F, R, I, { x, y, z }, this.mat, 7);
  }
  // lip: points along the edge it goes over, [x, y, z]; out: which way it leaps, how far; body 0..1: thin veil to solid.
  fall(lip, drop, out, reach, body = 0.7, seed = 0.3, spread = 0) {
    const m = 26,
      n = lip.length,
      at = { x: lip[0][0], y: lip[0][1], z: lip[0][2] },
      P = [],
      F = [],
      R = [];
    let mx = 0,
      mz = 0;
    for (const p of lip) {
      mx += p[0] / n;
      mz += p[2] / n;
    }
    for (let j = 0; j <= m; j++) {
      const t = (j / m) ** 1.3,
        k = reach * Math.sqrt(t);
      let run = 0;
      for (let i = 0; i < n; i++) {
        const p = lip[i];
        if (i) run += Math.hypot(p[0] - lip[i - 1][0], p[2] - lip[i - 1][2]);
        const s = 1 + spread * t;
        P.push(
          mx + (p[0] - mx) * s + out[0] * k - at.x,
          p[1] - drop * t - at.y + (j ? 0 : 0.05),
          mz + (p[2] - mz) * s + out[1] * k - at.z,
        );
        F.push(t, Math.min(1, Math.min(i, n - 1 - i) / (n * 0.22)), seed, body);
        R.push(run, drop * t * 0.8);
      }
    }
    return this.#mesh(P, F, R, strip(m + 1, n), at, this.sheet, 8);
  }
}

// Soft white shapes: spray under a fall, mist on a river, clouds hanging against a hillside.
export class Puffs {
  // soot: 0 mist or steam .. 1 the smoke of something that ought not to burn
  constructor(stage, max, order = 9, soot = 0) {
    this.stage = stage;
    this.max = max;
    this.list = [];
    this.from = { value: new THREE.Vector3() };
    this.origin = { x: 0, y: 0, z: 0 };
    const g = (this.g = new THREE.InstancedBufferGeometry());
    attr(g, 'position', [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3);
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.how = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    g.setAttribute('aAt', this.at);
    g.setAttribute('aHow', this.how);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(
      g,
      stage.mat(
        G.puffV,
        G.puffF,
        { uFrom: this.from, uSoot: { value: soot } },
        { transparent: true, depthWrite: false },
      ),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    stage.scene.add(this.mesh);
    this.amount = 1;
    stage.before.push(() => this.update());
  }
  // { x, y, z, w, h, thick, climb }: climb above 0 keeps rising and starting again
  add(...l) {
    this.list.push(...l.map(p => ({ seed: Math.random(), climb: 0, ...p })));
  }
  update() {
    const { eye, frustum } = this.stage,
      v = (this.v ??= new THREE.Sphere()),
      L = [];
    this.from.value.set(-eye.x, -eye.y, -eye.z);
    for (const p of this.list) {
      v.center.set(p.x - eye.x, p.y - eye.y, p.z - eye.z);
      v.radius = Math.max(p.w, p.h) + p.climb;
      const d = v.center.length();
      if ((p.far && d > p.far) || p.thick <= 0 || !frustum.intersectsSphere(v)) continue;
      L.push([d, p]);
    }
    L.sort((a, b) => b[0] - a[0]);
    const keep = L.slice(Math.max(0, L.length - Math.round(this.max * this.amount))),
      a = this.at.array,
      h = this.how.array;
    keep.forEach(([, p], k) => {
      a.set([p.x, p.y, p.z, p.w], k * 4);
      h.set([p.h, p.seed % 1, p.thick, p.climb], k * 4);
    });
    this.g.instanceCount = keep.length;
    this.mesh.visible = keep.length > 0;
    this.at.needsUpdate = this.how.needsUpdate = true;
  }
}

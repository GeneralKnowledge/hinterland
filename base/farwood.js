// The wood beyond the last single tree of a Grove (trees.js), out to where the haze takes it: a stand of trees at a time, two triangles each. What a stand
// looks like is put together from the photographs the Grove has taken, so it turns with the year as they do; where one stands, and of which kind, is asked
// of the same rule that plants the trees. How high the ground is there the graphics card looks up itself, so that they stand on the hills as they are drawn.
import * as THREE from 'base/vendor/three.module.min.js';
import { hash } from './random.js';
import { spare } from './spare.js';
import { farWoodV, farTreeF, standV, standF } from './glsl-green.js';

// how wide a stand is, and out to where stands of that width are used; the first begin where the trees end
export const RINGS = [
  { wide: 24, to: 1500 },
  { wide: 40, to: 3000 },
  { wide: 64, to: 6500 },
];
const SIDE = 8, // stands along one side of a tile
  EACH = SIDE * SIDE,
  FULL = 4, // pictures of each kind at each width: a few trees, up to as many as there is room for,
  LOOKS = FULL * 2, // two of each
  ACROSS = 112, // dots
  HIGH = 56,
  OVER = 1.45, // how much wider a picture is than the room its stand has
  ROWS = 1500;
export class FarWood {
  constructor(grove, spacing = 7.4) {
    const { stage, kinds } = grove;
    Object.assign(this, { grove, stage, tiles: new Map(), queue: [], on: true });
    this.free = Array.from({ length: ROWS }, (_, i) => ROWS - 1 - i);
    this.data = new Float32Array(EACH * ROWS * 4);
    this.tex = new THREE.DataTexture(this.data, EACH, ROWS, THREE.RGBAFormat, THREE.FloatType);
    this.tex.needsUpdate = true;
    this.base = { x: 0, z: 0 };
    this.from = { value: new THREE.Vector3() };
    this.begins = { value: new THREE.Vector4() };
    this.sheet = new THREE.WebGLRenderTarget(ACROSS * LOOKS * RINGS.length, HIGH * kinds.length, {
      count: 2,
      depthBuffer: true,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      anisotropy: 2,
    });
    this.tall = kinds.map((k, i) => grove.shape[i].y * 1.12);
    this.#stands(spacing);
    const g = new THREE.InstancedBufferGeometry(),
      P = [],
      I = [];
    for (let i = 0; i < EACH; i++) {
      P.push(-1, 0, i, 1, 0, i, 1, 1, i, -1, 1, i);
      I.push(...[0, 1, 2, 0, 2, 3].map(k => k + i * 4));
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(ROWS * 2), 2).setUsage(
      THREE.DynamicDrawUsage,
    );
    g.setAttribute('aTile', this.at);
    g.instanceCount = 0;
    this.g = g;
    this.mesh = new THREE.Mesh(
      g,
      stage.mat(
        farWoodV,
        farTreeF,
        {
          uFrom: this.from,
          uBegins: this.begins,
          uTall: { value: this.tall },
          uWide: { value: RINGS.map(r => (r.wide * OVER) / 2) },
          uEnds: { value: RINGS.map(r => r.to) },
          tStands: { value: this.tex },
          tPhoto: { value: this.sheet.textures[0] },
          tFaces: { value: this.sheet.textures[1] },
        },
        { side: THREE.DoubleSide, defines: { KINDS: kinds.length, RINGS: RINGS.length, LOOKS } },
      ),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    stage.scene.add(this.mesh);
    this.box = new THREE.Box3();
  }
  // Every stand there is a picture of: as many trees as grow on so much ground, one behind the other.
  #stands(spacing) {
    const { grove, stage } = this,
      { kinds, shape } = grove,
      A = [],
      B = [];
    kinds.forEach((_, kind) =>
      RINGS.forEach(({ wide }, ring) => {
        for (let look = 0; look < LOOKS; look++) {
          const n = Math.max(1, Math.round((wide / spacing) ** 2 * (((look % FULL) + 1) / FULL)));
          for (let i = 0; i < n; i++) {
            const h = k => hash(i + look * 100, kind * 10 + ring, 880 + k),
              s = h(1) < 0.16 ? 0.45 + 0.4 * h(2) : 0.72 + 0.42 * h(2) ** 1.3,
              half = (wide * OVER) / 2,
              r = Math.min(half * 0.9, shape[kind].x * s), // whole crowns, none cut off at the edge
              x = (h(3) * 2 - 1) * Math.max(0, half - r);
            A.push(ring * LOOKS + look, kind, x / half, s);
            B.push((shape[kind].x * s) / half, Math.floor(h(4) * 8), h(5), i / n);
          }
        }
      }),
    );
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aOne', new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
    g.setAttribute('aTwo', new THREE.InstancedBufferAttribute(new Float32Array(B), 4));
    g.instanceCount = A.length / 4;
    const mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: standV,
        fragmentShader: standF,
        uniforms: {
          tPhoto: { value: grove.photos[0].texture },
          tFaces: { value: grove.photos[1].texture },
          uCells: { value: new THREE.Vector2(LOOKS * RINGS.length, kinds.length) },
        },
        side: THREE.DoubleSide,
      }),
    );
    mesh.frustumCulled = false;
    this.studio = new THREE.Scene();
    this.studio.add(mesh);
    this.cam = new THREE.Camera();
    stage.renderer.initRenderTarget?.(this.sheet);
    this.shoot();
  }
  // Their pictures are put together again when those of the trees have changed.
  shoot() {
    const r = this.stage.renderer,
      col = r.getClearColor(new THREE.Color()),
      was = r.getClearAlpha();
    r.setClearColor(0, 0);
    r.setRenderTarget(this.sheet);
    r.clear();
    r.render(this.studio, this.cam);
    r.setRenderTarget(null);
    r.setClearColor(col, was);
  }
  #tile(ring, i, j) {
    const row = this.free.pop();
    if (row === undefined) return;
    const { data, base, grove } = this,
      w = RINGS[ring].wide,
      o = row * EACH * 4,
      t = { ring, i, j, row, n: 0, lo: 1e9, hi: -1e9 };
    for (let k = 0; k < EACH; k++) {
      const u = i * SIDE + (k % SIDE),
        v = j * SIDE + Math.floor(k / SIDE),
        h = q => hash(u, v, 890 + ring * 50 + q),
        x = (u + h(1)) * w,
        z = (v + h(2)) * w,
        d = o + k * 4;
      // asked at four places: how many of them have a tree says how full it is
      let p = null,
        full = 0;
      for (let q = 0; q < FULL; q++) {
        const a = (q + h(3)) * (Math.PI / 2),
          s = grove.plant(x + Math.cos(a) * w * 0.35, z + Math.sin(a) * w * 0.35, h(10 + q), h(4));
        if (!s) continue;
        full++;
        if (!p || h(20 + q) < 0.5) p = s;
      }
      data[d + 2] = 0;
      if (!p) continue;
      t.n++;
      t.lo = Math.min(t.lo, p.y);
      t.hi = Math.max(t.hi, p.y);
      data[d] = x - base.x;
      data[d + 1] = z - base.z;
      data[d + 2] = Math.min(1.15, Math.max(0.7, p.size));
      data[d + 3] = p.kind * LOOKS + full - 1 + (h(5) < 0.5 ? FULL : 0) + 0.98 * h(6);
    }
    this.tex.addUpdateRange?.(o, EACH * 4);
    this.tex.needsUpdate = true;
    return t;
  }
  // The rings move with the eye; what comes into them is worked out a little at a time, the nearest first.
  #tend(all, first) {
    const { eye } = this.stage,
      { base, tiles } = this,
      ci = Math.round(eye.x / 96),
      cj = Math.round(eye.z / 96);
    if (this.ci !== ci || this.cj !== cj || Math.abs(first - this.first) > 60) {
      Object.assign(this, { ci, cj, first });
      if (Math.hypot(eye.x - base.x, eye.z - base.z) > 9000) {
        this.base = { x: eye.x, z: eye.z };
        for (const t of tiles.values()) if (t.n) this.free.push(t.row);
        tiles.clear();
      }
      const keep = new Set();
      this.queue = [];
      RINGS.forEach(({ wide, to }, ring) => {
        const s = wide * SIDE,
          a = (ring ? RINGS[ring - 1].to * 0.9 : first) - 100,
          n = Math.ceil(to / s) + 1,
          i0 = Math.floor(eye.x / s),
          j0 = Math.floor(eye.z / s);
        for (let i = i0 - n; i <= i0 + n; i++)
          for (let j = j0 - n; j <= j0 + n; j++) {
            const x = i * s - eye.x,
              z = j * s - eye.z,
              near = Math.hypot(Math.max(x, -x - s, 0), Math.max(z, -z - s, 0)),
              far = Math.hypot(
                Math.max(Math.abs(x), Math.abs(x + s)),
                Math.max(Math.abs(z), Math.abs(z + s)),
              );
            if (near > to + 60 || far < a) continue;
            const k = `${ring},${i},${j}`;
            keep.add(k);
            if (!tiles.has(k)) this.queue.push([near, k, ring, i, j]);
          }
      });
      for (const [k, t] of tiles)
        if (!keep.has(k)) {
          if (t.n) this.free.push(t.row);
          tiles.delete(k);
        }
      this.queue.sort((p, q) => q[0] - p[0]);
    }
    const one = () => {
      const [, k, ...at] = this.queue.pop(),
        t = this.#tile(...at);
      if (!t) return true;
      if (!t.n) this.free.push(t.row); // nothing grows there, which is worth remembering
      tiles.set(k, t);
      return !this.queue.length;
    };
    if (this.queue.length)
      if (all) spare.takes(() => spare.work('far woods', 400, one));
      else spare.work('far woods', 1, one);
  }
  // first: how far off the trees end. From the air that is nearer on the ground, and from higher up there are only stands, then only the colour of the ground.
  update(first, all) {
    const { stage, mesh, box, at } = this,
      { eye, frustum } = stage;
    const lift = stage.lift || 0;
    mesh.visible = this.on && lift < 2600;
    if (!mesh.visible) return;
    this.#tend(all, Math.sqrt(Math.max(0, first * first - lift * lift)));
    const { base } = this;
    this.from.value.set(base.x - eye.x, 0, base.z - eye.z);
    this.begins.value.set(first * 0.8, first * 0.94, 0, 0);
    let n = 0;
    for (const t of this.tiles.values()) {
      if (!t.n) continue;
      const s = RINGS[t.ring].wide * SIDE,
        x = t.i * s - eye.x,
        z = t.j * s - eye.z;
      box.min.set(x - 50, t.lo - eye.y - 40, z - 50);
      box.max.set(x + s + 50, t.hi - eye.y + 70, z + s + 50);
      if (frustum.intersectsBox(box)) at.setXY(n++, t.row, t.ring);
    }
    this.g.instanceCount = n;
    at.clearUpdateRanges();
    at.addUpdateRange(0, n * 2);
    at.needsUpdate = true;
    mesh.visible = n > 0;
  }
}

// People so far off that they are a few dots tall, drawn as pictures of themselves: two triangles each, however many there are.
//
// Nobody draws these pictures beforehand and none are loaded. The first time somebody far off is seen to do something, the game takes a strip of that
// moment from 16 sides, with the same shape and the same movement it draws near by; from then on everybody who does it is that picture. What a picture holds
// is not colours but how much of each dot is cloth, hose, skin, hair, leather or iron, and which way it faces: so everybody keeps their own clothes, and the
// sun, the shadows and the fires of the moment fall on them. Smaller copies of each picture are made by the graphics card, so that the crowd does not
// flicker however small it gets, and melts away at the end instead of ending somewhere.
import * as THREE from 'base/vendor/three.module.min.js';
import * as G from './glsl-folk.js';
import { PART, PARTS } from './moves.js';

export const SIDES = 16,
  ACROSS = 4, // strips side by side on the sheet
  MOST = 10; // moments of one movement
const UP = [4, 25, 50, 72].map(a => (a * Math.PI) / 180), // from how high above it is seen
  WIDE = 24, // dots of one picture
  HIGH = 36,
  DOWN = 64, // 38 MB in all, with the smaller copies
  STALE = 300, // frames without anybody in it, and a strip may be used for something else
  // points that show how much a movement moves: hands, feet, the top of the head
  TIPS = [
    [PART.handL, -0.23, 0.82, 0],
    [PART.handR, 0.23, 0.82, 0],
    [PART.footL, -0.09, 0.03, -0.1],
    [PART.footR, 0.09, 0.03, -0.1],
    [PART.head, 0, 1.75, 0],
  ];
// A point of a body at rest, where row o of the table puts it.
const put = (d, o, part, x, y, z, out) => {
  const q = o + part * 8,
    X = d[q],
    Y = d[q + 1],
    Z = d[q + 2],
    W = d[q + 3],
    a = Y * z - Z * y + W * x,
    b = Z * x - X * z + W * y,
    c = X * y - Y * x + W * z;
  out[0] = x + 2 * (Y * c - Z * b) + d[q + 4];
  out[1] = y + 2 * (Z * a - X * c) + d[q + 5];
  out[2] = z + 2 * (X * b - Y * a) + d[q + 6];
};
// Which moments of a movement are worth a picture: as many as it takes for no hand or foot to jump, at most MOST. rows: how many the table has.
export function moments(d, first, rows, most = MOST) {
  const p = [0, 0, 0],
    q = [0, 0, 0];
  let way = 0;
  for (let i = 0; i < rows; i++) {
    let far = 0;
    for (const [part, x, y, z] of TIPS) {
      put(d, (first + i) * PARTS * 8, part, x, y, z, p);
      put(d, (first + ((i + 1) % rows)) * PARTS * 8, part, x, y, z, q);
      far = Math.max(far, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
    }
    way += far;
  }
  const n = Math.max(1, Math.min(most, rows, Math.round(way / 0.12)));
  return Array.from({ length: n }, (_, i) => first + Math.floor(((i + 0.5) * rows) / n));
}

export class Pictures {
  // g: the shape everybody has out there (crowd.js). One for the whole stage: whoever is far off, in any land, shares it.
  constructor(stage, g) {
    this.stage = stage;
    this.shape = g;
    this.blocks = new Map(); // what is done, by whom of which make, seen from how high: { strips, box, seen, done }
    this.wait = [];
    this.free = Array.from({ length: ACROSS * DOWN }, (_, i) => i);
    this.frame = 0;
    this.later = 0; // when there may be room again
    this.uPx = { value: 1 };
    this.uHard = { value: 0 };
    const o = { count: 2, type: THREE.UnsignedByteType, depthBuffer: true },
      W = WIDE * SIDES;
    this.easel = new THREE.WebGLRenderTarget(W, HIGH * MOST, { ...o, samples: 4, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); // prettier-ignore
    this.sheet = new THREE.WebGLRenderTarget(W * ACROSS, HIGH * DOWN, {
      ...o,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
    });
    this.uniforms = {
      tWhat: { value: this.sheet.textures[0] },
      tFace: { value: this.sheet.textures[1] },
      uCells: { value: new THREE.Vector4(SIDES * ACROSS, DOWN, WIDE, HIGH) },
      uPx: this.uPx,
      uHard: this.uHard,
    };
    // the sitter: every side and moment of one movement at once
    const s = (this.sitter = new THREE.InstancedBufferGeometry());
    for (const k of ['position', 'normal', 'aSkin', 'aTwo']) s.setAttribute(k, g.attributes[k]);
    s.setIndex(g.index);
    this.how = new THREE.InstancedBufferAttribute(new Float32Array(SIDES * MOST * 4), 4);
    this.slot = new THREE.InstancedBufferAttribute(new Float32Array(SIDES * MOST * 2), 2);
    s.setAttribute('aHow', this.how);
    s.setAttribute('aSlot', this.slot);
    this.pose = {
      uFrom: { value: new THREE.Vector3() },
      tPose: { value: null },
      uGear: { value: -1 },
      uKit: { value: new THREE.Vector4() },
      uBox: { value: new THREE.Vector4() },
      uGrid: { value: new THREE.Vector2(SIDES, MOST) },
    };
    this.bake = new THREE.Mesh(
      s,
      stage.mat(G.sitV, G.sitF, this.pose, { side: THREE.DoubleSide, glslVersion: THREE.GLSL3, defines: { MOVES: 1, TABLE: 1, PLAIN: 1, SITS: 1 } }), // prettier-ignore
    );
    // and hanging it up: from the easel to a strip each of the sheet
    const h = new THREE.InstancedBufferGeometry();
    h.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); // prettier-ignore
    h.setIndex([0, 1, 2, 0, 2, 3]);
    this.to = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
    h.setAttribute('aTo', this.to);
    this.hang = new THREE.Mesh(
      h,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: `attribute vec3 aTo;uniform vec2 uStrips;flat varying ivec2 vOff;void main(){vOff=ivec2(aTo.x*${W}.,(aTo.y-aTo.z)*${HIGH}.);gl_Position=vec4((aTo.xy+position.xy)/uStrips*2.-1.,0.,1.);}`,
        fragmentShader: `uniform sampler2D tA,tB;flat varying ivec2 vOff;layout(location=0) out vec4 a;layout(location=1) out vec4 b;void main(){ivec2 p=ivec2(gl_FragCoord.xy)-vOff;a=texelFetch(tA,p,0);b=texelFetch(tB,p,0);}`,
        uniforms: {
          tA: { value: this.easel.textures[0] },
          tB: { value: this.easel.textures[1] },
          uStrips: { value: new THREE.Vector2(ACROSS, DOWN) },
        },
        depthTest: false,
        depthWrite: false,
      }),
    );
    for (const m of [this.bake, this.hang]) m.frustumCulled = false;
    this.flat = new THREE.Camera();
    stage.soon?.(this.bake, { to: this.easel });
    stage.soon?.(this.hang, { to: this.sheet });
    stage.before.push(() => this.#work());
  }
  // How tall a metre is on the screen at one metre's distance, for whoever wants to know if a picture will do.
  get px() {
    const { stage } = this,
      h = stage.target?.height ?? stage.size.h * stage.size.px;
    return (h || 1) / (2 * Math.tan((stage.cam.fov * Math.PI) / 360));
  }
  // The pictures of one movement: table as Moves.table() gives it; skirt: 0 as the shape has it, 1 a tunic, 2 a gown; gear, wear: as for the crowd, only what
  // the shape has; high: how high the eye stands over them, as an angle. null while there are none yet: they are asked for by this.
  of(table, clip, skirt, gear, wear, high) {
    let e = 0;
    while (e < UP.length - 1 && high > (UP[e] + UP[e + 1]) / 2) e++;
    table.id ??= this.tables = (this.tables ?? 0) + 1;
    const key = `${table.id} ${clip} ${skirt} ${gear + wear} ${e}`;
    let b = this.blocks.get(key);
    if (!b) {
      this.blocks.set(
        key,
        (b = { key, table, clip, skirt, gear, wear, e, seen: 0, many: 0, done: false, strips: null }),
      );
      this.wait.push(b);
    }
    if (b.seen !== this.frame) b.many = 0;
    b.seen = this.frame;
    b.many++;
    return b.done ? b : null;
  }
  // As much room as it needs, taken from what nobody has looked at for longest.
  #room(n) {
    if (this.free.length < n) {
      const old = [...this.blocks.values()].filter(b => b.done && this.frame - b.seen > STALE);
      old.sort((a, b) => a.seen - b.seen);
      for (const b of old) {
        if (this.free.length >= n) break;
        this.free.push(...b.strips);
        this.blocks.delete(b.key);
      }
    }
    return this.free.length < n ? null : this.free.splice(0, n);
  }
  // How large a picture has to be: everything they have on and in hand, at every moment, from every side. [half as wide, lowest, highest]
  #box(b, rows) {
    const { position: P, aSkin: S, aTwo: T } = this.shape.attributes,
      d = b.table.texture.image.data,
      worn = b.wear / 16,
      p = [0, 0, 0],
      q = [0, 0, 0],
      c = Math.cos(UP[b.e]),
      s = Math.sin(UP[b.e]);
    let R = 0,
      lo = 1e9,
      hi = -1e9,
      top = 0;
    for (let i = 0; i < P.count; i++) {
      const bone = S.getX(i);
      if (bone > 9.5 && bone < 19.5 ? bone - 10 !== b.gear : bone > 19.5 && !(Math.floor(worn / 2 ** (bone - 20)) % 2)) continue; // prettier-ignore
      const x = P.getX(i),
        z = P.getZ(i),
        k = T.getZ(i);
      let y = P.getY(i);
      if (b.skirt === 2 && bone === 0 && y < 0.95) y = 0.95 - (0.95 - y) * 2.1;
      for (const r of rows) {
        const o = r * PARTS * 8;
        put(d, o, T.getX(i), x, y, z, p);
        if (k > 0) {
          put(d, o, T.getY(i), x, y, z, q);
          for (let j = 0; j < 3; j++) p[j] += (q[j] - p[j]) * k;
        }
        const r1 = Math.hypot(p[0], p[2]);
        R = Math.max(R, r1);
        top = Math.max(top, p[1]);
        lo = Math.min(lo, p[1] * c - r1 * s);
        hi = Math.max(hi, p[1] * c + r1 * s);
      }
    }
    b.tall = top;
    // and a little air round it, so that no neighbour shows when it is small
    const m = (hi - lo) * 0.045;
    return [R * 1.09, lo - m, hi + m];
  }
  // Seen from a height between two of those there are pictures from, it is drawn a little taller or lower, so that nobody jumps from one to the next.
  static stretch(b, high) {
    const a = Math.max(0, high),
      e = UP[b.e],
      r = Math.min(0.35, b.box[0]);
    return (b.tall * Math.cos(a) + r * Math.sin(a)) / (b.tall * Math.cos(e) + r * Math.sin(e));
  }
  #work() {
    const { stage, wait, uHard, uPx } = this;
    this.frame++;
    uPx.value = this.px;
    uHard.value = stage.target && !(stage.target.samples > 0) ? 1 : 0;
    // one movement a frame, whatever most of them are doing first; if there is no room for it, the rest stay bodies until something is free
    if (!wait.length || this.frame < this.later) return;
    this.wait = wait.filter(b => this.frame - b.seen < 6 || (this.blocks.delete(b.key), false));
    if (!this.wait.length) return;
    const b = this.wait.reduce((a, b) => (b.many > a.many ? b : a)),
      [first, rows] = b.table.at[b.clip],
      d = b.table.texture.image.data,
      l = moments(d, first, rows),
      strips = this.#room(l.length);
    if (!strips) return void (this.later = this.frame + 60);
    this.wait.splice(this.wait.indexOf(b), 1);
    b.box = this.#box(b, l);
    const { how, slot, pose, to, easel, sheet, flat } = this,
      n = l.length * SIDES,
      r = stage.renderer;
    for (let j = 0; j < l.length; j++) {
      for (let i = 0; i < SIDES; i++) {
        how.setXYZW(j * SIDES + i, (i * 6.2831853) / SIDES, l[j], 0, 0);
        slot.setXY(j * SIDES + i, i, j);
      }
      to.setXYZ(j, strips[j] % ACROSS, Math.floor(strips[j] / ACROSS), j);
    }
    how.needsUpdate = slot.needsUpdate = to.needsUpdate = true;
    this.sitter.instanceCount = n;
    this.hang.geometry.instanceCount = l.length;
    pose.tPose.value = b.table.texture;
    pose.uGear.value = b.gear + b.wear;
    pose.uKit.value.set(b.skirt === 2 ? 1 : 0, 0, 0, b.skirt ? 3 * 16 + 2 ** 21 : 0); // a tunic of middling length
    pose.uBox.value.set(...b.box, UP[b.e]);
    const was = r.getClearColor(new THREE.Color()),
      alpha = r.getClearAlpha();
    r.setClearColor(0, 0);
    r.setRenderTarget(easel);
    r.clear();
    r.render(this.bake, flat);
    r.setRenderTarget(sheet);
    if (!this.hung) r.clear();
    this.hung = true;
    r.render(this.hang, flat);
    r.setRenderTarget(null);
    r.setClearColor(was, alpha);
    b.strips = strips;
    b.done = true;
    // dots of the picture for a metre, the lesser of across and up
    b.sharp = Math.min(HIGH / (b.box[2] - b.box[1]), WIDE / (2 * b.box[0]));
  }
}

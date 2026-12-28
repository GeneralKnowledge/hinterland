// What people grow in small beds: carrots, onions, cabbages, tea and so on. CROPS says how long each takes, what a bed gives and what it is worth;
// Garden draws whatever beds are near the eye, every plant as far along as its bed is. Corn in open fields is crops.js.
//   const garden = new Garden(stage, (x, z) => height);
//   garden.show([{ id, x, z, yaw, w, d, crop: 'carrots', grown: 0..1 }])     as often as you like: it only builds what has changed
import * as THREE from './vendor/three.module.min.js';
import { COMMON, FRAG } from './glsl.js';
import { WIND, LEAF } from './glsl-green.js';
import { hash } from './random.js';

// days: from sowing to picking, in a year of 96 days; gives: from one bed of about 1.5 by 3.5 m; coin: for one, at a market; feeds: how much of a day one
// feeds a person; sow: from when to when in the year; keeps: how many days it stands ripe; dry: grows in sand that is watered; again: is
// picked and grows on, this far along. row, step: metres between plants, across and along.
export const CROPS = {
  carrots: { one: 'carrot', many: 'carrots', days: 18, gives: 20, coin: 0.5, feeds: 0.25, sow: [0, 0.62], keeps: 14, row: 0.36, step: 0.26, dry: true },
  onions: { one: 'onion', many: 'onions', days: 22, gives: 18, coin: 0.5, feeds: 0.2, sow: [0, 0.55], keeps: 14, row: 0.36, step: 0.24, dry: true },
  cabbages: { one: 'cabbage', many: 'cabbages', days: 22, gives: 11, coin: 1, feeds: 0.5, sow: [0.05, 0.66], keeps: 20, row: 0.62, step: 0.6 },
  turnips: { one: 'turnip', many: 'turnips', days: 15, gives: 14, coin: 0.5, feeds: 0.35, sow: [0, 0.68], keeps: 16, row: 0.46, step: 0.36 },
  beans: { one: 'handful of beans', many: 'handfuls of beans', days: 18, gives: 16, coin: 0.5, feeds: 0.35, sow: [0.05, 0.5], keeps: 8, row: 0.72, step: 0.5, dry: true },
  pumpkins: { one: 'pumpkin', many: 'pumpkins', days: 26, gives: 6, coin: 2, feeds: 1, sow: [0.08, 0.45], keeps: 18, row: 0.8, step: 1.05, dry: true },
  flax: { one: 'bundle of flax', many: 'bundles of flax', days: 24, gives: 7, coin: 1.5, feeds: 0, sow: [0, 0.45], keeps: 8, row: 0.19, step: 0.17 },
  tea: { one: 'packet of tea', many: 'packets of tea', days: 14, gives: 5, coin: 2, feeds: 0, sow: [0, 0.7], keeps: 60, row: 0.78, step: 0.74, again: 0.45 },
}; // prettier-ignore
export const named = (crop, n) => `${n === 1 ? 'one' : n} ${n === 1 ? CROPS[crop].one : CROPS[crop].many}`;

// ------------------------------------------------------------------ the plants, each about as big as it is when it is ripe
class Leaves {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.s = [];
  }
  tri(a, b, c, col, sway = [0, 0, 0], tip = col) {
    const u = b.map((v, i) => v - a[i]),
      w = c.map((v, i) => v - a[i]);
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(...n) || 1;
    n = n.map(v => (v / l) * (n[1] < 0 ? -1 : 1));
    this.p.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.n.push(n[0] * 0.6, n[1] * 0.6 + 0.4, n[2] * 0.6);
    this.c.push(...col, ...col, ...tip);
    this.s.push(...sway);
  }
  // A leaf that grows from (r0, y0) out to (r1, y1) in direction a, w wide, folded a little along the middle.
  leaf(a, r0, y0, r1, y1, w, col, tip, { rise = 0.04, fold = 0.2 } = {}) {
    const c = Math.cos(a),
      s = Math.sin(a),
      P = (r, y, q) => [c * r - s * q, y, s * r + c * q],
      rm = r0 + (r1 - r0) * 0.55,
      ym = y0 + (y1 - y0) * 0.6 + rise,
      A = P(r0, y0, 0),
      M = P(rm, ym, 0),
      L = P(rm, ym + w * fold, w / 2),
      R = P(rm, ym + w * fold, -w / 2),
      T = P(r1, y1, 0),
      k = y1 * 0.8;
    this.tri(A, L, M, col, [0, k * 0.5, k * 0.5]);
    this.tri(A, M, R, col, [0, k * 0.5, k * 0.5]);
    this.tri(L, M, T, col, [k * 0.5, k * 0.5, k], tip);
    this.tri(M, R, T, col, [k * 0.5, k * 0.5, k], tip);
  }
  blob(x, y, z, rx, ry, col, top = col, n = 6, m = 3) {
    const at = (i, j) => {
      const t = (j / m) * Math.PI,
        a = ((i + (j % 2) * 0.5) / n) * 6.283;
      return [x + Math.sin(t) * Math.cos(a) * rx, y - Math.cos(t) * ry, z + Math.sin(t) * Math.sin(a) * rx];
    };
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const q = j / m > 0.4 ? top : col;
        if (j < m - 1)
          this.tri(at(i, j), at(i + (j % 2 ? 1 : 0), j + 1), at(i + 1 + (j % 2 ? 0 : 0), j + 1), q);
        if (j > 0) this.tri(at(i, j), at(i + 1, j), at(i + (j % 2 ? 1 : 0), j + 1), q);
      }
  }
  stick(x, z, h, r, col, lx = 0, lz = 0) {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094,
        b = a + 2.094,
        A = [x + r * Math.cos(a), 0, z + r * Math.sin(a)],
        B = [x + r * Math.cos(b), 0, z + r * Math.sin(b)],
        up = p => [p[0] + lx, h, p[2] + lz];
      this.tri(A, B, up(B), col);
      this.tri(A, up(B), up(A), col);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry(),
      f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.p, 3));
    g.setAttribute('normal', f(this.n, 3));
    g.setAttribute('aHue', f(this.c, 3));
    g.setAttribute('aSway', f(this.s, 1));
    return g;
  }
}
const h = (i, k) => hash(i, k, 1621),
  GREEN = [0.045, 0.1, 0.022],
  LIGHT = [0.12, 0.2, 0.05],
  BLUE = [0.07, 0.125, 0.075],
  PALE = [0.2, 0.27, 0.12];
const SHAPES = {
  carrots(l) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        r = 0.09 + 0.1 * h(i, 1);
      l.leaf(a, 0.008, 0.02, r, 0.2 + 0.13 * h(i, 2), 0.075, [0.05, 0.12, 0.022], [0.11, 0.21, 0.045], { rise: 0.05 });
    }
    l.blob(0, 0.01, 0, 0.03, 0.028, [0.55, 0.17, 0.022], [0.6, 0.2, 0.03], 5, 2);
  },
  onions(l) {
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4;
      l.leaf(a, 0.01, 0.03, 0.06 + 0.12 * h(i, 3), 0.3 + 0.12 * h(i, 4), 0.022, BLUE, [0.13, 0.2, 0.1], { rise: 0.1, fold: 0.5 });
    }
    l.blob(0, 0.025, 0, 0.045, 0.045, [0.36, 0.2, 0.07], [0.42, 0.27, 0.11], 6, 3);
  },
  cabbages(l) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        k = i / 9;
      l.leaf(a, 0.05, 0.03, 0.28 - 0.12 * k, 0.1 + 0.13 * k, 0.24 - 0.05 * k, [0.055, 0.115, 0.055], [0.11, 0.18, 0.09], { rise: 0.05, fold: 0.18 });
    }
    l.blob(0, 0.12, 0, 0.125, 0.11, [0.13, 0.22, 0.09], [0.21, 0.31, 0.14], 7, 4);
  },
  turnips(l) {
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      l.leaf(a, 0.02, 0.07, 0.15 + 0.08 * h(i, 5), 0.17 + 0.1 * h(i, 6), 0.095, GREEN, LIGHT, { rise: 0.09 });
    }
    l.blob(0, 0.035, 0, 0.062, 0.055, [0.55, 0.5, 0.42], [0.3, 0.075, 0.2], 7, 3);
  },
  beans(l) {
    l.stick(0, 0, 1.75, 0.014, [0.14, 0.1, 0.06], 0.05, 0.03);
    for (let i = 0; i < 17; i++) {
      const a = i * 2.1,
        y = 0.12 + i * 0.092;
      l.leaf(a, 0.02, y, 0.17 + 0.06 * h(i, 7), y - 0.03, 0.13, GREEN, LIGHT, { rise: 0.05 });
      if (i % 3 === 1) l.tri([0.05 * Math.cos(a + 1), y, 0.05 * Math.sin(a + 1)], [0.09 * Math.cos(a + 1.2), y, 0.09 * Math.sin(a + 1.2)], [0.08 * Math.cos(a + 1), y - 0.16, 0.08 * Math.sin(a + 1)], PALE); // prettier-ignore
    }
  },
  pumpkins(l) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        r = 0.2 + 0.32 * h(i, 8);
      l.leaf(a, r * 0.5, 0.1, r + 0.18, 0.13 + 0.07 * h(i, 9), 0.26, GREEN, [0.09, 0.16, 0.035], { rise: 0.09, fold: 0.12 });
    }
    l.blob(0.1, 0.12, 0.05, 0.18, 0.135, [0.5, 0.17, 0.02], [0.6, 0.24, 0.035], 9, 4);
    l.stick(0.1, 0.05, 0.29, 0.016, GREEN);
  },
  flax(l) {
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7,
        x = 0.04 * Math.cos(a),
        z = 0.04 * Math.sin(a),
        y = 0.56 + 0.16 * h(i, 10);
      l.tri([x - 0.006, 0, z], [x + 0.006, 0, z], [x * 1.8, y, z * 1.8], GREEN, [0, 0, 0.5], [0.16, 0.2, 0.08]);
      l.leaf(a, 0.0, y * 0.5, 0.06, y * 0.62, 0.012, GREEN, LIGHT);
      for (const q of [0, 1.571]) {
        const c = Math.cos(q) * 0.024,
          s = Math.sin(q) * 0.024;
        l.tri([x * 1.8 - c, y, z * 1.8 - s], [x * 1.8 + c, y, z * 1.8 + s], [x * 1.8, y + 0.02, z * 1.8], [0.13, 0.19, 0.52], [0.5, 0.5, 0.5], [0.22, 0.3, 0.62]);
      }
    }
  },
  tea(l) {
    l.stick(0, 0, 0.35, 0.02, [0.09, 0.065, 0.045]);
    for (let i = 0; i < 46; i++) {
      const y = 1 - i / 46,
        a = i * 2.4,
        r = Math.sqrt(1 - y * y),
        x = r * 0.33,
        Y = 0.24 + 0.44 * y,
        young = y > 0.62;
      l.leaf(a, x * 0.8, Y, x + 0.09, Y + (young ? 0.1 : 0.03), 0.085, young ? [0.075, 0.15, 0.028] : [0.018, 0.048, 0.014], young ? [0.17, 0.27, 0.055] : [0.045, 0.092, 0.024], { rise: 0.02 }); // prettier-ignore
    }
  },
}; // prettier-ignore
const cropV = /* glsl */ `
${COMMON}
${WIND}
uniform float uHorizon;attribute vec3 aHue;attribute float aSway;attribute vec4 aHow; // how far along, how far it has yellowed, a number of its own
varying vec3 vP,vN,vC;varying float vS,vH;
void main(){
  vec4 at=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float d=length(at.xyz),show=1.-smoothstep(uReachG*.8,uReachG,d*(.85+.3*aHow.z));
  if(show<=0.){gl_Position=vec4(0.,0.,2.,1.);return;}
  vec3 p=(modelMatrix*instanceMatrix*vec4(position*show,1.)).xyz;vec2 w=uCamMod+at.xz;
  p.xz+=(uBreeze.xy*(gustAt(w)*1.1-.12)*uBreeze.z+vec2(sin(uTime*2.3+aHow.z*40.),cos(uTime*1.9+aHow.z*60.))*.06*(.4+uBreeze.z))*aSway*.5*aHow.x;
  vP=p;vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vH=clamp(position.y*3.,0.,1.);
  vC=mix(aHue,vec3(.30,.22,.075)*(.4+dot(aHue,vec3(1.4))),aHow.y)*(.82+.36*aHow.z);
  float s0=softSand(vP.xz,vP.y+uCam.y);if(s0>0.)s0*=builtShadow(vP,vec3(0.,1.,0.));vS=s0;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`.replace('uniform float uHorizon;', 'uniform float uHorizon,uReachG;');
const cropF = /* glsl */ `
${FRAG}
${LEAF}
varying vec3 vP,vN,vC;varying float vS,vH;
void main(){vec3 n=normalize(vN);gl_FragColor=vec4(film(air(leafLight(vC,n,-normalize(vP),vS,.4+.6*vH,.8),vP)),1.);}`;

const m4 = new THREE.Matrix4(),
  q4 = new THREE.Quaternion(),
  v3 = new THREE.Vector3(),
  s3 = new THREE.Vector3(),
  up = new THREE.Vector3(0, 1, 0);
export class Garden {
  // ground(x, z): how high it is there. reach: how far off a plant is drawn.
  constructor(stage, ground, { reach = 85 } = {}) {
    Object.assign(this, { stage, ground, reach, amount: 1, sig: '', from: { x: 0, y: 0, z: 0 } });
    this.mat = stage.mat(cropV, cropF, { uReachG: { value: reach } }, { side: THREE.DoubleSide });
    this.sets = {};
    for (const k in CROPS) {
      const l = new Leaves();
      SHAPES[k](l);
      this.sets[k] = { geometry: l.geometry(), mesh: null, e: null, room: 0 };
      this.#room(k, 8);
    }
  }
  #room(k, n) {
    const S = this.sets[k];
    if (S.room >= n) return S;
    if (S.e) {
      this.stage.take(S.e);
      S.mesh.dispose();
    }
    S.room = Math.ceil((n * 1.3) / 16) * 16;
    const g = S.geometry.clone();
    S.how = new THREE.InstancedBufferAttribute(new Float32Array(S.room * 4), 4);
    g.setAttribute('aHow', S.how);
    S.mesh = new THREE.InstancedMesh(g, this.mat, S.room);
    S.mesh.frustumCulled = false;
    S.mesh.count = 0;
    S.mesh.visible = false;
    S.mesh.renderOrder = 2;
    S.e = this.stage.put(S.mesh, this.from, false);
    return S;
  }
  // The beds there are. Those out of reach are left out; the others are planted again only when one has grown on visibly.
  show(beds) {
    const { eye } = this.stage,
      l = beds.filter(
        b => b.crop && b.grown > 0.02 && Math.hypot(b.x - eye.x, b.z - eye.z) < this.reach + 12,
      ),
      sig = l.map(b => b.id + b.crop + Math.round(Math.min(1, b.grown) * 14) + (b.old ? 'o' : '')).join();
    if (sig === this.sig) return;
    this.sig = sig;
    const { from } = this,
      by = {};
    if (l.length) Object.assign(from, { x: l[0].x, y: this.ground(l[0].x, l[0].z), z: l[0].z });
    for (const b of l) (by[b.crop] ??= []).push(b);
    for (const k in this.sets) {
      const all = by[k] ?? [],
        C = CROPS[k],
        rows = b => Math.max(1, Math.floor((b.w - 0.1) / C.row)),
        steps = b => Math.max(1, Math.floor((b.d - 0.1) / C.step)),
        S = this.#room(k, all.reduce((n, b) => n + rows(b) * steps(b), 0)); // prettier-ignore
      let n = 0;
      for (const b of all) {
        const R = rows(b),
          T = steps(b),
          c = Math.cos(b.yaw),
          s = Math.sin(b.yaw),
          id = Math.round(b.x * 7 + b.z * 13),
          g = Math.min(1, b.grown);
        for (let i = 0; i < R; i++)
          for (let j = 0; j < T; j++) {
            const e = id + i * 31 + j,
              r = q => hash(e, q, 1622);
            if (r(1) < 0.06) continue; // not everything comes up
            const u = ((i + 0.5) / R - 0.5) * b.w + (r(2) - 0.5) * C.row * 0.3,
              v = ((j + 0.5) / T - 0.5) * b.d + (r(3) - 0.5) * C.step * 0.35,
              x = b.x + u * c + v * s,
              z = b.z - u * s + v * c,
              size = (0.12 + 0.88 * g ** 0.8) * (0.8 + 0.35 * r(4));
            q4.setFromAxisAngle(up, r(5) * 6.283);
            m4.compose(
              v3.set(x - from.x, this.ground(x, z) + (b.high ?? 0.1) - from.y, z - from.z),
              q4,
              s3.set(size, size, size),
            );
            S.mesh.setMatrixAt(n, m4);
            S.how.setXYZW(n, g, b.old ? 0.55 + 0.4 * r(6) : 0.12 * r(6), r(7), 0);
            n++;
          }
      }
      S.mesh.count = n;
      S.mesh.visible = n > 0;
      S.mesh.instanceMatrix.needsUpdate = S.how.needsUpdate = true;
    }
  }
}

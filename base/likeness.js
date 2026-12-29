// A face laid over a face. The heads of the game are plain: this puts what a picture of somebody has in it (lids, brows, wrinkles, the shape of a mouth) on the
// very surface of such a head, wherever it is turned, so that hair, hat and light stay as they are. Only what is finer than the light on the picture is taken.
//   const l = new Likeness();  const m = l.on(crowd, id, face, eye)      a mesh over their face, as seen from the eye; drawn.take({ over: m }) has it on the plate; m.geometry.dispose() when done
// face: { pic: an image or a canvas, turn: how far the head in it is turned to the left of the picture (rad), marks: [[x, y] …] of its left eye (as one sees it),
//         right eye, the tip of the nose, the middle of the mouth and of the chin, 0 to 1 from the upper left corner }
import * as THREE from './vendor/three.module.min.js';
import { front } from './anatomy.js';
import { PART } from './moves.js';

const { sin, cos, min, max, hypot, atan2 } = Math,
  HEAD = [0, 1.655, -0.012], // where a head has its middle, on somebody who stands still (crowd.js)
  WHERE = [-0.0315, 0.0315, 0, 0, 0],
  HIGH = [0.011, 0.011, -0.024, -0.0567, -0.108],
  smooth = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x));

// Least squares for p = a X + b y + c
function fit(rows, to) {
  const A = [0, 1, 2].map(i => [0, 1, 2].map(j => rows.reduce((s, r) => s + r[i] * r[j], 0))),
    B = [0, 1, 2].map(i => rows.reduce((s, r, n) => s + r[i] * to[n], 0)),
    det = m =>
      m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
      m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
      m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]),
    d = det(A);
  return [0, 1, 2].map(k => det(A.map((r, i) => r.map((v, j) => (j === k ? B[i] : v)))) / d);
}

// Where somebody's head is, and which way it looks: { x, y, z, way }
export const headOf = (crowd, id) => crowd.stuck(id, { part: PART.head, at: HEAD, way: [0, 0, -0.1] });

// And how upright they hold it, 1 for quite.
export const upright = (crowd, id) => {
  const h = crowd.stuck(id, { part: PART.head, at: HEAD, way: [0, 0.1, 0] });
  return h ? h.way[1] / 0.1 : 1;
};

export class Likeness {
  constructor() {
    this.made = new Map(); // pictures, made ready
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tF: { value: null }, tZ: { value: null }, uNF: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() } }, // prettier-ignore
      vertexShader: `attribute float aOn;varying vec2 vU;varying vec3 vP;varying float vOn;void main(){vU=uv;vOn=aOn;vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}`,
      // red: how light, green: how much ink, blue: how much of what was there before counts for nothing. Nothing where hair or a hat is before it, and at the edge
      // of the face, where the line of the cheek is that of the head
      fragmentShader: `precision highp float;uniform sampler2D tF,tZ;uniform vec2 uNF,uSize;varying vec2 vU;varying vec3 vP;varying float vOn;
void main(){float z=texture2D(tZ,gl_FragCoord.xy/uSize).x,d=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));if(-vP.z-d>.012)discard;
vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));float on=vOn*smoothstep(.12,.42,abs(dot(n,normalize(vP))));gl_FragColor=vec4(texture2D(tF,vU).rg,on,1.);}`,
      side: THREE.DoubleSide,
    });
  }
  // Red: how light it is beside the whole of the face, half is as light; green: the lines, what is darker than what lies close by.
  #ready({ pic, marks }) {
    let t = this.made.get(pic);
    if (t) return t;
    const w = pic.width,
      h = pic.height,
      c = Object.assign(document.createElement('canvas'), { width: w, height: h }),
      q = c.getContext('2d', { willReadFrequently: true });
    q.drawImage(pic, 0, 0);
    const im = q.getImageData(0, 0, w, h),
      d = im.data,
      l = new Float32Array(w * h),
      e = hypot((marks[1][0] - marks[0][0]) * w, (marks[1][1] - marks[0][1]) * h),
      even = (l, r) => [0, 1, 2].reduce(l => across(across(l, w, h, r), h, w, r), l);
    for (let i = 0; i < l.length; i++)
      l[i] = ((d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255) ** 2.2;
    const far = even(l, Math.round(0.55 * e)),
      by = even(l, Math.max(1, Math.round(0.11 * e))),
      soft = even(l, Math.max(1, Math.round(0.035 * e)));
    for (let i = 0; i < l.length; i++) {
      const line = 1 - (l[i] + 0.006) / (by[i] + 0.006),
        dark = 1 - (soft[i] + 0.01) / (far[i] + 0.01);
      d[i * 4] = 255 * min(1, (0.5 * (soft[i] + 0.01)) / (far[i] + 0.01));
      d[i * 4 + 1] = 255 * min(1, 0.95 * smooth(0.04, 0.6, line) + 0.3 * smooth(0.6, 1, dark));
      d[i * 4 + 2] = 0;
    }
    q.putImageData(im, 0, 0);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    t.flipY = false;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    this.made.set(pic, t);
    return t;
  }
  on(crowd, id, face, eye) {
    const at = p => {
        const r = [p[0] + HEAD[0], p[1] + HEAD[1], HEAD[2] - p[2]],
          q = crowd.stuck(id, { part: PART.head, at: r, way: [0, 0, -0.1] });
        return q && [q.x - eye.x, q.y - eye.y, q.z - eye.z, q.way];
      },
      mid = at([0, 0, 0]);
    if (!mid) return null;
    // which way they look, as whoever draws sees it: to their left or to their right
    const a = atan2(mid[3][0], mid[3][2]) - atan2(-mid[0], -mid[2]),
      right = sin(a) > 0, // of the picture
      { p, rows } = front(),
      s = sin(face.turn),
      c = cos(face.turn),
      // of a point of the head: how far to the right, as in the picture. A head looks along -z, so its own right hand is on the left
      side = ([x, , z]) => (right ? x : -x) * c - z * s,
      seen = WHERE.map((x, i) => {
        const z = p.reduce((b, v) =>
          hypot(v[0] - x, v[1] - HIGH[i]) < hypot(b[0] - x, b[1] - HIGH[i]) ? v : b,
        )[2];
        return [x * c - z * s, HIGH[i], 1];
      }),
      U = fit(
        seen,
        face.marks.map(m => m[0]),
      ),
      V = fit(
        seen,
        face.marks.map(m => m[1]),
      ),
      pos = [],
      uv = [],
      on = [],
      idx = [];
    for (const v of p) {
      const X = side(v),
        q = at(v.map((e, i) => (i === 2 ? e + 0.001 : e)));
      pos.push(q[0], q[1], q[2]);
      uv.push(U[0] * X + U[1] * v[1] + U[2], V[0] * X + V[1] * v[1] + V[2]);
      // the middle of the face, and nothing of the ears, the hair and the neck
      on.push(smooth(0.074, 0.05, Math.abs(v[0])) * smooth(-0.112, -0.092, v[1]) * smooth(0.075, 0.05, v[1]));
    }
    for (let j = 0; j + 1 < p.length / rows; j++)
      for (let i = 0; i + 1 < rows; i++) {
        const n = j * rows + i;
        idx.push(n, n + 1, n + rows, n + 1, n + rows + 1, n + rows);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 1));
    g.setIndex(idx);
    this.mat.uniforms.tF.value = this.#ready(face);
    const m = new THREE.Mesh(g, this.mat);
    m.frustumCulled = false;
    return m;
  }
}
// Rows evened out over r points each way, and turned on their side.
function across(l, w, h, r) {
  const o = new Float32Array(l.length);
  for (let y = 0; y < h; y++) {
    let s = 0;
    const at = x => l[y * w + min(w - 1, max(0, x))];
    for (let x = -r; x <= r; x++) s += at(x);
    for (let x = 0; x < w; x++) {
      o[x * h + y] = s / (2 * r + 1);
      s += at(x + r + 1) - at(x - r);
    }
  }
  return o;
}

// The small things of a face, for a drawing of somebody. The heads of the game are plain, with two dots and a line; whoever draws looks longer than that. This draws
// lids, brows, a nose, a mouth and what the years have done, in a few strokes of the pen, no two people alike, and lays them on the very surface of the head,
// wherever it is turned. Hair, hat, beard and light stay as they are.
// fine: with the shade in it as well, for whoever can draw that: under the brows, beside the nose, below the lip. lit: which side the light is on, 1 or -1
//   const l = new Likeness();  const m = l.on(crowd, id, { k, age, she }, eye, tall)      a mesh over their face, as seen from the eye; drawn.take({ over: m }) has it on the plate; m.geometry.dispose() when done
// k: who it is; the same k is always the same face.
import * as THREE from './vendor/three.module.min.js';
import { front } from './anatomy.js';
import { PART } from './moves.js';
import { hash } from './random.js';

const { min, max, abs, PI } = Math,
  HEAD = [0, 1.655, -0.012], // where a head has its middle, on somebody who stands still (crowd.js)
  WIDE = 0.18, // metres of a head on the sheet that is laid over it: from so far below its middle to so far above
  LOW = -0.125,
  HIGH = 0.085,
  FINE = 3200, // points for a metre
  smooth = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x));

// A point of the head at rest, as it is on somebody so tall: heads differ less than people do (glsl-folk.js).
const NECK = [0, 1.5, 0.01],
  on = (tall, p) => p.map((v, i) => NECK[i] + (v - NECK[i]) * min(1.5, max(0.88, tall ** -0.7))),
  part = (crowd, id, tall, p, way = [0, 0, -0.1]) =>
    crowd.stuck(id, { part: PART.head, at: on(tall, p), way });
// Where somebody's head is, and which way it looks: { x, y, z, way }
export const headOf = (crowd, id, tall = 1) => part(crowd, id, tall, HEAD);
// And how upright they hold it, 1 for quite.
export const upright = (crowd, id) => {
  const h = part(crowd, id, 1, HEAD, [0, 0.1, 0]);
  return h ? h.way[1] / 0.1 : 1;
};

// One face, as ink on black: how much of it there is. Everything in metres from the middle of the head; to the right as whoever draws sees it.
function strokes({ k = 1, age = 30, she = 0, fine = 0, lit: side }) {
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(WIDE * FINE), height: Math.round((HIGH - LOW) * FINE) }), // prettier-ignore
    q = c.getContext('2d'),
    u = n => hash(k, n, 3041),
    v = n => 2 * u(n) - 1,
    old = smooth(34, 72, age),
    young = smooth(16, 6, age);
  let n = 100;
  q.fillStyle = '#000';
  q.fillRect(0, 0, c.width, c.height);
  q.lineCap = q.lineJoin = 'round';
  // A stroke through some points, thick in the middle and thin where the pen comes and goes. w in millimetres
  const pen = (points, w, dark = 1) => {
      const p = points.map(([x, y]) => [x + 0.0004 * v(n++), y + 0.0004 * v(n++)]),
        at = t => {
          const s = t * (p.length - 1),
            i = min(p.length - 2, Math.floor(s)),
            f = s - i,
            [a, b, d, e] = [p[max(0, i - 1)], p[i], p[i + 1], p[min(p.length - 1, i + 2)]];
          return [0, 1].map(j => 0.5 * (2 * b[j] + (d[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * f * f + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * f ** 3)); // prettier-ignore
        },
        N = 26;
      q.strokeStyle = `rgb(${[1, 1, 1].map(() => Math.round(255 * min(1, dark * 1.3)))})`;
      for (let i = 0; i < N; i++) {
        const [a, b] = [at(i / N), at((i + 1) / N)];
        q.lineWidth = (w / 880) * FINE * (0.45 + 0.55 * Math.sin(PI * min(1, (i + 1.5) / (N + 1))));
        q.beginPath();
        q.moveTo((a[0] + WIDE / 2) * FINE, (HIGH - a[1]) * FINE);
        q.lineTo((b[0] + WIDE / 2) * FINE, (HIGH - b[1]) * FINE);
        q.stroke();
      }
    },
    sly = 0.0016 * v(1), // the outer corner of the eye, up or down
    open = 0.0052 + 0.0012 * v(2) - 0.0014 * old + 0.0016 * young,
    brow = 0.0305 + 0.0025 * v(3) + (she ? 0.0015 : 0),
    bow = 0.004 + 0.003 * v(4),
    thick = (she ? 1.5 : 2.3) + 0.6 * v(5) - 0.7 * young,
    mouth = 0.0215 + 0.0025 * v(6) - 0.004 * young,
    glad = 0.0022 * v(7) - 0.0012 * old,
    nose = 0.0125 + 0.0018 * v(8) - 0.003 * young,
    lit = side ?? (u(9) < 0.5 ? -1 : 1); // of the bridge of a nose one draws one side
  for (const s of [-1, 1]) {
    const x = d => s * d,
      E = 0.0112;
    pen([[x(0.0145), brow - 0.003], [x(0.026), brow + bow * 0.6], [x(0.038), brow + bow * 0.8], [x(0.05), brow - 0.004 - 0.002 * old]], thick, 0.85); // prettier-ignore
    if (!she) pen([[x(0.017), brow - 0.0015], [x(0.03), brow + bow * 0.6 + 0.0012], [x(0.043), brow + 0.001]], thick * 0.6, 0.6); // prettier-ignore
    // the eye: a dark ball under a heavy lid, a light line below it
    q.save();
    q.beginPath();
    const g = (a, b) => [(x(a) + WIDE / 2) * FINE, (HIGH - b) * FINE];
    q.moveTo(...g(0.02, E - 0.002));
    q.quadraticCurveTo(...g(0.032, E + open * 1.6), ...g(0.0445, E + sly));
    q.quadraticCurveTo(...g(0.032, E - open * 1.15), ...g(0.02, E - 0.002));
    q.clip();
    for (const [r, d] of [
      [0.0047, 0.85],
      [0.0022, 1],
    ]) {
      q.fillStyle = `rgb(${[1, 1, 1].map(() => 255 * d)})`;
      q.beginPath();
      q.arc(...g(0.0318, E + 0.0008), r * FINE, 0, 7);
      q.fill();
    }
    q.restore();
    pen([[x(0.0195), E - 0.0025], [x(0.026), E + open * 0.75], [x(0.034), E + open * 0.85], [x(0.0465), E + sly - 0.0008]], she ? 1.5 : 1.25, 1); // prettier-ignore
    pen(
      [
        [x(0.024), E - open * 0.55],
        [x(0.033), E - open * 0.72],
        [x(0.043), E + sly - 0.002],
      ],
      0.65,
      0.5,
    );
    pen(
      [
        [x(0.0215), E + open * 1.05],
        [x(0.031), E + open * 1.45],
        [x(0.044), E + open * 0.8],
      ],
      0.65,
      0.4,
    );
    // the nose
    pen(
      [
        [x(nose - 0.0015), -0.0205],
        [x(nose + 0.002), -0.0265],
        [x(nose - 0.002), -0.0315],
      ],
      0.95,
      0.7,
    );
    pen(
      [
        [x(0.0035), -0.0318],
        [x(0.0072), -0.0302],
        [x(0.0095), -0.0322],
      ],
      1.5,
      0.9,
    );
    // what the years do
    if (old > 0.12) pen([[x(nose + 0.004), -0.028], [x(0.0235), -0.04], [x(0.0285), -0.0555]], 0.6 + 0.6 * old, 0.3 + 0.5 * old); // prettier-ignore
    if (old > 0.25) pen([[x(0.022), E - open - 0.004], [x(0.032), E - open - 0.0065], [x(0.042), E - open - 0.003]], 0.6, 0.55 * old); // prettier-ignore
    if (old > 0.3)
      for (let i = 0; i < 1 + 2 * old; i++) pen([[x(0.0495), E + 0.003 - 0.004 * i], [x(0.057), E + 0.0055 - 0.006 * i]], 0.6, 0.6 * old); // prettier-ignore
    if (old > 0.6)
      pen(
        [
          [x(0.046), -0.024],
          [x(0.041), -0.04],
          [x(0.043), -0.056],
        ],
        0.7,
        0.5 * old,
      );
    if (old > 0.2 && u(10) < 0.7)
      pen(
        [
          [x(0.004 + 0.002 * u(11)), 0.024],
          [x(0.005), 0.034],
        ],
        0.8,
        0.35 + 0.4 * old,
      );
  }
  pen(
    [
      [lit * 0.0085, 0.019],
      [lit * 0.0065, 0.004],
      [lit * 0.008, -0.013],
    ],
    0.7,
    0.42,
  );
  if (old > 0.28)
    for (let i = 0; i < 1 + 2.2 * old; i++) {
      const y = 0.046 + 0.0085 * i + 0.002 * v(20 + i),
        w = 0.034 - 0.004 * i + 0.006 * v(30 + i);
      pen([[-w, y - 0.001], [-w * 0.3, y + 0.0015], [w * 0.4, y + 0.0004], [w, y - 0.0012]], 0.7, 0.28 + 0.35 * old); // prettier-ignore
    }
  // the mouth: where the lips meet, the shade under the lower one, and hardly anything of the upper
  const M = -0.0567;
  pen(
    [
      [-mouth, M + glad],
      [-0.009, M + 0.0008],
      [0, M - 0.0008],
      [0.009, M + 0.0008],
      [mouth, M + glad],
    ],
    1.35,
    0.95,
  );
  pen(
    [
      [-0.0095, M - 0.0098],
      [0, M - 0.0113],
      [0.0095, M - 0.0098],
    ],
    she ? 1.5 : 1.2,
    0.6,
  );
  const lip = (she ? 0.0068 : 0.0052) - 0.002 * old;
  pen([[-mouth * 0.75, M + 0.0025], [-0.005, M + lip], [0, M + lip - 0.0012], [0.005, M + lip], [mouth * 0.75, M + 0.0025]], 0.6, she ? 0.6 : 0.4); // prettier-ignore
  if (u(12) < 0.6)
    pen(
      [
        [-0.007, -0.083],
        [0, -0.0815],
        [0.007, -0.083],
      ],
      0.7,
      0.35,
    );
  return shaded(c, fine, lit, old);
}
// Red is for the shade, so that it can be hatched and not drawn.
function shaded(c, fine, lit, old) {
  const q = c.getContext('2d'),
    im = q.getImageData(0, 0, c.width, c.height),
    s = Object.assign(document.createElement('canvas'), { width: c.width, height: c.height }),
    g = s.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, s.width, s.height);
  g.globalCompositeOperation = 'lighter';
  const round = (x, y, a, b, dark) => {
    g.save();
    g.translate((x + WIDE / 2) * FINE, (HIGH - y) * FINE);
    g.scale(a * FINE, b * FINE);
    const w = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const u of [0, 0.35, 0.7, 1]) w.addColorStop(u, `rgba(255,255,255,${dark * (1 - u * u) ** 1.5})`);
    g.fillStyle = w;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  };
  if (fine) {
    for (const e of [-1, 1]) {
      round(e * 0.026, 0.0195, 0.02, 0.0105, 0.5);
      round(e * 0.031, 0.002, 0.017, 0.006, 0.18 + 0.25 * old);
      round(e * 0.011, -0.031, 0.007, 0.005, 0.4);
      round(e * 0.046, -0.035, 0.018, 0.028, (e === lit ? 0.08 : 0.4) + 0.2 * old); // the cheek
      round(e * 0.062, 0.025, 0.016, 0.034, e === lit ? 0.06 : 0.42);
    }
    round(-lit * 0.0115, -0.006, 0.009, 0.03, 0.5);
    round(0, -0.0375, 0.014, 0.0065, 0.5);
    round(0, -0.0535, 0.019, 0.004, 0.34); // the upper lip lies in the shade
    round(0, -0.0705, 0.015, 0.0055, 0.6);
    round(-lit * 0.02, -0.088, 0.03, 0.014, 0.5);
  }
  const { data } = g.getImageData(0, 0, s.width, s.height);
  for (let i = 0; i < data.length; i += 4) im.data[i] = data[i];
  q.putImageData(im, 0, 0);
  return c;
}

export class Likeness {
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tF: { value: null }, tZ: { value: null }, uNF: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() } }, // prettier-ignore
      vertexShader: `attribute float aOn;varying vec2 vU;varying vec3 vP;varying float vOn;void main(){vU=uv;vOn=aOn;vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}`,
      // red: how much shade; green: how much ink; blue: how much of what was there before counts for nothing. Nothing where hair, a beard or a hat is
      // before it, and at the edge of the face, where the line of the cheek is that of the head
      fragmentShader: `precision highp float;uniform sampler2D tF,tZ;uniform vec2 uNF,uSize;varying vec2 vU;varying vec3 vP;varying float vOn;
void main(){float z=texture2D(tZ,gl_FragCoord.xy/uSize).x,d=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));if(-vP.z-d>mix(.016,.0075,smoothstep(.40,.50,vU.y)))discard; // the brows of the head itself stand out

vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));float on=vOn*smoothstep(.12,.42,abs(dot(n,normalize(vP))));vec4 f=texture2D(tF,vU);gl_FragColor=vec4(f.r,f.g,on,1.);}`,
      side: THREE.DoubleSide,
    });
  }
  on(crowd, id, who, eye, tall = 1) {
    if (!headOf(crowd, id)) return null;
    const at = p => {
        const q = part(crowd, id, tall, [p[0] + HEAD[0], p[1] + HEAD[1], HEAD[2] - p[2]]); // prettier-ignore
        return [q.x - eye.x, q.y - eye.y, q.z - eye.z];
      },
      { p, rows } = front(),
      pos = [],
      uv = [],
      weight = [],
      idx = [];
    for (const [x, y, z] of p) {
      pos.push(...at([x, y, z + 0.001]));
      uv.push(0.5 - x / WIDE, (HIGH - y) / (HIGH - LOW));
      // the middle of the face, and nothing of the ears, the hair and the neck
      weight.push(smooth(0.074, 0.058, abs(x)) * smooth(-0.112, -0.092, y) * smooth(0.078, 0.066, y));
    }
    for (let j = 0; j + 1 < p.length / rows; j++)
      for (let i = 0; i + 1 < rows; i++) {
        const n = j * rows + i;
        idx.push(n, n + 1, n + rows, n + 1, n + rows + 1, n + rows);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aOn', new THREE.Float32BufferAttribute(weight, 1));
    g.setIndex(idx);
    // one sheet at a time is enough: a drawing is made once and kept
    this.mat.uniforms.tF.value?.dispose();
    const t = (this.mat.uniforms.tF.value = new THREE.CanvasTexture(strokes(who)));
    t.colorSpace = THREE.NoColorSpace;
    t.flipY = false;
    const m = new THREE.Mesh(g, this.mat);
    m.frustumCulled = false;
    return m;
  }
}

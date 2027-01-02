// Leaves and low growth. The pictures of leaves are painted here when a game starts; the small plants are put out by the
// graphics card itself, tile by tile round the eye, and only where one grows (rooted.js).
import * as THREE from 'base/vendor/three.module.min.js';
import * as G from './glsl-green.js';
import { rng } from './random.js';
import { Rooted, asker } from './rooted.js';

export const BROAD = 0,
  FINE = 1,
  NEEDLE = 2,
  FERN = 3,
  IVY = 4,
  WILLOW = 5,
  TWIGS = 6, // a spray in winter
  FROND = 7, // of a palm: its foot at the bottom of the picture
  LARCH = 8, // soft needles in tufts, which turn and fall as leaves do
  PICTURES = 9;
// Red is how light a leaf is, green how yellow, and the last channel its shape.
function paint(n) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true }),
    all = new Uint8Array(n * n * 4 * PICTURES),
    S = n / 512;
  const col = (l, y) =>
    `rgb(${Math.max(0, Math.min(255, l * 255))},${Math.max(0, Math.min(255, y * 255))},0)`;
  const leaf = (x, y, a, len, w, l, yel, lobes) => {
    g.save();
    g.translate(x * S, y * S);
    g.rotate(a);
    g.scale(S, S);
    const k = g.createLinearGradient(0, -w, 0, w);
    k.addColorStop(0, col(l * 1.12, yel));
    k.addColorStop(0.49, col(l * 0.95, yel));
    k.addColorStop(0.51, col(l * 0.7, yel));
    k.addColorStop(1, col(l * 0.86, yel));
    g.fillStyle = k;
    g.beginPath();
    g.moveTo(0, 0);
    if (lobes) {
      g.bezierCurveTo(-len * 0.12, -w * 1.5, len * 0.42, -w * 1.25, len * 0.45, -w * 0.62);
      g.bezierCurveTo(len * 0.6, -w * 0.7, len * 0.8, -w * 0.4, len, 0);
      g.bezierCurveTo(len * 0.8, w * 0.4, len * 0.6, w * 0.7, len * 0.45, w * 0.62);
      g.bezierCurveTo(len * 0.42, w * 1.25, -len * 0.12, w * 1.5, 0, 0);
    } else {
      g.quadraticCurveTo(len * 0.38, -w * 1.55, len, 0);
      g.quadraticCurveTo(len * 0.38, w * 1.55, 0, 0);
    }
    g.fill();
    g.restore();
  };
  const twig = (x0, y0, x1, y1, w) => {
    g.strokeStyle = col(0.22, 0.45);
    g.lineWidth = w * S;
    g.beginPath();
    g.moveTo(x0 * S, y0 * S);
    g.lineTo(x1 * S, y1 * S);
    g.stroke();
  };
  for (let L = 0; L < PICTURES; L++) {
    g.clearRect(0, 0, n, n);
    const r = rng(0.13 + L * 0.17),
      R = (a, b) => a + (b - a) * r();
    if (L === BROAD || L === FINE || L === IVY) {
      // a round spray, thin at its edge, dark ones first
      const N = [430, 760, 60][L === IVY ? 2 : L],
        ln = [43, 26, 92][L === IVY ? 2 : L],
        P = [];
      for (let i = 0; i < 9; i++) {
        const a = R(0, 6.28);
        twig(256, 256, 256 + Math.cos(a) * 190, 256 + Math.sin(a) * 190, 4);
      }
      // No round plate: a few clumps of unlike size that overlap, thin at their edges, with sky between them.
      const clumps = L === IVY ? [[0, 0, 212]] : [[0, 0, 120]];
      for (let i = 0; L !== IVY && i < 6; i++) {
        const a = i * 1.047 + R(-0.35, 0.35),
          d = R(85, 135);
        clumps.push([Math.cos(a) * d, Math.sin(a) * d, R(52, 100)]);
      }
      const room = clumps.reduce((s, c) => s + c[2] ** 2, 0);
      for (const [u, v, c] of clumps)
        for (let i = 0; i < (N * c * c) / room; i++) {
          const a = R(0, 6.28),
            d = Math.sqrt(r()) * c * R(0.8, 1.05);
          P.push([256 + u + Math.cos(a) * d, 256 + v + Math.sin(a) * d, Math.atan2(v + Math.sin(a) * d, u + Math.cos(a) * d) + R(-1.1, 1.1), r()]); // prettier-ignore
        }
      P.sort((a, b) => a[3] - b[3]);
      P.forEach(([x, y, a], i) =>
        leaf(
          x - Math.cos(a) * ln * 0.5,
          y - Math.sin(a) * ln * 0.5,
          a,
          ln * R(0.75, 1.15),
          ln * (L === FINE ? 0.24 : L === IVY ? 0.36 : 0.25),
          0.22 + (0.62 * i) / P.length + R(-0.1, 0.12),
          R(0.1, 0.75),
          L === IVY,
        ),
      );
    } else if (L === NEEDLE)
      for (let k = 0; k < 13; k++) {
        const y0 = 40 + k * 34,
          q = k % 2 ? 1 : -1;
        for (const s of [-1, 1]) {
          const len = (1 - Math.abs(k - 5) / 14) * 215;
          twig(256, y0, 256 + s * len, y0 + 62, 4);
          for (let i = 0; i < 44; i++) {
            const t = i / 44,
              x = 256 + s * len * t,
              y = y0 + 62 * t;
            leaf(
              x,
              y,
              (s > 0 ? 0.6 : 2.54) + R(-1.0, 1.0) + q * 0.1,
              R(26, 44) * (1.1 - 0.5 * t),
              3.6,
              R(0.25, 0.85),
              R(0, 0.4),
            );
          }
        }
      }
    else if (L === FERN) {
      twig(256, 512, 256, 14, 7);
      for (let i = 0; i < 26; i++) {
        const t = i / 26,
          y = 496 - t * 470,
          len = 232 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.86)) ** 0.8 + 10;
        for (const s of [-1, 1]) {
          const m = 15;
          for (let k = 0; k < m; k++) {
            const u = (k + 0.5) / m,
              x = 256 + s * len * u,
              yy = y - len * 0.22 * u;
            for (const v of [-1, 1])
              leaf(
                x,
                yy,
                (s > 0 ? 0 : Math.PI) + v * s * 1.15 - s * 0.2,
                (1 - u * 0.75) * 24 + 4,
                4.6,
                0.36 + 0.42 * u + R(-0.08, 0.12) + 0.08 * v,
                R(0.1, 0.5),
              );
          }
          twig(256, y, 256 + s * len, y - len * 0.22, 2.6);
        }
      }
    } else if (L === FROND) {
      // stiff narrow leaflets on either side of a rib, folded forward, with light between them
      for (let i = 0; i < 40; i++) {
        const t = i / 40,
          y = 470 - t * 440,
          len = 228 * Math.min(1, 0.35 + 2.6 * t) * (1 - 0.72 * t ** 2.2);
        for (const s of [-1, 1]) {
          const a = -Math.PI / 2 + s * (1.12 - 0.62 * t + R(-0.09, 0.09));
          leaf(256, y + R(-3, 3), a, len * R(0.88, 1.06), 6.2, 0.4 + 0.3 * t + R(-0.12, 0.16), R(0.1, 0.6));
        }
      }
      twig(256, 512, 256, 20, 9);
    } else if (L === LARCH) {
      // little tufts all along thin twigs that hang a little
      for (let k = 0; k < 11; k++) {
        const y0 = 36 + k * 40;
        for (const s of [-1, 1]) {
          const len = (1 - Math.abs(k - 4) / 13) * 210;
          twig(256, y0, 256 + s * len, y0 + 74, 3);
          for (let i = 0; i < 13; i++) {
            const t = (i + 0.6) / 13,
              x = 256 + s * len * t,
              y = y0 + 74 * t * t + R(-4, 4),
              l = R(0.3, 0.9);
            for (let q = 0; q < 9; q++)
              leaf(x, y, q * 0.698 + R(-0.3, 0.3), R(15, 25), 3.4, l + R(-0.1, 0.1), R(0.2, 0.7));
          }
        }
      }
      twig(256, 500, 256, 20, 5);
    } else if (L === TWIGS) {
      const branch = (x, y, a, len, w) => {
        let X = x,
          Y = y;
        for (let i = 0; i < 4; i++) {
          a += R(-0.3, 0.3);
          const p = X + (Math.cos(a) * len) / 4,
            q = Y + (Math.sin(a) * len) / 4;
          if (Math.hypot(p - 256, q - 256) > 246) return;
          g.lineCap = 'round';
          twig(X, Y, p, q, w * (1 - i * 0.14));
          if (w > 2.2 && r() < 0.85)
            branch(p, q, a + (i % 2 ? 1 : -1) * R(0.4, 0.9), len * R(0.36, 0.7), w * 0.66);
          X = p;
          Y = q;
        }
      };
      for (let i = 0; i < 5; i++) branch(256, 256, i * 1.257 + R(-0.5, 0.5), R(150, 260), 5.2);
    } else
      for (let k = 0; k < 15; k++) {
        const x0 = 34 + k * 32 + R(-9, 9),
          top = R(0, 60);
        twig(x0, top, x0 + R(-14, 14), R(400, 505), 2.6);
        for (let y = top; y < 490 - R(0, 80); y += 11)
          leaf(x0 + R(-3, 3), y, Math.PI / 2 + R(-0.75, 0.75), R(34, 56), 6, R(0.3, 0.9), R(0.1, 0.8));
      }
    const d = g.getImageData(0, 0, n, n).data,
      o = L * n * n * 4;
    let sr = 0,
      sg = 0,
      m = 0;
    for (let i = 0; i < d.length; i += 4)
      if (d[i + 3] > 200) {
        sr += d[i];
        sg += d[i + 1];
        m++;
      }
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      all[o + i] = a > 20 ? d[i] : sr / m;
      all[o + i + 1] = a > 20 ? d[i + 1] : sg / m;
      all[o + i + 3] = a;
    }
  }
  const t = new THREE.DataArrayTexture(all, n, n, PICTURES);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
// What lies under the trees, seen from above: a sheet of fallen leaves that joins on to itself on every side. First oak, then beech, then needles.
// Red is how light a leaf is, green how red it has gone, blue and the last channel which way it tilts.
function carpet(n) {
  const all = new Uint8Array(n * n * 4 * 3),
    S = n / 512;
  const shape = (g, L, len) => {
    g.beginPath();
    if (L === 0) {
      // rounded lobes, wider towards the tip
      const w = len * 0.27,
        side = s => {
          for (let i = 0; i < 4; i++) {
            const k = s > 0 ? i : 3 - i,
              a = len * (0.06 + 0.23 * k),
              b = a + len * 0.23,
              out = s * w * [0.55, 0.85, 1.12, 0.8][k] * 1.5,
              [p, q] = s > 0 ? [a, b] : [b, a];
            g.quadraticCurveTo((p + q) / 2, out, q, k === 3 && s > 0 ? 0 : s * w * 0.28);
          }
        };
      g.moveTo(0, 0);
      side(1);
      side(-1);
      g.closePath();
    } else if (L === 1) {
      g.moveTo(0, 0);
      g.bezierCurveTo(len * 0.2, -len * 0.4, len * 0.7, -len * 0.36, len, 0);
      g.bezierCurveTo(len * 0.7, len * 0.36, len * 0.2, len * 0.4, 0, 0);
    } else g.rect(0, -len * 0.022, len, len * 0.044);
  };
  for (let L = 0; L < 3; L++)
    for (const pass of [0, 1]) {
      // the same leaves twice: once their colour, once their tilt
      const c = document.createElement('canvas');
      c.width = c.height = n;
      const g = c.getContext('2d', { willReadFrequently: true }),
        r = rng(0.29 + L * 0.21),
        R = (a, b) => a + (b - a) * r(),
        N = [2100, 3000, 5200][L];
      g.fillStyle = pass ? 'rgb(128,128,0)' : 'rgb(30,120,0)';
      g.fillRect(0, 0, n, n);
      for (let i = 0; i < N; i++) {
        const x = R(0, 512),
          y = R(0, 512),
          a = R(0, 6.283),
          len = [R(24, 40), R(17, 27), R(16, 30)][L],
          deep = i / N,
          light = Math.min(1, 0.1 + 0.62 * deep ** 1.4 + R(0, 0.26)) * 255,
          red = r() * 255,
          tx = 128 + R(-90, 90),
          tz = 128 + R(-90, 90);
        for (const X of [x, x < 45 ? x + 512 : x > 467 ? x - 512 : null])
          for (const Y of [y, y < 45 ? y + 512 : y > 467 ? y - 512 : null]) {
            if (X === null || Y === null) continue;
            g.setTransform(S * Math.cos(a), S * Math.sin(a), -S * Math.sin(a), S * Math.cos(a), X * S, Y * S);
            shape(g, L, len);
            if (pass) {
              g.fillStyle = `rgb(${tx},${tz},0)`;
              g.fill();
              continue;
            }
            g.fillStyle = `rgb(${light},${red},0)`;
            g.fill();
            if (L < 2) {
              g.strokeStyle = `rgb(${light * 0.45},${red},0)`;
              g.lineWidth = 0.9;
              g.stroke();
              g.strokeStyle = `rgb(${Math.min(255, light * 1.35)},${red},0)`;
              g.beginPath();
              g.moveTo(-len * 0.12, 0);
              g.lineTo(len * 0.92, 0);
              g.stroke();
            }
          }
      }
      const d = g.getImageData(0, 0, n, n).data,
        o = L * n * n * 4;
      for (let i = 0; i < d.length; i += 4) {
        all[o + i + pass * 2] = d[i];
        all[o + i + pass * 2 + 1] = d[i + 1];
      }
    }
  const t = new THREE.DataArrayTexture(all, n, n, 3);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
// What the Stage needs to know before it is made, for a world with things growing in it.
// litter: fallen leaves under the trees. The ground's shader then has to be given `littered()`, and uKindP, uKindQ and uFloor be kept up to date.
export const greenery = ({ snow = 900, detail = 512, litter = false } = {}) => ({
  tL: { value: paint(detail) },
  uBreeze: { value: new THREE.Vector4(1, 0, 0.5, 0) },
  uTurf: { value: new THREE.Vector4(1700, snow, 0, 0) },
  uYear: { value: new THREE.Vector4() }, // foliage.js
  uSnow: { value: new THREE.Vector4(2000, 2000, 0, 0) }, // snow.js
  // the nearest fields and how their strips stand, for the ground: crops.js fills them in
  uPlotA: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, 1, 0)) },
  uPlotC: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) },
  uPlotB: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) },
  uSoil: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
  ...(litter && {
    tF: { value: carpet(detail) },
    uKindP: { value: new THREE.Vector3() },
    uKindQ: { value: new THREE.Vector3() },
    uFloor: { value: new THREE.Vector4(1, 0, 0, 0) },
    uRain: { value: new THREE.Vector4(1, 0, 0, 0) },
  }),
});
export const TURF = { v: null, f: G.turfF };
export const littered = f => '#define LITTER\n' + f;

function geometry(P, N, U, B, I) {
  const g = new THREE.InstancedBufferGeometry(),
    a = (d, k) => new THREE.BufferAttribute(new Float32Array(d), k);
  g.setAttribute('position', a(P, 3));
  g.setAttribute('normal', a(N, 3));
  g.setAttribute('uv', a(U, 2));
  g.setAttribute('aBlade', a(B, 4));
  g.setIndex(I);
  g.instanceCount = 0;
  return g;
}
// Shapes one unit high. n blades of w wide, leaning out by lean, spread over r. head: a flower or an ear on top.
export function blades({
  n = 7,
  w = 0.05,
  lean = 0.45,
  r = 0.5,
  joints = 2,
  seed = 0.3,
  least = 0.55,
  head = 0,
  ear = 0, // as long as that, an ear of corn that nods at the top
  plain = false, // a flower that is only seen from afar: four corners, no petals
}) {
  const R = rng(seed),
    P = [],
    N = [],
    U = [],
    B = [],
    I = [];
  for (let b = 0; b < n; b++) {
    const a = R() * 6.283,
      d = r * Math.sqrt(R()),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      o = a + (R() - 0.5) * 2,
      h = least + (1 - least) * R(),
      k = lean * (0.4 + R()) * h,
      t = R() * 3.14,
      wx = (Math.cos(t) * w) / 2,
      wz = (Math.sin(t) * w) / 2,
      base = P.length / 3,
      nx = -Math.sin(t),
      nz = Math.cos(t);
    for (let j = 0; j <= joints; j++) {
      const u = j / joints,
        y = h * (u - 0.12 * u * u * lean),
        ox = x + Math.cos(o) * k * u * u,
        oz = z + Math.sin(o) * k * u * u,
        q = head || ear ? 0.7 : 1 - u * 0.85,
        tip = j === joints && !head && !ear;
      for (const s of tip ? [0] : [-1, 1]) {
        P.push(ox + s * wx * q, y, oz + s * wz * q);
        N.push(nx + (s * 0.4 * wx) / w, 0.35, nz);
        U.push(s * 0.5 + 0.5, u);
        B.push(u * u * h, u * h, 0, 0);
      }
    }
    for (let j = 0; j < joints; j++) {
      const q = base + j * 2;
      if (j === joints - 1 && !head && !ear) I.push(q, q + 1, q + 2);
      else I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
    if (ear) {
      // a spindle that leans on the way its stalk does; close by a second one across it, so that it is never seen edge on
      const c = Math.cos(o),
        s = Math.sin(o),
        nod = 0.35 + 0.5 * R(),
        up = Math.sqrt(1 - nod * nod),
        e = ear * (0.8 + 0.4 * R()),
        y0 = h * (1 - 0.12 * lean) - 0.1 * e;
      for (let i = 0; i < (plain ? 1 : 2); i++) {
        const m = P.length / 3,
          side = i ? [c * up, -nod, s * up] : [-s, 0, c];
        for (const [u, v] of [
          [0, 0],
          [0.38, 1],
          [0.38, -1],
          [1, 0],
        ]) {
          // prettier-ignore
          const g = v * e * (plain ? 0.13 : 0.1);
          P.push(x + c * (k + u * e * nod) + side[0] * g, y0 + u * e * up + side[1] * g, z + s * (k + u * e * nod) + side[2] * g); // prettier-ignore
          N.push(side[0] * v * 0.6 + c * 0.2, 0.7, side[2] * v * 0.6 + s * 0.2);
          U.push(0.5 + v / 2, u);
          B.push(h, 1, 0, 1);
        }
        I.push(m, m + 1, m + 2, m + 1, m + 3, m + 2);
      }
    }
    if (head) {
      const X = x + Math.cos(o) * k,
        Z = z + Math.sin(o) * k,
        m = P.length / 3,
        p = 5;
      if (plain) {
        for (let i = 0; i < 4; i++) {
          const e = i * 1.571 + t;
          P.push(X + Math.cos(e) * head * 0.8, h + 0.28 * head, Z + Math.sin(e) * head * 0.8);
          N.push(Math.cos(e) * 0.4, 1, Math.sin(e) * 0.4);
          U.push(0, 0);
          B.push(h, 1, 0, 1);
        }
        I.push(m, m + 2, m + 1, m, m + 3, m + 2);
        continue;
      }
      P.push(X, h * 1.0, Z);
      N.push(0, 1, 0);
      U.push(0, 0); // as at its rim: this is how a shader knows a flower from its stalk
      B.push(h, 1, 0, 2);
      for (let i = 0; i < p * 2; i++) {
        const e = (i / p / 2) * 6.283,
          l = head * (i % 2 ? 0.45 : 1);
        P.push(X + Math.cos(e) * l, h + 0.35 * l, Z + Math.sin(e) * l);
        N.push(Math.cos(e) * 0.4, 1, Math.sin(e) * 0.4);
        U.push(0, 0);
        B.push(h, 1, 0, 1);
      }
      for (let i = 0; i < p * 2; i++) I.push(m, m + 1 + ((i + 1) % (p * 2)), m + 1 + i);
    }
  }
  return geometry(P, N, U, B, I);
}
// Arching fronds round a crown, or a bush of crossed sprays. layer: which picture.
export function fronds({ n = 7, w = 0.42, arch = 1, joints = 4, layer = FERN, seed = 0.2 }) {
  const R = rng(seed),
    P = [],
    N = [],
    U = [],
    B = [],
    I = [];
  for (let b = 0; b < n; b++) {
    const a = ((b + R() * 0.6) / n) * 6.283,
      c = Math.cos(a),
      s = Math.sin(a),
      len = 0.8 + 0.4 * R(),
      up = 0.75 + 0.35 * R(),
      base = P.length / 3;
    for (let j = 0; j <= joints; j++) {
      const u = j / joints,
        d = len * (0.1 * u + 0.95 * u * u * 0.8 + 0.12 * u),
        y = up * (1.75 * u - 1.05 * arch * u * u),
        k = w / 2;
      for (const q of [-1, 1]) {
        P.push(c * d - s * q * k, y - 0.1 * Math.abs(q) * u, s * d + c * q * k);
        N.push(-c * 0.5 * u - s * q * 0.25, 1, -s * 0.5 * u + c * q * 0.25);
        U.push(q * 0.5 + 0.5, u);
        B.push(u * u * 0.6, 0.35 + 0.65 * u, layer, 0);
      }
    }
    for (let j = 0; j < joints; j++) {
      const q = base + j * 2;
      I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
    }
  }
  return geometry(P, N, U, B, I);
}
export function bush({ n = 11, layer = FINE, size = 0.85, seed = 0.4 }) {
  const R = rng(seed),
    P = [],
    N = [],
    U = [],
    B = [],
    I = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      y = 0.22 + (0.62 * (i + 0.5)) / n,
      rr = 0.55 * Math.sqrt(1 - ((y - 0.35) / 0.75) ** 2),
      c = [Math.cos(a) * rr, y, Math.sin(a) * rr],
      e = new THREE.Euler(R() * 6.28, R() * 6.28, R() * 6.28),
      x = new THREE.Vector3(1, 0, 0).applyEuler(e),
      z = new THREE.Vector3(0, 1, 0).applyEuler(e),
      b = P.length / 3;
    for (const [p, q] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const v = [
        c[0] + ((x.x * p + z.x * q) * size) / 2,
        Math.max(0.02, c[1] + ((x.y * p + z.y * q) * size) / 2),
        c[2] + ((x.z * p + z.z * q) * size) / 2,
      ];
      P.push(...v);
      N.push(v[0], v[1] - 0.1, v[2]);
      U.push(p * 0.5 + 0.5, q * 0.5 + 0.5);
      B.push(0.25 * v[1], 0.25 + 0.75 * Math.min(1, v[1]), layer, 0);
    }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return geometry(P, N, U, B, I);
}

// Fallen leaves lying loose, each curled up a little at its edges. uv: how light it is, how red.
export function leaves({ n = 10, r = 0.5, size = 0.062, seed = 0.6 }) {
  const R = rng(seed),
    P = [],
    N = [],
    U = [],
    B = [],
    I = [];
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283,
      d = r * Math.sqrt(R()),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      e = R() * 6.283,
      l = size * (0.7 + 0.6 * R()),
      c = Math.cos(e) * l,
      s = Math.sin(e) * l,
      up = l * (0.1 + 0.5 * R()),
      tip = l * 0.5 * R(),
      b = P.length / 3,
      u = [R(), R()];
    for (const [p, q, y] of [
      [0, 0, 0.012],
      [0.3, 0.25, up],
      [0.68, 0.22, up],
      [1, 0, tip],
      [0.68, -0.22, up * 0.7],
      [0.3, -0.25, up * 0.6],
    ]) {
      P.push(x + c * p - s * q, y, z + s * p + c * q);
      N.push(s * q * 6, 1, -c * q * 6);
      U.push(...u);
      B.push(0, 0.6 + 0.4 * u[0], 0, 0);
    }
    for (let k = 1; k < 5; k++) I.push(b, b + k, b + k + 1);
  }
  return geometry(P, N, U, B, I);
}
// Dead twigs, forked and lying flat.
export function twigs({ n = 3, r = 0.5, thick = 0.012, seed = 0.7 }) {
  const R = rng(seed),
    P = [],
    N = [],
    U = [],
    B = [],
    I = [],
    stick = (x, z, a, l, w, y) => {
      const c = Math.cos(a),
        s = Math.sin(a),
        b = P.length / 3,
        t = R();
      for (const [k, q] of [
        [0, 1],
        [0.5, 0.8],
        [1, 0.3],
      ]) {
        const j = k === 0.5 ? (R() - 0.5) * l * 0.16 : 0;
        for (const [v, h] of [
          [-1, 0],
          [0, 1.5],
          [1, 0],
        ]) {
          P.push(
            x + c * l * k - s * (v * w * q + j),
            y + h * w * q + 0.02 * k,
            z + s * l * k + c * (v * w * q + j),
          );
          N.push(-s * v, 0.7, c * v);
          U.push(t, k);
          B.push(0, 0.7, 0, 0);
        }
      }
      for (const k of [0, 3]) for (const q of [0, 1]) I.push(b + k + q, b + k + q + 1, b + k + q + 3, b + k + q + 1, b + k + q + 4, b + k + q + 3); // prettier-ignore
      return [x + c * l * 0.5, z + s * l * 0.5];
    };
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283,
      d = r * R(),
      e = R() * 6.283,
      l = 0.4 + 0.6 * R(),
      [x, z] = stick(Math.cos(a) * d, Math.sin(a) * d, e, l, thick, 0);
    stick(x, z, e + (R() < 0.5 ? 1 : -1) * (0.5 + 0.4 * R()), l * 0.45, thick * 0.65, thick * 0.4);
  }
  return geometry(P, N, U, B, I);
}
// Low plants with three round leaves to a stalk, such as wood sorrel.
export function trefoils({ n = 9, r = 0.3, size = 0.035, seed = 0.8 }) {
  const R = rng(seed),
    P = [],
    N = [],
    U = [],
    B = [],
    I = [];
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283,
      d = r * Math.sqrt(R()),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      y = 0.04 + 0.06 * R(),
      e = R() * 6.283;
    for (let k = 0; k < 3; k++) {
      const q = e + k * 2.094,
        b = P.length / 3;
      for (const [l, w, h] of [
        [0, 0, 0],
        [0.8, 0.5, -0.1],
        [1, 0, -0.25],
        [0.8, -0.5, -0.1],
      ]) {
        P.push(x + (Math.cos(q) * l - Math.sin(q) * w) * size, y + h * size, z + (Math.sin(q) * l + Math.cos(q) * w) * size); // prettier-ignore
        N.push(Math.cos(q) * 0.2, 1, Math.sin(q) * 0.2);
        U.push(0, 0);
        B.push(0, 0.55 + 0.45 * l, 0, 0);
      }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  return geometry(P, N, U, B, I);
}
// A shrub of many thin stems from one root, such as hazel, with its leaves held out along them.
export function shrub({ stems = 7, layer = BROAD, size = 0.42, lean = 0.5, seed = 0.45 }) {
  const R = rng(seed),
    P = [],
    N = [],
    U = [],
    B = [],
    I = [];
  for (let i = 0; i < stems; i++) {
    const a = ((i + R() * 0.7) / stems) * 6.283,
      l = lean * (0.35 + 0.75 * R()),
      h = 0.72 + 0.28 * R(),
      c = Math.cos(a),
      s = Math.sin(a),
      at = u => [c * l * u * (0.35 + 0.65 * u), h * u, s * l * u * (0.35 + 0.65 * u)],
      b = P.length / 3;
    for (const u of [0, 0.45, 0.9]) {
      const p = at(u);
      for (const q of [-1, 1]) {
        const w = 0.011 * (1.2 - u);
        P.push(p[0] - s * q * w, p[1], p[2] + c * q * w);
        N.push(c, 0.4, s);
        U.push(q * 0.5 + 0.5, u);
        B.push(0.25 * p[1], 0.5 + 0.4 * u, -1, 0);
      }
    }
    for (const k of [0, 2]) I.push(b + k, b + k + 1, b + k + 2, b + k + 1, b + k + 3, b + k + 2);
    for (const u of [0.34, 0.47, 0.6, 0.74, 0.88, 1]) {
      const m = at(u).map((v, k) => v + (R() - 0.5) * (k === 1 ? 0.12 : 0.26)),
        e = new THREE.Euler(-0.9 + (R() - 0.5) * 1.8, 0, R() * 6.28, 'YXZ'),
        X = new THREE.Vector3(1, 0, 0).applyEuler(e),
        Y = new THREE.Vector3(0, 1, 0).applyEuler(e),
        z = size * (0.75 + 0.5 * R()),
        f = P.length / 3;
      for (const [p, q] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const v = [m[0] + 0.06 * c + ((X.x * p + Y.x * q) * z) / 2, Math.max(0.05, m[1] + ((X.y * p + Y.y * q) * z) / 2), m[2] + 0.06 * s + ((X.z * p + Y.z * q) * z) / 2]; // prettier-ignore
        P.push(...v);
        N.push(v[0], 0.55 * v[1] + 0.2, v[2]);
        U.push(p * 0.5 + 0.5, q * 0.5 + 0.5);
        B.push(0.25 * v[1], 0.3 + 0.7 * Math.min(1, v[1]), layer, 0);
      }
      I.push(f, f + 1, f + 2, f, f + 2, f + 3);
    }
  }
  return geometry(P, N, U, B, I);
}

// What a `grows` line asks of the ground before anything can grow there, read from the line itself: each factor of `want` that is a plain step
// on how thick the wood is, how wet or stony the ground is, or how level. A list of tests of (wood, wet, rock, ny), a little too kind, so that
// they only say no where the line gives nothing.
export function asks(grows) {
  const want = /want=([^;]*);/.exec(grows)?.[1] ?? '',
    parts = [''];
  let deep = 0;
  for (const c of want) {
    deep += c === '(' ? 1 : c === ')' ? -1 : 0;
    if (!deep && (c === '+' || c === '-')) return []; // a sum: nothing in it has to be there
    if (!deep && c === '*') parts.push('');
    else parts[parts.length - 1] += c;
  }
  const KNOWN = { wood: 0, wet: 1, rock: 2, ny: 3 },
    KIND = 0.03,
    step = /^(\(1\.-)?smoothstep\(([\d.]+),([\d.]+),(wood|wet|rock|ny|rock\+wet)\)(\))?$/;
  return parts.flatMap(p => {
    const [, less, a, b, what, end] = step.exec(p) ?? [];
    if (!what || !less !== !end) return [];
    const of = what.split('+').map(k => KNOWN[k]),
      sum = v => of.reduce((n, i) => n + v[i], 0);
    return [less ? v => sum(v) < +b + KIND : v => sum(v) > +a - KIND];
  });
}
// For a meadow's `grows`: mostly short turf, and in between whole stands of hay as high as one's hips, which keep away from ways and from under trees.
export const HAY =
  'float hay=smoothstep(.46,.60,textureLod(tN,W/173.+.21,0.).x*.6+m.y*.4)*(1.-smoothstep(.0,.07,given))*(1.-.7*smoothstep(.2,.5,wood));tall*=mix(.62,1.5+.4*m2.x,hay);tall*=1.-.45*smoothstep(.004,.06,given);want*=mix(.8,1.,hay);tint=mix(tint,max(tint,.55+.4*m2.x),.5*hay);';
const V4 = [0, 0, 0, 0],
  LOOKS = { frame: -1, left: 0 };

// One kind of plant over all the ground near the eye.
// cell: side of a tile, which should divide 512; per: how many to a tile; reach: [none before, all from, fewer from, none after];
// size: [least, most, width, lift]; grows: a line of shader that sets want (0..1), tall and tint from wood, wet, rock, ny, m, m2, W; petal: one that recolours.
// head, uniforms: anything more that grows wants to know. only(x, z): whether there can be any at all round here; where not, it costs nothing.
// ragged: its pictures get a torn edge. sheds: its leaves turn and fall with the year (foliage.js).
// lies: flat on the ground and leaning with it, as fallen leaves do.
export class Cover {
  constructor(
    stage,
    {
      geometry,
      cell,
      per,
      reach,
      size,
      grows,
      petal = '',
      leaves = false,
      tell = 0.45,
      order = 3,
      uniforms = {},
      head = '',
      only = null,
      lies = false,
      ragged = false,
      sheds = false,
      wants = null,
      sand = false, // whether it also grows on sand, where nothing else does
      every = [1, 0], // only each so many-th of the places in a tile, from which on: kinds that share the ground between them (flowers.js)
      also = '', // more for the head of the shader, beside `head`
      turfy = false, // grass in a meadow: its foot has the colour of the ground
      bend = '', // a line that moves p, once it stands and before the wind
    },
  ) {
    this.stage = stage;
    this.only = only;
    this.asked = [1e9, 1e9, true];
    this.cell = cell;
    this.per = per;
    this.reach = reach;
    this.amount = 1;
    this.max = 512;
    this.asks = asks(grows); // and what the ground there has to be like, found out by itself
    this.bare = new Map();
    this.wants = wants; // (x, z) => whether any of it can grow in the square whose middle that is: the others then cost nothing
    this.tiles = new Array(this.max).fill(null); // what is known of each
    this.data = new Float32Array(this.max * 4);
    this.tex = new THREE.DataTexture(this.data, this.max, 1, THREE.RGBAFormat, THREE.FloatType);
    const u = (this.u = {
      uCell: { value: cell },
      uPer: { value: per },
      uReach: { value: new THREE.Vector4(...reach) },
      uSize: { value: new THREE.Vector4(...size) },
      uTell: { value: tell },
      tTile: { value: this.tex },
      uAsk: { value: 0 },
      ...uniforms,
    });
    const m = stage.mat(
      (leaves ? G.coverV : G.bladeV)
        .replace('GROWS', grows)
        .replace('EVERY', every[0] > 1 ? `k=k*${every[0]}+${every[1]};` : '')
        .replace('vec3 nn=normal;', bend + 'vec3 nn=normal;')
        .replace('want*=1.-sat(-a.w*1.6);', sand ? '' : 'want*=1.-sat(-a.w*1.6);')
        .replace('p.y-=dot(position.xz*uSize.z*s,a.xy)*.0;', lies ? 'p.y-=dot(p.xz,a.xy)/max(ny,.4);' : '')
        .replace('void main(){', head + also + 'void main(){'),
      (leaves ? G.frondF : G.bladeF)
        .replace('PETAL', petal)
        .replace(
          'void main(){',
          'uniform float uAsk;void main(){if(uAsk>0.){gl_FragColor=vec4(vP,1.);return;}',
        ),
      u,
      { side: THREE.DoubleSide, alphaToCoverage: false, defines: { ...(ragged && { RAGGED: 1 }), ...(sheds && { SHEDS: 1 }), ...(turfy && { TURFY: 1 }), ...(leaves && { STIFF: 1 }) } }, // prettier-ignore
    );
    this.g = geometry;
    this.mesh = new THREE.Mesh(geometry, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    stage.scene.add(this.mesh);
    stage.before.push(() => this.update());
    this.box = new THREE.Box3();
    this.rooted = new Rooted(this, uniforms);
    this.#room(1024);
    this.drawn = { n: 0, at: new Int32Array(this.max * 2), per: 0, version: -1, x: 1e9, z: 1e9 };
    asker(stage).add(this);
  }
  // Room for so many plants to be drawn at once.
  #room(n) {
    this.which = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    this.which.setUsage(THREE.DynamicDrawUsage);
    this.g.setAttribute('aWhich', this.which);
    delete this.g._maxInstanceCount; // three.js keeps the length of the first such list, and would never draw more than that
  }
  // Which plants are drawn, of the k tiles in `data`: those that grow and are not too far or too near. Worked out anew only when the tiles
  // are others, something has been learnt, or the eye has moved by a metre, for which there is room at both ends.
  #list(k, per) {
    const { drawn: was, data, rooted, cell, stage, tiles } = this,
      { eye } = stage,
      [n0, , , n3] = this.reach;
    let same =
      was.n === k &&
      was.per === per &&
      was.version === rooted.version &&
      Math.hypot(eye.x - was.x, eye.z - was.z) < 1;
    for (let t = 0; t < k && same; t++)
      same = was.at[t * 2] === data[t * 4 + 2] && was.at[t * 2 + 1] === data[t * 4 + 3];
    if (same) return;
    let most = 0;
    for (let t = 0; t < k; t++) most += tiles[t] ? tiles[t].k.length : per;
    if (most > this.which.count) {
      this.g.deleteAttribute('aWhich');
      this.#room(Math.ceil(most * 1.4));
    }
    const { array } = this.which,
      near = Math.max(0, n0 - 1.2) ** 2;
    let n = 0;
    for (let t = 0; t < k; t++) {
      was.at[t * 2] = data[t * 4 + 2];
      was.at[t * 2 + 1] = data[t * 4 + 3];
      const l = tiles[t],
        x = data[t * 4],
        z = data[t * 4 + 1];
      if (!l) for (let q = 0; q < per; q++) array[n++] = t * 4096 + q;
      else
        for (let q = 0, at = l.at; q < l.k.length && l.k[q] < per; q++) {
          const dx = x + (at[q * 3] / 255) * cell,
            dz = z + (at[q * 3 + 1] / 255) * cell,
            d = dx * dx + dz * dz,
            far = n3 / (0.855 + (0.28 * at[q * 3 + 2]) / 255) + 1.2;
          if (d < far * far && d >= near) array[n++] = t * 4096 + l.k[q];
        }
    }
    Object.assign(was, { n: k, per, version: rooted.version, x: eye.x, z: eye.z });
    this.which.clearUpdateRanges();
    this.which.addUpdateRange(0, n);
    this.which.needsUpdate = true;
    this.g.instanceCount = n;
  }
  // Whether nothing of it can grow anywhere in a tile: under a city's paving, in a dry meadow for reeds. Looked up in the ground that is kept for drawing, and
  // again after some seconds, for fields, roads and snow change it. d: how far off, for the ground is kept less finely there.
  #barren(i, j, d) {
    if (!this.asks.length) return false;
    const { clip, frame } = this.stage,
      { cell, asks, bare } = this,
      key = (i & 65535) * 65536 + (j & 65535),
      was = bare.get(key),
      l = Math.min(clip.top - 1, Math.max(clip.low, Math.floor(Math.log2(Math.max(d, 1) / 13))));
    if (was && was.l === l && frame < was.until) return was.none;
    // Only so many squares a frame, of all kinds together: whatever has not been looked at yet is drawn, as if something grew there.
    if (LOOKS.frame !== frame) Object.assign(LOOKS, { frame, left: 120 });
    if (LOOKS.left-- <= 0) return was?.none ?? false;
    if (bare.size > 4000) bare.clear();
    const { s } = clip.lv[l],
      step = Math.max(1, Math.floor(cell / 10 / s)),
      x1 = Math.ceil(((i + 1) * cell) / s),
      z1 = Math.ceil(((j + 1) * cell) / s);
    let none = true;
    look: for (let z = Math.floor((j * cell) / s); z <= z1 + step - 1; z += step)
      for (let x = Math.floor((i * cell) / s); x <= x1 + step - 1; x += step) {
        clip.ground(l, x, z, V4);
        if (asks.every(f => f(V4))) {
          none = false;
          break look;
        }
      }
    bare.set(key, { l, none, until: frame + 240 + ((i * 31 + j * 17) & 127) });
    return none;
  }
  update() {
    const { stage, cell, data, box, tiles } = this,
      { eye, frustum, clip } = stage,
      far = this.reach[3],
      n = Math.ceil(far / cell),
      cx = Math.floor(eye.x / cell),
      cz = Math.floor(eye.z / cell),
      per = Math.max(1, Math.round(this.per * this.amount));
    let k = 0,
      news = false; // only then the list goes to the graphics chip again
    if (this.only && Math.hypot(eye.x - this.asked[0], eye.z - this.asked[1]) > 9)
      this.asked = [eye.x, eye.z, this.only(eye.x, eye.z)];
    if (this.asked[2] && this.amount > 0 && !this.quiet && stage.lift < 90)
      for (let j = -n; j <= n; j++)
        for (let i = -n; i <= n; i++) {
          const x = (cx + i) * cell - eye.x,
            z = (cz + j) * cell - eye.z,
            d = Math.hypot(Math.max(x, -x - cell, 0), Math.max(z, -z - cell, 0));
          if (d > far || k >= this.max) continue;
          if (
            Math.hypot(Math.max(Math.abs(x), Math.abs(x + cell)), Math.max(Math.abs(z), Math.abs(z + cell))) <
            this.reach[0]
          )
            continue;
          if (this.wants && !this.wants((cx + i + 0.5) * cell, (cz + j + 0.5) * cell)) continue;
          const y = clip.h((cx + i + 0.5) * cell, (cz + j + 0.5) * cell) - eye.y,
            e = cell * 0.7 + 2;
          box.min.set(x - 1, y - e, z - 1);
          box.max.set(x + cell + 1, y + e, z + cell + 1);
          if (!frustum.intersectsBox(box) || this.#barren(cx + i, cz + j, d)) continue;
          const known = this.rooted.of(cx + i, cz + j, d, per, stage.frame);
          if (known && !known.k.length) continue;
          tiles[k] = known;
          const at = k++ * 4,
            X = Math.fround(x),
            Z = Math.fround(z);
          if (data[at] === X && data[at + 1] === Z && data[at + 2] === cx + i && data[at + 3] === cz + j)
            continue;
          data[at] = X;
          data[at + 1] = Z;
          data[at + 2] = cx + i;
          data[at + 3] = cz + j;
          news = true;
        }
    this.u.uPer.value = per;
    if (k) this.#list(k, per);
    this.mesh.visible = k > 0 && this.g.instanceCount > 0;
    if (news) this.tex.needsUpdate = true;
  }
}

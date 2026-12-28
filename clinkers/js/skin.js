// The inside of a mountain as somebody sees it: the skin of everything that has been dug, in pieces that are made again where somebody digs, and the
// light of all the fires in it. It only looks at the rock (rock.js); it decides nothing.
import * as THREE from 'base/vendor/three.module.min.js';
import { hash } from 'base/random.js';
import { rockV, rockF, waterF } from './look.js';
import { C, W, H, D, OPEN, BOARD, POOL, IRON, COPPER, MURK, far } from './rock.js';

const dY = W,
  dZ = W * H,
  Q = 16; // cells along the side of a piece
const hollow = k => k === OPEN || k === POOL || k === BOARD; // boards stand in a way that is still there

export class Skin {
  constructor(rock, mat) {
    this.rock = rock;
    this.group = new THREE.Group();
    this.mat = mat(rockV, rockF);
    this.wet = mat(rockV, waterF);
    this.wet.transparent = false;
    this.pieces = new Map();
    this.stale = new Set();
    this.soot = [];
    this.all();
  }
  all() {
    const { k } = this.rock;
    for (let c = 0; c < k.length; c++) if (hollow(k[c])) this.#touch(c);
    this.rock.fresh.length = 0;
    this.pond();
  }
  #touch(c) {
    const x = c % W,
      y = Math.floor(c / W) % H,
      z = Math.floor(c / dZ);
    for (const X of [x - 2, x + 2]) for (const Y of [y - 2, y + 2]) for (const Z of [z - 2, z + 2]) this.stale.add((Math.floor(Math.max(0, X) / Q) * 64 + Math.floor(Math.max(0, Y) / Q)) * 64 + Math.floor(Math.max(0, Z) / Q)); // prettier-ignore
  }
  // Makes what has changed again, for at most so many milliseconds. True when there is nothing left to do.
  update(ms = 3) {
    const t = performance.now(),
      { fresh } = this.rock;
    if (fresh.length) {
      for (const c of fresh) this.#touch(c);
      fresh.length = 0;
      this.pond();
    }
    for (const id of this.stale) {
      this.#piece(id);
      this.stale.delete(id);
      if (performance.now() - t > ms) return false;
    }
    return true;
  }
  // The skin of one piece: a point in every cell that has both rock and air about it, drawn towards where the one goes over into the other.
  #piece(id) {
    const { k } = this.rock,
      ox = Math.floor(id / 4096) * Q,
      oy = (Math.floor(id / 64) % 64) * Q,
      oz = (id % 64) * Q,
      n = Q + 3,
      f = (this.f ??= new Float32Array(n ** 3)), // how open it is at the corners of cells
      at = (this.at ??= new Int32Array((Q + 2) ** 3)).fill(-1),
      is = (x, y, z) =>
        x < 0 || y < 0 || z < 0 || x >= W || y >= H || z >= D
          ? +(z < 0 && this.#mouth(x, y))
          : +hollow(k[(z * H + y) * W + x]);
    for (let z = 0; z < n; z++)
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          let s = 0;
          for (let i = 0; i < 8; i++)
            s += is(ox + x - 1 - (i & 1), oy + y - 1 - ((i >> 1) & 1), oz + z - 1 - (i >> 2));
          f[(z * n + y) * n + x] = s / 8 - 0.4 + 0.1 * (hash(ox + x, oy + y, (oz + z) * 7 + 3) - 0.5);
        }
    const P = [],
      N = [],
      R = [],
      O = [],
      I = [],
      F = (x, y, z) => f[(z * n + y) * n + x],
      m = Q + 2;
    for (let z = 0; z < m; z++)
      for (let y = 0; y < m; y++)
        for (let x = 0; x < m; x++) {
          let neg = 0;
          const v = [];
          for (let i = 0; i < 8; i++) {
            v[i] = F(x + (i & 1), y + ((i >> 1) & 1), z + (i >> 2));
            neg += +(v[i] > 0);
          }
          if (!neg || neg === 8) continue;
          let a = 0,
            b = 0,
            c = 0,
            q = 0;
          for (const [i, j] of EDGES)
            if (v[i] > 0 !== v[j] > 0) {
              const t = v[i] / (v[i] - v[j]);
              a += (i & 1) + t * ((j & 1) - (i & 1));
              b += ((i >> 1) & 1) + t * (((j >> 1) & 1) - ((i >> 1) & 1));
              c += (i >> 2) + t * ((j >> 2) - (i >> 2));
              q++;
            }
          const X = ox + x - 1 + a / q,
            Y = oy + y - 1 + b / q,
            Z = oz + z - 1 + c / q;
          at[(z * m + y) * m + x] = P.length / 3;
          P.push(X * C, Y * C, Z * C);
          const gx = v[1] + v[3] + v[5] + v[7] - v[0] - v[2] - v[4] - v[6],
            gy = v[2] + v[3] + v[6] + v[7] - v[0] - v[1] - v[4] - v[5],
            gz = v[4] + v[5] + v[6] + v[7] - v[0] - v[1] - v[2] - v[3],
            l = Math.hypot(gx, gy, gz) || 1;
          N.push(gx / l, gy / l, gz / l);
          // what the rock is made of here, and how much of it is open round about
          let fe = 0,
            cu = 0,
            mu = 0,
            open = 0;
          const cx = Math.floor(X - (gx / l) * 0.6),
            cy = Math.floor(Y - (gy / l) * 0.6),
            cz = Math.floor(Z - (gz / l) * 0.6);
          for (let i = -1; i <= 1; i++)
            for (let j = -1; j <= 1; j++)
              for (let h = -1; h <= 1; h++) {
                const e = cx + i < 0 || cy + j < 0 || cz + h < 0 || cx + i >= W || cy + j >= H || cz + h >= D ? 0 : k[((cz + h) * H + cy + j) * W + cx + i]; // prettier-ignore
                if (e === IRON) fe++;
                else if (e === COPPER) cu++;
                else if (e === MURK) mu++;
                open += is(
                  Math.floor(X + (gx / l) * 1.9) + i,
                  Math.floor(Y + (gy / l) * 1.9) + j,
                  Math.floor(Z + (gz / l) * 1.9) + h,
                );
              }
          R.push(Math.min(1, fe / 5), Math.min(1, cu / 5), Math.min(1, mu / 4), gy / l > 0.6 ? 0.85 : 0);
          let s = 0;
          for (const [sx, sy, sz, r] of this.soot) {
            const e = Math.hypot(X * C - sx, (Y * C - sy - 1.4) * 0.55, Z * C - sz) / r;
            if (e < 1 && Y * C > sy + 0.6) s = Math.max(s, 1 - e);
          }
          O.push(Math.min(1, open / 19), s);
        }
    const quad = (a, b, c, d, turn) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      turn ? I.push(a, b, c, b, d, c) : I.push(a, c, b, b, c, d);
    };
    const G = (x, y, z) => at[(z * m + y) * m + x];
    for (let z = 1; z <= Q; z++)
      for (let y = 1; y <= Q; y++)
        for (let x = 1; x <= Q; x++) {
          const o = F(x, y, z) > 0;
          if (o !== F(x + 1, y, z) > 0)
            quad(G(x, y - 1, z - 1), G(x, y, z - 1), G(x, y - 1, z), G(x, y, z), !o);
          if (o !== F(x, y + 1, z) > 0)
            quad(G(x - 1, y, z - 1), G(x, y, z - 1), G(x - 1, y, z), G(x, y, z), o);
          if (o !== F(x, y, z + 1) > 0)
            quad(G(x - 1, y - 1, z), G(x, y - 1, z), G(x - 1, y, z), G(x, y, z), !o);
        }
    let p = this.pieces.get(id);
    if (!I.length) {
      if (p) p.visible = false;
      return;
    }
    if (!p) {
      p = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
      this.pieces.set(id, p);
      this.group.add(p);
    }
    p.geometry.dispose();
    const g = (p.geometry = new THREE.BufferGeometry());
    for (const [name, d, s] of [['position', P, 3], ['normal', N, 3], ['aRock', R, 4], ['aOpen', O, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(d, s)); // prettier-ignore
    g.setIndex(I);
    g.computeBoundingSphere();
    p.visible = true;
  }
  // The crack goes on out into the open.
  #mouth(x, y) {
    return hollow(this.rock.k[y * W + x]);
  }
  // The top of the water that stands in the halls.
  pond() {
    const { pools, k } = this.rock,
      P = [],
      I = [];
    for (const c of pools)
      if (k[c + dY] !== POOL) {
        const x = c % W,
          y = Math.floor(c / W) % H,
          z = Math.floor(c / dZ),
          b = P.length / 3;
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) P.push((x + i) * C, (y + 0.72) * C, (z + j) * C); // prettier-ignore
        I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    if (this.pool) {
      this.pool.removeFromParent();
      this.pool.geometry.dispose();
      this.pool = null;
    }
    if (!I.length) return;
    const g = new THREE.BufferGeometry(),
      n = P.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => +(i % 3 === 1)), 3)); // prettier-ignore
    g.setAttribute('aRock', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    g.setAttribute('aOpen', new THREE.BufferAttribute(new Float32Array(n * 2).fill(1), 2));
    g.setIndex(I);
    this.group.add((this.pool = new THREE.Mesh(g, this.wet)));
  }
}
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]; // prettier-ignore

// ------------------------------------------------------------------ light
// A block of space that knows how much light of which colour gets to every place. Each fire's light goes through the open rock from cell to cell, so it
// comes round corners weakly and not at all through stone.
const S = 2, // cells to a place
  N = [W / S, H / S, D / S];
export class Glow {
  constructor(rock) {
    this.rock = rock;
    this.sum = new Float32Array(N[0] * N[1] * N[2] * 3);
    this.many = new Uint8Array(N[0] * N[1] * N[2]);
    this.d = new Uint8Array(N[0] * N[1] * N[2] * 4);
    this.tex = new THREE.Data3DTexture(this.d, ...N);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.size = new THREE.Vector3(W * C, H * C, D * C);
    this.seen = new Uint8Array(W * H * D);
    this.lights = new Map();
  }
  // fires: [{ id, at: cell, c: [r, g, b], r: how far in metres }]. dug: cells opened since. Only those that are new, or near such a cell, are worked out again.
  set(fires, dug) {
    const { lights } = this,
      ids = new Set(fires.map(f => f.id));
    let same = true;
    for (const id of [...lights.keys()]) if (!ids.has(id)) ((same = false), lights.delete(id));
    for (const f of fires) {
      const was = lights.get(f.id);
      if (
        was &&
        was.at === f.at &&
        was.key === f.c.join() + f.r &&
        !dug?.some(c => far(c, f.at) * C < f.r * 0.7)
      )
        continue;
      lights.set(f.id, { at: f.at, key: f.c.join() + f.r, c: f.c, l: this.#reach(f) });
      same = false;
    }
    if (same) return;
    const { sum, many, d } = this;
    sum.fill(0);
    many.fill(0);
    const { k } = this.rock;
    for (let c = 0; c < k.length; c++) if (hollow(k[c])) many[this.#to(c)]++;
    for (const { c, l } of lights.values()) for (let i = 0; i < l.length; i += 2) for (let j = 0; j < 3; j++) sum[l[i] * 3 + j] += l[i + 1] * c[j]; // prettier-ignore
    for (let i = 0; i < many.length; i++) if (many[i]) for (let j = 0; j < 3; j++) sum[i * 3 + j] /= many[i];
    // the rock beside takes on what falls on it, so that a wall is as bright as the air before it
    const [a, b, e] = N;
    for (let z = 0; z < e; z++)
      for (let y = 0; y < b; y++)
        for (let x = 0; x < a; x++) {
          const i = (z * b + y) * a + x;
          let r = 0,
            g = 0,
            q = 0,
            n = 0;
          if (many[i]) [r, g, q] = [sum[i * 3], sum[i * 3 + 1], sum[i * 3 + 2]];
          else {
            for (let Z = -1; Z <= 1; Z++)
              for (let Y = -1; Y <= 1; Y++)
                for (let X = -1; X <= 1; X++) {
                  if (x + X < 0 || y + Y < 0 || z + Z < 0 || x + X >= a || y + Y >= b || z + Z >= e) continue;
                  const o = ((z + Z) * b + y + Y) * a + x + X;
                  if (!many[o]) continue;
                  r += sum[o * 3];
                  g += sum[o * 3 + 1];
                  q += sum[o * 3 + 2];
                  n++;
                }
            if (n) ((r /= n), (g /= n), (q /= n));
          }
          d[i * 4] = Math.min(255, 255 * Math.sqrt(r / 4));
          d[i * 4 + 1] = Math.min(255, 255 * Math.sqrt(g / 4));
          d[i * 4 + 2] = Math.min(255, 255 * Math.sqrt(q / 4));
        }
    this.tex.needsUpdate = true;
  }
  #to = c => ((((c / dZ) | 0) >> 1) * N[1] + ((((c / W) | 0) % H) >> 1)) * N[0] + ((c % W) >> 1);
  #reach({ at, r }) {
    const { k } = this.rock,
      { seen } = this,
      n = new Map(),
      most = r / C,
      q = [[at, 0]];
    seen[at] = 1;
    const all = [at];
    const ax = at % W,
      ay = Math.floor(at / W) % H,
      az = Math.floor(at / dZ);
    for (let i = 0; i < q.length; i++) {
      const [c, step] = q[i],
        x = c % W,
        y = Math.floor(c / W) % H,
        z = Math.floor(c / dZ),
        line = Math.hypot(x - ax, y - ay, z - az),
        bend = Math.max(0, step / 1.35 - line), // how much further it was than straight
        s = (line + 2.2 * bend) * C,
        v = (1 / (0.6 + s * s * 0.55)) * Math.max(0, 1 - (line * C) / r) ** 0.7;
      const t = this.#to(c);
      n.set(t, (n.get(t) ?? 0) + v);
      if (line > most || v < 0.004) continue;
      for (const o of [1, -1, dY, -dY, dZ, -dZ]) {
        const e = c + o;
        if (e < 0 || e >= k.length || seen[e] || !hollow(k[e])) continue;
        seen[e] = 1;
        all.push(e);
        q.push([e, step + 1]);
      }
    }
    for (const c of all) seen[c] = 0;
    return Float32Array.from([...n].flat());
  }
}

// How a space underground (under.js) looks: its rock as one skin, in pieces that can be made again when somebody digs; what dripping water has
// built on roof and floor; blocks that have come down; the stream; and the day, as far as it comes in at each door.
// Nothing is worked out twice: a cavern is made a little at a time while somebody is still on the way there (build).
import * as THREE from 'base/vendor/three.module.min.js';
import { hash, noise, smooth } from './random.js';
import { cavernV, cavernF, dayV, dayF, poolV, poolF } from './glsl-cavern.js';

const N = 16, // cells to a side of a piece
  C = 0.4,
  SIZE = N * C,
  W = N + 2,
  E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], // prettier-ignore
  cap = v => Math.min(1, Math.max(0, v)),
  world = (d, x, z) => {
    const c = Math.cos(d.yaw),
      s = Math.sin(d.yaw);
    return [d.x + x * c + z * s, d.z - x * s + z * c];
  };

export class Cavern {
  // drips: [{ at: [x, y, z], r, n, size }] where water comes through the roof; stream: [{ at: [x, y, z], w, white }] the water's surface, in the
  // order it runs; pools: [{ at: [x, y, z], r }]; falls: [{ at: [x, y, z] its foot, h, w }]; blocks: a Mason with what lies about. tint(mat): the colour of a Mason's material.
  constructor(
    stage,
    under,
    { drips = [], stream = [], pools = [], falls = [], blocks = null, tint = () => null } = {},
  ) {
    Object.assign(this, { stage, under, drips, stream, pools, falls, blocks, tint });
    this.group = new THREE.Group();
    this.uDay = { value: new THREE.Color(0, 0, 0) };
    const u = { ...stage.deepU, uDay: this.uDay };
    this.rock = stage.mat(cavernV, cavernF, u);
    this.loose = stage.mat(cavernV, cavernF, u, { side: THREE.DoubleSide }); // blocks are not told which way their sides look
    this.pieces = new Map();
    this.tris = 0;
    this.eyes = under.doors.map(d => this.#eye(d));
    this.making = this.#make(u);
  }
  // Works on it for about ms thousandths of a second; true when it is all there.
  build(ms = 1e9) {
    const t = performance.now();
    while (this.making) {
      if (this.making.next().done) this.making = null;
      if (performance.now() - t > ms) break;
    }
    return !this.making;
  }
  // A door as the light sees it: a few points in it, and which way it looks.
  #eye(d) {
    const z = (d.z0 ?? 0) + 0.2,
      f = [Math.sin(d.yaw), 0, Math.cos(d.yaw)],
      at = [[0, 0.55], [-0.5, 0.35], [0.5, 0.35], [0, 0.85]].map(([u, v]) => { const [x, Z] = world(d, u * d.w, z); return [x, d.y + v * d.tall, Z]; }); // prettier-ignore
    return { d, f, at, area: 2 * d.w * d.tall };
  }
  // How much of the day comes to a place with that normal: what it sees of the doors, and a little that the walls hand on.
  day(p, n, depth) {
    if (depth > 60) return 0;
    let v = 0;
    const { under } = this;
    for (const e of this.eyes) {
      let sum = 0;
      for (const q of e.at) {
        const x = q[0] - p[0],
          y = q[1] - p[1],
          z = q[2] - p[2],
          r = Math.hypot(x, y, z);
        if (r > 55) break;
        const out = -(x * e.f[0] + z * e.f[2]) / (r || 1), // the door's light goes inwards
          in1 = n ? (x * n[0] + y * n[1] + z * n[2]) / (r || 1) : 0.6;
        if (out <= 0.02 || in1 <= 0) continue;
        const from = [p[0] + (n?.[0] ?? 0) * 0.35, p[1] + (n?.[1] ?? 0) * 0.35, p[2] + (n?.[2] ?? 0) * 0.35];
        if (r > 1 && under.clear(from, q, 0.02) < 0.96) continue;
        sum += (out * in1 * e.area) / (3.1416 * r * r + e.area);
      }
      v += sum / e.at.length;
    }
    return cap(v * 1.6 + 0.16 * Math.exp(-Math.max(0, depth) / 4.5));
  }
  *#make(u) {
    const { under: U } = this,
      lo = U.lo.map(v => Math.floor((v - 1.5) / SIZE)),
      hi = U.hi.map(v => Math.floor((v + 1.5) / SIZE));
    // from the doors inwards, so that somebody who is quick can go in before the end of it is there: what is missing is only dark
    this.#doors(u);
    yield;
    const l = [];
    for (let i = lo[0]; i <= hi[0]; i++)
      for (let k = lo[2]; k <= hi[2]; k++)
        for (let j = lo[1]; j <= hi[1]; j++) {
          const c = [(i + 0.5) * SIZE, (j + 0.5) * SIZE, (k + 0.5) * SIZE];
          l.push([Math.min(...U.doors.map(d => Math.hypot(d.x - c[0], d.y - c[1], d.z - c[2]))), i, j, k]);
        }
    for (const [, ...q] of l.sort((a, b) => a[0] - b[0])) yield* this.#piece(...q);
    this.#water(u);
    yield;
    yield* this.#stones();
  }
  // After digging: the pieces round a place are made again. r: how far round it anything has changed.
  dug(x, y, z, r = 1) {
    const { cells } = this.under;
    cells?.clear();
    const a = [x, y, z].map(v => Math.floor((v - r - 1) / SIZE)),
      b = [x, y, z].map(v => Math.floor((v + r + 1) / SIZE));
    for (let i = a[0]; i <= b[0]; i++) for (let j = a[1]; j <= b[1]; j++) for (let k = a[2]; k <= b[2]; k++) for (const _ of this.#piece(i, j, k)); // prettier-ignore
  }
  *#piece(I, J, K) {
    const { under: U } = this,
      id = I + ',' + J + ',' + K,
      was = this.pieces.get(id);
    if (was) {
      was.geometry.dispose();
      this.group.remove(was);
      this.pieces.delete(id);
    }
    const x0 = (I * N - 1) * C,
      y0 = (J * N - 1) * C,
      z0 = (K * N - 1) * C,
      V = (this.grid ??= new Float32Array(W * W * W)),
      B = 4;
    let any = 0,
      n = 0;
    V.fill(9);
    // first roughly, in blocks of four cells: most of a piece is all rock or all air
    for (let c = 0; c < W; c += B)
      for (let b = 0; b < W; b += B)
        for (let a = 0; a < W; a += B) {
          const m = U.d(x0 + (a + 1.5) * C, y0 + (b + 1.5) * C, z0 + (c + 1.5) * C),
            all = Math.abs(m) > 1.45;
          if (all && m > 0) {
            any |= 2;
            continue;
          }
          if (!all && ++n % 12 === 0) yield;
          for (let k = c; k < Math.min(W, c + B); k++)
            for (let j = b; j < Math.min(W, b + B); j++)
              for (let i = a; i < Math.min(W, a + B); i++)
                any |=
                  (V[i + W * (j + W * k)] = all ? m : U.d(x0 + i * C, y0 + j * C, z0 + k * C)) < 0 ? 1 : 2;
        }
    if (any !== 3) return;
    const P = [],
      G = [],
      S = [],
      H = [],
      T = [],
      at = new Int32Array(W * W * W).fill(-1);
    for (let k = 0; k < W - 1; k++)
      for (let j = 0; j < W - 1; j++)
        for (let i = 0; i < W - 1; i++) {
          let m = 0,
            X = 0,
            Y = 0,
            Z = 0;
          const v = e => V[i + (e & 1) + W * (j + ((e >> 1) & 1) + W * (k + (e >> 2)))];
          for (const [e, f] of E) {
            const p = v(e),
              r = v(f);
            if (p < 0 === r < 0) continue;
            const t = p / (p - r);
            X += (e & 1) + ((f & 1) - (e & 1)) * t;
            Y += ((e >> 1) & 1) + (((f >> 1) & 1) - ((e >> 1) & 1)) * t;
            Z += (e >> 2) + ((f >> 2) - (e >> 2)) * t;
            m++;
          }
          if (!m) continue;
          const p = [x0 + (i + X / m) * C, y0 + (j + Y / m) * C, z0 + (k + Z / m) * C];
          at[i + W * (j + W * k)] = P.length / 3;
          P.push(...p);
          // out of the rock, as the eight corners have it
          const n = [v(0) + v(2) + v(4) + v(6) - v(1) - v(3) - v(5) - v(7), v(0) + v(1) + v(4) + v(5) - v(2) - v(3) - v(6) - v(7), v(0) + v(1) + v(2) + v(3) - v(4) - v(5) - v(6) - v(7)], // prettier-ignore
            long = Math.hypot(...n) || 1;
          for (let q = 0; q < 3; q++) n[q] /= long;
          G.push(...n);
          this.#say(p, n, S, H);
          if (P.length % 300 === 0) yield;
        }
    const quad = (a, b, c, d, flip) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if (flip) T.push(a, b, c, b, d, c);
      else T.push(a, c, b, b, c, d);
    };
    for (let k = 1; k < W - 1; k++)
      for (let j = 1; j < W - 1; j++)
        for (let i = 1; i < W - 1; i++) {
          const o = i + W * (j + W * k),
            a = V[o] < 0;
          if (a !== V[o + 1] < 0) quad(at[o - W - W * W], at[o - W * W], at[o - W], at[o], !a);
          if (a !== V[o + W] < 0) quad(at[o - 1 - W * W], at[o - W * W], at[o - 1], at[o], a);
          if (a !== V[o + W * W] < 0) quad(at[o - 1 - W], at[o - W], at[o - 1], at[o], !a);
        }
    if (!T.length) return;
    this.tris += T.length / 3;
    const mesh = this.#mesh(P, G, S, H, T);
    this.pieces.set(id, mesh);
    yield;
  }
  #mesh(P, G, S, H, T) {
    const g = new THREE.BufferGeometry(),
      put = (k, a, n, f) => g.setAttribute(k, new THREE.BufferAttribute(a, n, f));
    put('position', new Float32Array(P), 3);
    put('normal', new Int8Array(G.map(v => Math.round(v * 127))), 3, true);
    put('aSay', new Uint8Array(S.map(v => Math.round(cap(v) * 255))), 4, true);
    put('aHue', new Uint8Array(H.map(v => Math.round(cap(v) * 255))), 4, true);
    if (T) g.setIndex(T);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, T ? this.rock : this.loose);
    this.group.add(m);
    return m;
  }
  // What the picture has to know of a place on the rock.
  #say(p, n, S, H, hue) {
    const { under: U } = this,
      q = [p[0] + n[0] * 0.8, p[1] + n[1] * 0.8, p[2] + n[2] * 0.8],
      depth = U.depth(p[0] + n[0] * 0.2, p[1] + n[1] * 0.2, p[2] + n[2] * 0.2),
      open = 0.28 + 0.72 * cap(-U.d(...q) / 0.75);
    let wet = 0.25 * smooth(-0.1, 0.4, noise(p[0] / 9, p[2] / 9, 31)),
      lime = 0;
    for (const o of this.drips) {
      const e = Math.hypot(p[0] - o.at[0], p[2] - o.at[2]) / o.r;
      if (e > 1.6 || Math.abs(p[1] - o.at[1]) > 16) continue;
      const k = 1 - smooth(0.5, 1.5, e);
      wet = Math.max(wet, k);
      if (n[1] < 0.75 || e < 0.8)
        lime = Math.max(lime, k * smooth(-0.15, 0.25, noise((p[0] + p[2]) / 1.7, p[1] / 5, 32)));
    }
    for (const o of this.stream) {
      const e = Math.hypot(p[0] - o.at[0], p[2] - o.at[2]);
      if (e < 2.2 && Math.abs(p[1] - o.at[1]) < 1.2) wet = Math.max(wet, 1 - smooth(0.9, 2.2, e));
    }
    S.push(Math.sqrt(this.day(p, n, depth)), 1 - smooth(1, 17, depth), wet, open);
    if (hue) H.push(...hue);
    else H.push(0, 0, 0, 0.5 * lime);
  }
  // Something with its own shape and colour among the rock, lit as the rock is: { P, G, T } from below, or what a Mason made.
  *#add(P, G, T, hue) {
    const S = [],
      H = [];
    for (let i = 0; i < P.length; i += 3) {
      this.#say(P.slice(i, i + 3), G.slice(i, i + 3), S, H, typeof hue === 'function' ? hue(i / 3) : hue);
      if (i % 300 === 0) yield;
    }
    this.#mesh(P, G, S, H, T);
  }

  // ------------------------------------------------------------------ stone that water has built
  *#stones() {
    const { under: U } = this,
      sets = new Map(), // a piece of country each, so that what is behind one is not drawn
      set = (x, z) => {
        const k = Math.floor(x / 12) + ',' + Math.floor(z / 12);
        if (!sets.has(k)) sets.set(k, { P: [], G: [], T: [] });
        return sets.get(k);
      };
    for (const [n, o] of this.drips.entries()) {
      const way = 6.283 * hash(n, 1, 41); // drops come down along a crack, so what they build stands in lines
      for (let i = 0; i < o.n; i++) {
        const a = way + (hash(i, n, 42) < 0.7 ? 0 : 1.3) + 0.25 * (hash(i, n, 43) - 0.5),
          r = o.r * (2 * hash(i, n, 44) - 1),
          x = o.at[0] + Math.sin(a) * r + 0.5 * (hash(i, n, 45) - 0.5),
          z = o.at[2] + Math.cos(a) * r + 0.5 * (hash(i, n, 46) - 0.5),
          y0 = U.floor(x, o.at[1] + 0.9, z);
        if (y0 === null) continue;
        const y1 = U.roof(x, o.at[1] + 0.9, z),
          H = y1 - y0;
        if (H < 1.1 || H > 15) continue;
        const k = hash(i, n, 47),
          s = o.size ?? 1,
          l = Math.min(H * 0.62, s * (0.18 + 2.1 * k ** 3 + 0.05 * H)),
          R = 0.035 + 0.075 * l * (0.7 + 0.6 * hash(i, n, 48)),
          u = Math.min(H * 0.5, l * (hash(i, n, 49) < 0.45 ? 0.75 : 0.1) * (0.6 + 0.8 * hash(i, n, 50))),
          g = set(x, z);
        if (l + u > H * 0.86) {
          this.#spire(g, x, y0 - 0.1, z, H + 0.2, R * 1.7, i + n * 31, 0);
          U.posts.push({ x, z, r: R * 1.5, y0, y1 });
          continue;
        }
        this.#spire(g, x, y1 + 0.12, z, -l - 0.12, R, i + n * 31, 1);
        if (u > 0.16) {
          this.#spire(g, x, y0 - 0.1, z, u + 0.1, R * 1.5, i + n * 37, 1);
          if (u > 0.5) U.posts.push({ x, z, r: R * 1.3, y0, y1: y0 + u });
        }
      }
      yield;
    }
    const pale = [0, 0, 0, 0.5];
    for (const g of sets.values()) {
      yield* this.#add(g.P, g.G, g.T, pale);
      yield;
    }
    if (this.blocks?.p.length) yield* this.#lay(this.blocks);
  }
  // What a Mason has, in pieces of 12 m.
  *#lay({ p, n, m }) {
    const l = new Map();
    for (let i = 0; i < p.length / 9; i++) {
      const k = Math.floor(p[i * 9] / 12) + ',' + Math.floor(p[i * 9 + 2] / 12);
      if (!l.has(k)) l.set(k, []);
      l.get(k).push(i);
    }
    for (const t of l.values()) {
      const pick = (a, w) => t.flatMap(i => a.slice(i * 3 * w, (i + 1) * 3 * w)),
        mat = t.flatMap(i => [m[i * 12], m[i * 12 + 4], m[i * 12 + 8]]);
      yield* this.#add(pick(p, 3), pick(n, 3), null, i => { const c = this.tint(mat[i]); return c ? [...c, 1] : [0, 0, 0, 0]; }); // prettier-ignore
      yield;
    }
  }
  // Something more that is in there for now, at once: a Mason. Gives its meshes, which can be moved, hidden, or given back to take().
  put(blocks) {
    const n = this.group.children.length;
    if (blocks.p.length) for (const _ of this.#lay(blocks));
    return this.group.children.slice(n);
  }
  take(l) {
    for (const m of l) {
      m.geometry.dispose();
      this.group.remove(m);
    }
  }
  // One that hangs (h below 0), stands, or reaches from floor to roof (tip 0).
  #spire({ P, G, T }, x, y, z, h, r, seed, tip) {
    const n = r > 0.09 ? 8 : 6,
      m = Math.max(3, Math.min(9, Math.ceil(Math.abs(h) / 0.3))),
      from = P.length / 3,
      lean = [0.03 * (hash(seed, 1, 51) - 0.5) * h, 0.03 * (hash(seed, 2, 51) - 0.5) * h];
    for (let j = 0; j <= m; j++) {
      const t = tip ? 1 - (1 - j / m) ** 1.7 : j / m,
        wave = 1 + 0.09 * Math.sin(t * Math.abs(h) * 9 + seed) + 0.12 * (hash(seed, j, 52) - 0.5),
        R =
          r *
          wave *
          (tip
            ? (h > 0 ? (1 - t ** 2.6) ** 0.55 * (1 - 0.45 * t) : (1 - t) ** 0.8) *
                (1 + 0.45 * Math.exp(-t * 14)) +
              0.006
            : 0.62 + 1.1 * Math.abs(t - 0.45) ** 1.6 * 2);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832 + seed,
          f = 1 + 0.12 * Math.sin(a * 3 + seed);
        P.push(x + lean[0] * t + Math.cos(a) * R * f, y + h * t, z + lean[1] * t + Math.sin(a) * R * f);
        const ny = tip ? (Math.sign(h) * r) / Math.abs(h) : 0,
          l = Math.hypot(1, ny);
        G.push(Math.cos(a) / l, ny / l, Math.sin(a) / l);
      }
    }
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const a = from + j * n + i,
          b = from + j * n + ((i + 1) % n),
          c = a + n,
          d = b + n;
        if (h > 0) T.push(a, c, b, b, c, d);
        else T.push(a, b, c, b, d, c);
      }
  }

  // ------------------------------------------------------------------ the doors, and water
  #doors(u) {
    const P = [],
      Q = [],
      T = [];
    for (const d of this.under.doors) {
      const o = P.length / 3;
      for (const [a, b] of [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ]) {
        // prettier-ignore
        const [x, z] = world(d, a * (d.w + 1.4), (d.z0 ?? 0) - 1.2);
        P.push(x, d.y - 1.2 + b * (d.tall + 2.6), z);
        Q.push(a * d.w, b * d.tall);
      }
      T.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('aAt', new THREE.Float32BufferAttribute(Q, 2));
    g.setIndex(T);
    g.computeBoundingSphere();
    this.group.add(new THREE.Mesh(g, this.stage.mat(dayV, dayF, u, { side: THREE.DoubleSide })));
  }
  #water(u) {
    const P = [],
      R = [],
      T = [],
      { stream: l, under: U } = this,
      day = p => Math.sqrt(this.day([p[0], p[1] + 0.1, p[2]], [0, 1, 0], U.depth(p[0], p[1] + 0.2, p[2])));
    l.forEach((o, i) => {
      const a = l[Math.max(0, i - 1)].at,
        b = l[Math.min(l.length - 1, i + 1)].at,
        dx = b[0] - a[0],
        dz = b[2] - a[2],
        e = Math.hypot(dx, dz) || 1,
        k = day(o.at);
      for (const s of [-1, 1]) {
        const w = o.w + 0.35; // on under the bank
        P.push(o.at[0] - (dz / e) * w * s, o.at[1], o.at[2] + (dx / e) * w * s);
        R.push(dx / e, dz / e, o.white ?? 0.1, k);
      }
      if (i) {
        const q = i * 2;
        T.push(q - 2, q - 1, q, q - 1, q + 1, q);
      }
    });
    for (const o of this.pools) {
      const c = P.length / 3,
        k = day(o.at);
      P.push(...o.at);
      R.push(0, 0, 0, k);
      for (let i = 0; i <= 20; i++) {
        P.push(
          o.at[0] + Math.cos(i * 0.31416) * (o.r + 0.35),
          o.at[1],
          o.at[2] + Math.sin(i * 0.31416) * (o.r + 0.35),
        );
        R.push(0, 0, 0, k);
        if (i) T.push(c, c + i + 1, c + i);
      }
    }
    for (const o of this.falls)
      for (let a = 0; a < 3; a++) {
        const c = P.length / 3,
          s = Math.sin(a * 1.047 + 0.3),
          k = Math.cos(a * 1.047 + 0.3),
          m = 12;
        for (let i = 0; i <= m; i++) {
          const f = i / m, // it spreads as it comes down
            w = o.w * (0.35 + 0.65 * Math.sqrt(1 - f)) * (1 + 0.15 * Math.sin(i * 2.1 + a));
          for (const e of [-1, 1]) {
            P.push(o.at[0] + s * w * e, o.at[1] + o.h * f, o.at[2] + k * w * e);
            R.push(e * w, 9, 1, 0.02);
          }
          if (i) T.push(c + i * 2 - 2, c + i * 2 - 1, c + i * 2, c + i * 2 - 1, c + i * 2 + 1, c + i * 2);
        }
      }
    if (!T.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('aRun', new THREE.Float32BufferAttribute(R, 4));
    g.setIndex(T);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.stage.mat(poolV, poolF, u, { transparent: true, depthWrite: false, side: THREE.DoubleSide })); // prettier-ignore
    m.renderOrder = 5;
    this.group.add(m);
  }
  dispose() {
    this.group.traverse(o => o.geometry?.dispose());
  }
}

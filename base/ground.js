// Ground heights kept in ten nested squares around the walker, each twice as wide
// and half as fine as the last. Rows are added at the edges as the walker moves,
// and whole squares are quietly redone as the dunes move.
import * as THREE from 'base/vendor/three.module.min.js';
import { far } from './lanes.js';
import { spare } from './spare.js';

export const N = 256,
  LEVELS = 12,
  WALK = 10,
  S0 = 0.25; // on foot ten squares are kept; the two widest, out to 65 km, only for somebody in the air
const M = N - 1,
  half = THREE.DataUtils.toHalfFloat;

export class Clip {
  // sample(x, z, T) returns the height and leaves rock and hue in out.
  constructor(sample, out) {
    this.sample = sample;
    this.out = out;
    this.H = new Float32Array(N * N * LEVELS);
    this.RK = new Float32Array(N * N * LEVELS * 2);
    this.A = new Uint16Array(N * N * LEVELS * 4);
    this.lv = [];
    this.low = 0;
    this.top = WALK;
    this.want = 0; // the squares in use: from low up to, but not including, top
    for (let i = 0; i < LEVELS; i++) this.lv.push({ s: S0 * 2 ** i, cx: null, cz: null, T: 0 });
    const t = (data, fmt, type, f) => {
      const x = new THREE.DataArrayTexture(data, N, N, LEVELS);
      x.format = fmt;
      x.type = type;
      x.minFilter = x.magFilter = f;
      x.wrapS = x.wrapT = THREE.RepeatWrapping;
      x.needsUpdate = true;
      return x;
    };
    this.tH = t(this.H, THREE.RedFormat, THREE.FloatType, THREE.NearestFilter);
    this.tA = t(this.A, THREE.RGBAFormat, THREE.HalfFloatType, THREE.LinearFilter);
    this.job = null;
    this.next = 0;
    this.bH = new Float32Array(N * N);
    this.bR = new Float32Array(N * N * 2);
    this.bA = new Uint16Array(N * N * 4);
    this.album = null; // new Map(): squares that were made at once are kept, and laid down again when somebody is put back there (js/cinema.js)
  }
  // The height kept nearest to a place, for things that only need it roughly: far quicker than sample().
  h(x, z) {
    let l = Math.max(1, this.low);
    while (
      l < this.top - 1 &&
      Math.max(Math.abs(x / this.lv[l].s - this.lv[l].cx), Math.abs(z / this.lv[l].s - this.lv[l].cz)) > 124
    )
      l++;
    const s = this.lv[l].s;
    return this.H[l * N * N + (Math.round(z / s) & M) * N + (Math.round(x / s) & M)];
  }
  // Whether the land itself hides something from the eye: a hill or a mountain stands before all of it. at: { x, y, z } and how wide and how high it is.
  // Far off the ground is only known roughly, so it is taken to be lower than it seems, and the thing larger.
  hides(eye, at, wide, tall) {
    const dx = at.x - eye.x,
      dz = at.z - eye.z,
      d = Math.hypot(dx, dz) || 1,
      top = at.y + tall * 1.1 + 2 - eye.y;
    return [-1.2, -0.6, 0, 0.6, 1.2].every(k => {
      const x = dx - (dz / d) * wide * k,
        z = dz + (dx / d) * wide * k;
      for (let s = 30; s < d - wide * 1.2; s += Math.max(15, s * 0.04)) {
        const t = s / d;
        if (this.h(eye.x + x * t, eye.z + z * t) - eye.y - 3 - 0.012 * s > top * t) return true;
      }
      return false;
    });
  }
  // What the ground is like at one of its points, as the plants' shader sees it (coverV): [how thick the wood, how wet, how stony, how level].
  ground(l, x, z, to) {
    const { H, RK } = this,
      o = l * N * N,
      row = o + (z & M) * N,
      k = row + (x & M),
      g = 1 / (2 * this.lv[l].s),
      nx = (H[row + ((x - 1) & M)] - H[row + ((x + 1) & M)]) * g,
      nz = (H[o + ((z - 1) & M) * N + (x & M)] - H[o + ((z + 1) & M) * N + (x & M)]) * g,
      rock = RK[k * 2];
    to[0] = Math.max(0, RK[k * 2 + 1]);
    to[1] = Math.max(0, -rock);
    to[2] = Math.max(0, rock);
    to[3] = 1 / Math.sqrt(1 + nx * nx + nz * nz);
    return to;
  }
  touch(l) {
    for (const t of [this.tH, this.tA]) {
      t.addLayerUpdate(l);
      t.needsUpdate = true;
    }
  }
  // finer: the square inside this one has just been made, for the same moment. Every second point of it is a point of this one too.
  row(l, iz, x0, x1, T, H, R, o, finer = false) {
    const { sample, out } = this,
      s = this.lv[l].s,
      z = iz * s,
      r = (iz & M) * N,
      f = finer && s >= 32 === s / 2 >= 32 && this.lv[l - 1], // from 32 on the land is asked for more roughly
      e = N / 2,
      had = f && 2 * iz >= f.cz - e && 2 * iz < f.cz + e,
      p = o - N * N + ((2 * iz) & M) * N;
    far.on = far.eye = s >= 32;
    for (let ix = x0; ix < x1; ix++) {
      const k = r + (ix & M);
      if (had && 2 * ix >= f.cx - e && 2 * ix < f.cx + e) {
        const q = p + ((2 * ix) & M);
        H[o + k] = H[q];
        R[(o + k) * 2] = R[q * 2];
        R[(o + k) * 2 + 1] = R[q * 2 + 1];
        continue;
      }
      H[o + k] = sample(ix * s, z, T);
      R[(o + k) * 2] = out.rock;
      R[(o + k) * 2 + 1] = out.hue;
    }
    far.on = far.eye = false;
  }
  slopes(l, x0, x1, z0, z1, H = this.H, A = this.A, RK = this.RK, o = l * N * N) {
    const g = 1 / (2 * this.lv[l].s);
    for (let iz = z0; iz < z1; iz++)
      for (let ix = x0; ix < x1; ix++) {
        const k = o + (iz & M) * N + (ix & M);
        const nx = (H[o + (iz & M) * N + ((ix - 1) & M)] - H[o + (iz & M) * N + ((ix + 1) & M)]) * g;
        const nz = (H[o + ((iz - 1) & M) * N + (ix & M)] - H[o + ((iz + 1) & M) * N + (ix & M)]) * g;
        const q = 1 / Math.sqrt(1 + nx * nx + nz * nz);
        A[k * 4] = half(nx * q);
        A[k * 4 + 1] = half(nz * q);
        A[k * 4 + 2] = half(RK[k * 2]);
        A[k * 4 + 3] = half(RK[k * 2 + 1]);
      }
  }
  fill(l, x0, x1, z0, z1, finer = false) {
    const o = l * N * N,
      T = this.lv[l].T;
    for (let iz = z0; iz < z1; iz++) this.row(l, iz, x0, x1, T, this.H, this.RK, o, finer);
    this.slopes(l, x0 - 1, x1 + 1, z0 - 1, z1 + 1);
    this.touch(l);
  }
  // The walker has gone on while a square was redone: one more row or column on the side they went to. False once it has caught up.
  // Without this the whole strip would have to be made up in one go when the new square takes over, which can be felt at a run.
  follow(j) {
    const h = N / 2,
      v = this.lv[j.l],
      dx = Math.sign(v.cx - j.cx),
      dz = Math.sign(v.cz - j.cz);
    if (!dx && !dz) return false;
    if (dx) {
      const x = dx > 0 ? j.cx + h : j.cx - h - 1;
      for (let i = 0; i < N; i++) this.row(j.l, j.cz - h + i, x, x + 1, j.T, this.bH, this.bR, 0);
      j.cx += dx;
    }
    if (dz) {
      this.row(j.l, dz > 0 ? j.cz + h : j.cz - h - 1, j.cx - h, j.cx + h, j.T, this.bH, this.bR, 0);
      j.cz += dz;
    }
    return true;
  }
  // How fine the ground has to be for an eye this far above it, and how far out it has to go. now: the finer squares are made at once,
  // and not in the background while somebody comes down.
  span(lift, top = this.top, now = false) {
    this.want = lift > 0 ? Math.max(0, Math.min(LEVELS - 5, Math.floor(Math.log2(lift / 13)))) : 0;
    this.top = top;
    if (now || this.want > this.low) this.low = this.want;
    if (this.job && (this.job.l < this.low - 1 || this.job.l >= top)) this.job = null;
  }
  // The land itself has changed somewhere, such as a floor laid under a new house: every square is made again in the background, the finest
  // first. Making them all at once would stop the picture for most of a second.
  stale() {
    for (const v of this.lv) v.old = true;
  }
  // The same where only so much of it has changed, such as the floor of a village: the rest of every square stays as it is, which saves most of the work.
  renew(x0, z0, x1, z1) {
    for (let l = 0; l < LEVELS; l++) this.#part(l, x0, z0, x1, z1);
  }
  #part(l, x0, z0, x1, z1) {
    const v = this.lv[l],
      p = v.part;
    v.part = p
      ? [Math.min(p[0], x0), Math.min(p[1], z0), Math.max(p[2], x1), Math.max(p[3], z1)]
      : [x0, z0, x1, z1];
  }
  // What of a square that is, in its own points: null for all of it, and nothing at all if it lies outside.
  #within(l, T) {
    const v = this.lv[l],
      h = N / 2,
      [a, b, c, d] = v.part,
      r = [
        Math.max(v.cx - h, Math.floor(a / v.s)),
        Math.max(v.cz - h, Math.floor(b / v.s)),
        Math.min(v.cx + h, Math.ceil(c / v.s) + 1),
        Math.min(v.cz + h, Math.ceil(d / v.s) + 1),
      ];
    if (r[0] >= r[2] || r[1] >= r[3]) return [];
    return v.T !== T || (r[2] - r[0]) * (r[3] - r[1]) > 0.7 * N * N ? null : r;
  }
  // Only a small part of the land has changed, such as a path worn into it: that part of the finer squares is made again at once.
  patch(x0, z0, x1, z1) {
    for (let l = this.low; l < this.top && this.lv[l].s <= 1; l++) {
      const v = this.lv[l],
        h = N / 2 - 1,
        a = Math.max(Math.floor(x0 / v.s), v.cx - h),
        b = Math.min(Math.ceil(x1 / v.s) + 1, v.cx + h),
        c = Math.max(Math.floor(z0 / v.s), v.cz - h),
        d = Math.min(Math.ceil(z1 / v.s) + 1, v.cz + h);
      if (a >= b || c >= d) continue;
      this.fill(l, a, b, c, d);
      if (this.job?.l === l) this.#part(l, x0, z0, x1, z1); // what is being made in the background may still have it as it was
    }
  }
  // Whether everything is there already for somebody who stands at x, z: what is missing at the edges is then made up by update().
  stands(x, z, T) {
    return this.lv.every(
      (v, l) =>
        l < this.low ||
        l >= this.top ||
        (!v.old &&
          !v.part &&
          v.T === T &&
          Math.abs(Math.round(x / v.s) - v.cx) < 90 &&
          Math.abs(Math.round(z / v.s) - v.cz) < 90),
    );
  }
  // Everything at once: used when the walker arrives somewhere new.
  reset(l, x, z, T, finer = false) {
    const v = this.lv[l],
      h = N / 2;
    v.cx = Math.round(x / v.s);
    v.cz = Math.round(z / v.s);
    v.T = T;
    v.old = false;
    v.part = null;
    if (this.job?.l === l) this.job = null;
    if (this.#recall(l)) return;
    this.fill(l, v.cx - h, v.cx + h, v.cz - h, v.cz + h, finer);
    this.#keep(l);
  }
  #keep(l) {
    if (!this.album) return;
    const o = l * N * N,
      { cx, cz, T } = this.lv[l],
      all = this.album.get(l) ?? [];
    this.album.set(l, all);
    all.push({
      cx,
      cz,
      T,
      H: this.H.slice(o, o + N * N),
      A: this.A.slice(o * 4, (o + N * N) * 4),
    });
  }
  // The square as it was when somebody last stood there. What is missing at its edges is made up by update().
  #recall(l) {
    const v = this.lv[l],
      far = e => Math.max(Math.abs(e.cx - v.cx), Math.abs(e.cz - v.cz)),
      e = this.album?.get(l)?.reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
    if (!e || far(e) > 40) return false;
    const o = l * N * N,
      from = THREE.DataUtils.fromHalfFloat;
    this.H.set(e.H, o);
    this.A.set(e.A, o * 4);
    for (let i = 0; i < N * N; i++) {
      this.RK[(o + i) * 2] = from(e.A[i * 4 + 2]);
      this.RK[(o + i) * 2 + 1] = from(e.A[i * 4 + 3]);
    }
    Object.assign(v, { cx: e.cx, cz: e.cz, old: e.T !== v.T, T: e.T });
    this.touch(l);
    return true;
  }
  // A part that has been made in the background takes its place, but for what the walker has left behind meanwhile.
  #patched(l, x0, z0, x1, z1) {
    const v = this.lv[l],
      h = N / 2,
      o = l * N * N,
      a = Math.max(x0, v.cx - h),
      b = Math.max(z0, v.cz - h),
      c = Math.min(x1, v.cx + h),
      d = Math.min(z1, v.cz + h);
    if (a >= c || b >= d) return;
    for (let z = b; z < d; z++)
      for (let x = a; x < c; x++) {
        const k = (z & M) * N + (x & M);
        this.H[o + k] = this.bH[k];
        this.RK[(o + k) * 2] = this.bR[k * 2];
        this.RK[(o + k) * 2 + 1] = this.bR[k * 2 + 1];
      }
    this.slopes(l, a - 1, c + 1, b - 1, d + 1);
    this.touch(l);
  }
  // Only sand that the wind drives is another a little later. Where hardly anything of a square moves, as in a city or a wood, it is looked at again less often, up to
  // eight times; until the walker has gone an eighth of it, for what comes in at the edge may be a dune.
  #calm(l) {
    const v = this.lv[l],
      c = v.calm;
    return c && Math.abs(v.cx - c.cx) < N / 8 && Math.abs(v.cz - c.cz) < N / 8 ? c.k : 1;
  }
  // What a square that has been made anew because of the hour differs by from what it was.
  #moved(j, o) {
    const v = this.lv[j.l],
      { cx, cz } = j;
    if (v.T === j.T) return;
    let most = 0;
    if (Math.abs(cx - v.cx) < N / 8 && Math.abs(cz - v.cz) < N / 8)
      for (let z = cz - N / 2 + N / 8; z < cz + N / 2 - N / 8; z += 3)
        for (let x = cx - N / 2 + N / 8; x < cx + N / 2 - N / 8; x += 3) {
          const k = (z & M) * N + (x & M);
          most = Math.max(most, Math.abs(this.H[o + k] - this.bH[k]));
        }
    else most = 1;
    // so much at once is not seen: a square is drawn from 64 of its own points off, and there it is less than a dot of the screen
    const k = (0.02 + 0.08 * v.s) / Math.max(1e-6, (most * 0.0016 * 1.7 ** j.l) / Math.abs(j.T - v.T));
    v.calm = { cx, cz, k: Math.max(1, Math.min(8, k)) };
  }
  update(x, z, T, ms) {
    const h = N / 2,
      t0 = performance.now();
    const { low, top } = this;
    if (low) {
      this.lv[0].T = T;
      if (this.job?.l === low - 1)
        Object.assign(this.lv[low - 1], {
          cx: Math.round(x / this.lv[low - 1].s),
          cz: Math.round(z / this.lv[low - 1].s),
        });
    } // a finer square on its way: where it has to catch up to
    for (let l = low; l < top; l++) {
      const v = this.lv[l],
        cx = Math.round(x / v.s),
        cz = Math.round(z / v.s),
        dx = cx - v.cx,
        dz = cz - v.cz;
      if (!dx && !dz) continue;
      if (Math.abs(dx) > 90 || Math.abs(dz) > 90) {
        this.reset(l, x, z, T);
        continue;
      }
      if (dx) {
        const [a, b] = dx > 0 ? [v.cx + h, cx + h] : [cx - h, v.cx - h];
        this.fill(l, a, b, v.cz - h, v.cz + h);
        v.cx = cx;
      }
      if (dz) {
        const [a, b] = dz > 0 ? [v.cz + h, cz + h] : [cz - h, v.cz - h];
        this.fill(l, cx - h, cx + h, a, b);
        v.cz = cz;
      }
    }
    // Redo one square at a time in the background, the most out of date first.
    if (low > this.want && this.job?.l !== low - 1) {
      const v = this.lv[low - 1];
      Object.assign(v, { old: false, cx: Math.round(x / v.s), cz: Math.round(z / v.s) });
      this.job = { l: low - 1, cx: v.cx, cz: v.cz, T, i: 0 };
    }
    if (!this.job) {
      let worst = 1,
        pick = -1;
      for (let l = low; l < top; l++) {
        const q =
          this.lv[l].old || this.lv[l].part
            ? 1e9 - l
            : Math.abs(T - this.lv[l].T) / (0.0016 * 1.7 ** l * this.#calm(l));
        if (q > worst) {
          worst = q;
          pick = l;
        }
      }
      if (pick >= 0) {
        const v = this.lv[pick],
          only = v.part && !v.old ? this.#within(pick, T) : null;
        v.old = false;
        v.part = null;
        if (only?.length !== 0) this.job = { l: pick, cx: v.cx, cz: v.cz, T, i: only ? only[1] : 0, only };
      }
    }
    const j = this.job;
    const step = () => {
      if (j.only) {
        const [x0, z0, x1, z1] = j.only;
        this.row(j.l, j.i, x0, x1, j.T, this.bH, this.bR, 0);
        if (++j.i < z1) return false;
        this.#patched(j.l, x0, z0, x1, z1);
        this.job = null;
        return true;
      }
      if (j.i < N) this.row(j.l, j.cz - h + j.i, j.cx - h, j.cx + h, j.T, this.bH, this.bR, 0);
      else if (j.i === N && this.follow(j)) return false;
      else
        this.slopes(
          j.l,
          j.cx - h,
          j.cx + h,
          j.cz - h + j.i - N,
          j.cz - h + j.i - N + 1,
          this.bH,
          this.bA,
          this.bR,
          0,
        );
      if (++j.i === 2 * N) {
        const o = j.l * N * N,
          v = this.lv[j.l];
        this.#moved(j, o);
        this.H.set(this.bH, o);
        this.RK.set(this.bR, o * 2);
        this.A.set(this.bA, o * 4);
        v.cx = j.cx;
        v.cz = j.cz;
        v.T = j.T;
        this.touch(j.l);
        if (j.l < low) this.low = j.l;
        this.job = null;
      }
      return !this.job;
    };
    const left = ms - (performance.now() - t0); // what the edges have not taken
    if (j && this.job && left > 0) spare.work('ground', left, step);
  }
}

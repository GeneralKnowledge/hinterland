// Water that really runs: how deep it stands and how much of it goes where, on a grid of small squares. No drawing in it; runs in Node too.
// Between every two squares water goes from the higher surface to the lower one, keeps going by its own weight, and is held back by the
// roughness of the bed. This is the way flood maps are made ("local inertial" form of the shallow water equations: Bates, Horritt and
// Fewtrell 2010, smoothed as de Almeida and others 2012), written here from the formulas. So depths are metres and flows cubic metres a second.
// Left out: water has one height in each square, so nothing overhangs, curls or breaks; it does not swirl behind things or climb the
// outside of a bend; it carries no earth away.
const G = 9.81,
  DRY = 1e-4;

export class Flow {
  // nx by nz squares of `size` metres from corner x0, z0. bed(x, z): the height of the ground. rough: Manning's n, 0.035 for a stony brook.
  constructor({ nx, nz, size, x0, z0, bed, rough = 0.035 }) {
    Object.assign(this, { nx, nz, size, x0, z0, rough });
    const n = nx * nz;
    this.ground = new Float32Array(n); // the land alone
    this.bed = new Float32Array(n); // the land with whatever is built on it
    this.h = new Float32Array(n); // how deep
    this.qx = new Float32Array(n); // through the side towards x - 1, and towards z - 1, in square metres a second
    this.qz = new Float32Array(n);
    this.nqx = new Float32Array(n);
    this.nqz = new Float32Array(n);
    this.k = new Float32Array(n);
    this.lo = new Int32Array(nz).fill(nx); // from where to where a row is wet
    this.hi = new Int32Array(nz).fill(-1);
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) this.ground[j * nx + i] = bed(x0 + (i + 0.5) * size, z0 + (j + 0.5) * size);
    this.bed.set(this.ground);
    this.sources = []; // { cells: [...], rate: cubic metres a second }
    this.seeps = []; // dams let some through: { a: above, b: below, k }
    this.time = 0;
    this.came = this.left = 0; // how much has come in and gone out over the edge, cubic metres
    this.deepest = 0.5;
  }
  cell(x, z) {
    const i = Math.floor((x - this.x0) / this.size),
      j = Math.floor((z - this.z0) / this.size);
    return i < 1 || j < 1 || i >= this.nx - 1 || j >= this.nz - 1 ? -1 : j * this.nx + i;
  }
  at(c) {
    const i = c % this.nx;
    return [this.x0 + (i + 0.5) * this.size, this.z0 + ((c - i) / this.nx + 0.5) * this.size];
  }
  wet(c) {
    const i = c % this.nx,
      j = (c - i) / this.nx;
    if (i < this.lo[j]) this.lo[j] = i;
    if (i > this.hi[j]) this.hi[j] = i;
  }
  pour(c, m) {
    this.h[c] += m / this.size ** 2;
    this.came += m;
    this.wet(c);
  }
  // Years go by: what lies above a dam and lower than `level` stands full. from: a square of the pond. Gives how many squares that is; none are
  // filled if the water would find a way out over the edge.
  fill(from, level) {
    const seen = new Set([from]),
      l = [from];
    for (let k = 0; k < l.length; k++)
      for (const o of [l[k] - 1, l[k] + 1, l[k] - this.nx, l[k] + this.nx]) {
        const i = o % this.nx;
        if (i < 1 || i > this.nx - 2 || o < this.nx || o >= this.nx * (this.nz - 1)) return 0;
        if (this.bed[o] < level && !seen.has(o)) (seen.add(o), l.push(o));
      }
    for (const c of l) {
      const m = (level - this.bed[c] - this.h[c]) * this.size ** 2;
      if (m > 0) this.pour(c, m);
    }
    this.deepest = Math.max(this.deepest, ...l.slice(0, 1).map(c => this.h[c]), level - Math.min(...l.map(c => this.bed[c])));
    return l.length;
  }
  volume() {
    let v = 0;
    for (const h of this.h) v += h;
    return v * this.size ** 2;
  }
  // The surface at any place, or -Infinity where it is dry; and how fast it goes there.
  level(x, z) {
    const c = this.cell(x, z);
    return c < 0 || this.h[c] < 0.01 ? -Infinity : this.bed[c] + this.h[c];
  }
  speed(c) {
    const k = 0.5 / Math.max(0.05, this.h[c]),
      cap = v => Math.max(-4, Math.min(4, v));
    return [cap((this.qx[c] + this.qx[c + 1]) * k), cap((this.qz[c] + this.qz[c + this.nx]) * k)];
  }
  // Goes on by dt seconds, in as many steps as it takes to stay calm.
  run(dt) {
    let left = dt;
    while (left > 1e-6) {
      const most = Math.min(0.12, (0.55 * this.size) / Math.sqrt(G * Math.max(0.2, this.deepest))),
        t = left <= most ? left : left < 2 * most ? left / 2 : most;
      this.step(t);
      left -= t;
    }
  }
  step(dt) {
    const { nx, nz, size, bed, h, qx, qz, nqx, nqz, k, lo, hi } = this,
      nn = this.rough ** 2,
      gd = (G * dt) / size,
      per = dt / size;
    for (const s of this.sources) for (const c of s.cells) this.pour(c, (s.rate * dt) / s.cells.length);
    // 1. how much wants to go through each side
    for (let j = 1; j < nz; j++) {
      const a = Math.max(1, Math.min(lo[j], lo[j - 1]) - 1),
        b = Math.min(nx - 1, Math.max(hi[j], hi[j - 1]) + 2);
      for (let i = a, c = j * nx + a; i < b; i++, c++) {
        const z = bed[c],
          e = z + h[c];
        for (let way = 0; way < 2; way++) {
          const o = way ? c - nx : c - 1,
            q = way ? qz : qx,
            to = way ? nqz : nqx,
            zo = bed[o],
            eo = zo + h[o],
            top = z > zo ? z : zo,
            hf = (e > eo ? e : eo) - top;
          if (hf < DRY || (h[c] < DRY && h[o] < DRY)) {
            to[c] = 0;
            continue;
          }
          const step = way ? nx : 1,
            was = 0.86 * q[c] + 0.07 * (q[c - step] + (c + step < q.length ? q[c + step] : 0));
          let v = (was - gd * hf * (e - eo)) / (1 + (G * dt * nn * Math.abs(q[c])) / (hf * hf * Math.cbrt(hf)));
          // over an edge with nothing holding it up from below, water goes as over a weir; anywhere else no faster than its own waves
          const free = (e < eo ? e : eo) < top + 0.67 * hf,
            most = (free ? 1.7 : 3.13) * hf * Math.sqrt(hf);
          if (v > most) v = most;
          else if (v < -most) v = -most;
          to[c] = v;
        }
      }
    }
    this.qx = nqx;
    this.nqx = qx;
    this.qz = nqz;
    this.nqz = qz;
    // 2. no square gives more than it has
    for (let j = 1; j < nz - 1; j++) {
      const a = Math.max(1, lo[j]),
        b = Math.min(nx - 2, hi[j]);
      for (let i = a, c = j * nx + a; i <= b; i++, c++) {
        const out =
          (Math.max(0, -nqx[c]) + Math.max(0, nqx[c + 1]) + Math.max(0, -nqz[c]) + Math.max(0, nqz[c + nx])) * per;
        k[c] = out > h[c] ? h[c] / out : 1;
      }
    }
    // 3. and what goes out of one comes into the next
    let deepest = 0;
    const nlo = (this.nlo ??= new Int32Array(nz)),
      nhi = (this.nhi ??= new Int32Array(nz));
    for (let j = 0; j < nz; j++) {
      const a = Math.max(1, Math.min(lo[j], lo[j - 1] ?? nx, lo[j + 1] ?? nx) - 1),
        b = Math.min(nx - 2, Math.max(hi[j], hi[j - 1] ?? -1, hi[j + 1] ?? -1) + 1);
      nlo[j] = nx;
      nhi[j] = -1;
      if (j < 1 || j > nz - 2) continue;
      for (let i = a, c = j * nx + a; i <= b; i++, c++) {
        // each side is cut down by whoever it leaves
        let x = nqx[c],
          z = nqz[c];
        if (x) x = nqx[c] = x * (x < 0 ? k[c] : i > 1 ? k[c - 1] : 0);
        if (z) z = nqz[c] = z * (z < 0 ? k[c] : j > 1 ? k[c - nx] : 0);
        h[c] += (x + z) * per;
        h[c - 1] -= x * per;
        h[c - nx] -= z * per;
      }
    }
    for (let j = 1; j < nz - 1; j++) {
      const a = Math.max(1, Math.min(lo[j], lo[j - 1], lo[j + 1]) - 1),
        b = Math.min(nx - 2, Math.max(hi[j], hi[j - 1], hi[j + 1]) + 1);
      for (let i = a, c = j * nx + a; i <= b; i++, c++) {
        if (h[c] < 1e-7) {
          if (h[c] < 0) h[c] = 0;
          continue;
        }
        if (h[c] > deepest) deepest = h[c];
        if (i < nlo[j]) nlo[j] = i;
        nhi[j] = i;
      }
    }
    for (const s of this.seeps) this.#seep(s, dt);
    if (this.mouth) this.#out(this.mouth, dt);
    // 4. what reaches the edge is gone
    for (const j of [1, nz - 2])
      for (let i = Math.max(1, nlo[j]), c = j * nx + i; i <= nhi[j]; i++, c++) {
        if (j === 1 && !this.openTop) continue;
        const out = Math.min(h[c], 1.7 * h[c] ** 1.5 * per);
        h[c] -= out;
        this.left += out * size * size;
        nqz[c + nx] = 0;
      }
    this.nlo = lo;
    this.nhi = hi;
    this.lo = nlo;
    this.hi = nhi;
    this.deepest = deepest;
    this.time += dt;
  }
  // A river that goes on past the last column runs out as it would down its own slope. mouth: { slope }
  #out({ slope }, dt) {
    const { nx, nz, h, size } = this,
      per = (dt * Math.sqrt(slope)) / this.rough / size;
    for (let j = 1; j < nz - 1; j++) {
      const c = j * nx + nx - 2;
      if (h[c] < 0.02) continue;
      const out = Math.min(h[c] * 0.6, h[c] ** (5 / 3) * per);
      h[c] -= out;
      this.left += out * size * size;
    }
  }
  #seep({ a, b, k }, dt) {
    const { h, bed, size } = this,
      d = bed[a] + h[a] - Math.max(bed[b] + h[b], this.ground[a]);
    if (d <= 0) return;
    const m = Math.min(h[a] * 0.3, (k * d * dt) / size);
    h[a] -= m;
    h[b] += m;
    this.wet(b);
  }
}

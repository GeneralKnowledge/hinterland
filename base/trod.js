// What gives way to whoever goes through it: grass and corn bend aside round a body, lie down where a foot or a wheel has been, and get up again
// by and by. One small picture of the ground about the eye, 64 m square, that every blade looks into (glsl-green.js, coverV): which way it has been
// pushed, and how far. It costs the graphics card one look for each blade, and the processor a few dots for each step.
//   const t = new Trod(stage)
//   t.go(id, x, z, 'foot' | 'hoof' | 'cart')    where somebody is now, as often as a game likes; nothing is done until they have moved on a little
//   t.update(dt)                                once a frame
import * as THREE from './vendor/three.module.min.js';

const N = 256,
  CELL = 0.25, // metres
  WIDE = N * CELL,
  BAND = 16, // so many rows get up a little at a time
  TURN = 2, // seconds until all of them have
  HALF = 75, // and until what lies is half up again
  KINDS = {
    foot: { r: 0.46, k: 0.85, step: 0.3 },
    hoof: { r: 0.6, k: 0.95, step: 0.35 },
    cart: { r: 0.34, k: 1, step: 0.3, apart: 0.7 },
  },
  { floor, hypot, max, min, round } = Math;
export class Trod {
  constructor(stage) {
    this.stage = stage;
    this.data = new Uint8Array(N * N * 4);
    this.lies = new Uint8Array(N); // which rows have anything in them
    this.last = new Map();
    this.now = this.due = 0;
    this.band = 0;
    this.at = null;
    const t = (this.tex = new THREE.DataTexture(this.data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    stage.U.tTrod.value = t;
    stage.U.uTrod.value.set(1 / WIDE, WIDE / 2 - 2, 0);
  }
  clear() {
    this.data.fill(0);
    this.lies.fill(0);
    this.last.clear();
    this.tex.clearUpdateRanges();
    this.tex.needsUpdate = true;
  }
  #sent(row, rows = 1) {
    this.tex.addUpdateRange(row * N * 4, rows * N * 4);
    this.tex.needsUpdate = true;
  }
  // Pressed down round x, z by something that goes the way vx, vz (one long): flat in the middle, and pushed to either side further out.
  press(x, z, vx, vz, { r, k }) {
    const { data } = this,
      { eye } = this.stage,
      e = r + CELL;
    if (max(Math.abs(x - eye.x), Math.abs(z - eye.z)) > WIDE / 2 - 2 - e) return;
    for (let j = floor((z - e) / CELL); j <= floor((z + e) / CELL); j++) {
      const row = ((j % N) + N) % N;
      for (let i = floor((x - e) / CELL); i <= floor((x + e) / CELL); i++) {
        const dx = (i + 0.5) * CELL - x,
          dz = (j + 0.5) * CELL - z,
          d = hypot(dx, dz) / e;
        if (d >= 1) continue;
        const o = (row * N + (((i % N) + N) % N)) * 4,
          w = k * min(1, 1.5 * (1 - d * d)),
          side = dx * -vz + dz * vx, // how far to one side of the way
          s = max(-1, min(1, side / (r * 0.6))),
          qx = vx * 0.65 - vz * s,
          qz = vz * 0.65 + vx * s,
          l = max(1, hypot(qx, qz));
        data[o] += (128 + (127 * qx) / l - data[o]) * w;
        data[o + 1] += (128 + (127 * qz) / l - data[o + 1]) * w;
        data[o + 2] = max(data[o + 2], round(255 * w));
      }
      this.lies[row] = 1;
      this.#sent(row);
    }
  }
  go(id, x, z, kind = 'foot') {
    const o = this.last.get(id);
    if (!o) return void this.last.set(id, { x, z, at: this.now });
    o.at = this.now;
    const K = KINDS[kind],
      dx = x - o.x,
      dz = z - o.z,
      d = hypot(dx, dz);
    if (d < K.step) return;
    const vx = dx / d,
      vz = dz / d,
      n = d > 6 ? 0 : floor(d / K.step); // further than that they did not walk
    for (let i = 1; i <= n; i++) {
      const X = o.x + vx * K.step * i,
        Z = o.z + vz * K.step * i;
      if (!K.apart) this.press(X, Z, vx, vz, K);
      else for (const s of [-K.apart, K.apart]) this.press(X - vz * s, Z + vx * s, vx, vz, K);
    }
    o.x = n ? o.x + vx * K.step * n : x;
    o.z = n ? o.z + vz * K.step * n : z;
  }
  // Ground that has just come into the picture is clean: what its dots said was about a place 64 m away.
  #follow() {
    const { eye } = this.stage,
      cx = floor(eye.x / CELL),
      cz = floor(eye.z / CELL),
      was = this.at;
    this.at = [cx, cz];
    if (!was) return;
    const dx = cx - was[0],
      dz = cz - was[1];
    if (!dx && !dz) return;
    if (max(Math.abs(dx), Math.abs(dz)) >= N) return void this.clear();
    const { data, lies } = this,
      wrap = v => ((v % N) + N) % N,
      half = N / 2;
    for (let k = 0; k < Math.abs(dz); k++) {
      const row = wrap(dz > 0 ? was[1] + half + k : was[1] - half - 1 - k);
      if (!lies[row]) continue;
      data.fill(0, row * N * 4, (row + 1) * N * 4);
      lies[row] = 0;
      this.#sent(row);
    }
    if (dx)
      for (let row = 0; row < N; row++) {
        if (!lies[row]) continue;
        let any = false;
        for (let k = 0; k < Math.abs(dx); k++) {
          const o = (row * N + wrap(dx > 0 ? was[0] + half + k : was[0] - half - 1 - k)) * 4;
          if (data[o + 2]) any = true;
          data[o + 2] = 0;
        }
        if (any) this.#sent(row);
      }
  }
  update(dt) {
    this.now += dt;
    this.#follow();
    this.stage.U.uTrod.value.z = this.lies.includes(1) ? 1 : 0;
    if ((this.due += dt) < (TURN * BAND) / N) return;
    this.due = 0;
    const { data, lies, band } = this;
    this.band = (band + BAND) % N;
    for (let row = band; row < band + BAND; row++) {
      if (!lies[row]) continue;
      let left = 0;
      for (let o = row * N * 4 + 2; o < (row + 1) * N * 4; o += 4)
        if (data[o]) left += data[o] = max(0, data[o] * 0.5 ** (TURN / HALF) - Math.random()); // by chance, or the last of it would never go // prettier-ignore
      lies[row] = left ? 1 : 0;
      this.#sent(row);
    }
    if (!band && this.last.size > 60) for (const [id, o] of this.last) if (this.now - o.at > 5) this.last.delete(id); // prettier-ignore
  }
}

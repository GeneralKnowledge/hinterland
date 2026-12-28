// The rock of a mountain (rock.js) as somebody from above can walk, stoop and crawl in it. The questions are those of base/under.js; only how far a
// place is from the rock is worked out from the cells, smoothed as their skin is (skin.js), so that what one sees is what one bumps into.
import { Under, STAND, CRAWL } from 'base/under.js';
import { C, W, H, D, OPEN, POOL } from './rock.js';

const NEAR = 0.8,
  X = W + 1,
  Y = H + 1,
  Z = D + 1;
export class Hole extends Under {
  constructor(rock) {
    super({ parts: [], rough: 0 });
    this.rock = rock;
    this.n = new Uint8Array(X * Y * Z); // how many of the eight cells round each corner are open
    const { k } = rock;
    for (let c = 0; c < k.length; c++) if (k[c] === OPEN || k[c] === POOL) this.#dig(c);
    this.known = rock.dug.length;
    this.shut = rock.shut.length;
  }
  #dig(c, by = 1) {
    const x = c % W,
      y = Math.floor(c / W) % H,
      z = Math.floor(c / W / H);
    for (let i = 0; i < 8; i++) {
      const o = ((z + (i >> 2)) * Y + y + ((i >> 1) & 1)) * X + x + (i & 1);
      this.n[o] += by * (z + (i >> 2) ? 1 : 2); // the crack goes on out into the open for a little way, as wide as it is
    }
  }
  // What has been dug or shut since.
  renew() {
    const { dug, shut } = this.rock;
    for (; this.shut < shut.length; this.shut++) this.#dig(shut[this.shut], -1);
    for (; this.known < dug.length; this.known++) this.#dig(dug[this.known]);
  }
  d(x, y, z) {
    const a = x / C,
      b = y / C,
      c = Math.max(0, z / C),
      i = Math.floor(a),
      j = Math.floor(b),
      k = Math.floor(c);
    if (i < 0 || j < 0 || i >= W || j >= H || k >= D || z < -2.4) return NEAR;
    const { n } = this,
      u = a - i,
      v = b - j,
      w = c - k,
      o = (k * Y + j) * X + i,
      p = o + X * Y,
      s =
        (1 - w) * ((1 - v) * ((1 - u) * n[o] + u * n[o + 1]) + v * ((1 - u) * n[o + X] + u * n[o + X + 1])) +
        w * ((1 - v) * ((1 - u) * n[p] + u * n[p + 1]) + v * ((1 - u) * n[p + X] + u * n[p + X + 1]));
    return Math.max(-NEAR, Math.min(NEAR, (0.4 - s / 8) * 2 * C));
  }
  // The lowest that the roof comes for whoever stands about there.
  tall(x, y, z) {
    const f = this.stand(x, y - 0.5, z);
    if (f === null) return CRAWL;
    let t = STAND;
    for (const [a, b] of [
      [0, 0],
      [0.3, 0],
      [-0.3, 0],
      [0, 0.3],
      [0, -0.3],
    ]) {
      const r = this.roof(x + a, f + 0.6, z + b);
      if (r !== null) t = Math.min(t, r - f - 0.04);
    }
    return Math.max(CRAWL, t);
  }
}

// Under the surface of the lake, the meres and the ponds: weed on the bed, and what the eye sees that goes down there (base/below.js, base/waterweed.js).
//   beds(x, z, r, date)   where weed stands: the same places every year, high in summer, a few brown stumps in winter
import { Below } from 'base/below.js';
import { Waterweed } from 'base/waterweed.js';
import { hash, noise } from 'base/random.js';
import { TOUCH } from 'base/stage.js';
import { YEAR } from 'base/season.js';
import { sample, water } from './map.js';

const { hypot, min, max, floor, sin, PI } = Math,
  STEP = 0.75,
  SEEN = TOUCH ? 15 : 24,
  SEES = 8; // metres until everything is green, in a pond
// How high it stands in the course of the year, 0..1: it comes up in spring, is highest late in summer and sinks away when it gets cold.
export const stands = date =>
  0.16 + 0.84 * max(0, sin(PI * min(1, max(0, ((date % YEAR) / YEAR - 0.04) / 0.76)))) ** 0.7;
export function beds(x, z, r, date) {
  const l = [],
    up = stands(date);
  for (let i = floor((x - r) / STEP); i <= (x + r) / STEP; i++)
    for (let j = floor((z - r) / STEP); j <= (z + r) / STEP; j++) {
      // in drifts, one kind here and the other there
      const thick = noise(i / 9, j / 9, 3520) + 0.25 * noise(i / 2.7, j / 2.7, 3521);
      if (hash(i, j, 3522) > thick * 1.5 - 0.35) continue;
      const X = (i + hash(i, j, 3523)) * STEP,
        Z = (j + hash(i, j, 3524)) * STEP,
        d = hypot(X - x, Z - z);
      if (d > r) continue;
      const y = sample(X, Z),
        deep = water(X, Z) - y;
      // it wants light: not in the deep, and not where the water falls dry
      if (deep < 0.55 || deep > 4.2) continue;
      const seed = hash(i, j, 3525);
      l.push({ kind: +(noise(i / 15, j / 15, 3526) > 0.5), x: X, y, z: Z, d, seed, yaw: 6.283 * hash(i, j, 3527), high: min(deep - 0.15, (0.7 + 1.6 * seed) * up) }); // prettier-ignore
    }
  return l.sort((a, b) => a.d - b.d);
}
export class Underwater {
  constructor(g) {
    const { stage } = g;
    Object.assign(this, { g, wait: 0, at: null, in: false });
    this.below = new Below(stage, { small: TOUCH, pond: 1, wide: 0.42, far: 0.3, strong: 0.3 });
    this.weed = new Waterweed(stage, TOUCH ? 160 : 420);
    stage.before.push(() => this.#eye());
  }
  // Whether the eye is under, asked before each picture, as films move it by themselves.
  #eye() {
    const { eye } = this.g.stage,
      y = water(eye.x, eye.z),
      on = !this.g.inside?.() && eye.y < y - 0.01 && eye.y > sample(eye.x, eye.z) - 0.5;
    if (on || this.in) this.below.under(on ? y : null, SEES);
    this.in = on;
  }
  step(dt) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.5;
    const { eye } = this.g.stage,
      day = floor(this.g.date());
    if (this.at && this.at.day === day && hypot(this.at.x - eye.x, this.at.z - eye.z) < 4) return;
    this.at = { x: eye.x, z: eye.z, day };
    this.weed.set(eye.y > water(eye.x, eye.z) + 30 ? [] : beds(eye.x, eye.z, SEEN, day), SEEN);
  }
}

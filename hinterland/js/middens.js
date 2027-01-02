// The rubbish heap at the edge of every village and among the homesteads: what broke, was swept out, and would not even burn. It grows through the
// year and is spread on the fields in spring. In the cities the streets see to their own.
import { Mason } from 'base/blocks.js';
import { midden, heaped } from 'base/leftovers.js';
import { TOUCH } from 'base/stage.js';
import { YEAR } from 'base/world.js';
import { hash } from 'base/random.js';
import { sample, water } from './map.js';
import { sites, tidy } from './steading.js';

const SEEN = TOUCH ? 110 : 150,
  STEPS = 6; // how many heights of it are drawn
export class Middens {
  // villages(): every one that is awake; road(x, z): metres to the nearest road; date(): today; built(id): what a village has
  // in common and where ([{ x, z, r }]), or nothing yet
  constructor(homes, { villages, road, date, built }) {
    Object.assign(this, { homes, villages, road, date, built, at: new Map(), shown: new Map() });
  }
  // Somewhere behind the houses, off the road and not in anybody's garden or field. Looked for once.
  #village(h) {
    const K = Math.round(Math.abs(h.x) + Math.abs(h.z)),
      common = this.built(h.id);
    if (!common) return null; // not laid out yet: the next time
    return this.#find(h, K, 26, 44, (x, z, X, Z) =>
      h.plots.every(p => Math.hypot(p.x - x, p.z - z) > p.r + 3.5) &&
      h.fields.every(f => Math.hypot(f.x - x, f.z - z) > Math.max(f.w, f.d) + 2.5) &&
      (h.spots ?? []).every(p => Math.hypot(p.x - x, p.z - z) > p.r + 3) &&
      common.every(p => Math.hypot(p.x - X, p.z - Z) > p.r + 2.5) &&
      !(h.well && Math.hypot(h.well.x - x, h.well.z - z) < 12) && !tidy(X, Z)); // prettier-ignore
  }
  #hamlet(o) {
    return this.#find(o, o.k, 16, 44, (x, z, X, Z) =>
      o.plots.every(p => Math.hypot(p.mx - X, p.mz - Z) > 11.5) &&
      o.fields.every(f => {
        const a = (x - f.x) * f.c - (z - f.z) * f.s,
          b = (x - f.x) * f.s + (z - f.z) * f.c;
        return Math.abs(a) > f.w + 2.5 || Math.abs(b) > f.d + 2.5;
      })); // prettier-ignore
  }
  #find(o, k, from, to, free) {
    let at = this.at.get(o.id);
    if (at !== undefined) return at;
    at = null;
    for (let i = 0; i < 90 && !at; i++) {
      const a = hash(k, i, 1781) * 6.283,
        r = from + (to - from) * hash(k, i, 1782),
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        X = o.x + x,
        Z = o.z + z,
        y = sample(X, Z);
      if (this.road(X, Z) < 6 || water(X, Z) > y - 0.4 || !free(x, z, X, Z)) continue;
      if ([[2, 0], [-2, 0], [0, 2], [0, -2]].some(q => Math.abs(sample(X + q[0], Z + q[1]) - y) > 0.8)) continue; // prettier-ignore
      at = { x: X, z: Z, y, yaw: a, k };
    }
    this.at.set(o.id, at);
    return at;
  }
  // left: how many may be built at once
  tend(eye, left) {
    const { shown, homes } = this,
      close = o => Math.hypot(o.x - eye.x, o.z - eye.z) < SEEN + 45,
      l = [
        ...this.villages().filter(close).filter(h => h.sort !== 'machine' && h.world.s.places[h.id].folk).map(h => [h.id, this.#village(h)]),
        ...sites.filter(close).map(o => [o.id, this.#hamlet(o)]),
      ].filter(([, at]) => at); // prettier-ignore
    for (const [id, at] of shown)
      if (Math.hypot(at.x - eye.x, at.z - eye.z) > SEEN + 80) {
        homes.drop('midden ' + id);
        shown.delete(id);
      }
    for (const [id, at] of l) {
      const full = Math.ceil(heaped(this.date(), YEAR, at.k) * STEPS) / STEPS;
      if (shown.get(id)?.full === full || left < 1) continue;
      left--;
      const b = new Mason(hash(at.k, 1, 1783)),
        c = Math.cos(at.yaw),
        s = Math.sin(at.yaw);
      midden(b, full, at.k, (x, z) => sample(at.x + x * c + z * s, at.z - x * s + z * c) - at.y);
      homes.thing('midden ' + id, at, b, { reach: 4 });
      shown.set(id, { ...at, full });
    }
    return left;
  }
}

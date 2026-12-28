// What stirs over still water, and where: midges at its edge morning and evening, dragonflies in the sun, rings where a fish has come up.
// How they look and move is base/overwater.js and base/splash.js. Nothing of it is kept.
import { Overwater } from 'base/overwater.js';
import { Rings } from 'base/splash.js';
import { smooth } from 'base/random.js';
import { still } from './habitats.js';
import { sample, water } from './map.js';

const SEEN = 48;
export class OverWater {
  constructor(stage, habitats) {
    Object.assign(this, { stage, habitats, looking: 0, next: 2, pools: [] });
    this.flies = new Overwater(stage);
    this.rings = new Rings(stage, 12);
  }
  #look() {
    const { eye } = this.stage,
      near = (kind, r) => this.habitats.near(kind, eye.x, eye.z, r),
      by = (a, b) => Math.hypot(a.x - eye.x, a.z - eye.z) - Math.hypot(b.x - eye.x, b.z - eye.z),
      l = [];
    this.pools = near('pool', SEEN);
    // no two columns in one place, though one shore may offer many
    const add = (o, y, r, midges) => {
      if (l.every(q => Math.hypot(q.x - o.x, q.z - o.z) > 9))
        l.push({ id: o.id, x: o.x, y, z: o.z, r, midges });
    };
    for (const o of near('reeds', SEEN).sort(by)) add(o, o.y, 5, 1);
    for (const o of near('bank', SEEN).sort(by)) add(o, o.y, 4, 0.8);
    for (const o of this.pools.sort(by)) add(o, o.y, o.r + 0.6, 0.6);
    this.flies.spots = l.sort(by).slice(0, 8);
  }
  // Somewhere on the water near by, deep enough for a fish to come up from below.
  #rise() {
    const { eye } = this.stage;
    for (let k = 0; k < 5; k++) {
      const p = k < 1 && this.pools.length ? this.pools[Math.floor(Math.random() * this.pools.length)] : null,
        a = Math.random() * 6.283,
        d = p ? 0.5 * p.r * Math.random() : 5 + 40 * Math.random() ** 1.4,
        x = (p ?? eye).x + Math.cos(a) * d,
        z = (p ?? eye).z + Math.sin(a) * d,
        y = water(x, z);
      if (y < -1e6 || y - sample(x, z) < 0.7 || (!p && !still(x, z))) continue;
      return this.rings.add(x, y, z, 0.7 + 1.1 * Math.random(), 0.75, 2.6);
    }
  }
  // calm: 1 in fair weather, less as it rains
  update(dt, { calm }) {
    if ((this.looking -= dt) < 0) {
      this.looking = 0.8;
      this.#look();
    }
    const up = this.stage.sky.sun.y,
      dry = smooth(0.45, 0.85, up > 0 ? calm : 1),
      low = smooth(-0.16, -0.04, up) * smooth(0.62, 0.3, up); // the hours when the sun is low
    this.flies.update(dt, { dance: dry * (0.25 * smooth(0, 0.1, up) + 0.75 * low), hunt: dry * smooth(0.1, 0.34, up) }); // prettier-ignore
    if ((this.next -= dt) < 0) {
      this.next = (1 + 5 * Math.random()) / (0.5 + low);
      this.#rise();
    }
    this.rings.update(dt);
  }
}

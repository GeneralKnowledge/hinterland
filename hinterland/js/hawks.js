// Birds of prey by day: a kestrel that hangs over open grass and drops on a vole, then moves along, and a falcon that rings high over a city and stoops on
// its pigeons. One of each at most, only near the walker, and nothing is saved.
import { Birds } from 'base/birds.js';
import { hash } from 'base/random.js';
import { sample, water } from './map.js';

const { floor, hypot, random } = Math,
  AWAY = { x: 0, z: 1e6, r: 10 };
export class Hawks {
  constructor(g) {
    Object.assign(this, { g, wait: 0 });
    this.birds = new Birds(g.edge.stage, { max: 2, ground: (x, z) => Math.max(sample(x, z), water(x, z)), perches: () => [] }); // prettier-ignore
    this.birds.t = 0;
    const flock = (size, high, speed) => this.birds.flock({ n: 1, look: 'dark', size, home: { ...AWAY }, high, sits: false, speed }); // prettier-ignore
    this.kestrel = { f: flock(0.62, 14, 7), at: null, next: 6, down: 0 };
    this.falcon = { f: flock(0.9, 60, 15), at: null, next: 15, down: 0 };
  }
  // Where the kestrel hunts from: somewhere near, another one every half a minute.
  #field(st) {
    const n = floor(this.birds.t / 35),
      x = st.x + (hash(n, 1, 3101) - 0.5) * 120,
      z = st.z + (hash(n, 2, 3101) - 0.5) * 120;
    return this.g.grove.about(x, z, 12).length || water(x, z) > sample(x, z) ? null : { x, z, r: 2.5 };
  }
  #city(st) {
    const c = (this.g.cities ?? []).find(c => hypot(c.at.x - st.x, c.at.z - st.z) < c.at.wide + 100);
    return c ? { x: c.at.x, z: c.at.z, r: c.at.wide * 0.4 } : null;
  }
  #fly(h, at, dt, every, speed) {
    const { f } = h;
    if (!at) {
      if (h.at) {
        h.at = null;
        f.home = { ...AWAY };
        for (const b of f.birds) b.z = AWAY.z;
      }
      return;
    }
    if (!h.at || hypot(at.x - h.at.x, at.z - h.at.z) > 1) {
      // it comes over from where it was, or appears high up
      if (h.at) this.birds.go(f, at, { high: f.high, round: 1e5 });
      else this.birds.put(f, at, { high: f.high, round: 1e5 });
      h.at = at;
    }
    if ((h.next -= dt) < 0) {
      // the stoop
      h.next = every * (0.6 + 0.8 * random());
      h.down = 2.2;
      const x = at.x + (random() - 0.5) * 8,
        z = at.z + (random() - 0.5) * 8,
        [b] = f.birds;
      f.speed = speed * 3;
      f.goal = { x, y: h === this.kestrel ? sample(x, z) + 0.4 : b.y - 40, z };
      f.hold = 2.2;
    }
    if (h.down > 0 && (h.down -= dt) <= 0) f.speed = speed;
  }
  update(dt, { v = 0 } = {}) {
    const { g } = this,
      { st } = g,
      day = g.sky.sun.y > 0.08 && !(g.air?.rain > 0.4);
    if ((this.wait -= dt) < 0) {
      this.wait = 2;
      this.field = day ? this.#field(st) : null;
      this.town = day ? this.#city(st) : null;
    }
    this.#fly(this.kestrel, this.field, dt, 11, 7);
    this.#fly(this.falcon, this.town, dt, 25, 15);
    if (this.field || this.town || this.birds.mesh.visible) this.birds.update(dt, { x: st.x, y: st.y, z: st.z, v });
  }
}

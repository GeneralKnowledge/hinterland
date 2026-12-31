// The birds one notices singly. By day a kestrel hangs over open grass and drops on a vole, a falcon rings high over a city and stoops on its pigeons, and
// an eagle wheels where the land stands high; a kingfisher darts along the bank; in spring and summer a lark goes up singing over the fields, and a cuckoo
// calls from the trees. One of each at most, only near the walker, and nothing is saved.
import { Birds } from 'base/birds.js';
import { cry } from 'base/calls.js';
import { hash } from 'base/random.js';
import { YEAR } from 'base/season.js';
import { sample, water } from './map.js';

const { floor, hypot, random } = Math,
  AWAY = { x: 0, z: 1e6, r: 10 };
export class Hawks {
  constructor(g) {
    Object.assign(this, { g, wait: 0 });
    this.birds = new Birds(g.edge.stage, { max: 5, ground: (x, z) => Math.max(sample(x, z), water(x, z)), perches: () => [] }); // prettier-ignore
    this.birds.t = 0;
    const flock = (size, high, speed) => this.birds.flock({ n: 1, look: 'dark', size, home: { ...AWAY }, high, sits: false, speed }); // prettier-ignore
    this.kestrel = { f: flock(0.62, 14, 7), at: null, next: 6, down: 0 };
    this.falcon = { f: flock(0.9, 60, 15), at: null, next: 15, down: 0 };
    this.eagle = { f: flock(1.7, 75, 10), at: null, next: 60, down: 0 };
    this.lark = { f: flock(0.2, 22, 4), at: null, next: 1e9, down: 0, say: 2 };
    this.fisher = { f: this.birds.flock({ n: 1, look: 'bright', size: 0.24, home: { ...AWAY }, high: 0.9, sits: false, speed: 11 }), at: null, next: 1e9, down: 0 }; // prettier-ignore
    this.cuckoo = 8;
  }
  // High ground within sight: where the eagle is.
  #heights(st) {
    for (let k = 0; k < 8; k++) {
      const x = st.x + 260 * Math.sin(k * 0.785),
        z = st.z + 260 * Math.cos(k * 0.785);
      if (sample(x, z) > 90) return { x: floor(x / 100) * 100, z: floor(z / 100) * 100, r: 80 };
    }
    return null;
  }
  // The water's edge near by, another stretch of it every quarter of a minute.
  #bank(st) {
    const l = this.g.habitats?.near('bank', st.x, st.z, 45) ?? [];
    if (!l.length) return null;
    const p = l[floor(hash(floor(this.birds.t / 14), 3, 3102) * l.length)];
    return { x: p.x, z: p.z, r: 2 };
  }
  #say(what, x, y, z) {
    const { g } = this,
      { eye } = g.stage,
      near = 1 / (1 + (hypot(x - eye.x, y - eye.y, z - eye.z) / 45) ** 1.6);
    cry(g.sound, what, 0.5, near, Math.sin(Math.atan2(x - eye.x, eye.z - z) + eye.yaw) * 0.7);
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
    const season = (g.date() % YEAR) / (YEAR / 4);
    if ((this.wait -= dt) < 0) {
      this.wait = 2;
      this.field = day ? this.#field(st) : null;
      this.town = day ? this.#city(st) : null;
      this.high = day ? this.#heights(st) : null;
      this.water = day && season < 3 ? this.#bank(st) : null;
      this.meadow = day && season < 2 && !this.town && this.field ? { x: this.field.x + 25, z: this.field.z - 18, r: 1 } : null;
    }
    this.#fly(this.kestrel, this.field, dt, 11, 7);
    this.#fly(this.falcon, this.town, dt, 25, 15);
    this.#fly(this.eagle, this.high, dt, 70, 10);
    this.#fly(this.lark, this.meadow, dt, 1e9, 4);
    this.#fly(this.fisher, this.water, dt, 1e9, 11);
    if (this.meadow && (this.lark.say -= dt) < 0) {
      const [b] = this.lark.f.birds;
      this.lark.say = 1.3 + 2 * random();
      this.#say('lark', b.x, b.y, b.z);
    }
    if (day && season < 1 && (this.cuckoo -= dt) < 0) {
      this.cuckoo = 6 + 25 * random();
      this.#say('cuckoo', st.x + 70, st.y + 12, st.z - 50);
    }
    if (this.field || this.town || this.high || this.water || this.birds.mesh.visible) this.birds.update(dt, { x: st.x, y: st.y, z: st.z, v });
  }
}

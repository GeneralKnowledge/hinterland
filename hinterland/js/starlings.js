// Starlings. From autumn until spring they come together before dark, hundreds in one flock, wheel over the place where they will sleep, a marsh with reeds or a thick
// piece of wood, folding and stretching, away from a hawk if one comes, and then pour down into it all at once. On other evenings there are none. By day they
// are off in the fields somewhere else, and nothing is saved.
// Each keeps to its seven nearest, however far those are: arxiv.org/abs/0709.1916. That alone makes the shapes; see WAYS in base/birds.js.
import { Birds } from 'base/birds.js';
import { hash } from 'base/random.js';
import { YEAR } from 'base/season.js';
import { TOUCH } from 'base/stage.js';
import { shares, VERDURE, WEALD } from './land.js';
import { sample, water } from './map.js';
import { hour } from './crows.js';

const { sin, cos, hypot, floor, random } = Math,
  MANY = TOUCH ? 80 : 190, // that think for themselves, and for each so many that fly with it
  EACH = TOUCH ? 4 : 6,
  FAR = 380,
  HAWK = [18, 45]; // seconds between two of its dives
// Whether they come together at a place on a day.
export const tonight = (p, day) => {
  const u = (day % YEAR) / YEAR;
  return (u > 0.52 || u < 0.1) && hash(floor(p.x), floor(p.z), 2900 + (floor(day) % 4000)) < 0.6;
};
export class Starlings {
  constructor(g) {
    Object.assign(this, { g, wait: 0, at: null, loud: 0 });
    this.birds = new Birds(g.edge.stage, {
      max: MANY * EACH + 1,
      ground: (x, z) => Math.max(sample(x, z), water(x, z)),
      perches: () => [],
    });
    this.birds.t = 0;
    const home = { x: 0, z: 1e6, r: 40 };
    this.flock = this.birds.flock({ n: MANY, each: EACH, loose: 6, look: 'starling', ways: 'starling', size: 0.5, home, high: 44, shy: 14, sits: false, speed: 13, spread: 1.6 }); // prettier-ignore
    this.hawk = this.birds.flock({
      n: 1,
      look: 'dark',
      size: 0.8,
      home: { ...home },
      high: 66,
      sits: false,
      speed: 13,
    });
    this.flock.spots = n => this.#beds(n);
  }
  // Where they sleep: down among the reeds, or in the tops of a few trees.
  #beds(n) {
    const { at, g } = this;
    if (!at) return [];
    if (at.trees) return g.grove.tops(at.x, at.z, at.r, n);
    return Array.from({ length: n }, () => {
      const a = 6.283 * random(),
        d = at.r * Math.sqrt(random()),
        [x, z] = [at.x + sin(a) * d, at.z + cos(a) * d];
      return { x, y: Math.max(sample(x, z), water(x, z)) + 0.9 + 0.7 * random(), z };
    });
  }
  #place() {
    const { g } = this,
      { st } = g,
      day = g.date(),
      w = shares(st.x, st.z);
    if (w[WEALD] + w[VERDURE] < 0.5) return null;
    const near = p => hypot(p.x - st.x, p.z - st.z),
      l = (g.habitats?.near('marsh', st.x, st.z, FAR) ?? []).filter(m => tonight(m, day)).map(m => ({ x: m.x, z: m.z, r: Math.min(14, m.r * 0.6), id: m.id })); // prettier-ignore
    if (l.length) return l.sort((a, b) => near(a) - near(b))[0];
    // or a wood at the edge of open ground, one in each square of 500 m
    const n = { x: floor(st.x / 500), z: floor(st.z / 500) };
    for (let k = 0; k < 8; k++) {
      const p = { x: (n.x + hash(n.x, n.z, 2890 + k)) * 500, z: (n.z + hash(n.z, n.x, 2890 + k)) * 500, r: 15, trees: true, id: `wood ${n.x},${n.z}` }; // prettier-ignore
      const thick = g.grove.about(p.x, p.z, 20).length;
      if (near(p) < FAR && thick >= 3 && thick < 14 && tonight({ x: n.x * 7, z: n.z * 7 }, day)) return p;
    }
    return null;
  }
  #off() {
    this.at = null;
    for (const f of [this.flock, this.hawk]) {
      f.home = { x: 0, z: 1e6, r: 40 };
      for (const b of f.birds) b.z = 1e6;
    }
  }
  #look() {
    const { g, flock: f } = this,
      part = g.date() % 1,
      what = hour(part),
      dusk = part > 0.585 && part < 0.67;
    if (g.inside() || what === 'out') return this.at && this.#off();
    if (this.at && hypot(this.at.x - g.st.x, this.at.z - g.st.z) > FAR * 1.6) this.#off();
    if (!this.at) {
      if (!dusk && what !== 'sleep') return;
      const p = this.#place();
      if (!p) return;
      this.at = p;
      f.sits = false;
      this.birds.put(f, { x: p.x, z: p.z, r: 62 }, { high: 46, round: 1e5 });
      this.dive = 12;
      if (what === 'sleep' && part > 0.68) {
        f.sits = true;
        f.home = p;
        this.birds.put(f, p, { high: 6, round: 0 });
      } else this.birds.put(this.hawk, { x: p.x, z: p.z, r: 95 }, { high: 66, round: 1e5 });
      return;
    }
    // it is dark enough: down, all of them, like water out of a jug
    if (part > 0.655 && !f.sits) {
      f.sits = true;
      f.home = { x: this.at.x, z: this.at.z, r: this.at.r };
      f.high = 9;
      f.left = 2.5;
      this.birds.go(this.hawk, { x: this.at.x + 900, z: this.at.z, r: 60 }, { high: 60, round: 1e5 });
    }
    if (f.sits && f.mood === 'sit') f.left = 60;
  }
  // The nearest of them for a film: { x, y, z, n } while they are in the air.
  nearest() {
    const { flock: f } = this;
    if (!this.at || f.mood !== 'fly') return null;
    const [b] = f.birds;
    return { x: b.x, y: b.y, z: b.z, n: f.birds.length * f.each };
  }
  update(dt, { v = 0 } = {}) {
    const { st } = this.g,
      { flock: f, hawk } = this;
    if ((this.wait -= dt) < 0) {
      this.wait = 1;
      this.#look();
    }
    if (!this.at) {
      if (this.birds.mesh.visible) this.birds.update(0, { ...st, v });
      return;
    }
    if (f.mood === 'fly' && !f.sits) {
      // the whole flock swings this way and that, faster than one bird would go round
      f.high = 45 + 12 * sin(this.birds.t * 0.21);
      f.home.r = 52 + 16 * sin(this.birds.t * 0.13);
      const [h] = hawk.birds;
      if ((this.dive -= dt) < 0 && hawk.home.r > 80) {
        // through the middle of them, and they part before it
        const t = f.birds[floor(random() * f.birds.length)];
        this.strike = 2.6;
        this.dive = HAWK[0] + (HAWK[1] - HAWK[0]) * random();
        hawk.speed = 24;
        hawk.goal = { x: t.x, y: t.y, z: t.z };
        hawk.hold = 2.6;
      }
      if (this.strike > 0 && (this.strike -= dt) <= 0) hawk.speed = 13;
      if (this.strike > 0)
        for (const b of f.birds) {
          const [x, y, z] = [b.x - h.x, b.y - h.y, b.z - h.z],
            q = x * x + y * y + z * z;
          if (q > 190 || q < 0.01) continue;
          const k = (46 * dt) / (Math.sqrt(q) * 0.5 + 0.7);
          b.vx += (x / Math.sqrt(q)) * k * 1.5;
          b.vy += (y / Math.sqrt(q)) * k;
          b.vz += (z / Math.sqrt(q)) * k * 1.5;
        }
    }
    this.birds.update(dt, { x: st.x, y: st.y, z: st.z, v });
    // the rush of so many wings
    if ((this.loud -= dt) < 0) {
      this.loud = 0.5 + random();
      const [b] = f.birds,
        { eye } = this.g.stage,
        d = hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z);
      if (d < 90 && f.mood !== 'sit') this.g.sound.bird?.('song', 0.3, random(), 0.5 / (1 + (d / 25) ** 2), sin(Math.atan2(b.x - eye.x, eye.z - b.z) + eye.yaw) * 0.6); // prettier-ignore
    }
  }
}

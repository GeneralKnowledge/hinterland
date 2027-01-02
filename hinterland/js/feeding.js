// What comes to be fed at a hut in the wood: squirrels, rabbits, a roe that hangs back, at dusk a hedgehog, and small birds all over the ground. They know
// the hour and whose hand it is: they come in from the trees a little before it, whether anybody is there or not, take what is thrown, and go. A stranger
// who walks up sends them off to the edge, where they wait. Nothing is saved.
import { Birds } from 'base/birds.js';
import { sample, water } from './map.js';

const { sin, cos, atan2, hypot, min, max, random } = Math,
  R = (a, b) => a + (b - a) * random(),
  SEEN = 70,
  BIRDS = 11,
  // kind, how many, how near the food, how near a stranger, how fast, how big, only at dusk
  GUESTS = [
    ['squirrel', 3, 0.9, 7, 2.4, 1],
    ['rabbit', 2, 1.5, 8, 2, 1],
    ['roe', 1, 3.6, 12, 1.6, 1],
    ['hedgehog', 1, 1.1, 1.6, 0.35, 1, true],
  ];
export const EARLY = 0.012;

export class Visitors {
  // birds(ground): what draws the small birds
  constructor(g, land = { h: sample, water }, birds = ground => (g.stage?.scene ? new Birds(g.stage, { max: BIRDS, ground, perches: (x, z, r, n) => g.grove.tops(x, z, r, n) }) : null)) { // prettier-ignore
    Object.assign(this, { g, land, birdsOf: birds, list: null, birds: null, flock: null, t: 0, key: '' });
  }
  hide() {
    for (const b of this.list ?? []) this.g.smalls.take(b);
    this.list = null;
    if (this.flock) {
      this.flock.birds.length = 0;
      if (this.birds.mesh) this.birds.mesh.visible = false;
    }
  }
  #come(feed) {
    this.list = GUESTS.flatMap(([kind, n, near, shy, v, size, dusk], k) =>
      Array.from({ length: n }, (_, i) => {
        const a = k * 1.7 + i * 2.4,
          x = feed.x + sin(a) * 11,
          z = feed.z + cos(a) * 11;
        return this.g.smalls.put(kind, x, this.land.h(x, z), z, a, { a, near: near + 0.4 * i, shy, pace: v, size: size * R(0.9, 1.05), coat: 0, seed: random(), dusk: !!dusk, home: { x, z }, step: 0, v: 0 }); // prettier-ignore
      }),
    );
    this.birds ??= this.birdsOf((x, z) => this.land.h(x, z));
    if (!this.birds) return;
    const home = { x: feed.x, z: feed.z, r: 14 },
      at = () => {
        const a = R(0, 6.28),
          r = R(0.3, 1.8),
          x = home.x + sin(a) * r,
          z = home.z + cos(a) * r;
        return { x, y: this.land.h(x, z), z, exact: true };
      };
    this.flock ??= this.birds.flock({ n: 0, look: 'bright', size: 0.24, home, high: 6, shy: 3, speed: 7 });
    Object.assign(this.flock, { home, spots: n => Array.from({ length: n }, at), pecks: true, mood: 'fly', left: 2 });
    this.flock.birds = Array.from({ length: BIRDS }, () => ({ x: home.x + R(-8, 8), y: this.land.h(home.x, home.z) + R(4, 8), z: home.z + R(-8, 8), vx: R(-5, 5), vy: 0, vz: R(-5, 5), beat: R(0, 6), fold: 0, spot: null, wait: 0, yaw: 0, roll: 0, pitch: 0, seed: random() })); // prettier-ignore
    if (this.birds.mesh) this.birds.mesh.visible = true;
  }
  #go(b, x, z, v, dt) {
    const d = hypot(x - b.x, z - b.z);
    if (d < 0.2) {
      b.v = 0;
      b.hop = 0;
      return true;
    }
    const s = min(d, v * dt);
    b.yaw = atan2(b.x - x, b.z - z);
    b.x += ((x - b.x) / d) * s;
    b.z += ((z - b.z) / d) * s;
    b.y = this.land.h(b.x, b.z);
    b.v = v;
    b.step += s * 6;
    // squirrels and rabbits go in bounds
    b.hop = b.kind === 'squirrel' || b.kind === 'rabbit' ? 0.07 * Math.abs(sin(b.step * 1.3)) : 0;
    return false;
  }
  // feed: { x, z, windows: [[from, till]] } in parts of the day, or nothing; part: of the day; who: the walker.
  update(dt, feed, part, who) {
    if (!this.g.smalls) return;
    const win = feed?.windows.findIndex(([a, b]) => part > a - EARLY && part < b + EARLY) ?? -1,
      near = win >= 0 && hypot(feed.x - who.x, feed.z - who.z) < SEEN;
    if (!near) return this.list && this.hide();
    if (!this.list) this.#come(feed);
    this.t += dt;
    const [from, till] = feed.windows[win],
      thrown = part >= from && part < till,
      going = part >= till;
    for (const b of this.list) {
      if (b.dusk && part < 0.4) {
        b.y = -999;
        continue;
      }
      if (b.y < -900) b.y = this.land.h(b.x, b.z);
      const d = hypot(b.x - who.x, b.z - who.z);
      b.low = 0;
      if (d < b.shy) {
        // away from the stranger, no further than the trees
        const u = max(1e-3, d);
        this.#go(b, b.x + ((b.x - who.x) / u) * 2, b.z + ((b.z - who.z) / u) * 2, b.pace * 1.8, dt);
      } else if (going) this.#go(b, b.home.x, b.home.z, b.pace, dt);
      else {
        const r = thrown ? b.near : b.near + 2.5,
          x = feed.x + sin(b.a) * r,
          z = feed.z + cos(b.a) * r;
        if (hypot(x - who.x, z - who.z) < b.shy) b.v = b.hop = 0;
        else if (this.#go(b, x, z, b.pace, dt)) {
          b.yaw = atan2(b.x - feed.x, b.z - feed.z);
          b.low = thrown && sin(this.t * 1.3 + b.a * 3) > -0.3 ? 0.4 : 0;
          if (thrown) b.a += dt * 0.04 * sin(this.t * 0.2 + b.seed * 9);
        }
      }
    }
    if (this.flock?.birds.length) this.birds.update(dt, { x: who.x, y: who.y ?? 0, z: who.z, v: who.speed ?? 0 });
  }
}

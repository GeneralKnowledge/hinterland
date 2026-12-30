// Gulls along the shore near whoever walks there. They stand about on the wet sand and move down with the edge of the water, sit on the moles and the huts, and
// follow a boat home, because it smells of fish. They know nothing of the tide's hours; they go where it has just been.
import { Birds } from 'base/birds.js';
import { cry } from 'base/calls.js';
import { TOUCH } from 'base/stage.js';
import { HAVEN, MEAN, shore, sea, moved } from '../coast.js';
import { sample, water } from '../map.js';

const { hypot, sin, atan2, random, max, floor } = Math,
  FAR = 520,
  PARTIES = TOUCH ? [9, 7] : [16, 12, 10];

// Where the ground is as high as y, on the beach at z: x, or null where there is no beach there.
// The coast may run any way there (coast.js, the island); it is looked for from x on, east or west.
export function strand(z, y, x = moved([-5000, 0])[0]) {
  const way = shore(x + 20, z) < shore(x - 20, z) ? -1 : 1;
  if (Math.abs(shore(x + 20, z) - shore(x - 20, z)) < 16) return null;
  for (let i = 0; i < 6; i++) x += way * ((y - MEAN) / 0.042 - shore(x, z));
  for (let i = 0; i < 5; i++) x += way * max(-12, Math.min(12, (y - sample(x, z)) / 0.05));
  return Math.abs(sample(x, z) - y) < 0.12 ? x : null;
}
export class Gulls {
  constructor(g, harbour) {
    Object.assign(this, { g, harbour, wait: 0, call: 2 });
    this.birds = new Birds(g.edge.stage, {
      max: PARTIES.reduce((a, n) => a + n, 0),
      ground: (x, z) => max(sample(x, z), water(x, z)),
      perches: () => [],
      call: (what, x, y, z, f) => this.#cry('gull', x, y, z, f.seed),
    });
    this.parties = PARTIES.map((n, i) => {
      const f = this.birds.flock({ n, look: 'gull', size: 1.05, home: { x: 0, z: 1e6, r: 40 }, high: 13 + 5 * i, shy: 11, speed: 8, spread: 2.2 }); // prettier-ignore
      Object.assign(f, { i, seed: random(), spots: m => this.#spots(f, m) });
      return f;
    });
  }
  #cry(what, x, y, z, seed) {
    const { eye } = this.g.stage,
      d = hypot(x - eye.x, y - eye.y, z - eye.z);
    if (d > 260 || this.g.inside()) return;
    cry(
      this.g.sound,
      what,
      seed,
      1 / (1 + (d / 45) ** 1.5),
      sin(atan2(x - eye.x, -(z - eye.z)) + eye.yaw) * 0.7,
    );
  }
  #spots(f, n) {
    if (!f.at) return null;
    if (f.at === 'harbour') return this.harbour.perches(n);
    const l = [];
    for (let k = 0; k < n * 3 && l.length < n; k++) {
      const z = f.home.z + (random() - 0.5) * 60,
        x = strand(z, sea.y + 0.1 + 0.55 * random() ** 2, this.g.stage.eye.x);
      if (x !== null) l.push({ x, z, y: sample(x, z) + 0.02 });
    }
    return l.length ? l : null;
  }
  // Where a party should be: over a boat that comes home, at the harbour, or on the sand somewhere before the eye.
  #look() {
    const { g, harbour } = this,
      { eye } = g.stage,
      near = shore(eye.x, eye.z) < FAR,
      port = harbour.on && hypot(eye.x - HAVEN.quay.x, eye.z - HAVEN.z) < 700;
    if (!near || g.inside()) {
      for (const f of this.parties)
        if (f.at) {
          f.at = null;
          this.birds.put(f, { x: 0, z: 1e6, r: 40 });
        }
      return;
    }
    const home = port && harbour.boats.find(b => b.o?.out && !b.o.nets && b.o.trip.home - harbour.day < 0.11);
    for (const f of this.parties) {
      const all = this.parties.length;
      if (home && f.i === 0) {
        f.at = 'boat';
        f.high = 9;
        f.home = { x: home.x, z: home.z, r: 13 };
        f.sits = false;
        f.mood = 'fly';
        f.left = 30;
        f.speed = 8;
        const b = f.birds[0];
        if (b.z > 1e5) this.birds.put(f, f.home, { high: 9, round: 1e4 });
        continue;
      }
      if (f.at === 'boat') Object.assign(f, { at: null, sits: true, left: 3, high: 13 });
      const here = f.at && hypot(f.home.x - eye.x, f.home.z - eye.z) < FAR;
      if (here && random() > 0.03) continue;
      if (port && f.i < all - 1) {
        const was = f.at;
        f.at = 'harbour';
        const to = { x: HAVEN.quay.x - 12, z: HAVEN.z + 60 * (random() - 0.5), r: 45 };
        if (was && here) this.birds.go(f, to, { round: 9 });
        else this.birds.put(f, to);
        continue;
      }
      for (let k = 0; k < 6; k++) {
        const z = eye.z + (random() - 0.5) * 420,
          x = strand(z, sea.y + 0.3, this.g.stage.eye.x);
        if (x === null || (!f.at && hypot(x - eye.x, z - eye.z) < 40)) continue;
        const was = f.at;
        f.at = 'sand';
        if (was && here) this.birds.go(f, { x, z, r: 26 }, { round: 8 });
        else this.birds.put(f, { x, z, r: 26 });
        break;
      }
    }
  }
  update(dt, how) {
    if ((this.wait -= dt) < 0) {
      this.wait = 0.8;
      this.#look();
    }
    if (!this.parties.some(f => f.at)) {
      if (this.birds.mesh.visible) this.birds.update(0, how);
      return;
    }
    // now and then one of them has something to say, and rather more often when there is fish
    if ((this.call -= dt) < 0) {
      const f = this.parties[floor(random() * this.parties.length)],
        part = this.g.date() % 1;
      this.call = (f.at === 'boat' ? 0.7 : 3) + 5 * random();
      if (f.at && part < 0.64) {
        const b = f.birds[floor(random() * f.birds.length)];
        this.#cry(random() < 0.3 ? 'laugh' : 'gull', b.x, b.y, b.z, b.seed);
      }
    }
    this.birds.update(dt, how);
  }
}

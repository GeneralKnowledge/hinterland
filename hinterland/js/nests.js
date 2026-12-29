// Blackbirds that build where a wood was cut last; what they do there is base/nests.js, where they build is habitats.js (kind 'nest').
import { Nests, cup } from 'base/nests.js';
import { cry } from 'base/calls.js';
import { Mason } from 'base/blocks.js';
import { hash } from 'base/random.js';
import { YEAR } from 'base/season.js';
import { shares, WEALD, VERDURE } from './lands.js';
import { sample, water } from './map.js';

const { hypot, sin, atan2, floor } = Math,
  mod = (a, b) => ((a % b) + b) % b,
  FIRST = 7, // the first eggs lie some time in these days of the year: late in April, as a day here is nearly four of theirs
  SPREAD = 5,
  OWN = 45, // metres that a pair has to itself
  AGAIN = 9.2, // from one brood to the next
  WARM = 3.4, // thirteen days on the eggs
  GROW = 3.8; // two weeks in the nest
// How it stands with the nest that has the number k (0 to 1), on this day of the year: { eggs, chicks, size }, or null before it is built.
export function brood(k, day) {
  const t = day - FIRST - SPREAD * k;
  if (t < -1 || day > YEAR * 0.75) return null; // the winter storms take it down
  const i = floor(t / AGAIN),
    u = t - i * AGAIN,
    n = 3 + +(mod(k * 71.3 + i * 0.37, 1) < 0.5);
  if (t < 0 || i > 2 || u > WARM + GROW) return { eggs: 0, chicks: 0, size: 0 };
  return u < WARM
    ? { eggs: n, chicks: 0, size: 0 }
    : { eggs: 0, chicks: n, size: 0.5 + (0.5 * (u - WARM)) / GROW };
}
export class Blackbirds extends Nests {
  constructor(g) {
    super(
      g.stage,
      g.vale.homes.U,
      { h: sample, wet: (x, z) => water(x, z) > sample(x, z), day: () => g.sky.sun.y > 0.02, rain: () => g.air?.rain ?? 0, nests: (x, z, r) => this.places(x, z, r) }, // prettier-ignore
      {
        say(what, b) {
          const { eye } = g.stage,
            [dx, dz] = [b.x - eye.x, b.z - eye.z];
          cry(g.sound, what, b.seed ?? 0.5, 1 / (1 + (hypot(dx, dz) / (what === 'nestling' ? 7 : 25)) ** 2), sin(atan2(dx, -dz) + eye.yaw) * 0.7); // prettier-ignore
        },
      },
    );
    Object.assign(this, { g, cups: new Map(), wait: 0 });
  }
  // Every nest there is about here, also the empty ones; on another day of the year too.
  places(x, z, r, day = mod(this.g.date(), YEAR)) {
    const all = (this.g.habitats?.near('nest', x, z, r + OWN) ?? []).map(p => ({ p, seed: hash(floor(p.x * 10), floor(p.z * 10), 3310) })); // prettier-ignore
    return all.flatMap(({ p, seed }) => {
      if (hypot(p.x - x, p.z - z) > r) return [];
      // a pair keeps the others off its ground
      if (all.some(o => o.seed > seed && hypot(o.p.x - p.x, o.p.z - p.z) < OWN)) return [];
      const b = brood(seed, day);
      return b ? [{ ...p, ...b, seed }] : [];
    });
  }
  #cups() {
    const { st } = this.g,
      { homes } = this.g.edge,
      keep = new Set();
    for (const n of this.places(st.x, st.z, 30)) {
      const key = `cup ${n.id} ${n.eggs}`;
      keep.add(key);
      if (this.cups.has(key)) continue;
      const b = new Mason(n.seed);
      cup(b, n.seed, n.eggs);
      homes.thing(key, { x: n.x, y: n.y, z: n.z, yaw: n.yaw }, b, { reach: 1 });
      this.cups.set(key, true);
    }
    for (const k of this.cups.keys())
      if (!keep.has(k)) {
        homes.drop(k);
        this.cups.delete(k);
      }
  }
  step(dt) {
    const { st } = this.g,
      w = shares(st.x, st.z);
    if ((this.wait -= dt) < 0) {
      this.wait = 1;
      this.#cups();
    }
    if (w[WEALD] + w[VERDURE] < 0.2) return this.hide();
    this.update(dt, st);
  }
}

// The old people of a city who feed whatever comes. Each is one of its thousand, with a home and a name, and goes out morning and evening to the same
// place with a bag: to the market, or no further than their own step. When the city goes short they go once a day, and when it starves not at all: the
// animals come to the place all the same, and wait. Whoever is dead comes no more, and is waited for too. One of city.js's `hours` (cityday.js);
// what the animals make of it is pets.js's.
import { hash } from 'base/random.js';

export const MANY = 4,
  MORNING = [0.1, 0.22],
  EVENING = [0.52, 0.64],
  OLD = 50; // nobody in a city is older than sixty

// When they go out, for so hungry a city, 0..1.
export const rounds = hunger => (hunger > 0.6 ? [] : hunger > 0.3 ? [MORNING] : [MORNING, EVENING]);

const SAYS = [
    'The brown one with the torn ear comes first. She always has.',
    'Crusts, and what the baker sweeps out. It is not much. They do not mind.',
    'If I am late they sit and look at my door.',
    'The pigeons know my shawl. I tried another once and not one came down.',
  ],
  SHORT = ['There is hardly enough for me this week. Look at them waiting.', 'Once a day, now. The price of bread is what it is.']; // prettier-ignore

export class Feeders {
  constructor(city) {
    this.city = city;
    this.chosen = null;
  }
  // The same few for as long as they live: the old who have no other work that holds them.
  get who() {
    const { city } = this;
    if (this.chosen?.of === city.folk && city.folk.length) return this.chosen.l;
    // (on the ground floor: the place is before their own door, and what is fed does not climb stairs)
    const old = city.folk.filter(m => m.p.born <= -OLD && !m.role && !m.round && !m.moved && !m.home?.h && !m.home?.via && !['guard', 'child', 'porter'].includes(m.job)); // prettier-ignore
    old.sort((a, b) => hash(a.i, 7, 3311) - hash(b.i, 7, 3311));
    // the two who go to the market are those who live nearest it: a far way is not walked twice a day with a bag
    const M = city.site.place('market'),
      far = m => (M ? Math.hypot(m.home.x - M.x, m.home.z - M.z) : 0),
      near = [...old].sort((a, b) => far(a) - far(b)).slice(0, 2),
      l = [...near, ...old.filter(m => !near.includes(m)).slice(0, MANY - near.length)];
    this.chosen = { of: city.folk, l };
    return l;
  }
  get hunger() {
    const { city } = this;
    return city.trade?.s.nodes[city.name]?.hunger ?? 0;
  }
  // Where the nth of them stands, in the city's own measure: the first two at the market, the others before their own door.
  place(n) {
    const m = this.who[n],
      M = n < 2 && this.city.site.place('market');
    if (!M) return m && { x: m.home.x, z: m.home.z, h: m.home.h };
    const [x, z] = this.city.site.from(M, n ? 0.45 : -0.45, n ? 0.3 : -0.2);
    return { x, z };
  }
  has(m) {
    const n = this.who.indexOf(m);
    if (n < 0 || m.p.dead) return null;
    return rounds(this.hunger).map(([from, till]) => ({
      from,
      till,
      next: (k, o) => (k || !this.place(n) ? null : { ...this.place(n), until: till - 0.015, act: 'scatter', pace: 0.9 }), // prettier-ignore
    }));
  }
  says(m, n) {
    const l = this.hunger > 0.3 ? SHORT : SAYS;
    return l[(m.i + n) % l.length];
  }
  // For the animals: where each place is in the world, and whether whoever feeds there is standing at it.
  spots(day) {
    const { city } = this,
      part = day - Math.floor(day),
      o = {};
    return this.who.flatMap((m, n) => {
      const p = this.place(n);
      if (!p) return [];
      const x = city.at.x + p.x,
        z = city.at.z + p.z,
        round = [MORNING, EVENING].find(([a, b]) => part > a - 0.035 && part < b + 0.01),
        here = !!round && !m.p.dead && city.hours.at(m, day, o) && !o.hid && Math.hypot(o.x - x, o.z - z) < 1.5; // prettier-ignore
      return [{ n, m, x, z, due: !!round, here: !!here, from: { x: city.at.x + m.home.x, z: city.at.z + m.home.z } }]; // prettier-ignore
    });
  }
}

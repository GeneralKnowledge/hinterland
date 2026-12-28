// Vultures over the dry lands. They get up when the ground has grown warm, and hang about in great circles far above, a good way from one another, each
// watching the rest. When one goes down the others have seen it and follow, so that a dozen come together at one gazelle within a few minutes; what they have had
// is soon only bones. Seen from afar they show where something has died, and mostly that is not far from water (the herds of js/watering.js).
// Now and then an old gazelle has died in the night. The nights they spend on rocks far off, where nobody sees them.
import { Birds } from 'base/birds.js';
import { hash } from 'base/random.js';
import { TOUCH } from 'base/stage.js';
import { sample, water } from './map.js';
import { shares, WEALD, VERDURE } from './lands.js';

const { sin, cos, floor, hypot, min, random } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  SMELL = 700, // from how far off they see it
  HIGH = 74,
  FED = 45; // so many seconds for one of three helpings, once enough of them are there
// 0 at sunrise, 0.635 sunset: up when the air rises from the ground, and gone again before it stops.
export const aloft = part => part > 0.07 && part < 0.54;
// Where near a water an old one lies that died in the night before this day, or null. rest: [x, z] where they rest.
export function aged(id, rest, day) {
  let k = 0;
  for (const c of String(id)) k = (k * 31 + c.charCodeAt(0)) % 9973;
  if (hash(k, day, 2770) > 0.2) return null;
  const a = 6.283 * hash(k, day, 2771),
    r = 30 + 45 * hash(k, day, 2772);
  return { x: rest[0] + sin(a) * r, z: rest[1] + cos(a) * r };
}

export class Vultures {
  constructor(g) {
    Object.assign(this, { g, wait: 0, now: 0, laid: new Set(), at: null });
    this.birds = new Birds(g.edge.stage, {
      max: TOUCH ? 8 : 12,
      ground: (x, z) => Math.max(sample(x, z), water(x, z)),
      perches: () => [],
    });
    this.list = Array.from({ length: TOUCH ? 8 : 12 }, (_, i) => {
      const f = this.birds.flock({ n: 1, look: 'vulture', size: 2.5, home: { x: 0, z: 1e6, r: 90 }, high: HIGH, shy: 24, sits: false, speed: 11 }); // prettier-ignore
      Object.assign(f, { i, spots: () => this.#place(f) });
      return f;
    });
  }
  // Round what lies there, shoulder to shoulder; those who came late stand and wait.
  #place(f) {
    if (!f.at) return [];
    const a = f.i * 2.4 + f.at.x,
      d = 0.95 + (f.i < 5 ? 0 : 0.42 * (f.i - 4)),
      x = f.at.x + sin(a) * d,
      z = f.at.z + cos(a) * d;
    f.pecks = f.i < 6;
    return [{ x, y: sample(x, z) + 0.01, z }];
  }
  #carrion() {
    const { g } = this,
      l = [...(g.edge.watering?.herd.dead ?? []), ...g.woods.beasts.dead, ...g.yard.farm.dead].filter(b => b.meat > 0 && b.kind !== 'hen'); // prettier-ignore
    const o = g.fields.fresh;
    if (o) l.push(o);
    return l.filter(b => D(b, g.st) < SMELL).sort((a, b) => D(a, g.st) - D(b, g.st));
  }
  // The old ones that died in the night, laid out where somebody comes near while the day lasts.
  #lay() {
    const { herd } = this.g.edge.watering ?? {},
      day = floor(this.g.date());
    if (!herd || this.g.date() % 1 > 0.5) return;
    for (const p of herd.pools) {
      const key = `${p.id} ${day}`,
        q = p.rest && !this.laid.has(key) && aged(p.id, p.rest, day);
      if (!q || D(q, this.g.st) < 90 || water(q.x, q.z) > sample(q.x, q.z)) continue;
      this.laid.add(key);
      herd.lay(p, q.x, q.z);
    }
  }
  #off(f) {
    f.at = null;
    f.home = { x: 0, z: 1e6, r: 90 };
    f.birds[0].z = 1e6;
  }
  #look() {
    const { g, now } = this,
      { st } = g,
      w = shares(st.x, st.z),
      dry = 1 - w[WEALD] - w[VERDURE] > 0.5 && !g.inside();
    if (!dry) return this.list.forEach(f => f.home.z < 1e5 && this.#off(f));
    this.#lay();
    const up = aloft(g.date() % 1),
      found = up ? (this.#carrion()[0] ?? null) : null;
    if (found !== this.at) {
      this.at = found;
      this.since = now;
      this.fed = 0;
      this.old = found && D(found, st) > 200; // they have been there a while
    }
    let down = 0;
    for (const f of this.list) {
      const b = f.birds[0],
        here = f.home.z < 1e5;
      if (!up) {
        // off, over the horizon
        if (!here) continue;
        f.at = null;
        f.sits = false;
        if (f.mood !== 'fly' || !f.leaving) this.birds.go(f, { x: b.x + 1500, z: b.z + 900 * (f.i % 2 ? 1 : -1), r: 90 }, { high: HIGH, round: 1e3 }); // prettier-ignore
        f.leaving = true;
        if (D(b, st) > 850) this.#off(f);
        continue;
      }
      f.leaving = false;
      const over = found ?? st;
      if (!here || D(b, st) > 1100) {
        // they are up there already when somebody looks
        const a = f.i * 2.4;
        this.birds.put(f, { x: over.x + sin(a) * 210, z: over.z + cos(a) * 210, r: 110 }, { high: HIGH * (0.8 + 0.06 * f.i), round: 1e4 }); // prettier-ignore
        f.sits = false;
        f.mood = 'fly';
        f.at = null;
      }
      if (found && f.at !== found) {
        // first they gather over it, then one goes down, and the others after it
        if (f.over !== found) {
          f.over = found;
          this.birds.go(f, { x: found.x, z: found.z, r: 46 }, { high: 34 + 4 * f.i, round: 1e4 });
        }
        if (now - this.since > (this.old ? 2 : 24) + f.i * (this.old ? 1.5 : 9)) {
          f.at = found;
          f.sits = true;
          f.home = { x: found.x, z: found.z, r: 30 };
          f.high = 30;
          f.left = min(f.left, 0);
        }
      } else if (!found && (f.at || f.over || D(f.home, st) > 600)) {
        f.at = f.over = null;
        f.sits = false;
        const a = 6.283 * random();
        this.birds.go(f, { x: st.x + sin(a) * 230, z: st.z + cos(a) * 230, r: 110 }, { high: HIGH * (0.8 + 0.06 * f.i), round: 1e4 }); // prettier-ignore
      } else if (f.at && f.mood === 'sit') {
        f.left = Math.max(f.left, 5);
        if (b.down) down++;
      }
    }
    // a dozen of them leave little behind
    if (down > 3 && found.meat > 0 && (this.fed += 1) > FED) {
      this.fed = 0;
      found.meat--;
    }
    if (found && !st.seen.vultures && D(found, st) > 60 && D(found, st) < 520 && g.shell?.playing) {
      st.seen.vultures = 1;
      g.hint('Vultures, circling over one place. Something has died there, and where there are animals there is water.', 7); // prettier-ignore
    }
  }
  update(dt, { v = 0 } = {}) {
    this.now += dt;
    if ((this.wait -= dt) <= 0) {
      this.wait = 1;
      this.#look();
    }
    const { st } = this.g;
    if (this.list[0].home.z < 1e5) this.birds.update(dt, { x: st.x, y: st.y, z: st.z, v });
    else if (this.birds.mesh.visible) this.birds.update(0, st);
  }
}

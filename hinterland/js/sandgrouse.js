// Sandgrouse in the dry lands: a flock that picks seeds from the ground by day, hard to see until it goes up, and flies to water at sunrise. They come down at the
// edge of an oasis, drink for some seconds and are gone. To somebody in the sand without water they show the way: at sunrise they all fly towards it.
// Nothing of it is saved. The flying is base/birds.js; where the water is, oasis.js and watering.js.
import { Birds } from 'base/birds.js';
import { cry } from 'base/calls.js';
import { hash } from 'base/random.js';
import { where } from 'base/where.js';
import { TOUCH } from 'base/stage.js';
import { oasesNear } from './oasis.js';
import { sample, water } from './map.js';

const { hypot, floor, sin, cos, atan2, sqrt, max } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  SIDE = 420, // a square of dry country that has one feeding ground at most
  FAR = 2600; // so far they come to drink
export const dry = (x, z) => where.rain(x, z) < 0.5;
export const thirsty = part => part > 0.008 && part < 0.075;
const flat = (x, z) => {
  const y = sample(x, z);
  return [[4, 0], [-4, 0], [0, 4], [0, -4]].every(([a, b]) => Math.abs(sample(x + a, z + b) - y) < 1.1); // prettier-ignore
};
// Where a flock feeds in a square, on a day: open, level, dry ground away from people. null where there is nothing for them.
export function feeds(i, j, day) {
  if (hash(i, j, 2920) > 0.4) return null;
  for (let k = 0; k < 6; k++) {
    const x = (i + 0.1 + 0.8 * hash(i * 7 + k, j, 2921 + (day % 5))) * SIDE,
      z = (j + 0.1 + 0.8 * hash(i, j * 7 + k, 2927 + (day % 5))) * SIDE;
    if (dry(x, z) && flat(x, z) && water(x, z) < -1e6 && !where.taken?.(x, z, 60)) return { x, z, r: 14 };
  }
  return null;
}

export class Sandgrouse {
  constructor(g) {
    this.g = g;
    this.birds = new Birds(g.stage, {
      max: 24,
      ground: (x, z) => sample(x, z),
      perches: () => [],
      call: (what, x, y, z) => this.#call(x, z),
    });
    this.home = { x: 0, z: 1e6, r: 14 };
    this.flock = this.birds.flock({ n: TOUCH ? 14 : 20, look: 'sand', size: 0.52, home: this.home, high: 13, shy: 17, speed: 15, spread: 0.6 }); // prettier-ignore
    this.flock.pecks = true;
    this.wait = 0;
    this.at = 'away'; // 'feed', 'to water', 'drink'
    this.day = -1; // the last on which they were seen going to drink
  }
  #call(x, z) {
    const { eye } = this.g.stage,
      [dx, dz] = [x - eye.x, z - eye.z];
    cry(
      this.g.sound,
      'grouse',
      0.5,
      1 / (1 + (hypot(dx, dz) / 40) ** 2),
      sin(atan2(dx, -dz) + eye.yaw) * 0.7,
    );
  }
  // Places to stand on the ground round p, each its own.
  #round = p => n =>
    Array.from({ length: n }, (_, i) => {
      const a = i * 2.4 + p.x,
        r = 0.7 + 1.15 * sqrt(i) + 0.5 * Math.random(),
        x = p.x + sin(a) * r,
        z = p.z + cos(a) * r;
      return { x, y: sample(x, z) - 0.05, z }; // they stand low
    });
  // In a row along the water where no reeds stand: they won't come down where something could hide.
  #shore = (o, out, a) => n =>
    Array.from({ length: n }, (_, i) => {
      const e = a + ((i - n / 2) * 0.42) / max(3, out(a)),
        r = out(e) + 0.15 + 0.5 * (i % 2),
        x = o.x + sin(e) * r,
        z = o.z + cos(e) * r;
      return { x, y: max(sample(x, z), water(x, z)) - 0.05, z };
    });
  #hint(what, line) {
    const { g } = this;
    if (g.st.seen[what] || !g.shell?.playing) return;
    g.st.seen[what] = 1;
    g.hint(line, 7);
  }
  #look() {
    const { g, flock: f } = this,
      { st } = g,
      now = g.date(),
      day = floor(now),
      part = now - day,
      b = f.birds[0];
    if (this.at === 'drink' && f.mood === 'sit') f.left = Math.min(f.left, 7); // a few draughts are enough for the day
    if (this.at === 'drink' && f.mood === 'fly' && this.was === 'sit') {
      // they have had enough, or somebody came: off to where they feed
      const a = 6.28 * Math.random();
      this.at = 'away';
      this.birds.go(f, { x: b.x + sin(a) * 600, z: b.z + cos(a) * 600, r: 20 }, { high: 18 });
    }
    this.was = f.mood;
    if (thirsty(part) && this.day !== day && dry(st.x, st.z)) {
      const o = oasesNear(st.x, st.z, FAR).sort((p, q) => D(p, st) - D(q, st))[0];
      if (o) {
        this.day = day;
        const a = atan2(st.x - o.x, st.z - o.z) + 0.5 * (hash(day, 1, 2935) - 0.5),
          pool = [...(g.edge.watering?.on.values() ?? [])].find(e => e.o.id === o.id)?.pool,
          d = D(o, st);
        if (d < 380 && pool) {
          // they come in over whoever waits there, and down to the water
          this.birds.put(
            f,
            { x: o.x + sin(a) * (d + 170), z: o.z + cos(a) * (d + 170), r: 12 },
            { high: 20, round: 9 },
          );
          f.spots = this.#shore(o, pool.out, o.beach);
          this.birds.go(f, { x: o.x, z: o.z, r: o.r }, { high: 12, round: 3 });
          this.at = 'drink';
          this.was = 'fly';
          this.#hint('drink', 'Sandgrouse, coming in to drink. They stay only for a few seconds.');
        } else {
          // over the traveller's head and on, straight towards it
          this.birds.put(
            f,
            { x: st.x + sin(a) * 190, z: st.z + cos(a) * 190, r: 12 },
            { high: 17, round: 9 },
          );
          this.birds.go(f, { x: st.x - sin(a) * 700, z: st.z - cos(a) * 700, r: 20 }, { high: 17 });
          f.spots = () => [];
          this.at = 'to water';
          this.#hint('grouse', 'Sandgrouse, all flying one way at sunrise. They are going to water.');
        }
        this.#call(b.x, b.z);
        return;
      }
    }
    if ((this.at === 'feed' || this.at === 'away') && D(b, st) < 330) return;
    if ((this.at === 'to water' || this.at === 'drink') && D(b, st) < 480 && part < 0.2 && part > 0.005)
      return;
    // By day, wherever they feed near by; at night the same, asleep on the ground.
    this.at = 'away';
    if (!dry(st.x, st.z)) return void this.birds.put(f, { x: 0, z: 1e6, r: 14 }, { round: 1e9 });
    let best = null;
    const i = floor(st.x / SIDE),
      j = floor(st.z / SIDE);
    for (let q = -1; q <= 1; q++)
      for (let r = -1; r <= 1; r++) {
        const p = feeds(i + q, j + r, day);
        if (p && D(p, st) > 45 && D(p, st) < 320 && (!best || D(p, st) < D(best, st))) best = p;
      }
    if (!best) return;
    f.spots = this.#round(best);
    this.birds.put(f, best);
    this.at = 'feed';
  }
  update(dt, { v, calm }) {
    const { st } = this.g;
    if ((this.wait -= dt) < 0) {
      this.wait = 0.7;
      this.#look();
    }
    if (this.at === 'away' && this.flock.home.z > 9e5) return;
    this.birds.update(dt, { x: st.x, y: st.y, z: st.z, v }, calm);
  }
}

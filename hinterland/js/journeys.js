// Those that travel. In autumn cranes and geese go over the land towards the south, in long lines, and in the last days of winter and early in spring they come back;
// swallows are only here from early in spring until autumn begins, over water and round the villages.
//   lanes(date) and passing(x, z, date)   which lines of birds are in the air, and where: the same for everybody, nothing is saved
//   swallows(day)                         0..1 how many of them are here
// How a line holds together is base/skeins.js.
import { Birds } from 'base/birds.js';
import { Skein } from 'base/skeins.js';
import { cry } from 'base/calls.js';
import { hash } from 'base/random.js';
import { YEAR } from 'base/season.js';
import { TOUCH } from 'base/stage.js';
import { meresNear, shiresNear } from 'weald/js/shire.js';
import { shares, LAKE, VERDURE, WEALD } from './lands.js';
import { sample, water } from './map.js';

const { sin, cos, atan2, hypot, floor, round, max, min, abs, PI } = Math,
  DAY = 2100, // seconds
  LANE = 1300, // metres from the way of one line to that of the next
  EVERY = 18000, // and along it, from one line to the one that comes after it
  SUMMER = 30,
  FAR = 1150, // from here on they are too small to be seen
  mod = (a, b) => ((a % b) + b) % b,
  // up from a to b, down again from c to d, in days of the year; a may be before the year begins
  between = (day, a, b, c, d) => {
    const u = mod(day - a, YEAR);
    return max(0, min(1, u / (b - a), (d - a - u) / (d - c)));
  };
// One day here is nearly four of theirs, and day 0 is late in March. south, north: when they go and when they come.
export const KINDS = {
  crane: { size: 2, speed: 15, beats: 2.7, n: [9, 44], high: [80, 150], call: 'crane', every: [2, 6], south: [51, 55, 61, 66], north: [85, 89, 97, 101] }, // prettier-ignore
  goose: { size: 1.5, speed: 17, beats: 4.2, n: [7, 34], high: [45, 110], call: 'goose', every: [1, 3.5], south: [48, 52, 62, 68], north: [89, 93, 99, 105] }, // prettier-ignore
};
const NAMES = Object.keys(KINDS);
// How many of the lines of a kind that might be there are, and which way they go: 0 to -z, the north, PI to the south.
export function season(kind, day) {
  const K = KINDS[kind],
    south = between(day, ...K.south),
    north = between(day, ...K.north);
  return south >= north ? { share: south, yaw: PI } : { share: north, yaw: 0 };
}
// Every line within `far`, on this day at this time.
// The same ones come by on the same days every year: they keep to their roads, and a film knows when to look up. Years are counted from summer, when nobody travels.
export function passing(x, z, when, far = FAR) {
  const l = [],
    date = mod(when - SUMMER, YEAR) + SUMMER;
  for (let k = 0; k < NAMES.length; k++) {
    const kind = NAMES[k],
      K = KINDS[kind],
      { share, yaw } = season(kind, date);
    if (!share) continue;
    const way = yaw ? 1 : -1,
      gone = date * DAY * K.speed * way;
    for (let i = floor((x - far) / LANE); i <= (x + far) / LANE; i++) {
      const X = (i + 0.15 + 0.7 * hash(i, k, 3610)) * LANE,
        at = gone + EVERY * hash(i, k, 3611);
      if (abs(X - x) > far) continue;
      for (let j = Math.ceil((z - far - at) / EVERY); j <= (z + far - at) / EVERY; j++) {
        // whether it is there at all is settled once and for all, by the season and the hour at which it came over the middle of the land
        const over = date - (at + j * EVERY) / (K.speed * way * DAY),
          part = mod(over, 1),
          h = q => hash(i * 7 + k, j, 3612 + q);
        if (part < 0.1 || part > 0.45 || h(0) > season(kind, over).share) continue;
        const n = round(K.n[0] + (K.n[1] - K.n[0]) * h(1) ** 1.8);
        l.push({ id: `${kind} ${i},${j}`, kind, x: X, z: at + j * EVERY, yaw, n, high: K.high[0] + (K.high[1] - K.high[0]) * h(2) }); // prettier-ignore
      }
    }
  }
  return l;
}
// The first are here early in April, more and more of them once the young ones fly, and in the last days of September they go.
export const swallows = day => {
  const d = mod(day, YEAR);
  return d < 3 || d > 50
    ? 0
    : min(1, (0.35 * (d - 3)) / 5, 0.35 + max(0, (0.65 * (d - 24)) / 12), (50 - d) / 3);
};

export class Journeys {
  constructor(g) {
    const over = (x, z) => max(sample(x, z), water(x, z));
    Object.assign(this, { g, over, wait: 0, near: new Map(), at: null, date: null });
    this.birds = new Birds(g.edge.stage, { max: TOUCH ? 90 : 160, ground: over, perches: () => [] });
    this.birds.t = 0;
    const home = { x: 0, z: 1e6, r: 30 };
    this.flock = this.birds.flock({ n: TOUCH ? 8 : 14, look: 'swallow', ways: 'swallow', size: 0.4, home, high: 2.6, sits: false, speed: 9.5, spread: 2.2 }); // prettier-ignore
  }
  // Where swallows hunt: over the nearest still water, or low round a village.
  #home() {
    const { g } = this,
      { x, z } = g.st,
      // the bay of the lake that is nearest
      far = hypot(x - LAKE.x, z - LAKE.z) || 1,
      inner = min(1, (LAKE.r * 0.8) / far),
      l = [
        { x: LAKE.x + (x - LAKE.x) * inner, z: LAKE.z + (z - LAKE.z) * inner, r: 34 },
        ...meresNear(x, z, 260).map(m => ({ x: m.x, z: m.z, r: min(34, m.r) })),
        ...(g.habitats?.near('marsh', x, z, 150) ?? []).filter(m => m.pool).map(m => ({ x: m.pool.x, z: m.pool.z, r: 22 })), // prettier-ignore
        ...shiresNear(x, z, 260).map(s => ({ x: s.x, z: s.z, r: 34, high: 7 })),
      ].filter(p => hypot(p.x - x, p.z - z) < 260);
    return l.sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z))[0] ?? null;
  }
  #look(steady) {
    const { g, birds } = this,
      { st } = g,
      date = g.date(),
      day = g.sky.sun.y > 0.02 && (g.air?.rain ?? 0) < 0.35,
      w = shares(st.x, st.z),
      green = w[WEALD] + w[VERDURE] > 0.5;
    // the lines: whoever is on the way, and nobody new while days rush by
    const seen = new Set();
    if (green && steady)
      for (const p of passing(st.x, st.z, date)) {
        const d = hypot(p.x - st.x, p.z - st.z);
        seen.add(p.id);
        // where it is now if nobody was here before; otherwise it comes into sight from afar
        if (this.near.has(p.id) || d > FAR) continue;
        const K = KINDS[p.kind];
        const s = new Skein({ look: p.kind, n: TOUCH ? min(26, p.n) : p.n, size: K.size, speed: K.speed, beats: K.beats, x: p.x, z: p.z, yaw: p.yaw, high: p.high, ground: this.over }); // prettier-ignore
        s.says = 1;
        this.near.set(p.id, s);
      }
    for (const [id, s] of this.near)
      if (!steady || hypot(s.first.x - st.x, s.first.z - st.z) > FAR * 1.25) this.near.delete(id);
    birds.lines = [...this.near.values()];
    // the swallows
    const many = green && day ? swallows(date) : 0,
      home = many ? this.#home() : null;
    if (!home) {
      if (this.at) {
        this.at = null;
        this.flock.home = { x: 0, z: 1e6, r: 30 };
      }
      return;
    }
    const f = this.flock,
      moved = !this.at || hypot(this.at.x - home.x, this.at.z - home.z) > 130;
    f.show = max(2, round(many * f.birds.length));
    f.high = home.high ?? 2.6;
    // along the shore they simply come along; further off there are others
    if (!moved) return void (f.home = this.at = home);
    birds.put(f, home, { round: 1e6 });
    this.at = home;
  }
  // The nearest line for a film: { x, y, z, kind, n }, whoever leads it.
  nearest() {
    const { eye } = this.g.stage,
      l = [...this.near.values()].map(s => ({ s, d: hypot(s.first.x - eye.x, s.first.z - eye.z) }));
    return l.sort((a, b) => a.d - b.d)[0]?.s ?? null;
  }
  // now: seconds; the whole sky may go by faster than that, and then nobody can be seen on the way.
  update(dt, now, { v = 0 } = {}) {
    const { g } = this,
      { st, stage } = g,
      date = g.date(),
      steady = this.date === null || abs(date - this.date) * DAY < 6 * max(now, 1 / 120);
    this.date = date;
    if ((this.wait -= now) < 0 || (!steady && this.near.size)) {
      this.wait = 0.7;
      if (g.inside()) ((this.birds.lines = []), this.near.clear());
      else this.#look(steady);
    }
    if (g.inside()) return;
    for (const s of this.near.values()) {
      s.step(min(dt, 0.1));
      if ((s.says -= dt) > 0) continue;
      const K = KINDS[s.look],
        { x, y, z } = s.birds[floor(Math.random() * s.birds.length)],
        [dx, dz] = [x - stage.eye.x, z - stage.eye.z],
        d = hypot(dx, dz, y - stage.eye.y);
      s.says = K.every[0] + (K.every[1] - K.every[0]) * Math.random();
      if (d < 700) cry(g.sound, K.call, Math.random(), 1 / (1 + (d / 110) ** 2), sin(atan2(dx, -dz) + stage.eye.yaw) * 0.7); // prettier-ignore
    }
    if (this.at || this.near.size || this.birds.mesh.visible) this.birds.update(dt, { ...st, v });
  }
}

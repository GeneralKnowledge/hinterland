// Where the foxes and wild boar of this land live and what is there for them; how they behave is base/rovers.js. A fox has its earth in every second
// warren, since foxes move into rabbits' holes and enlarge them, and goes for the hens of the yards round about (keeping.js). Boar lie up in the wood and go to the
// fields of the villages by night, or stay under the trees, and where they were the ground is turned over. st.book.wild.rovers: { home: day }, which of them have been killed.
import { Rovers, COATS } from 'base/rovers.js';
import { COATS as WOOD } from 'base/beasts.js';
import { COATS as FARM, WOLVES } from 'base/farmyard.js';
import { Mason } from 'base/blocks.js';
import { cry } from 'base/calls.js';
import { hash, smooth } from 'base/random.js';
import { EARTH } from 'base/stuff.js';
import { YEAR } from 'base/season.js';
import { sample, water, linkRoad, deep } from './map.js';
import { shore } from 'base/shore.js';
import { herdAt, SQUARE } from './deer.js';
import { road as woodRoad } from 'weald/js/land.js';
import { ask } from './lone.js';
import { near as farmsNear } from './steading.js';
import { shares, WEALD, VERDURE } from './lands.js';

const { hypot, floor, sin, cos, sqrt } = Math,
  road = (x, z) => Math.min(woodRoad(x, z), linkRoad(x, z)),
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  SIDE = 540, // a square of wood that has one sounder at most
  HEARD = { huff: 26, pig: 40, fox: 120, squeak: 9 },
  SAID = {
    seen: 'Wild boar. They have heard you.',
    warns: 'She has young with her, and she has turned round. Go back slowly.',
    comes: 'It is coming. Jump aside!',
    hen: 'A fox, and it has got a hen.',
  };

export class Foragers extends Rovers {
  constructor(g) {
    const beasts = p => [...g.yard.farm.yards.values()].flatMap(Y => [...Y.beasts.values()]).filter(p);
    super(
      g.stage,
      g.woods.homes.U,
      {
        h: sample,
        dark: () => smooth(0.02, -0.12, g.sky.sun.y),
        day: g.date,
        rain: () => g.air?.rain ?? 0,
        trunks: (x, z, r) => [g.grove].flatMap(q => q.around(x, z, r).map(e => e.d)),
        wet: (x, z) => water(x, z) > sample(x, z) - 0.05,
        // from the last of the light until it has come back, and earlier while there are cubs to feed
        abroad: () => {
          const part = g.date() % 1;
          return part > (this.cubs() ? 0.47 : 0.54) || part < 0.055;
        },
        calls: () => floor((g.date() % YEAR) / (YEAR / 4)) === 3,
        earths: (x, z, r) => this.earths(x, z, r),
        sounders: (x, z, r) => this.sounders(x, z, r),
        dens: (x, z, r) => this.dens(x, z, r),
        hens: (x, z, r) => beasts(b => b.kind === 'hen' && !b.in && !b.fall && !b.held && hypot(b.x - x, b.z - z) < r), // prettier-ignore
        dogs: (x, z, r) => beasts(b => b.kind === 'dog' && !b.in && !b.fall && hypot(b.x - x, b.z - z) < r),
        bay: (dog, fox) => g.yard.farm.bay(dog, fox),
        take: hen => g.yard.eaten(hen.id, 'fox'),
        // ducks on the water that a fox could get near to
        fowl: (x, z, r) => [...(g.fowl?.on.values() ?? [])].flatMap(e => [...(e.ducks ?? []).filter(d => d.b.down), ...e.families.flatMap(f => (f.kind === 'duck' ? f.old : []))]).filter(b => hypot(b.x - x, b.z - z) < r), // prettier-ignore
        carrion: (x, z, r) => g.crows.carrion().filter(o => hypot(o.x - x, o.z - z) < r),
        warrens: (x, z, r) => g.smalls.warrens(x, z, r),
        feed: e => this.feed(e, floor(g.date())),
        wallow: e => this.wallow(e),
        evening: () => g.date() % 1 > 0.565, // a little before the sun goes down, while the deer are drinking
        empty: id => {
          this.killed[id] = floor(g.date());
        },
      },
      {
        coats: { ...COATS, hen: FARM.hen, wolf: WOLVES(WOOD.wolf[0]) },
        say: (what, b) => this.#say(what, b),
      },
    );
    this.g = g;
    this.told = {};
    this.turned = new Map(); // the ground they have turned over: key of a sounder: what of it is drawn
    this.wait = 0;
    this.onBoar = what => this.#hint(what);
    this.onFox = what => what === 'hen' && this.#hint(what);
  }
  get killed() {
    const w = (this.g.st.book.wild ??= {});
    return (w.rovers ??= {});
  }
  #gone(id, days) {
    return this.g.date() - (this.killed[id] ?? -1e9) < days;
  }
  #hint(what) {
    const now = performance.now();
    if (now < (this.told[what] ?? 0) || !this.g.shell?.playing) return;
    this.told[what] = now + 90e3;
    this.g.hint(SAID[what], 5);
  }
  #say(what, b) {
    const { eye } = this.g.stage,
      dx = b.x - eye.x,
      dz = b.z - eye.z,
      d = hypot(dx, dz),
      far = HEARD[what] ?? 20;
    if (d < 4 * far) cry(this.g.sound, what, b.seed, 1 / (1 + (d / far) ** 2), sin(Math.atan2(dx, -dz) + eye.yaw) * 0.7); // prettier-ignore
  }
  // Cubs come out of the earth in late spring and are grown by the middle of summer.
  cubs() {
    const d = this.g.date() % YEAR;
    return d > YEAR * 0.13 && d < YEAR * 0.36;
  }
  earths(x, z, r) {
    const l = new Map();
    for (const p of this.g.habitats?.near('burrow', x, z, r) ?? []) {
      const k = String(p.warren ?? p.id);
      if (l.has(k) || !fox(p)) continue;
      const id = 'fox ' + k;
      l.set(k, this.#gone(id, YEAR / 2) ? null : { id, x: p.x, z: p.z, cubs: this.cubs() ? 2 + floor(3 * hash(floor(p.x), floor(p.z), 2712)) : 0 }); // prettier-ignore
    }
    return [...l.values()].filter(Boolean);
  }
  // Wolves dig out a warren that no fox has, far from anybody. Their young come out of it about three weeks old, and are there until autumn.
  dens(x, z, r) {
    const d = (this.g.date() % YEAR) / YEAR,
      l = new Map();
    if (d < 0.17 || d > 0.56) return [];
    for (const p of this.g.habitats?.near('burrow', x, z, r) ?? []) {
      const k = String(p.warren ?? p.id),
        id = 'wolves ' + k;
      if (l.has(id) || !wolf(p) || this.#gone(id, YEAR)) continue;
      this.lonely ??= new Map();
      if (!this.lonely.has(k))
        this.lonely.set(k, road(p.x, p.z) > 60 && !farmsNear(p.x - 260, p.z - 260, 520).length && !this.g.woods.villages.some(v => hypot(v.x - p.x, v.z - p.z) < 380)); // prettier-ignore
      if (this.lonely.get(k)) l.set(id, { id, x: p.x, z: p.z, pups: 3 + floor(3 * hash(hashed(p), 5, 2712)), size: 0.28 + (0.5 * (d - 0.17)) / 0.39 }); // prettier-ignore
    }
    return [...l.values()];
  }
  sounders(x, z, r) {
    const l = [],
      add = (o, i, j) => {
        if (!o || this.#gone(o.id, YEAR)) return;
        // near where they lie, or near where they go
        const f = this.feed(o, floor(this.g.date()));
        if (hypot(o.x - x, o.z - z) > r && hypot(f.x - x, f.z - z) > r) return;
        const d = this.g.date() % YEAR;
        l.push({ ...o, young: o.sows ? o.sows * (2 + floor(3 * hash(i, j, 2724))) : 0, striped: d > YEAR * 0.05 && d < YEAR * 0.4 }); // prettier-ignore
      };
    for (let i = floor((x - r) / SIDE); i <= floor((x + r) / SIDE); i++)
      for (let j = floor((z - r) / SIDE); j <= floor((z + r) / SIDE); j++) add(this.#lair(i, j), i, j);
    for (const v of this.g.woods.villages)
      if (hypot(v.x - x, v.z - z) < r + 320) {
        const [i, j] = [Math.round(v.x), Math.round(v.z)];
        add(this.#lair(i, j, v), i, j);
      }
    return l;
  }
  // Where one lot of them lies up: thick wood, away from houses and roads. Always the same for a square, and for a village, since half the villages
  // have some that live off their fields.
  #lair(i, j, by = null) {
    const key = by ? `by ${by.id}` : i + ',' + j;
    this.lairs ??= new Map();
    if (this.lairs.has(key)) return this.lairs.get(key);
    let o = null;
    const h = (k, q) => hash(i * 31 + k, j, 2720 + q + (by ? 20 : 0));
    if (h(0, 0) < (by ? 0.55 : 0.4))
      for (let k = 1; k < 24 && !o; k++) {
        const a = 6.283 * h(k, 1),
          r = 130 + 170 * h(k, 2),
          x = by ? by.x + sin(a) * r : (i + 0.1 + 0.8 * h(k, 1)) * SIDE,
          z = by ? by.z + cos(a) * r : (j + 0.1 + 0.8 * h(k, 2)) * SIDE,
          w = shares(x, z);
        if (w[WEALD] + w[VERDURE] < 0.95 || road(x, z) < 26 || water(x, z) > sample(x, z) - 0.3) continue;
        if (Math.abs(sample(x + 5, z) - sample(x - 5, z)) + Math.abs(sample(x, z + 5) - sample(x, z - 5)) > 4)
          continue;
        if (
          ask.wood(x, z) < 0.55 ||
          farmsNear(x, z, 0).length ||
          this.g.woods.villages.some(v => hypot(v.x - x, v.z - z) < 110)
        )
          continue;
        o = { id: 'boar ' + key, x, z, sows: h(0, 3) < (by ? 0.85 : 0.7) ? 1 + floor(2.4 * h(0, 4)) : 0 };
      }
    if (this.lairs.size > 400) this.lairs.clear();
    this.lairs.set(key, o);
    return o;
  }
  // The water where they are when it gets dark: the place where deer drink too, if there is one near, since a flat bank is good for both; or else the nearest.
  wallow(e) {
    this.pools ??= new Map();
    if (!this.pools.has(e.id)) {
      const land = { wet: deep, h: sample },
        [i, j] = [floor(e.x / SQUARE), floor(e.z / SQUARE)];
      let p = null;
      for (let a = i - 1; a <= i + 1; a++)
        for (let b = j - 1; b <= j + 1; b++) {
          const h = herdAt(a, b),
            q = h && shore(h.x, h.z, 260, land, 1)?.[0];
          if (q && D(q, e) < (p ? D(p, e) : 340)) p = q;
        }
      p ??= shore(e.x, e.z, 240, land, 1)?.[0];
      this.pools.set(e.id, p ? { x: p.x, z: p.z, r: 4 } : null);
    }
    return this.pools.get(e.id);
  }
  // Where they turn the ground over in the night after a day: a field, two nights in three if there is one near enough, or the floor of the wood.
  feed(e, day) {
    const h = q => hash(floor(e.x) + day * 7, floor(e.z), 2730 + q);
    let best = null;
    if (h(0) < 0.67)
      for (const v of [...this.g.woods.villages, ...farmsNear(e.x - 300, e.z - 300, 600)])
        if (hypot(v.x - e.x, v.z - e.z) < 420)
          for (const f of v.fields ?? []) {
            const p = { x: v.x + f.x, z: v.z + f.z, r: Math.min(9, 0.4 * Math.min(f.w ?? 14, f.d ?? 14)), field: true }; // prettier-ignore
            if (!best || D(p, e) < D(best, e)) best = p;
          }
    for (let k = 1; k < 9 && !best; k++) {
      const a = 6.283 * h(k),
        r = 25 + 70 * h(k + 20),
        p = { x: e.x + sin(a) * r, z: e.z + cos(a) * r, r: 7 };
      if (water(p.x, p.z) < sample(p.x, p.z) - 0.1 && road(p.x, p.z) > 9) best = p;
    }
    return best ?? { x: e.x, z: e.z, r: 7 };
  }
  // Clods and bare earth where they were last night; by the next evening somebody has raked it over, or it has rained in.
  #clods() {
    const { st } = this.g,
      now = this.g.date(),
      day = floor(now) - (now % 1 > 0.82 ? 0 : 1),
      keep = new Set(),
      { homes } = this.g.edge;
    for (const e of this.sounders(st.x, st.z, 130)) {
      const f = this.feed(e, day),
        key = `turned ${e.id} ${day}`;
      if (D(f, st) > 130) continue;
      keep.add(key);
      if (this.turned.has(key)) continue;
      const y = sample(f.x, f.z),
        b = new Mason(hash(floor(f.x), day, 2740)),
        n = 8 + 4 * e.sows,
        h = (k, q) => hash(floor(f.x) + k, floor(f.z) + day, 2741 + q);
      for (let k = 0; k < n; k++) {
        const a = 6.283 * h(k, 0),
          r = f.r * sqrt(h(k, 1)),
          px = sin(a) * r,
          pz = cos(a) * r,
          way = 6.283 * h(k, 2);
        // a furrow as wide as a snout, thrown up to both sides
        for (let i = 0; i < 22; i++) {
          const u = 1.9 * (h(k * 23 + i, 7) - 0.5),
            w = (i % 2 ? 0.27 : -0.27) + 0.5 * (h(k * 23 + i, 3) - 0.5),
            X = px + cos(way) * u + sin(way) * w,
            Z = pz - sin(way) * u + cos(way) * w,
            s = 0.07 + 0.17 * h(k * 23 + i, 4) ** 2;
          b.block(X, sample(f.x + X, f.z + Z) - y - 0.03, Z, s * 1.7, s * 0.7, s * 1.3, { mat: EARTH, yaw: 6 * h(k * 23 + i, 5), tx: 0.6, tz: 0.6, roll: 0.4 * (h(k * 23 + i, 6) - 0.5), solid: false }); // prettier-ignore
        }
      }
      homes.thing(key, { x: f.x, y, z: f.z, yaw: 0 }, b, { reach: 12 });
      this.turned.set(key, true);
    }
    for (const k of this.turned.keys())
      if (!keep.has(k)) {
        homes.drop(k);
        this.turned.delete(k);
      }
  }
  step(dt, v) {
    const { st } = this.g,
      w = shares(st.x, st.z);
    if (w[WEALD] + w[VERDURE] < 0.2 && !this.guests.some(f => f().length))
      return void (this.shown.length && this.hide());
    if ((this.wait -= dt) < 0) {
      this.wait = 2;
      this.#clods();
    }
    this.update(dt, st, v);
  }
}
const fox = p => hash(hashed(p), 3, 2711) < 0.5,
  wolf = p => !fox(p) && hash(hashed(p), 4, 2711) < 0.015; // a pack needs a great deal of room
// a number from the name of a warren, so that all its holes agree
const hashed = p => {
  let k = 7;
  for (const c of String(p.warren ?? p.id)) k = (k * 31 + c.charCodeAt(0)) % 99991;
  return k;
};

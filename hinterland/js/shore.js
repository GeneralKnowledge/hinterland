// Life on the western shore and in the sea off it. Crabs keep to the water's edge, go sideways, put up their claws at whoever comes close and dig in when
// pressed. Cormorants stand on the flat rocks and dive. Here and there a sand bank is a turtles' beach: on some summer nights one hauls herself up, digs,
// lays and goes back, and sixteen days later the young run for the water. Dolphins leap along the coast in a pod with a young one, and once in a long while
// a whale blows far out. All of it near the walker, out of the place and the day; nothing is kept.
import { own } from 'base/herds.js';
import { hash } from 'base/random.js';
import { YEAR } from 'base/season.js';
import { sea, shore, LAST } from './coast.js';
import { sample } from './map.js';

const { sin, cos, atan2, hypot, min, max, floor, PI, random } = Math,
  R = (a, b) => a + (b - a) * random(),
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  // the way down to the sea from a place on the shore (and a beast that faces `yaw` looks that way)
  seaward = (yaw, d) => [-sin(yaw) * d, -cos(yaw) * d];

// When in its night a turtle is where: 0 to 0.3 crawling up, then digging and laying, and from 0.7 going back.
export const hauled = t => (t < 0 || t > 1 ? null : t < 0.3 ? { up: t / 0.3, does: 'crawl' } : t < 0.7 ? { up: 1, does: 'lay' } : { up: (1 - t) / 0.3, does: 'back' }); // prettier-ignore
// Through the night, which runs over midnight: 0 at dusk, 1 towards morning, below 0 by day.
export const nightly = part => (part > 0.72 ? (part - 0.72) / 0.36 : part < 0.08 ? (part + 0.28) / 0.36 : -1);
export const LAID = 16; // days in the sand

export class Shore {
  // g: { st, date(), smalls, habitats?, sound }. land: { h, near(kind, x, z, r), level(date), shore, last } for a test.
  constructor(
    g,
    land = { h: sample, near: (...a) => sea.near?.(...a) ?? [], level: d => sea.level(d), shore, last: LAST },
  ) {
    Object.assign(this, { g, land, t: 0, look: 0, places: new Map(), pod: null, whale: null });
    this.next = { pod: 8, whale: 40 };
  }
  #make(kind, x, y, z, o = {}) {
    return this.g.smalls.put(kind, x, y, z, R(0, 6.28), { size: 1, coat: 0, seed: random(), t: 0, ...o });
  }
  #drop(l) {
    for (const b of l) this.g.smalls.take(b);
    l.length = 0;
  }
  hide() {
    for (const p of this.places.values()) this.#drop(p.all);
    this.places.clear();
    for (const k of ['pod', 'whale']) {
      if (this[k]) this.#drop(this[k].all);
      this[k] = null;
    }
  }
  // what is on one stretch of the shore
  #settle(p) {
    const s = {
      p,
      all: [],
      crabs: [],
      birds: [],
      turtle: null,
      young: [],
      beach: p.id.startsWith('bank') && own(p.id, 3401) < 0.12,
    };
    const [ax, az] = seaward(p.yaw + PI / 2, 1);
    const n = 3 + floor(5 * own(p.id, 3402));
    for (let i = 0; i < n; i++) {
      const u = (own(p.id + i, 3403) - 0.5) * 14,
        home = { x: p.x + ax * u, z: p.z + az * u },
        young = i > n - 3;
      const b = this.#make('crab', home.x, this.land.h(home.x, home.z), home.z, { home, size: young ? R(0.25, 0.33) : R(0.5, 0.76), coat: +(own(p.id + i, 3404) < 0.4), goal: null, t: R(0, 3), dug: 0 }); // prettier-ignore
      s.crabs.push(b);
      s.all.push(b);
    }
    if (p.id.startsWith('ledge') && own(p.id, 3405) < 0.4)
      for (let i = 0; i < 1 + floor(2.5 * own(p.id, 3406)); i++) {
        const b = this.#make('cormorant', p.x + i * 0.7, p.y, p.z + i * 0.3, { perch: { x: p.x + i * 0.7, y: p.y - 0.14, z: p.z + i * 0.3 }, do: 'perch', t: R(5, 30), size: 1.5 }); // prettier-ignore
        s.birds.push(b);
        s.all.push(b);
      }
    return s;
  }
  #crab(b, s, dt, who, water) {
    const d = far(b, who),
      [ax, az] = seaward(s.p.yaw + PI / 2, 1),
      y = () => this.land.h(b.x, b.z);
    b.t -= dt;
    if (b.dug > 0) {
      // in the sand, until it seems safe
      b.dug -= d > 4 ? dt : 0;
      b.y = y() - 0.09 * b.size * min(1, b.dug);
      return;
    }
    const go = (dir, v) => {
      b.x += ax * dir * v * dt;
      b.z += az * dir * v * dt;
      b.yaw = s.p.yaw; // it faces the sea and goes sideways
      b.v = v;
      b.y = y() + 0.004 * sin(this.t * 22 + b.seed * 9) * min(1, v * 3);
    };
    if (d < 1.3 || (d < 2.5 && (who.speed ?? 0) > 2.5)) {
      if (b.size > 0.4 && random() < dt * 0.5) b.dug = R(3, 7);
      return go((b.x - who.x) * ax + (b.z - who.z) * az > 0 ? 1 : -1, 0.9);
    }
    if (d < 3) {
      // claws up, facing whoever it is
      b.yaw = atan2(b.x - who.x, b.z - who.z);
      b.pitch = 0.45;
      b.v = 0;
      return;
    }
    b.pitch = 0;
    // the water moves: it keeps just above it, up the beach or down
    const over = y() - water;
    if (over < 0.02 || over > 0.5) {
      const [dx, dz] = seaward(s.p.yaw, over < 0.02 ? -1 : 1);
      b.x += dx * dt * 0.25;
      b.z += dz * dt * 0.25;
      b.y = y();
      b.v = 0.25;
      return;
    }
    if (b.t < 0) {
      b.t = R(1, 5);
      b.goal = random() < 0.6 ? R(-1.6, 1.6) : 0;
    }
    const at = (b.x - b.home.x) * ax + (b.z - b.home.z) * az,
      to = b.goal ?? 0;
    if (to && Math.abs(at) < 6) go(Math.sign(to), 0.18);
    else if (Math.abs(at) >= 6) go(-Math.sign(at), 0.18);
    else {
      b.v = 0;
      b.y = y();
      // two that meet wave their claws at one another
      const o = s.crabs.find(o => o !== b && !o.dug && far(o, b) < 0.25);
      b.pitch = o ? 0.25 + 0.2 * sin(this.t * 6 + b.seed * 6) : 0;
    }
  }
  #cormorant(b, s, dt, who, water) {
    b.t -= dt;
    const [dx, dz] = seaward(s.p.yaw, 9);
    if (b.do === 'perch') {
      b.y = b.perch.y;
      b.low = 0.15 * max(0, sin(this.t * 0.6 + b.seed * 9));
      if (b.t < 0 || far(b, who) < 7) Object.assign(b, { do: 'out', t: 2.5 });
    } else if (b.do === 'out' || b.do === 'in') {
      // a low flight off the rock, and later back up on to it
      const k = 1 - max(0, b.t) / 2.5,
        u = b.do === 'out' ? k : 1 - k;
      b.x = b.perch.x + dx * u;
      b.z = b.perch.z + dz * u;
      b.y = b.perch.y * (1 - u) + water * u + sin(u * PI) * 1.2;
      b.yaw = b.do === 'out' ? s.p.yaw : s.p.yaw + PI;
      if (b.t < 0)
        Object.assign(b, b.do === 'out' ? { do: 'swim', t: R(8, 25) } : { do: 'perch', t: R(15, 60) });
    } else {
      // afloat, and now and then gone under after a fish
      b.under = (b.under ?? 0) - dt;
      if (b.under < -R(3, 9)) b.under = R(2, 4);
      b.y = water - 0.13 - (b.under > 0 ? 2 : 0);
      b.x += sin(this.t * 0.3 + b.seed * 7) * dt * 0.3;
      b.z += cos(this.t * 0.27 + b.seed * 5) * dt * 0.3;
      if (b.t < 0 && far(b.perch, who) > 9)
        Object.assign(b, { do: 'in', t: 2.5, x: b.perch.x + dx, z: b.perch.z + dz });
    }
  }
  // The turtle's night, and the nights the young come out.
  #turtles(s, date, water) {
    const day = floor(date),
      part = date - day,
      night = nightly(part),
      summer = floor((((date % YEAR) + YEAR) % YEAR) / (YEAR / 4)) === 1,
      lays = d => hash(d, s.p.x | 0, 3407) < 0.4,
      sand = u => {
        // from eight metres out to four above the water's edge
        const [dx, dz] = seaward(s.p.yaw, 8 - 12 * u);
        const x = s.p.x + dx,
          z = s.p.z + dz;
        return { x, z, y: max(this.land.h(x, z), water - 0.16) };
      },
      h = summer && night >= 0 && lays(night > 0.5 && part < 0.5 ? day - 1 : day) ? hauled(night) : null;
    if (h && !s.turtle) s.all.push((s.turtle = this.#make('turtle', s.p.x, s.p.y, s.p.z, { size: 1 })));
    if (!h && s.turtle) {
      this.g.smalls.take(s.turtle);
      s.all.splice(s.all.indexOf(s.turtle), 1);
      s.turtle = null;
    }
    if (h) {
      const b = s.turtle,
        at = sand(h.up);
      // in heaves: a pull and a rest
      const heave = max(0, sin(this.t * 2.2));
      Object.assign(b, { x: at.x, z: at.z, y: at.y + (h.does === 'lay' ? -0.07 : 0.02 * heave), yaw: s.p.yaw + (h.does === 'back' ? 0 : PI), pitch: h.does === 'lay' ? 0.06 * sin(this.t * 4) : 0.04 * heave, wag: h.does === 'lay' ? 0.1 * sin(this.t * 1.7) : 0.05 * sin(this.t * 2.2) }); // prettier-ignore
    }
    const hatch =
      night >= 0.15 && night <= 0.75 && lays(day - LAID) && floor((((day - LAID) % YEAR) / YEAR) * 4) === 1;
    if (hatch && !s.young.length)
      for (let i = 0; i < 12; i++) {
        const b = this.#make('turtle', s.p.x, s.p.y, s.p.z, { size: 0.07, i });
        s.young.push(b);
        s.all.push(b);
      }
    if (!hatch && s.young.length) {
      for (const b of s.young) this.g.smalls.take(b);
      s.all = s.all.filter(b => !s.young.includes(b));
      s.young = [];
    }
    for (const b of s.young) {
      // one after another out of the sand and down to the water, and once there they swim off and are gone
      const u = 1 - ((night - 0.15) * 6 - b.i * 0.18 - b.seed * 0.1),
        at = sand(min(1, u));
      const [ax, az] = seaward(s.p.yaw + PI / 2, (b.seed - 0.5) * 2.4 + 0.15 * sin(this.t * 3 + b.i));
      Object.assign(b, { x: at.x + ax, z: at.z + az, y: u > 1 ? at.y - 0.2 : u < -0.4 ? -999 : at.y, yaw: s.p.yaw + 0.25 * sin(this.t * 9 + b.i), wag: 0.3 * sin(this.t * 11 + b.i) }); // prettier-ignore
    }
  }
  // A place out to sea from the walker, or null where there is no sea near.
  #offshore(who, from, to) {
    for (let d = from; d <= to; d += 25) {
      const x = who.x - d,
        z = who.z + R(-60, 60);
      if (x < this.land.last && this.land.h(x, z) < this.level - 3) return { x, z };
    }
    return null;
  }
  #dolphins(dt, who, day) {
    let p = this.pod;
    if (!p) {
      if ((this.next.pod -= dt) > 0 || !day) return;
      this.next.pod = R(30, 80);
      const at = this.#offshore(who, 45, 160);
      if (!at) return;
      p = this.pod = { t: 0, at, way: random() < 0.5 ? 1 : -1, all: [] };
      for (let i = 0; i < 4; i++) p.all.push(this.#make('dolphin', at.x, -999, at.z, { i, size: i === 1 ? 0.55 : R(0.9, 1.1), fly: true })); // prettier-ignore
    }
    p.t += dt;
    for (const b of p.all) {
      // three leaps each; the young one stays at its mother's flank
      const k = b.i === 1 ? 0 : b.i,
        t = p.t - k * 0.7 - (b.i === 1 ? 0.15 : 0),
        u = (((t % 3.2) + 3.2) % 3.2) / 1.5,
        up = t >= 0 && t < 9.6 && u <= 1;
      b.z = p.at.z + p.way * (t * 5 - k * 4);
      b.x = p.at.x + k * 2.5 + (b.i === 1 ? 1.1 : 0);
      b.y = up ? this.level - 0.6 + sin(u * PI) * 1.9 * (b.i === 1 ? 0.7 : 1) : -999;
      b.yaw = p.way > 0 ? PI : 0;
      b.pitch = cos(u * PI) * 0.75;
    }
    if (p.t > 13) {
      this.#drop(p.all);
      this.pod = null;
    }
  }
  #whales(dt, who) {
    let w = this.whale;
    if (!w) {
      if ((this.next.whale -= dt) > 0) return;
      this.next.whale = R(150, 400);
      const at = this.#offshore(who, 220, 500);
      if (!at) return;
      const way = random() < 0.5 ? 1 : -1;
      w = this.whale = {
        t: 0,
        at,
        way,
        all: [this.#make('whale', at.x, -999, at.z, { fly: true, calf: 0 })],
      };
      if (random() < 0.4)
        w.all.push(this.#make('whale', at.x + 9, -999, at.z, { fly: true, calf: 1, size: 0.45 }));
      w.spray = Array.from({ length: 10 }, () =>
        this.#make('moth', at.x, -999, at.z, { fly: true, size: 14 }),
      );
      w.all.push(...w.spray);
    }
    w.t += dt;
    const T = w.t;
    for (const b of w.all.filter(b => b.kind === 'whale')) {
      // comes up, rolls along the top, and goes down head first with its flukes last
      const t = T - b.calf * 1.5,
        dive = max(0, t - 11) / 4;
      b.x = w.at.x + b.calf * 9;
      b.z = w.at.z + w.way * t * 1.6;
      b.y =
        this.level -
        1.7 * b.size +
        min(1, t / 2.5) * 1.6 * b.size -
        dive * 5 +
        max(0, sin(min(1, dive) * PI)) * 3 * b.size;
      b.yaw = w.way > 0 ? PI : 0;
      b.pitch = -min(1, dive) * 0.9;
    }
    w.spray.forEach((b, i) => {
      const t = (T - 2.5 - i * 0.07) % 5;
      const on = T > 2.5 && T < 10 && t >= 0 && t < 1.4;
      b.x = w.at.x + sin(i * 2.4) * t * 0.7;
      b.z = w.at.z + w.way * (T * 1.6 - 4) + cos(i * 2.4) * t * 0.7;
      b.y = on ? this.level + 0.6 + t * 4 - t * t * 1.8 : -999;
    });
    if (T > 16) {
      this.#drop(w.all);
      this.whale = null;
    }
  }
  update(dt) {
    const { g, land } = this,
      who = g.st;
    // nothing of the sea is near
    if (who.x > land.last + 260 || land.shore(who.x, who.z) > 420) return void this.hide();
    const date = g.date(),
      part = date - floor(date);
    this.t += dt;
    this.level = land.level(date);
    if ((this.look -= dt) < 0) {
      this.look = 1;
      const near = [...land.near('bank', who.x, who.z, 55), ...land.near('ledge', who.x, who.z, 55)].slice(
        0,
        7,
      );
      for (const p of near) if (!this.places.has(p.id)) this.places.set(p.id, this.#settle(p));
      for (const [id, s] of this.places)
        if (far(s.p, who) > 90) {
          this.#drop(s.all);
          this.places.delete(id);
        }
    }
    for (const s of this.places.values()) {
      for (const b of s.crabs) this.#crab(b, s, dt, who, this.level);
      for (const b of s.birds) this.#cormorant(b, s, dt, who, this.level);
      if (s.beach) this.#turtles(s, date, this.level);
    }
    const day = part > 0.02 && part < 0.65;
    this.#dolphins(dt, who, day);
    this.#whales(dt, who);
  }
}

// The guards of a city once somebody has laid hands on one of them, or comes back as an enemy. Those on the wall have bows: they run along it to where they can see
// whoever it is, and shoot. Others are called away from the streets and posts they were at, some with a bow and some with a spear, and come running from
// where they really are. Nobody is made up for it: a city has as many guards as it has, and whoever is called is missing where they were.
// The city keeps in mind how much trouble there has been (`care`), for a few days: with every fall of whoever is playing and every guard who was hurt more come
// next time, and sooner. Used by city.js; how an archer shoots is in base/archery.js, how guards stand round somebody in base/brawl.js.
import { HIGH } from 'base/archery.js';
import { hash } from 'base/random.js';

const { hypot, min, max, abs, floor, round, sign } = Math,
  BENCH = 0.35, // what they stand on behind the battlements
  LEANS = 1.05, // how far they lean out there, to see who is right below
  STEP = 0.3, // of the way between two points of the walk, some two metres: how close archers stand
  FAR = 60, // from up there an arrow carries further than from the ground
  SEES = 50, // how far from the wall somebody is shot at
  OUT = 85, // how far outside it guards go after somebody
  RUNS = 4.3,
  FADES = 0.4; // of `care`, a day
// A place on the walk by how many points along it: w: [[x, z], ...].
const upon = (w, u) => {
  const i = min(w.length - 2, max(0, floor(u))),
    k = u - i;
  return [w[i][0] + (w[i + 1][0] - w[i][0]) * k, w[i][1] + (w[i + 1][1] - w[i][1]) * k];
};
const spaced = (a, b) => Array.from({ length: Math.ceil((b - a) / STEP) }, (_, i) => a + i * STEP);
export class Garrison {
  constructor(city) {
    this.city = city;
    this.care = 0;
    this.day = null;
    this.next = 1; // seconds until one more is called to the streets, and to the wall
    this.wall = 0;
    this.sent = []; // who has been called and is still on their way, too far off to be seen: { m, t, how }
    this.gate = null; // the one that is open to let them out
  }
  save() {
    return this.care > 0.05 ? [round(this.care * 100) / 100, this.day] : undefined;
  }
  load(l) {
    [this.care, this.day] = l ?? [0, null];
    this.sent.length = 0;
    this.quiet();
  }
  quiet() {
    for (const m of this.city.folk ?? []) m.called = m.bow = undefined;
  }
  // So much more reason to be careful.
  worry(n) {
    this.care = min(4, this.care + n);
  }
  // They have beaten whoever is playing. By the time that one is awake the hurt have been seen to and have eaten, and others stand where somebody fell.
  won() {
    this.worry(1);
    this.sent.length = 0;
    this.quiet();
    for (const m of this.city.folk ?? [])
      if (m.job === 'guard' && !m.p.dead) m.p.health = min(1, m.p.health + 0.65);
  }
  // Days until somebody else has the post of a guard who died.
  static AGAIN = 0.8;
  get people() {
    return this.city.people;
  }
  #id(m) {
    return this.people.id(this.city.world, m.p);
  }
  #entry(m) {
    return this.people.fray.get(this.#id(m));
  }
  // ---------------------------------------------------------------- on the wall
  // Where somebody stands to shoot from there: in a gap of the battlements if their mark is outside, at the inner edge if they are in the city.
  #stand(w, u, inside) {
    const gap = !inside && w.gaps?.find(g => abs(g.u - u) < 0.02);
    if (gap) return gap.at;
    const [x, z] = upon(w, u),
      a = upon(w, max(0, u - 0.4)),
      b = upon(w, min(w.length - 1, u + 0.4)),
      l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
      nx = (b[1] - a[1]) / l,
      nz = -(b[0] - a[0]) / l,
      { rampart } = this.city,
      s = (rampart.line.off(x + nx * 4, z + nz * 4) > rampart.line.off(x, z) ? 1 : -1) * (inside ? -1.05 : 2.15); // prettier-ignore
    for (const k of [1, 0.7, 0.4])
      if (rampart.walk(x + nx * s * k, z + nz * s * k) !== null) return [x + nx * s * k, z + nz * s * k];
    return [x, z];
  }
  // Every stretch somebody can shoot from: the walk between two gatehouses, and the roofs of those.
  get walks() {
    const { ways = [], roofs = [] } = this.city.rampart;
    return [...ways, ...roofs];
  }
  // The free places on the wall from which somebody at x, z can be reached, the best first: [{ w, u, d }]. taken: those that others have.
  #slots(x, z, taken) {
    const l = [],
      inside = this.city.rampart.within(x, z);
    for (const w of this.walks)
      for (let i = 0; i < w.length - 1; i++) {
        if (hypot(w[i][0] - x, w[i][1] - z) > FAR + 4) continue;
        const places = inside ? spaced(i || 0.5, i + 1) : w.gaps.filter(g => floor(g.u) === i).map(g => g.u);
        for (const u of places) {
          const p = upon(w, u),
            d = hypot(p[0] - x, p[1] - z);
          if (d < FAR - 3 && !taken.some(t => t.w === w && abs(t.u - u) < STEP * 0.8)) l.push({ w, u, d });
        }
      }
    return l.sort((a, b) => a.d - b.d);
  }
  // Whether that one can be seen from such a place, past towers and over the battlements. Worked out once for where they are now, more or less.
  #sees(s, st) {
    // for a while it stays as it was, as long as they are still more or less there
    const key = `${round(st.x / 2)} ${round(st.z / 2)}`,
      name = `${this.walks.indexOf(s.w)} ${s.u.toFixed(1)}`;
    if (this.from !== key) ((this.from = key), (this.seen = new Map()));
    const had = this.seen.get(name);
    if (had !== undefined) return had;
    const { x: X, y: Y, z: Z } = this.city.at,
      { rampart } = this.city,
      [x, z] = this.#stand(s.w, s.u, rampart.within(st.x - X, st.z - Z)),
      y = Y + (rampart.walk(x, z) ?? 0) + HIGH + (rampart.within(st.x - X, st.z - Z) ? 0 : BENCH),
      d = hypot(st.x - X - x, st.z - Z - z) || 1,
      k = (rampart.within(st.x - X, st.z - Z) ? 0.45 : LEANS) / d;
    const sees = this.people.sees?.({ x: x + X + (st.x - X - x) * k, y, z: z + Z + (st.z - Z - z) * k }, { x: st.x, y: st.y + 1.15, z: st.z }) ?? true; // prettier-ignore
    this.seen.set(name, sees);
    return sees;
  }
  // Somebody who has the wall takes part: from where they are now, or for those who were called from the door of the tower the walk begins at.
  aloft(m, f, w, u) {
    const { city } = this,
      { x: X, z: Z } = city.at;
    Object.assign(f, { on: { w, u, to: u, look: 0 }, stays: true, shoots: FAR, reach: 95, end: 1e9 });
    f.lead = (f, o, foe) => {
      const { on } = f,
        { st } = city.g;
      f.leans = on.inside ? undefined : LEANS;
      f.lift = on.set && on.at && !on.inside && foe ? BENCH : 0;
      if (!foe) on.to = this.#leaves(m, f, o);
      on.inside = city.rampart.within(st.x - X, st.z - Z);
      if (abs(on.u - on.to) > 0.05) {
        const n = on.u + sign(on.to - on.u) * min(0.25, abs(on.to - on.u)),
          [x, z] = upon(on.w, n);
        if (hypot(x + X - f.x, z + Z - f.z) < 0.6) on.u = n;
        on.at = null;
        return { x: x + X, z: z + Z, v: RUNS };
      }
      if (!foe) {
        if (m.round !== on.w) f.end = -1e3; // in at the door
        return null;
      }
      on.at ??= this.#stand(on.w, on.to, on.inside);
      const [x, z] = on.at,
        d = hypot(x + X - f.x, z + Z - f.z);
      return d > (on.set ? 0.4 : 0.15) ? ((on.set = false), { x: x + X, z: z + Z, v: 2.2 }) : ((on.set = true), null); // prettier-ignore
    };
    // nobody is pushed off it
    f.keep = f => {
      if (city.rampart.walk(f.x - X, f.z - Z) !== null) ((f.kx = f.x), (f.kz = f.z));
      else if (f.kx !== undefined) ((f.x = f.kx), (f.z = f.kz));
    };
  }
  // Where they go when it is over: back to where they would be, or in at the door they came from.
  #leaves(m, f, o) {
    const { w } = f.on;
    if (w.roof) return 1;
    if (m.round !== w) return f.on.u < w.length / 2 ? 0.1 : w.length - 1.1;
    const { x: X, z: Z } = this.city.at;
    let u = 0,
      d = 1e9;
    w.forEach((p, i) => {
      const e = hypot(p[0] + X - o.x, p[1] + Z - o.z);
      if (e < d) ((d = e), (u = i));
    });
    return u;
  }
  // Someone begins to fight, however that came about: whoever has the wall does it from there.
  joins(o, f) {
    const m = this.city.folk[o.p.id - 1];
    if (!m || m.p !== o.p || m.job !== 'guard' || f.mode !== 'fight' || f.spares) return;
    const { x: X, z: Z } = this.city.at,
      w = m.round;
    if (!w || this.city.rampart.walk(o.x - X, o.z - Z) === null) return void (o.d > 16 && this.afoot(f));
    let u = 0,
      d = 1e9;
    w.forEach((p, i) => {
      const e = hypot(p[0] + X - o.x, p[1] + Z - o.z);
      if (e < d) ((d = e), (u = i));
    });
    this.aloft(m, f, w, u);
  }
  // ---------------------------------------------------------------- in the streets
  // From one place in the city to whoever is playing: by the streets, and out through a gate if need be. In the world's own metres.
  #route(x, z, st) {
    const { site, rampart, at } = this.city,
      a = [x - at.x, z - at.z],
      b = [st.x - at.x, st.z - at.z],
      ins = rampart.within(...a, -1),
      outs = rampart.within(...b, -1);
    let l;
    if (ins === outs) l = ins ? [...site.net.way(a, b), b] : [b];
    else {
      const g = site.gates.reduce((p, q) => (hypot(q.x - b[0], q.z - b[1]) + 0.3 * hypot(q.x - a[0], q.z - a[1]) < hypot(p.x - b[0], p.z - b[1]) + 0.3 * hypot(p.x - a[0], p.z - a[1]) ? q : p)), // prettier-ignore
        i = g.at(-16),
        o = g.at(18);
      l = ins ? [...site.net.way(a, i), i, o, b] : [o, i, ...site.net.way(i, b), b];
      l.gate = g;
    }
    const r = l.map(p => [p[0] + at.x, p[1] + at.z]);
    r.gate = l.gate;
    return r;
  }
  afoot(f) {
    const { city } = this;
    Object.assign(f, { reach: 150, end: 1e9 });
    f.lead = (f, o, foe, D) => {
      if (!foe) {
        // home by the streets, or to wherever they would be now
        if (!f.home) {
          f.home = this.#route(f.x, f.z, o);
          f.end = f.t + 90;
        }
        while (f.home.length && hypot(f.home[0][0] - f.x, f.home[0][1] - f.z) < 1.3) f.home.shift();
        return f.home.length > 1 ? { x: f.home[0][0], z: f.home[0][1] } : null;
      }
      f.home = null;
      const { st } = city.g,
        far = f.goal && hypot(f.goal[0] - st.x, f.goal[1] - st.z);
      if (D < 15 && (!f.route?.gate || f.route.length < 2)) return ((f.route = null), null);
      if (f.route === undefined || (f.route === null && D > 24) || far > 14) {
        f.route = this.#route(f.x, f.z, st);
        f.goal = [st.x, st.z];
      }
      if (!f.route) return null;
      while (f.route.length > 1 && hypot(f.route[0][0] - f.x, f.route[0][1] - f.z) < 1.3) f.route.shift();
      return { x: f.route[0][0], z: f.route[0][1], v: RUNS + 0.3 * hash(o.p.id, 3, 2311) };
    };
  }
  // ---------------------------------------------------------------- who is called
  #begin(m, x, z, bow) {
    const f = { world: this.city.world, p: m.p, x, z, yaw: 0, mode: 'fight', foe: 'you', t: 0, next: 0.6 + Math.random(), end: 1e9 }; // prettier-ignore
    m.called = undefined;
    m.bow = bow;
    this.people.fray.set(this.#id(m), f);
    return f;
  }
  // The gate stands open for them, for as long as somebody still has to go through it.
  opens(g) {
    return this.gate === g;
  }
  update(dt, st, you, playing) {
    const { city } = this,
      { people, at, rampart, folk, now } = city;
    if (this.day !== null) this.care = max(0, this.care - max(0, now - this.day) * FADES);
    this.day = now;
    const x = st.x - at.x,
      z = st.z - at.z,
      off = rampart.line.off(x, z); // less than 0 inside
    this.gate = null;
    if (!playing || st.out || !city.hunts() || off > OUT + 60) {
      if (this.sent.length || this.on) {
        this.sent.length = 0;
        if (!people.fray.size) this.quiet();
      }
      this.on = false;
      return;
    }
    const mine = [];
    for (const m of folk)
      if (m.job === 'guard') {
        const f = this.#entry(m);
        if (f) mine.push([m, f]);
        else if (m.bow && !m.called) m.bow = undefined;
      }
    const fights = mine.filter(([, f]) => f.mode === 'fight' && f.foe === 'you'),
      enemy = you < -0.45,
      near = enemy && off < SEES + 6;
    for (const [, f] of fights) {
      if (f.route?.gate && f.route.length > 1) this.gate = rampart.gates.indexOf(f.route.gate) >= 0 ? f.route.gate : this.#same(f.route.gate); // prettier-ignore
      // too far out of the city to go on
      if (!f.on && off > OUT) f.mode = 'back';
      if (f.on && off > SEES + 25) f.mode = 'back';
    }
    this.on = fights.length > 0 || near;
    this.#arrive(dt, st);
    if (!this.on) return;
    if ((this.look = (this.look ?? 0) - dt) > 0) return;
    this.look = 0.5;
    this.next -= 0.5;
    this.wall -= 0.5;
    const n = this.care,
      wall = fights.filter(([, f]) => f.on),
      up = this.sent.filter(s => s.up).length;
    // ---- those on the wall go where they can see
    const slots = this.#slots(
        x,
        z,
        wall.map(([, f]) => ({ w: f.on.w, u: f.on.to })),
      ),
      from = w => {
        const i = slots.findIndex(s => s.w === w && this.#sees(s, st));
        return i < 0 ? null : slots.splice(i, 1)[0];
      };
    if (slots.length) {
      for (const [, f] of wall) {
        const [X, Z] = upon(f.on.w, f.on.to),
          blind = f.bow && !f.bow.free && f.on.set;
        f.on.blind = blind ? (f.on.blind ?? 0) + 0.5 : 0;
        if (hypot(X - x, Z - z) < FAR - 2 && f.on.blind < 4) continue;
        const s = from(f.on.w);
        if (s) Object.assign(f.on, { to: s.u, blind: 0, set: false });
      }
      // whoever has this stretch anyway
      const most = min(10, 3 + round(2 * n));
      let many = wall.length + up;
      for (const m of folk) {
        if (many >= most) break;
        if (m.job !== 'guard' || !m.round || m.p.dead || m.called || this.#entry(m)) continue;
        const o = city.where(m, now, {});
        if (hypot(o.x - st.x, o.z - st.z) > 170) continue;
        const s = from(m.round);
        if (!s) continue;
        const f = this.#begin(m, o.x, o.z);
        this.joins({ p: m.p, x: o.x, z: o.z }, f);
        if (f.on) f.on.to = s.u;
        many++;
      }
      const s = this.wall < 0 && many < most && slots.find(s => this.#sees(s, st));
      if (s) this.#call(st, s);
    }
    // ---- and others come running
    const foot = fights.filter(([, f]) => !f.on).length + this.sent.filter(s => !s.up).length;
    if (this.next < 0 && fights.length && off < OUT * 0.6 && foot < min(16, 5 + round(3 * n))) this.#call(st); // prettier-ignore
  }
  #same(g) {
    return this.city.gates.find(q => hypot(q.x - g.x, q.z - g.z) < 3) ?? null;
  }
  // Whoever is nearest among those who go round the streets or stand before a door; those at the gates stay there.
  #call(st, up) {
    const { city } = this,
      l = [];
    for (const m of city.folk) {
      if (m.job !== 'guard' || m.role || m.i < 32 || (m.round && !up) || m.p.dead || m.p.health < 0.6 || m.called || this.#entry(m)) continue; // prettier-ignore
      const o = city.where(m, city.now, {}),
        d = hypot(o.x - st.x, o.z - st.z);
      if (d > (up ? 90 : 38)) l.push([d, m, o]);
    }
    if (!l.length) return;
    l.sort((a, b) => a[0] - b[0]);
    const [d, m, o] = l[0];
    const again = max(1.2, (up ? 2.6 : 7) - (up ? 0.6 : 1.6) * this.care) * (0.7 + 0.6 * Math.random());
    if (up) this.wall = again;
    else this.next = again;
    m.called = true;
    this.n = (this.n ?? 0) + 1;
    if (up) {
      // by the stair in the nearer of the two towers the walk ends at
      const { w } = up,
        end = w.roof ? 1 : up.u < w.length / 2 ? 0 : w.length - 1,
        t = hypot(w[end][0] + city.at.x - o.x, w[end][1] + city.at.z - o.z) / RUNS;
      return void this.sent.push({ m, up: true, w, u: end, t: min(10, 2 + t) });
    }
    const route = this.#route(o.x, o.z, st),
      bow = this.n % 3 === 0;
    // near enough to be seen they run; from further off they are only so long on their way
    if (d < 170) return void this.#runs(m, o.x, o.z, bow);
    let i = 0,
      gone = 0;
    while (i < route.length - 2 && hypot(route[i][0] - st.x, route[i][1] - st.z) > 130) {
      gone += hypot(route[i + 1][0] - route[i][0], route[i + 1][1] - route[i][1]);
      i++;
    }
    this.sent.push({ m, up: false, x: route[i][0], z: route[i][1], bow, t: gone / RUNS });
  }
  #runs(m, x, z, bow) {
    this.afoot(this.#begin(m, x, z, bow));
  }
  #arrive(dt, st) {
    const { x: X, z: Z } = this.city.at;
    this.sent = this.sent.filter(s => {
      if ((s.t -= dt) > 0) return true;
      if (s.m.p.dead) return false;
      if (!s.up) return (this.#runs(s.m, s.x, s.z, s.bow), false);
      const taken = this.city.folk.map(m => this.#entry(m)?.on).filter(Boolean).map(o => ({ w: o.w, u: o.to })), // prettier-ignore
        to = this.#slots(st.x - X, st.z - Z, taken).find(q => q.w === s.w && this.#sees(q, st));
      if (!to) return ((s.m.called = undefined), false);
      const u = max(0.1, min(s.w.length - 1.1, s.u)),
        [x, z] = upon(s.w, u),
        f = this.#begin(s.m, x + X, z + Z, true);
      this.aloft(s.m, f, s.w, u);
      f.on.to = to.u;
      return false;
    });
  }
}

// What is left lying after a fight, besides the dead (fallen.js): blood on the ground, arms, legs and heads that were struck off, and weapons nobody holds any
// more. In a city people live there, so it does not stay: once the dead are off the street, somebody from a house nearby comes out with a bucket and a broom,
// throws the water over it and sweeps it into the gutter. Arms, legs and heads are carried after the one they belong to; weapons go to the armoury. In a village
// and on the road whoever passes by picks up what is of use and keeps it, and the blood is left to the rain.
// Those who come are seen doing it (base/errands.js); what nobody watches has been done by the time one looks again.
// Kept in the save: the patches of blood. What lies about is not, nor who was on their way.
import { Mason } from 'base/blocks.js';
import { bucket } from 'base/goods.js';
import { THINGS } from 'base/held.js';
import { Flung, Splash } from 'base/splash.js';
import { Stains } from 'base/stains.js';
import { hash } from 'base/random.js';
import { TOSS } from 'base/uses.js';
import { heldAt } from 'base/heaves.js';

const AWAY = 90,
  QUIET = 0.02, // days after it was shed that anybody comes out of doors
  LATER = 0.2, // where nobody was looking, it has been done by then
  WASHERS = 2, // at once, in one place
  GATHER = 4,
  WATER = [0.13, 0.15, 0.16],
  SWEEPS = 2.6, // seconds in one spot
  { hypot, sin, cos, min, max, atan2 } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z);

export class Clearing {
  constructor(g) {
    this.g = g;
    this.t = 0;
    this.last = null;
    const { stage } = g;
    this.stains = stage.stains = new Stains(stage, { up: (x, z) => g.fallen.up(x, z) });
    this.water = []; // what flies and splashes just now
    this.smears = new Map(); // by who is being dragged: where the last mark was, and how far they have come
  }
  save() {
    return this.stains.save();
  }
  load(l) {
    this.stains.load(l);
    this.smears.clear();
    this.last = null;
  }
  // Somebody has died there.
  bled(l) {
    const a = 6.283 * hash(l.how.id % 65521, 1, 2440);
    this.stains.add(l.x + 0.25 * cos(a), l.z + 0.25 * sin(a), 0.42 + 0.3 * hash(l.how.id % 65521, 2, 2440));
  }
  update(dt, playing = true) {
    const { g } = this,
      now = g.date(),
      slept = this.last !== null && now - this.last > 0.06;
    this.last = now;
    this.stains.update(dt, now, (g.stage.rain = g.air?.rain ?? 0));
    this.#flies(dt);
    if ((this.t -= dt) > 0 && !slept) return;
    this.t = 0.4;
    for (const [p, kind] of g.fallen.parts()) {
      this.#smears(p);
      this.#gather(p, kind, now, slept, playing);
      if (kind === 'city') this.#washed(p, now, slept, playing);
    }
  }
  // Whoever is dragged over the ground soon after leaves a trail, for a few metres.
  #smears(p) {
    for (const { l, leg, lifts } of p.people.errands.teams) {
      if (leg !== 'drags' || lifts || (l.age ?? 0) > 0.25) continue;
      const m = this.smears.get(l) ?? { x: l.x, z: l.z, n: 0 };
      this.smears.set(l, m);
      if (m.n > 9 || D(m, l) < 0.55 + 0.12 * m.n) continue;
      Object.assign(m, { x: l.x, z: l.z, n: m.n + 1 });
      const q = this.stains.add(l.x, l.z, 0.24 - 0.016 * m.n);
      q.k = min(q.k, 0.95 - 0.06 * m.n);
    }
    for (const l of this.smears.keys()) if (!l.held) this.smears.delete(l);
  }

  // ---------------------------------------------------------------- washing the street
  #washed(p, now, slept, playing) {
    const { eye, fallen } = this.g,
      { people, at } = p,
      due = this.stains.list.filter(q => q.k > 0.12 && !q.wash && now - q.day > QUIET && hypot(q.x - at.x, q.z - at.z) < 700 && p.rampart.within(q.x - at.x, q.z - at.z, 0)); // prettier-ignore
    if (!due.length) return;
    let busy = 0;
    for (const t of people.errands.trips.values()) if (t.washes && t.leg !== 'home') busy++;
    for (const q of due) {
      if (slept || D(q, eye) > AWAY) {
        if (now - q.day > LATER) q.k = 0;
        continue;
      }
      if (!playing || busy >= WASHERS || (q.asked ?? 0) > now) continue;
      q.asked = now + 0.004;
      if (people.lying.some(l => D(l, q) < 2.5) || this.#fights(people, q)) continue;
      const who = fallen.able(p, q, 90, 'city').filter(o => o.p.job !== 'guard' && o.p.job !== 'faithful'); // prettier-ignore
      if (who.slice(0, 3).some(o => this.#wash(p, o, q, due))) busy++;
    }
  }
  #fights({ fray }, q) {
    for (const f of fray.values()) if (f.mode !== 'back' && D(f, q) < 40) return true;
    return false;
  }
  // o fetches a bucket and a broom from the nearest door, and does all that lies close together while they are at it.
  #wash(p, o, first, due) {
    const { at, people } = p,
      { stains } = this,
      all = due.filter(q => !q.wash && D(q, first) < 6).sort((a, b) => D(a, first) - D(b, first)).slice(0, 5), // prettier-ignore
      door = p.doors?.reduce(
        (s, d) => {
          if (d.aloft) return s;
          const x = at.x + d.x,
            z = at.z + d.z,
            l = hypot(x - first.x, z - first.z);
          return l < s.l ? { l, x, z } : s;
        },
        { l: 60, x: o.x, z: o.z },
      ),
      id = `clearing ${o.id}`,
      { homes } = this.g.edge,
      drop = () => homes.drop(id),
      carries = { act: 'cleaner' },
      steps = [{ to: door, near: 0.5, does: { act: 'interact' }, secs: 2.2 }];
    all.forEach((q, i) => {
      let wet = 0;
      const n = Math.round(2 + 2 * q.r),
        a = 6.283 * hash(o.id % 65521, i, 2441),
        r = 0.55 * q.r + 0.75; // they stand beside it, not in it
      steps.push({
        to: q,
        near: q.r + 0.75,
        with: carries,
        does: { act: 'swill', time: 0 },
        secs: TOSS + 0.9,
        // the broom lies there meanwhile
        begins: t => this.#puts(id, t, 'broom'),
        every: (t, dt) => {
          if (!dt || wet) return;
          t.does = { act: 'swill', time: t.t };
          if (t.t < TOSS) return;
          wet = 1;
          this.#throw(t, q);
        },
      });
      for (let j = 0; j < n; j++) {
        const b = a + (j * 6.283) / n;
        steps.push({
          to: { x: q.x + cos(b) * r, z: q.z + sin(b) * r },
          face: q,
          pace: 0.7,
          with: { act: 'sweep' },
          does: { act: 'sweep' },
          secs: SWEEPS,
          begins: t => j || this.#puts(id, t, 'bucket'),
          every: (t, dt) => dt && stains.wash(q, (dt * 0.75) / (n * SWEEPS), 0.8),
          ends: () => {
            if (j < n - 1) return;
            q.k = 0;
            drop();
          },
        });
      }
    });
    steps.push({ to: door, near: 0.5, with: carries, does: { act: 'interact' }, secs: 1.6 });
    const free = () => {
        drop();
        for (const q of all) if (q.k > 0) q.wash = undefined;
      },
      t = people.errands.send(o, steps, { done: free, left: free });
    if (!t) return false;
    t.washes = true;
    for (const q of all) q.wash = o.id;
    return true;
  }
  // What they have put down beside them for now.
  #puts(id, t, what) {
    const b = new Mason(0.5),
      x = t.x + cos(t.yaw) * 0.65,
      z = t.z - sin(t.yaw) * 0.65,
      { edge, fallen } = this.g;
    if (what === 'bucket') bucket(b);
    else
      b.bend(
        ([u, v, w]) => [u + 0.05, 0.05 + w, -v],
        b => THINGS.broom.build(b),
      ); // lying down
    edge.homes.thing(id, { x, y: fallen.up(x, z), z, yaw: t.yaw }, b, { reach: 1 });
  }
  #throw(t, q) {
    const { g, water } = this,
      { stage } = g,
      f = water.find(f => !f.due && !f.hit.mesh.visible) ?? { way: new Flung(stage, WATER), hit: new Splash(stage, WATER), due: 0 }; // prettier-ignore
    if (!water.includes(f)) water.push(f);
    const fx = -sin(t.yaw),
      fz = -cos(t.yaw),
      y = g.fallen.up(t.x, t.z);
    f.q = q;
    f.at = [q.x, g.fallen.up(q.x, q.z) + 0.02, q.z];
    f.due = f.way.at([t.x + fx * 0.6, y + 0.8, t.z + fz * 0.6], f.at);
  }
  #flies(dt) {
    const { g, stains } = this,
      { eye } = g;
    for (const f of this.water) {
      f.way.update(dt);
      f.hit.update(dt);
      if (!(f.due > 0) || (f.due -= dt) > 0) continue;
      f.due = 0;
      f.hit.at(...f.at, 0.6);
      stains.wash(f.q, 0.25, 1);
      const dx = f.at[0] - eye.x,
        dz = f.at[2] - eye.z,
        d = hypot(dx, dz);
      g.sound?.slap(0.5 / (1 + (d / 5) ** 2), (0.7 * (dx * cos(eye.yaw) - dz * sin(eye.yaw))) / (d || 1));
    }
  }

  // ---------------------------------------------------------------- picking up what lies about
  #gather(p, kind, now, slept, playing) {
    const { people } = p,
      { list } = people.pieces,
      { eye, fallen } = this.g;
    if (!list.length) return;
    const due = list.filter(o => {
      o.since ??= now;
      return !o.held && !o.fetched && o.still > 0.4 && now - o.since > QUIET;
    });
    if (!due.length) return;
    let busy = 0;
    for (const t of people.errands.trips.values()) if (t.gathers && t.leg !== 'home') busy++;
    for (const o of due) {
      const age = now - o.since;
      if (slept || D(o, eye) > AWAY) {
        if (age > (kind === 'city' || kind === 'village' ? LATER : 3 * LATER)) people.pieces.take(o);
        continue;
      }
      if (!playing || busy >= GATHER || (o.asked ?? 0) > now || o.fetched) continue;
      o.asked = now + 0.005;
      if (this.#fights(people, o)) continue;
      // the dead first, and with them what is theirs
      const who = fallen.able(p, o, kind === 'city' ? 90 : 60);
      if (who.slice(0, 3).some(m => this.#fetch(p, kind, m, o, due))) busy++;
    }
  }
  #fetch(p, kind, m, o, due) {
    const { people } = p,
      { pieces } = people,
      // as many weapons as one can hold in a bundle; of the rest one at a time
      all = due.filter(q => !q.fetched && !q.thing === !o.thing && D(q, o) < 9).sort((a, b) => D(a, o) - D(b, o)).slice(0, o.thing ? 3 : 1), // prettier-ignore
      what = o.thing ? 'weapon' : (/^(arm|leg)/.exec(o.kind)?.[0] ?? 'head'),
      load = { what, low: /low$/.test(o.kind) },
      has = [],
      every = t => {
        if (!has.length) return;
        const { at, q } = heldAt({ id: m.id, tall: m.tall, bears: load, x: t.x, y: people.land.up(t.x, t.z), z: t.z, yaw: t.yaw }); // prettier-ignore
        has.forEach((o, i) => pieces.hold(o, [at[0] + 0.03 * i, at[1] + 0.035 * i, at[2] - 0.03 * i], q));
      },
      to = this.#takenTo(p, kind, o, m);
    if (!to) return false;
    const steps = all.map((q, i) => ({
      to: q,
      near: 0.45,
      ...(i && { with: { bears: load } }),
      does: { act: 'pick-up', ...(i && { bears: load }) },
      secs: 1.9,
      every: (t, dt) => {
        if (dt && t.t > 0.95 && !has.includes(q) && pieces.list.includes(q)) {
          has.push(q);
          t.does = { act: 'pick-up', bears: load };
        }
        every(t);
      },
    }));
    steps.push({
      to,
      near: 0.6,
      with: { bears: load },
      does: { act: 'interact', bears: load },
      secs: 1.4,
      every,
      ends: () => {
        for (const q of has) pieces.take(q);
        has.length = 0;
      },
    });
    const free = () => {
        for (const q of all) q.fetched = undefined;
        for (const q of has) pieces.letGo(q);
        has.length = 0;
      },
      t = people.errands.send(m, steps, { left: free });
    if (!t) return false;
    t.gathers = true;
    for (const q of all) q.fetched = m.id;
    return true;
  }
  // Arms, legs and heads to where the rest of them is buried; weapons in a city to the armoury, elsewhere home with whoever found them.
  #takenTo(p, kind, o, m) {
    if (!o.thing) return this.g.fallen.rest(p, kind, o);
    if (kind === 'city') {
      const A = p.site.place('armoury');
      if (A) {
        const [x, z] = p.site.from(A, 0, A.deep / 2 + 1);
        return { x: p.at.x + x, z: p.at.z + z };
      }
    }
    return { x: m.x, z: m.z };
  }
}

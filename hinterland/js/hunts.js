// Somebody else's hunt, from the first look at the herd to the knife: a hunter of the wood on foot, with a spear, after a deer that is faster. Nothing is
// played back. The deer are those of beasts.js and tire as they do for the traveller, the hunter's own breath is the one in base/breath.js, and when the
// deer is out of sight there are only its tracks to go by, and finding them takes a moment.
//
//   const h = g.hunts.start({ seed, kind })   goes there, at a good hour, and begins. Which hunter and which herd follow from the seed
//   g.hunts.on                            the same h, or null: { hunter: { x, y, z, yaw, v }, deer: the same, phase, says, tired: 0..1, secs, done, got, name }
//   g.hunts.stop()
//
// phase: 'creep' towards the herd, 'run' with one in sight, 'track' from mark to mark, 'spent' when it can run no more, 'struck', and at the end `done`, or 'lost'.
import { GEAR } from 'base/crowd.js';
import { fresh, run, tired } from 'base/breath.js';
import { hash } from 'base/random.js';
import { squares } from './deer.js';
import { loneNear } from './lone.js';
import { sample, water } from './map.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  SIGHT = 62, // how far one sees a deer between the trees
  LONG = 480; // seconds until it is given up
let all = null;
// Herds, and the hut of a hunter within an hour's walk, if there is one: [{ x, z, o }].
const places = () =>
  (all ??= squares(-20, -6, 20, 36).list.flatMap(q => {
    const o = q.hunters && loneNear(q.x, q.z, 900).find(o => o.kind === 'hunt');
    return q.room > 3 ? [{ x: q.x, z: q.z, o: o || null }] : [];
  }));

export class Hunts {
  on = null;
  constructor(g) {
    this.g = g;
  }
  // kind: 'run', one hunter who wears it down; 'net' or 'cliff', several who drive a herd (drives.js).
  start({ seed = 1, kind = 'run' } = {}) {
    this.stop();
    const l = places(),
      n = l.length;
    for (let k = 0; k < n; k++) {
      const at = l[(Math.floor(hash(seed, 1, 2301) * n) + k) % n];
      if (kind === 'cliff' ? !this.g.drives.cliff(at) : !at.o) continue;
      const h = this.#begin(at, seed, kind);
      if (h) return h;
    }
    return null;
  }
  #begin(at, seed, kind) {
    const { g } = this,
      { st, woods, edge, quarry, drives } = g,
      { beasts } = woods,
      part = g.date() % 1;
    // the middle of the morning: light under the trees, and getting warm
    Object.assign(st, { x: at.x, z: at.z }); // first there, or all is made ready once more where one was before, a city perhaps
    if (part < 0.12 || part > 0.32) g.pass((1.18 - part) % 1);
    g.visit({ x: at.x, z: at.z, yaw: 0, pitch: 0 });
    drives.end();
    quarry.clear();
    beasts.herds.clear();
    beasts.pack = null;
    beasts.packIn = 1e9;
    beasts.ci = NaN;
    beasts.update(0, { x: at.x, z: at.z + 180 }, 0);
    let herd = null;
    for (const h of beasts.herds.values()) if (!herd || D(h, at) < D(herd, at)) herd = h;
    if (!herd) return null;
    const p = (at.o && edge.loners.who({ o: at.o }, 0, g.date())) ?? this.#somebody(seed);
    if (kind !== 'run') {
      this.on = drives.begin({ herd, p, seed, kind, watched: true });
      if (this.on) Object.assign(st, { x: this.on.hunter.x, z: this.on.hunter.z });
      return this.on;
    }
    const from = this.#beside(herd, seed),
      lead = herd.list.find(b => !b.hid);
    this.on = {
      p,
      name: p.name,
      hunter: { ...from, y: sample(from.x, from.z), yaw: Math.atan2(from.x - lead.x, from.z - lead.z), v: 0 },
      deer: lead,
      herd,
      phase: 'creep',
      says: `${p.name} has found the herd, and comes up against the wind. Nobody outruns a deer. That is not the plan.`,
      breath: fresh('person', { stout: 1.12 }),
      after: null,
      secs: 0,
      ran: 0,
      find: 0,
      lost: 0,
      slow: 0,
      aside: 0,
      tired: 0,
      done: false,
      got: false,
    };
    Object.assign(st, { x: from.x, z: from.z });
    return this.on;
  }
  stop() {
    if (!this.on) return;
    this.on = null;
    this.g.drives.end();
    this.g.woods.beasts.packIn = 120;
    this.g.quarry.clear();
  }
  #somebody(seed) {
    return { id: 9000 + seed, name: 'Orrin', folk: 'alone', job: 'hunter', home: null, health: 1, bold: 0.5, born: -31, grudge: {}, parents: [], dye: 9, seat: null }; // prettier-ignore
  }
  // Dry ground some way off that is not inside a tree.
  #beside(h, seed) {
    for (let k = 0; k < 40; k++) {
      const a = 6.283 * hash(seed, k, 2302),
        r = 66 - k * 0.6,
        x = h.x + Math.sin(a) * r,
        z = h.z + Math.cos(a) * r;
      if (water(x, z) < sample(x, z) - 0.2 && !this.g.solid(x, z, 1.2)) return { x, z };
    }
    return { x: h.x + 60, z: h.z };
  }
  // Loners.js asks who else is about.
  show(add, world) {
    const h = this.on;
    if (!h || h.drive) return;
    const { x, z, yaw } = h.hunter;
    add(world, h.p, { x, z, yaw, gear: GEAR.spear, doing: 'hunter', exact: true, act: h.hunter.v > 0.3 ? undefined : h.act, ...(h.fray && { fray: 'fight', blow: h.blow }) }); // prettier-ignore
  }
  #say(what, says, hold = 0) {
    const h = this.on;
    if (h.told === what || h.secs < (h.hold ?? 0)) return;
    h.told = what;
    h.says = says;
    h.hold = h.secs + hold;
  }
  update(dt) {
    const h = this.on;
    if (!h || h.done || h.drive) return;
    const { g } = this,
      { beasts } = g.woods,
      { trail } = beasts,
      me = h.hunter;
    dt = Math.min(dt, 0.1);
    h.secs += dt;
    h.act = undefined;
    if (h.phase === 'struck') return this.#after(dt);
    // whoever of them can be seen; one it is already after sooner than others, and the most tired of all soonest
    let seen = null;
    for (const q of beasts.herds.values())
      for (const b of q.list) {
        // calves are left alone
        if (b.hid || b.role === 'calf') continue;
        const d = D(b, me);
        if (d > (b.lie > 0.5 ? 13 : SIGHT)) continue;
        const e = d * (b === h.deer ? 0.55 : 1) * (1 - 0.6 * tired(b.breath));
        if (!seen || e < seen.e) seen = { b, e, d };
      }
    let to = null,
      want = 0;
    if (h.phase === 'creep') {
      to = seen?.b ?? h.deer;
      h.deer = to;
      want = D(to, me) > 34 ? 1.7 : 1.05;
      if (beasts.time - (h.herd.ran ?? -1e9) < 1) {
        h.phase = 'run';
        this.#say('off', 'They are off. In a few breaths they are out of reach, as they always are.', 5);
      }
    } else if (seen) {
      h.deer = to = seen.b;
      h.after = to.id;
      h.lost = 0;
      h.phase = to.breath.down ? 'spent' : 'run';
      want = seen.d < 9 ? 7.6 : 6.4;
      h.mark = null;
      h.last = { x: to.x, z: to.z };
    } else {
      h.phase = 'track';
      h.lost += dt;
      if (h.find > 0) h.find -= dt;
      else if (!h.mark || D(h.mark, me) < 2.2) {
        const r = trail.read(me.x, me.z, 12 + h.lost * 0.6, beasts.time, h.after),
          next = r && trail.ahead(r.mark, 16).at(-1);
        if (next && next !== h.mark) {
          // now and then they are hard to find; then it goes down on one knee
          if (hash(next.n, 3, 2303) < 0.16 && h.lost > 2) h.find = 1.6 + 2.2 * hash(next.n, 4, 2303);
          h.after = r.id;
          h.mark = next;
          h.sign = r;
        } else if (r)
          h.mark = { x: r.mark.x - Math.sin(r.mark.yaw) * 12, z: r.mark.z - Math.cos(r.mark.yaw) * 12, n: r.mark.n }; // prettier-ignore
        else if (h.last && D(h.last, me) > 3) h.mark = h.last;
        else h.find = 1;
      }
      to = h.mark;
      want = h.find > 0 ? 0 : 6;
      if (!want) h.act = 'kneel';
    }
    h.tired = tired(h.deer.breath);
    this.#captions(h);
    if (h.secs > LONG || h.lost > 60) {
      Object.assign(h, { phase: 'lost', done: true, says: `The tracks are gone. ${h.name} stands a while, and turns for home. That is how most of these days end.` }); // prettier-ignore
      return;
    }
    if (to) {
      const d = D(to, me);
      if (seen && h.phase !== 'creep' && d < 2.3) return this.#strike(h);
      if (seen && d < 1.9) want = 0;
      this.#go(h, to, want, dt);
    }
  }
  #captions(h) {
    const t = h.tired;
    if (h.phase === 'creep') return;
    if (h.phase === 'spent') return this.#say('spent', 'It has stopped. It cannot run any more. It only looks at who is coming.', 4); // prettier-ignore
    if (h.phase === 'track' && h.find > 0) return this.#say('kneel' + h.mark?.n, h.sign?.tired > 0.5 ? 'Short steps, and earth thrown about. It is failing.' : 'Out of sight. But the ground is soft, and it runs where it always runs.', 4); // prettier-ignore
    if (h.phase === 'track' && h.lost > 3) return this.#say('track', `${h.name} runs from track to track. The deer must not get its breath back.`, 5); // prettier-ignore
    if (t > 0.7) this.#say('worn', 'Its head is low, and it lets the hunter come nearer each time before it goes.', 6);
    else if (t > 0.4) this.#say('hot', 'It cannot sweat, and it cannot pant while it gallops. The hunter can do both, all day.', 6);
    else if (h.phase === 'run' && h.told === 'track') this.#say('again', 'There. It had only just stopped. Up, and off again.', 4); // prettier-ignore
  }
  #go(h, to, want, dt) {
    const me = h.hunter,
      { trunks, warm } = this.g.woods.beasts.land,
      v = run(h.breath, dt, want, { warm: warm(), wet: water(me.x, me.z) > sample(me.x, me.z) + 0.3 });
    let way = Math.atan2(me.x - to.x, me.z - to.z),
      turn = 0;
    if (want) {
      const near = trunks(me.x - Math.sin(way) * 2.4, me.z - Math.cos(way) * 2.4, 3);
      for (const o of near) {
        const w = wrap(Math.atan2(me.x - o.x, me.z - o.z) - way);
        if (Math.abs(w) < 1.1) turn -= Math.sign(w || 1) * (1.1 - Math.abs(w));
      }
      way += Math.max(-1.2, Math.min(1.2, turn));
      if (h.aside > 0) {
        h.aside -= dt;
        way += 1.9;
      }
      // not through deep water, nor up a wall
      for (let k = 0; k < 8 && !this.#open(me, way); k++) way += (k % 2 ? 1 : -1) * 0.45 * (k + 1);
    }
    me.yaw += wrap(way - me.yaw) * (1 - Math.exp(-dt * 6));
    me.v += (v - me.v) * (1 - Math.exp(-dt * (v > me.v ? 2.5 : 5)));
    const was = { x: me.x, z: me.z };
    me.x -= Math.sin(me.yaw) * me.v * dt;
    me.z -= Math.cos(me.yaw) * me.v * dt;
    for (const o of trunks(me.x, me.z, 1.2)) {
      const c = D(o, me) || 1,
        r = 0.75;
      if (c < r) {
        me.x = o.x + ((me.x - o.x) / c) * r;
        me.z = o.z + ((me.z - o.z) / c) * r;
      }
    }
    me.y = sample(me.x, me.z);
    h.ran += D(was, me);
    h.slow = want > 2 && D(was, me) < dt * 1.2 ? h.slow + dt : 0;
    if (h.slow > 0.8) [h.slow, h.aside] = [0, 0.9];
  }
  #open(me, way) {
    const x = me.x - Math.sin(way) * 3,
      z = me.z - Math.cos(way) * 3,
      y = sample(x, z);
    return water(x, z) < y + 1 && Math.abs(y - sample(me.x, me.z)) < 3.4;
  }
  #strike(h) {
    const me = h.hunter;
    me.v = 0;
    me.yaw = Math.atan2(me.x - h.deer.x, me.z - h.deer.z);
    Object.assign(h, { phase: 'struck', fray: true, blow: { name: 'spear-thrust', lands: 0.45 }, since: 0 });
    h.says = 'One thrust, and it is quick.';
  }
  #after(dt) {
    const h = this.on,
      { beasts } = this.g.woods;
    h.since += dt;
    if (h.since > 0.45 && !h.got) {
      h.got = true;
      h.tired = 1;
      beasts.kill(h.deer);
    }
    if (h.since > 2.2) h.fray = false;
    if (h.since > 3) {
      h.act = h.since < 14 ? 'fixing-kneeling' : 'idle-subtle';
      if (h.since > 5)
        h.says = `${h.name} ran ${(h.ran / 1000).toFixed(1).replace('.0', '')} km for it. There is meat for a week, and the walk home still to come.`;
    }
    if (h.since > 18) h.done = true;
  }
}

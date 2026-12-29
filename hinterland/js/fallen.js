// Whoever has died where somebody could see it, wherever that was. They stay where they fell (base/laid.js draws them), and then it depends on who they were
// and who is left. In a city their own people come once it is quiet, one or two of them, and drag or carry them out through the gate, to where that city buries
// those it has no other place for; in a village to the churchyard; on the road whoever was with them digs a hole beside it. Where nobody comes, somebody
// passing by takes what was worth having, the crows have the rest, and in two weeks there are bones in rags, which go as bones go (base/wear.js).
// Those who come are seen doing it. What nobody watches has been done by the time one looks again.
// Kept in the save: { lying: { name of the part of the country: [..] }, graves, grounds }, never more than MOST of the first and GRAVES of the second.
import { Mason } from 'base/blocks.js';
import { GEAR, WEAR } from 'base/crowd.js';
import { grave, skeleton } from 'base/graves.js';
import { put } from 'base/goods.js';
import { joints, luck, read, written } from 'base/laid.js';
import { hash } from 'base/random.js';
import { wear } from 'base/wear.js';
import { YEAR } from 'base/world.js';
import { digs } from './fields.js';
import { churchyards } from './lone.js';
import { sample } from './map.js';
import { road } from './outskirts.js';

const MOST = 200,
  GRAVES = 60,
  PLOTS = 48,
  ACROSS = 8,
  SEEN = 170,
  QUIET = 0.03, // days until anybody dares to come: a minute
  LATER = 0.3, // where nobody was looking, it has been done by then
  AWAY = 90, // metres: further off than that, nobody is looking
  BONES = 12, // days
  CELL = 40,
  AT_ONCE = 3, // so many are fetched at the same time
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  ago = d => (d < 1 ? 'today' : d < 2 ? 'yesterday' : d < 0.7 * YEAR ? `${Math.floor(d)} days ago` : d < 1.5 * YEAR ? 'a year ago' : `${Math.round(d / YEAR)} years ago`); // prettier-ignore

// Where plot n of a burying ground is, from the middle of its front.
export const plotAt = n => ({
  x: ((n % ACROSS) - (ACROSS - 1) / 2) * 1.55 + 0.3 * (hash(n, 1, 2420) - 0.5),
  z: Math.floor(n / ACROSS) * 2.75 - 6.9 + 0.35 * (hash(n, 2, 2420) - 0.5),
  yaw: 0.16 * (hash(n, 3, 2420) - 0.5),
});
// Does anybody ever come for them? kind: 'city', 'village', 'road' or 'wild'. In a city and a village always; for a robber or somebody nobody knew, often not.
export const missed = (kind, l) =>
  kind === 'city' ||
  kind === 'village' ||
  luck(l, 1) < (l.who?.folk === 'gang' || kind === 'wild' ? 0.4 : 0.7);
// What is still on somebody after whoever passed by has been there.
export function robbed(how) {
  how.gear = GEAR.none;
  const w = Math.max(0, how.wear ?? 0);
  how.wear = w & ~(WEAR.helmet | WEAR.plates | WEAR.shield);
  how.bare = true;
}

export class Fallen {
  constructor(g) {
    this.g = g;
    this.t = 0;
    this.last = null;
    this.drawn = new Map(); // what is drawn, and how it stood then
    this.clear();
  }
  // Parts of the country, and what they are for this.
  *parts() {
    const { g } = this;
    for (const p of g.peopled)
      if (p !== g.arena && p.people.laid)
        yield [p, g.cities.includes(p) ? 'city' : p.villages ? 'village' : p === g.roads ? 'road' : 'wild'];
  }
  clear() {
    for (const id of this.drawn.keys()) this.g.edge.homes.drop(id);
    this.drawn.clear();
    this.graves = [];
    this.grounds = {};
    this.last = null;
    this.fresh = null;
    if (this.g.peopled)
      for (const [p] of this.parts()) {
        p.people.laid.clear();
        p.people.lying.length = 0;
      }
  }
  save() {
    const lying = {};
    for (const [p] of this.parts())
      if (p.people.lying.length)
        lying[this.#name(p)] = p.people.lying.map(l => ({
          ...written(l),
          ...(l.left && { left: 1 }),
          ...(l.put && { put: +l.put.toFixed(3) }),
          ...(l.bones && l.j && { j: l.j }),
        }));
    return { lying, graves: this.graves, grounds: this.grounds };
  }
  load(o) {
    this.clear();
    if (!o) return;
    this.graves = o.graves ?? [];
    this.grounds = o.grounds ?? {};
    for (const [p] of this.parts())
      for (const e of o.lying?.[this.#name(p)] ?? [])
        p.people.lying.push(Object.assign(read(e), { left: e.left, put: e.put, j: e.j, known: true }));
  }
  #name(p) {
    return p.name ?? `part ${this.g.peopled.indexOf(p)}`;
  }

  // Whether a city buries its dead there: nothing grows wild on it, and nobody leaves things lying about.
  holds(x, z) {
    for (const k in this.grounds) {
      const G = this.grounds[k];
      if (!G.none && Math.hypot(G.x - x, G.z - z) < 11) return true;
    }
    return false;
  }
  // How many of those who died round o have not been buried (fields.js: they are not in its graves yet).
  unburied(o, r) {
    let n = 0;
    for (const [p] of this.parts()) for (const l of p.people.lying) if (D(l, o) < r) n++;
    return n;
  }

  update(dt, playing = true) {
    if ((this.t -= dt) > 0) return;
    this.t = 0.5;
    const { g } = this,
      now = g.date(),
      slept = this.last !== null && now - this.last > 0.06;
    this.last = now;
    this.fresh = null;
    let all = 0;
    for (const [p, kind] of this.parts()) {
      const { people } = p;
      all += people.lying.length;
      if (slept) people.laid.clear(); // whoever was at it has long been done
      for (const l of [...people.lying]) this.#one(p, kind, l, now, slept, playing);
      // the city has grown over them: nobody is moved, and the next ones lie outside again
      const G = this.grounds[this.#name(p)];
      if (kind === 'city' && G && !G.none && p.rampart?.within(G.x - p.at.x, G.z - p.at.z, 6)) {
        delete this.grounds[this.#name(p)];
        for (const l of people.lying) l.plot = undefined;
      }
    }
    if (all > MOST) this.#fewer(all - MOST);
    this.#draw(now);
  }
  #one(p, kind, l, now, slept, playing) {
    const { people } = p,
      { eye } = this.g;
    if (!l.known) {
      const q = l.how.p,
        w = l.how.world;
      l.known = true;
      l.since = now;
      l.who = { name: q.name, folk: q.folk, job: q.job };
      this.g.clearing?.bled(l);
      l.kin = [q.partner, ...(q.parents ?? []), ...(w?.s.people ? Object.values(w.s.people).filter(o => o.parents?.includes(q.id)).map(o => o.id) : [])].filter(Boolean); // prettier-ignore
    }
    const was = l.age ?? 0,
      age = (l.age = now - l.since),
      d = D(l, eye),
      watched = d < AWAY && !slept;
    if (l.row !== undefined && Math.floor(age * 2) !== Math.floor(was * 2)) people.laid.again(l);
    if (!l.bones && age > BONES && !l.held) {
      l.bones = true;
      l.j ??= l.pose && joints(l.pose, l.how.tall);
    }
    if (l.bones && wear('bone', age).gone) return this.#gone(p, l);
    if (kind !== 'city' && age > 0.04 && age < 5 && d < 320 && !l.held && (!this.fresh || d < D(this.fresh, eye))) this.fresh = l; // prettier-ignore
    if (l.held || l.bones) return;
    // laid down where they are to be buried: the hole has to be dug first
    if (l.put) {
      if (now - l.put > 0.08 && (!watched || !this.looks(l))) this.#buried(p, kind, l, now);
      return;
    }
    if (l.left) {
      // somebody passes by
      if (!l.how.bare && age > 0.25 + luck(l, 3) && !watched) {
        robbed(l.how);
        people.laid.again(l);
      }
      return;
    }
    if (age < QUIET) return;
    if (!missed(kind, l)) return void (l.left = 1);
    if (!watched) {
      if (age > (kind === 'road' || kind === 'wild' ? 2.5 : 1) * LATER) this.#buried(p, kind, l, now);
      return;
    }
    if (playing) this.#fetched(p, kind, l, now);
  }
  // Where what is left of somebody goes who is not lying there any more, or not all of them: with the others who are buried from there.
  rest(p, kind, at) {
    const G = kind === 'city' ? this.#ground(p) : null;
    if (kind === 'city') return G && this.#in(G, 0, -8.5);
    return this.#place(p, kind, { ...at, how: { id: 7 }, since: this.g.date() });
  }
  // Is it in the picture just now?
  looks({ x, z }) {
    const { eye } = this.g,
      a = Math.atan2(eye.x - x, eye.z - z) - eye.yaw;
    return D({ x, z }, eye) < 45 && Math.cos(a) > 0.3;
  }
  // Those of a part of the country who could go and see to something at `at`, the nearest first. far: metres; folk: of whom, if it matters.
  able(p, at, far, folk) {
    const { people } = p,
      { errands, fray, land } = people;
    if ((p.alert ?? 0) > 0 || people.hunted) return [];
    return people.list
      .filter(o => {
        if (o.dead || o.down || o.piece || !o.p || !o.world?.age || (folk && o.p.folk !== folk)) return false;
        const a = o.world.age(o.p);
        return (
          a > 16 && a < 66 && D(o, at) < far && !(o.lost?.length || people.wounds.now(o.p)) &&
          !fray.has(o.id) && !errands.has(o.id) && !o.hauls && !o.rig && !o.march && !o.rides && !o.plays && !o.sit && !o.seat &&
          Math.abs((o.y ?? 0) - land.up(at.x, at.z)) < 6 && !o.world.friend?.(o.p)
        ); // prettier-ignore
      })
      .sort((a, b) => D(a, at) - D(b, at));
  }
  // Somebody who can do it, and wants to: their own family first, then whoever is nearest. Two of them if a second one is near; then they can carry them.
  #fetched(p, kind, l, now) {
    const { laid, errands } = p.people;
    if (!l.pose || errands.teams.length >= AT_ONCE || (l.asked ?? 0) > now) return;
    l.asked = now + 0.004;
    const own = o => (l.kin?.includes(o.p.id) ? 0 : l.who?.job === 'guard' && o.p.job === 'guard' ? 1 : 2),
      all = this.able(p, l, kind === 'city' ? 110 : 70, l.who?.folk).sort((a, b) => own(a) - own(b) || D(a, l) - D(b, l)); // prettier-ignore
    if (!all.length) return;
    const to = this.#place(p, kind, l);
    if (!to) return void (l.left = 1);
    const then = {
        done: l => (l.put = this.g.date()),
        left: l => (l.asked = this.g.date() + QUIET), // not at once again
      },
      // one's own are not dragged by a leg if there is anybody to help; a robber may be
      near = luck(l, 6) < (own(all[0]) < 2 ? 0.9 : l.who?.folk === 'gang' ? 0.3 : 0.6) ? 45 : 0;
    for (const o of all.slice(0, 3)) {
      const too = all.find(q => q !== o && D(q, l) < near);
      if ((too && laid.fetch([o, too], l, to, then)) || laid.fetch(o, l, to, then)) return;
    }
    // no way through: somebody else next time, or somewhere else
    l.tries = (l.tries ?? 0) + 1;
    l.asked = now + 0.01 * l.tries;
    l.spot = null;
  }
  // Where they are taken: { x, z }.
  #place(p, kind, l) {
    if (kind === 'city') {
      const G = this.#ground(p);
      if (!G) return null;
      // where a stump or a rock is, nobody digs
      const stands = n => {
        const q = plotAt(n % PLOTS),
          w = this.#in(G, q.x, q.z);
        return this.g.stage?.inWay?.(w.x, w.z, 1).length > 0;
      };
      if (l.plot === undefined) {
        for (let i = 0; i < PLOTS && stands(G.n); i++) G.n++;
        l.plot = G.n++;
      }
      const q = plotAt(l.plot % PLOTS);
      return this.#in(G, q.x + 0.75, q.z);
    }
    const yard = churchyards().filter(o => D(o, l) < 260).sort((a, b) => D(a, l) - D(b, l))[0]; // prettier-ignore
    if (yard && kind === 'village') return { x: yard.x - Math.sin(yard.yaw) * 16, z: yard.z - Math.cos(yard.yaw) * 16, yard: true }; // prettier-ignore
    const f = this.#field(l);
    if (f) return { x: f.x, z: f.z };
    if (l.spot) return l.spot;
    // beside the road; from a village without a churchyard to its edge
    const home = kind === 'village';
    for (let i = 0; i < (home ? 160 : 60); i++) {
      const a = 6.283 * luck(l, 20 + i + 7 * (l.tries ?? 0)),
        r = home ? 14 + 0.5 * i : 6 + 0.6 * i,
        x = l.x + Math.cos(a) * r,
        z = l.z + Math.sin(a) * r;
      if (digs(x, z, 1.6, i % 60 < 30 ? 0.3 : 1, home) && !this.graves.some(o => D(o, { x, z }) < 2.6)) return (l.spot = { x, z }); // prettier-ignore
    }
    return null;
  }
  // The graves of a fight that people have put there already, or are about to (fields.js).
  #field(l) {
    return this.g.fields.s.list.find(o => D(o, l) < 60 && Math.abs(o.day - l.since) < 1.5);
  }
  #in(o, u, v) {
    const c = Math.cos(o.yaw),
      s = Math.sin(o.yaw);
    return { x: o.x + u * c + v * s, z: o.z - u * s + v * c };
  }
  // Outside the wall, not far from a gate, where it is level and nobody has a use for it. Found once, when it is needed.
  #ground(p) {
    const id = this.#name(p);
    if (this.grounds[id]) return this.grounds[id].none ? null : this.grounds[id];
    for (let i = 0; i < 900; i++) {
      const G = p.gates[Math.floor(i / 300) % p.gates.length],
        [ax, az] = G.way(4),
        [bx, bz] = G.way(14),
        l = Math.hypot(bx - ax, bz - az),
        ux = (bx - ax) / l,
        uz = (bz - az) / l,
        out = 24 + (i % 300) * 0.35,
        side = (hash(i, 1, 2421) - 0.5) * 2 * (24 + 0.3 * (i % 300)),
        x = p.at.x + ax + ux * out - uz * side,
        z = p.at.z + az + uz * out + ux * side;
      if (p.rampart.within(x - p.at.x, z - p.at.z, 16) || road(x, z) < 15 || this.g.edge.outside.test(x, z, 14) || !digs(x, z, 11, i % 300 < 200 ? 0.4 : 1, true)) continue; // prettier-ignore
      // room for most of them; anything will do in the end
      const most = i < 600 ? 3 : i < 800 ? 8 : 99;
      if (this.g.stage?.inWay?.(x, z, 10).length > most) continue;
      // its front to the gate
      return (this.grounds[id] = { x: Math.round(x), z: Math.round(z), yaw: +Math.atan2(x - p.at.x - ax, z - p.at.z - az).toFixed(2), n: 0, list: [] }); // prettier-ignore
    }
    this.grounds[id] = { none: true };
    return null;
  }
  #buried(p, kind, l, now) {
    const to = this.#place(p, kind, l);
    if (!to && kind !== 'city') return void (l.left = 1);
    if (to && kind === 'city') {
      const G = this.grounds[this.#name(p)];
      G.list = G.list.filter(o => o.n % PLOTS !== l.plot % PLOTS);
      G.list.push({ n: l.plot, day: +now.toFixed(2), name: l.who?.name });
    } else if (to && !to.yard && !this.#field(l)) {
      this.graves.push({ x: +to.x.toFixed(1), z: +to.z.toFixed(1), yaw: +(6.283 * luck(l, 4)).toFixed(2), day: +now.toFixed(2), name: l.who?.name, k: Math.floor(1e6 * luck(l, 5)) }); // prettier-ignore
      if (this.graves.length > GRAVES) this.graves.shift();
    }
    this.#gone(p, l);
  }
  #gone(p, l) {
    const i = p.people.lying.indexOf(l);
    if (i >= 0) p.people.lying.splice(i, 1);
  }
  // Too many: the oldest go first, which are bones by then, or were at least the longest ago.
  #fewer(n) {
    const all = [...this.parts()].flatMap(([p]) => p.people.lying.map(l => [p, l]));
    all.sort((a, b) => a[1].since - b[1].since);
    for (const [p, l] of all) {
      if (n <= 0) return;
      if (D(l, this.g.eye) < 60 && !l.bones) continue;
      this.#gone(p, l);
      n--;
    }
  }

  // ---------------------------------------------------------------- graves and bones
  #draw(now) {
    const { g, drawn } = this,
      { eye } = g,
      step = d => (d < 48 ? Math.floor(d / 6) : 8 + Math.floor((3 * d) / YEAR)),
      want = new Map();
    for (const [p] of this.parts())
      for (const l of p.people.lying)
        if (l.bones && D(l, eye) < SEEN) {
          const k = `laid bones ${Math.floor(l.x / CELL)} ${Math.floor(l.z / CELL)}`,
            e = want.get(k) ?? { l: [], sig: '', draw: this.#bones };
          e.l.push(l);
          e.sig += `${l.how.id} ${step(l.age)} ${l.how.wear},`;
          want.set(k, e);
        }
    for (const o of this.graves)
      if (D(o, eye) < SEEN)
        want.set(`laid grave ${o.k}`, { l: [o], sig: step(now - o.day), draw: this.#grave });
    for (const [id, G] of Object.entries(this.grounds))
      if (!G.none && G.list.length && D(G, eye) < SEEN + 40) want.set(`laid ground ${id}`, { l: G.list, at: G, sig: G.list.map(o => `${o.n} ${step(now - o.day)}`).join(), draw: this.#yard }); // prettier-ignore
    for (const k of drawn.keys())
      if (!want.has(k)) {
        g.edge.homes.drop(k);
        drawn.delete(k);
      }
    let left = 1;
    for (const [k, e] of want) {
      if (drawn.get(k) === e.sig || left < 1) continue;
      left--;
      drawn.set(k, e.sig);
      e.draw.call(this, k, e, now);
    }
  }
  up(x, z) {
    // on a city's streets as well
    const c = this.g.cities.find(c => c.rampart?.within(x - c.at.x, z - c.at.z, 3));
    return c ? c.up(x, z) : sample(x, z);
  }
  #bones(id, { l }) {
    const [o] = l,
      y = this.up(o.x, o.z),
      b = new Mason(0.45);
    for (const q of l) {
      const h = this.up(q.x, q.z),
        c = Math.cos(q.yaw),
        e = Math.sin(q.yaw);
      skeleton(put(b, q.x - o.x, h - y, q.z - o.z, q.yaw), {
        days: q.age,
        k: q.how.id % 9973,
        j: q.j ?? undefined,
        lost: q.how.lost,
        helmet: !!(Math.max(0, q.how.wear ?? 0) & WEAR.helmet),
        g: (u, v) => this.up(q.x + u * c + v * e, q.z - u * e + v * c) - h,
      });
    }
    this.g.edge.homes.thing(id, { x: o.x, y, z: o.z }, b, { reach: 8 });
  }
  #grave(id, { l: [o] }, now) {
    const b = new Mason(hash(o.k, 2, 2422));
    grave(b, { days: now - o.day, mark: o.k % 3 ? 'cairn' : 'board', kept: false, k: o.k });
    this.g.edge.homes.thing(id, { ...o, y: sample(o.x, o.z) }, b, { reach: 6 });
  }
  #yard(id, { l, at }, now) {
    const b = new Mason(0.4),
      y = sample(at.x, at.z);
    for (const o of l) {
      const q = plotAt(o.n % PLOTS),
        w = this.#in(at, q.x, q.z);
      grave(put(b, q.x, sample(w.x, w.z) - y, q.z, q.yaw), { days: now - o.day, mark: 'board', kept: now - o.day < YEAR, k: o.n }); // prettier-ignore
    }
    this.g.edge.homes.thing(id, { x: at.x, y, z: at.z, yaw: at.yaw }, b, { reach: 16 });
  }
  // ---- what the traveller can do there
  hands(st) {
    const now = this.g.date(),
      out = [],
      read = (d, o) => {
        if (d < 1.5) out.push({ d: d + 0.6, label: 'Look at the grave', stay: true, act: () => this.g.hint(`${o.name ?? 'Somebody'}. Buried ${ago(now - o.day)}.`, 5) }); // prettier-ignore
      };
    for (const o of this.graves) read(D(o, st), o);
    for (const G of Object.values(this.grounds)) {
      if (G.none || D(G, st) > 25) continue;
      for (const o of G.list) {
        const q = plotAt(o.n % PLOTS);
        read(D(this.#in(G, q.x, q.z), st), o);
      }
    }
    return out;
  }
}

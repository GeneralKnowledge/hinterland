// What a world never forgets. Squares of country are put away and grown again from their seed (realms.js), crowds are worked out afresh every
// hour; whatever has really been changed is written here, once, as plain data, and is laid over the land again whenever anybody comes back.
// What is written down is never changed afterwards. What comes out later, that it was somebody else, is a deed of its own that names this one. Who was what in a deed
// says roles.js.
//   store: an object the game saves with everything else. Everything in here lives in it:
//   deeds  what happened: { id, day, kind, x, z, by, to, w, ... }. by, to: 'you', or whatever a game calls its people and powers.
//          w is how much it matters: 0 gone in a season, 1 in two years, 2 in ten, 3 never.
//   felled trees that were cut, by square: { "i,j": { "x,z": [day, years until it is whole again, by, how thick] } }
//   cuts   trees that somebody has begun to cut, by square: { "i,j": { "x,z": [day of the last blow, [side, blows], ...] } }
//   made   what was built, and whose it is: { id: { id, kind, x, z, yaw, by, owner, lives, done, day, harm, ... } }
//   reused the days on which a place fetched something worth using again, the last few: { place: [day, ...] }
//   lands  what a square of country is to remember when it is grown again: { key: whatever realms.js was given }
import { YEAR } from './world.js';
const C = 96,
  cell = (x, z) => Math.floor(x / C) + ',' + Math.floor(z / C),
  spot = (x, z) => x.toFixed(1) + ',' + z.toFixed(1),
  KEEP = [0.25, 2, 10, Infinity],
  HEALS = 6, // years until a cut in a tree that was left standing has closed
  HOLD = 150; // deeds kept past their time because something weighty still names them, at the most: a quarter of what stays
// What a deed came of, as its `why`: the ids that are known, as a list; nothing if none is. because(j.out, e?.id)
export const because = (...ids) => {
  const l = [...new Set(ids.filter(i => i != null))];
  return l.length ? l : undefined;
};
// The same read back, whatever an old deed wrote.
export const whys = e => [].concat(e.why ?? []);
export class Ledger {
  ears = new Map(); // who wants to hear of what happens: { name: f }
  with = new Map(); // what belongs to a deed besides, see notes()
  open = new Map(); // what somebody is still waiting for, see waits()
  constructor(store = {}) {
    this.take(store);
  }
  take(store) {
    this.s = store;
    store.next ??= 1;
    store.deeds ??= [];
    store.felled ??= {};
    store.cuts ??= {};
    store.made ??= {};
    store.lands ??= {};
    store.reused ??= {};
    for (const e of store.deeds) Object.freeze(e);
    this.changed = 1;
    return this;
  }
  get empty() {
    const { s } = this;
    return s.next === 1;
  }

  // ---- what happened
  note(kind, day, x, z, o = {}) {
    const { s } = this,
      id = s.next++,
      // nothing in o may take the place of its number: it is found by it, and the list is in that order
      e = Object.assign({ id, day, kind, x: Math.round(x), z: Math.round(z), w: 1 }, o, { id });
    // what is no longer in the book cannot be told as a reason either
    if (e.why !== undefined) e.why = whys(e).filter(id => this.get(id));
    // what else is known as it is written down (by night, mistaken for a beast), before it is closed for good
    for (const f of this.with.values()) Object.assign(e, f(e));
    s.deeds.push(Object.freeze(e));
    if (s.deeds.length > 700) this.#thin(day);
    for (const f of this.ears.values()) f(e);
    return e;
  }
  // f(e) for everything that is written down from now on. Whoever comes again under the same name takes the place of the one before.
  hears(name, f) {
    this.ears.set(name, f);
  }
  // f(e) => what else belongs to a deed, or nothing: asked while it is being written, for it can't be added to later.
  notes(name, f) {
    this.with.set(name, f);
  }
  // f() => the ids of deeds something still hangs on, a debt or somebody's word: they stay for as long as that, however much has happened since.
  waits(name, f) {
    this.open.set(name, f);
  }
  // The same for some kinds only: on(['maimed'], e => ...).
  on(kinds, f, name = kinds.join()) {
    this.hears(name, e => kinds.includes(e.kind) && f(e));
  }
  // The small and the old go first, so that a long life does not make a long save. What is marked 3 stays, up to a few hundred of them.
  // What a weighty deed that stays came of (its why) stays with it, so that it can still be told why; never more than HOLD of those.
  #thin(day) {
    const { s } = this,
      old = e => this.past(e, day),
      held = new Set(),
      open = new Set([...this.open.values()].flatMap(f => f()));
    for (let i = s.deeds.length; i-- && held.size < HOLD;) {
      const e = s.deeds[i];
      if (e.w >= 2 && !old(e)) for (const id of whys(e)) if (held.size < HOLD) held.add(id);
    }
    for (const id of open) held.add(id);
    s.deeds = s.deeds.filter(e => !old(e) || held.has(e.id));
    while (s.deeds.length > 600) {
      // of the oldest 300 that are not held, the least; and if there were none, the oldest of all
      let at = 0,
        least = 9;
      for (let i = 0, n = 0; i < s.deeds.length && n < 300; i++) {
        const e = s.deeds[i];
        if (held.has(e.id)) continue;
        n++;
        if (e.w < least) {
          least = e.w;
          at = i;
        }
      }
      s.deeds.splice(at, 1);
    }
  }
  // Whether its time is over, and it is only here because something weighty names it: then nobody talks about it any more.
  past(e, day) {
    return day - e.day >= YEAR * KEEP[e.w];
  }
  // The deed with that id, while the ledger still has it. Ids grow, so the list is in their order.
  get(id) {
    const l = this.s.deeds;
    let a = 0,
      b = l.length - 1;
    while (a <= b) {
      const m = (a + b) >> 1;
      if (l[m].id === id) return l[m];
      if (l[m].id < id) a = m + 1;
      else b = m - 1;
    }
    return null;
  }
  // Newest first. test: { kind (or a list of them), by, to, since, x, z, r }
  deeds({ kind, by, to, since = -Infinity, x, z, r } = {}, most = 20) {
    const l = [],
      K = kind && [].concat(kind);
    for (let i = this.s.deeds.length; i-- && l.length < most;) {
      const e = this.s.deeds[i];
      if (
        e.day >= since &&
        (!K || K.includes(e.kind)) &&
        (by === undefined || e.by === by) &&
        (to === undefined || e.to === to) &&
        (r === undefined || Math.hypot(e.x - x, e.z - z) < r)
      )
        l.push(e);
    }
    return l;
  }

  // ---- trees
  fell(x, z, day, years, by = 'you', r) {
    const e = [Math.round(day * 10) / 10, years, by];
    if (r) e.push(Math.round(r * 100) / 100);
    (this.s.felled[cell(x, z)] ??= {})[spot(x, z)] = e;
    this.#whole(cell(x, z), spot(x, z));
    this.changed++;
  }
  #whole(c, k) {
    const l = this.s.cuts[c];
    if (!l) return;
    delete l[k];
    if (!Object.keys(l).length) delete this.s.cuts[c];
  }
  // A blow that does not fell it, n strong, from the side dir (an angle, as seen from the tree). Near a cut that is there it makes that one deeper, and from
  // elsewhere it begins another, up to three. Returns the cuts: [[side, blows], ...]
  cut(x, z, day, dir, n = 1) {
    const e = ((this.s.cuts[cell(x, z)] ??= {})[spot(x, z)] ??= [0]),
      off = c => Math.abs(((((c[0] - dir) % 6.283185) + 9.424778) % 6.283185) - 3.141593),
      l = e.slice(1).sort((a, b) => off(a) - off(b));
    e[0] = Math.round(day * 10) / 10;
    if (l.length && (off(l[0]) < 0.9 || l.length > 2)) l[0][1] = Math.round((l[0][1] + n) * 100) / 100;
    else e.push([Math.round(dir * 100) / 100, Math.round(n * 100) / 100]);
    return e.slice(1);
  }
  // The trees within r that are cut into and still stand: [{ x, z, day, cuts }]. After some years the bark has closed over it.
  cuts(x, z, r, day) {
    const l = [];
    for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++)
      for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) {
        const c = i + ',' + j;
        for (const k in this.s.cuts[c]) {
          const [a, b] = k.split(',').map(Number),
            [d, ...cuts] = this.s.cuts[c][k];
          if (day - d > HEALS * YEAR) this.#whole(c, k);
          else if (Math.hypot(a - x, b - z) < r) l.push({ x: a, z: b, day: d, cuts });
        }
      }
    return l;
  }
  // How much of a tree stands where one was: 1 whole, 0 nothing but the stump. Before a tenth of the time has gone by nothing shows.
  stands(x, z, day) {
    const e = this.s.felled[cell(x, z)]?.[spot(x, z)];
    if (!e) return 1;
    const k = (day - e[0]) / (e[1] * YEAR);
    return k >= 1 ? 1 : k < 0.1 ? 0 : 0.1 + 0.9 * k;
  }
  stumps(x, z, r, day) {
    const l = [];
    for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++)
      for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) {
        const c = this.s.felled[i + ',' + j];
        if (c)
          for (const k in c) {
            const [a, b] = k.split(',').map(Number),
              e = c[k];
            if (day - e[0] > e[1] * YEAR) {
              delete c[k];
              continue;
            }
            if (Math.hypot(a - x, b - z) < r)
              l.push({ x: a, z: b, day: e[0], old: (day - e[0]) / (e[1] * YEAR), by: e[2], r: e[3] });
          }
      }
    return l;
  }

  // ---- what was built. done: 0 only a plan, 1 finished. lives: who has moved in. harm: 0 whole, 1 a ruin.
  make(o) {
    const id = 'b' + this.s.next++;
    this.changed++;
    return (this.s.made[id] = { id, done: 0, harm: 0, owner: o.by, lives: [], ...o });
  }
  raze(id) {
    delete this.s.made[id];
    this.changed++;
  }
  touch() {
    this.changed++;
  }
  made(x, z, r, kind) {
    return Object.values(this.s.made).filter(
      o => (!kind || o.kind === kind) && Math.hypot(o.x - x, o.z - z) < r,
    );
  }

  // ---- squares that are put away
  land(key, o) {
    if (o === undefined) return this.s.lands[key];
    this.s.lands[key] = o;
  }
}

// What work does to people, now and then: a sleeve between the cogs of a mill, a stone that slips off the crane, a cart that rolls back, a barrel that comes down
// the ramp. Seldom, and nobody is meant for it: it falls to whoever does that work, by day, seen or not. The wound goes into the one book (surgeons.js), and from
// there it is as with every other: a barber takes the arm off or saves it, it festers or it heals crooked, and whoever comes through lives on with what is left.
// Whoever has had it happen in the house minds the cogs, and says so to whoever works there after them: trade.lives.knows(id)['the cogs'], and in the book `warned`.
import { draw } from 'base/random.js';

// a day, for one person
const RISK = { mill: 1 / 700, farm: 1 / 16000, street: 1 / 14000 },
  ASLEEP = 0.25; // of those whose house burns at night, so many wake too late
// [how often, which part, how it is hurt, how deep, what did it, how it is told: %n has a name, %p is a part of the body]
export const KINDS = {
  mill: [
    [4, 'arm', 'crush', [0.75, 1], 'the cogs', 'the cogs of a mill caught %n by the sleeve, and the %p went in with it'],
    [2, 'leg', 'crush', [0.7, 1], 'the millstone', 'a millstone slipped from its rope, and %n’s %p was under it'],
    [1, 'back', 'blunt', [0.5, 0.9], 'the sail', 'the arm of a mill struck %n down'],
  ],
  farm: [
    [3, 'leg', 'crush', [0.6, 1], 'a cart', 'a loaded cart rolled back over %n’s %p'],
    [2, 'arm', 'crush', [0.6, 0.95], 'a tree', 'a tree fell the wrong way, and %n’s %p was under it'],
    [2, 'leg', 'cut', [0.5, 0.9], 'a scythe', 'somebody turned round with a scythe, and it went into %n’s %p'],
    [1, 'arm', 'burn', [0.5, 0.95], 'the bread oven', 'the fire came out of the oven at %n, and had the %p'],
  ],
  street: [
    [2, 'leg', 'crush', [0.6, 0.95], 'a barrel', 'a full barrel came down the ramp on to %n’s %p'],
    [2, 'arm', 'crush', [0.6, 1], 'a beam', 'a beam came off the hoist, and %n’s %p was under it'],
    [1, 'head', 'blunt', [0.4, 0.8], 'a roof tile', 'a roof tile came down on %n’s %p'],
    [1, 'leg', 'burn', [0.5, 0.9], 'boiling pitch', 'a pot of boiling pitch went over, and %n stood in it with the %p'],
  ],
}; // prettier-ignore
const HEAVY = { cooper: 3, labourer: 3, porter: 2.5, smith: 2, landlord: 1.5, chandler: 0.6, spinner: 0.3, guard: 0.3 }, // whose work has heavy things in it
  PART = { armL: 'left arm', armR: 'right arm', legL: 'left leg', legR: 'right leg', back: 'chest', head: 'head' }; // prettier-ignore

export class Mishaps {
  constructor(g, surgeons) {
    Object.assign(this, { g, surgeons });
  }
  get trade() {
    return this.surgeons.trade;
  }
  r() {
    return draw(this.trade.s, 'mishaps');
  }
  // Everybody whose work can do that: { id, name, x, z, sort, k: how much more easily than others }.
  *#all() {
    const { g, trade } = this,
      { s } = trade;
    for (const p of Object.values(g.edge?.loners?.world?.s.people ?? {})) {
      if (p.dead || !p.spot || !/miller|waterman|helper/.test(p.job)) continue;
      yield { id: 'alone:' + p.seat, name: p.name, x: p.spot[0], z: p.spot[1], sort: 'mill', k: 1, seat: p.seat.split('/')[0] }; // prettier-ignore
    }
    const life = g.farms?.life;
    for (const node in life?.s?.at ?? {}) {
      const n = trade.node[node];
      if (!n) continue;
      for (const id of life.grown(node) ?? []) yield { id, node, x: n.x, z: n.z, sort: 'farm', k: 1 };
    }
    for (const c of g.cities ?? []) {
      const S = c.street?.street,
        n = trade.node[c.name];
      if (!S || !n || !s.nodes[c.name]) continue;
      for (const p of Object.values(S.s.people))
        if (S.age(p) >= 14 && !(p.ill > 0) && !p.held)
          yield { id: this.surgeons.named(c.name, p.id), name: p.name, x: n.x, z: n.z, sort: 'street', street: [S, p], k: HEAVY[S.of(p).trade] ?? 0.7 }; // prettier-ignore
    }
  }
  // Once a day.
  day() {
    const { lives } = this.trade;
    for (const o of this.#all()) {
      // one number for everybody, whatever comes of it
      const u = this.r();
      if (u > RISK[o.sort] * o.k) continue;
      const minds = Math.max(lives.knows(o.id)['the cogs'] ?? 0, this.#warned(o));
      if (this.r() < 0.6 * minds || this.surgeons.ails(o.id)) continue;
      this.befalls(o);
    }
  }
  // A house has burned, by night as like as not. Most of them are out in time; one or the other wakes when the straw over them is alight, and goes through it.
  // l: who slept there, as all() has them.
  burned(l) {
    for (const o of l) {
      if (this.r() > ASLEEP || this.surgeons.ails(o.id)) continue;
      const all = ['armL', 'armR', 'legL', 'legR', 'back', 'head'],
        n = 1 + Math.floor(2.6 * this.r() ** 1.5),
        main = all.splice(Math.floor(this.r() * all.length), 1)[0],
        e = this.befalls(o, [1, main, 'burn', [0.45, 1], 'the fire', '%n woke when the roof was alight, and ran out through it. The %p will never be the same']); // prettier-ignore
      // that is seldom all of it
      for (let i = 1; i < n; i++) this.surgeons.hurts(o.id, all.splice(Math.floor(this.r() * all.length), 1)[0], 0.25 + 0.4 * this.r(), 'burn'); // prettier-ignore
      if (e) this.last = e;
    }
  }
  #warned(o) {
    return (o.seat && this.surgeons.book.warned?.[o.seat]) || 0;
  }
  befalls(o, kind) {
    const { trade, surgeons } = this,
      l = KINDS[o.sort];
    let u = this.r() * l.reduce((n, k) => n + k[0], 0);
    const [, part, how, [a, b], by, says] = kind ?? l.find(k => (u -= k[0]) < 0) ?? l[0],
      key = /^(arm|leg)$/.test(part) ? part + (this.r() < 0.5 ? 'L' : 'R') : part,
      name = o.name ?? trade.residents.person(o.id)?.name ?? 'somebody',
      place = trade.nearNode(o, () => true)?.name;
    surgeons.hurts(o.id, key, a + (b - a) * this.r(), how);
    const e = trade.note('accident', o, { mind: o.id, name, what: key, how: by, place, says: says.replace('%n', name).replace('%p', PART[key]), w: 1 }); // prettier-ignore
    trade.lives.happened({ who: [o.id], thing: by, did: 'held', hurt: 0.9, danger: 0.7, place, facts: { what: PART[key] } }); // prettier-ignore
    trade.lives.learns(o.id, 'the cogs', 0.5);
    if (o.seat) (surgeons.book.warned ??= {})[o.seat] = 0.5;
    if (o.street) {
      const [S, p] = o.street;
      S.of(p).sick = S.tell('was hurt', { by: p.id, what: key, how: by, w: 2 });
    }
    // what is to be said when it has to come off
    (surgeons.book.by ??= {})[o.id] = { how: by, x: Math.round(o.x), z: Math.round(o.z), name, place, e: e?.id }; // prettier-ignore
    return e;
  }
}

// A few things in the wide land that stay the same thing, whoever has them: a ring that somebody found, a wooden bird that lay on a step, a sword with a name. Most things are a number in
// a store and may stay one. These have a past: who had them first, and every hand since, with the deed by which they went on. In the villages every thing of a house has that by itself
// (record/book.js, lives/keepsakes.js); this is for everybody else.
//   add({ what, called, of: { id, name, node }, to: { id, name, node }, how, e })   there is such a thing from now on, and it is with `to`. of: whose it was before, where that is known
//   goes(id, to, how, e)   it has gone on; with(person) => those they have; get(id)
// Whoever has somebody's things when they are dead has these too (owns.js). Nobody knows a thing's past from looking at it: somebody of the house of whoever had it may know it again, and
// then they know whose it was and no more; they ask, and are told how the other came by it, or they say nothing. What was a present, or was left by somebody, is not for sale to most.
// Every deed about one names it: `kept`, its number, beside `what`.
// Kept in trade.s.mementos: { next, all: [{ id, what, called, dear, hands: [[person, name, place, day, how, deed]], still: the day somebody last spoke of it, met: [who has known it again] }] }
import { because } from './ledger.js';

const { floor } = Math,
  YEAR = 96,
  MOST = 60,
  NEAR = 5000;
// What can lie on a step, beside what happens.js finds (THINGS there).
export const GIFTS = {
  bird: { one: 'a small wooden bird', coin: 1 },
  spoon: { one: 'a carved spoon', coin: 1 },
  cup: { one: 'a cup with a blue rim', coin: 2 },
  ribbon: { one: 'a red ribbon', coin: 1 },
  comb: { one: 'a comb of horn', coin: 2 },
  sword: { one: 'a sword', coin: 14 },
};

export class Kept {
  constructor(trade, worth = {}) {
    this.trade = trade;
    this.worth = worth;
    this.owned = {
      all: () => this.all.map(o => [o.id, this.now(o)[0]]),
      gives: (id, to) => {
        const o = this.get(+id);
        if (!o) return;
        // owns.js: whoever had it is dead
        const p = this.is(to),
          [, name] = this.now(o);
        if (!p) return void this.#ends(o); // nobody is left who would know it from any other
        this.goes(o.id, p, 'left');
        o.dear = this.trade.homeagain.feels(p.id, this.now(o, 2)[0]) > -0.1 ? 1 : 0;
        const e = this.#note('left to them', p, o, { of: name });
        this.now(o)[5] = e?.id;
      },
      renamed: (a, b) => {
        for (const o of this.all) {
          for (const h of o.hands) if (h[0] === a) h[0] = b;
          o.met = o.met.map(id => (id === a ? b : id));
        }
      },
      node: id => this.now(this.get(+id) ?? { hands: [[]] })[2],
    };
  }
  get s() {
    return (this.trade.s.mementos ??= { next: 1, all: [] });
  }
  get all() {
    return this.s.all;
  }
  r() {
    return this.trade.r('kept');
  }
  is(id) {
    const p = this.trade.residents.person(id);
    return p && !p.gone ? p : null;
  }
  get(id) {
    return this.all.find(o => o.id === id) ?? null;
  }
  with(id) {
    return this.all.filter(o => this.now(o)[0] === id);
  }
  // The last of those who had it, or the one before: [id, name, place, day, how, deed].
  now(o, back = 1) {
    return o.hands.at(-back) ?? [];
  }
  #ends(o) {
    this.s.all = this.all.filter(q => q !== o);
  }
  #hand({ id, name, node }, how, e) {
    return [id ?? null, name ?? null, node ?? null, floor(this.trade.day), how ?? null, e ?? null];
  }
  add({ what, called, of, to, how, e, dear }) {
    const o = { id: this.s.next++, what, ...(called && { called }), ...(dear && { dear: 1 }), hands: [], still: floor(this.trade.day), met: [] }; // prettier-ignore
    if (of) o.hands.push(this.#hand(of));
    o.hands.push(this.#hand(to, how, e));
    this.all.push(o);
    // what nobody has given to anybody is the first to be a thing like any other again
    if (this.all.length > MOST) this.#ends(this.all.find(q => !q.dear && q !== o && this.now(q)[0] !== 'you') ?? this.all[0]); // prettier-ignore
    return o;
  }
  goes(id, to, how, e) {
    const o = this.get(id);
    if (!o) return null;
    o.hands.push(this.#hand(to, how, e));
    // the first of them is never forgotten, and the last few
    if (o.hands.length > 9) o.hands.splice(2, 1);
    o.still = floor(this.trade.day);
    delete o.dear;
    return o;
  }
  #note(kind, p, o, x = {}) {
    const { why = [], ...more } = x;
    return this.trade.note(kind, this.trade.node[p.node], { node: p.node, by: p.id, name: p.name, what: o.what, kept: o.id, ...(o.called && { called: o.called }), w: 1, ...more, why: because(this.now(o)[5], ...why) }); // prettier-ignore
  }

  // ---- day by day, and seldom
  dawn() {
    const { trade } = this,
      day = floor(trade.day);
    for (const o of [...this.all]) {
      const [id, , , since, how] = this.now(o);
      if (id === 'you' || id === null) continue;
      const p = this.is(id);
      if (!p || !trade.node[p.node]) continue; // on a road, or dead and not yet missed (owns.js)
      const u = this.r();
      if (o.dear && day - o.still > YEAR && u < 0.01) {
        // somebody is gone, or far away, and it stands there
        o.still = day;
        const from = this.now(o, 2);
        this.#note('still has it', p, o, { of: from[1], mind: from[0], how, n: floor((day - since) / YEAR), gone: !this.is(from[0]) }); // prettier-ignore
        this.trade.lives.happened({ who: [p.id], thing: from[1], did: 'remembered', good: 0.2, loss: 0.2 });
      } else if (u > 0.9985) this.#sells(o, p);
      else if (u > 0.995 && day - since > 3) this.#known(o, p);
    }
  }
  #sells(o, p) {
    const { trade } = this,
      n = this.worth[o.what]?.coin ?? GIFTS[o.what]?.coin ?? 1,
      q = trade.some(p.node, 3).map(id => this.is(id)).find(q => q && q.id !== p.id && q.house !== p.house && q.coin >= 2 * n); // prettier-ignore
    if (!q || !(q.coin >= n) || p.coin === undefined) return;
    // not what somebody gave them, unless there is nothing in the house
    if (o.dear && p.bread >= 1) return void this.#note('would not sell it', p, o, { other: q.name, mind: q.id, of: this.now(o, 2)[1] }); // prettier-ignore
    q.coin -= n;
    p.coin += n;
    const e = this.#note('sold it on', p, o, { other: q.name, mind: q.id, n, ...(o.dear && { dear: this.now(o, 2)[1] }) }); // prettier-ignore
    this.goes(o.id, q, 'sold', e?.id);
  }
  // Somebody of the house of one who had it, who is here or comes by.
  #known(o, p) {
    const { trade } = this,
      at = trade.node[p.node],
      before = o.hands.slice(0, -1).filter(h => h[0] !== null && h[0] !== p.id);
    for (const h of before.reverse()) {
      const l = [this.is(h[0]), ...trade.residents.kin(h[0])].filter(q => q && !q.gone && q.id !== p.id && q.house !== p.house && !o.met.includes(q.id) && trade.node[q.node] && Math.hypot(trade.node[q.node].x - at.x, trade.node[q.node].z - at.z) < NEAR); // prettier-ignore
      const q = l[floor(this.r() * l.length)];
      if (!q) continue;
      o.met = [...o.met, q.id].slice(-6);
      // whoever gave it away themselves knows all about it
      const i = o.hands.indexOf(h),
        next = o.hands[i + 1];
      if (next === this.now(o) && ['given', 'sold', 'brought back'].includes(next[4])) return;
      const asks = this.r() < 0.35 + 0.5 * (q.bold ?? 0.5);
      return void trade.note('knew it again', at, { node: p.node, by: q.id, name: q.name, from: q.node, of: p.name, mind: p.id, what: o.what, kept: o.id, ...(o.called && { called: o.called }), whose: h[1], own: q.id === h[0], ...(asks && { how: this.now(o)[4] ?? 'nobody knows' }), w: 1, why: because(h[5], this.now(o)[5]) }); // prettier-ignore
    }
  }
}

// Those who cannot walk past a beetle. In every place there are one or two at the most, grown or half grown, who look for small creatures and keep them (cabinet.js): one of the people who really
// live there. What they find follows from where they live and the time of year. Two of them swap what they have twice, if they can bear each other; if they cannot, that is known too. They pay for
// what they have not got, out of their own purse. When one of them is no more it all goes to somebody of the house, who goes on with it, gives it to another who collects, or puts it out.
// Nothing of it is for whoever plays: it goes on without them, and they are one more who may have something to swap.
//
// Kept in trade.s.shelves, plain data: { person: { node, name, since, kin: [ids], has: { kind: caught }, twice: { kind: caught }, e: the last deed of it, after: whose it was } }
// A place is looked at once in EACH days, for all of them together, so it costs nothing that could be felt.
import { CREATURES, NAMES, caught, finer, worth } from './cabinet.js';
import { YEAR } from './world.js';
import { because } from './ledger.js';

const { floor, min, max, hypot } = Math,
  EACH = 8,
  BEGINS = 0.035, // at each of those, in a place where nobody does
  CROWD = 250, // so many people to one who collects
  GOES = 2600, // metres somebody goes for a creature they have not got
  KEEPS = 0.45, // how likely it is that somebody of the house goes on with it
  D = (a, b) => hypot(a.x - b.x, a.z - b.z);

export class Collectors {
  constructor(trade) {
    this.trade = trade;
  }
  get s() {
    return (this.trade.s.shelves ??= {});
  }
  r() {
    return this.trade.r('shelves');
  }
  // For owns.js: a collection goes by the name of whoever has it. What becomes of it after them is #left.
  get owned() {
    return {
      keeps: true,
      all: () => Object.keys(this.s).map(id => [id, id]),
      node: id => this.s[id]?.node,
      gives: (id, to) => this.#moves(id, to),
      renamed: (a, b) => this.#moves(a, b),
    };
  }
  #moves(a, b) {
    const c = this.s[a],
      p = this.is(b);
    if (!c || a === b) return;
    delete this.s[a];
    if (this.s[b])
      for (const o of [...Object.values(c.has), ...Object.values(c.twice)]) this.#puts(this.s[b], o);
    else this.s[b] = { ...c, name: p?.name ?? c.name, node: p?.node ?? c.node };
  }
  is(id) {
    const p = this.trade.needs.people.person(id);
    return p && !p.gone ? p : null;
  }
  // Whoever collects in a place: [[id, shelf]]
  at(node) {
    return Object.entries(this.s).filter(([, c]) => c.node === node);
  }
  dawn() {
    const { trade } = this,
      day = floor(trade.day);
    trade.set.nodes.forEach((n, i) => (day + i) % EACH === 0 && this.#looks(n, day));
  }
  #note(kind, c, n, o) {
    const e = this.trade.note(kind, n, { node: n.id, w: 0, why: because(c.e), ...o });
    if (e) c.e = e.id;
    return e;
  }
  #looks(n, day) {
    const { trade } = this;
    for (const [id, c] of this.at(n.id)) {
      const p = this.is(id);
      if (!p && trade.lives.past(id)) continue; // they are away, and it waits for them
      if (!p) this.#left(id, c, n);
      else {
        if (trade.node[p.node]) c.node = p.node; // they have moved, and it went with them on the cart
        c.kin = trade.residents.kin(id).slice(0, 5).map(k => k.id); // prettier-ignore
        this.#finds(id, c, n, day);
      }
    }
    const l = this.at(n.id);
    if (l.length <= (trade.s.nodes[n.id]?.folk ?? 0) / CROWD && this.r() < BEGINS) this.#begins(n, day);
    for (const [id, c] of l) this.#swaps(id, c, n);
  }
  // Whoever has bread in the house, and eyes for what is small.
  #begins(n, day) {
    const F = this.trade.needs.people,
      l = [...F.at(n.id), ...this.trade.residents.young(n.id)].filter(
        p => !this.s[p.id] && F.hungry(p) < 0.5,
      );
    if (!l.length) return;
    const p = l[floor(this.r() * l.length)],
      c = (this.s[p.id] = { node: n.id, name: p.name, since: day, kin: [], has: {}, twice: {} });
    for (let i = 0; i < 4; i++) this.#finds(p.id, c, n, day);
    const first = Object.keys(c.has)[0];
    // nobody begins with nothing, and in winter there is nothing
    if (!first) return void delete this.s[p.id];
    this.#note('began a collection', c, n, { by: p.id, name: p.name, what: first });
  }
  // What there is to be found round a place: how likely each of them is, in one day.
  #chance(K, n, u) {
    const { land } = this.trade,
      wood = n.kind === 'city' ? 0 : ({ wood: 0.6, vale: 0.3 }[n.land] ?? 0.2) * (land?.woods?.(n) ?? 1);
    if (u < K.from || u > K.till) return 0;
    if (n.land === 'sand') return (K.sand ?? 0) + 0.5 * (K.home ?? 0);
    return wood * (K.wood ?? 0) + (1 - wood) * (K.open ?? 0) + 0.4 * (K.wet ?? 0) + (K.home ?? 0);
  }
  #finds(id, c, n, day) {
    const u = (((day % YEAR) + YEAR) % YEAR) / YEAR;
    for (const k of NAMES) {
      const K = CREATURES[k];
      if (this.r() > EACH * this.#chance(K, n, u)) continue;
      const o = caught(k, {
        size: 0.85 + 0.15 * (this.r() + this.r()),
        u: this.r(),
        odd: K.rare ? undefined : this.r() < 0.003,
        her: K.fly && K.body === 'butterfly' && this.r() < 0.45,
        day,
      });
      this.#puts(c, o);
      if (o.odd) this.#note('found a rare one', c, n, { by: id, name: c.name, what: k, w: 1 });
    }
  }
  // On the shelf if it is the finest they have had; and what was there, or is no better, is there to be swapped.
  #puts(c, o) {
    const was = c.has[o.k];
    if (!finer(o, was)) return void (finer(o, c.twice[o.k]) && (c.twice[o.k] = o));
    c.has[o.k] = o;
    if (was) c.twice[o.k] = was;
  }
  #swaps(id, c, n) {
    const { trade } = this,
      mine = Object.keys(c.twice);
    if (!mine.length || !this.s[id]) return;
    for (const [other, o] of Object.entries(this.s)) {
      if (other === id || (o.node !== n.id && D(trade.node[o.node] ?? n, n) > GOES)) continue;
      const [p, q] = [this.is(id), this.is(other)],
        a = mine.find(k => !o.has[k]),
        b = Object.keys(o.twice).find(k => !c.has[k]);
      if (!p || !q || !a || !b || this.r() > 0.35) continue;
      const day = floor(trade.day);
      // who has once been refused does not ask again for a good while
      if (day - (c.cold?.[other] ?? -99) < 60) continue;
      if (this.r() > 0.35 + 0.5 * p.care + 0.4 * trade.needs.people.tie(p, q)) {
        (c.cold ??= {})[other] = day;
        this.#note('would not swap', o, n, { by: other, name: o.name, to: id, of: c.name, what: b });
        trade.lives.happened({ who: [id], thing: other, living: 1, did: 'was refused by', hurt: 0.15, place: n.name }); // prettier-ignore
        return;
      }
      this.#puts(c, o.twice[b]);
      this.#puts(o, c.twice[a]);
      delete o.twice[b];
      delete c.twice[a];
      this.#note('swapped', c, n, { by: id, name: c.name, to: other, of: o.name, what: a, for: b });
      trade.lives.happened({ who: [id], to: other, living: 1, did: 'swapped with', good: 0.25, wonder: 0.15, place: n.name }); // prettier-ignore
      return;
    }
  }
  // Whoever had it is gone, and it stands there.
  #left(id, c, n) {
    const { trade } = this;
    delete this.s[id];
    const kinds = Object.keys(c.has).length,
      heir = c.kin.map(k => this.is(k)).find(p => p && !this.s[p.id]),
      say = { of: c.name, n: kinds };
    if (!kinds) return;
    if (heir && this.r() < KEEPS) {
      this.s[heir.id] = {
        ...c,
        node: heir.node,
        name: heir.name,
        since: floor(trade.day),
        kin: [],
        after: c.name,
      };
      delete this.s[heir.id].cold; // not left there as undefined: a save does not know that
      this.#note('kept the collection', this.s[heir.id], n, { by: heir.id, name: heir.name, w: 1, ...say });
      trade.lives.happened({ who: [heir.id], thing: 'the cases on the wall', did: 'kept', loss: 0.15, good: 0.2, place: n.name }); // prettier-ignore
      return;
    }
    const near = Object.entries(this.s).find(([k, o]) => this.is(k) && D(trade.node[o.node] ?? n, n) < GOES);
    if (!near)
      return void this.#note('put the collection out', c, n, { by: heir?.id, name: heir?.name, ...say });
    for (const o of [...Object.values(c.has), ...Object.values(c.twice)]) this.#puts(near[1], o);
    this.#note('had the collection after them', near[1], n, {
      by: near[0],
      name: near[1].name,
      w: 1,
      ...say,
    });
  }

  // ------------------------------------------------------------------ for whoever comes with something
  // What somebody would give for this one: { coin, why: 'none' (they have not got one), 'finer' or 'rare' }, or null if they have as good a one. Never more than they have.
  wants(id, o) {
    const c = this.s[id],
      p = this.is(id),
      was = c?.has[o.k];
    if (!p || !finer(o, was) || (was && !o.odd && o.mm < was.mm * 1.04)) return null;
    return { coin: min(max(0, floor(p.coin)), worth(o) * (was ? 1 : 2)), why: o.odd ? 'rare' : was ? 'finer' : 'none' }; // prettier-ignore
  }
  // They have it now. coin: what was paid, none if it was a present. Gives what was paid.
  takes(id, o, coin = 0) {
    const c = this.s[id],
      p = this.is(id),
      w = this.wants(id, o);
    if (!w) return null;
    coin = min(coin, w.coin);
    p.coin -= coin;
    this.#puts(c, o);
    const n = this.trade.node[c.node];
    this.#note(coin ? 'bought one for the shelf' : 'was given one for the shelf', c, n, { by: coin ? id : 'you', name: c.name, to: coin ? 'you' : id, what: o.k, odd: o.odd, w: o.odd || !coin ? 1 : 0 }); // prettier-ignore
    this.trade.lives.happened({ who: [id], thing: 'you', living: 1, did: coin ? 'bought something from' : 'was given something by', good: coin ? 0.12 : 0.35, wonder: o.odd ? 0.6 : 0.15, place: n.name }); // prettier-ignore
    return coin;
  }
  // What they have twice and would part with: [caught]; and one of those for one that they want. Gives theirs, or null.
  spares(id) {
    return Object.values(this.s[id]?.twice ?? {});
  }
  trades(id, k, o) {
    const c = this.s[id],
      gives = c?.twice[k];
    if (!gives || o.k === k || !this.wants(id, o)) return null;
    delete c.twice[k];
    this.#puts(c, o);
    const n = this.trade.node[c.node];
    this.#note('swapped with you', c, n, { by: 'you', to: id, name: c.name, what: o.k, for: k, w: 0 });
    this.trade.lives.happened({ who: [id], thing: 'you', living: 1, did: 'swapped with', good: 0.3, wonder: o.odd ? 0.6 : 0.2, place: n.name }); // prettier-ignore
    return gives;
  }
  // What they lack most, for this time of year first.
  lacks(id) {
    const c = this.s[id],
      n = this.trade.node[c?.node],
      u = (((this.trade.day % YEAR) + YEAR) % YEAR) / YEAR;
    if (!n) return [];
    const now = k => +(u >= CREATURES[k].from && u <= CREATURES[k].till);
    return NAMES.filter(k => !c.has[k]).sort((a, b) => now(b) - now(a) || this.#often(b, n) - this.#often(a, n)); // prettier-ignore
  }
  #often(k, n) {
    return this.#chance(CREATURES[k], n, CREATURES[k].from);
  }
}

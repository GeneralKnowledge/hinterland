// Small things that happen to what is in a larder (needs.js). Somebody in a hungry week helps themselves at the neighbours'; somebody who has plenty
// gives to a place that has none; too many go off; an animal that got out, or the boar from the wood, gets at them; somebody from where they are dear
// buys up the last of them. Each is written down, w 0, at most one at a place in GAP days, and what follows from it is a line in follows.js.
//
// Taken and given are one step here (moves), with who moved it turned round. Whoever finds it gone sees only that it is gone, and asks who it was;
// whoever finds out where it is now takes somebody of that place for the one who did it (found). A gift can so be taken for a theft, and it comes
// out, or it does not (follows.js, 'blamed for it').
//
// Kept in trade.s.needs.befell: { place: the day something last happened there }. Everything else is in the deeds.
import { GOODS, SMALL } from './everyday.js';
import { because } from './ledger.js';

const GAP = 8, // days between two of them at one place
  OFTEN = 0.13; // a day, at a place where it may

export class Befalls {
  constructor(needs) {
    this.needs = needs;
    this.trade = needs.trade;
  }
  get s() {
    return (this.needs.s.befell ??= {});
  }
  r() {
    return this.trade.r('befalls');
  }
  one(l) {
    return l[Math.floor(this.r() * l.length)];
  }
  // the places next to n where somebody lives who could be asked, or blamed
  #near(n) {
    return (this.needs.near?.[n.id] ?? []).filter(id => this.needs.people.at(id).length);
  }
  dawn() {
    const { needs, trade } = this,
      day = needs.day;
    for (const n of trade.set.nodes) {
      if (day - this.s[n.id] >= GAP) delete this.s[n.id]; // long enough ago to be anything again
      if (n.kind === 'farm' || needs.folk(n) < 7 || this.s[n.id] !== undefined) continue;
      if (this.r() < OFTEN && this.#one(n)) this.s[n.id] = day;
    }
  }
  // What it is to be, here and now: only what the larders and the people say can be.
  #one(n) {
    const { needs, trade } = this,
      N = trade.s.nodes[n.id],
      F = needs.people,
      here = F.at(n.id),
      near = this.#near(n),
      food = SMALL.filter(g => GOODS[g].food),
      ways = [];
    // a hungry week: whoever has nothing at home, or no coin, and a good deal less care than need, goes next door where there is plenty
    const dear = needs.price(n.id, 'food') > 1.6 || N.hunger > 0.2,
      hungry = here.filter(p => (dear || F.hungry(p) > 0.3 || F.poor(p) > 0.6) && p.care < 0.6);
    if (hungry.length && near.length) ways.push([2.5, () => {
      const k = this.one(near), l = food.filter(g => needs.full(k, g) > 0.8);
      return l.length > 0 && this.moves(this.one(l), k, n.id, this.one(hungry), 'took', N.hungry); // the town's 'hungry', while it is
    }]); // prettier-ignore
    // somebody who minds, with more than the house can eat, and a place next to it that has hardly any
    const kind = here.filter(p => p.care > 0.55);
    const all = needs.near?.[n.id] ?? []; // a farm can be given to, though nobody there would ask anybody about it
    if (kind.length) ways.push([2.5, () => {
      const l = food.filter(g => needs.full(n.id, g) > 1 && all.some(id => needs.full(id, g) < 0.4)), g = this.one(l);
      return l.length > 0 && this.moves(g, n.id, all.find(id => needs.full(id, g) < 0.4), this.one(kind), 'gave');
    }]); // prettier-ignore
    // too many, and it is warm
    const over = SMALL.filter(g => GOODS[g].spoils > 0 && needs.full(n.id, g) > 2.2);
    if (over.length) ways.push([1, () => this.#loses(n, this.one(over), 'went off', 0.4)]);
    // the boar comes out of the wood where there is game about, or a goat gets out
    ways.push([0.7, () => {
      const l = food.filter(g => needs.count(n.id, g) > 3);
      return l.length && this.#loses(n, this.one(l), 'got at', 0.5, { by: trade.land.game(n) > 0.6 && this.r() < 0.5 ? 'boar' : 'goat' });
    }]); // prettier-ignore
    // where it is dear they buy up the last of it, from under the noses of those who meant to
    ways.push([0.7, () => {
      const g = SMALL.find(g => needs.count(n.id, g) >= 1 && needs.count(n.id, g) < 5 && near.some(id => needs.price(id, g) > needs.price(n.id, g) * 1.6)); // prettier-ignore
      if (!g) return false;
      const k = near.find(id => needs.price(id, g) > needs.price(n.id, g) * 1.6),
        p = this.one(F.at(k));
      return this.#loses(n, g, 'bought up', 1, { by: p.id, name: p.name, to: k });
    }]); // prettier-ignore
    let v = this.r() * ways.reduce((t, w) => t + w[0], 0);
    for (const [w, f] of ways) if ((v -= w) <= 0) return f() || null;
    return null;
  }
  // Some of g at n are gone. whom: { by, name, to }. A part of them, or all (k), and some go where `to` says.
  #loses(n, g, kind, k, whom = {}) {
    const { needs } = this,
      m = Math.max(1, Math.floor(needs.count(n.id, g) * k));
    if (needs.count(n.id, g) < 1) return false;
    needs.put(n.id, g, -m);
    if (whom.to) needs.put(whom.to, g, m);
    const p = this.one(needs.people.at(n.id)); // the one who minds most: who was going to have them
    return this.trade.note(kind, n, {
      node: n.id,
      what: g,
      n: m,
      ...whom,
      ...(p && { mind: p.id, of: p.name }),
      w: 0,
    });
  }
  // n of g go from one place to another, moved by p: 'took' (p is of where it goes) or 'gave' (p is of where it was). Whether anybody saw it is the
  // same chance either way. A gift that is seen is asked about first, and set aside to be carried (needs.js 'carry'); one left at a door without
  // asking the house is gone from there all the same, and whoever finds it gone cannot tell it from a theft. why: what it came of.
  moves(g, from, to, p, hands, why = null) {
    const { needs, trade } = this,
      n = Math.max(1, Math.min(Math.floor(needs.count(from, g) * 0.3), GOODS[g].asks?.[2] ?? 6));
    if (!p || needs.count(from, g) < 1) return false;
    const woke = hands === 'took' && trade.happens?.wakes(from, p, g); // a goose, say (happens.js)
    if (woke) return woke;
    const seen = this.r() < needs.people.watched(from),
      saw = hands === 'took' && seen ? trade.some(from, 1).filter(id => id !== p.id) : [],
      carry = hands === 'gave' && seen;
    needs.put(from, g, -n);
    if (!carry) needs.put(to, g, n);
    return trade.note(hands === 'took' ? 'helped themselves' : 'gave away', trade.node[from], { node: from, to, what: g, n, by: p.id, name: p.name, ...(!seen && { quiet: true }), ...(saw.length && { saw }), ...(carry && { carry: true }), why: because(why), w: 0 }); // prettier-ignore
  }
  // p goes to another place for some, and pays for them there, as many as they can.
  buys(g, from, to, p, why = null, n = 3) {
    const { needs, trade } = this,
      coin = needs.price(from, g);
    n = Math.min(n, needs.spare(from, g), Math.floor(p.coin / coin));
    if (n < 1) return null;
    needs.put(from, g, -n);
    needs.put(to, g, n);
    trade.purses.gives(from, p, -Math.round(n * coin));
    return trade.note('fetched elsewhere', trade.node[to], { node: to, to: from, what: g, n, by: p.id, name: p.name, why: because(why), w: 0 }); // prettier-ignore
  }
  // Those who asked who it was have seen where it is now. Whom they take for it is somebody of that place: the one who took it, when it was taken by
  // somebody from there; somebody who had nothing to do with it, when it was given by one of their own.
  found(a) {
    const { needs, trade } = this,
      e = trade.ledger?.get(a.e),
      l = e && needs.people.at(a.to);
    if (!l?.length) return null;
    const mover = needs.people.person(e.by),
      took = e.kind === 'helped themselves',
      blamed = took && mover && !mover.gone && this.r() < 0.6 ? mover : this.one(l); // they do not know which of them
    return trade.note('blamed for it', trade.node[a.node], { node: a.node, to: a.to, what: a.good, n: a.n, by: blamed.id, name: blamed.name, mind: a.who, of: a.name, why: because(a.e), w: 0 }); // prettier-ignore
  }
  // An ask for some ran out with nobody bringing them: whoever asked goes without, helps themselves at the neighbours', or walks to where there are
  // some and buys them there. Each is written, and names what the ask came of.
  late(a) {
    const { needs, trade } = this;
    if (a.kind !== 'want' || (a.dir ?? 'lack') !== 'lack' || !GOODS[a.good] || this.r() > 0.35) return; // most of the time nothing much comes of it
    const n = trade.node[a.node],
      p = needs.people.person(a.who),
      k = (needs.near[a.node] ?? []).find(id => needs.spare(id, a.good) >= a.n),
      why = a.e ?? null;
    if (!p || p.gone) return;
    if (k && needs.people.at(k).length && needs.people.hungry(p) + (1 - p.care) > 1.1) {
      const e = this.moves(a.good, k, a.node, p, 'took', why);
      if (e) return e;
    }
    if (k && p.coin >= a.n * GOODS[a.good].coin) {
      return this.buys(a.good, k, a.node, p, why, a.n);
    }
    // going without changes nothing anybody else can see: only the one who asked remembers it
    return trade.lives.happened({
      who: [p.id],
      thing: GOODS[a.good].many,
      did: 'went without',
      loss: 0.15,
      place: n.name,
    });
  }
}

// A few people in every place, what each of them has at home, and what they do when nobody is looking. Part of base/needs.js.
//
// Nobody here is good or bad. Somebody who comes across a full shed decides by four things: how much they need it, whether they can get at it, what it
// would cost them to be caught, and whose it is. The same person decides otherwise next week, because by then they have eaten.
//
// The sheds are real. Grain that somebody puts away is taken out of the town's own stock, and goes back into it when the door is opened. What a thief has
// came out of somebody's savings. Who knows about it is written down with it, and so is what they believe, which may be wrong.
//
// Where a game knows who really lives in a place (residents.js) it is one of them, with what their household has. The others are made up here, a few to a place.
//
// Kept in trade.s.needs, plain data:
//   folk   { id: { id, name, node, care, coin, bread, gone } }  care: how much other people's troubles are theirs (0 to 1); bread: days of food at home
//   sheds  { id, node, who, holds, n, day, why, from, known, over, how }  holds: 'grain', 'savings', 'loot' or 'nothing'; n: of grain, or coin;
//          why (grain): 'price' or 'family'; e (grain): the town's 'hungry', if it was put away while that was so; from (loot): whose it was;
//          known: { person: the id of whoever they believe it belongs to }
import { hash } from './random.js';
import { because } from './ledger.js';

const EACH = 5,
  KEEPS = 8, // days a shed that has been opened is still talked about
  num = id =>
    Number.isFinite(+id.slice(1))
      ? +id.slice(1)
      : [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Folk {
  constructor(needs) {
    this.needs = needs;
    this.trade = needs.trade;
  }
  get s() {
    return this.needs.s;
  }
  r() {
    return this.trade.r('folk');
  }
  one(l) {
    return l[Math.floor(this.r() * l.length)];
  }
  person(id) {
    return this.s.folk[id] ?? (id && id !== 'you' ? this.trade.residents.person(id) : undefined);
  }
  at(node) {
    const real = this.trade.residents.at(node);
    if (real) return real; // nobody, where it is known that nobody lives there any more
    const { folk } = this.s;
    if (this.of !== folk) {
      // who lives where, put together once
      this.of = folk;
      this.home = {};
      for (const p of Object.values(folk)) (this.home[p.node] ??= []).push(p);
    }
    return (this.home[node] ?? []).filter(p => !p.gone);
  }
  shed(id) {
    return this.s.sheds.find(o => o.id === id);
  }
  // Somebody new in a place. A game that knows its people gives their name and leaves the rest to this.
  join(node, o = {}) {
    const { s } = this,
      not = [this.trade.node[node].name, ...this.at(node).map(p => p.name)],
      id = '~' + s.next++,
      p = { id, name: this.trade.name('folk', not), node, care: this.r(), coin: Math.floor(4 + 30 * this.r() ** 2), bread: 4 + Math.floor(4 * this.r()), ...o }; // prettier-ignore
    p.coin = this.trade.purses.take(node, p.coin); // it was in the place already
    s.folk[id] = p;
    // in a game that has just been read back nobody has asked yet who lives where (at): then they are found there with the others
    if (this.of === s.folk) (this.home[node] ??= []).push(p);
    return p;
  }
  // What two people are to each other: from 0, nothing, to 1, very close. It stays as it is.
  tie(p, q) {
    if (p.real && q.real && p.id !== q.id) return this.trade.residents.tie(p, q);
    return p.id === q.id ? 1 : p.node !== q.node ? 0 : hash(Math.min(num(p.id), num(q.id)), Math.max(num(p.id), num(q.id)), 1611) ** 2; // prettier-ignore
  }
  hungry(p) {
    return clamp(1 - p.bread / 3, 0, 1);
  }
  poor(p) {
    return clamp(1 - p.coin / 20, 0, 1);
  }
  // One of these for something that is the business of whoever has that post, where anybody is known to have it.
  whose(l, post) {
    const has = l.filter(p => p.post === post);
    return this.one(has.length ? has : l);
  }
  // How likely it is that somebody is seen: there is a guard who has eaten, one who hasn't, or nobody at all on the post.
  watched(node) {
    const o = this.s.post[node];
    return o && this.needs.day < o.until ? (o.fed ? 0.8 : 0.1) : 0.4;
  }

  // ---------------------------------------------------------------- what somebody does with what they have found
  // p could get at shed o. key: they have the key. Gives 'take', 'tell' or 'leave', and why, in numbers.
  decide(p, o, key = false) {
    const owner = this.person(o.who),
      grain = o.holds === 'grain',
      need = grain ? this.hungry(p) : this.poor(p),
      risk = this.watched(o.node) + (key ? 0 : 0.25),
      hurts = o.holds === 'savings' ? 0.65 : grain && o.why === 'family' ? 0.5 : 0.15,
      tie = owner ? this.tie(p, owner) : 0,
      gain = o.n > 0 ? 1.1 * need + 0.5 * (1 - p.care) : 0,
      cost = 0.7 * risk + (0.3 + p.care) * hurts + 0.5 * tie;
    const town = this.needs.price(o.node, 'food') / 2.6,
      wrong = o.holds === 'loot' ? 0.9 : grain ? (o.why === 'price' ? 0.9 : 0.4) * town : 0,
      speak = wrong * (0.4 + p.care) + 0.4 * (grain ? need : 0) - 0.9 * tie - 0.35; // telling on somebody is never easy
    return {
      does: gain - cost > Math.max(0, speak) ? 'take' : speak > 0 ? 'tell' : 'leave',
      need,
      risk,
      hurts,
      tie,
    };
  }
  // p has come across an animal that somebody is looking for. 'home': they bring it back; 'ransom': they tie it up and want coin for it; 'keep': a cat or
  // a dog, and nobody else at home. friend: what p is to whoever is looking.
  finds(p, node, { pet = false, friend = 0 } = {}) {
    const alone = hash(num(p.id), 3, 1613) < 0.35;
    if (pet && alone && friend < 0.5) return 'keep';
    return this.poor(p) + 0.5 * (1 - p.care) > 0.3 + 0.5 * this.watched(node) + 0.9 * friend + 0.3 * p.care ? 'ransom' : 'home'; // prettier-ignore
  }
  // p would sell what is not theirs to sell, and say that it was lost: out of want for the most part. Once they have been paid they are not in want.
  sells(p) {
    return this.poor(p) + 0.9 * (1 - p.care) > 0.95;
  }
  // Does it. Gives back what became of it.
  meets(p, o, key = false) {
    const { does } = this.decide(p, o, key);
    if (does === 'take') this.rob(o, p);
    else if (does === 'tell') this.open(o, p.name);
    return does;
  }
  // p helps themselves. Grain is eaten. Coin has to be put somewhere, and that is the next shed.
  rob(o, p) {
    const owner = this.person(o.who),
      n = o.n;
    o.had = [o.holds, n];
    if (o.holds === 'grain') p.bread += n;
    else {
      const old = this.s.sheds.find(q => q.who === p.id && !q.over && q.holds === 'loot');
      if (old) old.n += n;
      else this.#put(p, 'loot', n, { from: o.holds === 'loot' ? o.from : o.who });
    }
    o.n = 0;
    o.holds = 'nothing';
    o.thief = p.id;
    if (!owner || owner.gone) return;
    // whoever was robbed wants to know who it was, unless they would have to say of what
    const said = !(o.from || o.why === 'price');
    if (!said) return;
    const a = this.needs.robbed(o, owner, p.id),
      { owns } = this.trade,
      had = Math.floor(n),
      place = this.trade.node[o.node],
      e = this.trade.note('robbed a shed', place, { node: o.node, by: p.id, name: p.name, to: owner.id, of: owner.name, what: o.had[0] === 'grain' ? 'grain' : 'coin', n: had, quiet: true, w: 0 }); // prettier-ignore
    if (a && e) a.e = e.id;
    if (e) owns.taken({ by: p.id, to: owner.id, what: e.what, n: had, why: e.id, saw: owns.r() < 0.5 * this.watched(o.node) ? [this.at(o.node).find(q => q !== p && q !== owner)?.id].filter(Boolean) : [] }); // prettier-ignore
  }
  #put(p, holds, n, more) {
    const o = {
      id: this.s.next++,
      node: p.node,
      who: p.id,
      holds,
      n,
      day: this.needs.day,
      known: {},
      ...more,
    };
    this.s.sheds.push(o);
    return o;
  }
  // Everybody hears what is in there. by: a name, or 'you'. Grain goes to the town, coin to whoever it belonged to, and the owner has to live with it.
  open(o, by) {
    const { trade } = this,
      node = trade.node[o.node],
      N = trade.s.nodes[o.node],
      owner = this.person(o.who);
    o.over = this.needs.day;
    o.by = by;
    o.had = [o.holds, o.n];
    if (o.holds === 'grain') {
      const keeps = o.why === 'family' ? Math.floor(o.n / 3) : 0; // nobody takes the last of it from children
      this.needs.put(o.node, 'food', o.n - keeps);
      N.hunger = Math.max(0, N.hunger - 0.012 * (o.n - keeps));
      if (owner) {
        owner.bread += keeps;
        if (!keeps) owner.gone = 'shame';
      }
      for (const a of this.s.asks)
        if (a.kind === 'dear' && a.node === o.node && !a.over && this.needs.price(o.node, 'food') < 1.3) this.needs.end(a, by === 'you' ? 'you' : 'other'); // prettier-ignore
      trade.note('hoard found', node, {
        by,
        to: o.node,
        name: owner?.name,
        soul: owner?.id,
        why: because(o.e),
        w: 1,
      });
    } else if (o.holds === 'loot') {
      const q = this.person(o.from);
      if (q && !q.gone) q.coin += o.n;
      else trade.purses.put(o.node, o.n);
      if (owner) {
        // there are people who will still have them
        const G = trade.s.gangs.toSorted((a, b) => Math.hypot(a.x - node.x, a.z - node.z) - Math.hypot(b.x - node.x, b.z - node.z))[0]; // prettier-ignore
        if (G && owner.care < 0.5) {
          const m = trade.man(1, { n: owner.name });
          if (!owner.real) owner.gone = 'robber';
          if (!owner.real || trade.residents.lets(owner, m.i, 'robber')) G.men.push(m);
        } else owner.gone = 'caught';
      }
      for (const a of this.s.asks) if (a.kind === 'who' && a.thief === o.who && !a.over) this.needs.end(a, by === 'you' ? 'you' : 'other'); // prettier-ignore
      if (owner) trade.owns.settles(owner.id, o.from);
      trade.note('thief found', node, { by, to: o.node, name: owner?.name, soul: owner?.id, w: 1 });
    }
    o.n = 0;
    o.holds = 'nothing';
    if (owner?.gone)
      for (const a of this.s.asks) if (a.who === owner.id && !a.over) this.needs.end(a, 'late');
    return o;
  }
  // Somebody says that the grain, or the stolen coin, is in the shed of a person with that name. True if it was.
  accuse(node, name, by) {
    const o = this.s.sheds.find(
      o => o.node === node && !o.over && (o.holds === 'grain' || o.holds === 'loot') && this.person(o.who)?.name === name, // prettier-ignore
    );
    return o ? this.open(o, by) : null;
  }
  // What p knows about the sheds of the place: { shed, name }, and the name may be wrong.
  knows(p) {
    return this.s.sheds
      .filter(o => !o.over && p.id !== o.who && o.known[p.id] && ['grain', 'loot'].includes(o.holds))
      .map(o => ({ shed: o, name: this.person(o.known[p.id])?.name }))
      .filter(o => o.name);
  }

  // ---------------------------------------------------------------- once a day
  dawn() {
    const { s, needs, trade } = this,
      { purses } = trade,
      lost = o => (o.holds === 'savings' || o.holds === 'loot') && !o.over && purses.put(o.node, o.n);
    // where it is known by now who lives there, those who were made up before had never been there, unless the traveller has spoken to one
    const made = (id, node) => id?.[0] === '~' && !!trade.residents.at(node)?.length;
    s.asks = s.asks.filter(a => a.met || a.taken || a.kind === 'wild' || !made(a.who, a.node));
    s.sheds = s.sheds.filter(o => !made(o.who, o.node) || s.asks.some(a => a.shed === o.id) || lost(o));
    for (const n of trade.set.nodes) {
      if (n.kind === 'farm') continue;
      const N = trade.s.nodes[n.id],
        here = this.at(n.id);
      if (needs.folk(n) < 7 || trade.residents.own(n.id)) continue;
      while (here.length < EACH && !trade.residents.at(n.id)) here.push(this.join(n.id));
      const price = needs.price(n.id, 'food'),
        full = needs.spare(n.id, 'food') > 0;
      // those who really live there earn and eat where they live
      for (const p of here) {
        if (p.real) continue;
        purses.gives(n.id, p, Math.min(60 - p.coin, 0.5 + 1.6 * hash(num(p.id), 7, 1612)));
        for (let i = 0; i < 2 && p.bread < 6 && full && p.coin >= price; i++) {
          p.bread++;
          purses.gives(n.id, p, -price);
        }
        if (p.coin > 12) purses.gives(n.id, p, -0.15 * (p.coin - 12)); // whoever has more finds things to buy with it
        p.bread = Math.round(Math.max(0, p.bread - 1) * 10) / 10;
      }
      this.#hoard(n, N, here, price);
    }
    for (const o of s.sheds) if (!o.over) this.#day(o);
    for (const o of s.sheds) if (o.n < 1) lost(o);
    s.sheds = s.sheds.filter(o => (o.over ? needs.day - o.over < KEEPS : o.n >= 1 || s.asks.some(a => a.shed === o.id))); // prettier-ignore
    const used = new Set([...s.sheds.flatMap(o => [o.who, o.from, o.thief]), ...s.asks.flatMap(a => [a.who, a.thief, a.foeId, a.holder])]); // prettier-ignore
    for (const p of Object.values(s.folk))
      if (p.gone && !used.has(p.id)) {
        purses.put(p.node, p.coin);
        delete s.folk[p.id];
        this.of = null;
      }
  }
  // Grain is getting dear. Whoever has coin and no scruples buys it up; whoever has been hungry before puts some away.
  #hoard(n, N, here, price) {
    const { s, needs } = this;
    let mine = s.sheds.filter(o => o.node === n.id && !o.over);
    if (price > 0.95 && needs.spare(n.id, 'food') > 4 && !mine.some(o => o.holds === 'grain')) {
      const can = here.filter(p => p.coin > 7 * price && !mine.some(o => o.who === p.id)),
        rich = can.filter(p => p.care < 0.45).sort((a, b) => b.coin - a.coin)[0],
        p = rich ?? can.filter(p => p.care > 0.6).sort((a, b) => a.bread - b.bread)[0];
      if (p) {
        const k = Math.min(20, Math.floor(p.coin / price), needs.spare(n.id, 'food'));
        needs.put(n.id, 'food', -k);
        this.trade.purses.gives(n.id, p, -k * price);
        this.#put(p, 'grain', k, { why: rich ? 'price' : 'family', ...(N.hungry && { e: N.hungry }) }); // put away because the town went hungry, where it did
      }
    }
    for (const p of here)
      if (
        p.coin > 34 &&
        !here.some(q => q !== p && q.real && q.house === p.house && mine.some(o => o.who === q.id)) && // one shed to a house
        !mine.some(o => o.who === p.id) &&
        mine.filter(o => o.holds === 'savings').length < 2
      ) {
        const k = Math.floor(p.coin * (p.real ? 0.4 : 0.7)); // a real house has rent to pay
        p.coin -= k;
        this.#put(p, 'savings', k);
        mine = s.sheds.filter(o => o.node === n.id && !o.over); // two in a place are enough
      }
  }
  #day(o) {
    const { needs } = this,
      whose = this.person(o.who),
      owner = whose?.gone ? null : whose, // what somebody hid who has gone since stays where it is
      price = needs.price(o.node, 'food'),
      here = this.at(o.node).filter(p => p !== owner);
    if (o.holds === 'grain') {
      if (o.why === 'price' && (price > 2.3 || (price < 1 && needs.day - o.day > 6))) {
        // worth selling now, or not worth keeping any more
        needs.put(o.node, 'food', o.n);
        if (owner) this.trade.purses.gives(o.node, owner, o.n * price);
        o.n = 0;
      } else if (o.why === 'family' && owner && owner.bread < 3) {
        const k = o.n < 6 ? o.n : 3;
        o.n -= k;
        owner.bread += k;
      }
    } else if (o.holds === 'loot' && owner && owner.coin < 10) {
      const k = Math.min(2, o.n);
      o.n -= k;
      owner.coin += k; // spent, a little at a time, and people see the new coat
    } else if (o.holds === 'savings' && (!owner || needs.day - o.day > 90)) {
      // whoever clears out the place finds it; and nobody saves for ever
      if (owner) owner.coin += o.n;
      else this.trade.purses.put(o.node, o.n);
      o.n = 0;
    } else if (o.holds === 'savings' && owner.coin < 10) {
      const k = Math.min(10, o.n);
      o.n -= k;
      owner.coin += k; // that is what they were put away for
    }
    if (o.n < 1 || !here.length) return;
    // sacks at night, or a new coat: somebody sees it, and a third of the time takes it for somebody else
    if (o.holds !== 'savings' && this.r() < (o.holds === 'grain' ? 0.12 : 0.06)) {
      const p = this.one(here);
      if (o.from !== p.id) o.known[p.id] ??= this.r() < 0.3 && here.length > 1 ? this.one(here.filter(q => q !== p)).id : o.who; // prettier-ignore
    }
    // and whoever knows, and is right, thinks about it every evening
    for (const p of here) if (!o.over && o.known[p.id] === o.who && this.meets(p, o) !== 'leave') return;
  }
}

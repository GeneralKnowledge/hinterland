// Letters of people who are nobody in particular. They are put into a box in the city, and go with whoever drives a cart to the place they are for; an answer comes back
// with the next cart from there. Nothing is quicker than the cart: robbed on the way, it brings neither the letter nor the coin that was in it, and whoever robbed it
// has both. What rulers write goes with a bird and is letters.js.
// They write to those who have left. Whoever goes away from a city for good is followed here from the road into the place where they settle (residents.js), under
// whatever name the book of what happened to whom (memory.js) has them there. So the one who gets a letter is the same person who once left.
//
// On where a game sets `set.mail`. Plain data in trade.s.mail:
//   next, apart: [{ is: id now, name, from: node, day }] who has left and is still thought of
//   box: { node: [letter] } waiting for a cart, on: { id of a party: [letter] }, log: { node: [the last ones that came there or were lost] }
//   a letter { id, from, to: nodes, by, whom: ids, name, other: how the two are called, kind, day, coin, of, back: it is an answer, gone, there, lost: who has it, read }
//   kinds: 'well' how are you, 'asks' we have nothing to eat, 'sends' here is what I can spare, 'cannot', 'died' somebody (of) is dead, 'glad'
// on(what, letter): 'written', 'came', 'lost', for whoever tells the city. Chance from the stream 'mail'.
const MOST = 40, // who are remembered as gone
  OLD = 400, // days until nobody writes to somebody any more
  WAITS = 30, // that a letter lies in the box for want of a cart
  LOG = 8,
  FULL = 14,
  { min, floor, round } = Math;

export class Mail {
  constructor(trade) {
    this.trade = trade;
    this.on = () => {};
  }
  get s() {
    return (this.trade.s.mail ??= { next: 1, apart: [], box: {}, on: {}, log: {} });
  }
  r() {
    return this.trade.r('mail');
  }
  box(node) {
    return (this.s.box[node] ??= []);
  }
  log(node) {
    return (this.s.log[node] ??= []);
  }
  is(id) {
    const p = id && this.trade.residents.person(id);
    return p && !p.gone ? p : null;
  }

  // ---- who has gone where (residents.js says so)
  left(id, name, from) {
    if (this.trade.node[from]?.kind !== 'city') return;
    const { s } = this;
    s.apart = [...s.apart.filter(a => a.is !== id), { is: id, name, from, day: floor(this.trade.day) }].slice(-MOST); // prettier-ignore
  }
  settled(was, id) {
    for (const a of this.s.apart) if (a.is === was) a.is = id;
  }
  // Those who once lived there and have a place somewhere else now.
  away(from) {
    return this.s.apart.map(a => ({ ...a, p: a.from === from ? this.is(a.is) : null })).filter(a => a.p && a.p.node !== from); // prettier-ignore
  }

  // ---- writing
  // o: { from, by, whom, kind, coin, of }. The coin is out of the writer's house from now on.
  write(o) {
    const { trade } = this,
      p = this.is(o.by),
      q = this.is(o.whom),
      box = this.box(o.from);
    if (!p || !q || q.node === o.from || !trade.node[q.node] || box.length >= FULL || box.some(l => l.by === o.by && l.whom === o.whom)) return null; // prettier-ignore
    const coin = round(min(o.coin ?? 0, p.coin) * 4) / 4,
      l = { id: this.s.next++, to: q.node, name: p.name, other: q.name, day: floor(trade.day), ...o, ...(coin > 0 ? { coin } : { coin: undefined }) }; // prettier-ignore
    if (coin > 0) p.coin -= coin;
    box.push(l);
    this.on('written', l);
    return l;
  }
  // Every morning in each city somebody may have a reason to write to somebody who has left.
  dawn() {
    const { trade, s } = this,
      day = floor(trade.day);
    s.apart = s.apart.filter(a => day - a.day < OLD);
    for (const id of trade.sides) {
      const from = trade.set.sides[id].seat;
      for (const l of [...this.box(from)]) if (day - l.day > WAITS) this.#back(l, from);
      const [u, v, w] = [this.r(), this.r(), this.r()],
        l = u < 0.45 ? this.away(from) : [];
      if (!l.length) continue;
      const a = l[floor(v * l.length)],
        // whoever thinks of them most; in a city where nobody does, any of those one knows
        near = (trade.residents.at(from) ?? []).map(p => [trade.lives.feels(p.id, a.is), p]).filter(([f]) => f > 0.12), // prettier-ignore
        p = near.length ? near.reduce((x, y) => (y[0] > x[0] ? y : x))[1] : trade.residents.any(from, w);
      if (!p || p.gone) continue;
      this.write({ from, by: p.id, whom: a.is, kind: p.coin < 1.5 || p.bread < 0.5 ? 'asks' : 'well' });
    }
    // what a cart that is no more had with it
    for (const id in s.on) if (!trade.party(+id)) this.lost(+id, null);
  }
  // Somebody takes one out of the box to bring it themselves, or puts one in that was found.
  takes(node, id) {
    const l = this.box(node).find(l => l.id === id);
    if (!l) return null;
    this.s.box[node] = this.box(node).filter(o => o !== l);
    l.gone = floor(this.trade.day);
    return l;
  }
  puts(node, l) {
    delete l.lost;
    l.day = floor(this.trade.day);
    this.box(node).push(l);
  }
  #back(l, node) {
    this.s.box[node] = this.box(node).filter(o => o !== l);
    const p = this.is(l.by);
    if (l.coin && p) p.coin += l.coin;
    else if (l.coin) this.trade.purses.put(node, l.coin);
  }

  // ---- on the way
  // A cart sets out from a place, or turns round there: whatever is for where it goes is put on it.
  sets(p, at, to) {
    const box = this.s.box[at],
      l = box?.filter(l => l.to === to);
    if (!l?.length || p.robbed || p.stripped) return;
    this.s.box[at] = box.filter(l => l.to !== to);
    for (const o of l) o.gone = floor(this.trade.day);
    (this.s.on[p.id] ??= []).push(...l);
  }
  arrives(p, node) {
    const { on } = this.s,
      l = on[p.id]?.filter(l => l.to === node);
    if (!l?.length) return;
    on[p.id] = on[p.id].filter(l => l.to !== node);
    if (!on[p.id].length) delete on[p.id];
    for (const o of l) this.comes(o);
  }
  // Whoever has the cart now has these too. by: the id of a gang, 'you', or nobody.
  lost(id, by) {
    const { trade, s } = this,
      l = s.on[id] ?? [];
    delete s.on[id];
    let coin = 0;
    for (const o of l) {
      coin += o.coin ?? 0;
      delete o.coin;
      o.lost = by ?? 'the road';
      this.#keeps(o, o.back ? o.to : o.from);
      this.on('lost', o);
    }
    const g = trade.gang(by);
    if (g) g.coin = (g.coin ?? 0) + coin;
    else if (by !== 'you' && coin && l[0]) trade.purses.put(l[0].to, coin);
    return { letters: l, coin: by === 'you' ? coin : 0 };
  }
  #keeps(l, node) {
    this.s.log[node] = [...this.log(node), l].slice(-LOG);
  }

  // ---- and there
  // Somebody has it read to them. What is in it is theirs, and they may write back.
  comes(l) {
    const { trade } = this,
      q = this.is(l.whom);
    l.there = floor(trade.day);
    this.#keeps(l, l.to);
    if (!q) {
      if (l.coin) trade.purses.put(l.to, l.coin);
      return this.on('came', l);
    }
    if (l.coin) q.coin += l.coin;
    const is = { well: { good: 0.4, relief: 0.2 }, asks: { hurt: 0.2, loss: 0.2 }, sends: { good: 0.8, relief: 0.7 }, cannot: { loss: 0.3 }, died: { loss: 0.6 }, glad: { good: 0.4 } }[l.kind]; // prettier-ignore
    trade.lives.happened({ who: [l.whom], thing: `a letter from ${l.name}`, did: 'read', ...is, place: trade.node[l.to].name }); // prettier-ignore
    if (l.kind === 'sends') trade.lives.happened({ who: [l.whom], to: l.by, did: 'shared', living: 1, good: 0.6, relief: 0.6, place: trade.node[l.to].name, keep: 9 }); // prettier-ignore
    this.on('came', l);
    if (l.back) return;
    const kind = l.kind === 'asks' ? (q.coin > 3 && q.care + this.r() > 0.6 ? 'sends' : 'cannot') : this.r() < 0.6 ? 'glad' : null; // prettier-ignore
    if (kind) this.write({ from: l.to, by: l.whom, whom: l.by, kind, back: l.id, ...(kind === 'sends' && { coin: min(6, q.coin * 0.3) }) }); // prettier-ignore
  }
}

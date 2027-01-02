// The beasts of the farms that are not where they belong. What stands in every pen follows from whose it is (a game says: `herds`), and nothing is kept of it here.
// Only of one that robbers have driven off: whose it is, who has it now, and whether its owner knows. The pen gives no milk from her in the meantime.
//   trade.driven.herds(node) => [{ pen, owner, kinds: ['cow', ...] }]   set by the game: the pens there, and the head of each house
//   lacks(pen) => [numbers in kinds], extra(ids) => [kinds]   what is missing from a pen, and what those people have that came from somebody else's
//   trade.s.driven   [{ id, kind, name, pen, n, owner, by: who has it, node: where, cost: what they gave for it, e: the last deed of it, known, dead, day }]
// Robbers eat her, or sell her to somebody a good way off who has the coin and asks nothing, or asks and is told something. Somebody of the farm may see her
// there, and then it is between those two (owns.js).
// Who it was the owner knows if they were seen, if the tracks lead to a fire in the wood, or from whoever bought her (`#names`). Then they do one thing about it: let it
// be, tell the guards of the city (trade.want: a price, and men who are sent), or go with those who live near and fetch her, as long as she is in the camp. Those are
// people of the farms (`mind` of a man of theirs), and who falls there is dead at home. A gang that has been robbed of its robbery may come to that farm again, once.
//   more of a beast: gang: whose theft it was, named: the day the owner knew it, how: what they did about it, led: the party that brings her home
//   of a gang: sore: { node, e, day }
import { because } from './ledger.js';
import { own } from './herds.js';

const { hypot, min, max, floor } = Math,
  WORTH = { cow: 24, ox: 20, donkey: 14, goat: 7, pig: 6, sheep: 6 },
  NAMES = ['Daisy', 'Bluebell', 'Marigold', 'Primrose', 'Clover', 'Bracken', 'Cherry', 'Damson', 'Dapple', 'Nettle', 'Poppy', 'Tansy', 'Violet', 'Willow', 'Heather', 'Speckle'], // prettier-ignore
  RANGE = 3200, // metres that robbers drive a beast
  NEAR = 1500, // and how far off people are still neighbours
  SORE = 40, // days that a gang has such a thing in mind
  OLD = 500; // days that one is remembered

export class Driven {
  constructor(trade) {
    Object.assign(this, { trade, herds: () => [] });
  }
  get l() {
    return (this.trade.s.driven ??= []);
  }
  r() {
    return this.trade.r('driven');
  }
  get(id) {
    return this.l.find(o => o.id === +id);
  }
  lacks(pen) {
    return this.l.filter(o => o.pen === pen).map(o => o.n);
  }
  extra(ids) {
    return this.l.filter(o => !o.dead && ids.includes(o.by)).map(o => o.kind);
  }
  // For owns.js. Who bought her did it in good faith; the owner can only ask for her once they know where she is.
  get owned() {
    return {
      all: () => this.l.filter(o => !o.dead).map(o => [o.id, o.owner, o.by, o.known ? (o.cost ?? 0) : undefined, true]), // prettier-ignore
      gives: (id, to) => {
        const o = this.get(id);
        if (!o) return;
        const p = this.trade.owns.is(to),
          was = o.by;
        if (p) Object.assign(o, { owner: to, by: to, node: p.node, known: undefined, cost: 0 });
        else if (this.trade.owns.is(o.by)) o.owner = o.by;
        const b = was !== to && this.trade.owns.is(was);
        if (p && b && this.r() < 0.6) this.#says(o, p, b); // whoever gives her back says where they had her from
        // she stands where she always stood
        if (p && o.home === this.#house(p)) this.l.splice(this.l.indexOf(o), 1);
        else if (!this.trade.owns.is(o.owner)) o.dead = true;
      },
      what: id => this.get(id)?.kind,
      why: id => this.get(id)?.e, // how it came to light
      last: (id, e) => {
        const o = e && this.get(id),
          [q, b] = o ? [this.trade.owns.is(o.owner), this.trade.owns.is(o.by)] : [];
        if (!o) return;
        o.e = e.id;
        if (q && b && this.r() < 0.4) this.#says(o, q, b); // it was none of their doing, they say, and whose it was
      },
      renamed: (a, b) => {
        for (const o of this.l) for (const k of ['owner', 'by']) if (o[k] === a) o[k] = b;
      },
    };
  }
  #house(p) {
    return `${p.node} ${p.house}`;
  }
  #note(kind, o, node, more) {
    const e = this.trade.note(kind, this.trade.node[node] ?? this.trade.nearNode(more.at), { node, what: o.kind, name: o.name, why: because(o.e), ...more, at: undefined }); // prettier-ignore
    if (e) o.e = e.id;
    return e;
  }
  dawn() {
    const { trade } = this;
    for (const g of trade.s.gangs) if (!trade.s.parties.some(p => p.gang === g.id) && !g.held && g.men.length > 1) this.#drives(g); // prettier-ignore
    for (const o of [...this.l]) this.#day(o);
  }
  // Robbers come in the night for the best there is. Not often: a farm has dogs and sons.
  #drives(g) {
    const { trade } = this,
      { owns } = trade;
    const day = floor(trade.day);
    if (g.sore && day - g.sore.day > SORE) delete g.sore;
    const again = g.sore && day - g.sore.day > 3 && this.r() < 0.1 ? g.sore : null;
    if ((!again && this.r() > 0.01 + (g.loot < 0 ? 0.02 : 0)) || this.l.some(o => o.by === g.id)) return null;
    const l = trade.set.nodes
      .filter(n => (again ? n.id === again.node : n.kind === 'farm' && hypot(n.x - g.x, n.z - g.z) < RANGE))
      .flatMap(n =>
        this.herds(n.id).flatMap(h => h.kinds.map((kind, n) => ({ kind, n, pen: h.pen, owner: h.owner }))),
      )
      .filter(o => WORTH[o.kind] && owns.is(o.owner) && !this.lacks(o.pen).includes(o.n));
    if (!l.length) return null;
    const at = l[floor(this.r() * l.length)],
      o = l.filter(q => q.pen === at.pen).sort((a, b) => WORTH[b.kind] - WORTH[a.kind])[0];
    if (again) delete g.sore;
    return this.robs(g, o, again?.e);
  }
  // g drives off o: { kind, n, pen, owner }.
  robs(g, { kind, n, pen, owner }, e0 = g.why) {
    const { trade } = this,
      { owns, residents, lives } = trade,
      q = owns.is(owner),
      name = NAMES[floor(own(`${pen} ${n}`, 71) * NAMES.length)],
      o = {
        id: trade.s.next++,
        kind,
        name,
        pen,
        n,
        owner,
        by: g.id,
        gang: g.id,
        home: this.#house(q),
        day: floor(trade.day),
      };
    this.l.push(o);
    const e = this.#note('took the beast', o, q.node, {
      by: g.id,
      to: owner,
      of: q.name,
      w: 1,
      why: because(e0),
    });
    lives.happened({ who: [owner, ...residents.kin(owner).slice(0, 3).map(k => k.id)], thing: name, did: 'lost', loss: 0.5, place: trade.node[q.node]?.name }); // prettier-ignore
    // a dog, or somebody who could not sleep
    if (e && this.r() < 0.2) this.#names(o, q, 'seen');
    return o;
  }
  // Whoever bought her, b, names those who sold her; and the owner does what there is to do at once, for she may be home again and forgotten tomorrow.
  #says(o, q, b) {
    const g = this.trade.gang(o.gang);
    if (!g || o.named !== undefined) return;
    this.#names(o, q, 'buyer', b);
    this.#acts(o, q, g);
  }
  // The owner knows now who it was. how: 'seen', 'tracks' or 'buyer', and then who: the one who said it.
  #names(o, q, how, who) {
    const { trade } = this,
      { owns, residents, lives } = trade,
      g = trade.gang(o.gang);
    if (o.named !== undefined || !g) return;
    o.named = floor(trade.day);
    const e = this.#note('knew the robbers', o, q.node, { by: q.id, of: q.name, to: g.id, how, ...(who && { who: who.name, mind: who.id }), w: 1 }); // prettier-ignore
    lives.happened({ who: [q.id], thing: g.id, did: 'was robbed by', hurt: 0.4 });
    // whoever led them is asked for it on the day they are somebody's neighbour again, however late that is (owns.js)
    const by = g.men.find(m => owns.awaits(m.i));
    if (by) owns.taken({ by: by.i, to: q.id, what: 'coin', n: WORTH[o.kind], worth: WORTH[o.kind], why: e?.id, saw: [q.id] }); // prettier-ignore
    // one of them grew up there, or has people there
    for (const m of g.men) {
      const k = residents.whose(m.i).find(k => k.p && k.id !== q.id && (k.p.node === q.node || k.p.node === trade.node[q.node]?.to)); // prettier-ignore
      if (!k || this.r() > 0.6) continue;
      owns.answers(q, k.p, m.n, { what: o.kind, worth: WORTH[o.kind], why: because(e?.id) });
      break;
    }
  }
  // And does something about it, one thing, by who they are and whom they have.
  #acts(o, q, g) {
    const { trade } = this,
      bold = own(q.id, 73),
      n = trade.node[q.node];
    if (o.by === g.id && !o.dead && bold > 0.6 && this.#goes(o, q, g, n)) return;
    this.#tells(o, q, g, n, bold);
  }
  #tells(o, q, g, n, bold = 1) {
    const { trade } = this;
    if (bold < 0.15) {
      o.how = 'nothing';
      return this.#note('let the robbers be', o, n.id, { by: q.id, of: q.name, to: g.id, w: 0 });
    }
    o.how = 'guards';
    const { side } = trade.s.nodes[n.id],
      e = this.#note('told the guards', o, n.id, { by: q.id, of: q.name, to: g.id, side, w: 1 });
    trade.want(side, g.id, 1, n.x, n.z, e?.id);
  }
  // Whoever lives near and would come along. They are as many as the robbers, or nobody goes.
  #goes(o, q, g, n) {
    const { trade } = this,
      { residents, lives } = trade,
      fit = p => p.adult && p.years < 62 && p.free,
      l = trade.set.nodes
        .filter(m => m.kind === 'farm' && hypot(m.x - n.x, m.z - n.z) < NEAR)
        .flatMap(m => residents.at(m.id) ?? [])
        .filter(p => p.id !== q.id && fit(p))
        .map(p => [p, own(p.id, 79) + lives.feels(p.id, q.id) + (p.house === q.house ? 0.4 : 0)])
        .filter(([, k]) => k > 0.6)
        .sort((a, b) => b[1] - a[1])
        .map(([p]) => p),
      men = [...(fit(q) ? [q] : []), ...l].slice(0, max(4, min(7, g.men.length + 1)));
    if (men.length < max(3, g.men.length)) return false;
    const p = trade.out('hunters', trade.s.nodes[n.id].side, n, {
      after: g.id,
      goal: [g.x, g.z],
      tip: [g.x, g.z],
      since: trade.day,
      rank: 0,
      militia: true,
      beast: o.id,
      men: men.map(p => trade.man(1, { n: p.name, mind: p.id })),
    });
    if (!p) return false;
    o.how = 'went';
    p.why = this.#note('went for the beast', o, n.id, { by: q.id, of: q.name, to: g.id, n: men.length, names: men.slice(0, 3).map(p => p.name), w: 2 })?.id; // prettier-ignore
    for (const m of men) if (m !== q) lives.happened({ who: [q.id], thing: m.id, living: 1, did: 'was not let down by', good: 0.3, relief: 0.2 }); // prettier-ignore
    return true;
  }
  #of(p) {
    const o = this.get(p.beast),
      q = o && this.trade.owns.is(o.owner);
    return q ? { o, q, n: this.trade.node[q.node] } : null;
  }
  // They stand where the fire is. there: the robbers as well; out: they are on a road just now, and the fire is theirs. True if there is nobody to fight.
  finds(p, g, there, out) {
    const f = this.#of(p),
      here = f && g && f.o.by === g.id && !f.o.dead;
    if (here && there) return false;
    if (here && out) this.#leads(p, f, g, 'nobody');
    else if (f) {
      this.#note('came too late', f.o, f.q.node, { by: f.q.id, of: f.q.name, to: p.after, how: f.o.dead ? 'eaten' : f.o.by !== f.o.gang ? 'sold' : 'gone', w: 1 }); // prettier-ignore
      if (g) this.#tells(f.o, f.q, g, f.n);
    }
    return true;
  }
  #leads(p, { o, q }, g, how, why) {
    o.led = p.id;
    const e = this.#note('fetched the beast', o, q.node, { by: q.id, of: q.name, to: g.id, how, w: 2, ...(why && { why: because(why) }) }); // prettier-ignore
    g.sore = { node: q.node, e: e?.id, day: floor(this.trade.day) };
  }
  // For the news of a fight: whose neighbours the winners (folk) or the losers (folk2) were.
  sent(won, lost) {
    const [a, b] = [won, lost].map(p => (p.beast && this.#of(p)?.q.name) || undefined);
    return { ...(a && { folk: a }), ...(b && { folk2: b }) };
  }
  // It has come to blows at the fire. won: whether the farmers did; e: that fight.
  fought(p, gang, won, e) {
    const f = this.#of(p),
      g = this.trade.gang(gang);
    if (!f || p.tip || !g) return; // on the road there it was only a fight
    if (won) {
      if (f.o.by === g.id && !f.o.dead && f.o.led === undefined) this.#leads(p, f, g, 'fight', e?.id);
      return;
    }
    delete p.beast; // they have given her up
    if (f.o.led === p.id) delete f.o.led;
    const b = this.#note('was beaten off', f.o, f.q.node, { by: g.id, to: f.q.id, of: f.q.name, w: 1, why: because(e?.id) }); // prettier-ignore
    if (this.r() < 0.5) g.sore = { node: f.q.node, e: b?.id, day: floor(this.trade.day) };
  }
  #day(o) {
    const { trade } = this,
      { owns } = trade,
      day = floor(trade.day),
      g = trade.gang(o.by),
      q = owns.is(o.owner);
    if (day - o.day > OLD) return void this.l.splice(this.l.indexOf(o), 1);
    if (o.led !== undefined) return void (trade.party(o.led) || (q ? this.#home(o, q) : (o.dead = true)));
    const G = o.how === undefined && q && trade.gang(o.gang);
    if (G && o.named === undefined && o.by === G.id && !o.dead && this.r() < 0.12)
      this.#names(o, q, 'tracks');
    if (G && o.named !== undefined) this.#acts(o, q, G);
    if (o.pen && o.dead !== true && day - o.day > 40 && q && q.coin > 10) this.#another(o, q);
    if (o.dead) return;
    if (!g) {
      const p = owns.is(o.by);
      // whoever had her is no more: she belongs to somebody
      if (!p && !owns.awaits(o.by)) return q ? this.#home(o, q) : void (o.dead = true);
      if (p && p.id !== o.owner && !o.known && q) this.#seen(o, p, q);
      return;
    }
    if (day - o.day < 2) return;
    const p = this.r() < 0.3 && this.#buyer(o, g, q);
    if (p) return void this.#sells(o, g, p);
    if (day - o.day > 9 || this.r() < (g.loot < -8 ? 0.25 : 0.04)) {
      this.#note('ate the beast', o, undefined, { at: g, node: trade.nearNode(g)?.id, by: g.id, to: o.owner, of: q?.name, w: 0 }); // prettier-ignore
      g.loot += WORTH[o.kind] * 0.5;
      o.dead = 1;
    }
  }
  #buyer(o, g, q) {
    const { trade } = this,
      l = trade.set.nodes
        .filter(n => n.kind !== 'city' && n.id !== q?.node && hypot(n.x - g.x, n.z - g.z) < 2 * RANGE)
        .flatMap(n => trade.needs?.people.at(n.id) ?? trade.residents.at(n.id) ?? [])
        .filter(p => p.coin > WORTH[o.kind] * 0.4 && p.id !== o.owner);
    return l[floor(this.r() * l.length)];
  }
  #sells(o, g, p) {
    const n = floor(min(WORTH[o.kind] * 0.6, p.coin * 0.8));
    p.coin -= n;
    g.coin = (g.coin ?? 0) + n;
    Object.assign(o, { by: p.id, node: p.node, cost: n });
    this.#note('sold the beast on', o, p.node, { by: g.id, to: p.id, of: p.name, n, w: 1 });
  }
  // Somebody of the farm is on the road, or the carter says something about a beast with one white ear.
  #seen(o, p, q) {
    const { node } = this.trade,
      a = node[q.node],
      b = node[p.node],
      far = a && b ? hypot(a.x - b.x, a.z - b.z) : 9999;
    if (this.r() > max(0.008, min(0.1, 90 / max(1, far)))) return;
    o.known = floor(this.trade.day);
    this.#note('saw the beast again', o, p.node, { by: q.id, of: q.name, to: p.id, who: p.name, w: 1 });
  }
  #home(o, q) {
    this.#note('the beast came home', o, q.node, { to: q.id, of: q.name, w: 1 });
    this.trade.lives.happened({ who: [q.id], thing: o.name, did: 'got back', good: 0.5, relief: 0.6 });
    this.owned.gives(o.id, q.id);
  }
  // Nobody can do without for ever. The coin goes to where they buy.
  #another(o, q) {
    const { trade } = this,
      n = floor(min(WORTH[o.kind] * 0.7, q.coin * 0.6)),
      at = trade.node[q.node]?.to ?? q.node;
    if (this.r() > 0.06 || n < WORTH[o.kind] * 0.3) return;
    q.coin -= n;
    trade.purses.put(at, n);
    this.#note('bought another', o, q.node, { by: q.id, of: q.name, n, w: 0 });
    // the old one may be somewhere yet
    delete o.pen;
    delete o.home;
    if (o.dead) this.l.splice(this.l.indexOf(o), 1);
  }
  // Those robbers are no more: see 'broken' in follows.js.
  freed(gang, e) {
    for (const o of this.l.filter(o => o.by === gang && !o.dead && o.led === undefined)) {
      const q = this.trade.owns.is(o.owner);
      o.e = e.id;
      if (q) this.#home(o, q);
      else o.dead = true;
    }
  }
}

// The beasts of the farms that are not where they belong. What stands in every pen follows from whose it is (a game says: `herds`), and nothing is kept of it here.
// Only of one that robbers have driven off: whose it is, who has it now, and whether its owner knows. The pen gives no milk from her in the meantime.
//   trade.driven.herds(node) => [{ pen, owner, kinds: ['cow', ...] }]   set by the game: the pens there, and the head of each house
//   lacks(pen) => [numbers in kinds], extra(ids) => [kinds]   what is missing from a pen, and what those people have that came from somebody else's
//   trade.s.driven   [{ id, kind, name, pen, n, owner, by: who has it, node: where, cost: what they gave for it, e: the last deed of it, known, dead, day }]
// Robbers eat her, or sell her to somebody a good way off who has the coin and asks nothing, or asks and is told something. Somebody of the farm may see her
// there, and then it is between those two (owns.js). Where one of the robbers is known by sight, it is their people who are asked.
import { because } from './ledger.js';
import { own } from './herds.js';

const { hypot, min, max, floor } = Math,
  WORTH = { cow: 24, ox: 20, donkey: 14, goat: 7, pig: 6, sheep: 6 },
  NAMES = ['Daisy', 'Bluebell', 'Marigold', 'Primrose', 'Clover', 'Bracken', 'Cherry', 'Damson', 'Dapple', 'Nettle', 'Poppy', 'Tansy', 'Violet', 'Willow', 'Heather', 'Speckle'], // prettier-ignore
  RANGE = 3200, // metres that robbers drive a beast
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
        const p = this.trade.owns.is(to);
        if (p) Object.assign(o, { owner: to, by: to, node: p.node, known: undefined, cost: 0 });
        else if (this.trade.owns.is(o.by)) o.owner = o.by;
        // she stands where she always stood
        if (p && o.home === this.#house(p)) this.l.splice(this.l.indexOf(o), 1);
        else if (!this.trade.owns.is(o.owner)) o.dead = true;
      },
      what: id => this.get(id)?.kind,
      why: id => this.get(id)?.e, // how it came to light
      last: (id, e) => e && this.get(id) && (this.get(id).e = e.id),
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
    if (this.r() > 0.01 + (g.loot < 0 ? 0.02 : 0) || this.l.some(o => o.by === g.id)) return null;
    const l = trade.set.nodes
      .filter(n => n.kind === 'farm' && hypot(n.x - g.x, n.z - g.z) < RANGE)
      .flatMap(n =>
        this.herds(n.id).flatMap(h => h.kinds.map((kind, n) => ({ kind, n, pen: h.pen, owner: h.owner }))),
      )
      .filter(o => WORTH[o.kind] && owns.is(o.owner) && !this.lacks(o.pen).includes(o.n));
    if (!l.length) return null;
    const at = l[floor(this.r() * l.length)],
      o = l.filter(q => q.pen === at.pen).sort((a, b) => WORTH[b.kind] - WORTH[a.kind])[0];
    return this.robs(g, o);
  }
  // g drives off o: { kind, n, pen, owner }.
  robs(g, { kind, n, pen, owner }) {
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
        home: this.#house(q),
        day: floor(trade.day),
      };
    this.l.push(o);
    const e = this.#note('took the beast', o, q.node, {
      by: g.id,
      to: owner,
      of: q.name,
      w: 1,
      why: because(g.why),
    });
    lives.happened({ who: [owner, ...residents.kin(owner).slice(0, 3).map(k => k.id)], thing: name, did: 'lost', loss: 0.5, place: trade.node[q.node]?.name }); // prettier-ignore
    lives.happened({ who: [owner], thing: g.id, did: 'was robbed by', hurt: 0.4 });
    // whoever led them is asked for it on the day they are somebody's neighbour again, however late that is (owns.js)
    const by = g.men.find(m => owns.awaits(m.i));
    if (by) owns.taken({ by: by.i, to: owner, what: 'coin', n: WORTH[kind], worth: WORTH[kind], why: e?.id, saw: [owner] }); // prettier-ignore
    // one of them grew up there, or has people there
    for (const m of g.men) {
      const k = residents.whose(m.i).find(k => k.p && k.id !== owner && (k.p.node === q.node || k.p.node === trade.node[q.node]?.to)); // prettier-ignore
      if (!k || this.r() > 0.6) continue;
      owns.answers(q, k.p, m.n, { what: kind, worth: WORTH[kind], why: because(e?.id) });
      break;
    }
    return o;
  }
  #day(o) {
    const { trade } = this,
      { owns } = trade,
      day = floor(trade.day),
      g = trade.gang(o.by),
      q = owns.is(o.owner);
    if (day - o.day > OLD) return void this.l.splice(this.l.indexOf(o), 1);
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
    for (const o of this.l.filter(o => o.by === gang && !o.dead)) {
      const q = this.trade.owns.is(o.owner);
      o.e = e.id;
      if (q) this.#home(o, q);
      else o.dead = true;
    }
  }
}

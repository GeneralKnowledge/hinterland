// What lies there and belongs to nobody any more, or nearly: what fell off a wagon, what somebody had on them when they died, a cart without its people, what
// whoever is playing has put down. Nothing of worth stays lying where people come by. The rule, for everybody alike:
//   theirs      as long as one of those it belongs to is with it, nobody touches it
//   kept        in a city, before its gates and where a patrol goes by, the guards take it in. For KEEP days it is there for whoever it belonged to: their next
//               cart takes it home. After that it is the city's
//   abandoned   anywhere else after ALONE days: then it is no theft any more, and whoever comes by has it
// Whoever is hungry, or a robber, does not wait for that, and if somebody sees it, it is theft. What a gang has lost is nobody's from the first hour.
// They really come for it: a band on the road stops, somebody from the nearest houses walks out, and it ends up in what they carry, in their house, in the
// stores of their town. No coin and no goods are made or lost by it, but for food that goes bad in the rain.
//   trade.lies.leave(x, z, { goods, coin, arms, cart, of: whose (a side, a gang, 'you'), from: the place })
// Plain data in trade.s.lies: { id, x, z, day, goods, coin, arms, cart, of, from, by: the band that has stopped for it, till: when they have it,
//   comes: { at, to, who }: somebody on foot, no: [bands that have left it alone] }, and in trade.s.kept what the guards of a city look after.
import { WORTH } from './purses.js';

const GOODS = ['wares', 'iron', 'wool', 'food', 'wood'], // the best first
  KEEP = 8,
  ALONE = 1.3,
  SEEN = 32, // metres from their way
  BACK = 14, // steps of a quarter of an hour somebody on foot needs, there and back again
  EACH = 8, // what one can carry, and what a cart holds
  HOLDS = 45,
  WHEELS = 6, // what a sound cart is worth to somebody
  WIDE = { city: 450, town: 55, farm: 30 }, // from the middle, in a city with what lies before its gates
  MOST = 40,
  TAKERS = new Set(['cart', 'patrol', 'gang', 'host', 'hunters']),
  { min, max, hypot, exp, floor } = Math,
  sum = o => Object.values(o ?? {}).reduce((a, v) => a + max(0, v), 0);

export class Lies {
  constructor(trade) {
    this.trade = trade;
    // a game knows more about both: metres to the nearest house, and 0..1 how much goes by
    this.ways = {
      people: (x, z) => min(...trade.set.nodes.map(n => hypot(n.x - x, n.z - z) - WIDE[n.kind])),
      busy: (x, z) => (trade.nearest(x, z).d < 25 ? 0.8 : 0),
    };
  }
  get list() {
    return (this.trade.s.lies ??= []);
  }
  get kept() {
    return (this.trade.s.kept ??= []);
  }
  worth(L) {
    return GOODS.reduce((n, k) => n + (L.goods[k] ?? 0) * WORTH[k], 0) + L.coin + 1.5 * L.arms + (L.cart ? WHEELS : 0); // prettier-ignore
  }
  leave(x, z, { goods = {}, coin = 0, arms = 0, cart, of, from } = {}) {
    const { trade, list } = this,
      had = list.find(L => L.of === of && !L.by && !L.comes && hypot(L.x - x, L.z - z) < 5),
      L = had ?? { id: 0, x, z, day: trade.day, goods: {}, coin: 0, arms: 0, of, from };
    for (const k of GOODS) if (goods[k] > 0.05) L.goods[k] = (L.goods[k] ?? 0) + goods[k];
    L.coin += max(0, coin);
    L.arms += max(0, arms);
    if (cart) L.cart = 1;
    if (had) return had;
    if (this.worth(L) <= 0) return null;
    L.id = trade.s.next++;
    list.push(L);
    if (list.length > MOST) this.#gone(list.reduce((a, b) => (this.worth(b) < this.worth(a) ? b : a)));
    return L;
  }
  // Somebody took all of it with their own hands: 'you'.
  taken(L, by) {
    const own = L.of === by;
    this.#gone(L);
    if (own) return;
    const { trade } = this,
      e = { by, to: L.from ?? L.of, n: Math.round(this.worth(L)), what: 'found', w: 0 };
    this.#said(L, e, true);
  }
  // The city whose guards look after it.
  guarded(L) {
    return (
      this.trade.set.nodes.find(n => n.kind === 'city' && hypot(n.x - L.x, n.z - L.z) < WIDE.city) ?? null
    );
  }
  // Is one of those it belongs to still with it? A game may know better (trade.withit): somebody hurt beside it, somebody on their way back.
  theirs(L) {
    const { trade } = this;
    if (L.of === 'you') return !!trade.you && hypot(trade.you.x - L.x, trade.you.z - L.z) < 25;
    return (
      !!trade.withit?.(L) ||
      trade.s.parties.some(p => this.#own(p, L) && p.kind !== 'flight' && this.#able(p) && hypot(p.x - L.x, p.z - L.z) < 60) // prettier-ignore
    );
  }
  // Did it belong to somebody the law speaks for? A gang is nobody.
  lawful(L) {
    return L.of === 'you' || this.trade.sides.includes(L.of);
  }
  // May anybody have it?
  abandoned(L) {
    return !this.lawful(L) || this.trade.day - L.day > ALONE;
  }
  #own(p, L) {
    return p.gang ? p.gang === L.of : p.side === L.of && (!L.from || p.from === L.from || p.to === L.from);
  }
  #able(p) {
    return p.men.some(m => m.hp > 0 && m.down === undefined); // whoever has to be carried picks nothing up (borne.js)
  }
  #gone(L) {
    this.trade.s.lies = this.list.filter(o => o !== L);
  }

  // ---- every quarter of an hour
  step() {
    const { trade } = this,
      { s } = trade;
    if (s.kept?.length) this.#asked();
    if (!s.lies?.length) return;
    const light = trade.light();
    for (const L of [...s.lies]) {
      if (L.by) {
        if (s.t < L.till) continue;
        const p = trade.party(L.by);
        L.by = L.till = undefined;
        if (p && !p.fight && this.#able(p) && (this.#own(p, L) || !this.theirs(L))) this.#loads(p, L);
        continue;
      }
      if (L.comes && s.t >= L.comes.at) {
        const c = L.comes;
        L.comes = undefined;
        if (!this.theirs(L)) this.#fetched(L, c);
        continue;
      }
      if (s.parties.some(p => this.#stops(p, L)) || L.comes || !light) continue;
      this.#walks(L);
    }
  }
  dawn() {
    const { trade } = this;
    for (const L of [...this.list]) {
      if (trade.day - L.day > 2 && L.goods.food) L.goods.food *= 0.8;
      if (this.worth(L) < (trade.day - L.day > 20 ? 2 : 0.5)) this.#gone(L); // the grass has it
    }
    for (const K of [...this.kept]) {
      if (trade.day - K.day < KEEP) continue;
      trade.s.kept = this.kept.filter(o => o !== K);
      const n = trade.node[K.city];
      this.#stores(K, K.city);
      if (this.worth(K) > 15)
        trade.note('nobody asked for it', n, {
          to: K.city,
          from: K.from,
          n: Math.round(this.worth(K)),
          w: 0,
        });
    }
  }

  // ---- those on the road
  #stops(p, L) {
    const { trade } = this;
    if (!TAKERS.has(p.kind) || p.own || p.fight || p.held || p.wait > 0 || p.down || p.job || p.feud || !this.#able(p)) return false; // prettier-ignore
    if (p.after && !p.homeward) return false; // they have somebody to catch
    const X = p.x - p.px,
      Z = p.z - p.pz,
      u = X || Z ? max(0, min(1, ((L.x - p.px) * X + (L.z - p.pz) * Z) / (X * X + Z * Z))) : 0;
    if (hypot(p.px + X * u - L.x, p.pz + Z * u - L.z) > SEEN || L.no?.includes(p.id)) return false;
    const mine = this.#own(p, L);
    if (!mine && this.theirs(L)) return false;
    // guards take it in; whoever it is nobody's for takes it; and of the others some cannot wait
    if (
      !mine &&
      p.kind !== 'patrol' &&
      !p.gang &&
      !this.abandoned(L) &&
      (this.guarded(L) || trade.r('lies') > 0.1 + 0.6 * (trade.s.nodes[p.from]?.hunger ?? 0))
    ) {
      // prettier-ignore
      (L.no ??= []).push(p.id);
      return false;
    }
    if (L.comes) L.comes = undefined; // they are quicker
    L.by = p.id;
    L.till = trade.s.t + 2;
    p.wait = max(p.wait ?? 0, 2);
    return true;
  }
  #loads(p, L) {
    const { trade } = this,
      mine = this.#own(p, L),
      city = !p.gang && p.kind === 'patrol' && !mine && this.lawful(L) && !!trade.s.sides[p.side],
      men = trade.borne.able(p).length,
      to = city ? { goods: {}, coin: 0, arms: 0, of: L.of, from: L.from } : null,
      load = to?.goods ?? p.load,
      e = { by: p.gang ?? p.side, to: L.from ?? L.of, n: Math.round(this.worth(L)), what: mine ? 'back' : city ? 'kept' : 'found', w: 0 }; // prettier-ignore
    let room = max(
      0,
      men * EACH + (p.kind === 'cart' || L.cart ? HOLDS : 0) - sum(p.load) - sum(p.found?.goods),
    );
    if (L.cart) {
      load.wood = (load.wood ?? 0) + 4; // it goes along, and is worth its wood in the end
      L.cart = undefined;
    }
    for (const k of GOODS) {
      const n = min(room, L.goods[k] ?? 0);
      if (n <= 0) continue;
      load[k] = (load[k] ?? 0) + n;
      if ((L.goods[k] -= n) < 0.05) delete L.goods[k];
      room -= n;
    }
    const at = to ?? p;
    at.coin = (at.coin ?? 0) + L.coin;
    if (to) to.arms += L.arms;
    else p.spoils = (p.spoils ?? 0) + L.arms;
    L.coin = L.arms = 0;
    if (to) (p.found ??= []).push(to);
    if (!sum(L.goods)) this.#gone(L);
    else (L.no ??= []).push(p.id);
    this.#said(L, e, !mine && !city, p);
  }
  // It is known what became of it, and if it was too soon and somebody saw, it was theft.
  #said(L, e, took, p) {
    const { trade } = this,
      early = took && !this.abandoned(L);
    if (early) e.what = 'stolen';
    const deed = trade.note('taken up', L, e);
    if (!early || !trade.s.sides[L.of] || e.by === L.of) return deed;
    const seen =
      this.ways.people(L.x, L.z) < 90 ||
      trade.s.parties.some(q => q !== p && this.#able(q) && hypot(q.x - L.x, q.z - L.z) < 130);
    if (seen) trade.crime(L.of, e.by, L.x, L.z, 0.2, null, deed);
    return deed;
  }

  // ---- those on foot, from the nearest houses or from the gate
  #walks(L) {
    const { trade } = this,
      { s } = trade,
      hour = trade.day - floor(trade.day),
      age = trade.day - L.day;
    if (hour > 0.5 || this.theirs(L)) return;
    const city = this.guarded(L),
      n = city ?? trade.nearNode(L, q => s.nodes[q.id].folk > 0);
    if (!n) return;
    const N = s.nodes[n.id];
    let k = 8; // how many would, a day
    if (city) {
      if (age < 0.05) return;
    } else {
      k = (3 * exp(-max(0, this.ways.people(L.x, L.z)) / 450) + 0.5 * this.ways.busy(L.x, L.z) + 0.0015) * min(1, this.worth(L) / 8); // prettier-ignore
      if (!this.abandoned(L)) k *= 0.05 + (N.hunger ?? 0);
    }
    if (trade.r('lies') < 1 - exp(-k / 48)) L.comes = { at: s.t + BACK, to: n.id, who: city ? undefined : trade.some(n.id, 1)[0] }; // prettier-ignore
  }
  #fetched(L, { to, who }) {
    const { trade } = this,
      n = trade.node[to],
      worth = Math.round(this.worth(L));
    this.#gone(L);
    if (n.kind === 'city' && this.lawful(L)) {
      this.kept.push({ city: to, day: trade.day, goods: L.goods, coin: L.coin, arms: L.arms, cart: L.cart, of: L.of, from: L.from }); // prettier-ignore
      trade.note('taken up', L, {
        by: trade.s.nodes[to].side,
        to: L.from ?? L.of,
        n: worth,
        what: 'kept',
        w: 0,
      });
      return;
    }
    const own = to === L.from;
    this.#stores(L, to, who);
    this.#said(L, { by: to, to: L.from ?? L.of, who, n: worth, what: own ? 'back' : 'found', w: 0 }, !own);
  }
  // Into the stores of a place; the coin into the house of whoever found it.
  #stores(L, id, who) {
    const { trade } = this,
      N = trade.s.nodes[id],
      p = who && trade.residents.person(who),
      S = trade.node[id].kind === 'city' && trade.s.sides[N.side];
    for (const k in L.goods) N.stock[k] = (N.stock[k] ?? 0) + L.goods[k];
    if (L.cart) N.stock.wood += 4;
    if (S) S.arms = min(170, S.arms + L.arms);
    else N.stock.iron = (N.stock.iron ?? 0) + 0.5 * L.arms; // to be beaten into something of use
    if (!L.coin) return;
    // whole coins into their own pocket, and what they get for the rest is spent
    const had = p?.coin ?? 0;
    if (p && !p.gone) p.coin += floor(L.coin);
    trade.purses.put(id, L.coin - (p ? p.coin - had : 0));
  }

  // ---- what the guards look after
  #asked() {
    const { trade } = this;
    for (const K of [...this.kept]) {
      if (!K.from) continue;
      const n = trade.node[K.city],
        p = trade.s.parties.find(p => p.kind === 'cart' && !p.own && !p.fight && this.#own(p, K) && this.#able(p) && hypot(p.x - n.x, p.z - n.z) < WIDE.city); // prettier-ignore
      if (!p) continue;
      trade.s.kept = this.kept.filter(o => o !== K);
      for (const k in K.goods) p.load[k] = (p.load[k] ?? 0) + K.goods[k];
      if (K.cart) p.load.wood = (p.load.wood ?? 0) + 4;
      p.coin = (p.coin ?? 0) + K.coin;
      p.spoils = (p.spoils ?? 0) + K.arms;
      trade.note('given back', n, { by: trade.s.nodes[K.city].side, to: K.from, node: K.from, n: Math.round(this.worth(K)), w: 0 }); // prettier-ignore
    }
  }

  // ---- fights, and those who do not come home
  // What their armour and weapons were worth to the armoury when they set out.
  fits(p, tiers) {
    p.fit = p.men.reduce((n, m) => n + (m.hp > 0 ? (tiers[m.tier]?.arms ?? 0) : 0), 0);
  }
  // A fight is over. Those who are left take what they can carry; the rest lies there, and so do the weapons of the dead.
  over(f, won, lost, tiers) {
    let arms = 0;
    for (const p of [won, lost]) {
      const was = p.fit ?? 0;
      this.fits(p, tiers);
      arms += max(0, was - p.fit);
    }
    const men = this.trade.borne.able(won).length,
      goods = {};
    if (!men) {
      won.fit += arms; // nobody is left to pick it up: it lies with the rest (fell)
      return;
    }
    let over = sum(won.load) - men * EACH - (won.kind === 'cart' ? HOLDS : 0);
    if (won.kind !== 'cart')
      for (const k of GOODS.toReversed()) {
        const n = min(max(0, over), won.load[k] ?? 0);
        if (n < 0.5) continue;
        goods[k] = n;
        won.load[k] -= n;
        over -= n;
      }
    if (won.gang || won.kind === 'patrol' || won.kind === 'host') {
      won.spoils = (won.spoils ?? 0) + arms;
      arms = 0;
    }
    if (sum(goods) > 0.5 || arms > 0) this.leave(f.x, f.z, { goods, arms, of: lost.gang ?? lost.side, from: lost.from ?? undefined }); // prettier-ignore
  }
  // None of them is alive any more, wherever that was.
  fell(p) {
    const goods = {};
    for (const o of [p.load, ...(p.found ?? []).map(q => q.goods)]) for (const k in o) goods[k] = (goods[k] ?? 0) + o[k]; // prettier-ignore
    this.leave(p.x, p.z, {
      goods,
      coin: (p.coin ?? 0) + (p.found ?? []).reduce((n, q) => n + q.coin, 0),
      arms: (p.fit ?? 0) + (p.spoils ?? 0) + (p.found ?? []).reduce((n, q) => n + q.arms, 0),
      cart: p.kind === 'cart' && sum(p.load) > 0.5,
      of: p.gang ?? p.side,
      from: p.from ?? undefined,
    });
    p.load = {};
    p.coin = p.fit = p.spoils = 0;
    p.found = undefined;
  }
  // q's people go on with p, with all they have.
  joins(p, q) {
    p.fit = (p.fit ?? 0) + (q.fit ?? 0);
    p.spoils = (p.spoils ?? 0) + (q.spoils ?? 0);
    q.fit = q.spoils = 0;
  }
  // Some of p stay behind in a bed, or have died on the way: their weapons go on with the others.
  sheds(p, tiers) {
    const was = p.fit ?? 0;
    this.fits(p, tiers);
    p.spoils = (p.spoils ?? 0) + max(0, was - p.fit);
  }
  // They are home: what they picked up is handed in.
  home(p) {
    const { trade } = this,
      S = trade.s.sides[p.side],
      seat = S && trade.set.sides[p.side].seat;
    for (const q of p.found ?? []) if (seat) this.kept.push({ ...q, city: seat, day: trade.day });
    if (p.spoils) {
      const g = p.gang && trade.gang(p.gang);
      if (g) g.hoard = { ...g.hoard, iron: (g.hoard?.iron ?? 0) + 0.5 * p.spoils };
      else if (S) S.arms = min(170, S.arms + p.spoils);
    }
    p.found = undefined;
    p.spoils = 0;
  }
}

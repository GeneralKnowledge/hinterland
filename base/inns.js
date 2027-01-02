// Inns beside the road, far from any town, living off the place where roads meet: rules only, nothing here is drawn. Every crossing the setting names
// (set.crossings: [{ id, at: a point of the net, x, z, name, old: for how many years one has stood there, if any }]) counts who comes by. Where that is enough for long enough somebody opens a house;
// what it earns comes from those who really stop, and most of its grain is bought off the carts that pass, so when trade moves away it has neither guests nor
// beer. Then first the help is let go, then the roof is let go, and in the end the shutters stay closed. Her guards stay until the last day.
// The evenings, the dice and the talk are tavern.js's: an inn is a house of work of its own to it, with `store.tavern`.
// In trade.s.inns[id], made when it is first asked for; chance from the stream 'inns':
//   { seen: how many come by in a day, lately, today, since: the day it opened or null, shut: the day it closed, lean: days without money, kept: 0..1 how
//     well the house is looked after, help: 0..2 who serves and who sees to the animals, host: { name, age, since }, guards: [{ name, since, why }],
//     store: { casks, beer, grain, wood, food, hay, coin }, brew: [day, ...], beds: { day, fine, bed, barn, shed }, took: { what: coin, lately }, inn: tavern.js's,
//     storm, snowed: a night when it snows, and what is left of the last (snowed.js) }
//     own: { dear: what it costs, 1 as everywhere, beer: how good hers is, there: the last day on which somebody opened up, folk: who works for a bed and no wages,
//     last: what was in the box yesterday, share: what part of what is left over goes to whoever owns the walls }, only where
//     whoever plays is the host. Then nobody brews or mends by themselves, and nobody sends the rest to a sister; everything else goes on by the same rules
// Whoever has stopped there has p.inn: the crossing's id, until they go on. Nobody starts anything in her yard.
import { Tavern } from './tavern.js';
import { Snowed } from './snowed.js';
import { YEAR } from './world.js';

// What there is to sleep on: how many places, what one costs, and how much good a night in it does.
export const BEDS = {
  fine: { n: 1, coin: 10, rest: 1, name: 'the good room' },
  bed: { n: 4, coin: 4, rest: 0.9, name: 'a bed in the long room' },
  barn: { n: 9, coin: 2, rest: 0.8, name: 'the barn floor' },
  shed: { n: 3, coin: 1, rest: 0.6, name: 'the lean-to behind the barn' },
};
export const GUARDS = 3;
const ENOUGH = 0.6, // so many a day can keep a house going
  APART = 700, // nobody opens one within sight of another's smoke
  STEPS = 96,
  LATE = 0.5, // whoever comes by after that stays the night
  WHY = ['fine', 'cart', 'river', 'winter', 'army', 'born'],
  tidy = v => Math.round(v * 100) / 100,
  round = o => {
    for (const k in o) if (k !== 'coin' && typeof o[k] === 'number') o[k] = tidy(o[k]);
  };

export class Inn {
  constructor(trade, at, w) {
    Object.assign(this, { trade, at, w, id: at.id, node: at.id, keeps: true, cut: 0.25 });
    this.store = { tavern: w.store };
    this.tavern = new Tavern(this);
    this.snowed = new Snowed(this, !!at.plan?.houses.tavern.annex?.some(a => a.kind === 'stair'));
  }
  get name() {
    return this.at.name;
  }
  // The nearest place: those who come of an evening have their coin from there, and what the house needs is bought there (purses.js).
  get purse() {
    return (this.town ??= this.trade.nearNode(this.at, q => q.kind !== 'farm').id);
  }
  // How much of a crowd there is in the evenings: drovers, pedlars and whoever else is on foot come where the carts come.
  get comes() {
    const { own } = this.w,
      n = Math.min(1, 0.32 * this.w.seen);
    if (!own) return n;
    const open = own.there >= Math.floor(this.trade.day) ? 1 : this.w.help ? 0.7 : 0; // somebody has to draw it
    return Math.min(1, n * open * own.beer * (2 - own.dear));
  }
  get open() {
    return this.w.since !== null && this.w.shut === null;
  }
  // from: the place whose people pay it; without one somebody has already handed it over
  take(n, of, from) {
    const { w } = this;
    n *= (from && w.own?.dear) || 1;
    if (from) n = this.trade.purses.gives(from, w.store, n);
    else w.store.coin += n;
    w.took[of] = (w.took[of] ?? 0) + n;
  }
  // ---- beds. A new night is counted from a while after sunrise: whoever pays in the morning pays for the evening.
  get #beds() {
    const day = Math.floor(this.trade.day + 0.8);
    if (this.w.beds?.day !== day) this.w.beds = { day, fine: 0, bed: 0, barn: 0, shed: 0 };
    return this.w.beds;
  }
  free(kind) {
    if (!this.open || (kind === 'fine' && this.w.kept < 0.4)) return 0; // the rain comes in
    return BEDS[kind].n - this.#beds[kind];
  }
  // Somebody has it for tonight, and pays if they are to. purse: { coin }. Whether they could.
  bed(kind, purse) {
    const { coin } = BEDS[kind];
    if (this.free(kind) < 1 || (purse && purse.coin < coin)) return false;
    this.#beds[kind]++;
    if (purse) {
      purse.coin -= coin;
      this.take(coin, 'beds');
    }
    return true;
  }
  // ---- a company from the road: a cart with its driver, a patrol
  stop(p) {
    const { trade, w } = this,
      { store: S } = w,
      h = trade.day % 1,
      late = h > LATE,
      r = () => trade.r('inns'),
      men = trade.alive(p).length,
      cart = p.kind === 'cart',
      from = p.from ?? this.purse, // whoever sent them pays for the road
      { purses } = trade;
    if (p.kind === 'host') {
      // an army is not asked to pay
      S.food = Math.max(0, S.food - 0.05 * men);
      S.casks = Math.max(0, S.casks - Math.ceil(men / 15));
      return;
    }
    // too dear, or nobody at the door: then it is not far to the next place
    if (
      w.own &&
      (r() < 1.4 * (w.own.dear - 1) ||
        r() > 0.1 + 1.25 * w.kept ||
        (!w.help && w.own.there < Math.floor(trade.day) - 1))
    )
      return;
    p.inn = this.id;
    trade.sickness.sleeps(p, this.id);
    p.camp = false;
    p.wait = late ? Math.ceil((1.01 - h) * STEPS) : 2;
    // what they eat, drink and sleep on
    for (let i = 0; i < men; i++) {
      this.take(this.tavern.draw(late ? 1 + (r() < 0.5) : 1), 'drink', from);
      if ((late || r() < 0.4) && S.food > 0.1) {
        S.food -= 0.08;
        this.take(1.5, 'food', from);
      }
      if (!late) continue;
      const kind = !cart || i ? 'barn' : r() < 0.3 ? 'fine' : 'bed',
        got = [kind, 'bed', 'barn', 'shed'].find(k => BEDS[k].coin <= BEDS[kind].coin && this.bed(k));
      if (got) this.take(cart ? BEDS[got].coin : 1, 'beds', from); // guards sleep at the city's price
    }
    if (!cart) return;
    if (S.hay > 0.5 && (late || r() < 0.4)) {
      S.hay -= late ? 0.5 : 0.2;
      this.take(late ? 1.5 : 0.5, 'stable', from);
    }
    // and what she buys off the cart, for less than it would fetch in town, but at once
    const has = p.load.food ?? 0,
      want = Math.max(0, Math.min(1.8, 4.5 - S.grain)) + Math.max(0, Math.min(0.9, 2 - S.food)),
      n = Math.min(want, has * 0.12, S.coin / 0.8); // the cities want some of it too
    // Or somebody has brought along what she asked for the last time, and that is dearer.
    if (n < 0.1) {
      if (S.grain < 0.8 && S.coin > 25) {
        S.grain += 1.6;
        purses.gives(this.purse, S, -6);
      }
      if (S.food < 0.6 && S.coin > 25) {
        S.food += 1.2;
        purses.gives(this.purse, S, -5);
      }
      return;
    }
    const g = Math.min(n, Math.max(0, 4.5 - S.grain) * 0.67);
    p.load.food -= n;
    S.grain += g;
    S.food += n - g;
    purses.gives(from, S, -n * 0.8);
  }
  dawn(season) {
    const { trade, w } = this,
      { store: S } = w,
      day = Math.floor(trade.day),
      r = () => trade.r('inns');
    // her own beer, three days in the barn
    S.casks += w.brew.filter(d => d <= day).length;
    w.brew = w.brew.filter(d => d > day);
    if (!w.own && S.grain >= 0.8 && S.wood >= 0.3 && S.casks + w.brew.length < 5) {
      S.grain -= 0.8;
      S.wood -= 0.2;
      w.brew.push(day + 3);
    }
    // the guards cut the wood, whoever has the stable mows the lake shore
    if (S.wood < 3) S.wood += 0.6;
    S.hay = Math.min(14, S.hay + (w.help ? [0.3, 1.4, 0.7, 0][season] : 0.1));
    // hens, a garden, and whatever the guards bring home
    S.food = Math.min(3, S.food + (w.help ? [0.4, 0.6, 0.7, 0.35][season] : 0.2));
    // everybody's wages, and nails, candles and straw
    const costs = 1.4 * w.guards.length + 1.6 * Math.max(0, w.help - (w.own?.folk ?? 0)) + 1.8;
    if (S.coin >= costs) {
      trade.purses.gives(this.purse, S, -costs);
      w.lean = Math.max(0, w.lean - 2);
      w.kept = w.own ? Math.max(0, w.kept - 0.012) : Math.min(1, w.kept + 0.01);
      if (!w.own && w.help < 2 && S.coin > 30 && r() < 0.15) w.help++;
    } else {
      // The help goes first. Nobody has ever seen one of the guards ask for money.
      w.lean++;
      w.kept = Math.max(0, w.kept - 0.02);
      trade.purses.gives(this.purse, S, -1);
      if (w.lean > 6 && w.help > 0 && r() < 0.2) w.help--;
    }
    if (w.own) {
      const more = S.coin - (w.own.last ?? S.coin);
      if (more > 0) trade.purses.gives(this.purse, S, -(w.own.share ?? 0.75) * more);
      w.own.last = S.coin;
    } else if (S.coin > 90) trade.purses.gives(this.purse, S, -0.2 * (S.coin - 90)); // a sister in the city has the rest
    for (const k in w.took) w.took[k] *= 0.93;
    this.tavern.dawn();
    // years
    if (day % YEAR === 0 && !w.own) {
      w.host.age++;
      if (w.host.age > 68 && r() < 0.05 * (w.host.age - 68)) this.#heir(day);
    }
    if (w.lean > 30) this.shut(day);
    round(S);
    round(w.took);
    w.kept = tidy(w.kept);
  }
  // Somebody of the house has been killed: 'host', or which of the guards. The house goes on.
  lose(who) {
    const { trade, w } = this,
      day = Math.floor(trade.day);
    if (who === 'host') return this.#heir(day);
    if (w.guards[who]) w.guards[who] = { name: trade.name('inns', w.guards.map(o => o.name)), since: day, why: WHY[Math.floor(WHY.length * trade.r('inns'))] }; // prettier-ignore
  }
  // Somebody else is the host from today. to: { name, age }, or whoever is found.
  passes(to) {
    delete this.w.own;
    this.#heir(Math.floor(this.trade.day), to);
  }
  #heir(day, to) {
    const { trade, w } = this,
      was = w.host.name;
    w.host = {
      name: to?.name ?? trade.name('inns', [was]),
      age: to?.age ?? 46 + Math.floor(10 * trade.r('inns')),
      since: day,
      after: was,
    };
    trade.note('inn passed on', this.at, { who: w.host.name, of: was, what: this.name, w: 1 });
  }
  shut(day) {
    const { trade, w } = this;
    w.shut = day;
    w.brew = [];
    delete w.own;
    for (const o of [w.store, ...this.tavern.s.folk]) trade.purses.gives(this.purse, o, -o.coin);
    trade.note('inn shut', this.at, { who: w.host.name, what: this.name, w: 1 });
  }
}

export class Inns {
  constructor(trade) {
    this.trade = trade;
    const all = (trade.s.inns ??= {});
    this.all = new Map();
    for (const c of trade.set.crossings) {
      const w = (all[c.id] ??= { seen: c.old ? 1.6 : 0, today: 0, since: null, shut: null });
      this.all.set(c.at, { at: c, w, inn: null });
      if (c.old && w.since === null) this.#begin(this.all.get(c.at), c.old * YEAR);
      else if (w.since !== null) this.all.get(c.at).inn = new Inn(trade, c, w);
    }
  }
  // Somebody opens a house there, or it has been there for so many days.
  #begin(e, ago = 0) {
    const { trade } = this,
      { w } = e,
      r = () => trade.r('inns'),
      day = Math.floor(trade.day),
      names = [],
      name = () => (names.push(trade.name('inns', names)), names.at(-1));
    Object.assign(w, {
      since: day - ago,
      shut: null,
      lean: 0,
      kept: ago ? 0.85 : 0.7,
      help: 2,
      host: { name: name(), age: 54 + Math.floor(12 * r()), since: day - ago },
      guards: Array.from({ length: GUARDS }, (_, i) => ({ name: name(), since: day - Math.floor(ago * (1 - 0.3 * i)), why: WHY[Math.floor(r() * WHY.length)] })), // prettier-ignore
      store: { casks: 2, beer: 20, grain: 3, wood: 2, food: 1.6, hay: 8, coin: 0 },
      brew: [day + 2],
      beds: null,
      took: {},
      inn: undefined,
    });
    e.inn = new Inn(trade, e.at, w);
    trade.purses.gives(e.inn.purse, w.store, 60);
    if (!ago) trade.note('inn opened', e.at, { who: w.host.name, what: e.at.name, w: 1 });
  }
  // Somebody takes the shutters down from a house that stands empty. Gives the inn, or null where there is none.
  opens(id) {
    const e = [...this.all.values()].find(e => e.at.id === id);
    if (!e || e.inn?.open || e.w.since === null) return null;
    this.#begin(e);
    return e.inn;
  }
  // For whoever is on the road and wants a bed: every house that is open, { id, name, x, z, door: [x, z], free(kind), bed(kind, purse) }.
  get list() {
    return [...this.all.values()].filter(e => e.inn?.open).map(e => e.inn);
  }
  get(id) {
    for (const e of this.all.values()) if (e.at.id === id) return e.inn;
    return null;
  }
  // The nearest open one, no further than so far.
  near(x, z, far = 1e9) {
    const d = i => Math.hypot(i.at.x - x, i.at.z - z);
    return this.list.filter(i => d(i) < far).sort((a, b) => d(a) - d(b))[0] ?? null;
  }
  // Somebody has come to a point of the net.
  pass(p, node) {
    const e = this.all.get(node);
    if (!e || p.gang) return;
    e.w.today += p.kind === 'cart' ? 1 : 0.4;
    if (
      e.inn?.open &&
      (['cart', 'patrol', 'host'].includes(p.kind) || p.rover) &&
      !p.after &&
      !p.job &&
      !p.fight
    )
      e.inn.stop(p);
  }
  step() {
    for (const p of this.trade.s.parties) if (p.inn && !(p.wait > 0)) delete p.inn;
    for (const e of this.all.values())
      if (e.inn?.open) {
        e.inn.snowed.step();
        if (!e.w.storm) e.inn.tavern.step();
      }
  }
  dawn(season) {
    const { trade } = this;
    for (const e of this.all.values()) {
      const { w } = e;
      w.seen = Math.round((w.seen * 0.96 + w.today * 0.04) * 1000) / 1000;
      w.today = 0;
      if (e.inn?.open) e.inn.dawn(season);
      else if (w.seen > ENOUGH && !this.near(e.at.x, e.at.z, APART) && trade.r('inns') < 0.04) this.#begin(e);
    }
  }
  // Which roads have been bad lately, as people tell each other over a mug round there: the names of the places they lead past, the worst first.
  bad(at) {
    const { trade } = this,
      l = Object.entries(trade.roadword.at(trade.nearNode(at).id) ?? {})
        .filter(([, v]) => v[0] > 0.15)
        .sort((a, b) => b[1][0] - a[1][0])
        .map(([i]) => trade.nearNode(trade.on(+i, trade.ways[i].long / 2)).name);
    return [...new Set(l)].slice(0, 3);
  }
}

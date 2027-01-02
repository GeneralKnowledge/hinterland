// People who belong to somebody else's house: they work, and get bread and a roof for it, and no coin. There are always some of them: a family that could not pay, one that
// went hungry, one that had nowhere to sleep. Mostly they have worked it off after some years, and a city has one such house in twenty. But where whoever rules and the
// great houses are greedy and not just, more are taken than let go, and the more there are the less anybody thinks of it; and when it is a third of the city,
// somebody may have it cried that it is for good, and for the children too. Then there are three kinds of people in that city: the great houses, a few who count,
// guard, buy and sell for them and are their own masters, and everybody else. Nobody decides that a city is to be like that, and it need not stay so: a just
// ruler can end it, people run, and now and then they all stand up at once.
// The land goes the same way: a great house buys a farm under its people, who stay, and pay.
//
// One Bound for each Court (trade.court(side).bound), plain data in its c.bound:
//   n      { bound, all }: how many, as counted last midnight            care   0..1, how well they are kept: fed, housed, not beaten
//   word   what they are called there (bonds.js)                         law    { by, name, since } or null: born to it, and nobody may go
//   land   { farm: [house, day, true: always] }                          sour   0..1, how near they are to standing up
//   faith  0..1, how many of them hold with it (bonds.js)
//   told   { what: day }, so that the same is not said every week        old    true: it was so before anybody can remember
// Whose somebody is, is written with their household (base/households.js): h.lord: the id of the great house, h.hands: [the day, how they came to it]. So it goes where the
// household goes, and there is no second list. Nobody else keeps a field for who is free and who is not: ask lord(id), change it with binds() and frees().
//   crowd  whoever keeps the households of that city (hinterland/js/thousand.js): homes, houses, name, id(p), ref(id), standing(h), guards(h), works(h), coin(h), flees(h)
// Chance comes from the stream 'bound'.
import { YEAR } from './world.js';
import { because } from './ledger.js';
import { WORDS, believes, restless, stays } from './bonds.js';
export { WORDS };

export const WEEK = 8,
  OWN = 0.11, // of everybody, besides whoever sleeps at the watch: so many the great houses cannot do without, who have to be their own masters
  LAW = 0.33, // from this share on somebody may think of a law
  YIELD = 0.012, // coin a day that is left over from whoever works for nothing, when they have eaten
  RENT = 0.03, // of what a farm has, a day, where the land is somebody's
  clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const tidy = v => Math.round(v * 1000) / 1000,
  most = (l, f) => l.reduce((a, b) => (a === null || f(b) > f(a) ? b : a), null);

export class Bound {
  constructor(court) {
    this.court = court;
    this.crowd = null;
  }
  get s() {
    return (this.court.c.bound ??= { n: { bound: 0, all: 1 }, care: 0.5, word: WORDS[0], law: null, land: {}, sour: 0, told: {} }); // prettier-ignore
  }
  r() {
    return this.court.trade.r('bound');
  }
  get day() {
    return Math.floor(this.court.trade.day);
  }
  #note(kind, o, at = this.court.seat) {
    const { trade, side } = this.court;
    return trade.note(kind, trade.node[at], { to: side, ...o });
  }
  // The same is said once in so many days.
  #says(what, days) {
    const { told } = this.s;
    if (this.day - (told[what] ?? -1e9) < days) return false;
    told[what] = this.day;
    return true;
  }

  // ---------------------------------------------------------------- asking
  get share() {
    return this.s.n.bound / Math.max(1, this.s.n.all);
  }
  // Is it a city of masters and bound, and not only one where some have debts?
  get strict() {
    return !!this.s.law && this.share > 0.4;
  }
  // The great house a household is bound to, or null. If that house is gone, whoever bought its doors has its people too.
  of(h) {
    if (!h?.lord) return null;
    const { houses } = this.court.c;
    return houses[h.lord] ?? most(this.court.houses, o => o.coin); // written down at midnight: asking changes nothing
  }
  // id: as somebody is in the book of everybody (meridian:701). The great house they belong to, or null: they are their own, or not of this city.
  lord(id) {
    return this.of(this.#home(id));
  }
  #home(id) {
    const { crowd } = this,
      p = crowd?.ref(id);
    return p ? crowd.houses.house(p) : null;
  }
  // 'bound'; 'own': one of the few who are their own masters in a city like that; null: nothing to tell of it
  rank(id) {
    const h = this.#home(id);
    return !h ? null : h.lord ? 'bound' : this.strict ? 'own' : null;
  }
  farm(node) {
    return this.court.c.houses[this.s.land[node]?.[0]] ?? null;
  }
  // Whether it has been theirs as long as anybody knows.
  always(node) {
    return !!this.s.land[node]?.[2];
  }
  // How much those up there want it, about -0.4 .. 0.4: whoever decides counts for half of it, and the heads of the great houses for the other.
  get wants() {
    const { court } = this,
      lean = p => 0.55 * (p.greed ?? 0.5) + 0.45 * (1 - (p.just ?? 0.5)) - 0.5,
      L = court.lord,
      l = court.houses.map(h => court.head(h)).filter(Boolean),
      up = l.length ? l.reduce((n, p) => n + lean(p), 0) / l.length : 0;
    return L ? 0.5 * lean(L) + 0.5 * up : up;
  }
  // What it costs to buy a household out: what it would bring in some years.
  price(h) {
    return 4 + 3 * h.f.length;
  }

  // And one of them alone, who leaves the others there; 0: they will not, because there are children who would have nobody.
  alone(id) {
    const h = this.#home(id),
      { houses } = this.crowd ?? {};
    if (h && houses.grown(h).length < 2 && h.f.length > 1) return 0;
    return h ? 4 + 3 * Math.min(2, h.f.length) : 0;
  }

  // ---------------------------------------------------------------- one household at a time
  // Whoever has most hands to feed can feed most: a great house that has many gets more, and one with coin.
  #taker() {
    const l = this.court.houses,
      w = l.map(h => 12 + Math.min(200, h.coin));
    let u = this.r() * w.reduce((a, b) => a + b, 0);
    return l.find((h, i) => (u -= w[i]) < 0) ?? l[0] ?? null;
  }
  #takes(h, lord, how) {
    h.lord = lord.id;
    h.hands = [this.day, how];
  }
  #lets(h) {
    delete h.lord;
    delete h.hands;
  }
  // Somebody, and everybody they live with. how: 'debt', 'hunger', 'roof', 'born', 'wed', 'taken', 'fight' ... Returns whether they are now.
  binds(id, house, how = 'debt') {
    const h = this.#home(id),
      o = this.court.c.houses[house];
    if (!h || !o || !this.crowd.houses.lives(h)) return false;
    this.#takes(h, o, how);
    this.#count();
    return true;
  }
  frees(id) {
    const h = this.#home(id);
    if (!h?.lord) return false;
    this.#lets(h);
    this.#count();
    return true;
  }
  // Somebody pays for a household to be let go: the coin is theirs to hand over, and the house's from then on. by: 'you' or an id.
  buys(id, by, coin) {
    const h = this.#home(id),
      o = this.of(h);
    if (!o || coin < this.price(h)) return null;
    o.coin += coin;
    this.#lets(h);
    this.#count();
    const { lives } = this.court.trade,
      name = this.crowd.houses.person(this.crowd.ref(id)).name,
      e = this.#note('bought out', { by, name, soul: id, of: o.name, n: h.f.length, w: 2 });
    lives.happened({ who: this.#grown(h).slice(0, 4), to: by, thing: 'their own door', did: 'was given', good: 1, relief: 1, living: 1, place: this.court.seat, id: e?.id }); // prettier-ignore
    return e;
  }
  #grown(h) {
    const { crowd } = this;
    return crowd.houses.grown(h).map(p => crowd.id(p));
  }
  // The guard is nobody's but whoever's who rules. Where there is a law, that is true of those who sleep at the watch; who has a family is like anybody else, only thought more of.
  #spared(h) {
    return h.k === 'orphans' || (this.s.law ? h.k === 'watch' : this.crowd.guards(h));
  }
  #rank(h) {
    return this.crowd.standing(h) + (this.crowd.guards(h) ? 0.2 : 0);
  }
  #all() {
    const { crowd } = this;
    return crowd ? Object.values(crowd.homes).filter(h => h.k !== 'street' && crowd.houses.lives(h)) : [];
  }
  #count() {
    const { n } = this.s;
    n.bound = n.all = 0;
    for (const h of this.#all()) {
      n.all += h.f.length;
      if (h.lord) n.bound += h.f.length;
    }
  }
  // One house takes many at once, because it can: whoever has stormed the place, for one. share: 0..1 of everybody who is not a guard. how: 'taken' ... why: a deed.
  seizes(house, share, { how = 'taken', why, law = false } = {}) {
    const { court, s, crowd } = this,
      o = court.c.houses[house];
    if (!o || !crowd) return 0;
    if (law) s.law ??= { by: court.lord?.id ?? null, name: court.lord?.name, since: this.day };
    const l = this.#all().filter(h => !this.#spared(h) && h.lord !== house).sort((a, b) => this.#rank(a) - this.#rank(b)), // prettier-ignore
      all = l.reduce((n, h) => n + h.f.length, 0);
    let n = 0;
    for (const h of l) {
      if (n >= all * share) break;
      this.#takes(h, o, how);
      n += h.f.length;
    }
    s.sour = tidy(clamp(s.sour + 0.3 * share));
    this.#count();
    if (n) this.#note('taken for it', { by: o.name, name: o.name, n, why: because(why), w: 3 });
    return n;
  }
  // Two who marry. was: how each of their households stood before, [{ lord }, { lord }]; h: where they live now. By the law whoever marries one of them is one of them.
  weds(h, was) {
    const l = was.map(o => o.lord),
      to = l.find(Boolean);
    if (!to) return;
    if (l.every(Boolean)) ((h.lord = to), (h.hands ??= [this.day, 'born']));
    else if (this.s.law) ((h.lord = to), (h.hands = [this.day, 'wed']));
    else if (!h.w || !h.hands) this.#lets(h); // they begin anew, and nobody says anything
  }
  // Would they have each other at all? Those who are their own masters look twice.
  suits(a, b) {
    return !this.strict || !!a.lord === !!b.lord || this.r() < 0.06;
  }

  // ---------------------------------------------------------------- every midnight, when the households have lived that day
  goes(crowd, day) {
    this.crowd = crowd;
    const { court, s } = this,
      { trade } = court,
      homes = Object.entries(crowd.homes);
    if (s.old && !s.filled) this.#old();
    const W = this.wants,
      hunger = clamp(crowd.N?.hunger ?? 0),
      share = this.share,
      law = !!s.law,
      // who is above it
      own = new Set(),
      free = this.#all()
        .filter(h => !h.lord && !this.#spared(h))
        .sort((a, b) => this.#rank(b) - this.#rank(a));
    let n = 0;
    for (const h of free) {
      if (n >= OWN * s.n.all) break;
      own.add(h);
      n += h.f.length;
    }
    for (const [, h] of homes) if (h.lord) h.lord = this.of(h)?.id ?? h.lord;
    for (const [id, h] of homes) {
      if (
        (+id + day) % WEEK ||
        !crowd.homes[id] ||
        h.k === 'street' ||
        !crowd.houses.lives(h) ||
        this.#spared(h)
      )
        continue;
      if (h.lord) this.#kept(h, W, law);
      else this.#falls(h, { W, hunger, share, law, above: own.has(h) });
    }
    this.#count();
    this.#earns(trade);
  }
  // Somebody who is their own master: does it stay so?
  #falls(h, { W, hunger, share, law, above }) {
    const { crowd } = this,
      coin = crowd.coin(h),
      need = clamp(1 - crowd.standing(h)) * (0.4 + 1.6 * hunger + (coin !== null && coin < h.f.length ? 0.6 : 0)), // prettier-ignore
      // a few, always; more where those up there want it, and it is what everybody does; by the law nearly everybody in the end
      year = 0.03 * need + (above && !law ? 0.3 : 1) * 7 * share * (1 - share) * Math.max(0, W) + (law && !above ? 1 + need : 0); // prettier-ignore
    if (above && law) return;
    if (this.r() > (year * WEEK) / YEAR) return;
    const o = this.#taker();
    if (!o) return;
    const how = hunger > 0.3 ? 'hunger' : coin !== null && coin < h.f.length ? 'debt' : this.r() < 0.5 ? 'debt' : 'roof'; // prettier-ignore
    this.#takes(h, o, how);
    if (!this.#says('hands', 30)) return;
    const p = crowd.houses.head(h),
      e = this.#note('gave their hands', { by: o.name, name: crowd.houses.person(p).name, soul: crowd.id(p), what: how, n: h.f.length, w: 1 }); // prettier-ignore
    this.court.trade.lives.happened({ who: this.#grown(h).slice(0, 4), thing: 'their own door', did: 'lost', loss: 0.7, wrong: 0.3, place: this.court.seat, id: e?.id }); // prettier-ignore
  }
  // Somebody who is bound: they have worked it off, or they go by night.
  #kept(h, W, law) {
    const { crowd, s, court } = this,
      part = WEEK / YEAR;
    if (!law && this.r() < 0.3 * (1 - 1.8 * W) * part) return this.#lets(h);
    if (law && this.r() < 0.012 * part) return this.#lets(h); // in somebody's will
    if (this.r() > 0.1 * restless(s.faith) * (1.1 - s.care) * part * (h.f.length < 5 ? 1 : 0.3)) return;
    const o = this.of(h),
      p = crowd.houses.head(h),
      me = { name: crowd.houses.person(p).name, soul: crowd.id(p), of: o?.name, n: h.f.length },
      S = court.S,
      caught = this.r() < 0.15 + (0.35 * (S.men ?? 0)) / 100;
    if (caught) {
      s.sour = tidy(clamp(s.sour + 0.02));
      const e = this.#says('caught', 30) && this.#note('fetched back', { by: o?.name, ...me, w: 1 });
      if (e) court.trade.lives.happened({ who: [me.soul], thing: 'the way out', did: 'fetched back', wrong: 0.8, hurt: 0.5, place: court.seat, id: e.id }); // prettier-ignore
      return;
    }
    if (this.#says('ran', 20)) this.#note('ran from their lord', { by: me.soul, ...me, w: 1 });
    this.#lets(h);
    crowd.flees(h);
  }
  // It was always so, as far as anybody knows.
  #old() {
    const { s, crowd } = this,
      l = this.#all()
        .filter(h => !this.#spared(h))
        .sort((a, b) => this.#rank(b) - this.#rank(a)),
      all = this.#all().reduce((n, h) => n + h.f.length, 0);
    let n = 0;
    s.filled = true;
    s.faith = 0.65;
    for (const h of l) {
      n += h.f.length;
      if (n < OWN * all * 1.15) continue;
      const o = this.#taker();
      if (o) this.#takes(h, o, 'born');
    }
    this.#count();
  }
  // What they bring in goes to whoever they belong to; those of them whose purse is written down pay theirs there themselves (thousand.js).
  #earns(trade) {
    const { crowd, court } = this;
    const n = {};
    for (const h of this.#all()) if (h.lord && court.c.houses[h.lord] && crowd.coin(h) === null) n[h.lord] = (n[h.lord] ?? 0) + crowd.works(h); // prettier-ignore
    for (const id in n) trade.purses.gives(court.seat, court.c.houses[id], YIELD * n[id]);
  }

  // ---------------------------------------------------------------- once a day, at court
  dawn() {
    const { court, s } = this,
      { N } = court,
      L = court.lord,
      { share } = this;
    if (s.old === undefined) {
      s.old = this.r() < 0.12;
      s.word = WORDS[Math.floor(this.r() * WORDS.length)];
    }
    if (s.old && !s.filled && !s.law) s.law = { by: null, name: null, since: this.day - Math.round(YEAR * (30 + 60 * this.r())) }; // prettier-ignore
    // how they are kept: by what the houses are like, and by what there is to eat
    const heads = court.houses.map(h => court.head(h)).filter(Boolean),
      mean = heads.reduce((n, p) => n + p.just - p.greed, 0) / Math.max(1, heads.length),
      care = clamp(0.5 + 0.35 * mean + (s.eased > this.day ? 0.25 : 0) - 0.6 * clamp(N.hunger));
    s.care = tidy(s.care + (care - s.care) * 0.03);
    // and how many of them hold with it (bonds.js): theirs is a way to live, and not only a debt
    s.faith = believes(s.faith, { care: s.care, years: s.law ? (this.day - s.law.since) / YEAR : 0, hungry: clamp(N.hunger) }); // prettier-ignore
    s.sour = tidy(clamp(s.sour + 0.006 * restless(s.faith) * share * (0.62 - s.care) * (1.1 - clamp(court.S.fear ?? 0)) * (s.law ? 1.3 : 0.6) - 0.0012)); // prettier-ignore
    this.#rents();
    if (share > 0.5 && !s.old && this.#says('most', 1e9)) this.#note('most are bound', { by: L?.name, name: L?.name, n: Math.round(100 * share), what: s.word, w: 2 }); // prettier-ignore
    if (share < 0.3) delete s.told.most;
    this.#rules(L, share);
    this.#rises(share);
  }
  #rules(L, share) {
    const { s } = this;
    if (!L || L.you) return; // whoever plays decides for themselves
    const W = this.wants;
    if (!s.law && share > LAW && W > 0.05 && this.r() < 0.12 * W) this.decrees(L);
    else if (s.law && L.just > 0.66 && L.greed < 0.5 && this.r() < 0.004 * (L.just + L.bold)) this.ends(L);
  }
  // It is cried in the market: for good, and for their children.
  decrees(L = this.court.lord) {
    const { court, s } = this;
    if (s.law) return null;
    const e = this.#note('born to it', { by: L.you ? 'you' : L.name, name: L.you ? undefined : L.name, what: s.word, n: Math.round(100 * this.share), w: 3 }); // prettier-ignore
    s.law = { by: L.id ?? null, name: L.you ? 'you' : L.name, since: this.day, e: e?.id };
    s.sour = tidy(clamp(s.sour + 0.15));
    court.c.trust = tidy(clamp(court.c.trust - 0.06));
    for (const h of court.houses) h.mood = tidy(clamp(h.mood + 0.1, -1, 1));
    return e;
  }
  // Whoever rules lets them all go. The great houses lose by it, and remember who did it.
  ends(L = this.court.lord) {
    const { court, s } = this,
      n = s.n.bound,
      why = because(s.law?.e);
    this.#over(true);
    // and some of them stay where they are, because they want to
    const e = this.#note('unbound', { by: L.you ? 'you' : L.name, name: L.you ? undefined : L.name, n, ...(s.n.bound && { stay: s.n.bound }), what: s.word, why, w: 3 }); // prettier-ignore
    court.c.trust = tidy(clamp(court.c.trust + 0.25));
    for (const h of court.houses) if (h.id !== L.house) court.angers(h, 0.35, e?.id);
    return e;
  }
  // ask: they are let go, and may say that they would rather not.
  #over(ask = false) {
    const { s } = this;
    for (const h of this.#all())
      if (h.lord) {
        if (ask && stays(s.faith, this.r())) h.hands = [this.day, 'stayed'];
        else this.#lets(h);
      }
    Object.assign(s, { law: null, land: {}, sour: 0, old: false });
    delete s.rose;
    this.#count();
  }

  // They have heard how it ended somewhere else.
  hears(by) {
    const { s } = this;
    if (this.share > 0.2) s.sour = tidy(clamp(s.sour + by));
  }

  // ---------------------------------------------------------------- the land
  #rents() {
    const { court, s } = this,
      { trade, side } = court,
      W = this.wants,
      // n.own: a place where every house has a purse of its own, and pays by itself (lives/lords.js)
      mine = n =>
        (n.kind === 'farm' || n.own) && trade.s.nodes[n.id].side === side && trade.s.nodes[n.id].folk > 1;
    for (const id in s.land) {
      const n = trade.node[id],
        [was] = s.land[id];
      if (!n || !mine(n)) {
        delete s.land[id];
        continue;
      }
      if (!court.c.houses[was]) {
        const o = most(court.houses, o => o.coin);
        if (o) s.land[id][0] = o.id;
        else continue;
      }
      const o = court.c.houses[s.land[id][0]];
      if (!n.own) o.coin += trade.purses.take(id, trade.purses.of(id) * RENT);
    }
    if (!s.law && !(this.share > 0.2 && W > 0.05)) return;
    const l = trade.set.nodes.filter(n => mine(n) && !s.land[n.id]);
    if (!l.length) return;
    // where it was always so, it is so out there as well, but for a farm here and there
    if (s.old && !s.fields) {
      s.fields = true;
      for (const n of l) if (this.r() < 0.8) s.land[n.id] = [this.#taker()?.id, this.day, true];
      return;
    }
    if (this.r() > 0.012 * (0.4 + 2 * Math.max(0, W))) return;
    const o = this.#taker(),
      n = l[Math.floor(this.r() * l.length)];
    if (!o || o.coin < 20) return;
    o.coin -= 10;
    trade.purses.put(n.id, 10);
    s.land[n.id] = [o.id, this.day];
    this.#note('land taken', { by: o.name, name: o.name, to: n.id, side, w: 1 }, n.id);
  }

  // ---------------------------------------------------------------- all at once
  #rises(share) {
    const { court, s } = this,
      { c } = court;
    if (s.rose) {
      // nobody has answered them, and they have gone back: it is a little better for a while
      if (!c.riot || this.day - s.rose.day > 3) {
        s.eased = this.day + YEAR;
        s.sour = tidy(0.4 * s.sour);
        delete s.rose;
      }
      return;
    }
    if (c.riot || s.sour < 0.45 || share < 0.25 || this.r() > 0.05 * (s.sour - 0.35)) return;
    const R = court.soft.unrest({ over: 'bonds', name: null, heat: clamp(0.25 + 0.5 * s.sour + 0.3 * share), why: s.law?.e }); // prettier-ignore
    if (R) s.rose = { day: this.day, e: R.e };
  }
  // What came of it that the guard was sent (softly.js): 'refused': it would not strike, and then there is nobody left to hold them; 'dead': they were struck down.
  answered(how) {
    const { court, s } = this,
      R = s.rose;
    if (!R) return;
    if (how === 'refused') {
      const n = s.n.bound;
      this.#note('bonds broken', { n, what: s.word, name: court.lord?.name, why: because(R.e), w: 3 });
      this.#over();
      if (court.c.riot) court.c.riot.heat = tidy(0.3 * court.c.riot.heat);
      this.#opened();
      return;
    }
    s.sour = tidy(0.25 * s.sour);
    s.eased = 0;
    delete s.rose;
  }
  // The stores of the great houses are carried out into the street.
  #opened() {
    const { court } = this;
    for (const h of court.houses) {
      const n = 0.4 * Math.max(0, h.coin);
      h.coin -= n;
      court.trade.purses.put(court.seat, n);
      court.N.stock.food += h.grain;
      h.grain = 0;
    }
  }
}

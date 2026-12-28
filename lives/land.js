// The rest of the land: every other village and town of the same world, and what goes on between them. The sixty are followed one by one in days.js; here a
// place has one store, one purse and a number of mouths, but everybody in it is somebody in the same record, and so whoever drives a cart, robs it or
// is sent after the robbers has a name, a home and a family. Nothing is kept twice: grain is in a store, on somebody's cart or in a house.
import { now } from '../record/form.js';
import { trait } from '../history/years.js';
import { Ways, far } from './ways.js';

const YEAR = 96,
  LOAD = 220, // meals on one cart
  PACE = 16000, // metres in a day, with a loaded cart
  FOOD = ['bread', 'meat', 'flour', 'grain'],
  MAKERS = ['weaver', 'smith', 'salter', 'builder', 'merchant', 'woodcutter', 'quarrier', 'miner'],
  FEARED = 3500; // how far from their camp robbers go
const cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  id = (x, y) => +x.slice(1) - +y.slice(1);

export class Land {
  constructor(L) {
    this.L = L;
    this.b = L.b;
    this.ways = new Ways(L.b);
    if (!L.rest.land) this.#begin();
  }
  get s() {
    return this.L.rest.land;
  }
  chance(of) {
    return this.L.chance('land ' + of);
  }
  #begin() {
    const { b, L } = this,
      s = (L.rest.land = {
        at: {}, // place -> { mouths, farm, catch, make, guards }, counted again every eight days
        hungry: {},
        sour: {}, // place -> what merchants think of its gate, in coin a cart
        fear: {}, // place -> how afraid people are of the ways around it
        carts: [],
        bands: [],
        news: [],
        dearth: {},
        tally: { carts: 0, grain: 0, wares: 0, robbed: 0 },
        made: 0,
        used: 0,
        yield: 300,
      });
    for (const p of this.places()) {
      if (p.id === L.at.town || p.id === L.at.village) continue; // before.js did it
      for (const k of ['grain', 'meat']) if (p.holds[k]) p.holds[k] = Math.round(p.holds[k] * YEAR);
    }
    // The generator counts in parts of a load; here everything is whole, so that it can be added up.
    for (const p of b.w.places)
      for (const k of Object.keys(p.holds)) {
        p.holds[k] = Math.round(p.holds[k]);
        if (!p.holds[k]) delete p.holds[k];
      }
    for (const p of this.places()) {
      p.holds.wares = p.holds.wares ?? 0;
      if (!p.holds.wares) delete p.holds.wares;
      this.count(p);
      if (p.id !== L.at.town && p.id !== L.at.village) p.holds.coin = s.at[p.id].people * 14;
    }
    // One harvest has to feed everybody in an ordinary year, whatever else is caught.
    const all = Object.values(s.at),
      of = k => all.reduce((a, x) => a + x[k], 0);
    s.yield = Math.round(
      cap(((of('mouths') - of('catch')) * YEAR * 1.12) / Math.max(1, of('farm')), 200, 700),
    );
    s.wares0 = this.wares();
  }
  // Every place where people live together. Those alone in the woods live off the woods.
  places() {
    return this.b.w.places.filter(p => p.end === null && p.kind !== 'lone');
  }
  towns() {
    return this.places().filter(p => p.kind !== 'camp' && this.s.at[p.id]?.people);
  }
  camps() {
    return this.places().filter(p => p.kind === 'camp');
  }
  // Those of a place who are not among the sixty.
  others(s) {
    const own = new Set(this.L.rest.homes);
    return this.b.members(s).filter(h => !own.has(h)).flatMap(h => this.b.members(h)); // prettier-ignore
  }
  count(p) {
    const { b, L } = this,
      o = { people: 0, mouths: 0, farm: 0, catch: 0, make: 0 };
    for (const q of this.others(p.id)) {
      const age = L.age(q),
        { trade } = b.get(L.home(q)),
        hand = age < 12 ? 0 : age < 16 || age > 64 ? 0.5 : 1;
      o.people++;
      o.mouths += age < 8 ? 0.5 : 1;
      if (trade === 'farmer') o.farm += hand;
      else if (trade === 'fisher' || trade === 'hunter') o.catch += hand * 1.9;
      else if (MAKERS.includes(trade)) o.make += hand;
    }
    this.s.at[p.id] = o;
  }
  has(s, what) {
    return this.b.get(s).holds[what] ?? 0;
  }
  food(s) {
    return FOOD.reduce((a, k) => a + this.has(s, k), 0);
  }
  wares() {
    let n = 0;
    for (const l of ['people', 'places']) for (const x of this.b.w[l]) n += x.holds.wares ?? 0;
    return n;
  }
  // How many days of food there are, for those who live from the store.
  lasts(s) {
    const o = this.s.at[s];
    return this.food(s) / Math.max(1, o.mouths - o.catch);
  }
  spare(s) {
    const o = this.s.at[s],
      left = YEAR - (this.b.day % YEAR) + 4;
    return Math.floor(this.food(s) - Math.max(0, o.mouths - o.catch) * left);
  }
  // What grain costs: dearer late in the year and after a poor harvest, and wherever the store will not last.
  price(s) {
    const late = (this.b.day % YEAR) / YEAR,
      left = YEAR * (1 - late),
      short = cap((left + 12) / (this.lasts(s) + 12), 0.8, 4);
    return this.L.rest.dear * (0.8 + 0.3 * late) * (0.7 + 0.3 * short);
  }
  away(p) {
    return this.s.carts.some(c => c.who === p) || this.s.bands.some(x => x.who.includes(p));
  }

  // ---- one day
  harvest(luck) {
    for (const p of this.towns()) {
      if (p.id === this.L.at.village) continue;
      const own = luck * (0.85 + 0.3 * this.chance('harvest'));
      this.L.grow(p.id, 'grain', Math.round(this.s.at[p.id].farm * this.s.yield * own));
    }
  }
  morning() {
    this.moves = []; // who is on the way today, for the picture
    const n = this.b.day % 8;
    for (const p of this.places())
      if (+p.id.slice(1) % 8 === n) {
        this.#lives(p);
        if (p.end === null) this.count(p);
      }
    for (const p of this.towns()) this.#eat(p);
    for (const p of this.camps()) this.#rob(p);
    this.#bands();
    this.#send();
    this.#hawk();
    if (this.b.day % 24 === 0) this.#dues();
    this.#carts();
    this.#news();
    for (const k of ['sour', 'fear'])
      for (const [x, v] of Object.entries(this.s[k])) {
        if (v < 0.05) delete this.s[k][x];
        else this.s[k][x] = Math.round(v * 0.97 * 1000) / 1000;
      }
  }
  #eat(p) {
    const { s, L } = this,
      o = s.at[p.id];
    if (p.id === L.at.village) return;
    if (o.catch) L.grow(p.id, 'meat', Math.round(o.catch));
    let left = Math.max(0, Math.round(o.mouths) - (p.id === L.at.town ? (s.fed ?? 0) : 0));
    const need = left;
    if (p.id === L.at.town) s.fed = 0;
    for (const k of FOOD) {
      const n = Math.min(left, this.has(p.id, k));
      if (n > 0) L.gone(p.id, k, n);
      left -= n;
    }
    // Things are made while there are not too many of them, and wear out.
    // Whoever has money wears better clothes and mends less, and so the money goes back to those who make them.
    const rich = cap(this.has(p.id, 'coin') / (o.people * 14 + 1), 0.4, 6),
      made = this.has(p.id, 'wares') < o.people * 5 ? Math.round(o.make * 0.5) : 0,
      worn = Math.min(this.has(p.id, 'wares') + made, Math.round((o.people / 16) * rich));
    const wares = this.has(p.id, 'wares') + made - worn;
    if (wares) p.holds.wares = wares;
    else delete p.holds.wares;
    s.made += made;
    s.used += worn;
    const was = s.hungry[p.id] ?? 0;
    if (left > need * 0.3) s.hungry[p.id] = was + 1;
    else if (was > 1) s.hungry[p.id] = was - 1;
    else delete s.hungry[p.id];
    if (s.hungry[p.id] === 5 && was === 4 && !(this.b.day - (s.dearth[p.id]?.[1] ?? -99) < 40)) {
      const lost = this.b.w.events.findLast(e => e.kind === 'robbed' && e.more.for === p.id && this.b.day - e.day < 40), // prettier-ignore
        e = this.b.tell('hunger', {
          place: p.id,
          w: 2,
          why: [this.b.get(L.rest.harvest)?.n < 90 ? L.rest.harvest : null, lost?.id].filter(Boolean),
        });
      s.dearth[p.id] = [e, this.b.day];
      this.hearOf(e, p.id);
    }
  }

  // ---- births, deaths, weddings, and those who go. Eight days at once.
  #lives(p) {
    const { b, L } = this,
      thin = (this.s.hungry[p.id] ?? 0) > 6 ? 3 : 1,
      l = this.others(p.id),
      free = [];
    for (const q of l) {
      if (!b.is(q) || this.away(q)) continue;
      const r = b.get(q),
        age = L.age(q),
        a = age < 3 ? 0.05 : age < 45 ? 0.008 : age < 58 ? 0.02 : ((age - 50) * (age - 50)) / 1100;
      if (this.chance('deaths') < (a / 12) * thin) {
        L.die(q, thin > 1 ? 'hunger' : age > 58 ? 'age' : 'illness', thin > 1 ? [this.s.dearth[p.id]?.[0]].filter(Boolean) : []); // prettier-ignore
        continue;
      }
      const mate = now(r.wed);
      if (r.sex === 1 && age > 17 && age < 42 && mate && L.home(mate) === L.home(q)) {
        const last = Math.max(-9999, ...L.kin.children(q).map(x => b.get(x).born));
        if (b.day - last > 1.3 * YEAR && this.chance('births') < 0.3 / 12) L.birth(q);
      }
      if (!mate && age >= 18 && age < 40) free.push(q);
    }
    if (p.kind === 'camp') return;
    for (const q of free) {
      if (!b.is(q) || now(b.get(q).wed) || b.get(q).sex !== 1 || this.chance('weddings') > 0.06) continue;
      const him = free.filter(x => b.is(x) && b.get(x).sex === 0 && !now(b.get(x).wed) && L.home(x) && !L.kin.blood(q, x)).sort((x, y) => Math.abs(L.age(x) - L.age(q)) - Math.abs(L.age(y) - L.age(q)) || id(x, y))[0]; // prettier-ignore
      if (!him) continue;
      const was = L.home(q),
        e = b.marry(q, him, { w: 1 });
      for (const x of [q, ...L.kin.children(q).filter(c => b.is(c) && L.home(c) === was && L.age(c) < 14)]) b.settle(x, L.home(him), e, 'wed'); // prettier-ignore
      if (!b.members(was).length) b.close(was, L.home(him), e);
      else L.orphans(was, e);
    }
    if ((this.s.hungry[p.id] ?? 0) > 9) this.#flee(p);
  }
  // Too long without enough: a household goes. The bold ones without much to lose take to the woods and live off the road.
  #flee(p) {
    const { b, L, s } = this,
      own = new Set(L.rest.homes),
      why = [s.dearth[p.id]?.[0]].filter(Boolean),
      go = b.members(p.id).filter(h => !own.has(h) && b.members(h).length && !b.members(h).some(q => this.away(q) || L.job(q) || b.w.posts.some(o => now(o.held) === q))), // prettier-ignore
      bold = h => trait(+L.head(h).slice(1), 'bold');
    if (!go.length) return;
    const h = go.sort((x, y) => bold(y) - bold(x) || id(x, y))[Math.floor(this.chance('leaving') * Math.min(4, go.length))]; // prettier-ignore
    if (bold(h) > 0.62 && L.age(L.head(h)) < 55 && this.chance('leaving') < 0.5) {
      const near = this.camps().find(c => far(c.at, p.at) < 6000 && this.able(c).length < 15),
        e = b.tell('outlaw', { by: L.head(h), who: b.members(h), place: p.id, w: 2, why });
      b.move(h, near?.id ?? this.#camp(p, L.head(h), e), e, 'outlaw');
      b.get(h).trade = 'raider';
      this.hearOf(e, p.id);
      return;
    }
    const to = [...this.ways.reach(p.id)]
      .filter(([x]) => x !== p.id && s.at[x]?.people > 8 && b.get(x).kind !== 'camp' && x !== L.at.village && !s.hungry[x]) // prettier-ignore
      .sort((x, y) => this.lasts(y[0]) / (1 + y[1].long / 9000) - this.lasts(x[0]) / (1 + x[1].long / 9000) || id(x[0], y[0]))[0]; // prettier-ignore
    if (!to) return;
    const e = b.tell('moved', { by: L.head(h), who: b.members(h), place: to[0], w: 1, why });
    b.move(h, to[0], e, 'hunger');
  }
  #camp(p, by, why) {
    const { b } = this,
      // beside a way, a good hour from home
      [, o] = [...this.ways.reach(p.id)].filter(([x, v]) => x !== p.id && v.long > 1500).sort((x, y) => x[1].long - y[1].long || id(x[0], y[0]))[0] ?? [null, null], // prettier-ignore
      line = o ? this.ways.line(o.by) : [p.at],
      at = line[Math.floor(line.length / 2)],
      c = b.add('places', { name: 'the camp near ' + p.name, kind: 'camp', at: [at[0] + 500, at[1] + 400], folk: p.folk, by, from: p.id, since: b.day, why }); // prettier-ignore
    this.s.at[c.id] = { people: 0, mouths: 0, farm: 0, catch: 0, make: 0 };
    this.ways.changed();
    return c.id;
  }

  // ---- carts. Somebody who has too much sends it where it is worth more than the way there, the gate and the fear of the road.
  #send() {
    const { b, L, s } = this;
    for (const p of this.towns()) {
      if (p.id === L.at.village) continue; // the sixty bring their own
      const most = this.spare(p.id);
      if (most < 60) continue;
      const here = this.price(p.id);
      let sent = 0;
      for (let k = 0; k < Math.min(3, Math.ceil(most / 1500)); k++) {
        if (this.chance('trade') > 0.6) continue;
        const best = [...this.ways.reach(p.id)]
          .filter(
            ([x]) =>
              x !== p.id &&
              x !== L.at.village &&
              b.get(x).end === null &&
              !['camp', 'lone'].includes(b.get(x).kind) &&
              s.at[x]?.people,
          ) // prettier-ignore
          .map(([x, o]) => {
            const due = s.carts.reduce(
                (a, c) => a + (c.to === x && c.what === 'grain' && !c.home ? c.n : 0),
                0,
              ),
              want = Math.min(LOAD, most - sent, -this.spare(x) - due),
              price = this.price(x),
              n = Math.min(want, Math.floor(this.has(x, 'coin') / price)),
              fear = o.by.reduce((a, y) => a + (s.fear[y] ?? 0), 0);
            return { x, o, n, price, gain: n * (price - here * 0.6) - o.long * 0.006 - (s.sour[x] ?? 0) - fear * 45 }; // prettier-ignore
          })
          .filter(c => c.n >= 30 && c.gain > 0)
          .sort((x, y) => y.gain - x.gain || id(x.x, y.x))[0];
        if (!best) break;
        const who = this.#driver(p.id);
        if (!who) break;
        const n = Math.min(best.n, this.has(p.id, 'grain'));
        if (n < 30) break;
        this.#leave(who, p.id, best.x, best.o, 'grain', n);
        sent += n;
      }
    }
  }
  // Whoever makes more than they need goes round with it, to where there is money.
  #hawk() {
    const { b, L, s } = this;
    for (const p of this.towns()) {
      if (p.id === L.at.village) continue;
      const { people } = s.at[p.id];
      // The emptier the purse, the more of them go.
      for (let k = Math.ceil(people / 150); k > 0; k--) {
        const n = Math.min(150, Math.floor(this.has(p.id, 'wares') - people * 0.8));
        if (n < 20 || this.has(p.id, 'coin') > people * 20 || this.chance('trade') > 0.6) continue;
        const to = [...this.ways.reach(p.id)]
          .filter(
            ([x]) =>
              x !== p.id &&
              x !== L.at.village &&
              s.at[x]?.people &&
              b.get(x).end === null &&
              b.get(x).kind !== 'camp',
          ) // prettier-ignore
          .map(([x, o]) => {
            const lack = this.#lack(x) - this.#due(x, 'wares'),
              fear = o.by.reduce((a, y) => a + (s.fear[y] ?? 0), 0);
            return { x, o, n: Math.min(n, lack), gain: lack - o.long * 0.002 - fear * 10 - (s.sour[x] ?? 0) };
          })
          .filter(c => c.n >= 15 && c.gain > 0)
          .sort((x, y) => y.gain - x.gain || id(x.x, y.x))[0];
        const who = to && this.#driver(p.id);
        if (!who) break;
        this.#leave(who, p.id, to.x, to.o, 'wares', to.n);
      }
    }
  }
  // What is on its way there already.
  #due(x, what) {
    return this.s.carts.reduce((a, c) => a + (c.to === x && c.what === what && !c.home ? c.n : 0), 0);
  }
  #leave(who, from, to, o, what, n) {
    const { b, s } = this;
    b.take(from, who, what, n);
    s.carts.push({ who, from, to, by: o.by, long: Math.round(o.long), m: 0, what, n, day: b.day });
    s.tally.carts++;
  }
  // How much of what is made elsewhere a place would still buy: more, the more money it has.
  #lack(x) {
    const { people } = this.s.at[x];
    return Math.floor(Math.min(people * cap(this.has(x, 'coin') / Math.max(1, people) / 7, 0.5, 8) - this.has(x, 'wares'), this.has(x, 'coin') / 6)); // prettier-ignore
  }
  // Somebody who can go: merchants before others, and rather whoever went before.
  #driver(p) {
    const { b, L } = this,
      went = q => (this.s.went?.[q] ?? 0) * 0.02,
      fit = q => (b.get(L.home(q)).trade === 'merchant' ? 1 : 0) + 0.5 * trait(+q.slice(1), 'bold') + Math.min(0.5, went(q)); // prettier-ignore
    const l = this.others(p).filter(q => L.age(q) >= 17 && L.age(q) < 58 && !this.away(q) && !b.w.posts.some(o => now(o.held) === q)), // prettier-ignore
      who = l.sort((x, y) => fit(y) - fit(x) || id(x, y))[0];
    if (who) (this.s.went ??= {})[who] = (this.s.went[who] ?? 0) + 1;
    return who;
  }
  #carts() {
    const { b, L, s } = this;
    for (const c of [...s.carts]) {
      if (!s.carts.includes(c)) continue;
      const drop = () => (s.carts = s.carts.filter(x => x !== c));
      if (!b.is(c.who)) {
        drop();
        continue;
      }
      const from = c.m;
      c.m = Math.min(c.long, c.m + PACE);
      this.moves.push({ who: c.who, by: c.home ? [...c.by].reverse() : c.by, from: from / c.long, to: c.m / c.long, cart: true }); // prettier-ignore
      if (c.m < c.long) continue;
      if (!c.home) {
        if (b.get(c.to).end === null && c.n) this.#sell(c);
        c.home = true;
        c.m = 0;
      } else {
        const back = L.home(c.who);
        for (const [k, n] of Object.entries(b.get(c.who).holds)) b.take(c.who, b.get(c.from).end === null ? c.from : back, k, n); // prettier-ignore
        drop();
      }
    }
  }
  #sell(c) {
    const { b, L, s } = this,
      grain = c.what === 'grain',
      price = grain ? this.price(c.to) : 3,
      // Hunger makes people pay what they have.
      n = Math.min(c.n, Math.floor(this.has(c.to, 'coin') / price)),
      coin = Math.min(this.has(c.to, 'coin'), Math.round(n * price));
    if (n < 1) return;
    b.take(c.who, c.to, c.what, n);
    b.take(c.to, c.who, 'coin', coin);
    s.tally[c.what] += n;
    c.n -= n;
    if (c.to === L.at.town) {
      const toll = L.toll(coin),
        paid = L.gate(c.who, c.who, coin);
      if (paid > toll) {
        // They will tell the others on the road, and some tell the leader.
        s.sour[c.to] = Math.round(((s.sour[c.to] ?? 0) + (paid - toll) * 0.5) * 100) / 100;
        const k = b.w.knows.findLast(x => x.who === c.who);
        if (this.chance('complaints') < 0.25 + 0.3 * L.temper(c.who).dutiful) L.complain(c.who, k);
      }
      this.#brings(c);
    }
    if (!grain) return;
    // For the coin they buy what is made here, as much as their own place would like.
    const left = Math.max(0, this.has(c.to, 'wares') - s.at[c.to].people * 0.7),
      w = Math.floor(Math.min(left, Math.max(0, this.#lack(c.from)), ((b.get(c.who).holds.coin ?? 0) * 0.95) / 3)); // prettier-ignore
    if (w > 0) {
      b.take(c.to, c.who, 'wares', w);
      b.take(c.who, c.to, 'coin', w * 3);
      s.tally.wares += w;
    }
  }

  // Whoever is ruled from elsewhere pays for it.
  #dues() {
    for (const p of this.towns()) {
      const up = now(p.under),
        n = Math.floor(this.has(p.id, 'coin') * 0.04);
      if (up && n > 0 && this.b.get(up).end === null) this.b.take(p.id, up, 'coin', n);
    }
  }

  // ---- robbers
  // A cart of the sixty, or any other, on its way between two places. Whoever is robbed keeps nothing of what they carried.
  waylay(who, by) {
    const { L, b } = this,
      line = this.ways.line(by),
      camp = this.camps().find(c => this.able(c).length > 1 && this.#hungry(c) && line.some(q => far(q, c.at) < FEARED)); // prettier-ignore
    if (!camp || this.chance('robbers') > 0.25) return null;
    return this.#robbery(camp, who, line, by, L.at.town, b.get(who).holds);
  }
  able(c) {
    return this.b
      .members(c.id)
      .flatMap(h => this.b.members(h))
      .filter(q => this.L.age(q) >= 16 && this.L.age(q) < 60)
      .sort(id);
  }
  #hungry(c) {
    const n = this.b.members(c.id).flatMap(h => this.b.members(h)).length;
    return this.food(c.id) < n * 14;
  }
  #rob(camp) {
    const { b, L, s } = this,
      l = this.able(camp),
      all = b.members(camp.id).flatMap(h => b.members(h)).length;
    if (!all) {
      this.#gone(camp, null, null);
      return;
    }
    // What they do not steal they catch, if badly.
    const eat = Math.min(this.food(camp.id), Math.ceil(all / 2));
    let left = eat;
    for (const k of FOOD) {
      const n = Math.min(left, this.has(camp.id, k));
      if (n > 0) L.gone(camp.id, k, n);
      left -= n;
    }
    if (this.#hungry(camp) && this.has(camp.id, 'coin') > 30) this.#buys(camp, all);
    if (!l.length || !this.#hungry(camp) || this.chance('robbers') > 0.45) return;
    const hit = s.carts
      .filter(c => c.n || (b.get(c.who).holds.coin ?? 0) > 40)
      .map(c => ({ c, line: this.ways.line(c.by) }))
      .filter(({ line }) => line.some(q => far(q, camp.at) < FEARED))
      .sort((x, y) => y.c.n - x.c.n || id(x.c.who, y.c.who))[0];
    if (!hit) return;
    const { c, line } = hit,
      { holds } = b.get(c.who);
    if (this.#robbery(camp, c.who, line, c.by, c.home ? c.from : c.to, holds)) {
      c.n = 0;
      if (!c.home) [c.home, c.m] = [true, Math.max(0, c.long - c.m)]; // nothing left to sell
    }
  }
  // Nobody asks where the money comes from, as long as it is money.
  #buys(camp, all) {
    const from = this.towns().filter(p => p.id !== this.L.at.village && this.has(p.id, 'grain') > 200).sort((x, y) => far(x.at, camp.at) - far(y.at, camp.at) || id(x.id, y.id))[0]; // prettier-ignore
    if (!from) return;
    const price = this.price(from.id) * 1.5,
      n = Math.min(all * 14, this.has(from.id, 'grain') - 100, Math.floor(this.has(camp.id, 'coin') / price)),
      coin = Math.min(this.has(camp.id, 'coin'), Math.round(n * price));
    if (n < 1) return;
    this.b.take(from.id, camp.id, 'grain', n);
    this.b.take(camp.id, from.id, 'coin', coin);
  }
  #robbery(camp, who, line, by, meant, holds) {
    const { b, L, s } = this,
      l = this.able(camp),
      lead = l.sort((x, y) => trait(+y.slice(1), 'bold') - trait(+x.slice(1), 'bold') || id(x, y))[0],
      at = line.reduce((a, q) => (far(q, camp.at) < far(a, camp.at) ? q : a)),
      what = holds.grain ? 'grain' : holds.wares && !holds.coin ? 'wares' : 'coin',
      n = holds[what] ?? 0,
      near = [...by].sort((x, y) => far(b.get(x).at, at) - far(b.get(y).at, at) || id(x, y))[0];
    if (!n) return null;
    const e = b.tell('robbed', { by: lead, to: who, who: l.slice(0, 8), what, n, place: near, at, w: 2, why: [camp.why].filter(Boolean), more: { camp: camp.id, for: meant } }); // prettier-ignore
    for (const [k, v] of Object.entries(holds)) b.take(who, camp.id, k, v);
    s.tally.robbed++;
    for (const x of by) s.fear[x] = Math.round(((s.fear[x] ?? 0) + 1) * 1000) / 1000;
    const fights = trait(+who.slice(1), 'bold') > 0.6 && this.chance('robbers') < 0.5;
    if (fights && this.chance('robbers') < 0.4) {
      const d = L.die(who, 'robbers', [e], near);
      this.#tell(d);
    } else L.hear(who, e);
    this.#tell(e);
    return e;
  }

  // ---- those sent after them
  // Who answers for a place: its ruler's seat, or its own.
  #lord(s) {
    const { b } = this,
      up = now(b.get(s).under),
      seat = x => b.w.posts.find(o => o.of === x && o.what === 'leader' && o.end === null && now(o.held));
    return [up && b.get(up).end === null ? up : null, s].filter(Boolean).find(x => seat(x) && this.s.at[x]?.people > 40) ?? null; // prettier-ignore
  }
  #bands() {
    const { b, L, s } = this;
    if (b.day % 4 === 0)
      for (const camp of this.camps()) {
        if (s.bands.some(x => x.camp === camp.id)) continue;
        const lately = b.w.events.filter(e => e.kind === 'robbed' && e.more.camp === camp.id && e.day > b.day - 40 && e.day < b.day - 1); // prettier-ignore
        if (lately.length < 2) continue;
        const from = lately.map(e => this.#lord(e.more.for) ?? this.#lord(e.place)).find(Boolean);
        if (!from) continue;
        const seat = b.w.posts.find(o => o.of === from && o.what === 'leader' && now(o.held)),
          by = now(seat.held),
          can = b
            .members(from)
            .flatMap(h => b.members(h))
            .filter(q => q !== by && L.age(q) >= 18 && L.age(q) < 50 && !b.get(q).ill && !this.away(q) && !b.w.posts.some(o => now(o.held) === q)), // prettier-ignore
          fit = q => (b.get(L.home(q)).trade === 'guard' ? 1 : 0) + trait(+q.slice(1), 'bold') - (b.get(q).sex === 1 ? 0.4 : 0), // prettier-ignore
          them = this.able(camp).length,
          who = can.sort((x, y) => fit(y) - fit(x) || id(x, y)).slice(0, Math.min(Math.floor(can.length / 3), Math.max(4, Math.ceil(them * 1.1)))); // prettier-ignore
        // Nobody goes to be killed for nothing.
        if (who.length < them * 0.8 || who.length < 4) continue;
        const e = b.tell('sent', { by, who, place: from, w: 2, why: lately.slice(-3).map(x => x.id), more: { camp: camp.id } }); // prettier-ignore
        this.hearOf(e, from);
        s.bands.push({ who, from, camp: camp.id, e, due: b.day + 1 + Math.ceil(far(b.get(from).at, camp.at) / PACE) }); // prettier-ignore
      }
    for (const x of [...s.bands]) {
      x.who = x.who.filter(q => b.is(q));
      if (b.day < x.due && x.who.length) {
        this.moves.push({ who: x.who[0], line: [b.get(x.from).at, b.get(x.camp).at], from: 0, to: 1, band: x.who.length }); // prettier-ignore
        continue;
      }
      s.bands = s.bands.filter(y => y !== x);
      if (x.who.length && b.get(x.camp).end === null) this.#fight(x);
    }
  }
  #fight({ who, from, camp, e }) {
    const { b, L } = this,
      c = b.get(camp),
      them = this.able(c),
      might = l => l.reduce((a, q) => a + 0.5 + trait(+q.slice(1), 'bold'), 0) * (0.7 + 0.6 * this.chance('fights')), // prettier-ignore
      [us, they] = [might(who) * 1.25, might(them)], // they come armed, and at night
      won = us > they,
      fell = (l, share) => l.filter(() => this.chance('fights') < share);
    const x = b.tell(won ? 'routed' : 'repelled', { by: who[0], to: them[0] ?? null, who, place: from, at: c.at, w: 3, why: [e], more: { camp } }), // prettier-ignore
      dead = [...fell(who, won ? 0.08 : 0.25), ...fell(them, won ? 0.35 : 0.08)];
    for (const q of dead) this.#tell(L.die(q, 'fight', [x], from));
    this.hearOf(x, from);
    this.#tell(x);
    if (won) this.#gone(c, x, from);
  }
  // A camp ends. What they had is brought home, and those who are left go wherever somebody lets them.
  #gone(c, x, from) {
    const { b, s, L } = this,
      into = from ?? L.at.town;
    for (const [k, n] of Object.entries(c.holds)) b.take(c.id, into, k, n);
    for (const h of b.members(c.id)) {
      const to = this.towns()
        .filter(p => p.id !== L.at.village && p.id !== from)
        .sort((p, q) => far(p.at, c.at) - far(q.at, c.at) || id(p.id, q.id))[0];
      b.move(h, to?.id ?? into, x, 'let in');
      b.get(h).trade = 'woodcutter';
    }
    const why = x ?? b.tell('abandoned', { place: c.id, w: 1 });
    b.end(c.id, why);
    delete s.at[c.id];
    this.ways.changed();
  }

  // ---- news. It goes no faster than people do, and only to those it means something to.
  // Everybody in a place where the sixty live knows at once what happens there.
  hearOf(e, place) {
    const { b, L } = this;
    if (place !== L.at.town && place !== L.at.village) return;
    for (const p of L.grown()) if (b.place(p) === place) L.hear(p, e, { how: 'saw', sure: 0.95 });
  }
  #tell(e) {
    const { b, L, s } = this,
      ev = b.get(e),
      at = ev.at ?? b.get(ev.place).at;
    for (const to of [L.at.town, L.at.village]) s.news.push({ e, to, day: b.day + 1 + Math.round(far(at, b.get(to).at) / 6000) }); // prettier-ignore
  }
  #news() {
    const { b, L, s } = this,
      due = s.news.filter(x => x.day <= b.day);
    if (!due.length) return;
    s.news = s.news.filter(x => x.day > b.day);
    for (const { e, to } of due) {
      const ev = b.get(e),
        about = [ev.to, ev.by, ...ev.who].filter(x => x?.[0] === 'p'),
        // kin and friends hear of it, and whoever keeps the gate and the seat
        l = L.grown().filter(p => b.place(p) === to && !b.knows(p, e) && (about.some(x => L.feel(p, x) > 0.2) || L.job(p))); // prettier-ignore
      for (const p of l) L.hear(p, e, { how: 'told', sure: 0.85 });
    }
  }
  // A driver at the gate tells whoever stands there the worst they know.
  #brings(c) {
    const { b, L } = this,
      g = L.holder('guard of the gate')[0],
      k =
        g && b.w.knows.findLast(x => x.who === c.who && b.get(x.of).kind === 'robbed' && b.day - x.day < 30);
    if (k && !b.knows(g, k.of)) L.hear(g, k.of, { how: 'told', from: c.who, sure: 0.85 });
  }
}

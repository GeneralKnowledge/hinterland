// The rest of the land: every other village and town of the same world, and what goes on between them. The sixty are followed one by one in days.js; of
// everybody else only how many there are, how old, and what they live on. Every settlement has one store, one purse and one count of people, all of it in
// the shared record. Whoever has to be somebody, because they drive a cart, lead robbers or hold a seat, steps out of the number with a name, and there is
// one less in it. Nothing is kept twice: grain is in a store, on somebody's cart or in a house.
import { now } from '../record/form.js';
import { trait } from '../history/years.js';
import { given, family } from '../history/names.js';
import { hash } from '../history/sums.js';
import { Ways, far } from './ways.js';

const YEAR = 96,
  LOAD = 220, // meals on one cart
  PACE = 16000, // metres in a day, with a loaded cart
  FOOD = ['bread', 'meat', 'flour', 'grain'],
  WORTH = { tools: 6, wares: 3 }, // ploughs, rods and axes; clothes, pots and what else a house needs
  FEARED = 3500, // how far from their camp robbers go
  // by tens of years of age: how much one eats, how much one works, how many die in a year, how many of the women have a child
  EATS = [0.6, 1, 1, 1, 1, 1, 1, 1, 1],
  WORKS = [0, 0.6, 1, 1, 1, 1, 0.7, 0.5, 0.4],
  DIES = [0.02, 0.008, 0.008, 0.008, 0.013, 0.03, 0.2, 0.5, 0.8],
  BEARS = [0, 0.03, 0.17, 0.12, 0.01, 0, 0, 0, 0];
const cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  id = (x, y) => +x.slice(1) - +y.slice(1),
  sum = l => l.reduce((a, x) => a + x, 0);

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
        at: {}, // place -> { people, mouths, farm, catch, make, smith }, counted again every eight days
        fields: {}, // place -> how many can live off its fields
        hungry: {},
        sour: {}, // place -> what merchants think of its gate, in coin a cart
        fear: {}, // place -> how afraid people are of the ways around it
        carts: [],
        bands: [],
        news: [],
        dearth: {},
        went: {}, // who has driven a cart -> how often
        last: {}, // and when they last did
        tally: { carts: 0, grain: 0, wares: 0, tools: 0, robbed: 0, lent: 0 },
        yield: 300,
      });
    for (const p of this.places()) {
      if (p.id === L.at.town || p.id === L.at.village) continue; // before.js did it
      for (const k of ['grain', 'meat']) if (p.holds[k]) p.holds[k] *= YEAR;
    }
    // The generator counts in parts of a load; here everything is whole, so that it can be added up.
    for (const p of b.w.places)
      for (const k of Object.keys(p.holds)) {
        p.holds[k] = Math.round(p.holds[k]);
        if (!p.holds[k]) delete p.holds[k];
      }
    for (const c of b.w.counts) {
      // whoever has no trade helps in the fields
      const t = c.more.trades,
        rest = c.n - sum(Object.values(t));
      if (rest > 0) t.farmer = (t.farmer ?? 0) + rest;
    }
    for (const p of this.places()) {
      const o = this.count(p);
      s.fields[p.id] = Math.ceil(o.farm * 1.2) + 4;
      for (const [k, n] of [['tools', o.farm + o.catch / 1.9], ['wares', o.people]]) if (Math.round(n) > (p.holds[k] ?? 0)) p.holds[k] = Math.round(n); // prettier-ignore
    }
    // As much money as there are people to use it, where the years have put it; the same for everybody if they do not say.
    const l = this.places().filter(p => p.id !== L.at.town && p.id !== L.at.village && s.at[p.id].people),
      had = sum(l.map(p => p.holds.coin ?? 0)),
      each = sum(l.map(p => s.at[p.id].people)) * 14;
    for (const p of l)
      p.holds.coin = Math.round(had ? ((p.holds.coin ?? 0) / had) * each : s.at[p.id].people * 14) || 1;
    // One harvest has to feed everybody in an ordinary year, whatever else is caught.
    const all = Object.values(s.at),
      of = k => all.reduce((a, x) => a + x[k], 0);
    s.yield = Math.round(
      cap(((of('mouths') - of('catch')) * YEAR * 1.2) / Math.max(1, of('farm')), 200, 700),
    );
    s.goods = Object.fromEntries(Object.keys(WORTH).map(k => [k, { begun: this.all(k), made: 0, used: 0 }]));
    s.lives = { begun: b.people(), born: 0, died: 0 };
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
  // Those of a place who have a name and are not among the sixty.
  others(s) {
    const own = new Set(this.L.rest.homes);
    return this.b.members(s).filter(h => !own.has(h)).flatMap(h => this.b.members(h)); // prettier-ignore
  }
  // And those who are only counted, one number for each people that lives there.
  counts(s) {
    return this.b.w.counts.filter(c => c.place === s && c.n);
  }
  count(p) {
    const { b, L } = this,
      o = { people: 0, mouths: 0, farm: 0, catch: 0, make: 0, smith: 0, hands: 0 },
      works = (trade, n) => {
        if (trade === 'farmer') o.farm += n;
        else if (trade === 'fisher' || trade === 'hunter') o.catch += n * 1.9;
        else if (trade === 'smith') o.smith += n;
        else if (!['guard', 'raider', 'innkeeper', 'healer', 'miller'].includes(trade)) o.make += n;
        o.hands += n;
      };
    for (const c of this.counts(p.id)) {
      const { ages, trades } = c.more,
        by = f => sum(ages.map(([m, w], i) => (m + w) * f[i])),
        hands = by(WORKS);
      o.people += c.n;
      o.mouths += by(EATS);
      for (const t in trades) works(t, (hands * trades[t]) / c.n);
    }
    for (const q of this.others(p.id)) {
      const age = L.age(q);
      o.people++;
      o.mouths += age < 8 ? 0.5 : 1;
      works(b.get(L.home(q)).trade, age < 12 ? 0 : age < 16 || age > 64 ? 0.5 : 1);
    }
    for (const k in o) o[k] = Math.round(o[k] * 100) / 100;
    return (this.s.at[p.id] = o);
  }

  // ---- between a number and somebody
  // About so many: 2.3 is two, and three times in ten one more.
  some(n, of) {
    return Math.floor(n) + (this.chance(of) < n % 1 ? 1 : 0);
  }
  #pick(l, of) {
    let at = this.chance(of) * sum(l);
    const i = l.findIndex(n => (at -= n) < 0);
    return i < 0 ? l.findLastIndex(n => n > 0) : i;
  }
  // One less, or one more, in what is known of a number.
  #less(c, age, sex) {
    const { trades } = c.more,
      l = Object.keys(trades),
      t = l[this.#pick(Object.values(trades), 'who')];
    c.more.ages[age][sex]--;
    if (!--trades[t]) delete trades[t];
    return t;
  }
  #more(c, age, sex, trade) {
    const { trades } = c.more;
    c.more.ages[age][sex]++;
    trade ??= Object.keys(trades)[this.#pick(Object.values(trades), 'who')] ?? 'farmer';
    trades[trade] = (trades[trade] ?? 0) + 1;
  }
  // Somebody grown, out of all who are counted there: which number, how old, man or woman.
  #any(s, from = 2, to = 4) {
    const cells = this.counts(s).flatMap(
      c =>
      c.more.ages.flatMap((l, age) => l.map((n, sex) => ({ c, age, sex, n: age < from || age > to ? 0 : n * (sex ? 0.4 : 1) }))), // prettier-ignore
    );
    return sum(cells.map(x => x.n)) ? cells[this.#pick(cells.map(x => x.n), 'who')] : null; // prettier-ignore
  }
  // One of a number becomes somebody: somebody who has been before, if there is one who fits, or else new to the record. Whatever they do now is remembered.
  #call(s, trade, { why, from, to } = {}) {
    const { b, L } = this,
      before = b.w.people.find(p => {
        const c = p.dead === null && p.counted.length && now(p.counted);
        if (!c || b.get(c).place !== s || !b.get(c).n) return false;
        const age = Math.floor(L.age(p.id) / 10);
        return age >= (from ?? 2) && age <= (to ?? 4) && b.get(c).more.ages[age][p.sex] > 0;
      }),
      x = before ? { c: b.get(now(before.counted)), age: Math.floor(L.age(before.id) / 10), sex: before.sex } : this.#any(s, from, to); // prettier-ignore
    if (!x) return null;
    const { c, age, sex } = x,
      { tongue } = b.get(c.folk).more,
      luck = hash(b.w.made.seed ?? 1, L.rest.luck ?? 0, 'called', c.id, c.out),
      home = b.household({ line: before?.line ?? family(tongue, luck), folk: c.folk, trade }, s);
    this.#less(c, age, sex);
    const p = before
      ? b.call(c.id, { who: before.id, home, why })
      : b.call(c.id, {
          name: given(tongue, sex, luck),
          line: b.get(home).line,
          sex,
          born: b.day - Math.floor((age + 0.05 + 0.9 * this.chance('who')) * 10 * YEAR),
          home,
          why,
        });
    const { temper } = b.get(p);
    for (const t of ['bold', 'kind', 'greedy', 'dutiful', 'open']) temper[t] ??= Math.round((trait(+p.slice(1), t) * 0.9 + 0.05) * 100) / 100; // prettier-ignore
    return p;
  }
  // Whoever has had nothing to do with anything for a year is one of the number again. Their name and what they did stay in the record.
  #back() {
    const { b, L, s } = this,
      spoken = new Set(b.w.knows.flatMap(k => [b.get(k.of).by, b.get(k.of).to]));
    for (const p of b.w.people) {
      if (p.dead !== null || !p.counted.length || now(p.counted) || spoken.has(p.id)) continue;
      if (this.away(p.id) || b.day - Math.max(s.last[p.id] ?? -999, p.counted.at(-1).until) < YEAR || b.w.posts.some(o => now(o.held) === p.id)) continue; // prettier-ignore
      const at = b.place(p.id),
        h = L.home(p.id),
        c = this.#row(at, p.folk);
      if (!at || b.members(h).length > 1) continue;
      const { trade, holds } = b.get(h);
      for (const x of [holds, p.holds]) for (const k of Object.keys(x)) b.take(x === holds ? h : p.id, at, k, x[k]); // prettier-ignore
      const e = b.dismiss(p.id, c.id);
      b.settle(p.id, null, e);
      b.close(h, null, e);
      this.#more(c, Math.min(8, Math.floor(L.age(p.id) / 10)), p.sex, trade);
    }
  }
  #row(s, folk) {
    const { b } = this;
    return (
      b.w.counts.find(c => c.place === s && c.folk === folk) ??
      b.get(b.count({ name: b.get(s).name, place: s, folk, n: 0, more: { ages: Array.from({ length: 9 }, () => [0, 0]), trades: {} } })) // prettier-ignore
    );
  }
  // Some of them go to live elsewhere, still as a number.
  #go(from, to, n, trade) {
    let gone = 0;
    for (; gone < n; gone++) {
      const x = this.#any(from, 0, 8);
      if (!x) break;
      const t = this.#less(x.c, x.age, x.sex);
      this.b.tally(x.c.id, 'left', 1);
      const c = this.#row(to, x.c.folk);
      this.b.tally(c.id, 'came', 1);
      this.#more(c, x.age, x.sex, trade ?? t);
    }
    return gone;
  }
  #dead(s, n) {
    for (let i = 0; i < n; i++) {
      const x = this.#any(s, 1, 5);
      if (!x) return;
      this.#less(x.c, x.age, x.sex);
      this.b.tally(x.c.id, 'died', 1);
      this.s.lives.died++;
    }
  }

  // ---- stores
  has(s, what) {
    return this.b.get(s).holds[what] ?? 0;
  }
  food(s) {
    return FOOD.reduce((a, k) => a + this.has(s, k), 0);
  }
  all(what) {
    let n = 0;
    for (const l of ['people', 'households', 'places']) for (const x of this.b.w[l]) n += x.holds[what] ?? 0;
    return n;
  }
  // Tools and wares are made and wear out. How many of each is kept count of.
  make(x, what, n) {
    if (!(n > 0)) return;
    const { holds } = this.b.get(x);
    holds[what] = (holds[what] ?? 0) + n;
    this.s.goods[what].made += n;
  }
  wear(x, what, n) {
    const { holds } = this.b.get(x);
    n = Math.min(n, holds[what] ?? 0);
    if (!(n > 0)) return 0;
    holds[what] -= n;
    if (!holds[what]) delete holds[what];
    this.s.goods[what].used += n;
    return n;
  }
  // With blunt axes and broken ploughs people bring home less, but never nothing.
  #kit(s) {
    const { farm, catch: caught } = this.s.at[s];
    return 0.85 + 0.15 * cap(this.has(s, 'tools') / Math.max(1, farm + caught / 1.9), 0, 1);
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
    return this.s.carts.some(c => c.who === p) || this.s.bands.some(x => x.lead === p);
  }

  // ---- one day
  harvest(luck) {
    for (const p of this.towns()) {
      if (p.id === this.L.at.village) continue;
      const own = luck * (0.85 + 0.3 * this.chance('harvest'));
      this.L.grow(p.id, 'grain', Math.round(this.s.at[p.id].farm * this.s.yield * own * this.#kit(p.id)));
    }
  }
  morning() {
    this.moves = []; // who is on the way today, for the picture
    const n = this.b.day % 8;
    for (const p of this.b.w.places)
      if (p.end === null && +p.id.slice(1) % 8 === n) {
        this.#lives(p);
        if (p.kind !== 'lone' && p.end === null) this.count(p);
      }
    for (const p of this.towns()) this.#eat(p);
    for (const p of this.camps()) this.#rob(p);
    this.#bands();
    this.#send();
    this.#hawk();
    this.#borrow();
    if (this.b.day % 24 === 0) this.#dues();
    if (this.b.day % 24 === 12) this.#back();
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
    if (o.catch) L.grow(p.id, 'meat', this.some(o.catch * this.#kit(p.id), 'catch'));
    // When little is left people eat less of it, and look for more in the woods and the gardens. Going without for a day is no more than that.
    const few = this.lasts(p.id) < 10,
      need = Math.max(0, Math.round(o.mouths * (few ? 0.8 : 1)) - (p.id === L.at.town ? (s.fed ?? 0) : 0));
    let left = need;
    if (p.id === L.at.town) s.fed = 0;
    if (few) L.grow(p.id, 'meat', Math.round(need * 0.3));
    for (const k of FOOD) {
      const n = Math.min(left, this.has(p.id, k));
      if (n > 0) L.gone(p.id, k, n);
      left -= n;
    }
    // Things are made while there are not too many of them, and wear out.
    // Whoever has money wears better clothes and mends less, and so the money goes back to those who make them.
    const rich = cap(this.has(p.id, 'coin') / (o.people * 14 + 1), 0.4, 6),
      hands = o.farm + o.catch / 1.9;
    if (this.has(p.id, 'wares') < o.people * 5) this.make(p.id, 'wares', this.some(o.make * 0.5, 'made'));
    if (this.has(p.id, 'tools') < hands * 2 + o.smith * 60) this.make(p.id, 'tools', this.some(o.smith * 0.8 + (this.has(p.id, 'tools') < hands * 0.7 ? o.make * 0.08 : 0), 'made')); // prettier-ignore
    this.wear(p.id, 'wares', this.some((o.people / 16) * rich, 'worn'));
    this.wear(p.id, 'tools', this.some(hands / YEAR, 'worn'));

    const was = s.hungry[p.id] ?? 0;
    if (left > need * 0.3) s.hungry[p.id] = was + 1;
    else if (was > 2) s.hungry[p.id] = was - 2;
    else delete s.hungry[p.id];
    if (s.hungry[p.id] === 8 && was === 7 && !(this.b.day - (s.dearth[p.id]?.[1] ?? -99) < 40)) {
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

  // ---- births, deaths, and those who go. Eight days at once.
  #lives(p) {
    const { b, L, s } = this,
      hungry = s.hungry[p.id] ?? 0,
      thin = hungry > 40 ? 2.5 : hungry > 16 ? 1.4 : 1,
      part = 8 / YEAR;
    for (const c of this.counts(p.id)) {
      const { ages } = c.more;
      let born = 0;
      for (let k = 8; k >= 0; k--)
        for (const sex of [0, 1]) {
          const died = Math.min(ages[k][sex], this.some(ages[k][sex] * DIES[k] * part * thin, 'deaths'));
          for (let i = 0; i < died; i++) this.#less(c, k, sex);
          b.tally(c.id, 'died', died);
          s.lives.died += died;
          if (sex) born += this.some((ages[k][1] * BEARS[k] * part) / thin, 'births');
          const older = k < 8 ? Math.min(ages[k][sex], this.some((ages[k][sex] * part) / 10, 'years')) : 0;
          ages[k][sex] -= older;
          if (older) ages[k + 1][sex] += older;
        }
      for (let i = 0; i < born; i++) this.#more(c, 0, this.chance('births') < 0.5 ? 1 : 0);
      b.tally(c.id, 'born', born);
      s.lives.born += born;
    }
    for (const q of this.others(p.id)) {
      if (!b.is(q) || this.away(q)) continue;
      const age = L.age(q),
        a = age < 3 ? 0.05 : age < 45 ? 0.008 : age < 58 ? 0.02 : ((age - 50) * (age - 50)) / 1100;
      if (this.chance('deaths') < a * part * thin) L.die(q, thin > 2 ? 'hunger' : age > 58 ? 'age' : 'illness', thin > 2 ? [s.dearth[p.id]?.[0]].filter(Boolean) : []); // prettier-ignore
    }
    if (p.kind === 'lone' || p.kind === 'camp') return;
    if (!this.counts(p.id).length) return this.#left(p);
    if (p.id !== L.at.town) this.#seat(p);
    this.#turnTo(p);
    if (hungry > 20) this.#flee(p);
  }
  // Nobody lives there any more. What is left is taken along by whoever is nearest.
  #left(p) {
    const { b, L } = this;
    if (b.members(p.id).length || this.s.at[p.id]?.people === undefined || p.id === L.at.village || p.id === L.at.town) return; // prettier-ignore
    const to = this.towns().filter(x => x.id !== p.id).sort((x, y) => far(x.at, p.at) - far(y.at, p.at) || id(x.id, y.id))[0]; // prettier-ignore
    if (!to) return;
    for (const [k, n] of Object.entries(p.holds)) b.take(p.id, to.id, k, n);
    b.end(p.id, b.tell('abandoned', { place: p.id, w: 2 }));
    delete this.s.at[p.id];
    this.ways.changed();
  }
  // A place with a seat does not leave it empty for long.
  #seat(p) {
    const { b } = this,
      o = b.w.posts.find(x => x.of === p.id && x.what === 'leader' && x.end === null);
    if (!o || now(o.held)) return;
    const last = o.held.at(-1),
      by = this.#call(p.id, 'farmer', { from: 3, to: 5, why: last?.end });
    if (!by) return;
    b.pass(o.id, 'held', by, b.tell('leader', { by, to: last?.who ?? null, place: p.id, what: 'chosen', why: last?.end ? [last.end] : [], w: 2 })); // prettier-ignore
  }
  // A household takes up what the place lacks: fields where there are any left, a craft where there is food enough.
  #turnTo(p) {
    const { s } = this,
      o = s.at[p.id],
      l = this.counts(p.id).sort((x, y) => y.n - x.n)[0];
    if (!o || !l || this.chance('trades') > 0.25) return;
    const { trades } = l.more,
      turn = (from, to) => {
        const n = Math.min(4, trades[from] ?? 0);
        if (!n || from === to) return;
        trades[from] -= n;
        if (!trades[from]) delete trades[from];
        trades[to] = (trades[to] ?? 0) + n;
      },
      crafts = ['weaver', 'builder', 'merchant', 'woodcutter', 'salter', 'quarrier', 'miner'],
      most = crafts.sort((x, y) => (trades[y] ?? 0) - (trades[x] ?? 0))[0];
    if (this.lasts(p.id) < (YEAR - (this.b.day % YEAR)) * 0.8 && o.farm < s.fields[p.id]) turn(most, 'farmer');
    else if (this.has(p.id, 'tools') < o.farm * 0.5 && o.people > 60 && !o.smith) turn(most, 'smith');
    else if (this.lasts(p.id) > YEAR * 1.5) turn('farmer', this.has(p.id, 'tools') < o.farm * 0.6 && o.people > 60 ? 'smith' : 'weaver'); // prettier-ignore
  }
  // Too long without enough: some go where there is more. A few of them take to the woods and live off the road.
  #flee(p) {
    const { b, L, s } = this,
      why = [s.dearth[p.id]?.[0]].filter(Boolean),
      n = Math.min(3 + Math.floor(this.chance('leaving') * 4), Math.floor(s.at[p.id].people / 4));
    if (n < 1) return;
    if (this.chance('leaving') < 0.2) {
      const near = this.camps().find(c => far(c.at, p.at) < 6000);
      if (near && this.able(near) >= 15) return;
      const by = near ? null : this.#call(p.id, 'raider', { why: why[0] });
      if (!near && !by) return;
      const e = b.tell('outlaw', { by, place: p.id, n, w: 2, why }),
        to = near?.id ?? this.#camp(p, by, e);
      if (by) b.move(L.home(by), to, e, 'outlaw');
      this.#go(p.id, to, n, 'raider');
      this.count(b.get(to));
      this.hearOf(e, p.id);
      return;
    }
    const to = [...this.ways.reach(p.id)]
      .filter(([x]) => x !== p.id && s.at[x]?.people > 8 && b.get(x).kind !== 'camp' && x !== L.at.village && !s.hungry[x]) // prettier-ignore
      .sort((x, y) => this.lasts(y[0]) / (1 + y[1].long / 9000) - this.lasts(x[0]) / (1 + x[1].long / 9000) || id(x[0], y[0]))[0]; // prettier-ignore
    if (!to) return;
    b.tell('moved', { place: to[0], n: this.#go(p.id, to[0], n), w: 1, why, more: { from: p.id } });
  }
  #camp(p, by, why) {
    const { b } = this,
      // beside a way, a good hour from home
      [, o] = [...this.ways.reach(p.id)].filter(([x, v]) => x !== p.id && v.long > 1500).sort((x, y) => x[1].long - y[1].long || id(x[0], y[0]))[0] ?? [null, null], // prettier-ignore
      line = o ? this.ways.line(o.by) : [p.at],
      at = line[Math.floor(line.length / 2)],
      c = b.add('places', { name: 'the camp near ' + p.name, kind: 'camp', at: [at[0] + 500, at[1] + 400], folk: p.folk, by, from: p.id, since: b.day, why }); // prettier-ignore
    this.count(c);
    this.ways.changed();
    return c.id;
  }

  // Whoever is hungry and has no money left asks a neighbour, and gives it back after a harvest that allows it. Nobody lets the next village starve.
  #borrow() {
    const { b, L, s } = this;
    for (const x of Object.keys(s.hungry)) {
      if (s.hungry[x] % 6 !== 3 || !b.is(x) || !s.at[x]?.people || this.#due(x, 'grain') > 0) continue;
      if (this.has(x, 'coin') > this.price(x) * s.at[x].mouths * 10 || x === L.at.village) continue;
      const from = [...this.ways.reach(x)].filter(([y]) => y !== x && y !== L.at.village && s.at[y]?.people && b.get(y).kind !== 'camp' && this.spare(y) > 80).sort((y, z) => y[1].long - z[1].long || id(y[0], z[0]))[0], // prettier-ignore
        who = from && this.#driver(from[0]);
      if (!who) continue;
      const n = Math.min(
          LOAD,
          this.has(from[0], 'grain'),
          Math.floor(this.spare(from[0]) / 2),
          Math.ceil(s.at[x].mouths * 12),
        ),
        way = this.ways.reach(from[0]).get(x);
      if (!way) continue;
      this.#leave(who, from[0], x, way, 'grain', n);
      s.carts.at(-1).lent = true;
      s.tally.lent += n;
    }
    // What could not be given back in three years nobody asks for any more.
    if (b.day % 24 === 0)
      for (const d of b.w.debts)
        if (d.end === null && now(d.owes)?.[0] === 's' && now(d.owed)?.[0] === 's' && b.day - d.day > 3 * YEAR && !s.carts.some(c => c.debt === d.id)) b.forgive(d.id); // prettier-ignore
    // Brought back in the first weeks after the harvest.
    if (b.day % YEAR < 4 || b.day % YEAR > 40) return;
    for (const d of b.w.debts) {
      if (d.end !== null || d.kind !== 'goods' || d.what !== 'grain') continue;
      const [x, y] = [now(d.owes), now(d.owed)],
        left = d.n - d.paid;
      if (x?.[0] !== 's' || y?.[0] !== 's' || !Number.isInteger(left) || x === L.at.village) continue;
      if (
        !s.at[x]?.people ||
        this.spare(x) < left * 1.5 ||
        this.has(x, 'grain') < left ||
        s.carts.some(c => c.debt === d.id)
      )
        continue;
      const way = this.ways.reach(x).get(y),
        who = way && this.#driver(x);
      if (!who) continue;
      this.#leave(who, x, y, way, 'grain', Math.min(LOAD, left));
      s.carts.at(-1).debt = d.id;
    }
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
      for (let k = Math.ceil(people / 150); k > 0; k--) {
        // What a cart of it is worth, and what the place can do without.
        const spare = { wares: Math.min(150, Math.floor(this.has(p.id, 'wares') - people * 0.8)), tools: Math.min(75, Math.floor(this.has(p.id, 'tools') - s.at[p.id].farm * 1.3)) }, // prettier-ignore
          what = spare.tools * WORTH.tools > spare.wares * WORTH.wares ? 'tools' : 'wares',
          n = spare[what];
        if (n * WORTH[what] < 60 || this.has(p.id, 'coin') > people * 20 || this.chance('trade') > 0.6)
          continue;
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
            const lack = this.#lack(x, what) - this.#due(x, what),
              fear = o.by.reduce((a, y) => a + (s.fear[y] ?? 0), 0);
            return {
              x,
              o,
              n: Math.min(n, lack),
              gain: (lack * WORTH[what]) / 3 - o.long * 0.002 - fear * 10 - (s.sour[x] ?? 0),
            };
          })
          .filter(c => c.n * WORTH[what] >= 45 && c.gain > 0)
          .sort((x, y) => y.gain - x.gain || id(x.x, y.x))[0];
        const who = to && this.#driver(p.id);
        if (!who) break;
        this.#leave(who, p.id, to.x, to.o, what, to.n);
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
    s.went[who] = (s.went[who] ?? 0) + 1;
    s.last[who] = b.day;
    s.carts.push({ who, from, to, by: o.by, long: Math.round(o.long), m: 0, what, n, day: b.day });
    s.tally.carts++;
  }
  // How much of what is made elsewhere a place would still buy: tools for every pair of hands, and of the rest more, the more money it has.
  #lack(x, what) {
    const { people, farm, catch: caught } = this.s.at[x],
      coin = Math.max(0, this.has(x, 'coin') - people * 5), // the rest is for bread
      want =
        what === 'tools' ? (farm + caught / 1.9) * 1.2 : people * cap(coin / Math.max(1, people) / 7, 0.5, 8);
    return Math.max(0, Math.floor(Math.min(want - this.has(x, what), coin / 2 / WORTH[what])));
  }
  // Who goes with the cart: mostly somebody who has before, so that those at the gates come to know them.
  #driver(p) {
    const { b, L, s } = this,
      free = this.others(p).filter(q => L.age(q) >= 17 && L.age(q) < 60 && !this.away(q) && !b.w.posts.some(o => now(o.held) === q)), // prettier-ignore
      known = free.filter(q => s.went[q]),
      fresh = free.filter(q => !s.went[q] && b.get(L.home(q)).trade === 'merchant');
    if (known.length && (known.length * 60 >= s.at[p].people || this.chance('driver') < 0.8)) return known[Math.floor(this.chance('driver') * known.length)]; // prettier-ignore
    return fresh[0] ?? this.#call(p, 'merchant') ?? known[0] ?? null;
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
        if (b.get(c.to).end === null && c.n) c.lent || c.debt ? this.#hands(c) : this.#sell(c);
        c.home = true;
        c.m = 0;
      } else {
        const back = L.home(c.who);
        for (const [k, n] of Object.entries(b.get(c.who).holds)) b.take(c.who, b.get(c.from).end === null ? c.from : back, k, n); // prettier-ignore
        drop();
      }
    }
  }
  // Grain that is lent, or given back.
  #hands(c) {
    const { b } = this;
    if (c.debt) {
      const d = b.get(c.debt);
      b.take(c.who, c.from, 'grain', c.n); // it goes from one place to the other, as the debt says
      if (d.end === null && now(d.owed) === c.to) b.pay(c.debt, Math.min(c.n, d.n - d.paid), { place: c.to, who: [c.who], w: 1 }); // prettier-ignore
    } else {
      b.take(c.who, c.to, 'grain', c.n);
      const e = b.tell('lent', { by: c.from, to: c.to, who: [c.who], what: 'grain', n: c.n, place: c.to, w: 1, why: [this.s.dearth[c.to]?.[0]].filter(Boolean) }); // prettier-ignore
      b.owe(c.to, c.from, 'grain', c.n, { why: e });
      this.hearOf(e, c.to);
    }
    c.n = 0;
  }
  #sell(c) {
    const { b, L, s } = this,
      grain = c.what === 'grain',
      price = grain ? this.price(c.to) : WORTH[c.what],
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
    // For the coin they buy what is made here and lacking at home: first tools, then clothes and pots.
    for (const [what, keep] of [
      ['tools', s.at[c.to].farm],
      ['wares', s.at[c.to].people * 0.7],
    ]) {
      const left = Math.max(0, this.has(c.to, what) - keep),
        w = Math.floor(Math.min(left, this.#lack(c.from, what), ((b.get(c.who).holds.coin ?? 0) * 0.9) / WORTH[what])); // prettier-ignore
      if (!(w > 0)) continue;
      b.take(c.to, c.who, what, w);
      b.take(c.who, c.to, 'coin', w * WORTH[what]);
      s.tally[what] += w;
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
      camp = this.camps().find(c => this.able(c) > 1 && this.#hungry(c) && line.some(q => far(q, c.at) < FEARED)); // prettier-ignore
    if (!camp || this.chance('robbers') > 0.25) return null;
    return this.#robbery(camp, who, line, by, L.at.town, b.get(who).holds);
  }
  // How many of a camp can go out.
  able(c) {
    return Math.round(this.s.at[c.id]?.hands ?? 0);
  }
  // The boldest of those who have a name, or somebody who gets one now.
  #lead(c, why) {
    const l = this.others(c.id).filter(q => this.L.age(q) >= 16 && this.L.age(q) < 60);
    return l.sort((x, y) => trait(+y.slice(1), 'bold') - trait(+x.slice(1), 'bold') || id(x, y))[0] ?? this.#call(c.id, 'raider', { from: 1, to: 5, why }); // prettier-ignore
  }
  #hungry(c) {
    return this.food(c.id) < (this.s.at[c.id]?.people ?? 0) * 14;
  }
  #rob(camp) {
    const { b, L, s } = this,
      { people: all } = this.count(camp);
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
    if (this.able(camp) < 1 || !this.#hungry(camp) || this.chance('robbers') > 0.45) return;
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
      at = line.reduce((a, q) => (far(q, camp.at) < far(a, camp.at) ? q : a)),
      what = ['grain', 'coin', 'tools', 'wares'].find(k => holds[k]),
      n = holds[what] ?? 0,
      near = [...by].sort((x, y) => far(b.get(x).at, at) - far(b.get(y).at, at) || id(x, y))[0];
    if (!n) return null;
    const lead = this.#lead(camp, camp.why);
    if (!lead) return null;
    const e = b.tell('robbed', { by: lead, to: who, what, n, place: near, at, w: 2, why: [camp.why].filter(Boolean), more: { camp: camp.id, for: meant, with: Math.min(8, this.able(camp)) } }); // prettier-ignore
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
          { hands } = s.at[from],
          them = this.able(camp),
          n = Math.min(Math.floor(hands / 3), Math.max(4, Math.ceil(them * 1.1)));
        // Nobody goes to be killed for nothing.
        if (n < them * 0.8 || n < 4) continue;
        const lead = this.others(from).find(q => q !== by && !this.away(q) && b.get(L.home(q)).trade === 'guard' && L.age(q) >= 18 && L.age(q) < 55) ?? this.#call(from, 'guard'); // prettier-ignore
        if (!lead) continue;
        s.last[lead] = b.day;
        const e = b.tell('sent', { by, to: lead, n, place: from, w: 2, why: lately.slice(-3).map(x => x.id), more: { camp: camp.id } }); // prettier-ignore
        this.hearOf(e, from);
        s.bands.push({ lead, n, from, camp: camp.id, e, due: b.day + 1 + Math.ceil(far(b.get(from).at, camp.at) / PACE) }); // prettier-ignore
      }
    for (const x of [...s.bands]) {
      if (b.day < x.due) {
        this.moves.push({ who: x.lead, line: [b.get(x.from).at, b.get(x.camp).at], from: 0, to: 1, band: x.n }); // prettier-ignore
        continue;
      }
      s.bands = s.bands.filter(y => y !== x);
      if (b.is(x.lead) && b.get(x.camp).end === null) this.#fight(x);
    }
  }
  #fight({ lead, n, from, camp, e }) {
    const { b, L } = this,
      c = b.get(camp),
      them = this.able(c),
      might = k => k * (0.7 + 0.6 * this.chance('fights')),
      won = might(n) * 1.25 > might(them), // they come armed, and at night
      fell = [this.some(n * (won ? 0.08 : 0.2), 'fights'), this.some(them * (won ? 0.3 : 0.08), 'fights')],
      chief = this.#lead(c, e),
      x = b.tell(won ? 'routed' : 'repelled', { by: lead, to: chief, n, place: from, at: c.at, w: 3, why: [e], more: { camp, fell } }); // prettier-ignore
    this.#dead(from, fell[0]);
    this.#dead(camp, fell[1]);
    if (chief && this.chance('fights') < (won ? 0.4 : 0.08)) this.#tell(L.die(chief, 'fight', [x], from));
    if (this.chance('fights') < (won ? 0.06 : 0.25)) this.#tell(L.die(lead, 'fight', [x], from));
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
    const last = this.towns().filter(p => p.id !== L.at.village && p.id !== from).sort((p, q) => far(p.at, c.at) - far(q.at, c.at) || id(p.id, q.id))[0]; // prettier-ignore
    this.#go(c.id, last?.id ?? into, 1e6, 'woodcutter');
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

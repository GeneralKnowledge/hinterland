// The children of a city who have no door to go in by, and how they come through the day. Nobody is one of them by lot. The house for those who have nobody has so many beds
// and no more; somebody runs away from there; somebody is one mouth too many at home. From then on they beg, clean shoes, hold horses, and when that is not enough they
// take something out of a purse. In a place with so many people hardly anybody can say who it was, and now and then it is said of the wrong one.
// And it goes on from there: they are let in again at home, or somebody whose bread they took takes them in; they are put to a trade; they are caught, and the judge finds them a
// bed or a master; they share what they have with others like them; the eldest has work and pays for a room for all of them; or they grow up, and have learned nothing else.
// Brothers and sisters are not parted. Who somebody is, and with whom they live, is base/households.js: a house of the kind 'street' has people and no rooms. What was taken from whom,
// who saw it and what the judge says is the same book as for everybody (base/cases.js). Coin comes out of somebody's purse or the city's, and never from nowhere.
// Kept in trade.s.thousand[city].astray: { folk: { who: { day: since when, why: one of WHY, from: the house they come from, e: the deed of it, n: how often they took something and nobody
//   came for them, thin: days without enough, by: what they mostly do } }, was: { who: how often they have been out there before }, hand: { who: how often they have had their
//   hand in a purse, ever }, grown: [who takes things and is no child any more] }
import { because } from 'base/ledger.js';
import { hash } from 'base/random.js';
import { GROWN } from 'base/households.js';

const { floor, max, min, round } = Math,
  YEAR = 96,
  WEEK = 8,
  OLD = 30, // whoever still does it then has found a better corner
  LITTLE = 6, // nobody that small is left outside
  FROST = 5, // so many more sleep on the floor there in winter
  FED = 0.15, // what a child eats in a day, in coin (thousand.js)
  // what somebody gives them for it, on a day on which it goes well
  EARN = { beg: 0.24, shine: 0.36, horses: 0.28, rags: 0.19, tumble: 0.33 },
  // things that can be had out of a pocket, as base/kept.js knows them
  POCKET = ['comb', 'ribbon', 'spoon'];
export const BEDS = 20, // in the house for those who have nobody
  WHY = ['full', 'ran', 'bread', 'road'];

export class Astray {
  // city: a Thousand (thousand.js)
  constructor(city) {
    this.city = city;
  }
  get s() {
    return (this.city.s.astray ??= { folk: {}, was: {}, hand: {}, grown: [] });
  }
  get H() {
    return this.city.houses;
  }
  get T() {
    return this.city.tradeOf();
  }
  get day() {
    return floor(this.city.day);
  }
  // Dice of their own, so that nobody else's fall differently because of them.
  r() {
    return this.T?.r('astray') ?? 0.5;
  }
  // The houses without rooms: [[its number, the house]].
  get bands() {
    return Object.entries(this.city.hold.homes)
      .filter(([, h]) => h.k === 'street' && h.f.length)
      .map(([id, h]) => [+id, h]);
  }
  get all() {
    return this.bands.flatMap(([, h]) => h.f);
  }
  is(p) {
    return this.H.house(p)?.k === 'street';
  }
  // What the one who has that place in the streets does there today: one of EARN, or null. i: a place, as thousand.js counts them.
  at(i) {
    const p = this.city.who(i);
    return p && this.is(p) ? this.does(p) : null;
  }
  does(p) {
    const age = this.H.age(p),
      e = this.s.folk[p];
    if (age < 7 || !e) return 'beg';
    // somebody to whom it has come easily has a box and a brush by now; the others do what there is that day
    return this.#dice(p, floor(this.day / 6)) < 0.55 && e.by ? e.by : ['beg', 'rags', 'horses', 'tumble', 'shine'][floor(5 * this.#dice(p, this.day))]; // prettier-ignore
  }
  #dice(p, n) {
    return hash(parseInt(p.replace(/\D/g, '')) + this.city.look, n, 2291);
  }
  nature(p) {
    return { bold: this.#dice(p, 1), kind: this.#dice(p, 2), quick: this.#dice(p, 3) };
  }

  // ---------------------------------------------------------------- how they come to be there
  // Where children go who have nobody: into the house for that while there is a bed, else nowhere. Gives the number of a house (base/households.js asks).
  takes(id, from) {
    const h = this.city.hold.homes[id];
    if (h && this.#beds(h) > 0 && (this.T?.purses.of(this.city.name) ?? 99) > 15) return id;
    return this.#outside(from);
  }
  #beds(h) {
    return BEDS + (this.#winter ? FROST : 0) - h.f.filter(p => this.H.age(p) < GROWN).length;
  }
  get #winter() {
    return floor((((this.day % YEAR) + YEAR) % YEAR) / (YEAR / 4)) === 3;
  }
  // A house without rooms, for whoever is about to be in it.
  #outside(from) {
    const { hold } = this.city,
      id = hold.next++;
    hold.homes[id] = { f: [], k: 'street', rich: 0, since: this.day, at: hold.homes[this.city.orphanage]?.at ?? 0, ...(from != null && { of: [from] }) }; // prettier-ignore
    return id;
  }
  // These are out there from now on.
  puts(l, why, from) {
    const id = this.#outside(from);
    for (const p of l) this.H.joins(p, id, true);
    this.#begins(id, why, from);
    return id;
  }
  #begins(id, why, from) {
    const { s, H } = this,
      h = this.city.hold.homes[id],
      l = h.f.filter(p => !s.folk[p]),
      [first] = l.sort((a, b) => H.person(a).born - H.person(b).born);
    if (!first) return;
    h.line ??= H.person(first).name;
    const again = l.some(p => s.was[p]),
      e = this.#note('out on the street', first, { for: why, n: l.length, ...(again && { again: 1 }) });
    for (const p of l) {
      s.folk[p] = { day: this.day, why, from: from ?? null, e: e?.id ?? null, n: 0, thin: 0 };
      if (this.city.place(p) < 0) this.city.seats(p);
    }
    H.notes(h, 'out', H.person(first).name, why);
    this.#felt(l, { did: 'was sent away', hurt: why === 'ran' ? 0.2 : 0.5, danger: 0.3, loss: why === 'full' ? 0.5 : 0.3, alone: l.length < 2, thing: why === 'bread' ? 'home' : 'a door' }); // prettier-ignore
  }
  #felt(l, o) {
    const ids = l.filter(p => this.H.age(p) >= 6).map(p => this.city.id(p));
    if (ids.length) this.T?.lives.happened({ who: ids, place: this.city.name, ...o });
  }
  #note(kind, p, o = {}, ...why) {
    const { T, city } = this,
      n = T?.node[city.name];
    return n ? T.note(kind, n, { node: n.id, by: city.id(p), name: this.H.person(p).name, w: 0, ...o, why: because(this.s.folk[p]?.e, ...why) }) : null; // prettier-ignore
  }
  // Some go by themselves. Who was out there before finds it easier.
  // Somebody who is no more than a child has come along a road by themselves, and nobody asked them whether they have anybody here.
  #comes() {
    const { T, city } = this;
    if (this.r() > 0.15) return;
    const old = q => (T.day - q.born) / YEAR,
      m = T.residents.comes(city.name, { most: 1, fits: m => m.why !== 'to learn' && m.folk.length === 1 && old(m.folk[0]) >= 7 && old(m.folk[0]) < GROWN + 2 }); // prettier-ignore
    if (!m) return;
    const [q] = m.folk,
      p = this.H.comes({ name: q.name, age: old(q), sex: q.sex, hues: q.hues });
    T.residents.settles(q, city.id(p));
    city.N.folk += 1;
    this.puts([p], 'road', null);
    city.real(p).coin += m.coin;
  }
  #runs(day) {
    const { s, H, city } = this,
      hunger = min(1, city.N?.hunger ?? 0),
      home = city.orphanage;
    // when they lie three to a bed it is the biggest who have to see for themselves
    const full = city.hold.homes[home];
    if (full && this.#beds(full) < 0 && this.r() < 0.1) {
      const [p] = full.f.filter(p => H.age(p) >= 9 && H.age(p) < GROWN && !this.#own(p).some(k => H.age(k) < LITTLE)).sort((a, b) => H.person(a).born - H.person(b).born); // prettier-ignore
      if (p) this.puts([p, ...this.#own(p)], 'full', home);
    }
    for (const [k, h] of Object.entries(city.hold.homes)) {
      const id = +k;
      if ((id + day) % WEEK || !h.f.length || !['orphans', 'family', 'poor'].includes(h.k)) continue;
      const kids = h.f.filter(p => H.age(p) >= 8 && H.age(p) < GROWN);
      if (id === home) {
        for (const p of kids) {
          const { bold } = this.nature(p);
          if (this.r() > 0.02 * (0.4 + 1.2 * bold) * (1 + 4 * hunger) * (s.was[p] ? 3 : 1)) continue;
          this.puts([p, ...this.#own(p).filter(k => H.age(k) >= LITTLE)], 'ran', id);
          break; // for some time they look more closely at that window
        }
        continue;
      }
      const small = h.f.filter(p => H.age(p) < GROWN).length;
      if (small < 2) continue;
      const big = h.f.length - small,
        need = (1 - h.rich) * (0.12 * max(0, hunger - 0.3) + (big < 2 ? 0.16 * small : small > 2 ? 0.045 * (small - 2) : 0)); // prettier-ignore
      if (this.r() > need) continue;
      // the smallest is laid on the step of the house with the beds, by night; the biggest is told that they are big
      const [baby] = h.f
        .filter(p => H.age(p) < LITTLE - 1)
        .sort((a, b) => H.person(b).born - H.person(a).born);
      if (baby && home !== null && (!kids.length || this.r() < 0.4)) {
        const by = H.head(h);
        this.#note('left at the door', baby, { of: H.person(by).name, to: city.id(by) });
        H.joins(baby, home);
        this.#felt([by], { did: 'left', thing: H.person(baby).name, loss: 0.8, wrong: 0.5 });
        continue;
      }
      if (!kids.length) continue;
      const p = kids[floor(this.r() * kids.length)];
      this.puts([p], 'bread', id);
    }
  }

  // Their brothers and sisters who are with them and no more grown than they are.
  #own(p) {
    return Object.entries(this.H.kin(p)).filter(([k, is]) => is === 'sibling' && this.H.age(k) < GROWN).map(([k]) => k); // prettier-ignore
  }
  // There is always somebody who looks after that house: two of the faithful, as long as there are any.
  #keeps() {
    const { city, H } = this,
      id = city.orphanage,
      has = id === null ? 0 : H.grown(city.hold.homes[id]).filter(p => city.place(p) >= 0 && !city.small(city.place(p))).length; // prettier-ignore
    if (has > 1 || this.r() > 0.1) return;
    const p = city.faithful.find(p => !H.wed(p) && H.lives(H.house(p)) && !H.children(p).length && H.of.get(p) !== id); // prettier-ignore
    if (!p) return;
    if (id !== null) return H.joins(p, id);
    const n = H.found([p], { at: 0 });
    city.hold.homes[n].k = 'orphans';
  }

  // ---------------------------------------------------------------- a day out there
  step(day) {
    if (!this.T) return;
    const { s, H } = this;
    for (const l of [s.was, s.hand]) for (const p of Object.keys(l)) if (!H.has(p)) delete l[p];
    for (const p of Object.keys(s.folk)) if (!this.is(p)) this.#off(p);
    for (const [id, h] of this.bands) if (h.f.some(p => !s.folk[p])) this.#begins(id, 'full', h.of?.[0]);
    this.#keeps();
    this.#comes();
    this.#runs(day);
    for (const [id] of this.bands) this.#lives(id, day);
    this.#grown(day);
    this.#bed();
  }
  // No longer out there, or no longer here.
  #off(p) {
    const { s } = this,
      e = s.folk[p];
    delete s.folk[p];
    if (this.H.has(p) && this.H.age(p) < GROWN + 4) s.was[p] = (s.was[p] ?? 0) + 1;
    return e;
  }
  #lives(id, day) {
    const { city, T, H, s } = this,
      h = city.hold.homes[id];
    if (!h?.f.length) return;
    const o = city.real(h.f[0]),
      hunger = min(1, city.N.hunger ?? 0),
      ease = min(1, 0.3 + 0.9 * T.purses.ease({ id: city.name, kind: 'city' })),
      // the more hands there are, the less falls into each of them
      room = min(1, 16 / max(1, Object.keys(s.folk).length));
    for (const p of [...h.f]) {
      const e = s.folk[p];
      if (!e || !H.has(p) || H.age(p) < 5) continue;
      if (H.age(p) >= GROWN && city.place(p) >= 0 && !city.small(city.place(p))) continue; // has work
      const by = this.does(p),
        luck = this.r();
      o.coin += T.purses.take(city.name, EARN[by] * (0.3 + 1.3 * luck) * ease * (1 - 0.6 * hunger) * room);
      if (luck > 0.9 && by !== 'beg') e.by = by;
      const thin = o.bread < 1 || o.coin < FED * h.f.length * 0.7;
      e.thin = thin ? e.thin + 1 : max(0, e.thin - 1);
      if (this.#tempted(p, e, h)) this.#picks(p, h, e, day);
    }
    for (const p of [...h.f]) if (s.folk[p] && H.house(p) === h) this.#leads(p, id, h, day);
    if (city.hold.homes[id] === h && h.f.length) this.#together(id, h, o);
  }

  // ---------------------------------------------------------------- what they take
  #tempted(p, e, h) {
    const { bold, kind } = this.nature(p);
    if (this.H.age(p) < 7 || this.r() > 0.3) return false;
    const pull = 0.14 * min(4, e.thin) + 0.07 * min(5, e.n) + 0.25 * bold + 0.05 * min(3, h.f.length - 1) + 0.3 * this.r(), // prettier-ignore
      hold = 0.5 + 0.3 * kind + 0.18 * min(2, this.#record(p));
    return pull > hold;
  }
  #record(p) {
    return this.T.cases[this.city.name]?.record(this.city.id(p)).length ?? 0;
  }
  // Somebody with something in their purse, whom they do not know.
  #mark() {
    const { city } = this;
    let best = null,
      most = 3;
    for (let n = 0; n < 4; n++) {
      const id = city.any(this.r()),
        p = id && city.ref(id),
        c = p && !this.is(p) && this.H.age(p) >= 16 && !this.s.grown.includes(p) ? (city.of(id)?.coin ?? 0) : 0; // prettier-ignore
      if (c > most) [best, most] = [p, c];
    }
    return best;
  }
  #picks(p, h, e, day) {
    const { city, H, s } = this,
      q = this.#mark();
    if (!q) return null;
    const { quick } = this.nature(p),
      own = city.real(q),
      worth = city.real(p),
      skill = min(1, 0.4 * quick + 0.06 * (s.hand[p] ?? 0)),
      // one holds somebody up with a question while the other has a hand in their pocket
      two = h.f.filter(k => k !== p && H.age(k) >= 6).length > 0,
      felt = this.r() < (0.2 - 0.14 * skill) * (two ? 0.6 : 1),
      thing = this.r() < 0.16,
      big = H.age(p) >= GROWN + 2 ? 2 : 1,
      n = thing ? 0 : max(1, min(5 * big, round(own.coin * (0.05 + 0.1 * this.r()) * big))),
      what = thing ? POCKET[floor(this.r() * POCKET.length)] : 'coin',
      saw = [];
    if (!thing && own.coin < n) return null;
    // many see it; to be able to say who it was one has to have seen them before
    if (felt) saw.push(city.id(q));
    else if (this.r() < 0.09) {
      const by = city.any(this.r());
      if (by && by !== city.id(q) && city.ref(by) && !this.is(city.ref(by))) saw.push(by);
    }
    own.coin -= n;
    worth.coin += n;
    const c = this.T.cases[city.name].done({ day, by: city.id(p), to: city.id(q), what: thing ? { comb: 'a comb of horn', ribbon: 'a red ribbon', spoon: 'a carved spoon' }[what] : what, worth: thing ? 2 : n, saw, place: city.name, why: e.e ?? undefined }); // prettier-ignore
    if (thing) c.thing = this.T.kept?.add({ what, of: this.#who(q), to: this.#who(p), how: 'taken', e: e.e })?.id; // prettier-ignore
    e.n++;
    s.hand[p] = (s.hand[p] ?? 0) + 1;
    return c;
  }
  #who(p) {
    return { id: this.city.id(p), name: this.H.person(p).name, node: this.city.name };
  }
  // What somebody of them has that was somebody else's, for whoever buys such things (base/tavern.js): [a thing of base/kept.js].
  get loot() {
    const ids = new Set([...this.all, ...this.s.grown].map(p => this.city.id(p)));
    return (this.T?.kept?.all ?? []).filter(o => ids.has(o.hands.at(-1)[0]) && o.hands.at(-1)[4] === 'taken'); // prettier-ignore
  }
  // Whom somebody thinks of who has lost something and saw nothing: mostly of nobody, for there are a thousand; else of one of those one always sees about. It need not be
  // the one (base/cases.js, night()).
  around(id) {
    if (hash(parseInt(id.replace(/\D/g, '')), this.day, 2293) < 0.65) return [];
    const l = [...this.all, ...this.s.grown],
      k = floor(hash(id.length + this.day, l.length, 2292) * max(1, l.length));
    return [...new Set([0, 1, 2].map(n => l[(k + n) % l.length]))].filter(Boolean).map(p => this.city.id(p));
  }
  // Too young to be stood in the square or sent out of the gate: for base/cases.js, sits().
  young(id) {
    const p = this.city.ref(id);
    return !!p && this.H.age(p) < GROWN;
  }

  // Somebody of the thousand pays what the judge says, as far as they can: first to whoever lost it, the rest to the city. Coin, as base/cases.js has it.
  pays(id, coin, to, back) {
    const { T } = this,
      p = T?.residents.person(id),
      q = T?.residents.person(to);
    if (!p || p.gone) return 0;
    const n = min(max(0, p.coin), coin),
      first = q && !q.gone ? min(n, back) : 0;
    p.coin -= n;
    if (first) q.coin += first;
    T.purses.put(this.city.name, n - first);
    return n;
  }

  // ---------------------------------------------------------------- what comes of it
  // What base/cases.js says of it. kind, o: as there.
  heard(kind, { c, who, end }) {
    const p = this.city.ref(who ?? c.thinks);
    if (!p) return;
    if (kind === 'forgave' && this.is(p) && p === this.city.ref(c.by)) return this.#let(p, c);
    if (kind !== 'judged') return;
    const e = this.s.folk[p];
    if (e) e.n = 0;
    if (end === 'bound') return this.bound(p);
    if (end === 'banished') this.city.goes(this.city.id(p), 'banished');
  }
  // Whoever had lost it knew who it was, and saw that it was hunger.
  #let(p, c) {
    const q = this.city.ref(c.to),
      h = q && this.H.house(q);
    if (!h || !this.H.lives(h) || h.k === 'orphans' || h.f.length > 6 || this.H.age(p) >= GROWN || this.r() > 0.5) return; // prettier-ignore
    this.#in(p, this.H.of.get(q), 'let', q);
  }
  // The judge has them put to somebody who teaches them something, or else into the house with the beds, whether there is one or not.
  bound(p) {
    const { city, H } = this,
      age = H.age(p);
    if (age >= 10) {
      const i = city.shops.place(() => this.r());
      if (i !== null) {
        this.#note('put to a trade', p, { what: city.shops.craft(i), of: city.nameOf(i), to: city.mind(i), for: 'judge', w: 1 }); // prettier-ignore
        return city.shops.binds(i, p);
      }
    }
    const home = city.orphanage;
    if (home === null || H.of.get(p) === home) return;
    this.#note('given a bed', p, { for: 'judge', of: null });
    H.joins(p, home);
  }
  // ---- whoever is playing
  // Is there a bed for them, and would they go: null, 'full', 'ran' (from there), 'none' (no such house), 'old'.
  nobed(p) {
    const { city } = this,
      h = city.orphanage !== null && city.hold.homes[city.orphanage];
    if (!h) return 'none';
    if (this.H.age(p) >= GROWN) return 'old';
    if (this.s.folk[p]?.why === 'ran') return 'ran';
    return this.#beds(h) < 1 + this.#own(p).length ? 'full' : null;
  }
  // They are brought to that door.
  brought(p) {
    const l = [p, ...this.#own(p)];
    this.#note('given a bed', p, { for: 'you', n: l.length, by: this.city.id(p), to: 'you', w: 1 });
    this.#felt(l, { did: 'was brought', to: 'you', living: 1, thing: 'a bed', good: 0.8, relief: 0.9 });
    for (const k of l) this.H.joins(k, this.city.orphanage);
  }
  // A shop that would take them, if somebody put in a word: { i, name, craft }, or null.
  master(p) {
    const { city } = this,
      i =
        this.H.age(p) >= 10 && this.H.age(p) < GROWN ? city.shops.place(() => this.#dice(p, this.day)) : null;
    return i === null ? null : { i, name: city.nameOf(i), craft: city.shops.craft(i) };
  }
  // n: what whoever has the shop gets for it.
  spokenfor(p, { i, name, craft }, n) {
    const { city } = this;
    city.pay(city.mind(i), n);
    this.#note('put to a trade', p, { what: craft, of: name, to: city.mind(i), for: 'you', w: 1 });
    this.#felt([p], { did: 'was given', to: 'you', living: 1, thing: 'work', good: 0.8, relief: 0.8 });
    city.shops.binds(i, p);
  }
  // Would they put a hand into the purse of somebody they do not know who is standing there? 0 to 1, for one day.
  nerve(p) {
    const e = this.s.folk[p];
    if (!e || this.H.age(p) < 7 || this.city.ears.s.pay[p]?.for === 'you' || this.city.ears.likes(p) > 0.1) return 0; // prettier-ignore
    const { bold, kind } = this.nature(p);
    return max(
      0,
      min(1, 0.15 + 0.12 * min(4, e.thin) + 0.35 * bold - 0.25 * kind - 0.15 * min(2, this.#record(p))),
    );
  }
  // They have had it out of that purse. Gives { n, felt }.
  lifts(p, bag) {
    const { quick } = this.nature(p),
      n = max(1, min(6, round(bag.coin * (0.06 + 0.1 * this.r())))),
      felt = this.r() < 0.62 - 0.4 * quick - 0.02 * min(8, this.s.hand[p] ?? 0);
    bag.coin -= n;
    this.city.real(p).coin += n;
    this.s.hand[p] = (this.s.hand[p] ?? 0) + 1;
    if (this.s.folk[p]) this.s.folk[p].n++;
    return { n, felt };
  }
  // What of it is still there.
  back(p, n, bag) {
    const o = this.city.real(p),
      k = min(n, floor(o.coin));
    o.coin -= k;
    bag.coin += k;
    return k;
  }
  // Somebody of them, as whoever stands before them sees it: { why, n: how many they are, small: the name of a little one with them, age, days }.
  tells(p) {
    const e = this.s.folk[p],
      l = this.H.house(p)?.f.filter(k => k !== p) ?? [],
      small = l.find(k => this.H.age(k) < 9);
    return { why: e?.why ?? 'full', n: l.length, small: small ? this.H.person(small).name : null, age: floor(this.H.age(p)), days: this.day - (e?.day ?? this.day) }; // prettier-ignore
  }
  // Somebody has them in their house from now on, and those who belong to them if there is room. how: 'let', 'kin', 'home', 'heart'.
  #in(p, id, how, q) {
    const { H, city } = this,
      h = city.hold.homes[id],
      l = [p, ...this.#own(p)];
    if (h.f.length + l.length > 9) return false;
    const by = q ?? H.head(h);
    this.#note('given a bed', p, { for: how, n: l.length, of: H.person(by).name, to: city.id(by), w: how === 'let' ? 2 : 1 }); // prettier-ignore
    this.#felt(l, {
      did: 'was brought',
      thing: how === 'home' ? 'home' : H.person(by).name,
      good: 0.8,
      relief: 0.9,
    });
    for (const k of l) H.joins(k, id);
    H.notes(h, 'taken in', H.person(p).name);
    return true;
  }
  // Where it may go on to on any day, for one of them.
  #leads(p, id, h, day) {
    const { H, city, s } = this,
      e = s.folk[p],
      age = H.age(p);
    if (age >= GROWN) return;
    const homes = city.hold.homes,
      from = homes[e.from],
      hunger = min(1, city.N.hunger ?? 0);
    // there is bread at home again
    if (
      e.why === 'bread' &&
      from &&
      hunger < 0.15 &&
      H.grown(from).length &&
      day - e.day > 12 &&
      this.r() < 0.0025
    )
      return this.#in(p, e.from, 'home');
    // somebody of theirs has a roof now
    if (this.r() < 0.0025) {
      const q = Object.keys(H.kin(p, true)).find(q => H.age(q) >= 17 && !this.is(q) && H.of.get(q) !== e.from && H.lives(H.house(q)) && H.house(q).k !== 'orphans'); // prettier-ignore
      if (q) return this.#in(p, H.of.get(q), 'kin', q);
    }
    const by = this.does(p);
    // whoever sees them every day at the same corner
    if (age >= 10.5 && by !== 'beg' && this.r() < 0.0025) {
      const i = city.shops.place(() => this.r());
      if (i !== null) {
        this.#note('put to a trade', p, { what: city.shops.craft(i), of: city.nameOf(i), to: city.mind(i), for: by, w: 1 }); // prettier-ignore
        this.#felt([p], { did: 'was given', thing: 'work', good: 0.6, relief: 0.8 });
        return city.shops.binds(i, p);
      }
    }
    if (age < 11 && this.r() < 0.0015) {
      const l = Object.entries(homes).filter(([, o]) => o.w && o.rich > 0.3 && o.f.length < 5 && !o.f.some(k => H.age(k) < GROWN) && H.lives(o)); // prettier-ignore
      if (l.length) return this.#in(p, +l[floor(this.r() * l.length)][0], 'heart');
    }
  }
  // Two lots of them sleep behind the same oven, and then they are one. And whoever of them has work pays for a roof over all of them.
  #together(id, h, o) {
    const { H, city, s } = this,
      big = h.f.filter(p => H.age(p) >= GROWN && city.place(p) >= 0 && !city.small(city.place(p)));
    if (big.length && o.coin >= 3 * h.f.length) {
      const [p] = big;
      this.#note('found a room', p, { n: h.f.length, years: floor((this.day - s.folk[p].day) / YEAR), w: 1 });
      this.#felt(h.f, { did: 'got back', thing: 'a door that shuts', relief: 0.9, good: 0.6 });
      h.k = 'poor';
      h.at = city.rooms(h);
      H.notes(h, 'found a room', H.person(p).name);
      return;
    }
    if (h.f.length > 4 || this.r() > 0.02) return;
    const l = this.bands.filter(([k, q]) => k !== id && q.f.length + h.f.length <= 7);
    if (!l.length) return;
    const [to, q] = l[floor(this.r() * l.length)],
      a = H.head(h),
      b = H.head(q);
    if (q.f.length + h.f.length > 3) this.#note('threw in together', a, { to: city.id(b), of: H.person(b).name, n: h.f.length + q.f.length }); // prettier-ignore
    for (const p of [...h.f]) H.joins(p, to);
  }
  // A bed is free there. The smallest goes first.
  #bed() {
    const { city, H } = this,
      id = city.orphanage,
      h = id !== null && city.hold.homes[id];
    if (!h || this.#beds(h) < 1 || this.r() > 0.012 || this.T.purses.of(city.name) < 15) return;
    const p = this.all.filter(p => H.age(p) < 11 && this.s.folk[p]?.why !== 'ran').sort((a, b) => H.age(a) - H.age(b))[0]; // prettier-ignore
    if (!p) return;
    this.#note('given a bed', p, { for: 'bed' });
    for (const k of [p, ...this.#own(p)]) H.joins(k, id);
  }
  // Those who have grown up out there. Most of them find something to do. Some have been able to do something for years, and go on with it.
  #grown(day) {
    const { s, H, city } = this;
    for (const p in s.hand) {
      const age = H.age(p);
      if (age < GROWN + 2 || age > OLD || s.grown.includes(p)) continue;
      const n = s.hand[p],
        { bold, kind } = this.nature(p);
      delete s.hand[p]; // it is decided once
      if (n < 3 || city.shops.learns(p) || city.shops.craft(city.place(p)) || 0.1 * min(6, n) + 0.5 * bold - 0.4 * kind < 0.3) continue; // prettier-ignore
      s.grown.push(p);
      s.hand[p] = n;
      this.#note('knew nothing else', p, { w: 1 });
    }
    s.grown = s.grown.filter(p => {
      if (!H.has(p) || H.age(p) > OLD) return false;
      // with work, or somebody at home, it is not worth it any more
      if ((city.place(p) >= 0 || H.wed(p)) && this.r() < 0.01) return false;
      const e = s.folk[p] ?? { n: 5, thin: 0, e: null };
      if (this.r() < 0.05 && !H.wed(p)) this.#picks(p, H.house(p), e, day);
      return true;
    });
  }
}

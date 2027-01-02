// The house with the red lantern on a street (rules.js), if there is one: who keeps it, who works there, who goes in of an evening, and what it costs them.
// Nobody is given the part. Somebody who is short of coin and has the nerve for it opens one behind the door they have; the women and men who work there are
// those of the street who need the pence and would rather have them so than not at all. They keep the larger share, and go when they have had enough. It pays
// rent like any house, and something on top so that the landlord does not see it; it pays the city for leave; its guests have purses, debts, husbands and wives.
//
// What may never happen here, in no world (tests/bawdy.test.mjs looks at many):
//   - Everybody who has anything to do with it is ADULT or older: whoever keeps it, lives behind that door, works there, or goes in. It is asked each time and not
//     only at the beginning, and a house in which somebody younger comes to live is shut that day.
//   - Nobody is held there. No debt to the house is kept against somebody who works in it.
//   - The door shuts. What is behind it is not told, and not shown: at most two people asleep under one cover (street.js).
//
// street.s.bawdy: { h: the household that keeps it or null, was: what they lived by before, e: the event it began with, since,
//   of: { id: { since, e, saves } } who works there; saves: the pence of those who have no house but this one, keeps: who kept it last, late: weeks the city waits for its leave, seen: { id: { day, by, e } } guests somebody saw go in, no: { id: day } who is not let out of an evening any more,
//   shut: the day the last one shut, until: till when none may open, in: [[guest, who, from, to]] of tonight }
import { hash } from 'base/random.js';
import { sexOf } from 'base/clothes.js';

export const ADULT = 20, // years, on the day, for everybody without exception
  TRADE = 'bawd',
  OPENS = 0.71, // of the street's day, when the lantern is lit, in the last of the light
  GUESTS = 0.79, // when those of the street have done their work
  LAST = 0.915, // and when nobody is let in any more
  QUIET = 0, // the day of the week on which the church would rather it stayed dark, and it does
  FEE = 5, // pence
  SHARE = 0.6, // of it, for whoever earned it; they have it whether the guest pays tonight or not
  LEAVE = 8, // a week, to the city
  PAYS = 12, // coin, for somebody who is brought to the door; once
  BLIND = 6; // a week, to the landlord, on top of the rent
const YEAR = 96, // as in rules.js
  WEEK = 8,
  PENCE = 4,
  LEAVEDAY = 3,
  RENTDAY = 5,
  NEVER = ['baker', 'reckoner', 'landlord', 'guard'], // who has something better to lose
  MOST = 4,
  cap = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  // why somebody leaves off, or a house shuts
  round = v => Math.round(v * 100) / 100;

const called = street => street.one(street.set.names[0], 'bawdy') + street.one(street.set.names[1], 'bawdy');

export class Bawdy {
  constructor(street) {
    this.street = street;
  }
  get s() {
    return (this.street.s.bawdy ??= { h: null, was: null, e: null, since: 0, keeps: null, late: 0, of: {}, seen: {}, no: {}, shut: null, until: 0, in: [] }); // prettier-ignore
  }
  r() {
    return this.street.r('bawdy');
  }
  person(id) {
    return this.street.s.people[id] ?? null;
  }
  // The one thing everything here asks first.
  adult(p) {
    return !!p && this.street.s.d - p.born >= ADULT * YEAR;
  }
  // The same number as in stories.js: how much somebody minds what ought to be done.
  dutiful(p) {
    return Math.round(100 * hash(p.id, 2, 4401)) / 100;
  }
  // The household that keeps it, or null: as long as they have a door and nobody young lives behind it.
  get house() {
    const h = this.s.h && this.street.s.houses[this.s.h];
    return h && h.trade === TRADE && h.home !== null && this.#fitting(h) ? h : null;
  }
  is(h) {
    return !!h && h.id === this.s.h;
  }
  #fitting(h) {
    return h.folk.length > 0 && h.folk.every(i => this.adult(this.person(i)));
  }
  get keeper() {
    const { house } = this;
    return house && this.street.head(house);
  }
  works(id) {
    return !!this.s.of[id] && this.adult(this.person(id));
  }
  // Who works there and can tonight.
  get there() {
    return Object.keys(this.s.of).map(id => this.person(id)).filter(p => this.adult(p) && p.ill <= 0 && !p.held && !p.jail); // prettier-ignore
  }
  // Whom somebody lives with as husband or wife: the two a household was made by, as in stories.js.
  mate(p) {
    const { street } = this,
      [a, b] = street.learn.family(street.of(p)).filter(q => !q.guest && street.age(q) >= 17).sort((x, y) => x.born - y.born); // prettier-ignore
    return b && b.born - a.born < 14 * YEAR && (p === a || p === b) ? (p === a ? b : a) : null;
  }
  // Whether it is open now.
  get open() {
    const { u } = this.street.s;
    return !!this.house && !!this.s.lit && u >= OPENS && u < LAST;
  }

  // ================================================================ one evening
  // After everybody's day has been laid out. go, inside, at: as rules.js lays it out. Those who work there stand before the door and call to whoever
  // they know; the two talk; and then it is yes or no.
  evening(go, inside, at) {
    const { street, s } = this,
      S = street.s,
      h = this.house;
    s.in = [];
    s.lit = false;
    if (!h || S.shut || ((S.d % WEEK) + WEEK) % WEEK === QUIET) return;
    const l = this.there.filter(p => !S.watch?.includes(p.id) && !p.learns).slice(0, MOST);
    if (!l.length) return;
    s.lit = true;
    const yaw = street.face(h),
      to = street.face(h, true),
      spot = i => (i % 2 ? -1 : 1) * (1.5 + 1.6 * (i >> 1)),
      more = { yaw, calls: true },
      free = l.map((p, i) => {
        S.busy[p.id] = 2;
        return go(p, OPENS - 0.012 + 0.004 * i, street.front(h, 1.4, spot(i)), i % 2 ? 'idle-foldarms' : 'idle-talking', more); // prettier-ignore
      });
    for (const g of this.#guests(l.length)) {
      const i = free.indexOf(Math.min(...free)),
        p = l[i],
        from = Math.max(free[i], GUESTS) + 0.004 + 0.012 * this.r();
      if (from > LAST - 0.01) break;
      S.busy[g.id] = 2;
      // across the street at first, because they were only going by
      const v = go(g, from, street.front(h, 2.5, spot(i)), 'idle-listening', { yaw: to });
      if (v > LAST) {
        inside(g, v + 0.002);
        continue;
      }
      at(v + 0.002, 'calls', p.id, g.id);
      const t = v + 0.006 + 0.004 * this.r();
      if (this.#turned(p, g) || this.r() < 0.22) {
        at(t, 'not tonight', p.id, g.id);
        inside(g, t + 0.001);
        free[i] = t;
        continue;
      }
      const a = go(g, t, street.door(h), 'in', { in: true }),
        b = go(p, t, street.door(h), 'in', { in: true }),
        out = Math.max(a, b) + 0.02 + 0.006 * this.r();
      at(Math.max(a, b), 'goes in', g.id, p.id);
      s.in.push([g.id, p.id, round(Math.max(a, b) * 100) / 100, round(out * 100) / 100]);
      inside(g, out);
      free[i] = out < LAST - 0.02 ? go(p, out + 0.002, street.front(h, 1.4, spot(i)), 'idle-talking', more) : out; // prettier-ignore
    }
    l.forEach((p, i) => inside(p, Math.max(free[i] + 0.002, LAST + 0.004 * i)));
  }
  // Somebody may say no to a guest, and that is the end of it.
  #turned(p, g) {
    const h = this.street.of(p);
    return (!this.is(h) && (h.likes[g.home] ?? 0) < -0.25) || this.street.lives.feels(this.street.mind(p.id), this.street.mind(g.id), this.street.date) < -0.25; // prettier-ignore
  }
  // Who of the street might go there tonight, and has nothing else to do.
  #guests(n) {
    const { street, s } = this,
      S = street.s,
      l = [];
    for (const h of street.houses) {
      if (h.home === null || this.is(h) || h.coin < FEE + 4 || h.hungry > 1) continue;
      for (const i of h.folk) {
        const p = this.person(i);
        if (!this.may(p) || p.ill > 0 || p.held || p.jail || p.learns || S.watch?.includes(p.id) || s.no[p.id] > S.d) continue; // prettier-ignore
        const w = S.way[p.id]?.at(-1);
        if (!w?.[5]?.in || w[1] > GUESTS + 0.01) continue;
        const v = (this.mate(p) ? 0.04 : 0.13) + 0.05 * (0.5 - this.dutiful(p)) + 0.02 * (p.bold - 0.5) - (sexOf(p) ? 0.03 : 0) + (h.coin > 60 ? 0.02 : 0); // prettier-ignore
        if (this.r() < v) l.push(p);
      }
    }
    return l.slice(0, n * 2);
  }
  // Could that one be a guest at all? Old enough, and not one of the house.
  may(p) {
    return this.adult(p) && !this.works(p.id) && !this.is(this.street.of(p));
  }

  // ---- as it happens. False if it did not come to anything.
  does(kind, a, b) {
    const { street, s } = this,
      h = this.house,
      p = this.person(a),
      q = this.person(b);
    if (!h || !this.adult(p) || !this.adult(q) || !street.able(a) || !street.able(b)) return false;
    if (kind !== 'goes in') return true;
    if (!this.works(q.id) || !this.may(p)) return false;
    const e = street.tell('went in', { by: p.id, to: q.id, place: h.home, w: 0 });
    this.#pays(street.of(p), q, h, e);
    // somebody is always at a window
    const near = street.houses.filter(x => x !== h && x.home !== null && Math.abs(street.home[x.home].s - street.home[h.home].s) < 24), // prettier-ignore
      saw = near.flatMap(x => x.folk.map(i => this.person(i))).find(x => x !== p && !this.works(x.id) && this.adult(x) && street.able(x.id) && this.r() < 0.012); // prettier-ignore
    if (saw)
      s.seen[p.id] = {
        day: street.s.d,
        by: saw.id,
        e: street.tell('was seen there', { by: saw.id, to: p.id, w: 1, why: [e] }),
      };
    return true;
  }
  // Whoever lives behind that door has a box of their own, which nobody else may open.
  #gets(p, n) {
    const o = this.s.of[p.id],
      h = this.street.of(p);
    if (this.is(h)) o.saves = round((o.saves ?? 0) + n);
    else h.coin += n;
  }
  #pays(from, to, h, why) {
    const n = Math.min(FEE, Math.max(0, from.coin)),
      part = FEE * SHARE;
    from.coin -= n;
    h.coin += n - part;
    this.#gets(to, part);
    // the rest is written on the slate behind the door
    if (n < FEE) this.street.s.debts.push({ owes: from.id, owed: h.id, n: round(FEE - n), day: this.street.s.d, why }); // prettier-ignore
  }
  // Whoever is playing (../lantern.js), for so many pence. Who it is has been asked there; who it is with is asked here.
  takes(id, pence) {
    const { house: h } = this,
      q = this.person(id);
    if (!h || !this.works(id) || !this.street.able(id)) return false;
    h.coin += pence * (1 - SHARE);
    this.#gets(q, pence * SHARE);
    this.street.of(q).likes.you = cap((this.street.of(q).likes.you ?? 0) + 0.04, -1, 1);
    this.street.tell('went in', { by: 'you', to: id, place: h.home, w: 1 });
    return true;
  }
  wine(pence) {
    if (this.house) this.house.coin += pence;
  }

  // ================================================================ at night
  day() {
    const { street, s } = this,
      S = street.s,
      day = ((S.d % WEEK) + WEEK) % WEEK;
    for (const id in s.no) if (!(s.no[id] > S.d)) delete s.no[id];
    for (const id in s.of)
      if (!this.adult(this.person(id))) {
        if (S.houses[s.h]) S.houses[s.h].coin += s.of[id].saves ?? 0;
        delete s.of[id];
      }
    for (const id in s.seen) {
      const o = s.seen[id],
        p = this.person(id);
      if (!p || S.d - o.day > 24) delete s.seen[id];
      else if (!o.told) this.#homes(p, o);
    }
    if (s.h && !this.house) this.#over();
    const h = this.house;
    if (!h) return void (day === RENTDAY && this.#begins());
    if (s.keeps !== this.keeper.id) {
      // the one who had it is gone, and one of the house goes on with it
      street.tell('has the red lantern now', { by: this.keeper.id, place: h.home, w: 2, why: h.sick && street.event(h.sick) ? [h.sick] : [] }); // prettier-ignore
      s.keeps = this.keeper.id;
      h.coin += s.of[s.keeps]?.saves ?? 0;
      delete s.of[s.keeps];
    }
    const l = this.there;
    // others than those of the street come too, and drink more than they meant to
    if (s.lit) {
      const n = Math.round(l.length * 1.3 * this.r()) * FEE;
      if (n) {
        street.earns(h, n + 2);
        h.coin -= n * SHARE;
        for (const p of l) this.#gets(p, (n * SHARE) / l.length);
      }
      street.spends(h, Math.min(2.5, Math.max(0, h.coin))); // wine, candles, and whoever washes the sheets
    }
    if (day === LEAVEDAY) {
      const due = LEAVE * (1 + s.late),
        n = h.coin >= due ? due : 0;
      if (!n && ++s.late > 2) return this.shuts('leave');
      if (n) {
        s.late = 0;
        h.coin -= n;
        S.chest += n / 2;
        street.set.purse?.put(n / 2);
        street.tell('paid for leave', { by: this.keeper.id, n, w: 0 });
      }
    }
    if (day === RENTDAY) {
      const own = S.houses[S.doors[h.home]];
      if (own && own !== h && h.coin > BLIND) ((h.coin -= BLIND), (own.coin += BLIND));
      this.#comes(h);
      this.#minds(h);
      if (!Object.keys(s.of).length && S.d - s.since > 24) this.shuts('nobody');
    }
  }
  // It is told at home.
  #homes(p, o) {
    const { street, s } = this,
      m = this.mate(p),
      by = this.person(o.by);
    if (!m) return;
    if (this.r() > (by ? 0.25 + 0.3 * (1 - by.kind) : 0.2)) return;
    o.told = true;
    street.tell('found out', { by: m.id, to: p.id, w: 2, why: street.event(o.e) ? [o.e] : [] });
    s.no[p.id] = street.s.d + 24 + Math.round(48 * this.dutiful(m));
    street.learn.between(p, m, { did: 'watched', thing: 'the red lantern', wrong: 0.3 + 0.25 * this.dutiful(m), loss: 0.3 }); // prettier-ignore
    const h = street.of(p);
    h.likes[s.h] = cap((h.likes[s.h] ?? 0) - 0.4, -1, 1);
  }
  // Once a week: who begins there and who has had enough.
  #comes(h) {
    const { street, s } = this,
      S = street.s;
    for (const id in s.of) {
      const p = this.person(id),
        o = street.of(p),
        since = S.d - s.of[id].since,
        lives = this.is(o),
        enough = lives ? (s.of[id].saves ?? 0) > 60 : o.coin > 60 && !o.late && !street.owes(o) && o.home !== null, // prettier-ignore
        what = p.learns ? 'other' : street.age(p) > 46 ? 'age' : enough && this.r() < 0.3 + 0.3 * this.dutiful(p) ? 'enough' : since > 16 && this.r() < 0.03 + 0.05 * (1 - p.bold) ? 'tired' : null; // prettier-ignore
      if (!what) continue;
      street.tell('left the red lantern', { by: p.id, to: this.keeper.id, what, w: 2, why: street.event(s.of[id].e) ? [s.of[id].e] : [] }); // prettier-ignore
      const { saves = 0 } = s.of[id];
      delete s.of[id];
      // whoever lived there goes, with what is theirs
      if (lives) {
        h.coin += saves;
        street.goes(p.id, 'a better life', saves);
      }
    }
    const most = Math.min(MOST, 2 + Math.floor(street.k));
    if (Object.keys(s.of).length >= most) return;
    const [p] = this.#would();
    if (!p) return this.#arrives(h);
    const o = street.of(p);
    s.of[p.id] = { since: S.d };
    s.of[p.id].e = street.tell('went to the red lantern', { by: p.id, to: this.keeper.id, what: this.#need(o), w: 2, why: [o.fell, o.sick, o.owing].filter(i => i && street.event(i)).slice(0, 2) }); // prettier-ignore
  }
  // Somebody has heard of it somewhere else, and comes to live there. They are as old as everybody here.
  #arrives(h) {
    const { street, s } = this;
    if (h.folk.length > 4 || this.r() > 0.55) return;
    const p = street.born(h, ADULT + 2 + 14 * this.r(), this.#name(), null);
    p.guest = true;
    s.of[p.id] = { since: street.s.d, saves: 0 };
    s.of[p.id].e = street.tell('went to the red lantern', { by: p.id, to: this.keeper.id, what: 'far', from: street.one(street.set.from, 'bawdy'), w: 2 }); // prettier-ignore
  }
  #name() {
    let n;
    for (let i = 0; i < 12; i++) if (sexOf({ name: (n = called(this.street)) })) return n;
    return n;
  }
  #need(o) {
    return o.home === null ? 'door' : o.late ? 'rent' : this.street.owes(o) ? 'debt' : o.hungry ? 'bread' : 'pence'; // prettier-ignore
  }
  // Who might, those who need it most first. Nobody asks them; they ask.
  #would() {
    const { street, s } = this;
    return Object.values(street.s.people)
      .filter(
        p =>
          this.adult(p) &&
          street.age(p) < 44 &&
          !s.of[p.id] &&
          !p.learns &&
          !p.held &&
          !p.jail &&
          p.ill <= 0 &&
          !this.is(street.of(p)) &&
          !this.mate(p) &&
          !NEVER.includes(street.of(p).trade),
      ) // prettier-ignore
      .map(p => {
        const o = street.of(p),
          need = (o.home === null ? 0.5 : 0) + 0.2 * Math.min(3, o.late) + 0.12 * Math.min(3, o.hungry) + (o.coin < 8 ? 0.3 : o.coin < 20 ? 0.12 : -0.15) + (street.owes(o) ? 0.12 : 0); // prettier-ignore
        return [p, need + 0.35 * p.bold - 0.45 * this.dutiful(p) - (sexOf(p) ? 0 : 0.25) + 0.2 * this.r()];
      })
      .filter(e => e[1] > 0.32)
      .sort((a, b) => b[1] - a[1])
      .map(e => e[0]);
  }
  // What the others make of it. Those who mind, mind the house; whoever is kind leaves those who work there out of it.
  #minds(h) {
    for (const q of this.street.houses) {
      if (q === h) continue;
      const p = this.street.head(q);
      if (this.adult(p) && this.dutiful(p) > 0.6) q.likes[h.id] = cap((q.likes[h.id] ?? 0) - 0.03, -0.8, 1);
    }
  }

  // ================================================================ it opens, and it shuts
  #begins() {
    const { street, s } = this,
      S = street.s;
    if (S.d < s.until || street.houses.length < 12 || this.r() > 0.3) return;
    const l = street.houses
      .filter(
        h =>
          h.home !== null &&
          !street.off(street.home[h.home]) &&
          !NEVER.includes(h.trade) &&
          this.#fitting(h) &&
          !h.folk.some(i => this.person(i).learns) &&
          this.fit(h),
      ) // prettier-ignore
      .map(h => {
        const p = street.head(h);
        return [h, 0.5 * p.bold - 0.5 * this.dutiful(p) + (h.coin < 15 ? 0.25 : 0) + 0.15 * Math.min(2, h.late) + (street.owes(h) ? 0.1 : 0) + (street.age(p) > 30 ? 0.1 : 0)]; // prettier-ignore
      })
      .filter(e => e[1] > 0.1)
      .sort((a, b) => b[1] - a[1]);
    const h = l[0]?.[0] ?? this.#stranger();
    if (!h) return;
    const p = street.head(h);
    Object.assign(s, { keeps: p.id, late: 0, h: h.id, was: h.trade, since: S.d, of: {}, seen: {} });
    h.trade = TRADE;
    s.e = street.tell('lit the red lantern', { by: p.id, place: h.home, what: s.was, w: 2, why: [h.sick, h.owing, h.turned].filter(i => i && street.event(i)).slice(0, 2) }); // prettier-ignore
    this.#comes(h);
  }
  // Nobody here has the nerve, and there is a door to be had: somebody comes who has done it elsewhere.
  #stranger() {
    const { street } = this,
      o = street.empty().find(o => !street.off(o) && street.s.houses[street.s.doors[o.i]]);
    if (!o || this.r() > 0.35) return null;
    const h = street.house('labourer', o.i),
      p = street.born(h, 32 + 18 * this.r(), this.#name(), null);
    h.coin = 40;
    h.came = street.tell('came', { by: p.id, what: TRADE, place: o.i, w: 3, from: street.one(street.set.from, 'bawdy'), because: 'work', why: [] }); // prettier-ignore
    return h;
  }
  fit(h) {
    return this.street.fit(h).length > 0;
  }
  // what: 'the hall', 'leave' (it could not be paid), 'nobody' works there, 'young': there is a child behind that door now, 'gone': they have no door, or are dead
  shuts(what, days = YEAR / 6) {
    const { street, s } = this,
      S = street.s,
      h = S.houses[s.h];
    if (!s.h) return;
    const by = h?.folk.length ? street.head(h).id : null;
    for (const id in s.of) {
      const p = this.person(id);
      if (p) street.tell('left the red lantern', { by: id, to: by, what: 'shut', w: 1 });
      if (h) h.coin += s.of[id].saves ?? 0;
    }
    street.tell('put out the red lantern', { by, place: h?.home ?? null, what, w: 2, why: street.event(s.e) ? [s.e] : [] }); // prettier-ignore
    if (h?.trade === TRADE) h.trade = 'labourer'; // one begins again with one's hands
    Object.assign(s, {
      h: null,
      was: null,
      e: null,
      keeps: null,
      late: 0,
      of: {},
      in: [],
      lit: false,
      shut: S.d,
      until: S.d + days,
    });
  }
  // What the keeper would give whoever is playing for one of so many years: 0 for anybody who is not grown, and for a while after the last one.
  pays(age) {
    const h = this.house;
    return h && age >= ADULT && !(this.s.fooled > this.street.s.d)
      ? Math.min(PAYS, Math.floor(h.coin / PENCE))
      : 0;
  }
  // Somebody was sold at this door. But nobody is held here: once they know what it is they walk out of it, the same evening, and have nobody in this city. The keeper has paid for
  // nothing, and remembers that too. Gives back their number, or null.
  brought(q) {
    const { street, s } = this,
      n = this.pays(q.age),
      { house: h } = this;
    if (n < 4) return null;
    h.coin -= n * PENCE;
    s.fooled = street.s.d + YEAR;
    h.likes.you = cap((h.likes.you ?? 0) - 0.3, -1, 1);
    return street.settles({ ...q, coin: 0, street: { how: 'street', sold: h.id } });
  }
  #over() {
    const h = this.street.s.houses[this.s.h];
    this.shuts(h && h.home !== null && h.folk.some(i => !this.adult(this.person(i))) ? 'young' : 'gone');
  }
  // What the hall would say to it (offices.js): above 0 whoever wants it gone.
  against(h) {
    const { street, s } = this,
      p = street.head(h),
      kids = h.folk.some(i => street.age(this.person(i)) < 14);
    if (this.is(h)) return -1.2;
    return (
      0.9 * (this.dutiful(p) - 0.5) +
      (kids ? 0.15 : 0) +
      (h.folk.some(i => s.no[i]) ? 0.5 : 0) +
      (street.set.preacher?.() ? 0.1 : 0) -
      (h.folk.some(i => s.of[i]) ? 0.8 : 0) -
      (street.s.doors[street.s.houses[s.h]?.home] === h.id ? 0.7 : 0) -
      0.15 * p.kind
    );
  }
  // Who lies there asleep at this hour, two and two, if a door is opened all the same: [[a, b]]. Nobody else is ever seen in there.
  get pairs() {
    const { u } = this.street.s;
    return this.house ? this.s.in.filter(([a, b, from, to]) => u >= from && u < to && this.adult(this.person(a)) && this.adult(this.person(b))) : []; // prettier-ignore
  }

  // ================================================================ what is said
  // Of somebody who works there or keeps it.
  calls(p, n) {
    const { street, s } = this,
      h = this.house,
      o = street.of(p);
    if (!h) return null;
    const pick = l => l[(n + Math.floor(7 * hash(p.id, street.s.d, 4411))) % l.length];
    if (p.home === h.id)
      return pick([
        `The city has its ${LEAVE} pence a week from me. Nobody in the hall has ever asked what they are for.`,
        street.s.doors[h.home] === h.id ? 'It is my own door. Otherwise I would be paying somebody not to look.' : `${street.head(street.s.houses[street.s.doors[h.home]]).name} has the rent from me, and a little more, for bad eyesight.`, // prettier-ignore
        'Nobody works here who does not want to. Ask them. Ask them when I am not standing here.',
        'They have three parts in five of it, before I see a penny. That is why they are not somewhere else.',
        'On the church’s day it stays dark. One has to live with people.',
      ]);
    const need = street.event(s.of[p.id]?.e)?.what,
      mine = s.of[p.id]?.saves ?? o.coin;
    return pick([
      { door: 'I had no door. Now I have a red one to stand in front of.', rent: 'The rent does not ask what one has done for it.', debt: 'I owed. I owe less now. It is not complicated.', bread: 'Have you ever been hungry? Well, then.', pence: 'I span for three pence a day. One can count, you know.', far: 'I am not from here. That is the best of it. Nobody’s aunt lives on this street.' }[need] ?? 'It is an evening’s work. I have had worse evenings at the wall.', // prettier-ignore
      mine > 30 ? `${Math.floor(mine)} pence put by. When I have enough you will not find me here.` : 'When I have enough put by you will not find me here.', // prettier-ignore
      'The dress? It takes two to lace it. I look at it when I do not want to look at anything else.',
      'Most of them talk. You would be surprised. They talk, and they go home.',
      'By day they do not greet me. By evening they remember my name.',
      'I say no when I like. Ask anybody I have said it to.',
    ]);
  }
  // Of everybody else on the street.
  says(p) {
    const { street, s } = this,
      S = street.s,
      l = [],
      name = id => this.person(id)?.name,
      late = (kind, days) => S.log.findLast(e => e.kind === kind && S.d - e.day < days);
    if (!this.adult(p)) return l;
    const h = this.house,
      kind = p.kind > 0.55,
      minds = this.dutiful(p) > 0.6,
      shut = late('put out the red lantern', 20);
    if (shut)
      l.push({ 'the hall': 'The lantern is down. We held up our hands, and now nobody knows where to look.', leave: 'The red lantern is out. They could not pay for their leave.', nobody: 'The red lantern is out. Nobody wanted to work there any more. Good for them.', young: 'The red lantern is down. There is a child in that house now.' }[shut.what] ?? 'The red lantern is out.'); // prettier-ignore
    if (!h) return l;
    const o = s.seen[p.id],
      found = S.log.findLast(
        e => e.kind === 'found out' && S.d - e.day < 20 && (e.by === p.id || e.to === p.id),
      );
    if (found?.by === p.id)
      l.push(`I know where ${name(found.to) ?? 'somebody'} was. Half of the street knew it before me.`); // prettier-ignore
    else if (found) l.push('I sleep by the hearth at the moment. Do not ask.');
    else if (o) l.push('I was only going by. One can go by, I think.');
    if (S.log.some(e => e.kind === 'went in' && e.by === 'you' && S.d - e.day < 10) && hash(p.id, S.d, 4412) < 0.3) l.push(minds ? 'You need not take your hat off to me. I have seen where you go.' : 'You were at the red lantern. I have windows, you know.'); // prettier-ignore
    const g = Object.entries(s.seen).find(([id, o]) => o.by === p.id && +id !== p.id && name(id));
    if (g) l.push(kind ? `I saw ${name(g[0])} going in under the red lantern. I have not said anything. I am only saying it to you.` : `${name(g[0])}, under the red lantern, on a weekday. I have told hardly anybody.`); // prettier-ignore
    l.push(
      minds
        ? 'There is a lantern on this street that should not be there. The children ask what it is for.'
        : kind
          ? 'They work down there under the red lantern like anybody else. I say good morning to them.'
          : 'They have the best dresses on the street, under that lantern. I am only saying.',
    );
    const e = s.e && street.event(s.e);
    if (e && S.d - e.day < 40) l.push(`${name(e.by) ?? 'Somebody'} has hung a red lantern over the door. Before that it was ${e.what === 'spinner' ? 'spinning' : 'honest work'}, and it did not feed them.`); // prettier-ignore
    const P = street.set.preacher?.();
    if (P && minds) l.push(`${P.name} spoke about the red lantern. Three people looked at their shoes.`);
    return l;
  }
}

// Children who go to a master to learn, on one street (rules.js). A child of twelve or so leaves home for a house where something is made and lives there
// from then on: sweeps, carries, watches, spoils things. What comes of it depends on the two of them. A master who was beaten as a child beats, or has sworn
// never to; a bad week makes it worse; whoever has had enough and dares to runs away. Whoever stays knows the trade in the end, waits for a door of their own,
// takes over when the master dies, or takes what they know somewhere else.
//
// Somebody who learns has p.learns = { of: the trade, since, from: the household they come from or null, place: where they come from if not from here, done: the day
// they knew it, saves: pence of their own }. What somebody knows, and what they feel about each other, is in the one book of everybody (base/memory.js), and
// goes with them wherever they go. Of the wishes and fears here none is drawn from a list of characters: they are asked of that book.
import { hash } from 'base/random.js';
import { FIT, does, follows } from 'base/succession.js';

const YEAR = 96, // as in rules.js
  LONG = 2.6 * YEAR, // days until somebody knows a trade, more or less
  YOUNG = 12,
  LATE = 17, // too old to begin
  FEE = 12, // pence, from those who have them
  WAGE = 1.2; // a day, once they know it
const cap = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  round = v => Math.round(v * 100) / 100;

export class Apprentices {
  constructor(street) {
    this.street = street;
  }
  get s() {
    return this.street.s;
  }
  get lives() {
    return this.street.lives;
  }
  r() {
    return this.street.r('learning');
  }
  mind(p) {
    return this.street.mind(p.id);
  }
  // How somebody knows a trade, 0 to 1.
  skill(p, trade) {
    return this.lives.knows(this.mind(p))[trade] ?? 0;
  }
  // Who learns in a house, those first who know most.
  of(h) {
    return h.folk
      .map(i => this.s.people[i])
      .filter(p => p.learns)
      .sort((a, b) => this.skill(b, b.learns.of) - this.skill(a, a.learns.of) || a.id - b.id);
  }
  // Whoever has nothing to do with learning there: the family.
  family(h) {
    return h.folk.map(i => this.s.people[i]).filter(p => !p.learns);
  }
  // How much more a workshop makes with them.
  helps(h) {
    return this.of(h).reduce((n, p) => n + (p.ill > 0 ? 0 : 0.35 * this.skill(p, p.learns.of)), 0);
  }
  // How much is done there of what there would be to do: less while whoever has it took it over too early. h.early: since they did, until they know it.
  done(h) {
    return h.early ? does(this.skill(this.street.head(h), h.trade)) : 1;
  }
  // Is there room for one more, and anything to live on?
  room(h) {
    const { street } = this;
    if (h.home === null || !street.teaches(h) || h.hungry > 1 || h.late > 1 || h.coin < 14) return false;
    const n = this.of(h).filter(p => !p.learns.done).length;
    return h.folk.length < 6 && n < (h.coin > 130 ? 2 : 1);
  }
  // Both of them have it in the book, each from their side.
  between(by, to, o) {
    this.lives.happened({
      day: this.street.date,
      who: [this.mind(by)],
      to: this.mind(to),
      living: 1,
      place: this.street.place,
      keep: 9,
      ...o,
    });
  }
  alone(p, o) {
    this.lives.happened({
      day: this.street.date,
      who: [this.mind(p)],
      place: this.street.place,
      keep: 9,
      ...o,
    });
  }
  feels(a, b) {
    return this.lives.feels(this.mind(a), this.mind(b), this.street.date);
  }
  tell(...a) {
    return this.street.tell(...a);
  }

  // ---- one night
  day() {
    const { s, street } = this;
    for (const h of [...street.houses]) {
      if (!s.houses[h.id]) continue;
      this.rests(h);
      const l = this.of(h);
      for (const p of l) if (s.people[p.id]) this.#one(h, p);
      // the last of them has run home, or has a door of their own
      if (s.houses[h.id] && !h.folk.length) street.without(h, null, null, l[0]?.name);
      // whoever has it too early learns it by doing it
      if (h.early && s.houses[h.id] && h.folk.length) {
        const p = street.head(h);
        if (!street.teaches(h) || this.lives.learns(this.mind(p), h.trade, 1 / LONG) >= FIT) delete h.early; // prettier-ignore
      }
      // the children of the house pick it up by themselves
      if (street.teaches(h) && h.stuff > 0)
        for (const p of this.family(h)) {
          const age = street.age(p);
          if (age >= YOUNG && age < 30 && p !== street.head(h)) this.lives.learns(this.mind(p), h.trade, 0.7 / LONG); // prettier-ignore
        }
    }
    this.#seek();
    this.#road();
  }
  #one(h, p) {
    const { street } = this,
      { learns } = p;
    if (!learns) return; // they went home earlier this same night, when something happened to somebody else in the house
    const master = street.head(h);
    if (h.trade !== learns.of || h.home === null) return this.ends(p, 'no workshop');
    if (p.ill > 0 || p.held || master.ill > 0) return;
    if (learns.done) {
      if (h.coin > 16) {
        h.coin = round(h.coin - WAGE);
        learns.saves = round((learns.saves ?? 0) + WAGE);
      }
      return this.#ready(h, p, master);
    }
    if (h.stuff <= 0) return; // nothing to learn on
    const { of } = learns,
      quick = 0.7 + 0.6 * hash(p.id, 11, 971),
      now = this.lives.learns(this.mind(p), of, (quick * (0.8 + 0.4 * master.kind)) / LONG);
    if (now >= 1) {
      learns.done = street.date;
      this.tell('learned the trade', { by: p.id, to: master.id, what: of, w: 3, why: learns.why ? [learns.why] : [] }); // prettier-ignore
      this.alone(p, { thing: of, did: 'held', good: 0.6, seen: 0.6, well: 0.8, facts: { trade: of } });
      return;
    }
    if (this.r() < 0.035 * (1.15 - now)) this.#spoils(h, p, master, now);
    else if (this.r() < 0.012 * master.kind + (this.feels(master, p) > 0.2 ? 0.004 : 0)) {
      this.between(master, p, { did: 'shared', good: 0.45, facts: { trade: of } });
      if (learns.from) h.likes[learns.from] = cap((h.likes[learns.from] ?? 0) + 0.02, -1, 1);
    }
    // enough is enough, for whoever dares
    const f = this.feels(p, master);
    if (f < -0.12 && this.r() < -0.12 * f * (0.4 + p.bold)) this.#runs(h, p, master);
  }
  // Something is spoiled. What the master does about it depends on what they are, on what sort of week it is, and on what was once done to them.
  #spoils(h, p, master, now) {
    const { of } = p.learns,
      was = this.lives.own(this.mind(master)).some(m => m.facts?.trade && m.hurt > 0 && m.by !== undefined),
      week = 0.15 * h.late + 0.12 * h.hungry + (h.coin < 12 ? 0.25 : 0) + (this.lives.low(this.mind(master), this.street.date) ? 0.4 : 0), // prettier-ignore
      once = was ? (hash(master.id, 12, 971) < 0.5 ? 0.3 : -0.5) : 0, // it goes on, or it ends here
      anger = 0.95 * (1 - master.kind) + week + once - 0.5 * this.feels(master, p) - 0.15;
    h.stuff = Math.max(0, h.stuff - 0.5);
    if (this.r() < anger) {
      const hurt = round(cap(0.15 + 0.35 * anger * (0.5 + this.r())));
      this.lives.struck({ day: this.street.date, by: this.mind(master), to: this.mind(p), saw: h.folk.filter(i => i !== p.id && i !== master.id).map(i => this.street.mind(i)), hurt, place: this.street.place, facts: { trade: of } }); // prettier-ignore
      p.learns.why = this.tell('beaten', { by: master.id, to: p.id, what: of, n: hurt, w: 1 });
      if (hurt > 0.42) p.held = 2;
    } else {
      this.lives.learns(this.mind(p), of, 0.006 * (1.2 - now)); // it was shown once more
      if (master.kind > 0.5) this.between(master, p, { did: 'shared', good: 0.35, relief: 0.5, danger: 0.2, facts: { trade: of } }); // prettier-ignore
    }
  }
  // Away in the night: home, if there is a home; or nobody knows where.
  #runs(h, p, master) {
    const { street, s } = this,
      home = s.houses[p.learns.from],
      why = p.learns.why ? [p.learns.why] : [];
    this.alone(p, { thing: this.mind(master), living: 1, did: 'ran', danger: 0.4, relief: 0.8 });
    // not everybody opens the door: there was a mouth less to feed
    if (home && home.home !== null) {
      const head = street.head(home);
      if (head.kind + (this.feels(head, p) || 0) > 0.3 + 0.1 * home.hungry) {
        this.tell('ran home', { by: p.id, to: head.id, what: p.learns.of, w: 2, why });
        home.likes[h.id] = cap((home.likes[h.id] ?? 0) - 0.4, -1, 1);
        this.between(head, p, { did: 'held', good: 0.6, relief: 0.8, danger: 0.3 });
        return this.#moves(p, home);
      }
      this.tell('sent back', { by: head.id, to: p.id, what: p.learns.of, w: 2, why });
      this.between(head, p, { did: 'watched', wrong: 0.5, loss: 0.6, hurt: 0.4 });
      if (p.bold < 0.5) return;
    }
    if (street.age(p) < 13) return;
    this.tell('ran away', { by: p.id, to: master.id, name: p.name, what: p.learns.of, w: 2, why });
    street.goes(p.id, 'ran away');
  }
  // From one house into another.
  #moves(p, to) {
    const from = this.street.of(p);
    from.folk = from.folk.filter(i => i !== p.id);
    if (p.learns?.saves) to.coin += p.learns.saves;
    delete p.learns;
    p.home = to.id;
    to.folk.push(p.id);
  }
  // There is nothing to learn here any more. They go home; or those who are old enough go to look for something else.
  ends(p, why) {
    if (!p.learns) return; // settled already, with somebody else of the same house
    const { street, s } = this,
      h = street.of(p),
      home = s.houses[p.learns.from];
    if (home && home !== h && home.folk.length) {
      this.tell('came home again', { by: p.id, what: p.learns.of, because: why, w: 1 });
      return this.#moves(p, home);
    }
    if (street.age(p) >= 14 && street.houses.length > 3) return street.goes(p.id, why);
    // too small, and nobody anywhere: they belong here now
    h.coin += p.learns.saves ?? 0;
    delete p.learns;
  }

  // The whole house goes away: those who have a home go there, and the others come along.
  parts(h) {
    for (const p of this.of(h)) {
      const home = this.s.houses[p.learns.from];
      if (home && home !== h && h.folk.length > 1) this.#moves(p, home);
      else {
        h.coin += p.learns.saves ?? 0;
        delete p.learns;
      }
    }
  }

  // ---- those who know it
  // A house that stands empty: whoever can pay for it and has waited begins there. Sooner if they do not like it where they are.
  #ready(h, p, master) {
    const { street, s } = this,
      { learns } = p,
      waited = street.date - learns.done,
      f = this.feels(p, master);
    if (learns.of === 'baker' && !street.baker) return;
    const o = learns.of !== 'baker' && learns.of !== 'reckoner' && waited > 12 && learns.saves >= street.rent * 2 + 4 && street.empty().find(o => s.houses[s.doors[o.i]]); // prettier-ignore
    if (o && this.r() < 0.06 - 0.1 * f) return this.opens(p, o);
    if (waited > YEAR * (0.7 + 0.5 * f) && this.r() < 0.04) {
      this.tell('took the trade along', { by: p.id, name: p.name, to: master.id, what: learns.of, w: 2 });
      street.goes(p.id, 'own door');
    }
  }
  // A door of their own, and perhaps somebody who comes with them.
  opens(p, o) {
    const { street, s } = this,
      was = street.of(p),
      { of, saves = 0, why } = p.learns,
      old = street.head(was),
      kind = this.feels(p, old);
    delete p.learns;
    const h = street.house(of, o.i);
    was.folk = was.folk.filter(i => i !== p.id);
    p.home = h.id;
    h.folk.push(p.id);
    h.coin = saves - street.rent;
    s.houses[s.doors[o.i]].coin += street.rent;
    h.likes[was.id] = cap(kind, -1, 1);
    was.likes[h.id] = cap(0.6 * this.feels(old, p), -1, 1);
    h.came = this.tell('opened their own door', { by: p.id, to: old.id, what: of, place: o.i, w: 3, why: why ? [why] : [] }); // prettier-ignore
    this.alone(p, { thing: 'the door', did: 'held', good: 0.8, seen: 0.5, well: 0.8 });
    this.#weds(h, p);
    return h;
  }
  #weds(h, p) {
    const { street } = this,
      age = street.age(p),
      l = street.houses
        .filter(q => q !== h && q.home !== null)
        .flatMap(q => street.grown(q).filter(e => e !== street.head(q) && !e.learns && !e.wed && Math.abs(street.age(e) - age) < 6 && street.age(e) > 16).map(e => [e, q])) // prettier-ignore
        .filter(([e, q]) => street.age(street.head(q)) - street.age(e) > 14 && this.feels(e, p) > -0.1)
        .sort((x, y) => this.feels(y[0], p) - this.feels(x[0], p) || hash(p.id, x[0].id, 972) - hash(p.id, y[0].id, 972)); // prettier-ignore
    if (!l.length || this.r() > 0.75) return;
    const [e, q] = l[0];
    q.folk = q.folk.filter(i => i !== e.id);
    e.home = h.id;
    h.folk.push(e.id);
    e.wed = p.wed = true;
    this.tell('wed', { by: p.id, to: e.id, w: 2 });
    this.between(p, e, { did: 'held', good: 0.7 });
    this.between(e, p, { did: 'held', good: 0.7 });
  }
  // ---- the workshop itself
  // Who could go on with it, asked while whoever has it is still there (base/succession.js). Null where nothing is made, or where it is somebody else who goes.
  could(h, p) {
    const { street } = this;
    if (!(street.teaches(h) && street.head(h) === p && h.home !== null)) return null;
    const list = h.folk
      .map(i => this.s.people[i])
      .filter(q => q !== p)
      .map(q => {
        const young = q.born - p.born > 14 * YEAR,
          as = q.learns ? 'apprentice' : q.wed && p.wed ? 'spouse' : young ? 'child' : Math.abs(q.born - p.born) < 14 * YEAR ? 'spouse' : 'kin', // prettier-ignore
          // who has lived beside it for years has seen how it is done
          seen = as === 'spouse' ? 0.3 + 0.5 * hash(q.id, 13, 971) : 0;
        return { as, id: q.id, age: street.age(q), skill: Math.max(this.skill(q, h.trade), seen), feels: this.feels(p, q), hand: h.folk.some(i => this.s.people[i].learns?.done) }; // prettier-ignore
      });
    return { trade: h.trade, name: p.name, id: p.id, list };
  }
  // And then: one of them has it, or it is shut and those who are left do whatever anybody can do.
  passes(h, was, e) {
    const { street, s } = this,
      why = e ? [e] : [];
    if (!was || !s.houses[h.id] || h.trade !== was.trade) return;
    const list = was.list.filter(c => s.people[c.id]?.home === h.id),
      grown = this.family(h).some(p => street.age(p) >= 14);
    if (!grown) return; // without() sees to those who learn there, and to the children
    const c = follows(list, {
        custom: cap(0.35 + h.coin / 90 - 0.15 * h.late - 0.12 * h.hungry),
        r: () => this.r(),
      }),
      must = h.trade === 'baker' || h.trade === 'reckoner'; // an oven does not wait, and somebody has to count
    if (!c && must) return;
    if (!c) {
      this.tell('shut the workshop', { name: was.name, by: street.head(h).id, what: h.trade, w: 2, why, for: list.some(c => c.skill >= FIT) ? 'nobody would' : 'nobody could' }); // prettier-ignore
      for (const q of this.of(h)) if (s.people[q.id]) this.ends(q, 'no master');
      if (s.houses[h.id]) h.trade = street.grown(h).length ? 'labourer' : h.trade;
      return;
    }
    const p = s.people[c.id];
    if (p.learns) {
      h.coin += p.learns.saves ?? 0;
      delete p.learns;
    }
    h.keeps = p.id;
    if (this.skill(p, h.trade) < c.skill) this.lives.learns(this.mind(p), h.trade, c.skill - this.skill(p, h.trade)); // prettier-ignore
    if (c.skill < FIT && c.as !== 'spouse') h.early = 1;
    else delete h.early;
    this.tell('took over the workshop', { by: p.id, to: was.id, name: was.name, what: h.trade, as: c.as, ...(h.early && { early: 1 }), w: 3, why }); // prettier-ignore
    this.alone(p, { thing: 'the workshop', did: 'held', good: 0.6, loss: 0.3 });
  }
  // Somebody is too old for it, and there is one in the house who can: they have it from now on.
  rests(h) {
    const p = this.street.head(h),
      age = this.street.age(p);
    if (
      !(h.trade in this.street.crafts) ||
      h.home === null ||
      age < 60 ||
      this.r() > (age - 56) / (10 * YEAR)
    )
      return;
    const was = this.could(h, p);
    if (!was?.list.some(c => c.skill >= FIT && c.age >= 15)) return; // they go on, for who else would
    this.passes(h, { ...was, rests: true }, null);
  }

  // The master is dead and nobody of the family is left who could go on. True if one of those who learned there does.
  heir(h, e, dead, name) {
    const l = this.of(h),
      p = l.find(p => this.skill(p, h.trade) > 0.55 && this.street.age(p) >= 15);
    if (p) {
      h.coin += p.learns.saves ?? 0;
      delete p.learns;
      h.keeps = p.id;
      this.tell('took over the workshop', { by: p.id, to: dead, name, what: h.trade, as: 'apprentice', w: 3, why: e ? [e] : [] }); // prettier-ignore
      this.alone(p, { thing: 'the workshop', did: 'held', good: 0.6, loss: 0.3 });
    } else for (const q of l) if (this.s.people[q.id]) this.ends(q, 'no master');
    return !!p;
  }

  // ---- those who want to
  // Who takes a child: near, in better standing, liked; and what the child itself has a hand for.
  #master(p, own) {
    const { street } = this;
    return street.houses
      .filter(h => h !== own && this.room(h))
      .map(h => {
        const m = street.head(h);
        return [h, hash(p.id, h.trade.charCodeAt(0) * 7 + h.trade.length, 973) + 0.5 * m.kind + (own ? (own.likes[h.id] ?? 0) + (h.likes[own.id] ?? 0) : 0) + this.feels(p, m) + this.feels(m, p)]; // prettier-ignore
      })
      .filter(q => q[1] > 0.3)
      .sort((a, b) => b[1] - a[1])[0]?.[0];
  }
  #seek() {
    const { street, s } = this;
    for (const h of [...street.houses]) {
      if (h.folk.length < 2) continue;
      for (const p of this.family(h)) {
        const age = street.age(p);
        if (age < YOUNG || age >= LATE || p.ill > 0 || p.held || p === street.head(h)) continue;
        // at home there is a trade already, or money enough for not needing one
        const here = street.teaches(h) && this.feels(p, street.head(h)) > -0.2,
          keen = here ? 0.001 : 0.012 + 0.03 * Math.min(3, h.hungry) + (h.folk.length > 4 ? 0.02 : 0);
        if (this.r() > keen) continue;
        const to = this.#master(p, h);
        if (!to) continue;
        const fee = Math.min(FEE, Math.max(0, Math.floor(h.coin - 20)));
        h.coin -= fee;
        to.coin += fee;
        this.binds(p, to, { from: h.id });
        h.folk = h.folk.filter(i => i !== p.id);
        this.alone(p, { thing: 'home', did: 'left', loss: 0.25, alone: 1 });
        s.houses[to.id].likes[h.id] = cap((to.likes[h.id] ?? 0) + 0.1, -1, 1);
      }
    }
  }
  binds(p, h, { from = null, place } = {}) {
    p.learns = { of: h.trade, since: this.street.date, from, ...(place && { place }) };
    p.home = h.id;
    h.folk.push(p.id);
    this.tell('went to learn', { by: p.id, to: this.street.head(h).id, what: h.trade, w: 2, ...(place && { from: place }) }); // prettier-ignore
  }
  // From a farm, or from another master: a child by itself on the road.
  #road() {
    const { street } = this,
      h = street.set.road && street.houses.find(h => this.room(h) && h.folk.length < 5);
    if (!h) return;
    const m = street.set.road.child(YOUNG, LATE);
    if (!m) return;
    const [q] = m.folk,
      p = street.born(h, q.age, q.name, q.hues ?? null);
    h.folk = h.folk.filter(i => i !== p.id); // binds() puts them there
    p.kind = q.kind ?? p.kind;
    p.bold = q.bold ?? p.bold;
    q.settles(p.id);
    h.coin += m.coin;
    this.binds(p, this.#master(p, null) ?? h, { place: m.from });
  }
}

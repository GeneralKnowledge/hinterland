// What is stolen on one street (rules.js), by whom and why. Nobody here is a thief by nature. Somebody is hungry and passes an open door; somebody has been
// put out by the one who sleeps behind it; and whoever got away with it once is less afraid the next time. What comes of it, who tells whom and whom
// the judge believes, is the same for the whole city (base/cases.js); this only lays the temptation before them, and writes down what the street hears of it.
import { PENCE } from './rules.js';

const YEAR = 96,
  cap = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  COURT = 6; // the day of the week on which the judge hears people

export class Thefts {
  constructor(street) {
    this.street = street;
  }
  get cases() {
    return this.street.set.cases?.() ?? null;
  }
  // Those of the city who are not of this street, and the children among them who have no door (../astray.js).
  get crowd() {
    return this.street.set.crowd?.() ?? null;
  }
  #ours(id) {
    return id === 'you' || !!this.street.s.people[this.local(id)];
  }
  r() {
    return this.street.r('thefts');
  }
  local(id) {
    return this.street.set.local ? this.street.set.local(id) : id;
  }
  // ---- one night
  day() {
    const { street, cases } = this;
    if (!cases) return;
    const { s } = street,
      day = street.date;
    cases.on = (kind, o) => this.#heard(kind, o);
    for (const h of [...street.houses]) for (const i of [...h.folk]) if (s.people[i]) this.#passes(s.people[i], h, cases, day); // prettier-ignore
    cases.night(day, id => this.#around(id));
    if (((s.d % 8) + 8) % 8 === COURT)
      cases.sits(day, {
        open: !!street.offices.on,
        lean: id => this.#lean(id),
        pays: (id, coin, to, back) => this.#pays(id, coin, to, back),
        young: id => !!this.crowd?.young(id),
      });
  }
  // Who might have been there: those near, those without a door, and whoever is playing, if they have been about.
  #around(id) {
    if (!this.#ours(id)) return this.crowd?.around(id) ?? [];
    const { street } = this,
      you = street.set.you?.() ? ['you'] : [],
      p = street.s.people[this.local(id)],
      h = p && street.of(p),
      at = h?.home !== null && h ? street.home[h.home].s : null;
    return street.houses
      .filter(q => q !== h && (q.home === null || at === null || Math.abs(street.home[q.home].s - at) < 30))
      .flatMap(q => q.folk.filter(i => street.age(street.s.people[i]) >= 10))
      .map(i => street.mind(i))
      .concat(you);
  }
  // The judge knows who has houses to let.
  #lean(id) {
    const p = this.street.s.people[this.local(id)];
    return p ? ({ seat: 0.6, key: 0.15, doorless: -0.2 }[this.street.rank(this.street.of(p))] ?? 0) : 0;
  }
  // Coin for coin; first to the one who lost it, and what is over to the city.
  #pays(id, coin, to, back) {
    const { street } = this,
      { s } = street,
      p = s.people[this.local(id)],
      q = s.people[this.local(to)];
    if (!p) return this.crowd?.pays(id, coin, to, back) ?? 0;
    const h = street.of(p),
      n = Math.min(Math.max(0, h.coin), coin * PENCE),
      first = Math.min(n, back * PENCE);
    h.coin -= n;
    if (q) street.of(q).coin += first;
    if (n > first) street.set.purse?.put(n - first);
    return n / PENCE;
  }
  // A door stands open. Most go by it all their lives.
  #passes(p, h, cases, day) {
    const { street } = this,
      age = street.age(p);
    if (age < 9 || age > 70 || p.ill > 0 || p.held || this.r() > 0.06) return;
    const me = street.mind(p.id),
      own = cases.record(me),
      got = cases.s.open.concat(cases.s.last).filter(c => c.by === me && (!c.end || c.end === 'wronged') && day - c.day < YEAR).length, // prettier-ignore
      l = street.houses.filter(q => q !== h && q.folk.length && q.home !== null && (q.coin > 25 || q.bread > 3)),
      // where they have a grudge they look twice
      q = l.map(q => [q, street.r('thefts') - 1.2 * street.lives.feels(me, street.mind(street.head(q).id), day)]).sort((a, b) => b[1] - a[1])[0]?.[0]; // prettier-ignore
    if (!q) return;
    const head = street.head(q),
      f = street.lives.feels(me, street.mind(head.id), day),
      eyes = cap((0.12 + 0.05 * q.folk.length) * street.offices.eyes, 0, 0.5),
      need = 0.22 * Math.min(3, h.hungry) + (h.home === null ? 0.2 : 0) + (h.coin < 3 ? 0.18 : 0) + (h.late > 1 ? 0.1 : 0), // prettier-ignore
      pull = need + 0.55 * Math.max(0, -f) + 0.1 * Math.min(3, got) + 0.25 * this.r() + (age < 15 ? 0.08 : 0),
      hold =
        0.16 + 0.3 * p.kind + 0.4 * Math.max(0, f) + eyes * (1.3 - 0.6 * p.bold) * (1 + 0.8 * own.length);
    if (pull < hold) return;
    const bread = h.hungry > 0 && q.bread > 2,
      n = bread ? Math.min(3, Math.floor(q.bread)) : Math.max(1, Math.min(24, Math.floor(q.coin * (0.06 + 0.1 * this.r())))); // prettier-ignore
    if (bread) ((q.bread -= n), (h.bread += n));
    else ((q.coin -= n), (h.coin += n));
    const saw = [
      ...q.folk.filter(i => street.age(street.s.people[i]) > 6 && this.r() < eyes / q.folk.length),
      ...this.#around(street.mind(head.id)).filter(id => id !== 'you').map(id => this.local(id)).filter(i => i !== p.id && street.s.people[i].home !== p.home && this.r() < 0.02), // prettier-ignore
    ];
    // what the family sees the head of it hears
    const minds = saw.map(i => street.mind(i));
    if (saw.some(i => q.folk.includes(i))) minds.push(street.mind(head.id));
    const c = cases.done({ day, by: me, to: street.mind(head.id), what: bread ? 'bread' : 'coin', worth: n / PENCE, saw: [...new Set(minds)], place: street.place }); // prettier-ignore
    c.n = n;
  }

  // ---- what the street hears
  #heard(kind, { c, by, who, judge, end, wrong }) {
    if (c.thinks && !this.#ours(c.thinks)) this.crowd?.heard(kind, { c, by, who, end });
    if (!this.#ours(c.to) && !(c.thinks && this.#ours(c.thinks))) return; // nobody here knows either of them
    const { street } = this,
      { s } = street,
      is = id => (id === 'you' ? { id } : s.people[this.local(id)]),
      to = is(c.to)?.id ?? null,
      thought = is(who ?? c.thinks);
    switch (kind) {
      case 'missed':
        c.e = street.tell('something is missing', { by: to, what: c.what, n: c.n, w: 1 });
        return;
      case 'named':
        c.e = street.tell('said who it was', {
          by: is(by)?.id,
          to: thought?.id,
          what: c.what,
          w: 1,
          why: [c.e],
        });
        return;
      case 'forgave':
        c.e = street.tell('let it be', { by: to, to: thought?.id, what: c.what, w: 1, why: [c.e] });
        return;
      case 'accused':
        c.e = street.tell('went to the judge', { by: to, to: thought?.id, what: c.what, w: 1, why: [c.e] });
        return;
      case 'owned up':
        street.tell('owned up', { by: is(c.by)?.id, to: is(c.thinks)?.id, what: c.what, w: 2, why: [c.e] });
        return;
      case 'spoke':
        c.e = street.tell('spoke up', { by: is(by)?.id ?? null, to: thought?.id ?? null, name: is(c.by)?.name ?? null, what: wrong ? 'not them' : 'it was so', w: 2, why: c.e ? [c.e] : [] }); // prettier-ignore
        return;
      case 'judged': {
        if (!thought) return;
        street.offices.judged(c, who, end);
        if (who === 'you') return void street.tell('judged', { by: judge?.name, to: 'you', name: 'you', what: end, of: c.what, w: 1, why: [c.e] }); // prettier-ignore
        const h = street.of(thought);
        street.stories?.judged(c, who, end);
        c.e = street.tell('judged', { by: judge.name, to: thought.id, name: thought.name, what: end, of: c.what, ...(c.kind !== 'theft' && { over: c.kind }), w: end === 'banished' ? 3 : 2, why: [c.e] }); // prettier-ignore
        if (end === 'shamed') {
          thought.shamed = s.d + 1; // they stand in the square, and whoever has time comes to look
          for (const q of street.houses) if (q !== h) q.likes[h.id] = cap((q.likes[h.id] ?? 0) - 0.15, -1, 1);
        }
        if (end === 'banished') {
          h.fell ??= c.e;
          street.goes(thought.id, 'banished');
        }
      }
    }
  }
}

// Who has wounds, wherever they live, and what becomes of them. The wounds are base/wounds.js, the one book of them is trade.s.bodies, saved with the world, by the
// names of residents.js. Here everybody's days go by, seen or not: at home somebody binds it up; in a city they go to the barber-surgeon of the street
// (street/barber.js) in the morning; whoever lives outside sends for one if they can pay; and some do not come through it.
// The healer in the wood (healer.js) sees to whoever comes to the hut, and so does a barber to the traveller, for a coin or two.
//   ails(id)    null, or { needs, lame, fever, hope: 0 to 1, how likely they are to live, worst: { key, deep, how } }
//   wants(id)   null, or { to: 'barber', why }: what somebody would go for, for whoever plans days
import { Wounds, NAMES } from 'base/wounds.js';
import { COURT } from './court.js';
import { BODY } from './residents.js';
import { water } from './map.js';
import { Mishaps } from './mishaps.js';
import { book as known } from './minds.js';

const HOME = 0.28, // how well somebody in the family binds it: not so well that nobody has to look at it any more (hope().needs)
  SENT = 0.6, // how well somebody does it who had to come a long way
  FEE = 2, // coins, for that
  LAME = 0.6,
  VILLAGE = 50000; // the number of a body there is that of its person and this (village.js)

export class Surgeons {
  constructor(g) {
    this.g = g;
    this.wounds = new Wounds();
    this.mishaps = new Mishaps(g, this); // what work does to people
    this.wait = 0;
  }
  get trade() {
    return this.g.roads?.trade ?? null;
  }
  get book() {
    return (this.trade.s.bodies ??= { of: {} });
  }
  // The same book for everybody who draws people, by the name each of them is known under. Those who are nobody in particular keep theirs only as long as one sees them.
  #opens() {
    const { g, wounds, book } = this,
      give = (w, id) => w && w.book?.s !== book && w.keeps(book, id);
    give(wounds, p => p.id);
    this.trade.onBurnt = n => this.mishaps.burned((g.farms?.life?.grown(n.id) ?? []).map(id => ({ id, x: n.x, z: n.z, sort: 'farm' }))); // prettier-ignore
    for (const c of g.cities ?? [])
      give(c.people?.wounds, p => {
        if (p.home !== 'city') return null;
        const m = c.folk[p.id - 1];
        // those at court have a physician of their own, and a chapter of their own to die in (base/court.js)
        return (m && m.p === p && !(m.i in COURT) && !m.role) || p.street ? c.mind(p) : null;
      });
    give(g.farms?.people?.wounds, p => (p.at?.who ? 'farm:' + p.id : null));
    give(g.edge?.loners?.people?.wounds, p => (p.of ? null : known(p)));
    // the two villages
    give(g.woods?.people?.wounds, p =>
      p.id >= VILLAGE && p.id < VILLAGE + 9999 ? 'p' + (p.id - VILLAGE) : null,
    );
    // whoever is on the road, or out in the wild, brings along what they had when they still lived somewhere
    give(g.roads?.people?.wounds, p => {
      const i = p.m?.i ?? g.roads.minds?.mind(p);
      return i != null && this.book.of[i] ? i : null;
    });
  }
  named(city, i) {
    return `${city}:${BODY + i}`;
  }
  // The best of those who sew, in all the cities: for somebody of whom everybody else has said that there is nothing to be done. { skill, name, learns() }
  best() {
    let b = null;
    for (const c of this.g.cities ?? []) {
      const s = c.street?.street,
        p = s?.barber.who,
        skill = p ? s.barber.skill : 0;
      if (skill > (b?.skill ?? SENT)) b = { skill, name: p.name, learns: () => s.lives.learns(s.mind(p.id), 'wounds', 0.03) }; // prettier-ignore
    }
    return b;
  }
  // For the street of one city, by the numbers people have there (street/barber.js).
  street(name) {
    const id = i => this.named(name, i);
    return {
      ails: i => this.ails(id(i)),
      tends: (i, skill, by) => this.tends(id(i), skill, by),
      hurts: (i, key, deep, how) => {
        this.hurts(id(i), key, deep, how);
      },
    };
  }
  // Something has happened to somebody, whether anybody saw it or not.
  hurts(id, key, deep, how) {
    this.#opens();
    this.wounds.day = this.g.date();
    if (how === 'burn') this.wounds.burns({ id }, key, deep);
    else this.wounds.add({ id }, key, deep, how, how === 'crush' ? 0.5 : undefined);
  }
  // The house of some of those on a street has burned. l: their numbers.
  fire(name, l, S) {
    const n = this.trade?.node[name];
    if (n) this.mishaps.burned(l.map(p => ({ id: this.named(name, p.id), name: p.name, x: n.x, z: n.z, sort: 'street', street: [S, p] }))); // prettier-ignore
  }
  ails(id) {
    const q = this.trade && this.book.of[id];
    if (!q) return null;
    this.#opens();
    this.wounds.day = this.g.date();
    const p = { id },
      h = this.wounds.hope(p);
    if (!h) return null;
    const f = this.wounds.now(p).frail;
    return { needs: h.needs, fever: h.fever, hope: h.hope, worst: h.worst, lame: (f.legL ?? 0) > LAME || (f.legR ?? 0) > LAME || (f.belly ?? 0) > 0.5 }; // prettier-ignore
  }
  wants(id) {
    const a = this.ails(id);
    return a?.needs ? { to: 'barber', why: `the ${NAMES[a.worst.key]}` } : null;
  }
  // name: whose hands they are.
  tends(id, skill, name) {
    this.#opens(); // a game that was read back has another book
    this.wounds.day = this.g.date();
    const { wounds } = this,
      did = this.book.of[id] ? wounds.tends(id, skill) : [];
    if (did.length) this.#told(id, did, name);
    return did;
  }
  // What came of it that people speak of: a limb that is gone for good, and somebody who is up again after everybody had taken their leave of them.
  #told(id, did, name) {
    const { trade } = this,
      was = this.book.by?.[id],
      who = trade.residents.person(id),
      n = trade.node[who?.node] ?? trade.node[String(id).split(':')[0]],
      at = was ?? n,
      o = {
        mind: id,
        name: was?.name ?? who?.name,
        place: was?.place ?? n?.name,
        why: was?.e ? [was.e] : [],
      };
    for (const d of did) {
      if (d.off) {
        trade.lives.maimed(id, { what: d.off.what, side: d.off.side, how: was?.how ?? 'the barber', place: o.place }); // prettier-ignore
        if (at && o.name) trade.note('maimed', at, { ...o, what: d.off.what === 'arm' ? 'hand' : 'leg', how: was?.how ?? 'the barber', w: 1 }); // prettier-ignore
      }
      if (d.wonder) {
        trade.lives.happened({ who: [id], thing: 'the needle', did: 'held', relief: 0.9, wonder: 0.7, place: o.place }); // prettier-ignore
        if (at && o.name) trade.note('came through', at, { ...o, by: name, w: 2 });
      }
    }
  }
  update(dt) {
    if ((this.wait -= dt) > 0 || !this.trade) return;
    this.wait = 1;
    this.#opens();
    this.wounds.day = this.g.date();
    this.#washes();
  }
  // Morning and evening, whether anybody is near or not (living.js).
  goes(day) {
    if (!this.trade || Math.round(day * 24) % 12) return;
    this.#opens();
    this.wounds.day = this.book.day = day;
    if (Math.round(day * 24) % 24 === 12) this.mishaps.day();
    this.#nursed();
    this.wounds.passes((id, { of }) => this.#dies(id, of));
  }
  // Those who have no barber round the corner.
  #nursed() {
    const { trade, book, wounds } = this;
    for (const id in book.of) {
      if (/:\d+$/.test(id) && +id.split(':')[1] >= BODY && !/^(farm|gate|alone)/.test(id)) continue; // the street sees to its own
      this.tends(id, HOME);
      const h = wounds.hope({ id });
      if (!h?.needs || (h.hope > 0.85 && !(h.worst.how === 'crush' && h.worst.worst > 0.85))) continue;
      const who = trade.residents.person(id),
        // for somebody who is as good as dead the whole house goes begging, and fetches whoever is said to have hands
        pulp = h.worst.how === 'crush' && h.worst.worst > 0.85,
        b = h.hope < 0.5 || pulp ? this.best() : null;
      if (who && who.coin < FEE && !b) continue;
      if (who) who.coin -= Math.min(who.coin, b ? 2 * FEE : FEE);
      this.tends(id, b?.skill ?? SENT, b?.name); // of the city's own men the guard sees to it
      b?.learns();
    }
  }
  #dies(id, of) {
    const { g, trade } = this,
      [name, n] = String(id).split(':'),
      c = g.cities.find(c => c.name === name);
    if (c && +n >= BODY) {
      const s = c.street?.street,
        p = s?.s.people[n - BODY];
      if (p) s.dies(p.id, 'a wound', [s.of(p).sick].filter(Boolean));
    } else if (c) {
      const i = c.thousand.at(id);
      if (i >= 0 && !(i in c.dead)) c.dies(i, 'a wound');
    } else if (/^alone:/.test(id)) g.edge.loners.dies(String(id).slice(6), 'a wound');
    else trade.residents.person(id)?.dies('a wound');
    if (this.book.by) delete this.book.by[id];
    this.last = { id, of, day: g.date() };
  }
  // Behind their own door people wash, and whoever is playing gets clean where the water is deep enough.
  #washes() {
    const { g } = this,
      { st } = g;
    for (const c of g.cities ?? []) {
      if (!c.built || !c.street?.today) continue;
      const { gore } = c.people;
      for (const { m, o } of c.street.walk) if (m && o.hid && o.more?.in) gore.washes(m.p, 0.6);
    }
    const gore = g.roads?.people?.gore;
    if (gore?.mine?.any && st.y < water(st.x, st.z) - 0.25) gore.washes(undefined, 0.35);
  }
  // At the barber's door. life: the street (street/street.js). Returns [{ d, label, act }].
  hands(life, st) {
    const { g } = this,
      { street, city } = life,
      b = street.barber.who,
      l = [];
    if (!b || !life.today || b.ill > 0 || b.held || street.s.u < 0.17 || street.s.u > 0.8) return l;
    const h = street.of(b),
      [x, z] = street.front(h, 1.4, 1.2),
      d = Math.hypot(city.at.x + x - st.x, city.at.z + z - st.z);
    if (d > 2.6) return l;
    const { gore } = city.people,
      price = st.hp < 0.45 ? 3 : 1,
      bloody = gore.mine && gore.sum(gore.mine)[0] > 0.12;
    if ((st.hp < 0.95 || g.sores.open) && st.bag.coin >= price)
      l.push({ d: d * 0.6, label: `Have your wounds sewn up, ${price === 1 ? '1 coin' : `${price} coins`}`, act: () => {
        st.bag.coin -= price;
        h.coin += price * 4;
        st.hp = Math.min(1, st.hp + 0.45 + 0.6 * street.barber.skill);
        gore.washes();
        gore.closes(undefined);
        g.sores.tended(street.barber.skill);
        city.g.hint(street.barber.skill > 0.65 ? `${b.name} has done this before. You can tell by how little they look at it.` : `${b.name} threads the needle at the third attempt. It holds.`, 6);
      } }); // prettier-ignore
    else if (bloody)
      l.push({ d: d * 0.7, label: 'Wash the blood off in the basin', act: () => {
        gore.washes();
        city.g.hint(`${b.name} pours the water into the gutter and does not ask.`, 5);
      } }); // prettier-ignore
    return l;
  }
}

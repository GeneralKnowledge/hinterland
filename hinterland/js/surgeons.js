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

const HOME = 0.3, // how well somebody in the family binds it
  SENT = 0.6, // how well somebody does it who had to come a long way
  FEE = 2, // coins, for that
  LAME = 0.6;

export class Surgeons {
  constructor(g) {
    this.g = g;
    this.wounds = new Wounds();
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
    for (const c of g.cities ?? [])
      give(c.people?.wounds, p => {
        if (p.home !== 'city') return null;
        const m = c.folk[p.id - 1];
        // those at court have a physician of their own, and a chapter of their own to die in (base/court.js)
        return (m && m.p === p && !(m.i in COURT) && !m.role) || p.street ? c.mind(p) : null;
      });
    give(g.farms?.people?.wounds, p => (p.at?.who ? 'farm:' + p.id : null));
    give(g.edge?.loners?.people?.wounds, p => (p.of ? null : p.seat ? 'alone:' + p.seat : null));
  }
  // For the street of one city, by the numbers people have there (street/barber.js).
  street(name) {
    const id = i => `${name}:${BODY + i}`;
    return {
      ails: i => this.ails(id(i)),
      tends: (i, skill) => this.tends(id(i), skill),
      hurts: (i, key, deep, how) => {
        this.wounds.day = this.g.date();
        this.wounds.add({ id: id(i) }, key, deep, how);
      },
    };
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
  tends(id, skill) {
    const { trade, wounds } = this,
      did = this.book.of[id] ? wounds.tends(id, skill) : [];
    for (const d of did)
      if (d.off) trade.lives.maimed(id, { what: d.off.what, side: d.off.side, how: 'the barber', place: String(id).split(':')[0] }); // prettier-ignore
    return did;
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
      if (!h?.needs || h.hope > 0.85) continue;
      const who = trade.residents.person(id);
      if (!who)
        this.tends(id, SENT); // the city's own men: the guard has somebody for that
      else if (who.coin >= FEE) {
        who.coin -= FEE;
        this.tends(id, SENT);
      }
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
      const m = c.folk[n - 1];
      if (!m || m.p.dead) return;
      m.p.dead = true;
      c.dead[n - 1] = c.now;
    } else if (trade.residents.person(id)) trade.residents.goes(id, 'dead');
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
    const { street, city } = life,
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
    if (st.hp < 0.95 && st.bag.coin >= price)
      l.push({ d: d * 0.6, label: `Have your wounds sewn up, ${price === 1 ? '1 coin' : `${price} coins`}`, act: () => {
        st.bag.coin -= price;
        h.coin += price * 4;
        st.hp = Math.min(1, st.hp + 0.45 + 0.6 * street.barber.skill);
        gore.washes();
        gore.closes(undefined);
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

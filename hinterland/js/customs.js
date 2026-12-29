// What villagers do besides their work, some on one day and some on another: they brew, mend a roof, and send the children out with the geese. base/world.js knows nothing of
// it: nothing here changes what a village has or who lives there. Who does what follows from the village, the date and who is at home that day, so nothing is kept.
//   a custom: plan(v, date, free) says who does what: [[person, from, to, what]], from and to as parts of the day, `what` as 'there' in base/people.js has it
//             things(v, day): [{ id, sig, make }] what stands about for it now; make() gives { at, b, reach } to draw
//             hands(v, st, day): what the traveller can do with it
// v: a village, see `of`. Whoever is spoken for by one custom is not free for the next, unless that one `shares`: then plan() also gets clear(person, from, to), whether they have
// nothing on between those hours.
import { houseOf } from 'base/people.js';
import { TOUCH } from 'base/stage.js';
import { hash } from 'base/random.js';
import { sample } from './map.js';
import { Brewing } from './customs/brewing.js';
import { Thatching } from './customs/thatching.js';
import { Hivework } from './customs/hives.js';
import { Children } from './customs/children.js';
import { Water } from './customs/water.js';
import { Meals } from './customs/meals.js';
import { Strangers } from './customs/strangers.js';

const NEAR = TOUCH ? 170 : 230;
export class Customs {
  constructor(g, homes, villages, how) {
    Object.assign(this, { g, homes, villages, known: new Map(), up: new Map(), looking: 0 });
    const brewing = new Brewing(g);
    this.children = new Children(g, how);
    this.strangers = new Strangers(g);
    this.all = [
      brewing,
      new Thatching(g, (v, date) => brewing.at(v, date)),
      this.children,
      new Hivework(g), // on a few mornings in the year, and nobody else knows how
      new Water(g),
      this.strangers, // whoever has come by on the road, and those who go to look
      new Meals(g, (v, date) => brewing.at(v, date)), // last: they eat when nothing else is on
    ];
  }
  // A village as these see it. n: how many of its houses stand; to(p, x, z): from the front of a house (base/homes.js) into the world.
  static of(h) {
    const v = {
      h,
      K: Math.round(Math.abs(h.x) * 3 + Math.abs(h.z)),
      get q() {
        return h.world.s.places[h.id];
      },
      get n() {
        return v.q.folk && h.sort !== 'old' && h.sort !== 'machine'
          ? Math.min(v.q.houses, h.plots.length)
          : 0;
      },
      to(p, x, z) {
        const c = Math.cos(p.yaw),
          s = Math.sin(p.yaw);
        return [h.x + p.x + x * c + z * s, h.z + p.z - x * s + z * c];
      },
      ground: (x, z) => sample(x, z),
      luck: (...a) => hash(v.K, ...a),
      home: p => houseOf(p, v.n),
      age: p => h.world.age(p),
      days: new Map(),
    };
    return v;
  }
  of(h) {
    let v = this.known.get(h.id);
    if (v?.h !== h) {
      this.known.set(h.id, (v = Customs.of(h)));
      h.world.custom ??= (p, day) => this.who(p, day);
    }
    return v;
  }
  // Ale in the house that has brewed, for those whose books are kept (js/village.js): cups, on a date. house: which household lives in which house.
  ale(place, house, date) {
    const h = this.villages().find(q => q.id === place),
      l = {};
    if (!h) return l;
    const { i, cups } = this.all[0].store(this.of(h), date) ?? {};
    for (const k in house) l[k] = house[k] === i ? cups : 0;
    return l;
  }
  // What somebody is at besides their work, if anything.
  who(p, day) {
    const v = this.known.get(p.home);
    if (!v || v.h.world.s.people[p.id] !== p) return null;
    const t = day - Math.floor(day);
    for (const [from, to, what] of this.day(v, Math.floor(day)).get(p.id) ?? [])
      if (t >= from && t < to) return what;
    return null;
  }
  day(v, date) {
    let all = v.days.get(date);
    if (all) return all;
    if (v.days.size > 2) v.days.clear();
    v.days.set(date, (all = new Map()));
    if (!v.n) return all;
    const free = v.h.world.at(v.h.id).filter(p => !p.away && p.health > 0.6);
    for (const c of this.all)
      for (const [p, ...what] of c.plan(
        v,
        date,
        c.shares ? free : free.filter(q => !all.has(q.id)),
        (q, from, to) => (all.get(q.id) ?? []).every(([a, b]) => to <= a || from >= b),
      )) {
        if (!all.has(p.id)) all.set(p.id, []);
        all.get(p.id).push(what);
      }
    return all;
  }
  tend(eye, day, all) {
    if ((this.looking -= 1) > 0 && !all) return;
    this.looking = 20;
    const want = new Set();
    this.near = [];
    for (const h of this.villages()) {
      if (Math.hypot(h.x - eye.x, h.z - eye.z) > NEAR + (this.known.has(h.id) ? 30 : 0)) continue;
      const v = this.of(h);
      this.near.push(v);
      if (!v.n) continue;
      for (const c of this.all)
        for (const { id, sig, make } of c.things(v, day)) {
          want.add(id);
          if (this.up.get(id) === sig) continue;
          this.up.set(id, sig);
          const { at, b, reach } = make();
          this.homes.thing(id, at, b, { reach });
        }
    }
    for (const id of this.up.keys())
      if (!want.has(id)) {
        this.homes.drop(id);
        this.up.delete(id);
      }
  }
  // Every moment: what moves by itself along with somebody.
  update(day, eye) {
    this.children.update(this.near ?? [], day, eye);
  }
  // Where somebody has taken an animal of that village at that hour, t, for the yards (js/keeping.js); nothing if it is where it always is.
  led(h, o, t) {
    const v = this.known.get(h.id);
    return v?.h === h && v.n ? this.children.led(v, o, Math.floor(this.g.date()) + t) : null;
  }
  hands(st, day) {
    return (this.near ?? []).flatMap(v => (Math.hypot(v.h.x - st.x, v.h.z - st.z) < 60 ? this.all.flatMap(c => c.hands(v, st, day)) : [])); // prettier-ignore
  }
}

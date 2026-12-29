// What is to be seen of a search from door to door (search.js, where all of it is worked out beforehand): the people, the doors that stand open after it, and what
// has been thrown into the street. Only where somebody can see it: far off a search is its list of events and nothing else.
//   const s = new Sweep({ search, homes, up })     homes: what draws houses (base/homes.js); up(x, z): the ground
//   s.show((id, o) => ..., t)                      everybody who takes part, t seconds after the order, as base/people.js wants them
//   s.update(dt, t) s.clear()
import { Doors } from 'base/doors.js';
import { Mason } from 'base/blocks.js';
import { WOOD } from 'base/stuff.js';
import { GEAR, WEAR } from 'base/crowd.js';
import { put, rag, sack, basket, stool, barrel } from 'base/goods.js';
import { lying } from './search.js';
import { hash } from 'base/random.js';

const { sin, cos, atan2, PI } = Math,
  OUT = 0.66, // from where one stands before a door to the door
  // what the men say, those whose house it is, and those who were hurt
  SAYS = [
    [
      'Stand over there. Hands where I can see them.',
      'We were told to look, so we look.',
      'It is always the wrong house.',
      'Whoever knows something had better say so.',
    ],
    [
      'We have nobody here. Look, then!',
      'That was my mother’s chest.',
      'Who sent you? What did they say about us?',
      'They never even wiped their feet.',
    ],
    ['I only asked them what they wanted.', 'Leave me be.'],
  ],
  MEN = { exact: true, march: true, doing: 'march', party: { id: 'search', kind: 'march' } };
export class Sweep {
  constructor({ search, homes, up, sound }) {
    Object.assign(this, { search, homes, up, drawn: new Set() });
    this.doors = new Doors(homes, { sound });
    this.men = new Set(search.men);
    for (const h of search.homes) {
      const x = h.x - h.ox * OUT,
        z = h.z - h.oz * OUT,
        yaw = atan2(h.ox, h.oz),
        y = up(h.x, h.z) + 0.02,
        b = new Mason(0.4);
      // it is dark in there
      b.block(0, 0, 0, 1, 1.98, 0.04, { mat: 10 + 15, solid: false });
      this.#thing(`hole ${h.id}`, { x, y, z, yaw }, b);
      this.doors.set(`search ${h.id}`, { x: x + h.ox * 0.06, y, z: z + h.oz * 0.06, yaw, wide: 1.06, high: 2.02, way: hash(h.id, 1, 2291) < 0.5 ? -1 : 1 }); // prettier-ignore
    }
  }
  #thing(id, d, b) {
    id = `search ${id}`;
    this.drawn.add(id);
    this.homes.thing(id, d, b, {});
  }
  update(dt, t) {
    const { search } = this;
    if (t < (this.t ?? 0)) this.#tidy();
    this.t = t;
    for (const d of search.doors(t)) this.doors.open(`search ${d.house}`, d.open ? 0.8 : 0);
    this.doors.update(dt);
    for (const o of search.heaps(t)) if (!this.drawn.has(`search heap ${o.house}`)) this.#heap(o);
  }
  // A chest on its side, and what was in it.
  #heap({ house, x, z, k }) {
    const b = new Mason(0.6),
      h = i => hash(house, i, 2292),
      s = { mat: WOOD, solid: false };
    put(b, 0, 0, 0, 0.6 * h(1)).block(0, 0, 0, 0.78, 0.44, 0.42, s);
    put(b, 0.1, 0, 0.42, 0.4 + h(2)).block(0, 0, 0, 0.78, 0.05, 0.44, { ...s, pitch: 0.2 });
    for (let i = 0; i < 6; i++) {
      const a = 2.4 * i + 6 * h(3),
        r = 0.45 + 0.75 * h(4 + i);
      put(b, cos(a) * r, 0, sin(a) * r, 6 * h(10 + i)).block(0, 0, 0, 0.3 + 0.35 * h(20 + i), 0.05 + 0.05 * h(30 + i), 0.24 + 0.2 * h(40 + i), rag((h(50 + i) * 15) | 0)); // prettier-ignore
    }
    [sack, basket, stool, barrel][(k * 4) | 0](put(b, 0.95 * sin(6 * k), 0, 0.95 * cos(6 * k), 5 * k), false);
    this.#thing(`heap ${house}`, { x, y: this.up(x, z), z, yaw: PI * 2 * h(60) }, b);
  }
  show(f, t) {
    this.search.each(
      t,
      (id, { spear, basket, falls, killed, rises, rough, since, act, plays, name, mirror, then, ...o }) => {
        const man = this.men.has(id),
          n = Math.round(t - since); // the same for as long as it goes on
        Object.assign(o, { y: this.up(o.x, o.z), act, exact: true, doing: 'city', says: SAYS[man ? 0 : rises || o.lame ? 2 : 1][id % (rises || o.lame ? 2 : 4)], gear: spear ? GEAR.spear : basket ? GEAR.basket : GEAR.none }); // prettier-ignore
        if (man) {
          Object.assign(o, MEN, { worn: WEAR.helmet });
          if (!basket && !act) o.gear = GEAR.spear;
        }
        if (plays) o.plays = { name: plays, t: since, n };
        if (falls)
          Object.assign(o, lying({ ...o, name, mirror, then }, since).actor.look, { killed, act: undefined });
        if (rises) {
          const { actor } = lying({ ...o, name, mirror, then }, 60);
          actor.now('getsup');
          actor.t = since;
          Object.assign(o, actor.update(0).look);
        }
        // brought out by the arm
        if (rough && since < 1.2) o.plays = { name: 'stumbles', t: since, n };
        if (o.plays) Object.assign(o.plays, { n: `${n} ${o.plays.name}`, body: id });
        f(id, o);
      },
    );
  }
  #tidy() {
    for (const id of this.drawn)
      if (id.startsWith('search heap')) (this.homes.drop(id), this.drawn.delete(id));
  }
  clear() {
    for (const id of this.drawn) this.homes.drop(id);
    this.drawn.clear();
    for (const h of this.search.homes) this.doors.drop(`search ${h.id}`);
  }
}

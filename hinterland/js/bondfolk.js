// What one sees of it in a city that some of its people belong to the great houses (base/bound.js). They wear what is given out there: cloth as it was shorn, with the
// forearms in the colour of their house. At noon they get their bread at its door, all of them at once, and eat it where they stand; they carry and sweep where
// others stand about, and do not sit before their door in the evening. Where nearly everybody is like that, the few who are not look it. Nothing is kept here: who belongs to
// whom is asked of the court every midnight, and the doors of the great houses are the best ones that the city has.
import { creed, hue, way } from 'base/bonds.js';
import { hash } from 'base/random.js';

const { hypot, floor, min } = Math,
  NOON = [0.26, 0.37],
  LATE = [0.52, 0.68],
  DUSK = [0.58, 0.64], // as long as somebody keeps to one thing (SLOT in city.js), so that at the end of it all of them are there
  STILL = 0.05, // of a day, at noon: until the first piece lies on the step
  LONG = 8, // metres along the street to either side of a door where they stand and eat
  DEEP = 4.5;

export class Bondfolk {
  constructor(city) {
    this.city = city;
    this.of = new Map(); // number of a place → the house they belong to
    this.doors = null;
  }
  get bound() {
    return this.city.thousand.bonds;
  }
  // Every midnight, and when somebody has come to live somewhere else.
  looks() {
    const { city, of } = this,
      B = this.bound,
      T = city.thousand;
    of.clear();
    if (!B || !T.s.hold) return;
    const { strict } = B,
      ids = Object.keys(B.court.c.houses);
    let n = 0;
    this.hues = new Map(ids.map(id => [id, hue(id)]));
    for (const m of city.folk) {
      if (m.role) continue;
      const p = T.who(m.i),
        h = p && T.houses.house(p),
        o = h && B.of(h);
      if (o) {
        of.set(m.i, { id: o.id, name: o.name, n: n++ });
        m.p.bound = this.hues.get(o.id);
      } else if (m.p.bound !== undefined) delete m.p.bound;
      // those who are their own masters can have it made, and see to it that one knows
      const own = strict && !o && h && h.k !== 'street' && h.k !== 'orphans' && m.job !== 'guard';
      if (own !== !!m.own) {
        m.own = own;
        if (own) m.p.rank = 0.72 + 0.2 * hash(m.i, 3, 2801);
        else delete m.p.rank;
      }
    }
    this.#doors(ids);
  }
  // The best houses there are, not two in the same street; each stays with whoever has it as long as both are there.
  #doors(ids) {
    const { city } = this;
    if (this.doors?.of === city.doors && ids.every(id => this.doors.at.has(id))) return;
    const S = city.site.place('seat'),
      good = d => (d.means ?? 0.5) + 0.012 * min(60, d.size ?? 20) - 0.004 * hypot(d.x - S.x, d.z - S.z),
      // and on a street where a cart can stop
      wide = d => min(4, city.site.net.stroll(...city.site.from(d, 0, 1.5), 0, () => 0.5)?.half ?? 1),
      best = (city.doors ?? []).filter(d => !d.aloft && !d.up && !d.via).sort((a, b) => good(b) - good(a) || a.i - b.i).slice(0, 90), // prettier-ignore
      v = new Map(best.map(d => [d, good(d) + 0.25 * wide(d)])),
      l = best.sort((a, b) => v.get(b) - v.get(a) || a.i - b.i),
      at = new Map();
    for (const id of ids) {
      const d = l.find(d => [...at.values()].every(o => hypot(o.x - d.x, o.z - d.z) > 24)) ?? l[0];
      if (d) at.set(id, d);
    }
    this.doors = { of: city.doors, at };
  }
  // The door of a great house: { x, z, yaw } in the city, or null.
  door(id) {
    return this.doors?.at.get(id) ?? null;
  }
  // Where somebody of them is in a stretch of the day, as spot() of the city has it, or null: as everybody else.
  spot(m, k, part, make) {
    const o = this.of.get(m.i),
      d = o && this.door(o.id);
    if (!d || !(m.job === 'townsman' || m.job === 'carrier' || m.job === 'maker')) return null;
    const { city } = this,
      h = n => hash(m.i, floor(k), 2802 + n),
      // u to the side of the door, v out into the street
      by = (u, v) => city.beside(...city.site.from(d, u, v));
    if (part > NOON[0] && part < NOON[1] && hash(m.i, 1, 2801) < 0.6) {
      // where there is room before it, and not where the next house is
      let x, z;
      for (let i = 0; i < 8; i++) {
        [x, z] = city.site.from(d, LONG * (2 * h(10 + i) - 1) * h(20 + i), 1.1 + DEEP * h(30 + i));
        if (!city.quarter.over(x, z)) break;
        if (i === 7) [x, z] = city.beside(x, z);
      }
      // all of them turn to the door until the first piece lies on the step, where they are breadfolk (base/bonds.js)
      if (part < NOON[0] + STILL && way(this.bound.s.word).rite === 'step') return make(x, z, 'bowed', { yaw: d.yaw }); // prettier-ignore
      return make(x, z, h(3) < 0.7 ? 'munch' : 'idle-listening', { yaw: h(3) < 0.7 ? 6.28 * h(4) : d.yaw });
    }
    // and the bound stand there together in the evening, while somebody ties a knot for the year that is over
    if (
      part > DUSK[0] &&
      part < DUSK[1] &&
      way(this.bound.s.word).rite === 'knot' &&
      hash(m.i, 2, 2801) < 0.5
    ) {
      const [x, z] = by(LONG * (2 * h(41) - 1) * h(42), 1.1 + DEEP * h(43));
      return make(x, z, 'bowed', { yaw: d.yaw });
    }
    if (m.job !== 'townsman') return null;
    if (part > 0.03 && part < LATE[1] && h(5) < (part > LATE[0] ? 0.5 : 0.62)) {
      const on = (floor(k) + m.i) % 4;
      if (on === 3) {
        const [x, z] = by((h(6) - 0.5) * 9, 1.2 + 1.6 * h(7));
        return make(x, z, 'sweep', { yaw: 6.28 * h(8) });
      }
      // from the granary or the market to the house, and back for more
      if (on & 1) {
        const [x, z] = by((h(6) - 0.5) * 3, 1);
        return make(x, z, 'interact', { brings: ['sack', 'armful', 'hamper'][m.i % 3], yaw: d.yaw });
      }
      const g = city.site.place(on ? 'market' : 'granary'),
        [x, z] = city.site.from(g, (h(6) - 0.5) * 4, g.deep / 2 + 0.6);
      return make(x, z, 'interact', { yaw: g.yaw });
    }
    return null;
  }
  // Whoever of that house one has spoken to last, if they still belong there: { id, name, n: how many live with them, price }; for who wants to buy them free (court.js)
  asked(house) {
    const B = this.bound,
      o = this.met,
      p = o?.house === house && B?.lord(o.id)?.id === house && this.city.thousand.ref(o.id),
      h = p && this.city.thousand.houses.house(p);
    return h ? { ...o, n: h.f.length, price: B.price(h), alone: B.alone(o.id) } : null;
  }
  // What they say about it, and what the others say about them. n: how manieth time they are spoken to.
  says(m, n) {
    const B = this.bound;
    if (!B || m.role || m.job === 'child') return null;
    const one = l => l[floor(hash(m.i, n, 2803) * l.length)],
      o = this.of.get(m.i),
      { s, strict } = B,
      they = s.word;
    if (o) {
      if (n % 4 === 3) return null;
      this.met = { id: this.city.thousand.mind(m.i), name: m.p.name, house: o.id };
      if (m.job === 'guard')
        return one([
          `I belong to the house of ${o.name}, and the spear belongs to the city. I have asked which of them decides.`,
          'They keep an eye on us by having us keep an eye on them.',
          'If it ever comes to it, my mother will be standing at the front. She always stands at the front.',
          'I get the bread and the boots. The boots are more than the others get.',
        ]);
      // first what they believe, which most of them do
      if (n % 2 === 0) return creed(s.word, s.faith ?? 0.2, hash(m.i, 4, 2803), hash(m.i, n, 2804));
      const h = B.court.c.houses[o.id],
        born = ['born', 'wed'].includes(this.#house(m).hands?.[1]);
      return one([
        `I belong to the house of ${o.name}. You can see it by the arms.`,
        'There is bread at noon. You have to be there at noon.',
        s.care > 0.6
          ? 'They are not bad people. They know most of our names.'
          : s.care < 0.4
            ? 'The bread was thinner again today. Nobody said so.'
            : 'I have a roof and I have bread. I am told that this is what coin is for.',
        born
          ? 'My mother was with them, and hers. I have been in every room of that house, and sat down in none.'
          : 'It was only to be until harvest. I do not remember which harvest.',
        s.law
          ? 'They cried it in the market, that it is for good. I was carrying something at the time.'
          : `${B.price(this.#house(m))} in coin, and I could go. I have never held more than three.`,
        h && h.coin > 200 ? `They have bought another farm, with the people on it. So now there are more of us.` : 'I am not to stand about.', // prettier-ignore
        s.sour > 0.4
          ? 'Not here. Come by the wall when it is dark. No, do not come.'
          : 'I go where the sack goes.',
      ]);
    }
    if (!strict || n % 2) return !strict && B.share > 0.15 && n % 4 === 1 ? `My neighbour has gone to one of the great houses. With the children. There is a light there at night, and it is not theirs.` : null; // prettier-ignore
    if (m.job === 'guard')
      return one([
        'If somebody with coloured arms comes to this gate after dark, I am to ask. So I ask.',
        'We are not here for who comes in. Most of them want to go out.',
        'My sister has the arms. I do not work on the days when she carries past here.',
      ]);
    return one([
      `I keep the books for one of the houses. Somebody has to be able to count ${they}.`,
      `${they[0].toUpperCase() + they.slice(1)}? They have everything they need. I have to buy my own shoes.`,
      'You carry that yourself? One does not see that here.',
      'I am my own master. I have a paper that says so, and I keep it on me.',
      s.sour > 0.4 ? 'They used to talk when I came by. Now they stop.' : 'It is very quiet here in the evenings. People remark on it.',
    ]); // prettier-ignore
  }
  #house(m) {
    const T = this.city.thousand,
      p = T.who(m.i);
    return (p && T.houses.house(p)) || { f: [p] };
  }
}

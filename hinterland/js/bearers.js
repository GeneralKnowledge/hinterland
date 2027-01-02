// Water for a city. It has to be carried in every day, from the wells outside the gates and inside them, from the brook where there is one, and from the
// fountain on the market. Some of the carriers live by it: as soon as it is light, and again before the evening, they go with a yoke from their water
// to the same few houses that can pay for it, up in the better streets and at the back of the palace. Everybody else sends somebody of their own with a
// pail, and so the wells are where one hears things. cityday.js moves them.
import { drought, dry } from 'base/climate.js';
import { dug as sunk } from 'base/wells.js';
import { hash } from 'base/random.js';
import { KEEPER } from 'base/pigeons.js';

const { hypot, floor, min, max, sin, cos, atan2, PI } = Math,
  MANY = 38, // live by it, in each city
  FETCH = 74, // others who are sent for some, each morning
  MORNING = [-0.03, 0.21],
  EVENING = [0.42, 0.6],
  FULL = 1.05, // metres a second with two full pails
  EMPTY = 1.35,
  SAYS = {
    bearer: [
      'Up there they wash their steps with it. I have carried it up, and I have seen it run down again.',
      'Two pails, six houses, and then again. By noon my shoulders belong to somebody else.',
      'Do not make me stop. It is easy as long as one does not stop.',
      'They pay by the pail. They look into the pail first, every time, after eleven years.',
      'Never carry them full to the rim. You arrive with the same, and with dry shoes.',
      'My father had this yoke. You can see where his neck was.',
    ],
    fountain: ['It comes under the ground, from somewhere. Those who laid the pipe have been dead so long that nobody can be asked.', 'There is a turn, and everybody knows it, and every morning somebody does not.'], // prettier-ignore
    out: ['From outside the gate. It is further, and it is sweeter, and they can taste it. Or they say so.', 'The guards let me through without looking up. I am a pair of pails to them.'], // prettier-ignore
    brook: [
      'You go upstream of the tanner. If you remember one thing about this city, remember that.',
      'It is the same brook as below the bridge. I do not tell them that.',
    ],
    well: ['The rope has been knotted three times. Do not look down while you pull.', 'The house next to it says that it is theirs. The house next to it says that every year.'], // prettier-ignore
    fetch: [
      'I was sent for water. I am still being sent for water, if anybody asks.',
      'You hear more here in a morning than on the market in a week.',
      'One pail for the pot, one for the washing. Guess which one they spill.',
      'Those with the yokes go first. Nobody has ever said why.',
    ],
    dry: ['It stands so low that you hear the pail for a long time before it lands.', 'In a dry year they pay double and thank you. In a wet one they do not know your name.'], // prettier-ignore
  };

export class Bearers {
  constructor(city) {
    this.city = city;
    this.day = null;
  }
  // Where there is water, from the city's middle: [{ kind, x, z: the middle of it, at: [[x, z] ...] where one stands to draw, via }].
  sources() {
    const { city } = this,
      { site } = city,
      l = [],
      F = city.stand?.find(o => o.what === 'fountain');
    if (F)
      l.push({
        kind: 'fountain',
        x: F.x,
        z: F.z,
        at: Array.from({ length: 11 }, (_, i) => {
          const a = (i / 11) * 2 * PI + 0.3 * hash(i, 4, 2701),
            r = 2.55 + 0.35 * hash(i, 5, 2701);
          return [F.x + r * cos(a), F.z + r * sin(a)];
        }),
      });
    for (const g of site.fill.gaps) {
      if (city.quarter.fabric && !city.quarter.fabric.still(g)) continue;
      if (g.kind === 'well') {
        const w = -(sunk(1, { folk: 16 }).wide + 0.4);
        l.push({ kind: 'well', x: g.x, z: g.z, at: [[0, w], [-1, w - 0.5], [1.05, w - 0.6]].map(([u, v]) => site.from(g, -u, -v)) }); // prettier-ignore
      }
      if (g.kind === 'landing') {
        const [x, z] = site.brook.pts.reduce((a, b) => (hypot(b[0] - g.x, b[1] - g.z) < hypot(a[0] - g.x, a[1] - g.z) ? b : a)); // prettier-ignore
        l.push({ kind: 'brook', x, z, at: [site.from(g, -g.wide / 4, 0), site.from(g, g.wide / 4, 0.3)] });
      }
    }
    // before the gates, where the wagons stand: through whichever gate is nearest
    const out = city.g.edge?.outside?.towns.get(city.name)?.things ?? [],
      dug = out.some(o => o.kind === 'well') ? 'well' : 'wash'; // before anybody has dug one, where the washing is done
    for (const o of out)
      if (o.kind === dug) {
        const gate = site.gates.reduce((a, b) => (hypot(b.x - o.x, b.z - o.z) < hypot(a.x - o.x, a.z - o.z) ? b : a)), // prettier-ignore
          i = site.gates.indexOf(gate),
          via = [gate.at(-14), gate.at(10), gate.at(24)];
        l.push({ kind: 'out', x: o.x, z: o.z, gate: i, via, at: [0, 1, 2, 3].map(j => [o.x + 1.6 * sin(o.yaw + PI + (j - 1.5) * 0.8), o.z + 1.6 * cos(o.yaw + PI + (j - 1.5) * 0.8)]) }); // prettier-ignore
      }
    return l;
  }
  // Whose house gets it carried up: the dearest doors, and the back of the palace.
  customers() {
    const { site } = this.city,
      S = site.place('seat'),
      doors = this.city.doors
        .filter(d => !d.aloft && (d.means ?? 0) > 0)
        .sort((a, b) => b.means - a.means || a.i - b.i),
      [x, z] = site.from(S, -S.wide * 0.32, S.deep / 2 + 1.1);
    return [
      ...doors.slice(0, max(20, floor(doors.length * 0.22))),
      { x, z, yaw: S.yaw, means: 1.3, i: 0, seat: true },
    ];
  }
  // Whose turn it is where, once a day.
  #plan(D) {
    if (this.day === D && this.doors === this.city.doors) return;
    Object.assign(this, { day: D, doors: this.city.doors, who: new Map() });
    const { city } = this,
      { folk } = city,
      all = this.sources().filter(s => s.gate === undefined || !(city.gates[s.gate]?.want > 0.5)),
      rich = this.customers();
    this.water = all;
    if (!all.length || !rich.length) return;
    const many = { fountain: 11, out: 9, well: 4, brook: 3 },
      seats = [];
    // one after the other, so that no place has them all
    for (let n = 0; n < 11; n++) for (const s of all) if (n < many[s.kind]) seats.push([s, n]);
    // the way from outside is long, and so more of them live by that one
    seats.sort((a, b) => a[1] / (a[0].kind === 'out' ? 4 : 1) - b[1] / (b[0].kind === 'out' ? 4 : 1));
    const free = new Set(folk.filter(m => m.job === 'carrier' && !m.moved && !m.role));
    for (const [s, n] of seats.slice(0, MANY)) {
      // whoever lives nearest to it has always gone there
      const m = [...free].reduce((a, b) => (a && this.#far(a.home, s) <= this.#far(b.home, s) ? a : b), null);
      if (!m) break;
      free.delete(m);
      const q = k => hash(m.i, k, 2702),
        // not to those who live beside it: they can go themselves
        near = rich
          .map(d => [d, 45 * d.means - Math.abs(this.#far(d, s) - 48) + 40 * hash(m.i, d.i, 2703)])
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3 + floor(3 * q(1)))
          .map(([d]) => d);
      this.who.set(m.i, { as: 'bearer', s, n, near });
    }
    let i = 0;
    for (const m of folk) {
      if (!(m.job === 'child' ? m.i % 3 === 0 : m.i >= 640 && m.i < 672) || m.moved || m.role || m.i === KEEPER || this.who.has(m.i)) continue; // prettier-ignore
      if (++i > FETCH) break;
      const s = all.filter(s => s.kind !== 'out').reduce((a, b) => (this.#far(m.home, b) < this.#far(m.home, a) ? b : a), all[0]); // prettier-ignore
      this.who.set(m.i, { as: 'fetch', s, n: floor(hash(m.i, D, 2704) * 11) });
    }
  }
  #far(d, s) {
    return hypot(d.x - s.x, d.z - s.z);
  }
  has(m, D) {
    if (m.job !== 'carrier' && m.job !== 'child' && !(m.i >= 640 && m.i < 672)) return null;
    if (this.city.thousand?.astray?.at(m.i)) return null; // who has no door carries nobody's water
    this.#plan(D);
    const o = this.who.get(m.i);
    if (!o) return null;
    const q = k => hash(m.i, k + 10 * (D % 97), 2705);
    if (o.as === 'fetch') {
      // children go in the morning, and do something else afterwards (urchins.js)
      const from = m.job === 'child' ? 0.1 * q(1) : hash(m.i, 9, 2705) < 0.6 ? 0.17 * q(1) : 0.47 + 0.06 * q(1); // prettier-ignore
      return [{ from, till: from + 0.13, next: n => this.#fetch(o, n, q), o }];
    }
    const lazy = 0.03 * hash(m.i, 3, 2705);
    return [MORNING, EVENING].map(([a, b]) => ({ from: a + lazy, till: b + lazy, next: (n, t) => this.#carry(o, n, q, t), o })); // prettier-ignore
  }
  // How long it takes to fill them: longer when it has not rained for weeks.
  #fill(q) {
    const { g } = this.city,
      day = this.day;
    return (7 + 5 * q) * (drought(day, g.st.seed) ? 2.2 : dry(day, g.st.seed) ? 1.4 : 1);
  }
  #draw(o, q, carry) {
    const { s, n } = o,
      [x, z] = s.at[n % s.at.length];
    return { x, z, via: s.via, look: [s.x, s.z], act: { fountain: 'scoop', brook: 'dip' }[s.kind] ?? 'draw', stay: this.#fill(q), carry, back: carry }; // prettier-ignore
  }
  #carry(o, n, q) {
    if (n % 2 === 0) return { ...this.#draw(o, q(n), 'yoke'), pace: EMPTY };
    const d = o.near[(n >> 1) % o.near.length],
      p = d.via?.[0] ?? d.by ?? [d.x + 0.7 * sin(d.yaw), d.z + 0.7 * cos(d.yaw)];
    return { x: p[0], z: p[1], look: [d.x, d.z], act: 'pour', stay: 9 + 5 * q(n), carry: 'yoke', back: 'yoke', pace: FULL }; // prettier-ignore
  }
  // Out with an empty pail, a word with whoever stands there, and home with a full one.
  #fetch(o, n, q) {
    const { s } = o,
      two = q(5) < 0.4 ? 'buckets' : 'bucket',
      a = 6.28 * q(6),
      r = s.kind === 'fountain' ? 4.2 : 3;
    if (n === 0) return { ...this.#draw(o, q(7), two), pace: EMPTY };
    if (n > 1 || q(8) < 0.35 || s.kind === 'brook') return null;
    const [x, z] =
      s.kind === 'fountain' ? [s.x + r * cos(a), s.z + r * sin(a)] : s.at[(o.n + 1) % s.at.length];
    return { x, z, look: s.at[o.n % s.at.length], act: two, stay: 15 + 40 * q(9), carry: two, back: two };
  }
  says(m, n, { o }) {
    const { g } = this.city,
      any = l => l[floor(hash(m.i, n + (this.day % 97), 2706) * l.length)];
    if (n % 3 === 2 && (drought(this.day, g.st.seed) || dry(this.day, g.st.seed))) return any(SAYS.dry);
    return any(n % 2 ? SAYS[o.s.kind] : SAYS[o.as]);
  }
  hands(st, l) {
    const { city } = this,
      { g } = city,
      full = !(st.kit.skin >= 0 && st.kit.skin < 5);
    if (full && st.hp >= 1) return;
    for (const s of this.water ?? []) {
      const d = min(
        ...[[s.x, s.z], ...s.at].map(([x, z]) => hypot(city.at.x + x - st.x, city.at.z + z - st.z)),
      );
      if (d > 1.8 || s.kind === 'brook') continue;
      const cold = () => g.hint(s.kind === 'fountain' ? 'It tastes of stone, and of the hand before yours.' : 'Cold enough to hurt your teeth.', 4); // prettier-ignore
      l.push(
        full
          ? { d, label: `Drink from the ${s.kind === 'fountain' ? 'fountain' : 'well'}`, act: () => ((st.hp = min(1, st.hp + 0.12)), cold()) } // prettier-ignore
          : { d, label: 'Fill your waterskin', act: () => ((st.kit.skin = 5), cold()) },
      );
    }
  }
}

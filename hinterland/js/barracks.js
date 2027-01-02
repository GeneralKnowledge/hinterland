// When the guards of a city are relieved: each of the hundred and four has a quarter of the day to themselves, a different one every day, and at no gate more than every fourth is
// away at a time. Those who have not married live in the watch houses (lodgings.js): there they eat out of the common pot before the door, throw dice with whoever lives there too and has the
// same hours, and grumble when there has been no pay. The others go home, where somebody has kept something for them. Then they see to the spear, and sleep. Who is on the wall with a bow stays
// there, and nobody goes when the city is at war with itself. Nothing is kept: it follows from who they are and the date, as with everybody cityday.js moves. Whoever is called
// to arms comes from where they are (garrison.js). Guards who live on a street have their day there (street/ordinary.js).
import { DOES, says } from 'base/ordinary.js';
import { GEAR } from 'base/crowd.js';
import { hash } from 'base/random.js';

export const GUARDS = 104,
  TURNS = 4,
  LONG = 0.18;
const FIRST = -0.06, // cityday.js counts a day from a little before it is light
  NEXT = 0.235,
  WATCH = 4, // so many behind one door, and it is a watch house
  UPROAR = 0.5, // from then on nobody has an hour off
  { PI, floor, max, min, hypot, sin, cos } = Math;

// Which quarter of the day is theirs.
export const turn = (i, D) => (((i + D) % TURNS) + TURNS) % TURNS;

export class Barracks {
  constructor(city) {
    this.city = city;
  }
  // Whoever is being played has hours of their own (js/life/guard.js).
  plays(m) {
    return !!this.city.g?.life?.now?.away?.(this.city.name, m.i);
  }
  get court() {
    return this.city.trade?.courts?.[this.city.side]?.c;
  }
  has(m, D) {
    if (m.job !== 'guard' || m.i >= GUARDS || m.role || m.round || this.plays(m)) return null;
    if ((this.city.books?.uproar ?? 0) > UPROAR) return null;
    const from = FIRST + turn(m.i, D) * NEXT;
    let day = null;
    return [{ from, till: from + LONG, next: (n, o) => (day ??= this.day(m, D, from))[n] ?? (n === day.length ? this.#bed(m, o) : null) }]; // prettier-ignore
  }
  says(m, n) {
    const s = m.does?.to;
    return n === 0 && s?.task ? says(s) : null;
  }
  // Who lives behind the same door, guards only, in order; kept until the folk of the city are laid out anew.
  #house(m) {
    const { folk } = this.city,
      key = ({ x, z, h = 0 }) => `${Math.round(x)},${Math.round(z)},${Math.round(h)}`;
    if (this.of?.folk !== folk) {
      const by = new Map();
      for (const o of folk) if (o.i < GUARDS && o.job === 'guard' && o.home) by.set(key(o.home), [...(by.get(key(o.home)) ?? []), o]); // prettier-ignore
      this.of = { folk, by };
    }
    return this.of.by.get(key(m.home)) ?? [m];
  }
  // Before their own door, n: how many places along; two and two stand face to face.
  #at(m, n) {
    const { home } = m,
      yaw = home.yaw ?? 0,
      side = n & 1,
      u = (((n >> 1) % 5) - 2) * 1.9 + (side ? 0.55 : -0.55),
      v = 1.1 + 1.5 * (floor(n / 10) % 2),
      [x, z] = this.city.beside(
        home.x + u * cos(yaw) + v * sin(yaw),
        home.z - u * sin(yaw) + v * cos(yaw),
        home,
      );
    return { x, z, h: home.h, via: home.h ? home.via : undefined, yaw: yaw + (side ? PI / 2 : -PI / 2) };
  }
  // What is left of it they sleep.
  #bed(m, { left, was }) {
    const { x, z, h, via } = m.home,
      stay = left - 1.1 * hypot(was.x - x, was.z - z) - 8;
    return stay > 20 ? { x, z, h, via, in: true, act: 'in', gear: GEAR.none, stay, task: 'sleeps', why: 'post' } : null; // prettier-ignore
  }
  // The stops of their hours before that: what there is a reason for. from: when they are relieved.
  day(m, D, from = 0) {
    const { i } = m,
      q = turn(i, D),
      house = this.#house(m),
      // those of the watch house who are off now, two and two; one may be left over
      now = house.filter(o => turn(o.i, D) === q && !o.p.dead && !o.round && !o.role && !this.plays(o)),
      n = max(0, now.indexOf(m)),
      mate = now[n ^ 1],
      at = this.#at(m, n),
      r = k => hash(D, k, i, 2347),
      both = k => hash(D, k, min(i, mate?.i ?? i), 2348), // what the two of them do together
      thin = (this.city.trade?.s?.nodes?.[this.city.name]?.hunger ?? 0) > 0.6,
      l = [],
      does = (task, why, stay, more = {}) => l.push({ ...at, act: DOES[task].act ?? 'idle-subtle', gear: GEAR.none, seat: DOES[task].seat, round: DOES[task].round, stay, task, why, ...more }); // prettier-ignore
    if (house.length < WATCH)
      does('lunch', 'relieved', 50, { x: m.home.x, z: m.home.z, in: true, via: m.home.via, act: 'in' }); // prettier-ignore
    else {
      // neither of two who belong together is there alone
      does('messes', thin ? 'thin' : 'pot', 0, { stay: undefined, until: from + 0.068 + 0.01 * both(1) });
      if (mate) {
        if ((this.court?.unpaid ?? 0) > 0 && both(2) < 0.6)
          does('grumbles', 'unpaid', 40, { of: mate.p.name });
        else if (both(2) < 0.55) does('dice', 'relief', 50 + 30 * both(3), { of: mate.p.name });
      }
    }
    if ((D + i) % 6 === 0) does('oils', 'rust', 50);
    else if (r(4) < 0.3) does('mends', 'worn', 55);
    else if (r(4) < 0.55) does('rests', 'done', 50);
    return l;
  }
}

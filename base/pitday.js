// The work there is every day behind a fighting pit, and who does it: rules only. Two people have bled into the sand last night, so somebody has to take it out again; the
// water in the butt has been washed in, drunk and cooked with; the yard is as it is where seven people live; and at noon there is either something in the pot or there is not.
// Whoever sleeps there works for it. It is done whether or not anybody looks, and if the one whose turn it is does not, another one has to, and knows why.
//   WORK                 what there is, from when to when somebody is at it, and by when it has to be begun (shares of a day)
//   left[what]           how much of it there is still to do, 1 all of it, 0 nothing
//   who[what]            whose turn it is today: an id, 'you', or null, when nobody can stand: then those of the house do it, and badly
//   at(id, hour)         what they are at now, or null. tick(hour): it goes on, for everybody but whoever plays
//   takes(what)          whoever plays does it, in somebody else's place too. Returns false if it is done. does(what, n): so much of it. Gives what is paid once it is done
//   gives(what)          whoever plays has said that they will not. drops()  they have put it down again
//   sand, water, cooked  what comes of it: how foul it is where people fall, how full the butt is, whether there has been a fire under the pot
// In pit.s.back.work, plain data. Whoever works there has bread and straw for it and no coin; whoever plays pays for theirs like a guest, and so has a coin for each piece.
import { hash } from './random.js';

const { min, max, floor } = Math,
  clamp = v => max(0, min(1, v)),
  num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7),
  LEAVE = 0.03; // nobody looks as closely as that
export const WORK = {
  ring: { from: 0.085, long: 0.045, due: 0.27 }, // what last night has left on the sand of the ring
  water: { from: 0.1, long: 0.05, due: 0.24 }, // from the barrels by the street to the butt behind
  sand: { from: 0.14, long: 0.045, due: 0.27 }, // the yard
  pot: { from: 0.205, long: 0.05, due: 0.215 }, // it has to be done by noon
};
export const JOBS = Object.keys(WORK),
  WAGE = 1,
  FAVOUR = 0.35, // from here on the house is glad that they are there, and shows it on the slate
  FOUL = 0.6; // sand in which a cut does not close as it should

export class Chores {
  constructor(back) {
    this.back = back;
    this.s = back.s.work ??= { day: null, left: { ring: 0.5, water: 0.5, sand: 0.4, pot: 1 }, was: {}, who: {}, by: {}, begun: {} }; // prettier-ignore
  }
  get left() {
    return this.s.left;
  }
  get who() {
    return this.s.who;
  }
  get water() {
    return 1 - this.s.left.water;
  }
  get sand() {
    return this.s.left.sand;
  }
  get cooked() {
    return this.s.left.pot < 0.5;
  }
  get favour() {
    return this.back.pit.s.you.favour ?? 0;
  }
  #likes(by) {
    const { you } = this.back.pit.s;
    you.favour = Math.round(100 * max(-1, min(1, (you.favour ?? 0) + by))) / 100;
  }
  #fit() {
    const { pit } = this.back;
    return this.back.lives.filter(id => id !== 'you' && pit.fit(pit.man(id)));
  }
  // The next morning. bouts: how many there were last night.
  dawn(day, bouts = 2) {
    const { s, back } = this,
      { left } = s,
      n = back.lives.length;
    this.tick(0.99); // whatever was left of yesterday
    if (s.day !== null) {
      left.ring = clamp(left.ring + 0.3 + 0.25 * bouts);
      left.sand = clamp(left.sand + 0.3 + 0.07 * n);
      left.water = clamp(left.water + 0.35 + 0.07 * n);
    }
    left.pot = 1;
    Object.assign(s, { day, was: { ...left }, who: {}, by: {}, begun: {}, missed: null });
    this.#likes(-0.03 * this.favour);
    // whose turn it is goes round, and whoever owes the house is asked before whoever could go
    const owes = id => (/debt|pushed/.test(back.pit.man(id)?.why) ? 1 : 0),
      l = this.#fit().sort((a, b) => owes(b) - owes(a) || hash(num(a), day, 3361) - hash(num(b), day, 3361)),
      mine = back.pit.s.you.lives ? JOBS[day % JOBS.length] : null;
    for (const what of JOBS) s.who[what] = what === mine ? 'you' : l.length ? l[(JOBS.indexOf(what) + day) % min(l.length, JOBS.length)] : null; // prettier-ignore
  }
  // When somebody began, or will: two things are not done at once.
  #from(what) {
    const { s } = this,
      id = s.who[what],
      { from, due } = WORK[what];
    if (s.begun[what] !== undefined) return s.begun[what];
    const before = JOBS.slice(0, JOBS.indexOf(what)).filter(j => s.who[j] === id && id);
    return min(due, max(from, ...before.map(j => this.#from(j) + WORK[j].long)));
  }
  at(id, hour) {
    return JOBS.find(j => this.s.who[j] === id && this.s.left[j] > LEAVE && hour >= this.#from(j) && hour < this.#from(j) + WORK[j].long) ?? null; // prettier-ignore
  }
  tick(hour) {
    const { s } = this;
    if (s.day === null) return;
    for (const what of JOBS) {
      const { due, long } = WORK[what];
      if (s.left[what] <= LEAVE) continue;
      if (s.who[what] === 'you') {
        if (hour < due || (this.hands === what && hour < 0.45)) continue;
        const id = this.#other(what, due);
        s.missed = id && what;
        if (id) this.back.turns(id, 'you', -0.08);
        this.#likes(-0.12);
      }
      // those of the house do half of it
      const to = s.who[what] ? 0 : 0.5 * s.was[what];
      s.left[what] = min(s.left[what], max(to, s.was[what] * (1 - max(0, hour - this.#from(what)) / long)));
      if (s.left[what] <= LEAVE) ((s.left[what] = 0), (s.by[what] = s.who[what]));
    }
  }
  // Somebody has to, from then on, and it is whoever has least to say there.
  #other(what, when) {
    const { s } = this,
      id = this.#fit().sort((a, b) => hash(num(a), s.day, 3362) - hash(num(b), s.day, 3362))[0] ?? null;
    s.who[what] = id;
    s.begun[what] = when;
    s.was[what] = s.left[what];
    return id;
  }
  // Whoever plays has said that they will not.
  gives(what) {
    const id = this.#other(what, max(WORK[what].from, this.back.pit.day % 1));
    if (id) this.back.turns(id, 'you', -0.04);
    this.#likes(-0.06);
  }
  takes(what) {
    const { s, back } = this,
      id = s.who[what];
    if (s.left[what] <= LEAVE) return false;
    if (id && id !== 'you') back.turns(id, 'you', 0.07);
    s.who[what] = 'you';
    this.hands = what;
    return true;
  }
  drops() {
    this.hands = null;
  }
  // So much of it is done. Gives null, or once nothing is left { coin, off: so much less over their name }.
  does(what, n) {
    const { s, back } = this,
      { pit } = back,
      { you, house } = pit.s;
    if (s.left[what] <= LEAVE) return null;
    s.left[what] = clamp(s.left[what] - n);
    if (s.left[what] > LEAVE) return null;
    s.left[what] = 0;
    s.by[what] = 'you';
    this.hands = null;
    this.#likes(0.08);
    const coin = back.purse ? min(WAGE, floor(house.coin)) : 0,
      off = this.favour > FAVOUR && you.debt > 0 ? 1 : 0;
    if (coin) ((house.coin -= coin), (back.purse.coin += coin));
    you.debt -= off;
    return { coin, off };
  }
  // Out of the butt, for whoever washes or bathes. Returns false if there is not so much.
  draws(n) {
    const { left } = this.s;
    if (1 - left.water < n) return false;
    left.water = clamp(left.water + n);
    return true;
  }
}

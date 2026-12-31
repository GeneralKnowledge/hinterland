// One against five, one after the other, for a prize that nobody has to pay very often. Each of them is a bout of boxing.js, and does what a Bout does, so that whoever
// shows one or settles one need not know the difference. What the one in the middle has lost stays lost: breath comes back a little while the next one climbs in, a
// broken hand, a shut eye and everything that has been beaten into them does not. The five are fresh, and the worst of them come first.
//   const g = new Gauntlet(seed, dials, [dials, ...], how)
//   g.men, step, news, over, stage, round ...   those of the bout that is on
//   g.n                                         how many have been beaten; when it goes up, the second of g.men is somebody else
//   g.over                                      { won: 0 | 1, how, round, beaten, t }: 0 if none of them is left
import { Bout } from './boxing.js';

const { min, max } = Math,
  CLIMBS = 18; // seconds until the next one is in the ring, at the least
export const FIVE = 5;
export class Gauntlet {
  constructor(seed, one, five, how = {}) {
    Object.assign(this, { seed, one, five, how, n: 0, over: null, gone: 0, stops: 0 });
    this.#next(one);
  }
  #next(o) {
    const { how, n } = this,
      { knife } = how;
    this.bout = new Bout((this.seed % 1e6) + n * 101, o, this.five[n], {
      ...how,
      once: true, // one round with each: whoever goes down has lost
      throws: null,
      knife: knife && (knife.n ?? 1) === n ? { ...knife, round: 1 } : null,
    });
    if (o.noticed) this.bout.men[0].noticed = o.noticed;
  }
  step(dt) {
    const { bout: b } = this;
    b.step(dt);
    if (this.over || !b.over) return;
    const { won, how } = b.over;
    if (won || this.n === this.five.length - 1) {
      const beaten = this.n + !won;
      this.over = { won, how, round: b.round, beaten, t: this.t };
      return;
    }
    // both to their stools, one of them helped there; and on the one of them somebody else sits next
    const was = this.stops,
      [m, o] = b.men;
    this.stops += dt;
    if (was < 4 && this.stops >= 4)
      (m.goes('corner'), o.tumble ? (o.lies = min(o.lies, o.t + 1)) : o.goes('corner'));
    if (this.stops < CLIMBS || (this.stops < 30 && !(o.mode === 'corner' && o.ready))) return;
    this.stops = 0;
    this.gone += b.t;
    this.n++;
    this.#next(this.left(b.men[0]));
  }
  // What is left of them.
  left(m) {
    const hurt = { ...m.hurt };
    for (const k of ['eyeL', 'eyeR']) hurt[k] = max(0, hurt[k] - 0.1);
    return { ...this.one, hides: m.hides, noticed: m.noticed, wind: m.wind, worn: 0.7 * m.worn, hurt, bleeds: m.bleeds, wounds: m.wounds.map(w => ({ ...w, t: w.t - m.bout.t })) }; // prettier-ignore
  }
  // To the end, without anybody looking.
  run() {
    while (!this.over && this.t < 4000) {
      this.step(0.5);
      this.news.length = 0;
    }
    return this.over ?? { won: 1, how: 'stopped', round: this.round, beaten: this.n, t: this.t };
  }
  yields(i) {
    this.bout.yields(i);
  }
  get t() {
    return this.gone + this.bout.t;
  }
}
// everything else is that of the bout that is on
for (const k of ['men', 'news', 'stage', 'since', 'round', 'blade', 'eyes']) Object.defineProperty(Gauntlet.prototype, k, { get() { return this.bout[k]; } }); // prettier-ignore

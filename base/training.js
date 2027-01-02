// What is done to get better at boxing when there is nobody to box with: a sack on a chain, a stone, a rope, and how far one gets with each. Sums only, nothing is drawn.
// Each of them is a thing with a weight, and whoever plays has two arms and so much breath: nothing counts presses, and no dice say how it went.
//   new Bag({ high, long })    hangs: push(x, z, hard), step(dt); at(up): how far from under its hook it is there, [x, z]; Y: which way the chain runs
//   new BagWork({ seed, you, from, bag, does, fixed })   boxing against it, with everything there is in boxing.js: { bout, news, over, well, step(dt) }, like a Lesson.
//                              The sack comes back. Whoever hits it on its way towards them gets more of it; whoever hits after it pushes
//   new Lift({ strong, tough, stone })   heave(), step(dt): up, 0 on the ground, 0.45 at the belly, 1 over the head; reps; t: where in the movement (acts.js, liftsstone)
//   new Climb({ strong, quick, tough })  pull(), step(dt): high, metres; climbs; t: where in the movement (climbs)
//   new Laps(x, z)             at(x, z, v, dt): goes(), once round for every whole number
// news: what has just happened, by name, until it is taken. wind: breath, 0 to 1. well: how good it was, 1 as for most, for Back.trains()
import { Bout } from './boxing.js';

const { min, max, abs, hypot, atan2, exp, PI } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  G = 9.8;

export class Bag {
  constructor({ high = 3.05, long = 1.85 } = {}) {
    Object.assign(this, { high, long, x: 0, z: 0, vx: 0, vz: 0 });
  }
  // By somebody who hits along [x, z].
  push(x, z, hard) {
    const l = hypot(x, z) || 1;
    this.vx += (1.55 * hard * x) / l;
    this.vz += (1.55 * hard * z) / l;
  }
  step(dt) {
    for (let left = min(dt, 0.2); left > 0; left -= 0.01) {
      const h = min(left, 0.01),
        d = hypot(this.x, this.z),
        // the chain is not for ever: at its end it jerks
        k = G / this.long + (d > 0.8 ? 60 * (d - 0.8) : 0);
      this.vx += h * (-k * this.x - 0.55 * this.vx);
      this.vz += h * (-k * this.z - 0.55 * this.vz);
      this.x += h * this.vx;
      this.z += h * this.vz;
    }
  }
  at(up) {
    const k = (this.high - up) / this.long;
    return [this.x * k, this.z * k];
  }
  get Y() {
    const v = [-this.x, this.long, -this.z],
      l = hypot(...v);
    return v.map(e => e / l);
  }
}

const TURN = 50; // seconds of it
export class BagWork {
  constructor({ seed = 1, you, from, bag, does, fixed = false, long = TURN }) {
    Object.assign(this, { kind: fixed ? 'dummy' : 'sack', alone: true, bag, does, long, t: 0, news: [], over: null, landed: 0, caught: 0, rows: 0, row: 0, last: -9, sum: 0 }); // prettier-ignore
    this.bout = new Bout(seed, { ...you, hides: null }, { tough: 1, heart: 1 }, { rounds: 1, once: true });
    const [me, it] = this.bout.men;
    if (from) Object.assign(me, { x: clamp(from.x, -1.6, 1.6), z: clamp(from.z, -1.6, 1.6), yaw: from.yaw });
    me.you = does;
    // the other one is a sack: it has nothing to say to anything, and only goes where it is pushed
    const head = fixed ? 1.68 : 1.56,
      body = fixed ? 1.2 : 1.12;
    Object.assign(it, {
      ready: true,
      step: dt => {
        it.t += dt;
        [it.x, it.z] = fixed ? [0, 0] : bag.at(1.3);
        it.yaw = atan2(it.x - me.x, it.z - me.z);
      },
      sees() {},
      covers: () => null,
      struck: (who, p, force) => this.#hit(who, p, force),
      at: { head: [0, head, 0.14], body: [0, body, 0.12], leg: [0, 0.8, 0.14], arms: [[-0.2, 1.4, 0], [0.2, 1.4, 0]] }, // prettier-ignore
      goes(mode) {
        it.mode = mode;
      },
      begins() {
        it.mode = 'box';
      },
    });
    it.mode = 'line';
    it.step(0);
  }
  #hit(who, { P, name }, force) {
    const { bag, t } = this,
      it = who.other,
      [x, z] = [it.x - who.x, it.z - who.z],
      l = hypot(x, z) || 1,
      // how fast it comes towards them
      comes = -(bag.vx * x + bag.vz * z) / l,
      met = this.kind === 'sack' && comes > 0.25;
    const side = P.arc === 'round' ? (P.lead ? 1 : -1) * who.side : 0;
    if (this.kind === 'sack') bag.push(x + side * -z, z + side * x, force * (met ? 1.25 : 1));
    this.landed++;
    this.caught += met;
    this.sum += force;
    this.row = t - this.last < 0.95 ? this.row + 1 : 1;
    if (this.row === 3) this.rows++;
    if (this.row === 3) this.news.push('row');
    else if (met && force > 0.45) this.news.push('met');
    this.last = t;
    this.bout.tells('hit', who, force * (met ? 1.2 : 0.9), P.body ? 'body' : name);
  }
  // How it was: so many that were there, some of them one after the other, some of them met as it came back.
  get well() {
    return clamp(0.15 + this.sum / 20 + 0.04 * this.rows + 0.02 * this.caught, 0, 1.5); // what was in them counts, not how many
  }
  ends(how) {
    this.over ??= { how, won: null };
  }
  step(dt) {
    const { bout, bag } = this,
      [me] = bout.men;
    if (this.over) return;
    this.t += dt;
    if (this.kind === 'sack') bag.step(dt);
    bout.step(dt);
    // nobody is beaten up by it. A hand can be
    me.daze = 0;
    if (bout.stage === 'boxes' && bout.since > this.long) this.ends('done');
  }
}

// ---- stones: from what somebody can nearly do asleep to what nobody has ever done
export const STONES = [0.6, 0.84, 1.1, 1.38, 1.72];
const REPS = 2; // of each, and then it is the next one
export class Lift {
  constructor({ strong = 0.5, tough = 0.5, stone = 0, wind = 1 } = {}) {
    Object.assign(this, { strong, tough, stone, wind, up: 0, v: 0, mode: 'down', rest: 0, reps: 0, all: 0, news: [], best: 0, over: null }); // prettier-ignore
  }
  get weight() {
    return STONES[this.stone];
  }
  heave() {
    if (this.over || this.mode === 'held' || this.mode === 'lowers') return false;
    const { weight: w } = this;
    if (this.wind < 0.05 * w) return (this.news.push('breath'), false);
    this.wind = max(0, this.wind - 0.055 * w);
    this.v += ((0.62 + 1.15 * this.strong) * (0.45 + 0.55 * this.wind)) / w / (this.up > 0.45 ? 1.15 : 1);
    this.mode = 'up';
    return true;
  }
  step(dt) {
    this.wind = min(1, this.wind + dt * (this.mode === 'down' ? 0.13 : 0.03) * (0.8 + 0.4 * this.tough));
    if (this.mode === 'held') {
      if ((this.rest -= dt) < 0) this.mode = 'lowers';
      return;
    }
    if (this.mode === 'lowers') {
      if ((this.up -= dt / 1.5) > 0) return;
      Object.assign(this, { up: 0, v: 0, mode: 'down' });
      this.news.push('down');
      if (this.reps >= REPS && this.stone < STONES.length - 1)
        ((this.stone++, (this.reps = 0)), this.news.push('next'));
      return;
    }
    if (this.mode === 'down') return;
    const was = this.up;
    this.v = max(-2.4, this.v - 2.3 * dt);
    this.up += this.v * dt;
    // at the belly it can be held against oneself, and then it does not go down again by itself
    if (this.up < 0.45 && was >= 0.45 && this.v > -1.5) ((this.up = 0.45), (this.v = 0));
    if (this.up >= 1) {
      Object.assign(this, { up: 1, v: 0, mode: 'held', rest: 0.7 });
      this.reps++;
      this.all += this.weight;
      this.best = max(this.best, this.stone + 1);
      this.news.push('up');
    }
    if (this.up <= 0) {
      if (was > 0.15 || this.v < -0.6) this.news.push('fell');
      Object.assign(this, { up: 0, v: 0, mode: 'down' });
    }
  }
  get t() {
    const { up: u } = this;
    if (this.mode === 'lowers') return 3.5 + (u > 0.45 ? (0.8 * (1 - u)) / 0.55 : 0.8 + 1 - u / 0.45);
    if (this.mode === 'held') return 3.5 - this.rest;
    return u < 0.45 ? 0.5 + u / 0.45 : 1.5 + (1.3 * (u - 0.45)) / 0.55;
  }
  get well() {
    return clamp(this.all / 3.6, 0, 1.5);
  }
}

// ---- a rope: one hand over the other. Whoever pulls before the lower hand has hold of it slips, and whoever only hangs there gets no lighter
export const BEAM = 1.18; // how high the feet are when a hand touches it
export class Climb {
  constructor({ strong = 0.5, quick = 0.5, tough = 0.5, wind = 1 } = {}) {
    Object.assign(this, { strong, quick, tough, wind, high: 0, to: 0, t: 0, pulls: 0, since: 9, climbs: 0, mode: 'ground', news: [], over: null }); // prettier-ignore
    this.wait = 0.42 - 0.18 * quick; // until the next hand has hold
  }
  pull() {
    if (this.over || this.mode === 'slides') return false;
    if (this.wind < 0.03) return (this.news.push('breath'), this.#slides(), false);
    if (this.since < this.wait && this.high > 0.02) {
      this.to = max(0, this.to - 0.16);
      this.wind = max(0, this.wind - 0.05);
      this.since = 0;
      this.news.push('slip');
      return false;
    }
    this.mode = 'climbs';
    this.since = 0;
    this.pulls++;
    this.to = min(BEAM, this.to + 0.15 + 0.06 * this.strong);
    this.wind = max(0, this.wind - 0.085 + 0.04 * this.strong);
    return true;
  }
  #slides() {
    this.mode = 'slides';
  }
  step(dt) {
    this.since += dt;
    if (this.mode === 'ground') this.wind = min(1, this.wind + dt * 0.12 * (0.8 + 0.4 * this.tough));
    if (this.mode === 'climbs') {
      this.high += (this.to - this.high) * (1 - exp(-dt * 9));
      this.t += (this.pulls * 0.55 - this.t) * (1 - exp(-dt * 9));
      // hanging there costs as well
      if (this.since > 0.6) this.wind = max(0, this.wind - 0.035 * dt);
      if (this.high > BEAM - 0.02) {
        this.climbs++;
        this.news.push('beam');
        this.#slides();
      } else if (this.wind <= 0.005) (this.news.push('lets'), this.#slides());
    }
    if (this.mode === 'slides' && (this.high -= dt * 1.1) <= 0) Object.assign(this, { high: 0, to: 0, mode: 'ground', since: 9 }); // prettier-ignore
  }
  get well() {
    return clamp(0.5 * this.climbs, 0, 1.5);
  }
}

// ---- round something, on one's own legs
export class Laps {
  constructor(x, z) {
    Object.assign(this, { x, z, a: null, turned: 0, slow: 0, m: 0 });
  }
  // Somebody is at x, z and moves v metres a second. Returns true each time that they are round once more.
  at(x, z, v, dt) {
    const a = atan2(x - this.x, z - this.z),
      was = Math.floor(abs(this.turned) / (2 * PI));
    if (this.a !== null && hypot(x - this.x, z - this.z) > 1.3) this.turned += wrap(a - this.a);
    this.a = a;
    this.m += v * dt;
    this.slow = v > 1 ? 0 : this.slow + dt;
    return Math.floor(abs(this.turned) / (2 * PI)) > was;
  }
  get laps() {
    return abs(this.turned) / (2 * PI);
  }
  get well() {
    return clamp(this.laps / 5, 0, 1.5);
  }
}

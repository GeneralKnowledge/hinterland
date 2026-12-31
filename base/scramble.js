// Two who fight with their fists and have both come down: a short scramble on the ground, for boxing.js. No list of wrestling moves: one of them is on top and the
// other underneath, and what each does follows from that and from what they have left. Whoever is on top holds them down with one hand and strikes with the other;
// whoever is underneath keeps their arms over their face, takes hold of the arm that has missed, and when the other one is off balance rolls them over, or gets a
// foot between and is out from under. After some seconds they have come apart, or one of them has had enough.
// With `last` it is not a scramble any more: whoever is underneath has been beaten, and is not to get up again. So many times, with a knife (Bout.finishes).
//
// Everything lies along one line, `way`, from the feet of whoever is underneath to their head; the heads of both are always at the same end. What a body looks like
// is worked out from three places it can be in (top, side, under) and what is between those.
import { pose, over } from './acting.js';

const { sin, min, max, hypot, atan2 } = Math,
  smooth = u => ((u = max(0, min(1, u))), u * u * (3 - 2 * u)),
  clamp = (v, a, b) => max(a, min(b, v)),
  plus = (a, b, k = 1) => a.map((v, i) => v + b[i] * k),
  ROLLS = 0.75, // seconds for once over
  COMES = 0.45, // until they are both down there
  BLOW = { hammer: true, lands: 0.36, force: 0.62, arc: 'straight', bars: 1.25 };

export class Scramble {
  // top, under: Boxers. r: their luck. last: how many times
  constructor(top, under, r, last = 0) {
    Object.assign(this, { top, under, r, t: 0, roll: null, blow: null, rest: 0.5, hold: 0.55 + 0.3 * top.fresh, long: 5 + 5 * r() }); // prettier-ignore
    const x = under.x - top.x,
      z = under.z - top.z,
      l = hypot(x, z) || 1;
    this.way = [x / l, z / l];
    this.at = [top.x + x * 0.62, top.z + z * 0.62];
    // they lie already, with the head before them
    const T = last && under.tumble;
    if (last) Object.assign(this, { last, done: 0, rest: 1.6, guards: Infinity });
    if (T) {
      this.way = [-Math.sin(T.yaw), -Math.cos(T.yaw)];
      this.at = [T.x, T.z];
      under.tumble = null;
    }
    this.men = [top, under].map((m, i) => {
      m.punch = m.def = m.clinch = m.knee = null;
      m.list.length = 0;
      m.reel = 0;
      m.vx = m.vz = 0;
      m.ground = this;
      const yaw = i ? atan2(this.way[0], this.way[1]) : atan2(-this.way[0], -this.way[1]),
        turn = yaw - m.yaw;
      return { m, d: i ? -1 : 1, from: [m.x, m.z, m.yaw], by: turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI)), a: new Float64Array(63), b: new Float64Array(63), bow: 0, swing: 0 }; // prettier-ignore
    });
  }
  of(m) {
    return this.men.find(q => q.m === m);
  }
  // Everybody has their own share of it: what they weigh, know and have left.
  #can(m) {
    return (0.3 + 0.45 * m.o.strong + 0.35 * m.o.skill) * (0.4 + 0.6 * m.wind) * (1 - 0.35 * min(1, m.daze));
  }
  step(dt) {
    this.t += dt;
    const { top, under } = this,
      A = this.of(top),
      B = this.of(under),
      strong = this.#can(top) - this.#can(under);
    this.#puts(dt);
    if (this.last) return this.#ends(dt);
    if (this.t < COMES) return;
    if (this.roll) {
      if ((this.roll.t += dt) >= ROLLS) {
        // the other way up
        [this.top, this.under] = [under, top];
        this.roll = null;
        this.hold = 0.55 + 0.4 * this.#can(under);
        this.rest = 0.35;
      }
      return;
    }
    // whoever is on top gets heavier the longer they sit there, if they are the stronger one
    this.hold = clamp(this.hold + dt * (0.04 + 0.35 * strong), 0, 1);
    top.wind = max(0, top.wind - dt * 0.012);
    under.wind = max(0, under.wind - dt * 0.02);
    if (this.blow) this.#strikes(dt, A, B);
    else if ((this.rest -= dt) < 0 && top.wind > 0.06) {
      const hand = +(this.r() < (top.o.lefty ? 0.3 : 0.7));
      top.spends(BLOW.bars);
      top.count.thrown++;
      this.blow = { P: BLOW, name: 'hammer', hand, t: 0, lands: BLOW.lands * (1.2 - 0.3 * top.o.quick) * (1.5 - 0.5 * top.fresh) }; // prettier-ignore
      // whoever is underneath sees it start, sooner or later, and has their arms there by then or not
      this.guards = under.reads(this.blow, hand ? -1 : 1);
      this.aims = [(this.r() - 0.5) * (0.2 - 0.14 * top.o.skill), (this.r() - 0.5) * 0.08];
    }
    if (this.roll || this.over) return;
    if (this.t > this.long || this.hold <= 0.02 || (top.wind < 0.06 && !this.blow)) this.#breaks();
  }
  // Nobody holds anybody's arm any more. It takes longer than one would think.
  #ends(dt) {
    const { top, under, blow: p } = this;
    this.hold = 0.8;
    if (!p) {
      if ((this.rest -= dt) > 0) return;
      if (this.done >= this.last) {
        // whoever did it gets up, and the other one does not
        const how = Float64Array.from(this.shape(under));
        this.lets(top);
        return under.stays(how);
      }
      this.blow = { P: BLOW, name: 'hammer', hand: 1, t: 0, lands: 0.62 };
      this.aims = [(this.r() - 0.5) * 0.1, (this.r() - 0.5) * 0.08];
      return;
    }
    p.t += dt;
    if (!p.done && p.t >= p.lands) {
      p.done = true;
      this.done++;
      under.pierced(this.aims);
    }
    if (p.t > p.lands * 2.1) {
      this.blow = null;
      this.rest = this.done < this.last ? 0.35 + 0.5 * this.r() : 2.4;
    }
  }
  #chest(M) {
    const w = this.way,
      T = M.m.o.tall;
    return [M.m.x + w[0] * 0.33 * T, 0.2, M.m.z + w[1] * 0.33 * T];
  }
  #strikes(dt, A, B) {
    const { blow: p, top, under } = this;
    p.t += dt;
    if (!p.done && p.t >= p.lands) {
      p.done = true;
      const h = this.#head(B),
        fist = this.#out(A, A.fist),
        d = hypot(...h.map((v, i) => v - fist[i])),
        // an arm between the fist and the face
        arm = B.m.hands.findIndex(q => {
          const at = this.#out(B, q.p),
            v = plus(at, h, -1);
          return hypot(...v) < 0.33 && at[1] > h[1] && hypot(at[0] - fist[0], at[2] - fist[2]) < 0.13;
        }),
        force = p.P.force * (0.6 + 0.8 * top.o.strong) * (0.5 + 0.5 * top.fresh);
      if (arm >= 0) {
        p.caught = { hand: arm };
        top.count.blocked++;
        under.catches(top, p, force);
        // that arm is there to be taken hold of
        this.hold -= 0.1 + 0.26 * this.#can(under);
      } else if (d < 0.2) {
        top.count.landed++;
        under.struck(top, p, force, false, [fist[0] - h[0], 0.01]);
        this.hold = min(1, this.hold + 0.06);
        if (under.mode !== 'box') return; // that was the last of it
      } else {
        // past the head and into the sand
        p.missed = true;
        top.count.missed++;
        under.bout.tells('missed', top, 0, 'head');
        this.hold -= 0.14 + 0.3 * this.#can(under);
      }
      if (this.hold < 0.24 && under.wind > 0.1 && (this.hold > 0.05 || this.#can(under) > this.#can(top))) return this.#rolls(); // prettier-ignore
    }
    if (p.t > p.lands * 1.9) {
      this.blow = null;
      this.rest = (0.25 + 0.5 * this.r()) * (1.7 - 0.7 * top.fresh);
    }
  }
  #rolls() {
    this.roll = { t: 0, s: this.r() < 0.5 ? -1 : 1 };
    this.blow = null;
    this.under.spends(1);
    this.under.bout.tells('rolls', this.under, 0.4);
  }
  // Apart again: a foot in the hip, and both of them have a knee under them.
  #breaks() {
    const { top, under } = this;
    this.over = true;
    for (const { m, d } of this.men) {
      m.ground = null;
      const k = m === top ? -0.52 : 0.46,
        was = { a: Float64Array.from(this.shape(m)), x: m.x, z: m.z, yaw: m.yaw };
      m.x += this.way[0] * k;
      m.z += this.way[1] * k;
      m.yaw += d === (m === top ? 1 : -1) ? 0 : Math.PI;
      m.kneels(m === top ? 0.35 : 0.75, true);
      m.keeps(was);
    }
    top.bout.tells('apart', under, 0.2);
  }
  // The other one has had it: m gets up off them.
  lets(m) {
    this.over = true;
    const was = { a: Float64Array.from(this.shape(m)), x: m.x, z: m.z, yaw: m.yaw };
    for (const M of this.men) M.m.ground = null;
    m.kneels(0.2, true);
    m.keeps(was);
  }
  // Where each of them is, and how.
  #puts(dt) {
    const come = smooth(this.t / COMES),
      half = this.roll ? this.roll.t / ROLLS : 0,
      s = this.roll?.s ?? 1,
      w = this.way,
      right = [-w[1], w[0]]; // to the right of whoever looks along `way`
    this.half = half;
    for (const M of this.men) {
      const { m, d, from } = M,
        top = m === this.top,
        aside = (top ? -s : s) * 0.17 * sin(half * Math.PI),
        on = top ? 0.12 * (1 - smooth(half)) : 0.12 * smooth(half),
        x = this.at[0] + w[0] * on + right[0] * aside,
        z = this.at[1] + w[1] * on + right[1] * aside;
      m.x = from[0] + (x - from[0]) * come;
      m.z = from[1] + (z - from[1]) * come;
      m.yaw = from[2] + M.by * come;
      const p = this.blow,
        hits = top && p ? smooth(p.t / p.lands / 0.45) * (p.t < p.lands ? 1 : max(0, 1 - (p.t - p.lands) / (0.6 * p.lands))) : 0, // prettier-ignore
        down = p && p.t > p.lands * 0.45 ? smooth((p.t / p.lands - 0.45) / 0.55) : 0;
      M.bow += ((top && !p ? 0.25 + 0.4 * (1 - this.hold) : hits * (down * 1.1 - 0.15)) - M.bow) * (1 - Math.exp(-dt * 14)); // prettier-ignore
      M.swing = hits;
      const e = m.beat ?? 0;
      if (half) {
        // over the side, close together
        const u = half < 0.5 ? smooth(half * 2) : smooth(half * 2 - 1),
          mid = SIDE(d, top ? d * s : -d * s, e),
          a = half < 0.5 ? (top ? TOP(d, 0.9, e) : UNDER(d, e)) : mid,
          b = half < 0.5 ? mid : top ? UNDER(d, e) : TOP(d, 0.9, e);
        pose(this.#arms(M, a), 0, M.a, {});
        over(M.a, pose(this.#arms(M, b), 0, M.b, {}), u);
      } else pose(this.#arms(M, top ? TOP(d, M.bow, e, p ? (p.hand ? 1 : -1) * M.swing : 0) : UNDER(d, this.last ? (this.done ? 0 : e * 0.4) : e, this.last ? 0 : this.t)), 0, M.a, {}); // prettier-ignore
      this.#hands(M, dt, top, down);
    }
  }
  #arms({ m }, k) {
    const T = m.o.tall;
    k.hands = m.hands.map((h, i) => ({ x: i ? 1 : -1, from: null, to: h.p.map(v => v / T), far: 1 }));
    return k;
  }
  // Where the hands want to be, all in the ring, and then as each sees it.
  #hands(M, dt, top, down) {
    const { m } = M,
      A = this.of(this.top),
      B = this.of(this.under),
      h = this.#head(B),
      w = this.way,
      along = (k, up, aside) => [
        this.at[0] + w[0] * k - w[1] * aside,
        up,
        this.at[1] + w[1] * k + w[0] * aside,
      ],
      p = this.blow;
    m.hands.forEach((q, i) => {
      // which side of `way` that hand is on
      const x = (i ? 1 : -1) * (top ? M.d : -1);
      let to,
        k = 16;
      if (this.roll)
        to = along(0.36, 0.32, (top ? 1 : -1) * 0.02 + x * 0.12); // round each other
      else if (top) {
        if (p && p.hand === i && (p.t < p.lands * 1.25 || !p.done)) {
          const goal = this.last ? this.#chest(B).map((v, c) => v + (c === 1 ? 0.1 : this.aims[c / 2])) : p.caught ? this.#out(B, B.m.hands[p.caught.hand].p) : [h[0] + this.aims[0] * 0.5, h[1] + 0.07, h[2] + this.aims[1]]; // prettier-ignore
          const up = along(0.12, 1.12, x * 0.32);
          to = down > 0 ? up.map((v, c) => v + (goal[c] - v) * down) : up;
          k = down > 0 ? 42 : 18;
        } else to = along(0.4, 0.27, x * 0.11); // a hand on their chest
      } else {
        const sees = p && p.t > this.guards;
        // the arms go down by themselves, and stay there
        if (this.last && (this.done || this.t < COMES)) ((to = along(0.2, 0.04, x * 0.4)), (k = 5));
        else if (p?.done && (p.caught || p.missed))
          ((to = this.#out(A, A.fist)), (k = 20)); // the arm that has not got there
        else if (sees) ((to = plus(h, [-w[1] * x * 0.05, 0.2, w[0] * x * 0.05])), (k = 26));
        else to = plus(h, [-w[1] * x * 0.15 - w[0] * 0.12, 0.17, w[0] * x * 0.15 - w[1] * 0.12]);
      }
      const v = m.mine(to);
      k *= 0.7 + 0.3 * m.fresh;
      for (let c = 0; c < 3; c++) {
        q.v[c] = clamp(q.v[c] + (k * k * (v[c] - q.p[c]) - 1.7 * k * q.v[c]) * dt, -9, 9);
        q.p[c] += q.v[c] * dt;
      }
      if (top && p?.hand === i) M.fist = [...q.p];
    });
    M.fist ??= [...m.hands[1].p];
    // for whoever asks where head and body are
    const e = this.#head(M);
    m.at.head = m.mine(e);
    m.at.body = m.mine(along(0.35, top ? 0.6 : 0.18, 0));
  }
  #out(M, v) {
    return M.m.out(v);
  }
  // Where a head is, in the ring.
  #head(M) {
    const w = this.way,
      top = M.m === this.top,
      T = M.m.o.tall;
    return top
      ? [M.m.x + w[0] * (0.2 + 0.35 * M.bow) * T, (1.05 - 0.3 * M.bow) * T, M.m.z + w[1] * (0.2 + 0.35 * M.bow) * T] // prettier-ignore
      : [M.m.x + w[0] * 0.62 * T, 0.14, M.m.z + w[1] * 0.62 * T];
  }
  shape(m) {
    return this.of(m).a;
  }
}
// The three places. d: 1 for whoever looks along `way`, -1 for whoever looks against it; e: a number that goes on, so that nobody keeps still.
const TOP = (d, bow, e, by = 0) => ({
    at: 0,
    hips: [0.015 * sin(e * 0.7), 0.44 + 0.012 * sin(e), 0],
    up: [0.05 * sin(e * 0.6), 1, d * (0.12 + 0.55 * bow)],
    front: [0, 0, d],
    bend: [10 + 26 * bow, 0, -by * 26 * (1 - 1.6 * min(1, max(0, bow)))],
    head: [14 - 10 * bow, 0, 0],
    feet: [[-0.22 * d, 0.03, -0.4 * d], [0.22 * d, 0.03, -0.36 * d]],
    narrow: true,
  }), // prettier-ignore
  UNDER = (d, e, t = 0) => ({
    at: 0,
    hips: [0.03 * sin(e * 0.8), 0.13 + 0.05 * max(0, sin(t * 2.1)) ** 3, 0],
    up: [0.08 * sin(e * 0.5), 0.05, d],
    front: [0.12 * sin(e * 0.5), 1, 0],
    bend: [8, 6 * sin(e * 0.8), 0],
    head: [16, 5 * sin(e), 8 * sin(e * 0.5)],
    feet: [[0.15 * d, 0, -0.4 * d + 0.05 * sin(e)], [-0.15 * d, 0, -0.44 * d - 0.05 * sin(e)]],
    narrow: true,
  }), // prettier-ignore
  // s: to which side they look
  SIDE = (d, s, e) => ({
    at: 0,
    hips: [0, 0.19, 0],
    up: [0, 0.05, d],
    front: [s, 0.02, 0],
    bend: [16, 0, 0],
    head: [8, 0, 6 * sin(e)],
    feet: [[s * 0.16, 0.05, -0.56 * d], [s * 0.05, 0.12, -0.44 * d]],
    narrow: true,
  }); // prettier-ignore

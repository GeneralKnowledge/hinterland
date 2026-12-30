// Two people who box with bare fists, by sums only: nothing here is drawn, and the same seed always gives the same fight, whether somebody looks at it (step by
// step, with poses) or only wants to know how it ended (`run`).
//
//   const b = new Bout(seed, { skill, strong, tough, quick, heart, bold, lefty, tall }, { ... }, { rounds, throws })   all dials 0 to 1
//                               style: 'kicker' | 'elbows' | 'brawler' for whoever does more than box (STYLES in blows.js), who: any number, their own way of doing it
//   b.step(dt)                  goes on; b.men[0].look is what the crowd is told of the first: { x, z, yaw, plays | act, go, seat }, from the middle of the ring
//   b.over                      { won: 0 | 1, how: 'knocked out' | 'given up' | 'stopped', round, t } once it is
//   b.news                      what happened since it was last emptied: [{ what: 'hit' | 'blocked' | 'missed' | 'down' | 'up' | 'round' | 'over', who, hard, part, t }]
//                               and with how.wall 'people' instead of ropes 'shoved': the wall has thrown them back in, from part: [x, z]
//
// Nothing is played from a list. Each of them sees the other's fist start, a little late, and slips, ducks, weaves under it, pulls back, catches it on an arm, or
// does not; a fist arrives where the head was a moment before it did, so whoever has moved it is missed. Every part of the body goes after where it should be like
// something on a spring, and a blow is a push to those springs: so whatever somebody was doing is broken off by it at once, from the pose they are in.
// A round lasts until one of them goes down. Then their friends have half a minute to get them on their feet; who does not come back to the line has lost.
import { PART, OFF, JOINT } from './moves.js';
import { pose, bent, rot, times, from, Actor, over, reach, tipOf, touching } from './acting.js';
import { ACTS } from './acts.js';
import { course, STYLES } from './blows.js';
import { rng, hash } from './random.js';

const { sin, cos, min, max, abs, hypot, atan2, exp, PI } = Math,
  clamp = (v, a, b) => max(a, min(b, v)),
  smooth = u => ((u = clamp(u, 0, 1)), u * u * (3 - 2 * u)),
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  own = v => [v[0], v[1], -v[2]],
  // [to the right, forwards] of somebody who looks along yaw, in the ring; and back
  world = (yaw, r, f) => [cos(yaw) * r - sin(yaw) * f, -sin(yaw) * r - cos(yaw) * f],
  seen = (yaw, x, z) => [cos(yaw) * x - sin(yaw) * z, -sin(yaw) * x - cos(yaw) * z];
export const HALF = 2.45, // from the middle of the ring to the ropes
  REST = 24, // seconds between two rounds
  STEP = 1 / 50,
  PROUD = 5.5; // for how long whoever has won holds an arm up
const CORNERS = [[-1, -1], [1, 1]], // prettier-ignore
  STOOL = HALF - 0.38,
  FAR = 1.32, // how far apart they are when nobody is trying anything
  LINE = 0.62; // from the middle to the mark each of them comes up to
// What a fist can do. lands: seconds until it is there. to: 'head' or 'body'. near: at which distance it is thrown. force. bend: the back when it arrives, [bowed,
// leaning, turned] for the hand on the right. on: how far the hips go with it; low: and down. arc: the way there. lead: with the hand that is in front.
export const PUNCHES = {
  jab: { lead: true, lands: 0.21, near: 1.0, force: 0.3, bend: [5, 2, -20], on: 0.1, arc: 'straight' },
  cross: { lands: 0.27, near: 0.98, force: 0.75, bend: [10, 4, -40], on: 0.13, arc: 'straight' },
  hook: { lead: true, lands: 0.29, near: 0.78, force: 0.85, bend: [6, -4, -44], on: 0.05, arc: 'round' },
  swing: { lands: 0.4, near: 0.86, force: 0.95, bend: [14, 8, -52], on: 0.14, arc: 'round', wild: true },
  uppercut: { lands: 0.32, near: 0.7, force: 0.95, bend: [-6, 2, -26], on: 0.08, low: 0.13, arc: 'under' },
  dig: { lead: true, lands: 0.3, near: 0.76, force: 0.7, bend: [16, 10, -34], on: 0.07, low: 0.14, arc: 'round', body: true },
  bodyjab: { lead: true, lands: 0.27, near: 0.98, force: 0.32, bend: [20, 4, -20], on: 0.12, low: 0.17, arc: 'straight', body: true },
  bodycross: { lands: 0.3, near: 0.9, force: 0.7, bend: [22, 6, -36], on: 0.12, low: 0.15, arc: 'straight', body: true },
}; // prettier-ignore
// Those that come out of recordings (blows.js), for whoever does not only box: act is the movement, and the whole body goes with it. leg: it is for the thigh.
const MOVE = (act, lands, force, arc, o) => ({ act, lands, force, arc, bend: [0, 0, 0], on: 0, ...o });
Object.assign(PUNCHES, {
  lungepunch: MOVE('lungepunch', 0.41, 0.8, 'straight', { tires: 1.4 }),
  knifehand: MOVE('knifehand', 0.4, 0.82, 'round'),
  frontkick: MOVE('frontkick', 0.45, 0.66, 'straight', { tires: 1.5, body: true }),
  sidekick: MOVE('sidekick', 0.48, 0.85, 'straight', { tires: 1.5, body: true }),
  roundkick: MOVE('roundkick', 0.49, 1.35, 'round', { tires: 1.5 }),
  legkick: MOVE('legkick', 0.4, 0.5, 'round', { tires: 1.3, leg: true }),
  lowkick: MOVE('lowkick', 0.4, 0.48, 'straight', { leg: true }),
  knee: MOVE('knee', 0.33, 0.8, 'straight', { body: true }),
  elbow: MOVE('elbow', 0.29, 0.9, 'round', { lead: true }),
  elbowup: MOVE('elbowup', 0.31, 0.85, 'under'),
  elbowdown: MOVE('elbowdown', 0.33, 0.95, 'round'),
  spinelbow: MOVE('spinelbow', 0.47, 1.3, 'round'),
  headbutt: MOVE('headbutt', 0.36, 0.8, 'straight'),
});
const part = P => (P.body ? 'body' : P.leg ? 'leg' : 'head'),
  SKIP = 0.16, // the first moment of a recording is only waiting
  AWAY = { body: 0.12, leg: 0.05, head: 0.04 };
// Where a blow ends, from where the hips are then: [right, up, forwards]; how far they themselves go with it; and from how far off it is thrown.
const ends = new Map();
function endOf(P) {
  let e = ends.get(P.act);
  if (e) return e;
  const A = ACTS[P.act],
    a = new Float64Array(63);
  pose(P.act, A.hits, a, {});
  const t = tipOf(a, A.by, 1),
    go = course(P.act).hips(A.hits)[2];
  e = { tip: [t[0], t[1], -t[2] - go], go, by: A.by, hits: A.hits, long: course(P.act).long };
  P.near = e.tip[2] + go + AWAY[part(P)] + 0.02;
  ends.set(P.act, e);
  return e;
}
for (const n in PUNCHES) if (PUNCHES[n].act) Object.defineProperty(PUNCHES[n], 'near', { configurable: true, enumerable: true, get() { delete this.near; endOf(this); return this.near; }, set(v) { Object.defineProperty(this, 'near', { value: v, writable: true, enumerable: true }); } }); // prettier-ignore
// What is thrown together, and from what skill on.
const SETS = [
  [['jab'], 0], [['jab', 'jab'], 0.2], [['cross'], 0], [['jab', 'cross'], 0.15], [['jab', 'jab', 'cross'], 0.35], [['jab', 'cross', 'hook'], 0.45],
  [['bodyjab', 'cross'], 0.5], [['dig', 'hook'], 0.45], [['cross', 'hook', 'cross'], 0.5], [['jab', 'bodycross', 'hook'], 0.6], [['uppercut', 'hook'], 0.5],
  [['dig', 'dig', 'hook'], 0.6], [['bodycross'], 0.3], [['hook'], 0.2], [['jab', 'uppercut'], 0.55], [['bodyjab'], 0.3],
]; // prettier-ignore
const WILD = [['swing'], ['swing', 'swing'], ['cross', 'swing'], ['swing', 'swing', 'swing']];

// Everything about how the body is held, as numbers that go after a wanted one: hips [right, up, forwards], the way the back leans out of them [right, forwards],
// the chest [bowed, leaning, turned], the head the same.
const HX = 0,
  HY = 1,
  HF = 2,
  UR = 3,
  UF = 4,
  BOW = 5,
  LEAN = 6,
  TURN = 7,
  NOD = 8,
  TILT = 9,
  FACE = 10,
  N = 11, // prettier-ignore
  QUICK = [17, 15, 17, 17, 17, 19, 19, 21, 17, 17, 17];

class Boxer {
  constructor(bout, i, o, r) {
    this.bout = bout;
    this.i = i;
    this.r = r;
    this.o = {
      skill: 0.5,
      strong: 0.5,
      tough: 0.5,
      quick: 0.5,
      heart: 0.5,
      bold: 0.5,
      tall: 1,
      lefty: false,
      ...o,
    };
    this.style = STYLES[this.o.style] ?? null; // none: a boxer
    this.side = this.o.lefty ? -1 : 1; // -1: everything the other way round, the right hand in front
    [this.x, this.z] = CORNERS[i].map(v => v * STOOL);
    this.yaw = atan2(this.x, this.z);
    this.vx = this.vz = 0;
    this.wind = 1; // breath
    this.daze = 0; // how much the last blows still ring
    this.worn = 0; // what does not come back before tomorrow
    this.face = 0; // how it looks
    this.q = new Float64Array(N);
    this.v = new Float64Array(N);
    this.to = new Float64Array(N);
    this.hands = [0, 1].map(() => ({ p: [0, 1.3, 0.25], v: [0, 0, 0] }));
    this.feet = [0, 1].map(() => ({ x: 0, z: 0, up: 0, t: 1 }));
    this.mode = 'corner';
    this.t = 0;
    this.rest = 0.6 + r();
    this.circles = r() < 0.5 ? -1 : 1;
    this.punch = null;
    this.list = [];
    this.def = null;
    this.beat = r() * 6;
    this.a = new Float64Array(63);
    this.count = { thrown: 0, landed: 0, blocked: 0, missed: 0, downs: 0 };
    this.#stance();
    this.q.set(this.to);
    this.places();
  }
  get other() {
    return this.bout.men[1 - this.i];
  }
  // How well everything still goes: 1 fresh, less when out of breath or dazed.
  get fresh() {
    return (
      clamp(0.42 + 0.58 * this.wind, 0, 1) * (1 - 0.4 * min(1, this.daze)) * (1 - 0.18 * min(1, this.worn))
    );
  }
  // ---- how somebody stands who is waiting for the other: chin down, sideways on, on bent knees that never keep quite still
  #stance() {
    const { to, side: s, o } = this,
      tired = 1 - this.wind,
      b = this.beat;
    to[HX] = 0.02 * sin(b * 0.5);
    to[HY] = 0.875 - 0.03 * o.skill - 0.03 * tired + 0.012 * sin(b);
    to[HF] = -0.02 + 0.015 * sin(b * 0.5 + 1);
    to[UR] = 0.03 * sin(b * 0.5);
    to[UF] = 0.08 + 0.1 * tired;
    to[BOW] = 12 + 12 * tired + (1.5 + 4 * tired) * sin(this.breath ?? 0);
    to[LEAN] = 3 * sin(b * 0.5 + 0.5);
    to[TURN] = s * 26;
    to[NOD] = 6 + 6 * o.skill;
    to[TILT] = 0;
    to[FACE] = -s * 20;
    if (this.style) {
      const [low, bow, turn] = this.style.stand;
      to[HY] -= low;
      to[BOW] += bow;
      to[TURN] += s * turn;
      to[FACE] -= s * turn * 0.9;
    }
  }
  // Where head, shoulders and body are, as this one sees it: [right, up, forwards] in metres from between their feet.
  places() {
    const { q } = this,
      T = this.o.tall,
      turn = from([0, 1, 0], unit([q[UR], 1, -q[UF]])),
      chest = times(turn, bent([q[BOW], q[LEAN], q[TURN]])),
      head = times(chest, bent([q[NOD], q[TILT], q[FACE]])),
      hips = [q[HX], q[HY], -q[HF]],
      c = plus(hips, rot(turn, OFF[PART.chest])),
      n = plus(c, rot(chest, OFF[PART.head])),
      to = v => [v[0] * T, v[1] * T, -v[2] * T];
    this.at = {
      head: to(plus(n, rot(head, [0, 0.12, -0.02]))),
      body: to(plus(c, rot(chest, [0, 0.06, -0.08]))),
      arms: [-1, 1].map((x, i) => to(plus(c, rot(chest, OFF[PART.armL + i])))),
    };
    if (this.punch?.go) this.#carried();
    const f = this.feet[+(this.side < 0)],
      l = this.mine([f.x, 0, f.z]);
    this.at.leg = [(l[0] + this.at.body[0]) / 2, 0.56 * T, (l[2] + this.at.body[2]) / 2 - 0.02];
  }
  // In the middle of a movement of the whole body, head and chest are where that has them.
  #carried() {
    const { at } = this,
      { go } = this.punch,
      T = this.o.tall,
      C = course(this.punch.P.act),
      h = C.hips(go.at),
      w = go.w,
      to = (v, c) => { const n = [go.s * (v[0] - h[0]), v[1], v[2] - h[2]]; return c.map((e, i) => e + (n[i] * T - e) * w); }; // prettier-ignore
    at.head = to(C.head(go.at), at.head);
    at.body = to(C.body(go.at), at.body);
  }
  // A place of theirs in the ring, [x, up, z]; and one in the ring as they see it.
  out(v) {
    const [x, z] = world(this.yaw, v[0], v[2]);
    return [this.x + x, v[1], this.z + z];
  }
  mine([x, y, z]) {
    const [r, f] = seen(this.yaw, x - this.x, z - this.z);
    return [r, y, f];
  }
  // ---------------------------------------------------------------- one step of the fight
  step(dt) {
    this.t += dt;
    this.daze = max(0, this.daze - dt * (0.09 + 0.09 * this.o.tough));
    this.wind = min(
      1 - 0.35 * min(1, this.worn),
      this.wind + dt * (this.mode === 'corner' ? 0.02 : 0.021 + 0.012 * this.o.tough),
    );
    this.breath = (this.breath ?? 0) + dt * (3 + 5 * (1 - this.wind));
    this.beat += dt * (3.2 + 3.5 * this.o.quick) * (0.5 + 0.5 * this.fresh);
    if (this.mode === 'box') this.#box(dt);
    else if (this.mode === 'down') this.#down(dt);
    else this.#walks(dt);
  }
  #box(dt) {
    const { other: O, bout } = this,
      D = (this.D = hypot(O.x - this.x, O.z - this.z)),
      to = atan2(this.x - O.x, this.z - O.z),
      slow = this.reel > 0 ? 0.35 : 1;
    if (!this.punch?.go) this.yaw += clamp(wrap(to - this.yaw), -1, 1) * (1 - exp(-dt * 9 * slow));
    this.#stance();
    this.reel = max(0, (this.reel ?? 0) - dt);
    if (O.mode !== 'box') {
      // it is not done to hit somebody who is down
      this.punch = this.def = null;
      this.list.length = 0;
      this.#go(dt, D < 1.8 ? -0.8 : 0, 0);
    } else {
      if (this.def) this.def.since = (this.def.since ?? 0) + dt;
      if (this.def && (this.def.t += dt) > this.def.long) this.def = null;
      if (this.clinch) this.#holds(dt);
      else if (this.punch) this.#throws(dt);
      else if (this.reel <= 0) this.#thinks(dt, D);
      if (this.punch?.go) this.#goes();
      else if (!this.clinch) this.#moves(dt, D);
    }
    if (this.def) this.#defends();
    if (this.reel > 0) this.#reels();
    this.#springs(dt);
    this.places();
    this.#arms(dt);
    this.#steps(dt);
  }
  // What next: wait, go in with one or more, or feint.
  #thinks(dt, D) {
    const { o, r, other: O } = this;
    this.rest -= dt * (0.5 + 0.5 * this.fresh);
    if (this.you) return this.#told(D);
    if (this.list.length) return this.#next(D);
    const open = O.punch?.missed || O.reel > 0; // now, before they are ready again
    if (open && r() < dt * (3 + 9 * o.skill) * this.fresh) this.rest = 0;
    if (this.rest > 0 || this.def) return;
    // too tired, too close and too dazed: hang on to them
    if (
      D < 0.95 &&
      !O.clinch &&
      !O.punch &&
      (this.wind < 0.3 || this.daze > 0.55) &&
      r() < 0.05 + 0.25 * o.skill
    )
      return this.bout.clinches(this);
    const wild = o.skill < 0.3 || (this.daze > 0.5 && r() < 0.3) || (o.bold > 0.8 && r() < 0.15);
    let l;
    const { sets = SETS, wild: worst = WILD } = this.style ?? {};
    if (wild && r() < 0.75) l = worst[Math.floor(r() * worst.length)];
    else {
      const can = sets.filter(([, s]) => s <= o.skill + 0.1);
      l = can[Math.floor(r() * can.length)][0];
      if (D > 1.2 && r() < 0.6 && !/jab|cross/.test(l[0]) && PUNCHES[l[0]].near < 1) l = ['jab', ...l]; // nobody walks into range with a hook
    }
    this.list = l.slice(0, this.wind < 0.35 ? 1 : 4);
    this.keen = 0.7 + r() * 0.8; // for how long they try to get near enough
    this.#next(D);
  }
  #next(D) {
    const name = this.list[0],
      P = PUNCHES[name];
    if (D > (P.near + 0.09) * (0.5 + 0.5 * this.o.tall)) {
      this.keen -= STEP;
      if (this.keen < 0) {
        this.list.length = 0;
        this.rest = 0.3 + this.r() * 0.6;
      }
      return;
    }
    if (P.act && D < P.near * 0.84 * (0.5 + 0.5 * this.o.tall) && P.near > 1) {
      // no room for a leg like that: a step back first, or something else
      this.keen -= STEP * 2.5;
      this.away = 0.06;
      if (this.keen < 0) this.list.length = 0;
      return;
    }
    this.list.shift();
    this.throws(name);
  }
  // A blow is begun. hand: 0 left, 1 right.
  throws(name) {
    const P = PUNCHES[name],
      { o, r, other: O } = this,
      hand = +(P.lead ? this.side < 0 : this.side > 0),
      lands = (P.lands * (1.12 - 0.24 * o.quick)) / (0.55 + 0.45 * this.fresh);
    this.punch = { name, P, hand, t: 0, lands, back: lands * 0.75, from: [...this.hands[hand].p], to: null, off: [0, 1, 2].map(() => (r() - 0.5) * (P.wild ? 0.2 : 0.17 - 0.13 * o.skill)) }; // prettier-ignore
    if (P.act) this.#sets(this.punch);
    this.wind = max(
      0,
      this.wind - (P.tires ?? 1) * (0.012 + 0.024 * P.force) * (P.wild ? 1.4 : 1) * (1.25 - 0.5 * o.tough),
    );
    this.count.thrown++;
    this.def = null;
    O.sees(this.punch);
  }
  // A movement of the whole body: from where they stand now it goes over the ground the way it was recorded, in steps as long as it takes to get there.
  #sets(p) {
    const e = endOf(p.P),
      T = this.o.tall,
      D = hypot(this.other.x - this.x, this.other.z - this.z) / T,
      need = D - AWAY[part(p.P)] - e.tip[2];
    p.back = p.lands * 0.95;
    p.go = {
      e,
      s: p.hand ? 1 : -1,
      x: this.x,
      z: this.z,
      long: e.go > 0.1 ? clamp(need / e.go, 0, 1.5) : 1,
      at: SKIP,
      w: 0,
      feet: this.feet.map(f => ({ ...f })),
      last: 0,
    };
  }
  #goes() {
    const p = this.punch,
      { go: G } = p,
      { e } = G,
      T = this.o.tall,
      C = course(p.P.act);
    G.at = p.t < p.lands ? SKIP + (e.hits - SKIP) * (p.t / p.lands) : e.hits + (e.long - e.hits) * min(1, (p.t - p.lands) / p.back); // prettier-ignore
    G.w = smooth(p.t / 0.14);
    const h = C.hips(G.at),
      h0 = C.hips(SKIP),
      place = (r, f) => world(this.yaw, G.s * r * T, f * G.long * T),
      [x, z] = place(h[0] - h0[0], h[2] - h0[2]),
      O = this.other;
    this.x = G.x + x;
    this.z = G.z + z;
    this.vx = this.vz = 0;
    // no nearer than bodies can be. Whoever has come in under a kick has spoilt it
    if (
      p.P.near > 1 &&
      p.t < p.lands &&
      p.t > 0.1 &&
      hypot(this.x - O.x, this.z - O.z) < 0.7 &&
      O.mode === 'box'
    ) {
      this.punch = null;
      this.list.length = 0;
      this.reel = max(this.reel ?? 0, 0.12);
      this.hit = null;
      return;
    }
    // the other one gives way, or if it is they who are pushed the whole of it is
    const dx = this.x - O.x,
      dz = this.z - O.z,
      d = hypot(dx, dz) || 1e-6;
    if (d < 0.46 && O.mode === 'box') {
      for (const o of [O, O.punch?.go]) if (o) ((o.x -= (dx / d) * (0.46 - d)), (o.z -= (dz / d) * (0.46 - d))); // prettier-ignore
    }
    const m = HALF - 0.3;
    for (const c of ['x', 'z']) {
      const past = max(0, abs(this[c]) - m) * Math.sign(this[c]);
      G[c] -= past;
      this[c] -= past;
    }
    this.feet.forEach((f, i) => {
      const [r, up, on] = C.foot(G.at, G.s > 0 ? i : 1 - i),
        [fx, fz] = place(r - h0[0], on - h0[2]),
        was = G.feet[i];
      f.x = was.x + (G.x + fx - was.x) * G.w;
      f.z = was.z + (G.z + fz - was.z) * G.w;
      f.up = up * T * G.w;
      f.t = 1;
    });
  }
  #throws(dt) {
    const p = this.punch,
      { P } = p,
      O = this.other,
      s = p.hand ? 1 : -1,
      { to } = this;
    p.t += dt;
    const u = p.t / p.lands;
    // where it is going: until shortly before it is there they still follow the head with it
    if (u < (p.go ? 0.68 : 0.55) || !p.to) {
      const v = this.mine(O.out(P.body ? O.at.body : P.leg ? O.at.leg : O.at.head));
      p.to = v.map((e, i) => e + p.off[i]);
      if (P.arc === 'under') p.to[1] -= 0.09 * this.o.tall;
      if (P.arc === 'round') p.to[0] += s * 0.08;
      else if (!P.body) p.to[2] -= 0.08;
      if (P.act === 'headbutt') p.to[2] -= 0.1; // there are two heads there
      if (P.body && P.arc !== 'round') p.to[2] -= 0.1;
    }
    // an arm that is in the way: it lands on that
    if (u > 0.72 && !p.caught && !p.done) {
      const c = O.covers(this, p);
      if (c) {
        p.caught = c;
        p.to = this.mine(O.out(c.at));
        const l = hypot(p.to[0], p.to[2]);
        p.to[0] *= 1 - 0.09 / l;
        p.to[2] *= 1 - 0.09 / l;
      }
    }
    if (p.go) {
      const to = this.#strides(p);
      p.aim = p.aim ? p.aim.map((e, i) => e + (to[i] - e) * (1 - exp(-dt * 45))) : to;
    }
    // first a little away from it, then with all of the back and the hips
    const k =
        u < 0.32
          ? -0.35 * smooth(u / 0.32)
          : u < 1
            ? -0.35 + 1.35 * smooth((u - 0.32) / 0.6)
            : max(0, 1 - (p.t - p.lands - 0.05) / p.back),
      bend = P.bend;
    to[BOW] += bend[0] * max(k, 0);
    to[LEAN] += s * bend[1] * k;
    to[TURN] += (s * bend[2] - (k > 0 ? to[TURN] * 0.6 : 0)) * k;
    to[HF] += P.on * k;
    to[HY] -=
      (P.low ?? 0) *
      (P.arc === 'under'
        ? u < 0.6
          ? smooth(u / 0.4)
          : max(0, 1 - (u - 0.6) * 3)
        : max(0, min(1, k * 1.3 + 0.3)));
    to[FACE] += -(to[TURN] - this.side * 26) * 0.75;
    if (u >= 1 && !p.done) {
      p.done = true;
      this.#lands(p);
    }
    if (p.t > p.lands + p.back * (this.list.length ? 0.35 : 1)) {
      this.punch = null;
      if (this.list.length) this.#next(this.D);
      else {
        // out again, or on to the next thing
        this.rest = (0.25 + this.r() * 1.9) * (1.3 - 0.8 * this.o.bold) * (1.5 - 0.5 * this.fresh);
        this.away = this.r() < 0.35 + 0.5 * this.o.skill ? 0.5 + this.r() * 0.5 : 0;
      }
    }
  }
  // The fist is there. Is anybody?
  #lands(p) {
    const O = this.other,
      { P } = p,
      h = O.mine(this.out(p.go ? this.#strides(p) : this.#reaches(p.to, p.hand))),
      a = P.body ? O.at.body : P.leg ? O.at.leg : O.at.head,
      d = P.body
        ? max(0, hypot(h[0] - a[0], h[2] - a[2]) - 0.14, abs(h[1] - a[1]) - 0.1)
        : P.leg
          ? max(0, hypot(h[0] - a[0], h[2] - a[2]) - 0.1, abs(h[1] - a[1]) - 0.15)
          : hypot(h[0] - a[0], h[1] - a[1], h[2] - a[2]) - 0.07,
      force = P.force * (0.6 + 0.8 * this.o.strong) * (0.5 + 0.5 * this.fresh);
    if (p.caught) {
      this.count.blocked++;
      O.catches(this, p, force);
    } else if (d < 0.13) {
      const clean = d < 0.075 ? 1 : 0.4;
      this.count.landed++;
      O.struck(this, p, force * clean, clean < 1);
    } else {
      p.missed = true;
      this.count.missed++;
      this.wind = max(0, this.wind - 0.01);
      this.bout.tells('missed', this, 0, part(P));
      if (P.wild) this.v[TURN] += (p.hand ? -1 : 1) * 240; // it takes them round with it
    }
  }
  // The same for a movement of the whole body: it can be brought a hand's breadth or two from where it was recorded to go.
  #strides(p) {
    const { tip } = p.go.e,
      T = this.o.tall,
      at = [p.go.s * tip[0] * T, tip[1] * T, tip[2] * T],
      d = p.to.map((e, i) => e - at[i]),
      l = hypot(...d);
    return l > 0.34 ? at.map((e, i) => e + (d[i] / l) * 0.34) : p.to;
  }
  // How far an arm goes.
  #reaches(v, hand) {
    const s = this.at.arms[hand],
      d = v.map((e, i) => e - s[i]),
      l = hypot(...d),
      most = 0.585 * this.o.tall;
    return l > most ? s.map((e, i) => e + (d[i] / l) * most) : v;
  }
  // ---------------------------------------------------------------- not being hit
  // The other one's shoulder has moved. What they do about it, if they can still do anything.
  sees(p) {
    if (this.mode !== 'box' || this.clinch) return;
    const { o, r } = this,
      late = 0.2 - 0.12 * o.skill - 0.03 * o.quick + 0.09 * (1 - this.fresh) + 0.05 * r(),
      left = p.lands - late;
    if (this.punch?.go || this.reel > 0.15 || (this.punch && this.punch.t > this.punch.lands * 0.4)) return; // in the middle of something
    if (left < 0.05 || r() > 0.42 + 0.5 * o.skill * this.fresh) return;
    if (this.def?.t < this.def?.long * 0.5 && this.def.kind === 'weave') return; // under that one as well
    const { P } = p,
      side = p.hand ? -1 : 1, // on which side of me it comes: their right is my left
      round = P.arc === 'round',
      quick = left > 0.1 && this.wind > 0.2,
      n = r() * (0.65 + 0.35 * this.fresh);
    let kind;
    if (this.you) return;
    if (P.leg) return; // there is no arm down there
    const W = this.style?.wards;
    if (W && r() < 0.35 + 0.4 * o.skill) {
      const l = P.body ? W.low : round ? W.round : W.straight;
      this.defend(P.body ? 'low' : 'block', side, late);
      Object.assign(this.def, { act: l[Math.floor(r() * l.length)], long: max(this.def.long, left + 0.22) });
      this.def.lands = left;
      if (this.punch && !this.punch.done) this.punch = null;
      return;
    }
    if (o.skill < 0.25) kind = n < 0.5 ? 'shell' : 'pull';
    else if (P.body) kind = n < 0.75 ? 'low' : 'pull';
    else if (round)
      kind = quick && n > 0.52 ? (n > 0.72 ? 'weave' : 'duck') : n > 0.44 && quick ? 'pull' : 'block';
    else if (P.arc === 'under') kind = n > 0.45 && quick ? 'pull' : 'shell';
    else
      kind =
        quick && n > 0.32
          ? n > 0.88
            ? 'duck'
            : n > 0.8
              ? 'pull'
              : 'slip'
          : p.name === 'jab' && n > 0.22
            ? 'parry'
            : 'shell';
    this.defend(kind, side, late);
    if (this.punch && !this.punch.done) this.punch = null; // rather that than go on with it
  }
  // kind: slip, duck, weave, pull (back), block (one arm at the side of the head), shell (both before the face), low (elbows on the ribs), parry.
  defend(kind, side = 1, late = 0) {
    const away = kind === 'slip' ? (this.r() < 0.7 ? -side : side) : side,
      long = {
        slip: 0.34,
        duck: 0.36,
        weave: 0.56,
        pull: 0.38,
        block: 0.36,
        shell: 0.42,
        low: 0.36,
        parry: 0.26,
      }[kind];
    this.def = { kind, side: away, t: -max(0, late), long };
  }
  #defends() {
    const { kind, side: s, t, long } = this.def,
      { to } = this;
    if (t < 0) return;
    const k = smooth(t / 0.09) * smooth((long - t) / 0.16);
    if (kind === 'slip') {
      to[HX] += s * 0.09 * k;
      to[HY] -= 0.05 * k;
      to[UR] += s * 0.24 * k;
      to[LEAN] += s * 15 * k;
      to[TURN] += -s * 16 * k;
      to[TILT] += -s * 6 * k;
    } else if (kind === 'duck') {
      to[HY] -= 0.25 * k;
      to[UF] += 0.14 * k;
      to[BOW] += 14 * k;
      to[NOD] -= 18 * k;
      to[HF] -= 0.08 * k;
    } else if (kind === 'weave') {
      // down on the one side, under it, and up on the other
      const u = clamp(t / (long - 0.1), 0, 1),
        x = -cos(u * PI) * s,
        low = sin(u * PI);
      to[HY] -= 0.24 * low;
      to[HX] += x * 0.13 * k;
      to[UR] += x * 0.2 * k;
      to[LEAN] += x * 14 * k;
      to[BOW] += 14 * low;
      to[UF] += 0.1 * low;
      to[NOD] -= 14 * low;
    } else if (kind === 'pull') {
      to[HF] -= 0.12 * k;
      to[UF] -= 0.3 * k;
      to[BOW] -= 14 * k;
      to[HY] -= 0.03 * k;
      to[NOD] += 8 * k;
    } else if (kind === 'block') {
      to[LEAN] -= s * 5 * k;
      to[TURN] -= s * 8 * k;
      to[NOD] += 8 * k;
    } else if (kind === 'shell') {
      to[BOW] += 10 * k;
      to[NOD] += 12 * k;
      to[HY] -= 0.03 * k;
    } else if (kind === 'low') {
      to[BOW] += 12 * k;
      to[LEAN] += s * 9 * k;
      to[HY] -= 0.06 * k;
    } else if (kind === 'parry') to[TURN] -= this.side * 14 * k;
  }
  // Whether an arm of theirs is where that blow is going: { at: the place on it }.
  covers(who, { P, hand }) {
    if (P.leg) return null;
    const d = this.def,
      side = hand ? -1 : 1,
      n = i => ({ at: [...this.hands[i].p], hand: i });
    if (d && d.t > 0.05 && d.t < d.long) {
      if (!P.body && d.kind === 'block' && d.side === side) return n(+(side > 0));
      if (!P.body && d.kind === 'shell' && (P.arc === 'straight' || this.r() < 0.6))
        return n(+(this.r() < 0.5));
      if (!P.body && d.kind === 'parry' && P.arc === 'straight') return n(+(this.side > 0));
      if (P.body && d.kind === 'low') return n(+(side > 0));
    }
    // now and then it only meets the guard they stand in
    if (!d && !this.punch && !(this.reel > 0) && !P.body && this.r() < 0.1 + 0.16 * this.o.skill * this.fresh)
      return n(+(this.r() < 0.5));
    return null;
  }
  // ---------------------------------------------------------------- being hit
  // It is on the arm. That shakes them, and no more.
  catches(who, p, force) {
    const s = p.hand ? -1 : 1,
      h = this.hands[p.caught.hand];
    h.v[2] -= 2.2 * force;
    if (p.P.arc === 'round') h.v[0] -= s * 1.6 * force;
    this.v[BOW] -= 60 * force;
    this.v[HF] -= 0.5 * force;
    this.v[TURN] -= s * 40 * force;
    this.wind = max(0, this.wind - 0.012 * force);
    this.#pushed(who, 0.35 * force);
    this.bout.tells('blocked', who, force, part(p.P));
    this.rest = min(this.rest, 0.1 + 0.4 * this.r()); // and now it is their turn
  }
  struck(who, p, force, graze = false) {
    const { v, o, r } = this,
      s = p.hand ? -1 : 1, // where it came from, on my side
      { P } = p,
      k = clamp(force, 0.1, 1.3);
    // whatever they were at is over
    if (!graze || force > 0.3) {
      this.punch = this.def = null;
      this.list.length = 0;
      this.reel = max(this.reel ?? 0, 0.12 + 0.4 * k * (1.2 - 0.4 * o.tough));
      this.hit = { part: part(P), arc: P.arc, s, k, t: 0, long: this.reel };
    }
    if (P.leg) {
      v[HY] -= 1.5 * k;
      v[UR] += s * 1.4 * k;
      v[LEAN] += s * 120 * k;
      v[NOD] += 120 * k;
      this.wind = max(0, this.wind - 0.04 * k);
      this.daze += 0.04 * k;
      this.worn += 0.06 * k * (1.4 - 0.8 * o.tough);
    } else if (P.body) {
      v[BOW] += 150 * k;
      v[HF] -= 1.9 * k;
      v[HY] -= 0.7 * k;
      v[UF] += 1.2 * k;
      if (P.arc === 'round') {
        v[LEAN] += s * 170 * k;
        v[HX] -= s * 0.8 * k;
      }
      this.wind = max(0, this.wind - 0.11 * k);
      this.daze += 0.09 * k;
      this.worn += 0.03 * k * (1.4 - 0.8 * o.tough);
    } else {
      if (P.arc === 'round') {
        v[FACE] -= s * 620 * k;
        v[TILT] -= s * 330 * k;
        v[TURN] -= s * 130 * k;
        v[UR] -= s * 1.5 * k;
        v[HX] -= s * 0.6 * k;
      } else if (P.arc === 'under') {
        v[NOD] -= 760 * k;
        v[BOW] -= 190 * k;
        v[HY] += 0.35 * k;
        v[UF] -= 1.7 * k;
      } else {
        v[NOD] -= 560 * k;
        v[BOW] -= 110 * k;
        v[UF] -= 1.8 * k;
        v[HF] -= 0.6 * k;
        v[FACE] -= s * 190 * k;
      }
      this.daze +=
        force * (0.98 - 0.46 * o.tough) * (0.8 + 0.5 * r() ** 2) * (1 + 0.45 * min(1.2, this.worn));
      this.worn += 0.045 * force * (1.4 - 0.8 * o.tough);
      this.face = min(1, this.face + 0.05 * force);
    }
    for (const h of this.hands) {
      h.v[1] -= 1.6 * k;
      h.v[0] += (r() - 0.5) * 2 * k;
    }
    this.#pushed(who, 0.5 * k + 0.9 * k * k);
    this.rest = max(this.rest, 0.1 + 0.3 * r());
    this.bout.tells('hit', who, force, part(P));
    const { throws } = this.bout.how;
    if (throws && throws.who === this.i && this.bout.round >= throws.round && k > 0.25)
      return this.falls(p, true);
    if (this.daze > 0.92 + 0.22 * o.heart || (P.body && this.wind < 0.05 && k > 0.45 && r() < 0.5))
      this.falls(p);
  }
  #pushed(who, by) {
    const d = hypot(this.x - who.x, this.z - who.z) || 1;
    this.vx += ((this.x - who.x) / d) * by * 1.7;
    this.vz += ((this.z - who.z) / d) * by * 1.7;
  }
  // As long as it still has them: the hands come down, or go up over the head, the knees give.
  #reels() {
    const { hit: H, to } = this;
    if (!H) return;
    const k = smooth(this.reel / 0.25) * H.k;
    to[HY] -= 0.09 * k + 0.05 * min(1, this.daze);
    if (H.part === 'body') {
      to[BOW] += 26 * k;
      to[UF] += 0.12 * k;
      to[NOD] += 10 * k;
    } else {
      to[UF] -= 0.1 * k;
      to[NOD] += 10 * k;
      to[LEAN] -= H.s * 6 * k;
      if (H.arc === 'round') to[FACE] -= H.s * 20 * k;
    }
    // dazed, they sway
    to[UR] += 0.12 * min(1, this.daze) * sin(this.t * 5.2);
  }
  // Down. Which way follows from what brought them down.
  falls(p, played = false) {
    const { P, hand } = p ?? { P: PUNCHES.cross, hand: 1 },
      s = hand ? -1 : 1,
      { r } = this,
      out = !played && this.daze > 1.12 + 0.5 * this.o.heart,
      name = P.leg ? 'buckles' : P.body
        ? r() < 0.6 ? 'folds' : 'buckles'
        : P.arc === 'round'
          ? out && r() < 0.5 ? 'spins' : r() < 0.55 ? 'fallsaside' : 'buckles'
          : P.arc === 'under' || r() < 0.55 ? 'fallsback' : r() < 0.5 ? 'sinks' : 'sitsdown'; // prettier-ignore
    this.mode = 'down';
    this.t = 0;
    this.punch = this.def = this.clinch = null;
    this.reel = 0;
    this.list.length = 0;
    this.count.downs++;
    // the feet slip on wet sand: they still go a little the way they were pushed
    this.actor = new Actor(name, { x: this.x, z: this.z, yaw: this.yaw, tall: this.o.tall, mirror: s > 0 });
    this.actor.pace = 0.9 + 0.2 * r(); // an Actor's own goes by how many there were before it: the same bout has to end the same
    this.actor.slide = [this.vx * 0.6, this.vz * 0.6];
    this.vx = this.vz = 0;
    const left =
      (played ? 0 : 1) *
      (this.o.heart * 1.15 +
        0.3 * this.o.tough +
        0.75 -
        this.worn * 0.62 -
        0.32 * this.count.downs * (1 - 0.6 * this.o.heart) -
        (out ? 0.3 : 0) -
        0.3 * r());
    this.lies = left > 0 ? 2.6 + 7 * clamp(1 - left, 0, 1) + 3 * r() : Infinity;
    this.bout.fell(this, left > 0, played);
  }
  #down(dt) {
    const A = this.actor;
    A.update(dt);
    // whoever falls against the ropes stays inside them; out from between people's feet they are helped, and that takes a moment
    const people = this.bout.how.wall === 'people',
      m = HALF - (people ? 0.6 : 0.25),
      k = people ? min(1, 2.5 * dt) : 1;
    A.o[0] -= k * (max(0, A.x - m) + min(0, A.x + m));
    A.o[1] -= k * (max(0, A.z - m) + min(0, A.z + m));
    if (this.t > this.lies && A.name !== 'getsup') {
      A.now('getsup');
      this.up = this.t + A.long / A.pace;
    }
    if (this.up && this.t > this.up) {
      this.up = null;
      this.x = A.x;
      this.z = A.z;
      this.yaw = A.yaw;
      this.actor = null;
      this.daze = min(this.daze, 0.45);
      this.bout.tells('up', this, 0);
      this.goes('corner');
    }
  }
  // ---------------------------------------------------------------- holding on
  #holds(dt) {
    const O = this.other,
      { to } = this;
    this.clinch.t += dt;
    to[UF] += 0.16;
    to[BOW] += 8;
    to[HY] -= 0.02;
    to[TURN] *= 0.3;
    to[FACE] = this.clinch.side * 34;
    to[TILT] = this.clinch.side * 12;
    // they lean on each other and shuffle round
    const a = atan2(this.x - O.x, this.z - O.z) + 0.25 * dt,
      mx = (this.x + O.x) / 2,
      mz = (this.z + O.z) / 2,
      d = this.D / 2 + (0.27 - this.D / 2) * (1 - exp(-dt * 4));
    this.x = mx + sin(a) * d;
    this.z = mz + cos(a) * d;
    this.wind = min(1, this.wind + dt * 0.035);
  }
  // ---------------------------------------------------------------- the feet
  #moves(dt, D) {
    const { o } = this,
      O = this.other;
    let on = 0;
    if (this.you) return this.#go(dt, this.you.on * 1.5, this.you.by * 1.3);
    if (this.away > 0) {
      this.away -= dt;
      on = -1.1;
    } else if (this.list.length || (this.punch && !this.punch.done)) {
      const P = PUNCHES[this.punch?.name ?? this.list[0]];
      on = clamp((D - P.near * (0.5 + 0.5 * o.tall) + 0.02) * 7, -0.4, 1.9);
    } else {
      const want = FAR + (this.style?.near ?? 0) + 0.15 * (0.5 - o.bold) + 0.12 * (1 - this.wind);
      on = clamp((D - want) * 2.2, -1, 0.75);
    }
    if ((this.turn = (this.turn ?? 0) - dt) < 0) {
      this.turn = 1.2 + 3 * this.r();
      if (this.r() < 0.45) this.circles *= -1;
      this.idle = this.r() < 0.3;
    }
    // with the ropes behind them they go round, and not back
    const back = max(abs(this.x), abs(this.z)) / HALF,
      by =
        this.circles * (this.idle ? 0.08 : 0.34 + 0.25 * o.quick) * (this.punch ? 0.3 : 1) +
        (back > 0.78 && on < 0 ? this.circles * 0.6 : 0);
    if (O.punch?.go && !O.punch.done) on = min(on, -0.2); // nobody walks into a foot or an elbow that is on its way
    if (O.reel > 0.2 && o.bold > 0.5 && this.wind > 0.4 && D > 0.9) on = max(on, 1.1);
    this.#go(dt, on * (0.6 + 0.4 * this.fresh), by * (0.5 + 0.5 * this.fresh));
  }
  #go(dt, on, by) {
    if (this.reel > 0.1) on = by = 0;
    const [x, z] = world(this.yaw, by, on),
      k = 1 - exp(-dt * (this.reel > 0 ? 4.5 : 8));
    this.vx += (x - this.vx) * k;
    this.vz += (z - this.vz) * k;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    // never through each other
    const O = this.other,
      dx = this.x - O.x,
      dz = this.z - O.z,
      d = hypot(dx, dz) || 1e-6;
    if (d < 0.52 && O.mode === 'box') {
      this.x += (dx / d) * (0.52 - d) * 0.5;
      this.z += (dz / d) * (0.52 - d) * 0.5;
      O.x -= (dx / d) * (0.52 - d) * 0.5;
      O.z -= (dz / d) * (0.52 - d) * 0.5;
    }
    // the ropes give, and send them back; people do not wait for that
    const m = HALF - 0.3;
    if (this.bout.how.wall === 'people') return this.#caught(dt, m);
    for (const [c, v] of [
      ['x', 'vx'],
      ['z', 'vz'],
    ]) {
      const over = abs(this[c]) - m;
      if (over <= 0) continue;
      const s = Math.sign(this[c]);
      this[v] -= s * over * 60 * dt;
      if (over > 0.16) this[c] = s * (m + 0.16);
      if (this[v] * s > 0.8) this.bout.tells('ropes', this, this[v] * s);
      this[v] *= exp(-dt * 6);
    }
  }
  // Where there are no ropes, people stand shoulder to shoulder. Whoever comes up against them is held off by hands, and thrown back in by the same hands:
  // a step or two that they did not mean to take, with the head left behind. Never down: nobody has paid to see that.
  #caught(dt, m) {
    const { v, r } = this;
    this.held = max(0, (this.held ?? 0) - dt);
    for (const [c, w] of [
      ['x', 'vx'],
      ['z', 'vz'],
    ]) {
      const over = abs(this[c]) - m;
      if (over <= 0) continue;
      const s = Math.sign(this[c]),
        fast = max(0, this[w] * s);
      if (over > 0.2) this[c] = s * (m + 0.2);
      this[w] -= s * over * 45 * dt;
      if (fast) this[w] *= exp(-dt * 7);
      // a moment of hands on their back before it comes, longer for whoever only leans there
      this.leant = (this.leant ?? 0) + dt * (1 + 5 * fast);
      if (this.leant < 0.22 || this.held > 0 || this.clinch) continue;
      const hard = min(1, 0.45 + 0.3 * r() + 0.35 * fast),
        aside = (r() - 0.5) * 1.1,
        [x, z] = c === 'x' ? [-s, aside] : [aside, -s],
        [right, on] = seen(this.yaw, x, z);
      this.leant = 0;
      this.held = 0.55 + 0.5 * r();
      this.vx = x * (1.7 + 1.5 * hard);
      this.vz = z * (1.7 + 1.5 * hard);
      this.punch = this.def = this.hit = null;
      this.list.length = 0;
      this.reel = max(this.reel, 0.2 + 0.16 * hard);
      v[HF] += 1.5 * on * hard;
      v[HX] += 1.1 * right * hard;
      v[UF] += 1.5 * on * hard;
      v[UR] += 1.6 * right * hard;
      v[NOD] -= 330 * on * hard;
      v[TILT] -= 200 * right * hard;
      v[HY] -= 0.5 * hard;
      for (const h of this.hands) h.v[1] -= 1.3 * hard;
      this.bout.tells('shoved', this, hard, [this.x, this.z]);
    }
    if (max(abs(this.x), abs(this.z)) < m) this.leant = max(0, (this.leant ?? 0) - dt);
  }
  // One foot after the other, each to where it belongs under them, and never both at once.
  #steps(dt) {
    if (this.punch?.go) return;
    const s = this.side,
      T = this.o.tall,
      v = hypot(this.vx, this.vz),
      home = i => {
        const front = i === +(s < 0), // the one in front
          [, , , on, wide] = this.style?.stand ?? [0, 0, 0, 0, 0],
          [x, z] = world(
            this.yaw,
            (i ? 1 : -1) * (0.13 + wide) * T + this.q[HX] * 0.3,
            (front ? 0.23 + on / 2 : -0.25 - on / 2) * T,
          );
        return [this.x + x + this.vx * 0.09, this.z + z + this.vz * 0.09];
      };
    this.feet.forEach((f, i) => {
      const [x, z] = home(i),
        G = this.feet[1 - i];
      if (f.t < 1) {
        f.t = min(1, f.t + dt / (v > 1.2 ? 0.13 : 0.17));
        const k = smooth(f.t);
        f.x = f.fx + (x - f.fx) * k;
        f.z = f.fz + (z - f.fz) * k;
        f.up = sin(PI * f.t) * min(0.07, 0.02 + 0.16 * hypot(x - f.fx, z - f.fz));
        return;
      }
      f.up = 0;
      const off = hypot(f.x - x, f.z - z);
      if (off > 0.9) ((f.x = x), (f.z = z)); // put down somewhere else altogether
      else if (off > (v > 0.25 ? 0.12 : 0.17) && G.t >= 0.75 && off >= hypot(G.x - home(1 - i)[0], G.z - home(1 - i)[1]) - 0.02) ((f.t = 0), (f.fx = f.x), (f.fz = f.z)); // prettier-ignore
    });
  }
  // ---------------------------------------------------------------- the body going after where it should be
  #springs(dt) {
    const { q, v, to } = this,
      weak = 0.72 + 0.28 * this.fresh;
    for (let i = 0; i < N; i++) {
      const w = QUICK[i] * weak * (this.reel > 0 ? 0.8 : 1);
      v[i] += (w * w * (to[i] - q[i]) - 1.7 * w * v[i]) * dt;
      q[i] += v[i] * dt;
    }
    q[HY] = clamp(q[HY], 0.5, 0.95);
    q[NOD] = clamp(q[NOD], -52, 40);
    q[FACE] = clamp(q[FACE], -62, 62);
    q[TILT] = clamp(q[TILT], -38, 38);
    q[BOW] = clamp(q[BOW], -24, 58);
  }
  // Where the hands want to be: before the face, at the side of the head, round the other one; and the one that strikes on its way.
  #arms(dt) {
    const { head, body } = this.at,
      s = this.side,
      T = this.o.tall,
      d = this.def?.t > 0 ? this.def : null,
      low = (1 - this.wind) * 0.13 + 0.05 * (1 - this.o.skill),
      { punch: p } = this;
    this.hands.forEach((h, i) => {
      const x = i ? 1 : -1,
        lead = x !== s,
        breathes = 0.012 * sin(this.beat + i * 2);
      if (p?.to && !p.go && p.hand === i && p.t < p.lands + 0.045) {
        this.#strikes(h, p, x, dt);
        return;
      }
      let to = lead
          ? [head[0] + x * 0.07, head[1] - 0.09 - low, head[2] + 0.27]
          : [head[0] + x * 0.1, head[1] - 0.12 - low * 0.7, head[2] + 0.13],
        w = 20;
      to[1] += breathes - (this.style?.stand[5] ?? 0);
      if (d?.kind === 'block' && d.side === x)
        ((to = [head[0] + x * 0.13, head[1] + 0.03, head[2] + 0.06]), (w = 32));
      else if (d?.kind === 'shell') ((to = [head[0] + x * 0.065, head[1] + 0.0, head[2] + 0.17]), (w = 30));
      else if (d?.kind === 'parry' && !lead)
        ((to = [head[0] - x * 0.02, head[1] - 0.03, head[2] + 0.3]), (w = 34));
      else if (d?.kind === 'low' && d.side === x)
        ((to = [body[0] + x * 0.16, body[1] + 0.02, body[2] + 0.12]), (w = 30));
      else if (d?.kind === 'pull' && lead) to[2] += 0.1;
      if (this.clinch) {
        const O = this.other,
          v = this.mine(O.out(O.at.body));
        to = [v[0] + x * 0.17, v[1] + (i === +(this.clinch.side > 0) ? 0.26 : 0.02), v[2] + 0.2];
        w = 14;
      } else if (this.reel > 0 && this.hit) {
        const k = this.hit.k;
        if (this.hit.part === 'body') to = [body[0] + x * 0.09, body[1] + 0.02, body[2] + 0.2];
        else if (this.o.skill < 0.3)
          to = [head[0] + x * 0.05, head[1] + 0.05, head[2] + 0.15]; // both arms over it
        else to = [head[0] + x * (0.16 + 0.12 * k), head[1] - 0.2 - 0.22 * k, head[2] + 0.2];
        w = 13;
      }
      w *= 0.65 + 0.35 * this.fresh;
      for (let c = 0; c < 3; c++) {
        h.v[c] = clamp(h.v[c] + (w * w * (to[c] - h.p[c]) - 1.8 * w * h.v[c]) * dt, -7, 7);
        h.p[c] += h.v[c] * dt;
      }
    });
  }
  // On its way: straight, round from the side with the elbow up, or up from below.
  #strikes(h, p, x, dt) {
    const u = min(1, p.t / p.lands),
      { arc } = p.P,
      to = this.#reaches(p.to, p.hand),
      a = p.from,
      load =
        arc === 'round'
          ? [x * 0.1, -0.05, -0.1]
          : arc === 'under'
            ? [x * 0.04, -0.3, -0.08]
            : [x * 0.02, -0.02, -0.07],
      by =
        arc === 'round'
          ? [x * (p.P.wild ? 0.42 : 0.3), 0.04, -0.04]
          : arc === 'under'
            ? [0, -0.3, 0.05]
            : [0, -0.01, 0],
      k = u < 0.32 ? 0 : ((u - 0.32) / 0.68) ** 1.6,
      l = smooth(u / 0.3) * (1 - k),
      was = [...h.p];
    for (let c = 0; c < 3; c++) {
      const s = a[c] + load[c] * l,
        m = (s + to[c]) / 2 + by[c];
      h.p[c] = (1 - k) ** 2 * s + 2 * k * (1 - k) * m + k * k * to[c];
      h.v[c] = p.t < p.lands ? clamp((h.p[c] - was[c]) / dt, -7, 7) * 0.4 : 0;
    }
  }
  // ---------------------------------------------------------------- not fighting: to the corner, on the stool, back to the line
  goes(mode) {
    this.mode = mode;
    this.proud = 0;
    this.t = 0;
    this.punch = this.def = this.clinch = null;
    this.list.length = 0;
    this.reel = 0;
  }
  #walks(dt) {
    const c = CORNERS[this.i],
      done = this.mode === 'won',
      sits = this.mode === 'corner' || this.mode === 'beaten',
      to = sits
        ? [c[0] * STOOL, c[1] * STOOL]
        : done
          ? [c[0] * 0.3, c[1] * 0.3]
          : [c[0] * LINE * 0.71, c[1] * LINE * 0.71],
      dx = to[0] - this.x,
      dz = to[1] - this.z,
      d = hypot(dx, dz),
      face = done ? this.yaw + (this.proud > PROUD ? 0.3 * dt : 0) : atan2(to[0], to[1]); // they look at the middle
    this.wind = min(1 - 0.35 * min(1, this.worn), this.wind + dt * 0.012);
    this.go = 0;
    if (d > 0.06) {
      const v = min(sits && this.daze > 0.3 ? 0.75 : 1.1, d / dt);
      this.x += (dx / d) * v * dt;
      this.z += (dz / d) * v * dt;
      this.go = v;
      this.yaw += wrap(atan2(-dx, -dz) - this.yaw) * (1 - exp(-dt * 7));
    } else this.yaw += wrap(face - this.yaw) * (1 - exp(-dt * 6));
    this.ready = d <= 0.06 && abs(wrap(face - this.yaw)) < 0.2;
    if (done && d <= 0.06) this.proud = (this.proud ?? 0) + dt;
  }
  // Begins to box from where they stand now.
  begins() {
    this.goes('box');
    this.rest = 0.5 + 1.5 * this.r();
    this.vx = this.vz = 0;
    this.v.fill(0);
    this.#stance();
    this.q.set(this.to);
    this.q[HY] = 0.94;
    this.q[BOW] = 2;
    this.places();
    this.hands.forEach((h, i) => ((h.p = [(i ? 1 : -1) * 0.2, 1.0 * this.o.tall, 0.15]), h.v.fill(0)));
    this.feet.forEach((f, i) => {
      const [x, z] = world(this.yaw, (i ? 1 : -1) * 0.1, 0);
      Object.assign(f, { x: this.x + x, z: this.z + z, up: 0, t: 1 });
    });
  }
  // Somebody plays this one: `you` is { on, by: where they want to go, -1 to 1; next: a blow, guard: the arms
  // are up, dodge: out of the way, by where they want to go }.
  #told(D) {
    const y = this.you;
    if (y.dodge) {
      y.dodge = false;
      const side = Math.sign(y.by) || 1,
        kind = abs(y.by) > 0.45 ? (this.r() < 0.6 ? 'slip' : 'weave') : y.on > 0.45 ? 'duck' : y.on < -0.45 ? 'pull' : null; // prettier-ignore
      if (kind)
        this.def = { kind, side, t: 0, long: { slip: 0.42, weave: 0.6, duck: 0.44, pull: 0.44 }[kind] };
    }
    if (y.guard && !this.punch && (!this.def || this.def.kind === 'shell'))
      this.def =
        this.def?.kind === 'shell'
          ? { ...this.def, t: min(this.def.t, 0.2) }
          : { kind: 'shell', side: 1, t: 0, long: 0.42 };
    if (y.next) {
      const n = y.next;
      y.next = null;
      if (this.wind > 0.04) this.throws(n);
    }
  }
  // ---------------------------------------------------------------- what is seen of it
  get look() {
    if (this.actor) return { ...this.actor.look, go: 0 };
    const { x, z, yaw } = this;
    if (this.mode === 'box') return { x, z, yaw, go: 0, plays: { made: this.made(), eases: true } };
    const o = { x, z, yaw, go: this.go ?? 0 };
    if (o.go) return o;
    if (this.mode === 'corner' || this.mode === 'beaten')
      return { ...o, act: 'sitting-idle', seat: [0.46, 0.14], sits: true };
    // first the arm goes up, for everybody to see, and then the rest of them
    if (this.mode === 'won' && !(this.proud > PROUD))
      return { ...o, plays: { name: 'armraised', t: this.proud ?? 0 } };
    return { ...o, act: this.mode === 'won' ? 'cheers' : 'idle-subtle' };
  }
  made() {
    const a = this.#made(),
      p = this.punch,
      T = this.o.tall,
      d = this.def;
    if (p?.go) {
      const { go: G } = p,
        b = (this.b ??= new Float64Array(63)),
        h = course(p.P.act).hips(G.at);
      pose(p.P.act, G.at, b, { mirror: G.s < 0, who: this.o.who ?? this.i, stretch: G.long });
      // from between the feet, where they themselves are now
      b[0] -= G.s * h[0];
      b[2] += h[2] * G.long;
      if (G.w >= 1) a.set(b);
      else over(a, b, G.w);
      const left = p.t < p.lands ? p.lands - p.t : (p.lands - p.t) * 0.7;
      if (p.aim) reach(a, G.e.by, p.hand, own(p.aim.map(v => v / T)), touching(left));
    } else if (d?.act && d.t > 0) {
      const b = (this.b ??= new Float64Array(63)),
        A = ACTS[d.act],
        left = d.lands - d.since,
        side = +(d.side > 0),
        foe = this.other.punch;
      pose(d.act, clamp(A.hits - left, 0.1, A.hits + 0.2), b, { mirror: !side, who: this.o.who ?? this.i });
      over(a, b, smooth(d.t / 0.12) * smooth((d.long - d.t) / 0.16), UPPER);
      // the forearm is where the blow is
      if (foe?.caught && foe.to) reach(a, 'arm', side, own(this.mine(this.other.out(foe.to)).map(v => v / T)), touching(foe.lands - foe.t)); // prettier-ignore
    }
    return this.#fades(a);
  }
  // Whatever was broken off goes over into what comes next, and does not snap.
  #fades(a) {
    const now = this.punch?.go ? this.punch : this.def?.act ? this.def : null;
    if (this.was && now !== this.was) {
      this.fade = { a: Float64Array.from(this.drawn), t: this.t };
      this.was = null;
    }
    if (now) this.was = now;
    const F = this.fade;
    if (F) {
      const k = (this.t - F.t) / 0.2;
      if (k >= 0 && k < 1) over(a, F.a, 1 - smooth(k));
      else this.fade = null;
    }
    (this.drawn ??= new Float64Array(63)).set(a);
    return a;
  }
  #made() {
    const { q, feet, hands, o } = this,
      T = o.tall,
      p = this.punch,
      foot = f => {
        const [r, on] = seen(this.yaw, f.x - this.x, f.z - this.z);
        return [r / T, f.up / T, on / T];
      },
      now = {
        at: 0,
        hips: [q[HX], q[HY], q[HF]],
        up: [q[UR], 1, q[UF]],
        front: [0, 0, 1],
        bend: [q[BOW], q[LEAN], q[TURN]],
        head: [q[NOD], q[TILT], q[FACE]],
        feet: feet.map(foot),
        hands: hands.map((h, i) => ({ x: i ? 1 : -1, from: null, to: h.p.map(v => v / T), far: 1 })),
        narrow: true,
        // the elbow goes up behind a hook, and stays down otherwise
        elbows: hands.map((_, i) => {
          const s = i ? 1 : -1,
            k =
              p?.hand === i && p.P.arc === 'round'
                ? smooth(p.t / p.lands / 0.6) * smooth((p.lands + p.back - p.t) / p.back)
                : 0;
          return [s * (0.35 + 0.9 * k), -1 + 1.15 * k, 0.1 - 0.35 * k];
        }),
      };
    return pose(now, 0, this.a, {});
  }
}
const UPPER = [9, 10, 5, 6, 7, 8, 11, 12]; // head, chest and arms
const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  unit = v => {
    const l = hypot(...v) || 1;
    return v.map(e => e / l);
  };

export class Bout {
  // how: { rounds: the most there are before somebody stops it, throws: { who, round }: that one has been paid to go down in that round, and stay there,
  // wall: 'people' when there are no ropes }
  constructor(seed, a, b, how = {}) {
    this.how = { rounds: 14, ...how };
    this.r = rng(hash(seed, 7, 3301)); // any number will do
    this.t = 0;
    this.left = 0;
    this.news = [];
    this.round = 0;
    this.over = null;
    this.men = [];
    this.men.push(new Boxer(this, 0, a, this.r), new Boxer(this, 1, b, this.r));
    this.stage = 'comes'; // comes to the line, boxes, rests, over
    for (const m of this.men) m.goes('line');
    this.since = 0;
  }
  tells(what, who, hard = 0, part) {
    if (this.news.length < 80) this.news.push({ what, who: who?.i, hard, part, t: this.t });
  }
  // Goes on by dt seconds, in steps that are always the same.
  step(dt) {
    this.left += dt;
    while (this.left >= STEP) {
      this.left -= STEP;
      this.#on(STEP);
    }
  }
  #on(dt) {
    this.t += dt;
    this.since += dt;
    const [a, b] = this.men;
    // who comes first changes, so that neither is always the quicker one
    for (const m of Math.round(this.t / STEP) & 1 ? [a, b] : [b, a]) m.step(dt);
    if (this.stage === 'comes' && a.ready && b.ready && this.since > 1.2) {
      this.round++;
      a.begins();
      b.begins();
      this.#is('boxes');
      this.tells('round', null);
    } else if (this.stage === 'boxes') {
      if (a.clinch && b.clinch && a.clinch.t > a.clinch.long) this.#parts();
    } else if (this.stage === 'falls' && this.since > 0.9) {
      const up = this.men.find(m => m.mode === 'box');
      up?.goes('corner');
      this.#is('rests');
    } else if (this.stage === 'rests' && this.since > REST) {
      const lost = this.men.find(m => m.mode === 'down');
      if (lost) this.#ends(1 - lost.i, 'knocked out');
      else {
        // somebody who has had enough says so; and after so many rounds others say it for them
        const worse = a.worn - 0.4 * a.o.heart > b.worn - 0.4 * b.o.heart ? a : b,
          paid = this.how.throws?.who;
        if (worse.i !== undefined && worse.worn > 1.05 + 0.75 * worse.o.heart && paid === undefined)
          this.#ends(1 - worse.i, 'given up');
        else if (this.round >= this.how.rounds)
          this.#ends(paid !== undefined ? 1 - paid : 1 - worse.i, 'stopped');
        else {
          for (const m of this.men) {
            m.goes('line');
            m.wind = min(1 - 0.35 * min(1, m.worn), m.wind + 0.12);
          }
          this.#is('comes');
        }
      }
    }
  }
  #is(stage) {
    this.stage = stage;
    this.since = 0;
  }
  fell(m, up, played) {
    this.tells('down', m, up ? 0.5 : 1);
    this.played ||= played;
    this.#is('falls');
    const o = m.other;
    o.clinch = null;
  }
  #ends(won, how) {
    this.over = { won, how, round: this.round, t: this.t, ...(this.played && { fixed: true }) };
    this.men[won].goes('won');
    if (this.men[1 - won].mode !== 'down') this.men[1 - won].goes('beaten');
    this.#is('over');
    this.tells('over', this.men[won], 1);
  }
  // One of them gives up of their own accord, or leaves.
  yields(i) {
    if (!this.over) this.#ends(1 - i, 'given up');
  }
  clinches(m) {
    const long = 1.1 + 1.6 * this.r(),
      side = this.r() < 0.5 ? -1 : 1;
    for (const o of this.men) {
      o.punch = o.def = null;
      o.list.length = 0;
      o.reel = 0;
      o.clinch = { t: 0, long, side };
    }
    this.tells('clinch', m);
  }
  #parts() {
    for (const m of this.men) {
      m.clinch = null;
      m.rest = 0.6 + 0.8 * this.r();
      m.away = 0.45;
      const [x, z] = world(m.yaw, 0, -1.5);
      m.vx = x;
      m.vz = z;
    }
  }
  // To the end, without anybody looking.
  run(most = 1500) {
    while (!this.over && this.t < most) {
      this.#on(STEP);
      this.news.length = 0;
    }
    return this.over ?? (this.#ends(+(this.men[0].worn > this.men[1].worn), 'stopped'), this.over);
  }
}

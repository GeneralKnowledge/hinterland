// Salmon going up a river. Each is on its own way and at its own pace, but all of them the same way at the same time: they come up from below, hold in the slack
// water under a fall with their heads to it, one drops back a little, comes on and leaps, and most fall back the first time and wait before they try again.
// One that leaps sets off others, so that leaps come in flurries. Above the fall they rest and swim on.
// They go when the water has risen after rain, in autumn, and use the wave at the foot of the fall to leap from: discoverwildlife.com/animal-facts/fish/how-do-salmon-make-it-upstream
import { swim } from './shoals.js';

const { sin, cos, hypot, atan2, max, min, floor, random, exp, sqrt } = Math,
  R = (a, b) => a + (b - a) * random(),
  G = 9.8;
// The dials: how many below one fall when it is at its height, metres a second on the way up, seconds a fish holds, how often a leap at a fall of
// `easy` metres comes off (the higher, the less), how much one leap sets off the others, how far back it goes for its run.
export const WAYS = { many: 18, pace: [0.45, 1.0], holds: [5, 45], luck: 0.62, easy: 0.5, never: 3.4, sets: 0.35, back: [1.5, 2.8] }; // prettier-ignore

export class Run {
  // shoals: who draws them and knows the depth. falls(x, z, r): [{ id, way: [{ x, z, y }], at }]: the middle of the water from below to above, a point for each
  // metre, y how high it stands there, and at which of them it falls. strong(): 0..1, how many are on their way now.
  constructor(shoals, { falls, strong = () => 1, ring = () => {}, slap = () => {}, reach = 46, ways = WAYS } = {}) {
    Object.assign(this, { shoals, falls, strong, ring, slap, reach, W: ways, near: new Map(), look: 0 });
  }
  get list() {
    return [...this.near.values()].flatMap(f => f.list);
  }
  // Where they leap now: [{ id, x, y, z, yaw, drop, n }], yaw the way they are going.
  runs() {
    return [...this.near.values()].filter(f => f.list.length).map(f => ({ id: f.id, ...f.foot, y: f.low, top: f.high, drop: f.high - f.low, n: f.list.length })); // prettier-ignore
  }
  // The next one to leap there, and in how many seconds it is over the edge: { t, b, x, y, z }.
  leap(id) {
    const f = this.near.get(id);
    let best = null;
    for (const b of f?.list ?? []) {
      const t = b.do === 'air' ? b.long2 * 0.6 - b.t : b.do === 'back' ? 1.6 + 0.45 : b.do === 'dash' ? b.left + 0.45 : 1e9; // prettier-ignore
      if (t > 0 && t < (best?.t ?? 9)) best = { t, b, x: f.foot.x, y: f.high + 0.35, z: f.foot.z };
    }
    return best;
  }
  #open(q) {
    const { way, at } = q,
      a = way[max(0, at - 2)],
      b = way[min(way.length - 1, at + 2)],
      f = { ...q, list: [], low: a.y, high: b.y, foot: { x: way[at].x, z: way[at].z, yaw: atan2(a.x - b.x, a.z - b.z) } }; // prettier-ignore
    const n = Math.round(this.W.many * this.strong() * (q.many ?? 1));
    for (let i = 0; i < n; i++) this.#one(f, i < n * 0.6 ? at - R(1, 7) : R(0, way.length - 1));
    return f;
  }
  #one(f, s = 0) {
    const p = this.#on(f, s),
      b = this.shoals.one('salmon', p.x, p.z, { yaw: p.yaw, at: s, side: 0, u: R(-1, 1), pace: R(...this.W.pace), do: 'up', t: 0, left: 0, tries: 0 }); // prettier-ignore
    f.list.push(b);
    return b;
  }
  // The place s metres along the way.
  #on(f, s) {
    const { way } = f,
      i = max(0, min(way.length - 2, floor(s))),
      k = s - i,
      [a, b] = [way[i], way[i + 1]];
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, y: a.y + (b.y - a.y) * k, yaw: atan2(a.x - b.x, a.z - b.z) }; // prettier-ignore
  }
  update(dt, who, speed = 0, others = []) {
    dt = min(dt, 0.1);
    if ((this.look -= dt) < 0) {
      this.look = 1;
      const strong = this.strong(),
        seen = new Set();
      for (const q of strong > 0.02 ? this.falls(who.x, who.z, this.reach) : []) {
        seen.add(q.id);
        if (!this.near.has(q.id)) this.near.set(q.id, this.#open(q));
      }
      for (const [k, f] of this.near) {
        if (!seen.has(k)) this.near.delete(k);
        else if (f.list.length < this.W.many * strong * (f.many ?? 1) - 0.5 && random() < 0.35) this.#one(f);
      }
    }
    for (const f of this.near.values()) {
      for (const b of f.list) this.#go(f, b, dt, who, speed, others);
      f.list = f.list.filter(b => !b.taken && !b.gone);
    }
    this.shoals.also = this.list;
  }
  #go(f, b, dt, who, speed, others) {
    const { W } = this,
      { at } = f,
      below = b.at < at;
    b.t += dt;
    if (b.do === 'air') return this.#air(f, b, dt);
    const p = this.#on(f, b.at),
      side = 0.75 * b.u * (f.half ?? 1.5),
      sx = cos(p.yaw) * side,
      sz = -sin(p.yaw) * side,
      scare = [who, ...others].find(q => hypot(q.x - b.x, q.z - b.z) < (q === who ? (speed > 0.4 ? 3 : 1.4) : (q.r ?? 2))); // prettier-ignore
    let v = 0,
      goal = b.at;
    if (scare && b.do !== 'dash') ((b.do = 'flee'), (b.t = 0), (b.away = below ? max(1, b.at - R(4, 9)) : min(f.way.length - 2, b.at + R(4, 9)))); // prettier-ignore
    if (b.do === 'flee') {
      goal = b.away;
      v = 3.4;
      if (Math.abs(b.at - goal) < 0.4 || b.t > 3) ((b.do = 'hold'), (b.t = 0), (b.left = R(6, 20))); // prettier-ignore
    } else if (b.do === 'up') {
      goal = b.at + 2;
      v = b.pace;
      const spot = at - 1.2 - 4.5 * b.seed;
      if (below && b.at > spot) ((b.do = 'hold'), (b.t = 0), (b.left = R(...W.holds))); // prettier-ignore
      // now and then one rests on the way
      else if (random() < dt * 0.06) ((b.do = 'hold'), (b.t = 0), (b.left = R(3, 9))); // prettier-ignore
      if (b.at > f.way.length - 2.2) b.fade = max(0, (b.fade ?? 1) - dt * 1.2);
      if (b.fade === 0) b.gone = true;
    } else if (b.do === 'hold') {
      // head to the current: only the tail goes, and it drifts from side to side
      v = 0;
      if (random() < dt * 0.25) b.u = max(-1, min(1, b.u + R(-0.5, 0.5)));
      if (b.t > b.left) {
        b.t = 0;
        b.do = below && b.at > at - 8 ? 'back' : 'up';
        b.run = at - 0.7 - R(...W.back);
      }
    } else if (b.do === 'back') {
      goal = b.run;
      v = 0.9;
      b.u *= 1 - dt; // to the middle, where most of the water comes down
      if (b.at < b.run + 0.15 || b.t > 4) ((b.do = 'dash'), (b.t = 0), (b.left = (at - 0.7 - b.at) / 4.2)); // prettier-ignore
    } else if (b.do === 'dash') {
      b.left -= dt;
      goal = at;
      v = 4.4;
      if (b.at > at - 0.75) return this.#jump(f, b);
    }
    const q = goal - b.at,
      step = max(-v * dt, min(v * dt, q));
    b.at = max(0, b.at + step);
    const n = this.#on(f, b.at),
      X = n.x + sx,
      Z = n.z + sz,
      c = this.shoals.deep(X, Z),
      wet = c.d > 0.14,
      k = 1 - exp(-dt * (b.do === 'dash' ? 20 : 3));
    // swim() turns it and works its tail; where it is comes from its way up the river
    const { x, z } = b,
      back = b.do === 'back' || (b.do === 'flee' && b.away < b.at);
    swim(b, -sin(n.yaw) * (back && b.do === 'flee' ? -1 : 1), -cos(n.yaw) * (back && b.do === 'flee' ? -1 : 1), max(0.25, v), 5, dt); // prettier-ignore
    b.stroke = max(b.stroke, b.do === 'hold' ? 0.3 : 0.5);
    b.x = x + ((wet ? X : n.x) - x) * k;
    b.z = z + ((wet ? Z : n.z) - z) * k;
    const d = this.shoals.deep(b.x, b.z);
    b.level = n.y;
    const down = min(max(0.12, (0.35 + 0.4 * b.seed) * d.d), max(0.1, d.d - 0.08));
    b.y += (n.y - (b.do === 'dash' ? 0.12 : down) - b.y) * (1 - exp(-dt * 5));
    b.pitch *= exp(-dt * 6);
    b.roll *= exp(-dt * 4);
  }
  // Out of the water: it either comes down above the fall, or against it and is washed back.
  #jump(f, b) {
    const { W } = this,
      drop = f.high - f.low,
      luck = drop >= W.never ? 0 : W.luck * min(1, (W.easy / max(0.2, drop)) ** 0.7) * (1 + 0.12 * b.tries),
      ok = random() < luck,
      top = f.low + drop * (ok ? 1 : R(0.3, 0.95)) + R(0.25, 0.6) * (ok ? 1 : 0.7),
      up = sqrt(2 * G * max(0.3, top - b.y)),
      end = ok ? f.high - 0.05 : f.low - 0.05,
      long2 = up / G + sqrt((2 * max(0.05, top - end)) / G);
    Object.assign(b, { do: 'air', air: true, t: 0, ok, up, y0: b.y, long2, from: b.at, to: ok ? f.at + R(1.4, 2.6) : f.at - R(0.6, 1.6), hit: false, tries: b.tries + 1, level: undefined, side: random() < 0.5 ? -1 : 1 }); // prettier-ignore
    this.ring(b.x, b.z, 1.1);
    this.slap(b, 0.5);
    for (const o of f.list) if (o.do === 'hold' && o.at < f.at && random() < W.sets) o.left = min(o.left, o.t + R(0.4, 3)); // prettier-ignore
  }
  #air(f, b, dt) {
    const k = min(1, b.t / b.long2),
      // one that fails strikes the falling water when it is as far as the edge, and drops
      u = b.ok ? k : k < 0.5 ? k * 1.5 : 0.75 + (k - 0.5) * 0.5,
      s = b.ok || u < 0.75 ? b.from + ((b.ok ? b.to : f.at + 0.1) - b.from) * (b.ok ? u : u / 0.75) : f.at + 0.1 + (b.to - f.at - 0.1) * ((u - 0.75) * 4), // prettier-ignore
      p = this.#on(f, s),
      side = 0.5 * b.u * (1 - 0.6 * k),
      vy = b.up - G * b.t;
    b.at = s;
    b.x = p.x + cos(p.yaw) * side;
    b.z = p.z - sin(p.yaw) * side;
    b.y = b.y0 + b.up * b.t - (G / 2) * b.t * b.t;
    b.yaw = p.yaw + (b.ok ? 0 : b.side * max(0, k - 0.45) * 2.6);
    b.pitch = atan2(vy, 3.2) * (b.ok ? 1 : 1 - 0.7 * k);
    b.roll = b.side * (b.ok ? 0.25 * sin(k * 5) : 2.2 * max(0, k - 0.4));
    b.beat += dt * 30;
    b.stroke = 1;
    b.bend = 0.75 * sin(b.t * 17) * (0.4 + 0.6 * k);
    if (b.t < b.long2) return;
    Object.assign(b, { do: b.ok ? 'up' : 'hold', air: false, t: 0, left: R(...this.W.holds), roll: b.roll * 0.4, y: p.y - 0.15, level: p.y }); // prettier-ignore
    if (b.ok) b.tries = 0;
    this.ring(b.x, b.z, 1.4);
    this.slap(b, b.ok ? 0.6 : 0.9);
  }
}

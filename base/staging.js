// A fight, or anything else that people do to one another, worked out beforehand to the hundredth of a second. Everybody is on their marks: where they are,
// what they hold and what flies through the air are pure sums of the time. So one can first let an arrow fly, ask where it will be at a moment, and put a blade
// there; and whatever is thrown leaves the hand when its spin brings the point round just as it arrives.
// (Fights that nobody has planned are brawl.js and battle.js.) staged.js draws what is worked out here; hinterland/film/duel_fight.js is the first one made.
//
// Places are [to the right, up, forwards] in metres, on flat ground, the same for everybody; whoever looks the other way has face: 180. Inside, as in moves.js,
// a body looks along -z.
//   Keys       a body's key poses, as acts.js has them, but told more briefly, with feet that stay where they were put
//   Man        one of them: Man.at(t) gives the finished pose and where both fists and what is in them are
//   Tumble     an arm, a leg or a head that has come off, on its way to where it comes to lie
//   Shot       an arrow; Fling: something thrown that turns over in the air and arrives as it should
import { PART, JOINT, OFF, Moves } from './moves.js';
import { ACTS } from './acts.js';
import { pose } from './acting.js';
import { add, sub, dot, cross, mix, unit, arm } from './grips.js';
import { AtWork, chest, shoulder, fist } from './atwork.js';

const { hypot, min, max, sin, cos, exp, sqrt, atan2, acos, abs, PI, round, floor } = Math,
  RAD = PI / 180,
  G = 9.81,
  UP = [0, 1, 0];
export const own = v => [v[0], v[1], -v[2]], // from these places into a body's own space, and back
  smooth = u => ((u = max(0, min(1, u))), u * u * (3 - 2 * u)),
  // forwards and to the right of somebody who faces that way, in degrees
  ahead = d => [sin(d * RAD), 0, cos(d * RAD)],
  aside = d => [cos(d * RAD), 0, -sin(d * RAD)];
const HOLD = {
  upper: hypot(...OFF[PART.foreR]),
  fore: hypot(...OFF[PART.handR]),
  palm: 0.062,
};

// ---- turns, as [x, y, z, w]
export const times = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] + a[1] * b[3] + a[2] * b[0] - a[0] * b[2],
    a[3] * b[2] + a[2] * b[3] + a[0] * b[1] - a[1] * b[0],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ],
  about = ([x, y, z], a) => ((a /= 2), [x * sin(a), y * sin(a), z * sin(a), cos(a)]),
  rot = (q, v) => {
    const t = cross(q, v).map(e => 2 * e),
      c = cross(q, t);
    return [v[0] + q[3] * t[0] + c[0], v[1] + q[3] * t[1] + c[1], v[2] + q[3] * t[2] + c[2]];
  },
  // the turn that takes +y along `way` and +x as near as it can to `edge`
  turnTo = (way, edge) => {
    const Y = unit(way);
    let X = add(edge, Y, -dot(edge, Y));
    if (hypot(...X) < 1e-3) X = cross(Y, abs(Y[1]) < 0.9 ? UP : [0, 0, 1]);
    X = unit(X);
    const Z = cross(X, Y),
      t = X[0] + Y[1] + Z[2];
    let q;
    if (t > 0) q = [Y[2] - Z[1], Z[0] - X[2], X[1] - Y[0], 1 + t];
    else if (X[0] > Y[1] && X[0] > Z[2]) q = [1 + X[0] - Y[1] - Z[2], Y[0] + X[1], Z[0] + X[2], Y[2] - Z[1]];
    else if (Y[1] > Z[2]) q = [Y[0] + X[1], 1 + Y[1] - X[0] - Z[2], Z[1] + Y[2], Z[0] - X[2]];
    else q = [Z[0] + X[2], Z[1] + Y[2], 1 + Z[2] - X[0] - Y[1], X[1] - Y[0]];
    const l = hypot(...q);
    return q.map(v => v / l);
  },
  slerp = (a, b, u) => {
    let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    const s = c < 0 ? -1 : 1;
    c = min(1, c * s);
    const o = acos(c),
      n = sin(o),
      [p, q] = n < 1e-4 ? [1 - u, u] : [sin((1 - u) * o) / n, sin(u * o) / n];
    return a.map((v, i) => v * p + b[i] * s * q);
  };
const taken = (a, i) => a.slice(3 + i * 4, 7 + i * 4);

// ---- a line through keys that goes on through them and never swings past one: keys [{ t, v: [...] }]
function through(list) {
  list.forEach((k, i) => {
    const a = list[i - 1],
      b = list[i + 1];
    k.go = k.v.map((v, c) => {
      if (!a || !b) return 0;
      const p = (v - a.v[c]) / (k.t - a.t),
        q = (b.v[c] - v) / (b.t - k.t);
      return p * q > 0 ? (2 * p * q) / (p + q) : 0;
    });
  });
  return list;
}
const find = (list, t) => {
  let i = 0;
  while (i < list.length - 1 && list[i + 1].t <= t) i++;
  const a = list[i],
    b = list[i + 1];
  return !b || t <= a.t ? [a, a, 0] : [a, b, (t - a.t) / (b.t - a.t)];
};
const flow = (a, b, u) => {
  if (a === b) return a.v;
  const h = b.t - a.t,
    u2 = u * u,
    u3 = u2 * u;
  return a.v.map((v, c) => v * (2 * u3 - 3 * u2 + 1) + a.go[c] * (u3 - 2 * u2 + u) * h + b.v[c] * (3 * u2 - 2 * u3) + b.go[c] * (u3 - u2) * h); // prettier-ignore
};

// ---- the key poses of one body
// key(t, { p: [right, forwards], h: how high the hips are, face: degrees to the right of straight ahead, lean: [forwards, to the right] as they face, so that
//   0.3 is a third as far as it is high; bend, head: as in acts.js; L, R: where a foot goes, [to the right, forwards, up] of where they are and as they face;
//   long: how many seconds that step takes; up, front: for whoever lies, instead of face and lean; drop: they fall to this key })
// Only what is named is a key; the rest goes on to wherever it is named next. A foot stays where it was put.
export class Keys {
  constructor() {
    this.keys = [];
    this.is = { p: [0, 0], h: 0.95, face: 0, lean: [0, 0] };
    this.feet = {};
    this.gaits = [];
  }
  key(t, o) {
    const { is } = this,
      k = { t };
    for (const n of ['p', 'h', 'face', 'lean']) if (o[n] !== undefined) is[n] = o[n];
    const f = ahead(is.face),
      r = aside(is.face);
    if (o.p || o.h !== undefined) k.hips = [is.p[0], is.h, is.p[1]];
    if (o.up) Object.assign(k, { up: o.up, front: o.front });
    else if (o.face !== undefined || o.lean) {
      const [a, b] = is.lean,
        up = unit([f[0] * a + r[0] * b, 1, f[2] * a + r[2] * b]);
      Object.assign(k, { up, front: unit(add(f, up, -dot(f, up))) });
    }
    for (const n of ['bend', 'head', 'drop', 'handL', 'handR']) if (o[n]) k[n] = o[n];
    for (const n of ['L', 'R'])
      if (o[n]) {
        const [a, b, up = 0] = o[n] === 'free' ? [] : o[n],
          c = 'foot' + n,
          to = o[n] === 'free' ? 'free' : o.at ? [a, up, b] : [is.p[0] + r[0] * a + f[0] * b, up, is.p[1] + r[2] * a + f[2] * b],
          was = this.feet[n]; // prettier-ignore
        if (was && t - was.t > (o.long ?? 0.3) + 0.02) this.keys.push({ t: t - (o.long ?? 0.3), [c]: was.v });
        k[c] = to;
        this.feet[n] = { t, v: to };
      }
    this.keys.push(k);
    return this;
  }
  // On foot to a place, from t0 to t1, in a recorded gait: up to speed in `a` metres a second a second, and slowing down in the last `slow` seconds.
  // on: how much of it is seen at the end: 0 if they stop, or 1 if the next thing happens at a full run. foot: which one comes down then, 0 or 0.5 of a stride.
  go(
    t0,
    t1,
    to,
    {
      clip = 'sprint',
      speed = 0.5,
      slow = 0.35,
      wide = 1.3,
      foot = 0,
      face,
      lean,
      h = 0.93,
      fade = [0.3, 0.25],
    } = {},
  ) {
    // prettier-ignore
    const from = [...this.is.p],
      d = [to[0] - from[0], to[1] - from[1]],
      long = t1 - t0,
      at = u => (u <= 0 ? 0 : u < speed ? (u * u) / (2 * speed) : u < long - slow ? speed / 2 + u - speed : speed / 2 + long - slow - speed + (slow ? (s => s - (s * s) / (2 * slow))(min(slow, u - long + slow)) : 0)), // prettier-ignore
      all = at(long),
      way = face ?? atan2(d[0], d[1]) / RAD;
    this.key(t0 + 0.22, { L: 'free', R: 'free', long: 0.22 });
    const n = max(3, round(long / 0.16));
    for (let i = 1; i <= n; i++) {
      const u = (long * i) / n,
        s = at(u) / all;
      this.key(t0 + u, { p: [from[0] + d[0] * s, from[1] + d[1] * s], h, ...(u >= 0.3 && !this.turned && { face: way, lean: lean ?? [0.12, 0] }) }); // prettier-ignore
      if (u >= 0.3) this.turned = true;
    }
    this.turned = false;
    this.key(t1, { face: way, lean: lean ?? [0.12, 0], L: 'free', R: 'free' });
    this.gaits.push({ t0, t1, clip, wide, foot, fade });
    return this;
  }
  get act() {
    return { in: 0.01, stays: true, keys: [...this.keys].sort((a, b) => a.t - b.t).reduce((l, k) => (l.at(-1)?.t === k.t ? Object.assign(l.at(-1), k) : l.push({ ...k }), l), []) }; // prettier-ignore
  }
}

// ---- one of them
// arms: { L: [...], R: [...] }, keys of what each fist does: { t, at: [right, up, forwards] of the middle between the shoulders, as the chest is turned,
//   way: which way what they hold points, pole: where the elbow points, w: 0 to 1, how much it is this and not what the body does by itself }.
//   { t, free: true }: by itself. { t, world: true, at, way }: at a place in the world. { t, by: (man, t) => ({ at, way, w }) }: worked out, in the world.
// looks: [{ t, to: a place, somebody, or null }]. jolts: [{ t, bend, head, k: how fast it dies away }]: what a blow does to them.
const ARMS = new Set(['armL', 'armR', 'foreL', 'foreR', 'handL', 'handR'].map(n => PART[n]));
const RATE = 100; // how often in a second a softened one is worked out
let serial = 0;
const HIGH = [10, 5, 6, 7, 8, 11, 12, 9];
let moves = null;
export class Man {
  constructor(name, keys, { arms = {}, looks = [], jolts = [], alive = [[-9, 1]] } = {}) {
    this.name = `${name}#${++serial}`;
    ACTS[this.name] = keys.act;
    Object.assign(this, { gaits: keys.gaits, looks, jolts, id: serial, work: new AtWork(serial) });
    this.alive = alive; // how much they breathe: [[from when, how much], ...]
    this.M = moves ??= new Moves();
    this.b = new Float64Array(63);
    this.arms = arms;
    // how far they have gone by then, a hundred times a second, for the length of their steps
    for (const o of this.gaits) {
      o.far = [0];
      let was = this.spot(o.t0);
      for (let t = o.t0 + 0.01; t < o.t1 + o.fade[1] + 0.02; t += 0.01) {
        const p = this.spot(t);
        o.far.push(o.far.at(-1) + hypot(p[0] - was[0], p[2] - was[2]));
        was = p;
      }
      o.all = o.far[min(o.far.length - 1, round((o.t1 - o.t0) * 100))];
    }
  }
  set arms(v) {
    this.was = null;
    this.hands = ['L', 'R'].map(n => {
      const list = (v[n] ?? [{ t: 0, free: true }]).map(k => ({ ...k, fixed: !!k.at && !k.world }));
      let run = [];
      const close = () => (run.length && through(run), (run = []));
      for (const k of list)
        if (k.fixed) {
          k.v = [...k.at, ...unit(k.way ?? [0, 0.4, 1]), ...(k.pole ?? [0, 0, 0]), k.w ?? 1];
          run.push(k);
        } else close();
      close();
      return list;
    });
  }
  // Where the middle of them is.
  spot(t) {
    const a = pose(this.name, t, this.b);
    return [JOINT[0][0] + a[0], JOINT[0][1] + a[1], -JOINT[0][2] - a[2]];
  }
  #body(t) {
    const { M } = this,
      a = pose(this.name, t, new Float64Array(63));
    this.running = 0;
    for (const o of this.gaits) {
      const w = smooth((t - o.t0) / o.fade[0]) * smooth((o.t1 + o.fade[1] - t) / o.fade[1]);
      if (w <= 0) continue;
      const n = max(0, min(o.far.length - 1.001, (t - o.t0) * 100)),
        s = o.far[floor(n)] + (o.far[floor(n) + 1] - o.far[floor(n)]) * (n % 1),
        long = M.long(o.clip),
        stride = M.pace(o.clip) * long * o.wide,
        c = M.stretch(M.sample(o.clip, (((s - o.all) / stride + o.foot + 40) % 1) * long, M.c), o.wide),
        f = rot(taken(a, 0), [0, 0, -1]),
        yaw = atan2(-f[0], -f[2]),
        q = about(UP, yaw),
        side = rot(q, [c[0], 0, c[2]]);
      c[0] = a[0] + side[0];
      c[1] += (a[1] + JOINT[0][1] - 0.93) * 0.5;
      c[2] = a[2] + side[2];
      for (let i = 0; i < 15; i++) {
        const v = times(q, taken(c, i));
        for (let j = 0; j < 4; j++) c[3 + i * 4 + j] = v[j];
      }
      M.mix(a, c, w);
      this.running = w;
    }
    // what is never quite still
    let live = 0;
    for (const [from, k] of this.alive) if (t >= from) live += (k - live) * smooth((t - from) / 0.5);
    if (live) {
      const h = this.id * 1.7;
      M.turn(a, HIGH, 0.012 * live * sin(t * 2.3 + h));
      M.turn(a, HIGH, 0.016 * live * sin(t * 0.9 + h * 2), 1);
    }
    for (const j of this.jolts) {
      const age = t - j.t;
      if (age <= 0 || age > 1.2) continue;
      const s = exp(-(j.k ?? 6.5) * age) * sin(15 * age) * 1.5 * RAD,
        turn = (parts, [bow, lean, turn]) => {
          const f = rot(taken(a, PART.chest), [0, 0, -1]),
            r = rot(taken(a, PART.chest), [1, 0, 0]);
          M.spin(a, parts, r, -bow * s);
          M.spin(a, parts, f, lean * s);
          M.spin(a, parts, UP, -turn * s);
        };
      if (j.bend) turn(HIGH, j.bend);
      if (j.head) turn([PART.head], j.head);
    }
    return a;
  }
  // The chest as something to measure from: the middle between the shoulders, and its own right, up and front.
  #frame(a) {
    const q = taken(a, PART.chest),
      l = hypot(...q);
    for (let i = 0; i < 4; i++) q[i] /= l;
    return { q, o: add(chest(a), rot(q, [0, OFF[PART.armL][1], 0])) };
  }
  // A place, or with way: true a direction, as an arm key wants it at that moment.
  seen(t, p, way) {
    const { q, o } = this.#frame(this.#body(t)),
      back = [-q[0], -q[1], -q[2], q[3]];
    return own(rot(back, way ? own(p) : sub(own(p), o)));
  }
  // The other way about.
  shown(t, p, way) {
    const { q, o } = this.#frame(this.soft && !this.inside ? this.#soft(t) : this.#body(t)),
      v = rot(q, own(p));
    return own(way ? v : add(v, o));
  }
  #reach(k, F, t) {
    if (k.by) {
      const r = k.by(this, t, F);
      return { at: own(r.at), way: own(r.way), pole: r.pole && own(r.pole), w: r.w ?? 1 };
    }
    if (!k.at) return null;
    if (k.world)
      return {
        at: own(k.at),
        way: own(unit(k.way ?? [0, 0.4, 1])),
        pole: k.pole && own(k.pole),
        w: k.w ?? 1,
      };
    return this.#from(k.v, F);
  }
  #from(v, { q, o }) {
    const pole = v.slice(6, 9),
      at = add(o, rot(q, own(v.slice(0, 3))));
    at[1] = max(at[1], 0.05); // a hand lies on the ground, not in it
    return {
      at,
      way: unit(rot(q, own(v.slice(3, 6)))),
      pole: hypot(...pole) > 0.05 ? rot(q, own(pole)) : null,
      w: v[9],
    };
  }
  // Once everything is worked out: nothing in a body starts or stops from one moment to the next, so what the keys leave of that is taken off, over a few
  // hundredths of a second. marks: the moments that have to stay as sharp as they are, because a blow lands then.
  soften(marks = [], wide = 0.028, sharp = 0.007) {
    this.soft = { marks, wide, sharp, done: new Map() };
    this.was = null;
    return this;
  }
  #soft(t) {
    const { marks, wide, sharp, done } = this.soft,
      off = marks.reduce((m, q) => min(m, abs(q - t)), 9),
      near = smooth((off - 0.015) / 0.1),
      k = sharp + (wide - sharp) * near,
      arms = k * (1 + 0.6 * near), // the lightest of a body, and the quickest to turn over
      a = new Float64Array(63),
      n0 = floor((t - 3 * arms) * RATE),
      n1 = floor((t + 3 * arms) * RATE) + 1,
      sign = new Float64Array(15).fill(1);
    let all = 0,
      was = null;
    for (let n = n0; n <= n1; n++) {
      let b = done.get(n);
      if (!b) {
        if (done.size > 4000) done.clear();
        const r = this.#sharp(n / RATE);
        b = Float64Array.from(r.a);
        b[0] = r.x;
        b[2] = -r.f;
        for (let i = 3; i < 63; i += 4) {
          const l = hypot(b[i], b[i + 1], b[i + 2], b[i + 3]);
          for (let j = 0; j < 4; j++) b[i + j] /= l;
        }
        done.set(n, b);
      }
      const d = ((n / RATE - t) / k) ** 2,
        w = exp(-0.5 * d),
        w2 = exp(-0.5 * d * (k / arms) ** 2);
      all += w;
      for (let i = 0; i < 3; i++) a[i] += w * b[i];
      for (let o = 0, i = 3; o < 15; o++, i += 4) {
        // the same turn has two signs: whichever is nearer to the moment before
        if (was && b[i] * was[i] + b[i + 1] * was[i + 1] + b[i + 2] * was[i + 2] + b[i + 3] * was[i + 3] < 0) sign[o] = -sign[o]; // prettier-ignore
        const s = sign[o] * (ARMS.has(o) ? w2 : w);
        for (let j = 0; j < 4; j++) a[i + j] += s * b[i + j];
      }
      was = b;
    }
    for (let i = 0; i < 3; i++) a[i] /= all;
    for (let i = 3; i < 63; i += 4) {
      const l = hypot(a[i], a[i + 1], a[i + 2], a[i + 3]);
      for (let j = 0; j < 4; j++) a[i + j] /= l;
    }
    return a;
  }
  at(t) {
    if (this.was?.t === t) return this.was;
    if (!this.soft) return this.#sharp(t);
    const a = this.#soft(t),
      x = a[0],
      f = -a[2];
    a[0] = a[2] = 0;
    // which way what is in a fist points is a turn of its own; it is asked of the unsoftened one, and only as far as the fist has not turned since
    const r = this.#sharp(t),
      hands = r.hands.map((h, i) => {
        const was = taken(r.a, PART.handL + i),
          now = taken(a, PART.handL + i),
          to = v => own(rot(now, rot([-was[0], -was[1], -was[2], was[3]], own(v))));
        return { ...h, at: own(fist(a, i, 0.017)), way: to(h.way), edge: to(h.edge) };
      });
    for (const h of hands) ((h.at[0] += x), (h.at[2] += f));
    return (this.was = { t, a, x, f, hands });
  }
  // Everything about them at a moment. a: the pose, as moves.js has it, with the middle of the hips over 0, 0; x, f: where that is. hands: [left, right], each
  // { at, way, edge } of what is in the fist, and miss: how far that is from where it was wanted.
  #sharp(t) {
    if (!this.soft && this.was?.t === t) return this.was;
    this.inside = true; // whatever is asked on the way is about the body before it is softened
    try {
      return this.#built(t);
    } finally {
      this.inside = false;
    }
  }
  #built(t) {
    const { M } = this,
      a = this.#body(t),
      F = this.#frame(a),
      right = rot(F.q, [1, 0, 0]),
      up = rot(F.q, UP),
      front = rot(F.q, [0, 0, -1]),
      hands = [0, 1].map(i => {
        const [p, q, u] = find(this.hands[i], t);
        let r;
        if (p.fixed && q.fixed) r = this.#from(flow(p, q, u), F);
        else {
          const P = this.#reach(p, F, t),
            Q = p === q ? P : this.#reach(q, F, t),
            s = p.ease === 'in' ? u * u : smooth(u);
          if (P && Q)
            r = { at: mix(P.at, Q.at, s), way: unit(slide(P.way, Q.way, s)), pole: slide(unit(P.pole ?? pole(i)), unit(Q.pole ?? pole(i)), s), w: P.w + (Q.w - P.w) * s }; // prettier-ignore
          else if (P || Q) r = { ...(P ?? Q), w: (P ?? Q).w * (P ? 1 - s : s) };
        }
        if (r?.w > 0.001) {
          const g = arm(shoulder(a, i), i ? 1 : -1, { at: r.at, way: r.way, r: 0.017, pole: r.pole ?? pole(i) }, { ...HOLD, right, up, ahead: front }); // prettier-ignore
          this.work.arm(M, a, i, g, r.w);
          r.miss = g.miss;
        }
        const thumb = unit(rot(taken(a, PART.handL + i), [0, 0, -1])),
          way = r?.w > 0.001 ? unit(slide(thumb, r.way, r.w)) : thumb;
        return {
          at: own(fist(a, i, 0.017)),
          way: own(way),
          edge: own(unit(rot(taken(a, PART.handL + i), [0, -1, 0]))),
          miss: r?.miss ?? 0,
        };
      });
    function pole(i) {
      return add(add(up.map(v => -v), right, i ? 0.5 : -0.5), front, -0.35); // prettier-ignore
    }
    this.#look(a, t);
    // where they stand is one thing, and the pose another
    const x = a[0],
      f = -a[2];
    a[0] = a[2] = 0;
    return (this.was = { t, a, x, f, hands });
  }
  #look(a, t) {
    if (!this.looks.length) return;
    const [p, q, u] = find(this.looks, t),
      n = taken(a, PART.chest),
      H = add(chest(a), rot(n, OFF[PART.head])),
      way = k => {
        let to = k.to;
        if (!to) return null;
        if (to instanceof Man) to = add(to.spot(t), [0, k.up ?? 0.55, 0]);
        const v = rot([-n[0], -n[1], -n[2], n[3]], sub(own(to), add(H, [0, 0.12, 0]))),
          yaw = max(-1.25, min(1.25, atan2(-v[0], -v[2]))),
          nod = max(-0.8, min(0.7, atan2(v[1], hypot(v[0], v[2]))));
        return times(times(n, about(UP, yaw)), about([1, 0, 0], nod));
      },
      P = way(p),
      Q = p === q ? P : way(q),
      now = taken(a, PART.head),
      // a glance is quick, however far apart the keys are
      s = smooth((t - q.t + 0.28) / 0.28),
      r = slerp(P ?? now, Q ?? now, p === q ? 0 : s);
    void u;
    for (let i = 0; i < 4; i++) a[3 + PART.head * 4 + i] = r[i];
  }
  // A part of them in the world, whatever it is: at, and its own turn; for what sticks in it.
  part(t, name) {
    const { a, x, f } = this.at(t),
      { M } = this;
    M.write(a, (this.out ??= new Float32Array(128)), 0);
    const i = PART[name] * 3;
    return { at: [M.at[i] + x, M.at[i + 1], -M.at[i + 2] + f], q: taken(a, PART[name]) };
  }
}
const slide = (a, b, u) => {
  // from one direction to another, round and not through
  const c = max(-1, min(1, dot(a, b))),
    o = acos(c),
    n = sin(o);
  if (n < 1e-3) return c > 0 ? mix(a, b, u) : u < 0.5 ? a : b;
  return add(a.map(v => (v * sin((1 - u) * o)) / n), b, sin(u * o) / n); // prettier-ignore
};

// ---- what flies
export const LONG = 0.74; // an arrow
// From a place through another, at so many metres a second: how fast each way.
export function aim(from, to, speed) {
  const T = hypot(...sub(to, from)) / speed;
  return { T, v: add(sub(to, from).map(q => q / T), UP, (G / 2) * T) }; // prettier-ignore
}
// An arrow, by where its point is. glance(t, ...) turns it aside there.
export class Shot {
  constructor(t0, from, v, long = LONG) {
    this.long = long;
    this.legs = [{ t: t0, p: from, v }];
    this.#land();
  }
  #land() {
    const { t, p, v } = this.legs.at(-1);
    this.end = t + (v[1] + sqrt(v[1] * v[1] + 2 * G * max(0, p[1] - 0.02))) / G;
  }
  // Its point at t, as it goes by itself.
  tip(t) {
    const l = this.legs.findLast(l => l.t <= t) ?? this.legs[0],
      s = min(t, this.end) - l.t;
    return { p: add(add(l.p, l.v, s), UP, (-G / 2) * s * s), v: add(l.v, UP, -G * s), l, s };
  }
  // A blade is in its way at t: `blade` the way it points, `sweep` how fast it moves there. What glances off goes on a good deal slower, turning over.
  glance(t, blade, sweep, keeps = 0.55) {
    const { p, v } = this.tip(t),
      face = add(v.map(q => -q), blade, dot(v, blade)), // prettier-ignore
      n = unit(add(unit(face), unit(sweep), 0.9)),
      out = add(add(v, n, -1.25 * dot(v, n)).map(q => q * keeps), sweep, 0.45); // prettier-ignore
    this.legs.push({ t, p, v: out, spin: 24, about: unit(cross(unit(v), n)), way: unit(v) });
    this.#land();
    return n;
  }
  // As a thing: where its end is, and which way it points.
  at(t) {
    const { p, v, l, s } = this.tip(t),
      { long } = this;
    if (!l.spin) {
      const way = unit(v),
        deep = t >= this.end ? 0.16 : 0;
      return { at: add(p, way, deep - long), way, edge: turnedBy(way, t * 30) };
    }
    // about its middle, and at last flat on the ground
    const flat = smooth((s - (this.end - l.t) + 0.25) / 0.25),
      w = rot(about(l.about, l.spin * s), l.way),
      way = unit([w[0], w[1] * (1 - flat) + 0.03 * flat, w[2]]),
      mid = add(p, l.way, -(long / 2) * (1 - smooth(s / 0.1)));
    return { at: add(mid, way, -long / 2), way, edge: turnedBy(way, l.t * 30) };
  }
}
// Something that comes off somebody, an arm, a leg or a head, from where and how it was at t0: { at, q }, q as Man.part has it. It goes through the air to each
// of `lands`, [[seconds later, place], ...], bouncing there, and rolls out to `rests`, [seconds later, place], where it lies turned as `q`; turns: how often it
// goes over on the way there, about the line square to its way.
export class Tumble {
  constructor(t0, { at, q }, { lands, rests, turns = 1, lies }) {
    Object.assign(this, { t0, legs: [], q1: lies });
    let was = [0, at];
    for (const l of [...lands, rests]) {
      const T = l[0] - was[0],
        air = l !== rests;
      this.legs.push({ t: was[0], T, p: was[1], air, v: add(sub(l[1], was[1]).map(c => c / T), UP, air ? (G / 2) * T : 0) }); // prettier-ignore
      was = l;
    }
    this.end = rests[0];
    const go = own(sub(rests[1], at));
    this.axis = unit(cross(UP, [go[0], 0, go[2]]));
    this.angle = turns * 2 * PI;
    this.q0 = times(about(this.axis, this.angle), q);
  }
  at(t) {
    const s = max(0, min(this.end, t - this.t0)),
      l = this.legs.findLast(l => l.t <= s),
      u = s - l.t,
      // rolling, it slows down until it lies
      k = l.air ? u : l.T * (1 - (1 - u / l.T) ** 2),
      w = 1 - (1 - s / this.end) ** 1.6;
    return {
      at: add(add(l.p, l.v, k), UP, l.air ? (-G / 2) * u * u : 0),
      q: times(about(this.axis, this.angle * (w - 1)), slerp(this.q0, this.q1, smooth(w))),
    };
  }
}
const turnedBy = (way, a) => {
  const x = unit(cross(way, abs(way[1]) < 0.9 ? UP : [1, 0, 0]));
  return add(x.map(v => v * cos(a)), cross(way, x), sin(a)); // prettier-ignore
};
// Something thrown at t0 as it was held then ({ at, way, edge }) which arrives at t1 with its point at `to`, pointing along `way`, after so many turns on the
// way there: how fast it goes and spins follows from that. balance: metres from the hand to where it balances; long: to its point; deep: how far it goes in.
// back: it turns the other way round. wag: it trembles where it stuck.
export class Fling {
  constructor(
    t0,
    held,
    t1,
    {
      to,
      way,
      edge = held.edge,
      turns = 1,
      balance = 0.2,
      long = 0.93,
      deep = 0.12,
      axis,
      back = false,
      wag = 0,
    },
  ) {
    // prettier-ignore
    const c0 = add(held.at, held.way, balance),
      w1 = unit(way),
      c1 = add(to, w1, deep - (long - balance)),
      T = t1 - t0;
    Object.assign(this, { t0, t1, T, balance, c0, wag });
    this.v = add(sub(c1, c0).map(q => q / T), UP, (G / 2) * T); // prettier-ignore
    const go = unit([c1[0] - c0[0], 0, c1[2] - c0[2]]);
    this.axis = axis ? unit(axis) : cross(UP, go).map(q => (back ? -q : q)); // over the top, forwards
    this.q0 = turnTo(held.way, held.edge);
    this.q1 = turnTo(w1, edge);
    // of all angles the one that leaves the least to be made up for in other ways
    let best = -2;
    for (let a = -PI; a < PI; a += 0.01) {
      const q = times(about(this.axis, -a), this.q1),
        c = abs(q.reduce((s, v, i) => s + v * this.q0[i], 0));
      if (c > best) ((best = c), (this.angle = a));
    }
    this.angle += 2 * PI * turns;
    this.astray = 2 * acos(min(1, best)); // radians
    this.last = times(about(this.axis, -this.angle), this.q1);
  }
  at(t) {
    const s = max(0, min(this.T, t - this.t0)),
      u = s / this.T;
    let q = times(about(this.axis, this.angle * u), slerp(this.q0, this.last, u));
    const age = t - this.t1;
    if (age > 0 && this.wag) q = times(about(this.axis, this.wag * exp(-5 * age) * sin(38 * age)), q);
    const way = rot(q, UP),
      c = add(add(this.c0, this.v, s), UP, (-G / 2) * s * s);
    return { at: add(c, way, -this.balance), way, edge: rot(q, [1, 0, 0]) };
  }
}
// Where a line [from, to] comes nearest to another: { d: how near, u: how far along the first }.
export function near([a, b], [c, d]) {
  let best = { d: 9 };
  for (let i = 0; i <= 40; i++) {
    const p = mix(a, b, i / 40),
      e = sub(d, c),
      u = max(0, min(1, dot(sub(p, c), e) / (dot(e, e) || 1))),
      l = hypot(...sub(p, add(c, e, u)));
    if (l < best.d) best = { d: l, u: i / 40, w: u, p };
  }
  return best;
}
export { add, sub, dot, cross, mix, unit };

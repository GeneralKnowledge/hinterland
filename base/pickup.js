// Two people get somebody who is hurt and alive off the ground: one kneels down to him while the other spreads a cloak between two poles beside him; they take him under the
// arms and under the knees, put him on it, and lift that between them. Or they carry him to a cart and lift him over its side. From then on he goes with it (Carried).
// Who does it, and when, is for whoever asks (borne.js, and hinterland/js/borne.js). Everything can be dropped at any moment: lets().
//   new Pickup(l, who, up, { cart, slot })   l: whoever lies there, { x, z, yaw, pose, how: { id, tall, lost } }, the pose as they are drawn now; who: two of
//                              { id, x, z, yaw, tall }, moved by it; cart: { x, z, yaw } if there is one, and slot -1 or 1, the side of it he is to lie on
//                              shuns: { x, z } of something large beside him, on whose side no litter can lie
//     step(dt)                 gives the look of each of the two
//     body                     { x, y, z, yaw }: where to draw him
//     write(moves, out, o)     after the crowd is drawn: his pose, for the row at o, where he is not yet lying as he likes
//     litter                   { x, y, z, yaw } or null
//     done                     they stand at both ends of it and can go; or he is on the cart
//   ends(litter, up, tall)     where the two stand who carry it: [in front, behind]
//   holds(litter, o)           what an entry of the crowd's list says to have its hands on the poles: { lifts }
import { Limp, stands } from './haul.js';
import { APART } from './heaves.js';
import { JOINT, OFF, PART, PARTS } from './moves.js';
import { rot, times } from './acting.js';
import { moved } from './solid.js';
import { hash } from './random.js';
import { WIDE, SAG, BED } from './litter.js';

const { min, max, hypot, sin, cos, atan2, sqrt, PI, abs } = Math,
  own = (id, n) => hash(id % 65521, n, 7417),
  smooth = u => ((u = max(0, min(1, u))), u * u * (3 - 2 * u)),
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  turns = (o, to, w) => (o.yaw += max(-w, min(w, wrap(to - o.yaw)))),
  FROM = [-1, 0, 0, 1, 2, 10, 10, 5, 6, 10, 0, 7, 8, 3, 4],
  ORDER = [0, 10, 1, 2, 3, 4, 13, 14, 5, 6, 7, 8, 11, 12, 9],
  AWAY = 0.78, // from him to the litter beside him
  LOW = 0.1,
  HIGH = 0.94, // of the poles, for whoever is 1 tall: arms nearly straight
  END = 1.22, // from its middle to whoever carries it
  WALK = 1.3,
  BINDS = 4.2, // seconds
  EASES = 1.7, // until he lies as he likes
  BESIDE = 0.98, // from the middle of a cart to the two who lift somebody on to it
  HEAVES = 1.5;

// ---- poses
const back = q => [-q[0], -q[1], -q[2], q[3]],
  add = (a, b) => a.map((v, i) => v + b[i]),
  qOf = (p, i) => [p[i * 8], p[i * 8 + 1], p[i * 8 + 2], p[i * 8 + 3]],
  mixq = (a, b, w) => {
    const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
    return mean(a, b, w, s);
  },
  mean = (a, b, w, s) => {
    const q = a.map((v, i) => v * (1 - w) + s * b[i] * w),
      l = hypot(...q) || 1;
    return q.map(v => v / l);
  };
// From one pose to another, joint by joint, so that no bone gets shorter or longer on the way. w: 0 is a, 1 is b. off: [x, y, z] that b is moved by.
// ways: an array kept from one frame to the next, so that whatever moves on in b meanwhile is always come to the same way round.
export function between(a, b, w, out, o, ways) {
  const J = [],
    Q = [],
    root = [a, b].map(p => add([p[4], p[5], p[6]], rot(qOf(p, 0), JOINT[0])));
  for (const i of ORDER) {
    // a limb that is not there any more
    if (hypot(...qOf(b, i)) < 0.9) {
      for (let c = 0; c < 8; c++) out[o + i * 8 + c] = b[i * 8 + c];
      Q[i] = Q[FROM[i]];
      J[i] = J[FROM[i]];
      continue;
    }
    const f = FROM[i],
      [u, v] = [a, b].map(p => (f < 0 ? qOf(p, i) : times(back(qOf(p, f)), qOf(p, i))));
    let q;
    if (ways) {
      const near = ways[i] ?? u,
        s = near.reduce((n, x, c) => n + x * v[c], 0) < 0 ? -1 : 1;
      ways[i] = v.map(x => s * x);
      q = mean(u, ways[i], w, 1);
    } else q = mixq(u, v, w);
    Q[i] = f < 0 ? q : times(Q[f], q);
    J[i] = f < 0 ? root[0].map((x, c) => x + (root[1][c] - x) * w) : add(J[f], rot(Q[f], OFF[i]));
    const r = rot(Q[i], JOINT[i]);
    for (let c = 0; c < 4; c++) out[o + i * 8 + c] = Q[i][c];
    for (let c = 0; c < 3; c++) out[o + i * 8 + 4 + c] = J[i][c] - r[c];
    out[o + i * 8 + 7] = b[i * 8 + 7];
  }
  for (let c = 0; c < 8; c++) out[o + 15 * 8 + c] = b[15 * 8 + c];
  return out;
}
// The same pose, for somebody drawn at `to` instead of at `from`: { x, y, z, yaw }.
export function seenFrom(pose, from, to, tall = 1) {
  const a = from.yaw - to.yaw,
    q = [0, sin(a / 2), 0, cos(a / 2)],
    X = (from.x - to.x) / tall,
    Z = (from.z - to.z) / tall,
    c = cos(to.yaw),
    s = sin(to.yaw),
    d = [c * X - s * Z, ((from.y ?? 0) - (to.y ?? 0)) / tall, s * X + c * Z],
    out = new Float32Array(pose);
  for (let i = 0; i < PARTS; i++) {
    out.set(times(q, qOf(pose, i)), i * 8);
    out.set(add(rot(q, [pose[i * 8 + 4], pose[i * 8 + 5], pose[i * 8 + 6]]), d), i * 8 + 4);
  }
  return out;
}

// ---- those who carry it
export const height = tall => HIGH * tall;
export function ends(l) {
  const s = sin(l.yaw),
    c = cos(l.yaw);
  return [1, -1].map(e => ({ x: l.x - s * END * e, z: l.z - c * END * e, yaw: l.yaw }));
}
export function holds(l, o) {
  const t = o.tall ?? 1,
    c = cos(o.yaw),
    s = sin(o.yaw),
    end = (o.x - l.x) * -sin(l.yaw) + (o.z - l.z) * -cos(l.yaw) > 0 ? -1 : 1, // which end of it they are at
    // along the poles as far as they stand from the middle
    far = min(1.32, abs((o.x - l.x) * sin(l.yaw) + (o.z - l.z) * cos(l.yaw)) + 0.02);
  return { lifts: { end: 'poles', grips: [-1, 1].map(k => {
    const x = l.x + cos(l.yaw) * k * WIDE + sin(l.yaw) * far * end - o.x,
      z = l.z - sin(l.yaw) * k * WIDE + cos(l.yaw) * far * end - o.z;
    return [(c * x - s * z) / t, (l.y - (o.y ?? 0)) / t, (s * x + c * z) / t];
  }) } }; // prettier-ignore
}
// Whoever lies on it goes with it. on: a litter, or a cart ({ x, y, z, yaw }) with slot; flip: the head to the front.
export const lying = (on, slot = 0, flip = false) =>
  slot
    ? { x: on.x + cos(on.yaw) * slot * 0.32 - sin(on.yaw) * 0.06, y: on.y + BED, z: on.z - sin(on.yaw) * slot * 0.32 - cos(on.yaw) * 0.06, yaw: on.yaw + (flip ? PI : 0) } // prettier-ignore
    : { x: on.x, y: on.y - SAG, z: on.z, yaw: on.yaw };

export class Pickup {
  constructor(l, who, up, { cart = null, slot = 1, life = 0.5, shuns = null } = {}) {
    Object.assign(this, { l, up, cart, slot, life, leg: 'comes', t: 0 });
    l.y = undefined;
    const at = (part, y) => {
        const p = moved(l.pose, 0, part, [0, y, 0]),
          T = l.how.tall ?? 1,
          c = cos(l.yaw),
          s = sin(l.yaw);
        return [l.x + (c * p[0] + s * p[2]) * T, l.z + (c * p[2] - s * p[0]) * T];
      },
      head = at(PART.head, 1.68),
      hips = at(PART.hips, 1.1);
    this.mid = { x: hips[0], z: hips[1] };
    // his feet go first
    this.along = atan2(head[0] - hips[0], head[1] - hips[1]);
    this.grips = [{ end: 'feet' }, { end: 'head' }];
    this.places = this.grips.map((h, i) => stands(l, h, who[i].id, who[i].tall ?? 1));
    // whoever is nearer to his head goes there
    const D = (a, b) => hypot(a.x - b.x, a.z - b.z),
      [p, q] = this.places;
    this.who = D(who[0], p) + D(who[1], q) > D(who[1], p) + D(who[0], q) ? [who[1], who[0]] : [...who];
    this.places = this.grips.map((h, i) => stands(l, h, this.who[i].id, this.who[i].tall ?? 1));
    // the litter lies on the side where the one who brings it comes from
    const [o] = this.who,
      of = q => Math.sign((q.x - this.mid.x) * cos(this.along) - (q.z - this.mid.z) * sin(this.along)) || 1,
      side = shuns && D(shuns, this.mid) < 3.2 ? -of(shuns) : of(o);
    this.side = side;
    this.spot = cart ? null : { x: this.mid.x + side * AWAY * cos(this.along), z: this.mid.z - side * AWAY * sin(this.along), yaw: this.along }; // prettier-ignore
    this.litter = null;
    this.looks = [{}, {}];
  }
  get done() {
    return this.leg === 'done';
  }
  get body() {
    if (this.on) return lying(this.on(), this.cart ? this.slot : 0, this.flip);
    const { l } = this;
    return { x: l.x, y: this.up(l.x, l.z), z: l.z, yaw: l.yaw };
  }
  #next(leg) {
    this.leg = leg;
    this.t = 0;
  }
  // One of them walks to a place. Whether they are there and face the right way.
  #walks(o, p, dt, v = WALK) {
    const x = p.x - o.x,
      z = p.z - o.z,
      d = hypot(x, z),
      far = min(d, v * dt);
    if (d > 0.02) {
      o.x += (x / d) * far;
      o.z += (z / d) * far;
      turns(o, d > 0.35 ? atan2(-x, -z) : p.yaw, 6 * dt);
      return false;
    }
    turns(o, p.yaw, 5 * dt);
    return abs(wrap(p.yaw - o.yaw)) < 0.08;
  }
  // Round him, and not over him.
  #round(o, p, dt) {
    const { mid } = this,
      a = atan2(o.x - mid.x, o.z - mid.z),
      b = atan2(p.x - mid.x, p.z - mid.z),
      off = wrap(b - a);
    if (abs(off) < 0.7 || hypot(o.x - p.x, o.z - p.z) < 0.5) return this.#walks(o, p, dt);
    const r = max(1.15, min(1.6, hypot(o.x - mid.x, o.z - mid.z))),
      n = a + Math.sign(off) * 0.6;
    if (hypot(o.x - mid.x, o.z - mid.z) > 2.2) return (this.#walks(o, { x: mid.x + sin(a) * 1.5, z: mid.z + cos(a) * 1.5, yaw: o.yaw }, dt), false); // prettier-ignore
    this.#walks(o, { x: mid.x + sin(n) * r, z: mid.z + cos(n) * r, yaw: o.yaw }, dt);
    return false;
  }
  step(dt) {
    const { who, l, up } = this,
      [f, h] = who;
    this.t += dt;
    this.dt = dt;
    this.looks = [{}, {}];
    this[`_${this.leg}`]?.(dt, f, h);
    for (const o of who) o.y = up(o.x, o.z);
    if (this.limp) {
      const list = who.map((o, i) => (this.lists[i] = Object.assign(this.lists[i], { id: o.id, x: o.x, z: o.z, y: o.y, yaw: o.yaw, tall: o.tall ?? 1, lifts: this.grips[i] }))); // prettier-ignore
      this.limp.step(dt, list);
      list.forEach((o, i) => (this.looks[i] = { lifts: o.lifts }));
      if (this.leg === 'lowers' && this.limp.low) this.#lets();
    }
    return who.map((o, i) => ({ o, look: this.looks[i] }));
  }
  _comes(dt, f, h) {
    const near = { x: this.places[1].x, z: this.places[1].z, yaw: this.places[1].yaw },
      { spot } = this,
      there = [
        this.#round(f, spot ? { x: spot.x + this.side * 0.62 * cos(spot.yaw), z: spot.z - this.side * 0.62 * sin(spot.yaw), yaw: atan2(cos(spot.yaw) * this.side, -sin(spot.yaw) * this.side) } : this.places[0], dt), // prettier-ignore
        this.#round(h, near, dt),
      ];
    if ((there[0] && there[1]) || this.t > 25) this.#next('binds');
  }
  // The one is down with him, and looks how bad it is; the other spreads the cloak.
  _binds() {
    const k = smooth(this.t / 0.7) * smooth((BINDS - this.t) / 0.7),
      [f, h] = this.who;
    this.looks = [f, h].map((o, i) => ({ ducks: { deep: (i || this.spot ? 1.15 : 0.5) * k }, act: i || this.spot ? 'interact' : 'idle-a' })); // prettier-ignore
    // it is there once whoever has it is down with it
    if (this.spot && this.t > 0.9)
      this.litter ??= { ...this.spot, y: this.up(this.spot.x, this.spot.z) + LOW };
    if (this.t > BINDS) this.#next('takes');
  }
  _takes(dt, f, h) {
    const there = [this.#round(f, this.places[0], dt), this.#round(h, this.places[1], dt)];
    if (!(there[0] && there[1]) && this.t < 12) return;
    this.lists = [{}, {}];
    this.limp = new Limp(this.l, this.up, this.life);
    this.#next('bears');
  }
  _bears(dt, f, h) {
    if (!this.limp.ready) return;
    this.spot ? this.#over(dt, f, h) : this.#carries(dt, f, h);
  }
  // Sideways, a step or two, until he is over it.
  #over(dt, f, h) {
    const m = this.limp.middle,
      x = this.spot.x - m.x,
      z = this.spot.z - m.z,
      d = hypot(x, z),
      v = min(d, 0.42 * min(1, 0.3 + this.t) * dt);
    if (d < 0.05 || this.t > 15) {
      this.limp.lower();
      return this.#next('lowers');
    }
    for (const o of [f, h]) {
      o.x += (x / d) * v;
      o.z += (z / d) * v;
    }
  }
  // The way with the least turning about: from behind along the cart, or from in front, on this side of it or on that; the feet always go first.
  #route(C, f, h) {
    const s = sin(C.yaw),
      c = cos(C.yaw),
      at = (side, u, out = BESIDE) => ({ x: C.x + side * out * c + u * s, z: C.z - side * out * s + u * c });
    let best = null;
    for (const by of [-1, 1])
      for (const dir of [1, -1]) {
        const along = ((f.x + h.x) / 2 - C.x) * s + ((f.z + h.z) / 2 - C.z) * c,
          way = [at(by, 1.9 * dir), at(by, -0.06 * dir)];
        if (along * dir < 1.6) way.unshift(at(by, 2.6 * dir, 2.4)); // first past it, well clear of the wheels
        let yaw = atan2(h.x - f.x, h.z - f.z),
          p = f,
          cost = ((f.x - C.x) * c - (f.z - C.z) * s) * by < 0 ? 4 : 0; // round to the other side
        for (const q of way) {
          const to = atan2(p.x - q.x, p.z - q.z);
          cost += hypot(q.x - p.x, q.z - p.z) + 1.8 * abs(wrap(to - yaw));
          [yaw, p] = [to, q];
        }
        if (!best || cost < best.cost) best = { cost, by, dir, way };
      }
    this.by = best.by;
    this.flip = best.dir < 0;
    return best.way;
  }
  // To the side of the cart, the feet first, and along it.
  #carries(dt, f, h) {
    const { cart: C } = this;
    this.way ??= this.#route(C, f, h);
    // the two of them and he between them, as one: they turn about the middle, and go the way they face
    const c = (this.c ??= { x: (f.x + h.x) / 2, z: (f.z + h.z) / 2, yaw: atan2(h.x - f.x, h.z - f.z), t: 0 }),
      [p, then] = this.way,
      d = hypot(p.x - c.x, p.z - c.z);
    c.t += dt;
    if (d < (then ? 0.35 : 0.05)) {
      this.way.shift();
      if (this.way.length) return;
      this.from = { ...this.body };
      this.limp.rest();
      this.held = this.shown ?? this.l.pose;
      this.limp = null;
      this.eased = 0;
      this.on = () => ({ ...C, y: C.y ?? this.up(C.x, C.z) });
      return this.#next('heaves');
    }
    const last = !then && d < 0.5, // the last of it sideways or backwards, as it comes
      off = last ? 0 : wrap(atan2(c.x - p.x, c.z - p.z) - c.yaw);
    if (last) turns(c, this.cart.yaw + (this.flip ? PI : 0), 0.7 * dt);
    c.yaw += max(-1, min(1, off * 2)) * 0.8 * dt;
    const v = min(d, 0.85 * min(1, 0.2 + 0.8 * c.t) * max(0, cos(off)) ** 2 * (last ? 0.6 : 1) * dt),
      yaw = last ? atan2(c.x - p.x, c.z - p.z) : c.yaw;
    c.x -= sin(yaw) * v;
    c.z -= cos(yaw) * v;
    [f, h].forEach((o, i) => {
      const e = i ? -APART / 2 : APART / 2,
        x = c.x - sin(c.yaw) * e - o.x,
        z = c.z - cos(c.yaw) * e - o.z,
        l = hypot(x, z),
        k = l ? min(1, (1.2 * dt) / l) : 0;
      o.x += x * k;
      o.z += z * k;
      turns(o, c.yaw, 3 * dt);
    });
  }
  // He is down on it, and they let go.
  #lets() {
    this.from = { ...this.body };
    this.limp.rest();
    this.held = this.shown ?? this.l.pose;
    this.limp = null;
    this.on = () => this.litter;
    this.eased = 0;
    this.#next('ends');
  }
  _heaves(dt, f, h) {
    const { cart: C, by } = this;
    // both turn to it, and reach over its side
    for (const o of [f, h]) turns(o, atan2(by * cos(C.yaw), -by * sin(C.yaw)), 4 * dt);
    this.eased = this.t;
    if (this.last && this.t < HEAVES)
      this.looks = [f, h].map((o, i) => ({ lifts: { end: 'poles', grips: this.#under(o, i ? [[PART.chest, 0.15, 1.38], [PART.chest, -0.15, 1.38]] : [[PART.thighL, -0.09, 0.55], [PART.thighR, 0.09, 0.55]]) } })); // prettier-ignore
    if (this.t > HEAVES + 0.5) this.#next('done');
  }
  // Where on him their hands are.
  #under(o, list) {
    const { l, last } = this,
      T = l.how.tall ?? 1,
      t = o.tall ?? 1,
      B = this.body,
      at = list
        .map(([part, x, y]) => {
          const p = moved(last, 0, part, [x, y, 0.06]).map(v => v * T),
            X = B.x + cos(B.yaw) * p[0] + sin(B.yaw) * p[2] - o.x,
            Z = B.z + cos(B.yaw) * p[2] - sin(B.yaw) * p[0] - o.z;
          return [(cos(o.yaw) * X - sin(o.yaw) * Z) / t, (B.y + p[1] - (o.y ?? 0)) / t, (sin(o.yaw) * X + cos(o.yaw) * Z) / t]; // prettier-ignore
        })
        .sort((a, b) => a[0] - b[0]);
    // as far as they reach with a little bow, and no further: the last of it he goes by himself
    return at.map((p, i) => {
      const s = [i ? 0.185 : -0.185, 1.36, -0.16],
        v = p.map((x, c) => x - s[c]),
        k = min(1, 0.53 / hypot(...v));
      return s.map((x, c) => x + v[c] * k);
    });
  }
  // They walk to its ends, and take it up together.
  _ends(dt, f, h) {
    this.eased += dt;
    const E = ends(this.litter),
      way = (o, p) => {
        const s =
          Math.sign((o.x - this.litter.x) * cos(this.along) - (o.z - this.litter.z) * sin(this.along)) || 1;
        // round the outside of it
        return abs((o.x - this.litter.x) * cos(this.along) - (o.z - this.litter.z) * sin(this.along)) < 0.45 || hypot(o.x - p.x, o.z - p.z) < 0.75 // prettier-ignore
          ? this.#walks(o, p, dt, 1)
          : (this.#walks(o, { x: p.x + s * 0.5 * cos(this.along), z: p.z - s * 0.5 * sin(this.along), yaw: p.yaw }, dt, 1), false); // prettier-ignore
      },
      there = [way(f, E[0]), way(h, E[1])];
    if ((there[0] && there[1] && this.eased > EASES) || this.t > 10) this.#next('lifts');
  }
  _lifts(dt, f, h) {
    const up = min(height(f.tall ?? 1), height(h.tall ?? 1)),
      g = this.up(this.litter.x, this.litter.z);
    this.eased += dt;
    [f, h].forEach((o, i) => turns(o, ends(this.litter)[i].yaw, 4 * dt));
    const k = smooth((this.t - 0.8) / 1.5);
    this.litter.y = g + LOW + (up - LOW) * k;
    const reach = smooth(this.t / 0.7);
    this.looks = [f, h].map(o => {
      const L = holds(this.litter, o);
      // the hands go down to it first
      L.lifts.grips = L.lifts.grips.map(([x, y, z], i) => [x + (i ? 0.02 : -0.02) * (1 - reach), y + (0.86 - y) * (1 - reach), z]); // prettier-ignore
      return L;
    });
    if (this.t > 2.5) this.#next('done');
  }
  _done(dt, f, h) {
    this.eased += dt;
    if (this.litter) this.looks = [f, h].map(o => holds(this.litter, o));
  }
  // At any moment: hands off. l has the pose he lies in then.
  lets() {
    if (this.limp) this.limp.rest();
    this.limp = null;
    this.leg = 'dropped';
    return this.l;
  }
  write(moves, out, o) {
    if (this.limp) {
      this.limp.write(out, o);
      // an elbow that goes over to its other side takes a moment for it
      const now = Float32Array.from(out.subarray(o, o + PARTS * 8));
      if (this.shown) between(this.shown, now, 1 - Math.exp(-20 * this.dt), out, o);
      this.shown = Float32Array.from(out.subarray(o, o + PARTS * 8));
      return out;
    }
    if (!this.on) {
      if (this.l.pose) out.set(this.l.pose, o);
      return out;
    }
    const long = this.cart ? HEAVES : EASES;
    if (this.eased > long) return out;
    const u = smooth(this.eased / long),
      to = this.body,
      a = seenFrom(this.held, this.from, to, this.l.how.tall ?? 1),
      b = Float32Array.from(out.subarray(o, o + PARTS * 8));
    // over the side of the cart, not through it
    if (this.cart) for (let i = 0; i < PARTS; i++) a[i * 8 + 5] += 0.42 * min(1, u * 2.4);
    between(a, b, this.cart ? smooth((u - 0.12) / 0.88) : u, out, o, (this.ways ??= []));
    if (this.last)
      between(
        this.last,
        Float32Array.from(out.subarray(o, o + PARTS * 8)),
        1 - Math.exp(-20 * this.dt),
        out,
        o,
      );
    this.last = Float32Array.from(out.subarray(o, o + PARTS * 8));
    return out;
  }
}

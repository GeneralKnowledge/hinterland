// What goes on behind and between the lines of a long battle, as movements: a tired man steps back through the gap while a fresh one steps past him, helpers wait,
// run in low, and get somebody out under a raised shield. Who does it, and when, is for whoever asks (battle.js).
// Everything here follows from where the others really stand at this moment and from who they are, so nobody does it like the next one. Nothing has to run to its
// end: whoever is hit, called off or gone is simply no longer asked for, and goes on from the pose they are in.
// A look is what an entry of the crowd's list takes: ward, ducks, drags, act ... Give it on, and leave out what it no longer says.
//   swap(t, front, rear)          t seconds after they were told: { long, done, front: { x, z, yaw, look }, rear: the same }, for the one who goes back and the one who comes
//                                 Until the last file is through he keeps that look, the shield close; then waits(id, t, { tired: 1 })
//   starts(file, seed)            when that file of a row begins, in seconds: every other one first, so that there is room between those who still stand
//   waits(id, t, { tired, low })  the look of somebody behind the line
//   runs(id, { board })           the look of somebody on their way in or out, low; board: they have a shield
//   new Rescue(l, who, up, { foe, life })  one or two helpers and somebody lying there (l as in haul.js)
//     places          where each of them has to stand first, { x, z, yaw }, in the order of `who`
//     step(dt, to)    from when they are there. to: { x, z }, or nothing while they should stay. Moves them, and gives the look of each
//     lower(), low    they let them down, and can let go
//     lets()          at any moment: hands off. l has the pose they lie in then
//     write(out, o)   the pose of whom they have, for the row at o
import { hash } from './random.js';
import { APART, Limp, beside, choose, pace, stands, way, ways } from './haul.js';

const { sin, cos, min, max, hypot, atan2, PI, abs, floor } = Math,
  smooth = u => ((u = max(0, min(1, u))), u * u * (3 - 2 * u)),
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  own = (id, n) => hash(id % 65521, n, 7351),
  turns = (o, to, w) => (o.yaw += max(-w, min(w, wrap(to - o.yaw))));

// ---- one out, one in
const WIDE = 0.25, // how far whoever goes back keeps to their side, behind the shield, when they pass
  WIDER = 0.4; // and whoever comes: with the shield down at the left it takes no room, and there is a neighbour on either side
// front, rear: { x, z, yaw, id, board }, the places as they are now: they may move. side: 1 the one who goes back keeps to his right, -1 to his left.
// At 0.9 m from one to the next, and 0.95 to the one behind, nobody touches a neighbour; as close as in a wall (0.78) a shield brushes one now and then.
export function swap(t, front, rear, { side } = {}) {
  const h = n => own(front.id * 7 + rear.id, n),
    // with shields the fresh one comes past on the other's right, where there is none
    s = side ?? (front.board || rear.board || h(1) < 0.5 ? -1 : 1),
    long = 1.45 + 0.6 * h(2),
    // the fresh one is on the way as soon as there is a gap, and then neither is far ahead
    u = smooth((t - 0.12 - 0.1 * h(3)) / (long - 0.3)),
    v = smooth((t - 0.04 - 0.16 * h(4)) / (long - 0.24)),
    bx = (rear.x - front.x) / 2,
    bz = (rear.z - front.z) / 2,
    l = hypot(bx, bz) || 1,
    [rx, rz] = [cos(front.yaw), -sin(front.yaw)],
    // aside is square to the way between the two, on that side of him
    k = Math.sign((bz / l) * rx - (bx / l) * rz) || 1,
    [ax, az] = [(k * bz) / l, (-k * bx) / l],
    mx = front.x + bx,
    mz = front.z + bz,
    at = (u, way) => {
      const c = cos(PI * u) * way,
        w = sin(PI * u) * ((way > 0 ? WIDE : WIDER) + 0.03 * h(5)) * s * way;
      return { x: mx - bx * c + ax * w, z: mz - bz * c + az * w };
    },
    p = at(u, 1),
    q = at(v, -1),
    up = 0.72 + 0.12 * h(9), // when the shield comes up
    twist = 0.1 * h(6),
    turned = wrap(rear.yaw - front.yaw),
    holds = (o, high) => ({ shield: !!o.board, through: true, side: 0, high });
  return {
    long,
    done: t >= long,
    front: {
      ...p,
      // the shoulder that is nearer to the other goes back, and the shield with it
      yaw: front.yaw + turned * u - s * twist * sin(PI * u),
      look: { ward: holds(front, 0.55 - 0.5 * u), ducks: u > 0.02 && u < 0.7 ? { deep: 0.22 + 0.2 * h(7) } : null }, // prettier-ignore
    },
    rear: {
      ...q,
      yaw: rear.yaw - turned * v + s * twist * sin(PI * v),
      look: { ward: t > 0 && v < up ? null : holds(rear, 0.15 + 0.35 * v), ducks: v > 0.05 && v < 0.9 ? { deep: 0.15 + 0.2 * h(8) } : null }, // prettier-ignore
    },
  };
}
export const starts = (file, seed = 0) => (abs(file) % 2) * 1.75 + 0.3 * own(seed * 31 + file, 9);

// ---- behind the line
export function waits(id, t, { tired = 0, low } = {}) {
  if (tired > 0.3) return { act: 'spent' };
  // everybody for as long as it suits them
  const long = 9 + 14 * own(id, 11),
    n = floor(t / long + own(id, 12));
  return { act: (low ?? own(id, 20 + n) < 0.25 + 0.4 * own(id, 13)) ? 'crouches' : 'awaits' };
}
export function runs(id, { board = false } = {}) {
  return {
    ducks: { deep: 0.55 + 0.4 * own(id, 14) },
    ward: board ? { shield: true, through: true, side: 0.3 * (own(id, 15) - 0.5), high: 0.55 + 0.4 * own(id, 16) } : null, // prettier-ignore
  };
}

// ---- getting somebody out
const PACE = 1.35, // how much faster than those who take away the dead
  COVER = 0.62; // how far beside whoever is dragged the one with the shield goes
export class Rescue {
  // who: [{ id, x, z, yaw, tall, board }], who are moved by it from the first step() on. home: { x, z }, where they will take them; foe: { x, z }, whom to look out for;
  // life: how much of it is left in whoever lies there.
  constructor(l, who, up, { home, foe = null, life = 0.6 }) {
    Object.assign(this, { l, who, up, foe, life, t: 0 });
    this.hows = this.#hows(home);
    const P = (this.places = who.map((o, i) => (this.hows[i] ? stands(l, this.hows[i], o.id, o.tall ?? 1) : this.#beside(o)))); // prettier-ignore
    if (this.hows[1]?.both) {
      // however the arms of whom they fetch lie: there has to be room for both
      const x = P[1].x - P[0].x,
        z = P[1].z - P[0].z,
        d = hypot(x, z) || 1,
        k = max(0, 0.6 - d) / 2 / d;
      P.forEach((p, i) => ((p.x += (i ? 1 : -1) * x * k), (p.z += (i ? 1 : -1) * z * k)));
    }
  }
  // How each of them does it; null for the one who only holds the shield over the others.
  #hows(home) {
    const { l, who } = this,
      shields = who.filter(o => o.board).length,
      lost = l.how.lost,
      one = who.length < 2,
      [first] = choose(l, home, who[0].id),
      legs = /leg/.test(first.by),
      all = ways(lost),
      guard = () => {
        if (!legs) return { by: 'collar' };
        const sides = all.filter(w => w.by === 'leg');
        return { ...sides[floor(own(who[0].id, 17) * 0.999 * sides.length)], guard: true };
      };
    if (one) return [who[0].board ? guard() : first.side ? { ...first } : { by: legs ? 'legs' : 'shoulders' }]; // prettier-ignore
    if (!shields) return choose(l, home, who[0].id, true).slice(0, 2);
    // the one without a shield has both hands for it; if both have one, the first goes in front with it
    const i = who.findIndex(o => !o.board),
      pulls = i < 0 ? 1 : i;
    return who.map((o, n) => (n !== pulls ? null : i < 0 ? guard() : { by: legs && all.some(w => w.by === 'legs') ? 'legs' : 'shoulders' })); // prettier-ignore
  }
  get cover() {
    return this.hows.indexOf(null);
  }
  // Where the one with the shield goes: beside them, on the side from which it is likelier to come, looking that way.
  #beside(o) {
    const { l, foe, who, hows } = this,
      n = hows.findIndex(Boolean),
      p = this.limp ? who[n] : stands(l, hows[n], who[n].id, who[n].tall ?? 1),
      m = this.limp?.middle ?? { x: l.x, z: l.z },
      dx = p.x - m.x,
      dz = p.z - m.z,
      d = hypot(dx, dz) || 1,
      [ux, uz] = [dx / d, dz / d],
      face = foe ? atan2(m.x - foe.x, m.z - foe.z) : atan2(ux, uz);
    // once chosen it stays the same side
    this.side ??= Math.sign(foe ? (foe.x - m.x) * uz - (foe.z - m.z) * ux : own(o.id, 18) - 0.5) || 1;
    return {
      x: m.x + ux * 0.1 + uz * COVER * this.side,
      z: m.z + uz * 0.1 - ux * COVER * this.side,
      yaw: face,
    };
  }
  step(dt, to) {
    const { who, l, up } = this;
    this.limp ??= new Limp(l, up, this.life);
    this.t += dt;
    const { limp, hows } = this,
      hands = who.filter((_, i) => hows[i]),
      [a, b] = hands,
      how = hows.find(Boolean),
      goes = to && limp.ready && !limp.downs;
    if (goes) this.#goes(dt, to, hands, how, a, b);
    const list = who.map((o, i) => {
      const h = hows[i];
      return h && Object.assign(this.looks?.[i] ?? {}, { id: o.id, x: o.x, z: o.z, y: up(o.x, o.z), yaw: o.yaw, tall: o.tall ?? 1 }, h.end ? { lifts: h } : { drags: h }); // prettier-ignore
    });
    this.looks = list;
    limp.step(dt, list.filter(Boolean));
    const c = this.cover;
    if (c >= 0) {
      // the shield goes where they go
      const o = who[c],
        p = this.#beside(o),
        x = p.x - o.x,
        z = p.z - o.z,
        d = hypot(x, z),
        k = d ? min(1, (1.7 * dt) / d) : 0;
      o.x += x * k;
      o.z += z * k;
      turns(o, p.yaw, 4 * dt);
    }
    return who.map((o, i) => {
      const board = o.board ? { shield: true, through: true, side: 0.24 * (own(o.id, 15) - 0.5), high: 0.7 + 0.3 * own(o.id, 16) } : null; // prettier-ignore
      if (!hows[i]) return { ducks: { deep: 0.62 + 0.3 * own(o.id, 14) }, ward: board };
      const h = hows[i],
        guard = h.by === 'collar' || h.guard;
      return { ...(h.end ? { lifts: h } : { drags: h }), ward: guard ? board : null };
    });
  }
  #goes(dt, to, hands, how, a, b) {
    const { limp, l } = this,
      lifts = !!how.end,
      c = (this.c ??=
        b && !lifts ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, t: 0 } : { x: a.x, z: a.z, t: 0 }),
      d = hypot(to.x - c.x, to.z - c.z);
    c.t += dt;
    const yaw = limp.steer(atan2(c.x - to.x, c.z - to.z)),
      v = min(d, pace(how, a.id) * PACE * min(1, 0.35 + 0.9 * c.t) * dt);
    c.x -= sin(yaw) * v;
    c.z -= cos(yaw) * v;
    if (lifts) {
      const [f, h] = this.hows[this.who.indexOf(a)].end === 'feet' ? [a, b] : [b, a];
      f.x = c.x;
      f.z = c.z;
      const e = hypot(f.x - h.x, f.z - h.z) || 1;
      h.x = f.x - ((f.x - h.x) / e) * APART;
      h.z = f.z - ((f.z - h.z) / e) * APART;
      const w = atan2(h.x - f.x, h.z - f.z);
      turns(f, w, 3 * dt);
      turns(h, w, 3 * dt);
      return;
    }
    hands.forEach(o => {
      const h = this.hows[this.who.indexOf(o)],
        // a little further apart while they turn round
        w = b ? beside(l, h) * (1 + 0.45 * max(0, 1 - this.c.t / 1.3)) : 0,
        x = c.x + cos(yaw) * w - o.x,
        z = c.z - sin(yaw) * w - o.z,
        e = hypot(x, z),
        k = e ? min(1, (v + 0.5 * dt) / e) : 1;
      o.x += x * k;
      o.z += z * k;
      turns(o, way(h, o.id) > 0 ? yaw : yaw + PI, 2.2 * dt);
    });
  }
  lower() {
    this.limp?.lower();
  }
  get low() {
    return !!this.limp?.low;
  }
  lets() {
    this.limp?.rest();
    this.limp = null;
    return this.l;
  }
  write(out, o) {
    return this.limp?.write(out, o);
  }
}

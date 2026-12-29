// When soldiers come down a street, everybody makes way: they leave off what they were about, pack in along the sides, step back into whatever opens
// there, and look. Behind the last man they go on where they were, a little faster until they have caught up.
//   const way = new Makeway({ shut, up })                   shut(x, z, y): a wall is there. up(x, z): the ground
//   way.update(list, columns, now, eye)                     list: everybody as people.js has them; who has to go aside is changed in it, and
//                                                           whoever would have gone indoors meanwhile is still there
// A column: { id, way: [[x, z], ...], head, tail: how far along that its first and last are, wide: half as wide as it is, wideAt(s): the same where the
//   street is narrow, cheer: 0..1, hard: 0..1, how rough they are with whoever is in the way, pushed: [s, ...], where along the way somebody gives the one
//   before them a push at the last moment }
// It does not stop for anybody. Whoever still stands in the way when one of them gets there is thrust aside, and some of them fall; those who fall are
// walked over by row after row, and may die of it. A few never make way at all until then. Some are pulled over by a sleeve or a shoulder, others only thrust. trodden(o, c), given to the constructor, is told who did; where the body lies is kept here for a while.
// Which way they are thrust follows from which way they were facing, and nobody takes aim: some land where the next row walks. A cart that is not out of the
// way in time is pushed aside or thrown over by the first of them (heaved.js), on to whoever stands there, and its owner sets it up again afterwards.
// Where people are by the hour goes on without them. What is kept here is the way they went last, so that they can be late on it: nobody has to find
// a way of their own round a corner, or ends up in a wall. Whoever has no wish to be looked at goes back by it.
import { hash } from './random.js';
import { Actor, pushed, hold } from './acting.js';
import { Late } from './late.js';
import { Heaved } from './heaved.js';

const { hypot, min, max, abs, floor, atan2, exp, round } = Math,
  SOON = 20, // metres before the first man at which people begin to go
  LONG = 45, // seconds of their way that are kept
  ROW = 0.56,
  EACH = 0.58, // how much room one takes along the street
  DEEP = 9, // rows
  LIES = 150, // seconds that somebody trodden to death is left lying
  HITS = 0.32, // seconds until the hands of whoever thrusts are there (acts.js)
  AGAIN = 3, // seconds in which nobody is thrust aside twice
  REACH = 8, // metres to either side that are minded
  CART = 12, // metres before the first man at which some of them go for a cart that is still in the way
  THROWN = new Set(), // every such cart: it lands on people of any part, not only on those among whom it was
  wrap = a => a - 6.2831853 * round(a / 6.2831853);

// A way as something to measure along.
export class Line {
  constructor(l) {
    this.l = l;
    this.s = [0];
    for (let i = 1; i < l.length; i++)
      this.s.push(this.s[i - 1] + hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]));
    this.long = this.s.at(-1);
    this.step = max(0.01, ...this.s.map((v, i) => v - (this.s[i - 1] ?? 0))); // the longest piece of it
  }
  // [x, z, and which way it goes there], d metres along
  at(d) {
    const { l, s } = this;
    let a = 0,
      b = s.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (s[m] <= d) a = m;
      else b = m;
    }
    const e = s[b] - s[a] || 1,
      fx = (l[b][0] - l[a][0]) / e,
      fz = (l[b][1] - l[a][1]) / e;
    return [l[a][0] + fx * (d - s[a]), l[a][1] + fz * (d - s[a]), fx, fz];
  }
  // [how far along, how far to the right of it] a place is, or null if it is not beside it
  of(x, z, far = REACH) {
    const { l, s } = this;
    let best = null,
      d = far * far;
    for (let i = 1; i < l.length; i++) {
      const [ax, az] = l[i - 1],
        off = hypot(x - ax, z - az) - far - this.step;
      if (off > this.step) {
        i += floor(off / this.step) - 1; // it cannot be near before that
        continue;
      }
      const e = s[i] - s[i - 1] || 1,
        fx = (l[i][0] - ax) / e,
        fz = (l[i][1] - az) / e,
        u = max(0, min(e, (x - ax) * fx + (z - az) * fz)),
        dx = x - ax - fx * u,
        dz = z - az - fz * u,
        q = dx * dx + dz * dz;
      if (q < d) {
        d = q;
        best = [s[i - 1] + u, dz * fx - dx * fz];
      }
    }
    return best;
  }
}

// Which way somebody who looks along `yaw` is thrust by one who marches along fx, fz; v: how far to the right of the middle they are. Whoever looks to one
// side goes that way, for they are taken by the shoulder that is nearest and sent on, also when that is across the whole column; whoever looks at the soldiers,
// or away from them, goes over backwards or forwards, before them, and only a little to the side. It is done in passing, so it is never quite that.
export function thrust(yaw, fx, fz, v, falls, h) {
  const x = -Math.sin(yaw),
    z = -Math.cos(yaw),
    beside = z * fx - x * fz, // of the way they look: to the right of the march
    side = abs(beside) > 0.4 ? Math.sign(beside) : abs(v) < 0.2 ? (h(3) < 0.5 ? -1 : 1) : Math.sign(v),
    along = (falls ? 0.5 : 0.15) + (1 - abs(beside)) * (falls ? 1.6 : 0.5),
    a = 1.1 * (h(28) - 0.5),
    dx = -fz * side + along * fx,
    dz = fx * side + along * fz;
  return [dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a)];
}

export class Makeway {
  constructor({ shut = () => false, up = () => 0, trodden = () => {} } = {}) {
    Object.assign(this, { shut, up, trodden });
    this.carts = []; // those that were in the way, for as long as they are not back between somebody's hands
    this.hits = []; // whoever is being thrust aside, or lies there
    this.who = new Map();
    this.lines = new Map();
    this.now = 0;
  }
  // Whether somebody is late, so that whoever says where people are leaves them to this.
  has(id) {
    return !!this.who.get(id)?.on;
  }
  #line(c) {
    let q = this.lines.get(c.id);
    if (!q || q.of !== c.way)
      this.lines.set(c.id, (q = { of: c.way, line: new Line(c.way), taken: new Map(), deep: new Map() }));
    q.now = this.now;
    return q;
  }
  // How many rows there is room for at one place along the street, on one side, before a wall.
  #room(q, c, side, i, y) {
    const k = side * (i + 1e5);
    let n = q.deep.get(k);
    if (n === undefined) {
      for (n = 0; n < DEEP; n++) {
        const [x, z] = this.#place(q, c, side, i, n);
        if (this.shut(x, z, y)) break;
      }
      q.deep.set(k, n);
    }
    return n;
  }
  #wide(c, s) {
    return c.wideAt?.(s) ?? c.wide;
  }
  #place(q, c, side, i, row) {
    const [x, z, fx, fz] = q.line.at((i + 0.5) * EACH),
      v = side * (this.#wide(c, (i + 0.5) * EACH) + 0.5 + row * ROW);
    return [x - fz * v, z + fx * v];
  }
  // A place to stand for somebody `s` along and `v` to the side: as near as may be, and as far back as they like.
  #slot(q, c, o, s, v, want, big) {
    const wide = this.#wide(c, s),
      here = abs(v) < 0.3 ? (o.h(3) < 0.5 ? -1 : 1) : Math.sign(v),
      i0 = floor(s / EACH),
      free = (side, i, row) => !q.taken.has(`${side} ${i} ${row}`);
    let best = null,
      least = 1e9;
    for (let d = 0; d <= 16; d++) {
      if (d * EACH > least) break;
      for (const i of d ? [i0 - d, i0 + d] : [i0])
        for (const side of [here, -here]) {
          const n = this.#room(q, c, side, i, o.y);
          for (let row = 0; row < n; row++) {
            const cost = d * EACH + abs(row - want) * 0.45 + abs(side * (wide + 0.5 + row * ROW) - v) * 0.5;
            if (cost >= least) continue;
            let ok = free(side, i, row);
            for (let a = 0; ok && big && a < 7; a++) ok = this.#room(q, c, side, i + a - 3, o.y) > 1 && [0, 1, 2].every(r => free(side, i + a - 3, r)) && !row; // prettier-ignore
            if (!ok) continue;
            least = cost;
            best = { side, i, row };
          }
        }
    }
    if (!best) return null;
    const { side, i, row } = best,
      keys = [];
    for (let a = big ? -3 : 0; a <= (big ? 3 : 0); a++)
      for (let r = 0; r <= (big ? 2 : 0); r++) keys.push(`${side} ${i + a} ${row + r}`);
    for (const k of keys) q.taken.set(k, o.id);
    let [x, z] = this.#place(q, c, side, i, row + (big ? 1 : 0));
    // nobody has measured it out
    if (!big) {
      x += 0.2 * (o.h(5) - 0.5);
      z += 0.2 * (o.h(6) - 0.5);
    }
    return { x, z, keys, q, row, s: (i + 0.5) * EACH, side };
  }
  #free(o) {
    for (const k of o.slot?.keys ?? []) o.slot.q.taken.delete(k);
    o.slot = null;
  }
  update(list, columns, now, eye) {
    const dt = max(0, min(0.1, now - this.now));
    this.now = now;
    if (!columns.length && !this.who.size) return;
    for (const h of THROWN) if (--h.fresh < 0) THROWN.delete(h); // nobody sees to it any more
    const seen = new Set(),
      all = columns.map(c => [c, this.#line(c)]);
    for (const [k, q] of this.lines) if (q.now !== now) this.lines.delete(k);
    this.men = list.filter(o => o.march);
    for (const h of this.carts) this.#heave(h, list, dt);
    this.#march(list, now);
    for (const o of list) {
      if (o.dead || o.down || o.lift || o.fray) continue;
      // whoever stands guard stays there, unless they have a cart on top of them
      const posted = (o.march || o.exact) && !(THROWN.size && o.party?.kind !== 'march' && !o.rides && this.#under(o.id, o.x, o.z)); // prettier-ignore
      if ((posted || !columns.length) && !this.has(o.id)) continue;
      seen.add(o.id);
      this.#one(o, o, all, now, dt, eye);
    }
    for (const [c, q] of all) for (const s of c.pushed ?? []) if (!q.did?.has(s) && c.head > s - 1.9) this.#push(c, q, s); // prettier-ignore
    // whoever would be gone by now, but was held up
    for (const [id, w] of this.who) {
      if (seen.has(id)) continue;
      if (!w.on || now - w.now > 0.5) {
        this.#free(w);
        this.who.delete(id);
        continue;
      }
      const o = { ...w.trail.last.item, rig: null, hauls: null };
      if (w.cart) w.cart.rig = null;
      this.#one(o, null, all, now, dt, eye);
      if (w.on) list.push(o);
      else this.who.delete(id);
    }
  }
  // A cart that is being dealt with. Whoever stands where it goes has it on top of them.
  #heave(h, list, dt) {
    if (!this.who.has(h.w.id)) return void (this.carts = this.carts.filter(q => q !== h));
    h.crew(this.men, dt);
    if (!['lies', 'taken'].includes(h.phase)) h.update(dt);
    if (h.phase === 'taken') THROWN.delete(h);
    else THROWN.add(h);
    h.fresh = 60;
  }
  // The cart that is just coming down on somebody there.
  #under(id, x, z) {
    for (const h of THROWN)
      if (
        h.moves &&
        h.w.id !== id &&
        !h.men.has(id) &&
        hypot(x - h.x - 0.3 * h.n[0], z - h.z - 0.3 * h.n[1]) < 1.15
      )
        return h;
    return null;
  }
  // Which way out from under one, for whoever is there: on with it, or past one of its ends where there is a wall.
  #out(id, x, z, y) {
    for (const h of THROWN) {
      const dx = x - h.x,
        dz = z - h.z,
        [a, b] = h.n;
      if (h.phase === 'called' || h.w.id === id || h.men.has(id) || hypot(dx, dz) > 1.2) continue;
      const e = dz * a - dx * b < 0 ? -1 : 1;
      for (const [X, Z] of [[a, b], [-b * e, a * e], [b * e, -a * e]]) if (!this.shut(x + 0.7 * X, z + 0.7 * Z, y)) return [X, Z]; // prettier-ignore
    }
    return null;
  }
  // Whether one lies where somebody would go back to.
  #blocked(x, z) {
    for (const h of THROWN) if (!h.moves && hypot(x - h.x, z - h.z) < 1.3) return true;
    return false;
  }
  // Nobody has it by the shafts any more: it is wherever it is.
  #left(o, h) {
    h.rig = o.rig;
    if (o.rig) Object.assign(o.rig, { x: h.x, y: h.y, z: h.z, yaw: h.yaw, tip: h.tip, spilt: h.spilt });
    o.rig = o.hauls = null;
  }
  // Is it one that will not be gone in time? Then it goes to that side where there is room for it, whatever that side is for.
  #inway(rig, w, { c, q, s, v, ahead }) {
    const p = q.line.of(rig.x, rig.z) ?? [s, v],
      wide = this.#wide(c, p[0]);
    if (ahead > CART || ahead < -0.5 || abs(p[1]) > wide + 0.85 || !this.men.some(m => !m.rides && hypot(m.x - rig.x, m.z - rig.z) < 20)) return; // prettier-ignore
    const [, , fx, fz] = q.line.at(p[0]),
      room = side => {
        const far = wide + 2.2 - side * p[1];
        let d = 0;
        while (d < far && !this.shut(rig.x - fz * side * d, rig.z + fx * side * d, rig.y)) d += 0.4;
        return d - 1.5 * far; // near is better, if it is far enough
      },
      side = room(1) > room(-1) ? 1 : -1,
      n = [-fz * side + 0.3 * fx, fx * side + 0.3 * fz],
      l = hypot(...n);
    w.cart = new Heaved(rig, { n: n.map(a => a / l), far: (wide + 1.25 - side * p[1]) * l, hard: c.hard ?? 0.3, h: w.h, shut: this.shut, up: this.up }); // prettier-ignore
    Object.assign(w.cart, { w, c });
    this.carts.push(w.cart);
    this.#free(w);
  }
  // Somebody whose cart it was, when the soldiers are gone. true: they are busy with it
  #fetches(o, w, now, dt) {
    const h = w.cart;
    if (h.phase === 'taken') return false;
    if (h.phase !== 'lies' || (h.t += dt) < 3 + 9 * w.h(27)) {
      // they stand and look at it
      const { x, z } = w.at;
      this.#walks(o, w, now, dt, x, z, atan2(x - h.x, z - h.z));
      return true;
    }
    const { by, shafts } = h,
      to = h.tip || h.spilt ? by : shafts,
      there = this.#walks(o, w, now, dt, to.x, to.z, to.yaw);
    if (!there) return true;
    if (h.tip) {
      if (h.right(dt)) o.plays = { name: 'heaves', t: h.rights };
      else h.tip = 0;
    } else if (h.spilt) {
      o.kneel = true;
      h.next = (h.next ?? 1.4) - dt;
      if (h.next < 0) {
        h.next = 1.4;
        h.gathers();
      }
    } else {
      h.phase = 'taken';
      h.t = 0;
      h.pose = { x: h.x, z: h.z, yaw: h.yaw };
    }
    return true;
  }
  // Somebody goes to x, z by themselves and then looks along `yaw`; true when they are there.
  #walks(o, w, now, dt, X, Z, yaw) {
    w.late += dt;
    const was = w.trail.at(now - w.late),
      dx = X - was.x - w.x,
      dz = Z - was.z - w.z,
      d = hypot(dx, dz),
      k = d > 0.02 ? min(1, (min(2.2, d * 3 + 0.1) * dt) / d) : 0;
    w.x += dx * k;
    w.z += dz * k;
    const x = was.x + w.x,
      z = was.z + w.z,
      near = d < 0.3;
    w.yaw += wrap((near ? yaw : atan2(-dx, -dz)) - w.yaw) * (1 - exp(-dt * 6));
    w.at = { x, z };
    Object.assign(o, { x, z, y: was.y + this.up(x, z) - this.up(was.x, was.z), yaw: w.yaw, act: undefined, gear: -1, go: near ? 0 : 1, seat: undefined, sit: 0, work: 0, held: true, exact: near }); // prettier-ignore
    return near;
  }
  // Somebody in the second row wants rid of the one in the first, just as the soldiers come by.
  #push(c, q, s) {
    (q.did ??= new Set()).add(s);
    let best = null,
      least = 9;
    const l = [...this.who.values()].filter(
      w => w.on && w.slot?.q === q && w.slot.keys.length === 1 && !w.hit,
    );
    for (const w of l) {
      if (w.slot.row || abs(w.slot.s - s) > 4 || hypot(w.dx ?? 0, w.dz ?? 0) > 0.6) continue;
      for (const by of l) {
        const d = by === w || by.slot.side !== w.slot.side || by.slot.row < 1 ? 9 : hypot(by.slot.x - w.slot.x, by.slot.z - w.slot.z) + 0.3 * abs(w.slot.s - s); // prettier-ignore
        if (d < least) [best, least] = [[w, by], d];
      }
    }
    if (!best || least > 3) return;
    const [w, by] = best,
      [x, z, fx, fz] = q.line.at(w.slot.s),
      v = -w.slot.side;
    this.#hit(w, c, -fz * v + 0.15 * fx, fx * v + 0.15 * fz, true, by);
    w.hit.pushed = true;
    by.at2 = w;
    by.did = this.now; // and off, before anybody asks
    return [x, z];
  }
  // Thrust that way; whoever falls goes down there.
  #hit(w, c, dx, dz, falls, by) {
    this.#free(w);
    const l = hypot(dx, dz) || 1;
    w.hit = { t: this.now, dx: dx / l, dz: dz / l, falls, actor: null, c: c.id, by: new Set(), n: 0, stands: 8 + 24 * w.h(16), yaw: w.yaw, pulls: falls && !by && w.h(19) < 0.85 }; // prettier-ignore
    this.hits.push(w);
  }
  // The soldiers among all this: they thrust, and step over whoever lies there, and that is all.
  #march(list, now) {
    this.hits = this.hits.filter(w => w.hit && this.who.get(w.id) === w);
    if (!this.hits.length) return;
    for (const o of list) {
      if (!o.march) continue;
      for (const w of this.hits) {
        const { hit } = w,
          { actor } = hit,
          dx = w.at.x - o.x,
          dz = w.at.z - o.z,
          d = hypot(dx, dz),
          t = now - hit.t;
        if (hit.by1 === o.id && t < (hit.pulls ? 1.45 : 1.1)) {
          hit.mirror ??= Math.cos(o.yaw) * hit.dx - Math.sin(o.yaw) * hit.dz > 0;
          o.plays = { name: hit.pulls ? 'hauls' : 'shoves', t, mirror: hit.mirror, other: hold(o, { ...w.at, y: o.y, yaw: w.yaw, tall: w.tall }, actor?.look.plays) };
        } // prettier-ignore
        if (!actor?.lies || hit.up || d > 1.6 || o.rides) {
          if (o.rides && actor?.lies && !hit.dead && d < 0.5 && !hit.by.has(o.id)) this.#trod(hit, o, 4);
          continue;
        }
        const fx = -Math.sin(o.yaw),
          fz = -Math.cos(o.yaw),
          under = actor.over(o.x, o.z);
        if (max(under, actor.over(o.x + 0.3 * fx, o.z + 0.3 * fz), actor.over(o.x + 0.5 * fx, o.z + 0.5 * fz)) > 0.05) o.highstep = 1; // prettier-ignore
        o.y += 0.8 * under;
        if (under > 0.08 && !hit.by.has(o.id)) this.#trod(hit, o, 1);
      }
    }
  }
  #trod(hit, o, n) {
    hit.by.add(o.id);
    hit.n += n;
    hit.actor.bump(o.x, o.z, min(1.5, n));
  }
  #way({ hit, yaw }) {
    return pushed((hit.from ??= yaw), hit.dx, hit.dz, hit.falls, hit.pulls);
  }
  // Where somebody who was hit is, and what is seen of them. false: they are on their feet, and it goes on as with anybody else.
  #struck(o, w, all, now, dt) {
    const { hit } = w,
      t = now - hit.t,
      { c } = hit,
      there = all.find(([a]) => a.id === c)?.[0];
    w.late += dt;
    const was = w.trail.at(now - w.late);
    if (!hit.actor && t > (hit.pushed ? 0.4 : HITS)) {
      const P = this.#way(w);
      hit.actor = new Actor(P.name, { x: was.x + w.x, z: was.z + w.z, yaw: P.yaw, mirror: P.mirror, tall: o.tall }, ...(hit.falls ? (w.h(20) < 0.6 ? ['scrambles', 'curls'] : ['curls']) : [])); // prettier-ignore
    }
    const { actor } = hit;
    // they are turned round by it, and see it coming
    if (!actor) w.yaw += wrap(this.#way(w).yaw - w.yaw) * (1 - exp(-dt * 9));
    if (actor) {
      const out = THROWN.size && this.#out(w.id, actor.x, actor.z, o.y);
      if (out) for (const i of [0, 1]) actor.o[i] += out[i] * 1.6 * dt;
      actor.update(dt);
      if (!this.shut(actor.x, actor.z, o.y)) {
        w.x = actor.x - was.x;
        w.z = actor.z - was.z;
      }
      w.yaw = actor.yaw;
    }
    w.at = { x: was.x + w.x, z: was.z + w.z };
    if (hit.falls && !hit.dead && hit.n > hit.stands) {
      hit.dead = now;
      actor.now('lies');
      this.trodden(o, there);
      // two who knew them
      const l = [...this.who.values()].filter(q => q.on && q.slot && !q.hit && !q.rig && !q.did);
      l.sort((a, b) => hypot(a.at.x - w.at.x, a.at.z - w.at.z) - hypot(b.at.x - w.at.x, b.at.z - w.at.z));
      l.slice(0, 2).forEach((q, i) => (q.mourns = { w, side: i ? 1 : -1, t: 0 }));
    }
    const s = all.find(([a]) => a.id === c)?.[1].line.of(w.at.x, w.at.z)?.[0],
      gone = !there || s === undefined || there.tail > s + 1.2; // the last man is past
    w.met = now;
    if (!hit.falls && actor?.done) w.hit = null;
    if (hit.falls && actor && !hit.dead && !hit.up && gone && t > 2.5 + 3 * w.h(17)) {
      hit.up = now;
      actor.now('getsup');
      actor.then();
    }
    if (hit.up && actor.done) {
      w.hit = null;
      w.lame = now;
    }
    if (hit.dead && now - hit.dead > LIES) {
      this.who.delete(w.id);
      w.on = false;
    }
    const { item } = was,
      y = was.y + this.up(w.at.x, w.at.z) - this.up(was.x, was.z);
    Object.assign(o, { x: w.at.x, z: w.at.z, y, yaw: w.yaw, act: undefined, go: 0, seat: undefined, sit: 0, work: 0, held: true, exact: true, gear: hit.falls ? -1 : item.gear }); // prettier-ignore
    if (actor && w.hit) o.plays = actor.look.plays;
    if (hit.dead) o.killed = true;
  }
  // Beside somebody who has been trodden to death.
  #grieves(o, w, now, dt) {
    const m = w.mourns,
      { at, hit } = m.w;
    if (!hit?.dead || now - hit.dead > LIES - 20 * (1 + w.h(18))) return void (w.mourns = null);
    const a = m.w.yaw,
      x = at.x + Math.cos(a) * 0.62 * m.side,
      z = at.z - Math.sin(a) * 0.62 * m.side;
    o.kneel = this.#walks(o, w, now, dt, x, z, atan2(x - at.x, z - at.z));
  }
  // Which of the soldiers is about to walk into somebody there.
  #who(x, z) {
    for (const o of this.men) {
      const dx = x - o.x,
        dz = z - o.z;
      if (abs(dx) > 1.6 || abs(dz) > 1.6 || o.plays) continue;
      const s = Math.sin(o.yaw),
        c = Math.cos(o.yaw),
        ahead = -s * dx - c * dz;
      if (ahead > -0.1 && ahead < (o.rides ? 1.5 : 0.85) && abs(c * dx - s * dz) < (o.rides ? 0.5 : 0.62)) return o; // prettier-ignore
    }
    return null;
  }
  // live: where they would be now, if anywhere.
  #one(o, live, all, now, dt, eye) {
    let w = this.who.get(o.id);
    if (!w) this.who.set(o.id, (w = { id: o.id, h: k => hash(o.id, k, 2221), trail: new Late(), late: 0, x: 0, z: 0, on: false, slot: null, yaw: o.yaw })); // prettier-ignore
    w.now = now;
    w.y = o.y;
    w.tall = o.tall;
    if (live) w.trail.put(now, o, { on: w.on, long: w.late + LONG });
    const { trail } = w,
      b = w.late > 0 ? w.trail.at(now - w.late) : { x: o.x, z: o.z, y: o.y, yaw: o.yaw, item: null },
      x = b.x + w.x,
      z = b.z + w.z;
    w.at = { x, z };
    if (w.cart && w.cart.phase !== 'taken') this.#left(o, w.cart);
    w.rig = !!o.rig;
    if (w.hit) return this.#struck(o, w, all, now, dt);
    const cart = !w.cart && !(now - w.met < AGAIN) && this.#under(o.id, x, z);
    if (cart) {
      w.on = true;
      this.#hit(
        w,
        cart.c,
        cart.n[0] + 0.5 * (w.h(24) - 0.5),
        cart.n[1] + 0.5 * (w.h(25) - 0.5),
        w.h(23) < 0.5,
      );
      w.hit.pulls = false;
      return this.#struck(o, w, all, now, dt);
    }
    // is somebody coming?
    let C = null;
    for (const [c, q] of all) {
      const p = q.line.of(x, z);
      if (!p) continue;
      const ahead = p[0] - c.head,
        past = c.tail - p[0];
      // a few never notice anything until it is nearly on them
      if (
        ahead <
          (w.h(1) < 0.012
            ? 0.9
            : w.h(1) < 0.04
              ? 6
              : o.rig
                ? o.go
                  ? 6 + 16 * w.h(2)
                  : CART - 0.5
                : SOON * (0.75 + 0.5 * w.h(2))) &&
        past < 1.5 + 3 * w.h(4)
      )
        C = { c, q, s: p[0], v: p[1], ahead };
    }
    if (w.mourns && !(C && C.ahead > -1)) {
      this.#grieves(o, w, now, dt);
      if (w.mourns) return;
    }
    if (C && o.rig && !w.cart) {
      const q = b.rig ?? o.rig;
      this.#inway({ ...q, x: q.x + w.x, z: q.z + w.z, y: this.up(q.x + w.x, q.z + w.z) }, w, C); // where it is seen
      if (w.cart) this.#left(o, w.cart);
    }
    if (w.cart && !C && this.#fetches(o, w, now, dt)) return;
    // too late: one of them is there
    let by;
    if (
      C &&
      C.ahead < 0.7 &&
      !o.rig &&
      !(now - w.met < AGAIN) &&
      abs(C.v) < this.#wide(C.c, C.s) + 0.3 &&
      (by = this.#who(x, z))
    ) {
      const [, , fx, fz] = C.q.line.at(C.s),
        falls = w.h(15) < 0.12 + 0.6 * (C.c.hard ?? 0.3),
        [dx, dz] = thrust(w.yaw, fx, fz, C.v, falls, w.h);
      w.on = true;
      this.#hit(w, C.c, dx, dz, falls);
      if (!by.rides && by.act !== 'bears') w.hit.by1 = by.id;
      else w.hit.pulls = false; // by a shoulder, or the horse's
      w.at = { x, z };
      return this.#struck(o, w, all, now, dt);
    }
    // some will not make way for anybody, and go on as if nobody came, until a hand is on them
    if (C && !w.on && !w.met && !o.rig && w.h(21) < 0.012 + 0.05 * (C.c.hard ?? 0.3)) C = null;
    const still = o.seat || o.sit || (!o.go && !o.rig && !o.party && o.act && !w.on),
      hold = C && (w.on || !still || abs(C.v) < this.#wide(C.c, C.s) + 0.4);
    if (C && !hold) return this.#stands(C, w);
    let going = null; // which way they walk for it
    if (hold) {
      w.on = true;
      const off = now - w.did < 25,
        shy = (off || w.h(7) < 0.16) && !o.rig,
        old = trail.first,
        back =
          shy &&
          (off ? now - w.did > 0.9 : !w.slot && C.ahead > 7) &&
          now - w.late - old.t > 1 &&
          w.trail.at(now - w.late - 1.5);
      if (back && (off || C.q.line.of(back.x + w.x, back.z + w.z)?.[0] > C.s + 0.4)) {
        if (off) this.#free(w);
        // the way they came, before anybody sees them
        w.late += 2.2 * dt;
        going = [back.x - b.x, back.z - b.z];
      } else {
        w.late += dt;
        w.slot ??= this.#slot(C.q, C.c, w, C.s, C.v, shy ? 6 : w.h(8) < 0.35 ? 0 : 1 + 2.4 * w.h(9), !!o.rig);
        const s = w.slot;
        if (s) {
          const dx = s.x - x,
            dz = s.z - z,
            d = hypot(dx, dz),
            v =
              (o.rig ? 0.35 + 0.35 * w.h(22) : 1.15 + 0.4 * w.h(10)) * // a cart does not go sideways
              (C.ahead < 7 && abs(C.v) < this.#wide(C.c, C.s) + 0.3 ? 1.7 : 1),
            k = d > 0.02 ? min(1, (min(v, d * 2.5 + 0.1) * dt) / d) : 0;
          w.x += dx * k;
          w.z += dz * k;
          w.dx = dx;
          w.dz = dz;
          if (d > 0.35) going = [dx, dz];
        }
      }
    } else if (w.on) {
      // on again, and soon where they should be
      this.#free(w);
      const l = hypot(w.x, w.z),
        k = l > 0.01 ? (this.#blocked(b.x, b.z) ? 1 : max(0, 1 - (0.75 * dt) / l)) : 0;
      w.x *= k;
      w.z *= k;
      w.late = max(0, w.late - 0.4 * dt);
      if (!live && now - w.late >= trail.last.t) w.on = false;
      if (w.late === 0 && l < 0.02) {
        w.on = false;
        w.x = w.z = 0;
      }
    }
    const out = w.on && !w.cart && THROWN.size && this.#out(w.id, b.x + w.x, b.z + w.z, o.y);
    if (out) {
      w.x += out[0] * 1.6 * dt;
      w.z += out[1] * 1.6 * dt;
    }
    if (!w.on) {
      this.#free(w);
      w.yaw = o.yaw;
      return;
    }
    const p = w.trail.at(now - w.late),
      { item } = p,
      ground = this.up(p.x + w.x, p.z + w.z) - this.up(p.x, p.z);
    let yaw = p.yaw,
      act = hold ? undefined : item.act;
    if (going) yaw = atan2(-going[0], -going[1]);
    else if (hold && !o.rig) {
      // at whoever comes, and then at those who go by
      const [X, Z] = C.q.line.at(max(C.c.tail, min(C.c.head, C.s + 3 * (w.h(11) - 0.4))));
      yaw = atan2(p.x + w.x - X, p.z + w.z - Z);
      const by = C.ahead < 5 && w.h(12) < (C.c.cheer ?? 0);
      if (by) act = ['cheer-one-arms', 'clapping', 'cheer-two-arms', 'clapping'][floor(4 * w.h(13))];
      else act = w.h(14) < 0.3 ? 'idle-foldarms' : 'idle-subtle';
      if (by) o.gear = item.gear;
    }
    w.yaw += wrap(yaw - w.yaw) * (1 - exp(-dt * 5));
    const { rig } = o;
    Object.assign(o, {
      x: p.x + w.x,
      z: p.z + w.z,
      y: p.y + (abs(ground) < 0.5 ? ground : 0),
      yaw: w.yaw,
      act,
      go: hold && !going ? 0 : (item.go ?? 0),
      seat: hold ? undefined : item.seat,
      sit: hold ? 0 : item.sit,
      work: hold ? 0 : item.work,
      held: hold,
    });
    w.at = { x: o.x, z: o.z };
    if (now - w.did < 0.9 && w.at2) {
      o.plays = { name: 'pushes', t: now - w.did };
      o.yaw = w.yaw = atan2(o.x - w.at2.at.x, o.z - w.at2.at.z);
      o.exact = true;
    }
    if (now - w.lame < 60) o.lame = true;
    if (rig && p.rig) {
      Object.assign(rig, p.rig, { tip: 0, spilt: null, beast: p.rig.beast && { ...p.rig.beast } });
      for (const q of [rig, rig.beast])
        if (q) {
          q.x += w.x;
          q.z += w.z;
          q.y = this.up(q.x, q.z);
        }
      o.yaw = w.yaw = p.yaw;
      // it comes after them, from where it stood
      if (w.cart) {
        const h = w.cart,
          k = min(1, (h.t += dt) / 3),
          e = k * k * (3 - 2 * k);
        rig.x = h.pose.x + (rig.x - h.pose.x) * e;
        rig.z = h.pose.z + (rig.z - h.pose.z) * e;
        rig.yaw = h.pose.yaw + wrap(rig.yaw - h.pose.yaw) * e;
        rig.y = this.up(rig.x, rig.z);
        if (k === 1) {
          this.carts = this.carts.filter(q => q !== h);
          w.cart = null;
        }
      }
    }
    o.d = hypot(o.x - eye.x, o.z - eye.z);
  }
  // Whoever stands beside it anyway stays, and their place is taken.
  #stands({ c, q, s, v }, w) {
    if (w.slot) return;
    const side = Math.sign(v) || 1,
      row = round((abs(v) - this.#wide(c, s) - 0.5) / ROW),
      k = `${side} ${floor(s / EACH)} ${row}`;
    if (row >= 0 && !q.taken.has(k)) {
      q.taken.set(k, w.id);
      w.slot = { ...w.at, keys: [k], q, row, s, side };
    }
  }
}

// The dead who lie where they fell. Somebody who has come to rest is taken out of the crowd as they were drawn last: their pose and what they have on are copied
// once and never worked out again, so that forty of them cost hardly more than one. They get older, and paler, and in the end they are bones; or somebody
// comes and takes them away (Team), alone or with somebody else. people.js makes one of these for itself where a game has set `stage.laid`; who comes, where to, and
// what is kept is the game's affair (hinterland/js/fallen.js).
// One of them, in people.lying: { how: what they look like (People.look), x, z, yaw, day } and here
//   age      in days, told by the game          bones    whether there is nothing left but those: then they are not drawn here
//   pose     the bones as they came to rest     held     by whom they are being taken away just now
import { Crowd } from './crowd.js';
import { PART, PARTS } from './moves.js';
import { moved } from './solid.js';
import { hash } from './random.js';
import { darkened } from './hues.js';
import { WIDE } from './gore.js';
import { around, turn, wrap } from './errands.js';
import { APART, Limp, beside, choose, lifted, pace, stands, way, ways } from './haul.js';
export { around };

const ROWS = 64,
  N = PARTS * 8,
  REST = 2.2, // seconds on the ground before anybody looks whether they still move
  WALK = 1.35,
  { sin, cos, hypot, atan2, min, max, abs } = Math;

// Clothes lose their colour, and skin goes dark.
const pale = (v, k) => {
  const c = [v / 65536, (v / 256) % 256, v % 256].map(Math.floor),
    g = (c[0] + c[1] + c[2]) / 3,
    to = [0.5 * g + 58, 0.5 * g + 50, 0.5 * g + 38];
  return c.reduce((s, x, i) => s * 256 + Math.round(x + (to[i] - x) * k), 0);
};
export const faded = days => max(0, min(1, (days - 1) / 9)) * 0.8;
// A tone at which the skin is at least as dark as k says and the hair stays as it was; see crowdF, where the one goes with fract(tone * 5.1) and the other
// with fract(tone * 9.1).
const darker = (tone, k) => {
  if (tone >= 1) return darkened(tone, k); // hues.js
  const skin = max((tone * 5.1) % 1, 0.9 * k),
    hair = (tone * 9.1) % 1;
  let best = tone,
    off = 9;
  for (let i = 0; i < 200 && k; i++) {
    const t = i / 200,
      e = abs(((t * 5.1) % 1) - skin) + abs(((t * 9.1) % 1) - hair);
    if (e < off) [off, best] = [e, t];
  }
  return best;
};

// Whoever has been lying there since before the game was opened may have their name's number in use again; so much more, and they look the same all the same.
const drawnAs = l => l.how.id + (l.old ? 1e9 : 0);

class Still extends Crowd {
  constructor(stage, o) {
    super(stage, { ...o, max: ROWS });
    this.of = []; // who is in which row
    for (const { g, lots } of this.layers) if (!lots) g.setDrawRange(0, g.userData.poor);
  }
  // Written once, and again when they are dragged about or have grown older.
  put(l, y) {
    const { base: b, of } = this;
    if (!of.length) Object.assign(b, { x: Math.round(l.x), y: Math.round(y), z: Math.round(l.z) });
    if (l.row === undefined) {
      if (of.length >= ROWS) return false;
      l.row = of.push(l) - 1;
      this.pose.set(l.pose, l.row * N);
      this.poses.needsUpdate = true;
    }
    this.n = of.length;
    this.write(l, y);
    return true;
  }
  write(l, y) {
    const { base: b, row } = this,
      { how } = l,
      age = l.age ?? 0,
      k = faded(age),
      f = how.fit ?? [0, 0, 0, 0],
      at = l.row * 4,
      set = (r, ...v) => row[r].set(v, at);
    set('aAt', l.x - b.x, y - b.y - 0.05 * min(1, age / 9), l.z - b.z, how.tall ?? 1);
    set('aHow', l.yaw, 0, 0, how.build ?? 0);
    set('aDo', 2, 0, (how.gear ?? -1) + (how.wear ?? 0), (how.id * 0.618) % 1);
    set('aWho', how.folk, darker(how.tone ?? 0.5, k), +(how.hood ?? 0), 0);
    set('aFit', f[0], k ? pale(f[1], k) : f[1], k ? pale(f[2], k) : f[2], f[3]);
    set('aLook', f[4] ?? 0, f[5] ?? 0, f[6] ?? 0, f[7] ?? 0);
    // what is on them stays as it was when they died; what was still running has run by then
    this.open.delete(l.row);
    if (this.bleeds(l.row, l.how.gore) || l.stained) this.gores.needsUpdate = true;
    l.stained = !!l.how.gore;
    if (f[5] > 0) for (const { g, lots } of this.layers) if (!lots) g.setDrawRange(0, g.userData.plain);
  }
  drop(l) {
    const { of } = this,
      last = of.pop();
    if (last !== l) {
      const a = last.row,
        b = l.row;
      for (const k in this.row) this.row[k].copyWithin(b * 4, a * 4, a * 4 + 4);
      this.pose.copyWithin(b * N, a * N, a * N + N);
      this.poses.needsUpdate = true;
      this.gore.copyWithin(b * WIDE * 4, a * WIDE * 4, (a + 1) * WIDE * 4);
      this.gores.needsUpdate = true;
      if (this.open.has(a)) this.open.set(b, this.open.get(a));
      else this.open.delete(b);
      last.row = b;
      of[b] = last;
    }
    this.open.delete(of.length);
    l.row = undefined;
    this.n = of.length;
  }
}

export class Laid {
  constructor(people) {
    this.people = people;
    this.t = 0;
    if (people.crowd) people.crowd.laid = this;
  }
  // Those not yet at rest, or not yet drawn, still belong to the crowd; the others are only looked after.
  show(list, seen) {
    const { people, still } = this,
      { eye } = people.stage,
      { up } = people.land;
    if (still) for (const l of [...still.of]) if (!people.lying.includes(l)) still.drop(l);
    for (const l of people.lying) {
      const d = hypot(l.x - eye.x, l.z - eye.z);
      l.d = d;
      if (l.row !== undefined) {
        if (d > seen + 20 || l.bones) still.drop(l);
        continue;
      }
      if (d > seen || l.bones) continue;
      const y = l.y ?? up(l.x, l.z);
      if (l.pose && this.#still().put(l, y)) continue;
      if (l.pose) continue; // more of them than can be drawn: the last ones wait until there is room
      list.push({ ...l.how, id: drawnAs(l), d, x: l.x, y, z: l.z, yaw: l.yaw, work: 0, sit: 0, down: true, plays: l.ends?.look.plays ?? l.how.plays, dead: true, old: l.old }); // prettier-ignore
    }
  }
  #still() {
    const { stage, homes } = this.people;
    return (this.still ??= new Still(stage, {
      uFolk: homes.U.uFolk,
      uFire: homes.U.uFire,
      uBounce: homes.U.uBounce,
    }));
  }
  // After the crowd has been drawn: whoever has not moved since the last look is at rest.
  settle(dt) {
    const { people } = this,
      { crowd, lying } = people;
    this.t += dt;
    for (const l of lying) {
      if (l.pose || l.bones || l.ends) continue;
      const k = crowd.known.get(drawnAs(l));
      if (!k || k.seen !== crowd.tick) continue;
      l.rest = (l.rest ?? 0) + dt;
      if (l.rest < (l.old ? 0.2 : REST) || this.t < (l.look ?? 0)) continue;
      const now = crowd.pose.slice(k.row * N, k.row * N + N),
        was = l.was;
      l.was = now;
      l.look = this.t + 0.15;
      if (l.rest < 7 && !was?.every((v, i) => abs(v - now[i]) < 0.004)) continue;
      l.was = undefined;
      l.pose = now;
      delete l.how.plays;
      // what they had lost by then, if a game keeps account of that (wounds.js)
      l.how.gore = people.gore.get(l.how.p);
      if (!l.old) l.how.lost = people.wounds?.now?.(l.how.p)?.lost?.map(o => ({ ...o }));
      l.yaw = k.yaw;
      // what they had in their hands lies there as part of them
      l.how.build = l.how.build ?? k.p.build;
    }
  }
  // They have grown older, or somebody has taken something from them.
  again(l) {
    if (l.row !== undefined) this.still.write(l, l.y ?? this.people.land.up(l.x, l.z));
  }

  // ---- somebody comes for them
  // l: the dead; who: one or two of people.list, who go to them and take them to `to` ({ x, z }). how: { by, side } of haul.js's `ways`, or 'lifts' for two who
  // carry them off the ground; if it is not given, or cannot be done with what is left of them, one is chosen. done(l): they are there. left(l): it came to
  // nothing, and they lie where they are by then. false where there is no way to them, or from there.
  fetch(who, l, to, { how, done, left } = {}) {
    const os = [who].flat(),
      { errands } = this.people;
    if (!l.pose || l.held || !os.length || os.some(o => errands.has(o.id))) return false;
    const T = new Team(this, l, to, { done, left });
    return T.goes(os, how) && T;
  }
  // Where a part of somebody lying there is in the world.
  #part(l, part, y) {
    const [a, , b] = moved(l.pose, 0, part, [0, y, 0]),
      t = l.how.tall ?? 1,
      c = cos(l.yaw),
      s = sin(l.yaw);
    return [l.x + (c * a + s * b) * t, l.z + (c * b - s * a) * t];
  }
  // An arrow stays in them: crowd.stuck(), for those who are no longer in the crowd.
  stuck(id, { part, at, way }) {
    const l = this.people.lying.find(l => l.row !== undefined && drawnAs(l) === id);
    if (!l) return null;
    const { still } = this,
      t = l.how.tall ?? 1,
      c = cos(l.yaw),
      s = sin(l.yaw),
      a = moved(still.pose, l.row * N, part, at),
      b = moved(still.pose, l.row * N, part, at.map((v, i) => v + way[i])), // prettier-ignore
      v = b.map((e, i) => e - a[i]);
    return {
      x: l.x + (c * a[0] + s * a[2]) * t,
      y: (l.y ?? this.people.land.up(l.x, l.z)) + a[1] * t,
      z: l.z + (c * a[2] - s * a[0]) * t,
      way: [c * v[0] + s * v[2], v[1], c * v[2] - s * v[0]],
    };
  }
  // Without anybody seeing it.
  clear() {
    this.people.errands.clear();
    for (const l of this.people.lying) l.held = undefined;
  }
}
// One or two of them with somebody who is dead, from when they set out until they let go: they go to where they have to stand, wait for each other, take hold, and
// go to where it is to be. What becomes of the body in their hands is haul.js.
class Team {
  constructor(laid, l, to, o) {
    Object.assign(this, { laid, l, to, ...o, who: [], leg: 'go', t: 0 });
  }
  get people() {
    return this.laid.people;
  }
  // The ways in which they could take hold, the best first: what is asked for, if what is left of them allows it; then at the end that points the way they are going,
  // so that nobody is pulled round over themselves; and then at the other, if there is no getting to that one.
  #hows(os, how) {
    const { l, to, people } = this,
      { lost } = l.how,
      all = ways(lost),
      two = os.length > 1,
      first = people.errands.route(l, to) ?? [[to.x, to.z]],
      p = first.find(([x, z]) => hypot(x - l.x, z - l.z) > 1.5) ?? first.at(-1),
      way = { x: p[0], z: p[1] },
      f = how && all.find(w => w.by === how.by && (w.side ?? 0) === (how.side ?? 0)),
      list = [way, { x: 2 * l.x - way.x, z: 2 * l.z - way.z }].map(q => choose(l, q, os[0].id, two));
    if (how === 'lifts' && two && lifted(lost)) list.unshift([{ end: 'feet' }, { end: 'head' }]);
    else if (f && !two) list.unshift([f]);
    return list;
  }
  goes(os, how) {
    const { people, l } = this,
      { errands } = people;
    let as, n, at, out, then;
    for (as of this.#hows(os, how)) {
      n = min(os.length, as.length);
      at = as.slice(0, n).map((h, i) => stands(l, h, os[i].id, os[i].tall));
      out = os.slice(0, n).map((o, i) => errands.route(o, at[i]));
      then = out.every(Boolean) && errands.route(at[0], this.to);
      if (then) break;
    }
    if (!then) return false;
    this.lifts = !!as[0].end;
    this.as = as;
    this.then = then;
    this.who = os.slice(0, n).map((o, i) => {
      const was = errands.trips.get(o.id);
      return Object.assign(was ?? errands.start(o, {}), { team: this, l, way: out[i], at: at[i], how: { ...as[i] }, beside: undefined, leg: 'go', t: 0, has: undefined, does: undefined }); // prettier-ignore
    });
    Object.assign(this, { leg: 'go', t: 0 });
    l.held = this.who[0].id;
    if (!errands.teams.includes(this)) errands.teams.push(this);
    return true;
  }
  #ends() {
    const { teams } = this.people.errands,
      i = teams.indexOf(this);
    if (i >= 0) teams.splice(i, 1);
    this.limp?.rest();
    this.limp = null;
    this.l.held = undefined;
    this.laid.again(this.l);
  }
  // One of them is gone. The other does it alone, or it is left.
  leaves(t) {
    this.who = this.who.filter(o => o !== t);
    const [o] = this.who;
    if (o && this.limp) {
      // they keep hold of the end they have
      const { by, side } = o.how;
      o.how = this.lifts ? { by: o.how.end === 'feet' && ways(this.l.how.lost).some(w => w.by === 'legs') ? 'legs' : 'shoulders' } : { by, side }; // prettier-ignore
      this.lifts = false;
      if (this.c) Object.assign(this.c, { x: o.x, z: o.z, yaw: undefined, face: undefined });
      return;
    }
    if (o && this.goes([{ id: o.id, x: o.x, z: o.z, yaw: o.yaw }])) return;
    if (o) this.people.errands.home(o);
    this.#ends();
    this.left?.(this.l);
  }
  // at: those of people.list who are on an errand, by id.
  step(dt, at) {
    const { l, who, people } = this,
      { errands, land } = people,
      os = who.map(t => at.get(t.id));
    if (!people.lying.includes(l)) {
      for (const t of who) errands.home(t);
      return this.#ends();
    }
    this.t += dt;
    if (this.leg === 'go') {
      let ready = true;
      for (const t of who) {
        const there = errands.on(t, WALK, dt),
          to = there ? t.at.yaw : (t.face ?? t.yaw);
        turn(t, to, 5, dt);
        if (!there || abs(wrap(to - t.yaw)) > 0.12) ready = false;
      }
      if (!ready) return;
      this.limp = new Limp(l, land.up);
      this.leg = 'bends';
    }
    if (this.leg === 'bends' && this.limp.ready) {
      Object.assign(this, { leg: 'drags', c: this.#middle(), t: 0 });
      this.c.way = this.then.map(p => p.slice());
    }
    if (this.leg === 'drags' && this.#moves(dt)) {
      this.leg = 'lowers';
      this.limp.lower();
    }
    who.forEach((t, i) => {
      t.leg = this.leg;
      t.does = this.lifts ? { lifts: t.how } : { drags: t.how };
      Object.assign(os[i], { x: t.x, z: t.z, y: land.up(t.x, t.z), yaw: t.yaw }, t.does);
    });
    this.limp.step(dt, os);
    if (l.row !== undefined) {
      const { still } = this.laid;
      this.limp.write(still.pose, l.row * N);
      still.poses.needsUpdate = true;
      this.laid.again(l);
    }
    if (this.leg !== 'lowers' || !this.limp.low) return;
    this.#ends();
    for (const t of who) errands.home(t);
    this.done?.(l);
  }
  // The point that goes along the way: whoever is alone, the one in front of two who carry, the middle between two who drag.
  #middle() {
    const [a, b] = this.who;
    return !b || this.lifts ? { x: a.x, z: a.z } : { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  }
  // One step along the way, but only as far round as the body can come after them; near a corner or the end, and where there is a wall, the way itself counts.
  #along(v, dt) {
    const { c, limp, people } = this,
      { land, stage } = people;
    while (c.way.length && hypot(c.way[0][0] - c.x, c.way[0][1] - c.z) < (c.way.length > 1 ? 0.4 : 0.12)) c.way.shift(); // prettier-ignore
    if (!c.way.length) return true;
    const [x, z] = c.way[0],
      d = hypot(x - c.x, z - c.z),
      want = atan2(c.x - x, c.z - z),
      ahead = limp.steer(want);
    let yaw = ahead + wrap(want - ahead) * max(0, 1 - d / 1.5);
    const X = c.x - sin(yaw) * 0.45,
      Z = c.z - cos(yaw) * 0.45;
    if (stage.inWall?.(X, land.up(X, Z), Z)) yaw = want;
    const far = min(d, v * dt);
    c.x -= sin(yaw) * far;
    c.z -= cos(yaw) * far;
    c.face = yaw;
    return false;
  }
  // Whether others who take somebody away are just ahead on the same way: nobody walks through them. Of two who are each in the other's way, the first goes.
  #waits(dt) {
    const { c, people } = this,
      { teams } = people.errands,
      [x, z] = c.way[0] ?? [c.x, c.z],
      l = hypot(x - c.x, z - c.z) || 1,
      ahead = (a, X, Z, q) => {
        const dx = q.x - a.x,
          dz = q.z - a.z,
          on = dx * X + dz * Z;
        return on > 0 && on < 2 && abs(dx * Z - dz * X) < 0.9;
      },
      stops = teams.some((t, i) => {
        if (t === this || !t.c || t.leg === 'go') return false;
        if (![t.l, ...t.who].some(q => ahead(c, (x - c.x) / l, (z - c.z) / l, q))) return false;
        const [u, v] = t.c.way[0] ?? [t.c.x, t.c.z],
          m = hypot(u - t.c.x, v - t.c.z) || 1,
          back = [this.l, ...this.who].some(q => ahead(t.c, (u - t.c.x) / m, (v - t.c.z) / m, q));
        return !back || i < teams.indexOf(this);
      });
    this.stood = stops ? (this.stood ?? 0) + dt : max(0, (this.stood ?? 0) - dt);
    // and not for ever
    return stops && this.stood < 15;
  }
  #moves(dt) {
    if (this.#waits(dt)) return false;
    const { c, who, lifts, l } = this,
      [t, u] = who,
      // the first metre is slow
      v = pace(t.how, t.id) * min(1, 0.3 + 0.7 * this.t),
      there = this.#along(v, dt),
      on = way(t.how, t.id) > 0 ? 0 : Math.PI;
    if (lifts) {
      [t.x, t.z] = [c.x, c.z];
      const d = hypot(t.x - u.x, t.z - u.z) || 1;
      // the one behind comes after the one in front
      u.x = t.x - ((t.x - u.x) / d) * APART;
      u.z = t.z - ((t.z - u.z) / d) * APART;
      const a = atan2(-(t.x - u.x), -(t.z - u.z));
      turn(t, a, 3, dt);
      turn(u, a, 3, dt);
      return there;
    }
    c.yaw ??= t.yaw - on;
    turn(c, c.face ?? c.yaw, 1.8, dt);
    if (!u) {
      [t.x, t.z] = [c.x, c.z];
      turn(t, c.yaw + on, 2.2, dt);
      return there;
    }
    for (const q of who) {
      const s = (q.beside ??= beside(l, q.how)),
        x = c.x + cos(c.yaw) * s,
        z = c.z - sin(c.yaw) * s,
        d = hypot(x - q.x, z - q.z),
        k = d ? min(1, ((v + 0.5) * dt) / d) : 1;
      q.x += (x - q.x) * k;
      q.z += (z - q.z) * k;
      turn(q, c.yaw + on, 2.2, dt);
    }
    return there;
  }
}
// How somebody lying there is written down, and read again. p is lost: only their name is kept.
export const written = l => {
  const h = l.how;
  return {
    x: +l.x.toFixed(2),
    z: +l.z.toFixed(2),
    yaw: +l.yaw.toFixed(2),
    since: +(l.since ?? 0).toFixed(3),
    k: [h.id, +(h.tall ?? 1).toFixed(3), h.folk, +(h.tone ?? 0.5).toFixed(3), +(h.hood ?? 0), h.gear ?? -1, h.wear ?? 0, +(h.build ?? 0).toFixed(2)], // prettier-ignore
    ...(h.fit && { fit: [...h.fit].map(v => +v.toFixed(3)) }),
    ...(h.fall && { fall: h.fall }),
    ...(h.bare && { bare: 1 }),
    ...(h.lost?.length && { lost: h.lost.map(({ what, side, low }) => [what, side ?? 0, low ? 1 : 0]) }),
    ...(l.who && { who: l.who }),
  };
};
export const read = o => {
  const [id, tall, folk, tone, hood, gear, wear, build] = o.k;
  return {
    how: { id, tall, folk, tone, hood, gear, wear, build, fit: o.fit, fall: o.fall, bare: !!o.bare, lost: o.lost?.map(([what, side, low]) => ({ what, side, low: !!low })), p: { id: id % 1e5, name: o.who?.name } }, // prettier-ignore
    x: o.x,
    z: o.z,
    yaw: o.yaw,
    since: o.since,
    who: o.who,
    old: true, // they have been lying there: nobody falls down again
  };
};
export const luck = (l, n) => hash(l.how.id % 65521, Math.floor(l.since ?? 0) % 9973, 2400 + n);
// Where the joints of somebody at rest ended up, for whoever draws what is left of them (`skeleton` in graves.js): [x, z] in centimetres, in their own frame.
const JOINT = [['chest', 0, 1.45], ['head', 0, 1.68], ['hips', 0, 0.95], ...[-1, 1].flatMap(s => [['arm', s * 0.19, 1.4], ['fore', s * 0.21, 1.13], ['hand', s * 0.22, 0.86]].map(([n, x, y]) => [n + (s < 0 ? 'L' : 'R'), x, y])), ...[-1, 1].flatMap(s => [['thigh', s * 0.1, 0.92], ['shin', s * 0.1, 0.47], ['shin', s * 0.1, 0.08]].map(([n, x, y]) => [n + (s < 0 ? 'L' : 'R'), x, y]))]; // prettier-ignore
export const joints = (pose, tall = 1) =>
  JOINT.map(([n, x, y]) => {
    const [a, , b] = moved(pose, 0, PART[n], [x, y, 0]);
    return [Math.round(a * tall * 100), Math.round(b * tall * 100)];
  });

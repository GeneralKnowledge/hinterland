// The dead who lie where they fell. Somebody who has come to rest is taken out of the crowd as they were drawn last: their pose and what they have on are copied
// once and never worked out again, so that forty of them cost hardly more than one. They get older, and paler, and in the end they are bones; or somebody
// comes, takes them under the arms and drags them off. people.js makes one of these for itself where a game has set `stage.laid`; who comes, where to, and
// what is kept is the game's affair (hinterland/js/fallen.js).
// One of them, in people.lying: { how: what they look like (People.look), x, z, yaw, day } and here
//   age      in days, told by the game          bones    whether there is nothing left but those: then they are not drawn here
//   pose     the bones as they came to rest     held     by whom they are being dragged just now
import { Crowd } from './crowd.js';
import { PART, PARTS } from './moves.js';
import { moved } from './solid.js';
import { hash } from './random.js';

const ROWS = 64,
  N = PARTS * 8,
  REST = 2.2, // seconds on the ground before anybody looks whether they still move
  WALK = 1.35,
  DRAG = 0.62,
  ARM = 0.6,
  LIFT = 0.24, // how steeply their back leaves the ground while somebody has them under the arms // metres between whoever drags and the head of the one they drag
  { sin, cos, hypot, atan2, min, max, abs } = Math,
  wrap = a => atan2(sin(a), cos(a));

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

// A way from a to b round whatever stands there: [[x, z], ..] without a, or null. shut(x, z): whether one cannot stand there. It looks no further than it must:
// where the straight way is free it asks for nothing else.
export function around(a, b, shut, { most = 1500 } = {}) {
  const free = (x0, z0, x1, z1) => {
    const n = Math.ceil(hypot(x1 - x0, z1 - z0) / 0.6);
    for (let i = 1; i < n; i++) if (shut(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n)) return false;
    return true;
  };
  if (free(a.x, a.z, b.x, b.z)) return [[b.x, b.z]];
  // squares of a metre, the most promising first
  const X = Math.round(b.x - a.x),
    Z = Math.round(b.z - a.z),
    key = (i, j) => `${i} ${j}`,
    left = (i, j) => 1.2 * hypot(X - i, Z - j),
    open = [{ i: 0, j: 0, g: 0, f: left(0, 0), of: null }],
    seen = new Map([[key(0, 0), 0]]);
  for (let n = 0; open.length && n < most; n++) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[k].f) k = i;
    const q = open[k];
    open[k] = open.at(-1);
    open.pop();
    if (abs(q.i - X) < 2 && abs(q.j - Z) < 2 && free(a.x + q.i, a.z + q.j, b.x, b.z)) {
      const way = [[b.x, b.z]];
      for (let p = q; p.of; p = p.of) way.unshift([a.x + p.i, a.z + p.j]);
      // only the corners
      const out = [];
      let at = [a.x, a.z],
        i = 0;
      while (i < way.length) {
        let j = min(way.length - 1, i + 12);
        while (j > i && !free(...at, ...way[j])) j--;
        out.push((at = way[j]));
        i = j + 1;
      }
      return out;
    }
    for (const [u, v] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      // prettier-ignore
      const i = q.i + u,
        j = q.j + v,
        g = q.g + hypot(u, v),
        was = seen.get(key(i, j));
      if (was !== undefined && was <= g) continue;
      if (
        shut(a.x + i, a.z + j) ||
        (u && v && (shut(a.x + q.i + u, a.z + q.j) || shut(a.x + q.i, a.z + q.j + v)))
      ) {
        // prettier-ignore
        seen.set(key(i, j), -1);
        continue;
      }
      seen.set(key(i, j), g);
      open.push({ i, j, g, f: g + left(i, j), of: q });
    }
  }
  return null;
}

class Still extends Crowd {
  constructor(stage, o) {
    super(stage, { ...o, max: ROWS });
    this.of = []; // who is in which row
    for (const { g } of this.layers) g.setDrawRange(0, g.userData.poor);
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
    if (f[5] > 0) for (const { g } of this.layers) g.setDrawRange(0, g.userData.plain);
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
      last.row = b;
      of[b] = last;
    }
    l.row = undefined;
    this.n = of.length;
  }
}

export class Laid {
  constructor(people) {
    this.people = people;
    this.trips = new Map(); // by who is on the way: see fetch()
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
      list.push({ ...l.how, id: drawnAs(l), d, x: l.x, y, z: l.z, yaw: l.yaw, work: 0, sit: 0, down: true, dead: true, old: l.old }); // prettier-ignore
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
      if (l.pose || l.bones) continue;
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
      // what they had lost by then, if a game keeps account of that (wounds.js)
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
  // o: one of people.list, who goes to l and drags them to `to` ({ x, z }), by land.route(from, to) if there is one, [[x, z], ..]. done(l): they are there.
  // left(l): it came to nothing, and they lie where they lie. Comes back false where there is no way to them, or from there.
  fetch(o, l, to, { done, left } = {}) {
    if (!l.pose || l.held || this.trips.has(o.id)) return false;
    const [x, z] = this.#head(l),
      [X, Z] = this.#hips(l),
      a = atan2(x - X, z - Z),
      at = { x: x + sin(a) * ARM, z: z + cos(a) * ARM },
      way = this.#route(o, at),
      then = way && this.#route(at, to);
    if (!then) return false;
    const t = { id: o.id, way, then, l, to, done, left, x: o.x, z: o.z, yaw: o.yaw, leg: 'go', t: 0, lost: 0 }; // prettier-ignore
    l.held = o.id;
    this.trips.set(o.id, t);
    return t;
  }
  #route(a, b) {
    const { land, stage } = this.people;
    if (land.route) return [...land.route(a, b), [b.x, b.z]];
    if (!stage.inWall) return [[b.x, b.z]];
    return around(a, b, (x, z) => stage.inWall(x, land.up(x, z), z));
  }
  // Their head and shoulders off the ground by k, 0 to 1, and the feet still on it: all of them turned about the line their feet are on.
  #raise(l, k) {
    if (l.row === undefined) return;
    const { pose } = l,
      { still } = this,
      [a, , b] = moved(pose, 0, PART.chest, [0, 1.42, 0]),
      [c, , d] = [PART.shinL, PART.shinR].map(p => moved(pose, 0, p, [0, 0.08, 0])).reduce((p, q) => p.map((v, i) => (v + q[i]) / 2)), // prettier-ignore
      n = hypot(a - c, b - d) || 1,
      u = [-(b - d) / n, 0, (a - c) / n], // lies across them
      s = sin((LIFT * k) / 2),
      w = cos((LIFT * k) / 2),
      [X, , Z] = [u[0] * s, 0, u[2] * s],
      o = l.row * N,
      to = still.pose;
    for (let i = 0; i < N; i += 8) {
      const [x, y, z, e, p, q, r] = pose.subarray(i, i + 7),
        P = p - c,
        R = r - d,
        // q' = turn * q, and what it moves by turns with it
        f = -Z * q,
        g = Z * P - X * R,
        h = X * q;
      to.set([w * x + X * e - Z * y, w * y + Z * x - X * z, w * z + Z * e + X * y, w * e - X * x - Z * z, P + 2 * (w * f - Z * g) + c, q + 2 * (w * g + Z * f - X * h), R + 2 * (w * h + X * g) + d], o + i); // prettier-ignore
    }
    still.poses.needsUpdate = true;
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
  #head(l) {
    return this.#part(l, PART.chest, 1.42);
  }
  #hips(l) {
    return this.#part(l, PART.hips, 0.95);
  }
  drop(id) {
    const t = this.trips.get(id);
    if (!t) return;
    this.trips.delete(id);
    if (t.leg === 'home') return;
    t.l.held = undefined;
    this.#raise(t.l, 0);
    t.left?.(t.l);
  }
  // Those who are on the way are where that takes them, whatever else they would be doing. Before the crowd is drawn.
  lead(list, dt) {
    const { trips, people } = this,
      { up } = people.land;
    if (!trips.size) return;
    const at = new Map(list.map(o => [o.id, o]));
    for (const t of [...trips.values()]) {
      const o = at.get(t.id);
      if (!o || people.fray.has(t.id) || (t.leg !== 'home' && !people.lying.includes(t.l)) || o.p.dead) {
        // struck at, or gone from here
        if (!o && (t.lost += dt) < 2) continue;
        this.drop(t.id);
        continue;
      }
      t.lost = 0;
      this.#step(t, dt, o);
      if (t.leg === 'over') {
        // the last few steps to where they would be by now
        trips.delete(t.id);
        people.fray.set(t.id, {
          x: t.x,
          z: t.z,
          yaw: t.yaw,
          mode: 'back',
          foe: 'you',
          t: 0,
          next: 1,
          end: 90,
        });
      }
      Object.assign(o, { x: t.x, z: t.z, y: up(t.x, t.z), yaw: t.yaw, sit: 0, work: 0, act: undefined, gear: -1, exact: true, seat: undefined, plays: undefined, clip: undefined, floor: false, doing: 'carries' }); // prettier-ignore
      if (t.leg === 'bends' || t.leg === 'drags') o.drags = {};
    }
  }
  #on(t, v, dt) {
    let left = v * dt;
    while (t.way.length) {
      const [x, z] = t.way[0],
        d = hypot(x - t.x, z - t.z);
      if (d > left) {
        t.x += ((x - t.x) / d) * left;
        t.z += ((z - t.z) / d) * left;
        t.face = atan2(-(x - t.x), -(z - t.z));
        return false;
      }
      [t.x, t.z] = [x, z];
      left -= d;
      t.way.shift();
    }
    return true;
  }
  // o: them, as they would be if they had not gone.
  #step(t, dt, o) {
    const { l } = t,
      turn = (to, v) => (t.yaw += max(-v * dt, min(v * dt, wrap(to - t.yaw))));
    t.t += dt;
    if (t.leg === 'home') {
      if (this.#on(t, WALK, dt)) t.leg = 'over';
      turn(t.face ?? t.yaw, 5);
      return;
    }
    const [hx, hz] = this.#head(l);
    if (t.leg === 'go') {
      const there = this.#on(t, WALK, dt);
      turn(there ? atan2(t.x - hx, t.z - hz) : (t.face ?? t.yaw), 5);
      if (there && abs(wrap(atan2(t.x - hx, t.z - hz) - t.yaw)) < 0.1) Object.assign(t, { leg: 'bends', t: 0 }); // prettier-ignore
      return;
    }
    if (t.leg === 'bends') {
      this.#raise(l, max(0, min(1, (t.t - 0.6) / 0.9)));
      if (t.t < 1.5) return;
      Object.assign(t, { leg: 'drags', way: t.then });
    }
    const there = this.#on(t, DRAG, dt);
    // The head comes after whoever has them by the shoulders, and the rest of them after the head, as a sack would on a rope.
    const [px, pz] = this.#hips(l),
      a = atan2(t.x - px, t.z - pz),
      nx = t.x - sin(a) * ARM,
      nz = t.z - cos(a) * ARM,
      was = atan2(hx - px, hz - pz);
    l.yaw += max(-1.2 * dt, min(1.2 * dt, wrap(a - was)));
    const [qx, qz] = this.#head(l);
    l.x += nx - qx;
    l.z += nz - qz;
    turn(a, 3);
    this.again(l);
    if (!there) return;
    Object.assign(t, { leg: 'home', way: this.#route(t, o) ?? [[o.x, o.z]] });
    l.held = undefined;
    this.#raise(l, 0);
    t.done?.(l);
  }
  // Without anybody seeing it.
  clear() {
    this.trips.clear();
    for (const l of this.people.lying) l.held = undefined;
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

// Somebody leaves what they are doing, goes and does something else, and goes back to it: washing a stain off the street (washed.js), picking up what lies about,
// fetching the dead (laid.js). While they are on the way this decides where they are, whatever people.js and the game would have them do, and at the end it hands them
// back where they would be by then. people.js makes one for itself, at people.errands.
//   errands.send(o, [{ to: { x, z }, near: 0.4, with: {..}, does: {..}, secs: 3, face: { x, z }, begins(t), every(t, dt, o), ends(t) }, ..], { done, left })
// o: one of people.list. Each step: they go to `to` and stop `near` metres short of it, with `with` put on their entry on the way, and then do `does` for `secs`.
// done(t): all of it is done, and they are on the way home. left(t): it came to nothing: struck at, dead, or gone from here.
const { sin, cos, hypot, atan2, min, max, abs } = Math,
  WALK = 1.35;
export const wrap = a => atan2(sin(a), cos(a));

export class Errands {
  constructor(people) {
    this.people = people;
    this.trips = new Map(); // by who is on the way
    this.teams = []; // what several of them do together: { step(dt, at) }, for laid.js
  }
  has(id) {
    return this.trips.has(id);
  }
  // From a to b: [[x, z], ..], or null where there is no way.
  route(a, b) {
    const { land, stage } = this.people;
    if (land.route) return [...land.route(a, b), [b.x, b.z]];
    if (!stage.inWall) return [[b.x, b.z]];
    return around(a, b, (x, z) => stage.inWall(x, land.up(x, z), z));
  }
  start(o, more) {
    const t = { id: o.id, way: [], x: o.x, z: o.z, yaw: o.yaw ?? 0, leg: 'go', t: 0, ...more };
    this.trips.set(o.id, t);
    return t;
  }
  send(o, steps, { done, left } = {}) {
    if (this.trips.has(o.id) || this.people.fray.has(o.id)) return null;
    const way = this.route(o, steps[0].to);
    if (!way) return null;
    return this.start(o, { way: short(way, steps[0].near, o), steps, n: 0, done, left });
  }
  // They leave it, wherever they are, and their day takes them back.
  drop(id) {
    const t = this.trips.get(id);
    if (!t) return;
    this.trips.delete(id);
    if (t.leg === 'home') return;
    if (t.team) t.team.leaves(t);
    else t.left?.(t);
  }
  // They go back to wherever they would be by then: which way, is found once that is known.
  home(t) {
    Object.assign(t, { leg: 'home', team: undefined, has: undefined, does: undefined, way: null });
  }
  // Before the crowd is drawn: they are where their errand takes them.
  lead(list, dt) {
    const { trips, people } = this,
      { up } = people.land,
      { eye } = people.stage;
    if (!trips.size) return;
    const at = new Map();
    for (const o of list) if (trips.has(o.id)) at.set(o.id, o);
    for (const t of [...trips.values()]) {
      let o = at.get(t.id);
      if (o) t.day = { ...o };
      else if (t.day) {
        // by now they would have gone indoors: that waits until this is done, and then they go in where they were last to be seen
        o = { ...t.day, d: hypot(t.x - eye.x, t.z - eye.z) };
        at.set(t.id, o);
        list.push(o);
      }
      if (!o || people.fray.has(t.id) || o.p.dead) {
        this.drop(t.id);
        continue;
      }
      if (t.leg === 'home') {
        t.way ??= this.route(t, o) ?? [[o.x, o.z]];
        if (this.on(t, WALK, dt)) this.#back(t);
        turn(t, t.face ?? t.yaw, 5, dt);
      } else if (t.steps) this.#step(t, dt, o);
    }
    for (const q of [...this.teams]) q.step(dt, at);
    for (const [id, o] of at) {
      const t = trips.get(id) ?? this.over?.get(id);
      if (!t) continue;
      Object.assign(o, { x: t.x, z: t.z, y: up(t.x, t.z), yaw: t.yaw, sit: 0, work: 0, act: undefined, gear: -1, exact: true, seat: undefined, plays: undefined, clip: undefined, floor: false, doing: 'carries' }, t.has, t.does); // prettier-ignore
    }
    this.over?.clear();
  }
  // The last few steps to where they would be by now are people.js's.
  #back(t) {
    this.trips.delete(t.id);
    (this.over ??= new Map()).set(t.id, t);
    this.people.fray.set(t.id, { x: t.x, z: t.z, yaw: t.yaw, mode: 'back', foe: 'you', t: 0, next: 1, end: 90 }); // prettier-ignore
  }
  // Along their way. True: they are there.
  on(t, v, dt) {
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
  #step(t, dt, o) {
    const s = t.steps[t.n];
    t.t += dt;
    if (t.leg === 'go') {
      t.has = s.with;
      const there = this.on(t, s.pace ?? WALK, dt),
        f = s.face ?? (s.near ? s.to : null),
        to = there && f ? atan2(t.x - f.x, t.z - f.z) : (t.face ?? t.yaw);
      turn(t, to, 5, dt);
      s.every?.(t, 0, o);
      if (!there || (f && abs(wrap(to - t.yaw)) > 0.15)) return;
      Object.assign(t, { leg: 'does', t: 0, does: s.does });
      s.begins?.(t);
      return;
    }
    s.every?.(t, dt, o);
    if (t.t < (s.secs ?? 0)) return;
    s.ends?.(t);
    t.n++;
    t.does = undefined;
    const next = t.steps[t.n];
    if (!next) {
      this.home(t);
      t.done?.(t);
      return;
    }
    const way = this.route(t, next.to);
    if (!way) return void this.drop(t.id);
    Object.assign(t, { leg: 'go', t: 0, way: short(way, next.near, t), has: next.with });
  }
  clear() {
    for (const id of [...this.trips.keys()]) this.drop(id);
    this.trips.clear();
    this.teams.length = 0;
  }
}
export const turn = (t, to, v, dt) => (t.yaw += max(-v * dt, min(v * dt, wrap(to - t.yaw))));
// Stops so many metres before the end.
function short(way, near = 0, from) {
  if (!near) return way;
  const l = [[from.x, from.z], ...way],
    [X, Z] = l.pop(),
    d = () => hypot(l.at(-1)[0] - X, l.at(-1)[1] - Z);
  while (l.length > 1 && d() < near) l.pop();
  const [x, z] = l.at(-1),
    e = d();
  // from outside up to there; whoever is too near already goes straight back from it
  if (abs(e - near) > 0.02) l.push(e > 0.05 ? [X + ((x - X) / e) * near, Z + ((z - Z) / e) * near] : [X + near, Z]); // prettier-ignore
  return l.slice(1);
}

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

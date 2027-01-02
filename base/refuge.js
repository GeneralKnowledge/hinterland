// Where those who run away run to. Behind a door, which they then hold shut from the inside with whoever else is in there, and push something heavy against; or up on to a low roof,
// a wall or a cart, whatever is nearer. Whoever is after them can push the door in: the more there are behind it and the longer they have had, the harder. Then some go out by the
// upper window, the bold with a jump and the careful by their hands, and not everybody lands well; the others have nowhere left to go. For those of brawl.js who flee (f.mode 'flee').
//   people.refuge = o => ({ id, way: [[x, z], ...] up to the door, door: { x, z }, window: { x, y, z, yaw } or null, rooms() }), or null: asked once, when they begin to run.
//      rooms(): places inside to be found in when the door has been broken in, [{ x, y, z, yaw }], or null
//   people.solids = (x, z, r) => what stands there, as walker.js has it, for whoever climbs
//   people.onFall(o, high)   somebody came down badly from so many metres
//   refuge.holds(id)         { n: how many are behind it, push() } while a door is held, or null. push() is true when it gives way.
import { climb, drop } from './acts.js';
import { floorAt } from './blocks.js';
import { hash } from './random.js';

const { hypot, sin, cos, atan2, min, max, floor, PI } = Math,
  RUN = 4.7,
  between = (a, b) => a + (b - a) * Math.random(),
  num = id =>
    typeof id === 'number' ? id : [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 1e6, 7);

// The nearest place up on something, for whoever runs from (ex, ez): { x, z the foot of it, y: how high the top is over it, yaw: which way it lies }. Low enough to get up, with room on it.
export function ledge(list, x, z, y, ex, ez, up) {
  let best = null,
    least = 9;
  const away = atan2(x - ex, z - ez),
    top = (X, Z) => {
      let h = -1e9;
      for (const e of list) {
        if (!e.solids?.length || e.tree) continue;
        const { d } = e,
          [c, s] = [cos(d.yaw), sin(d.yaw)],
          [a, b] = [X - d.x, Z - d.z];
        // floorAt looks from just above a step: from as high as anybody can reach
        h = max(h, floorAt(e.solids, a * c - b * s, y + 2.1 - d.y, a * s + b * c) + d.y);
      }
      return h;
    };
  if (!list.length) return null;
  for (let i = -4; i <= 4; i++) {
    const a = away + i * 0.35,
      [ux, uz] = [sin(a), cos(a)];
    let was = null;
    for (let r = 0.6; r < least && r < 8; r += 0.3) {
      const [X, Z] = [x + ux * r, z + uz * r],
        g = up(X, Z),
        h = top(X, Z) - g;
      if (h < 0.35) {
        was = [X, Z];
        continue;
      }
      if (h > 0.9 && h < 2.7 && was) {
        // room to crouch, not the point of a fence post or the slope of a roof
        const [bx, bz] = [X + ux * 0.45, Z + uz * 0.45],
          flat = [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].map(([p, q]) => top(bx + p, bz + q)); // prettier-ignore
        if (max(...flat) - min(...flat) < 0.3) {
          best = { x: was[0], z: was[1], h: flat[0] - up(...was), yaw: atan2(-ux, -uz), on: 0.45 + hypot(X - was[0], Z - was[1]) }; // prettier-ignore
          least = r;
        }
      }
      break;
    }
  }
  return best;
}
export class Refuge {
  constructor(people) {
    this.people = people;
    this.doors = new Map(); // id: { id, in: [the entries of brawl.js], since, holds, broken }
    this.went = this.leapt = this.climbed = this.hurt = 0;
  }
  // ---- on the way there
  // Which way they run now, [vx, vz], or null when they have nowhere in particular to go.
  flees(id, f, o, st, dt) {
    const { people } = this;
    if (f.refuge === undefined) {
      f.refuge = null;
      const age = o.world?.age?.(o.p) ?? 30,
        able = !f.lame && age > 11 && age < 55 && !o.lost?.length,
        n = num(id),
        to = people.refuge?.(o, f) ?? null,
        // the nimble go up on something if that is nearer
        L = able && hash(n, floor(f.x), 2701) < 0.55 && people.solids ? ledge(people.solids(f.x, f.z, 9), f.x, f.z, o.y, st.x, st.z, people.land.up) : null; // prettier-ignore
      let long = 0;
      if (to) for (let i = 0, a = [f.x, f.z]; i < to.way.length; a = to.way[i++]) long += hypot(to.way[i][0] - a[0], to.way[i][1] - a[1]); // prettier-ignore
      if (L && (!to || hypot(L.x - f.x, L.z - f.z) * 2 < long)) f.refuge = { ledge: L, way: [[L.x, L.z]] };
      else if (to && long < 60) f.refuge = { ...to, way: to.way.slice() };
      if (f.refuge) f.end = max(f.end, f.t + long / 3 + 8);
    }
    const R = f.refuge;
    if (!R) return null;
    while (R.way.length > 1 && hypot(R.way[0][0] - f.x, R.way[0][1] - f.z) < 0.9) R.way.shift();
    const [x, z] = R.way[0],
      d = hypot(x - f.x, z - f.z),
      last = R.way.length === 1;
    // somebody stands between them and it: any other way will do
    const toward =
      ((x - f.x) * (st.x - f.x) + (z - f.z) * (st.z - f.z)) / (d * hypot(st.x - f.x, st.z - f.z) || 1);
    if (hypot(st.x - f.x, st.z - f.z) < 3 && toward > 0.6 && d > 1.2) return ((f.refuge = null), null);
    if (last && d < (R.ledge ? 0.25 : 0.55)) {
      if (R.ledge) this.#climbs(f, R.ledge);
      else this.#in(f, R);
      return [0, 0];
    }
    const v = min(f.lame ? 1.4 : RUN * (0.86 + 0.2 * hash(num(id), 3, 2702)), last && R.ledge ? max(1.2, d * 5) : 9, d / max(dt, 1e-3)); // prettier-ignore
    return [((x - f.x) / (d || 1)) * v, ((z - f.z) / (d || 1)) * v];
  }
  #in(f, R) {
    let D = this.doors.get(R.id);
    if (!D) this.doors.set(R.id, (D = { id: R.id, door: R.door, window: R.window, rooms: R.rooms, in: [], since: 0, wear: 0 })); // prettier-ignore
    D.in.push(f);
    this.went++;
    Object.assign(f, { mode: 'in', t: 0, end: 1e9, vx: 0, vz: 0, stays: between(25, 60), within: D });
  }
  #climbs(f, L) {
    const c = climb(L.h);
    this.climbed++;
    Object.assign(f, { mode: 'aloft', t: 0, end: 1e9, vx: 0, vz: 0, yaw: L.yaw });
    f.up = { leg: 'climbs', t: 0, h: L.h, act: c, on: L.on, stays: between(12, 30), x: f.x, z: f.z };
  }
  // ---- behind the door
  holds(id) {
    const D = this.doors.get(id);
    if (!D?.in.length || D.broken) return null;
    return { n: D.in.length, push: () => this.#pushed(D) };
  }
  // How many good shoves it takes: who leans against it, and what they have dragged there since.
  #weight(D) {
    let w = 0;
    for (const f of D.in) {
      const age = f.age ?? 30;
      w += age < 14 ? 0.4 : age > 60 ? 0.6 : 1.1;
    }
    return 0.6 + min(4, w) + min(3, D.since / 9);
  }
  #pushed(D) {
    D.wear += between(0.7, 1.3);
    if (D.wear < this.#weight(D)) return false;
    D.broken = true;
    const rooms = D.rooms?.() ?? [];
    let n = 0;
    D.in.forEach((f, i) => {
      const age = f.age ?? 30,
        leaps = D.window && !f.lame && age > 11 && age < 60 && Math.random() < (i ? 0.6 : 0.35);
      if (leaps)
        Object.assign(f, {
          mode: 'aloft',
          t: 0,
          up: { leg: 'window', t: -between(0.6, 1.6) - 1.7 * n++, w: D.window },
        });
      else if (rooms.length) {
        const r = rooms[i % rooms.length];
        Object.assign(f, {
          mode: 'cornered',
          t: 0,
          x: r.x,
          z: r.z,
          yaw: r.yaw,
          floor: r.y,
          begs: Math.random() < 0.45,
        });
      }
    });
    D.in = D.in.filter(f => f.mode === 'in');
    return true;
  }
  update(dt, st) {
    for (const [id, D] of this.doors) {
      D.since += dt;
      const near = hypot(st.x - D.door.x, st.z - D.door.z) < 9;
      if (!near) D.wear = max(0, D.wear - dt * 0.1);
      D.in = D.in.filter(f => {
        if (f.mode !== 'in') return false;
        if (near || st.out) f.t = min(f.t, f.stays - 6); // not while somebody waits out there
        if (f.t < f.stays) return true;
        this.#leaves(f, D.door);
        return false;
      });
      if (!D.in.length && (!D.broken || !near)) this.doors.delete(id);
    }
  }
  #leaves(f, at) {
    Object.assign(f, { mode: 'back', x: at.x, z: at.z, t: 0, end: 20, refuge: null, within: null, up: null });
  }
  // ---- once everybody has moved. True: whoever this is, is not moved by anybody else.
  moves(id, f, o, st, dt) {
    if (f.mode !== 'in' && f.mode !== 'aloft' && f.mode !== 'cornered') return false;
    const { up } = this.people.land;
    f.age ??= o.world?.age?.(o.p) ?? 30;
    f.stun = f.back = 0;
    o.doing = f.mode;
    Object.assign(o, {
      sit: 0,
      work: 0,
      act: undefined,
      blow: null,
      ward: null,
      gear: undefined,
      fray: f.mode,
    });
    if (f.mode === 'in') {
      f.x = f.within.door.x;
      f.z = f.within.door.z;
      o.unseen = true;
    } else if (f.mode === 'cornered') {
      // they do not take their eyes off whoever came in
      const to = atan2(f.x - st.x, f.z - st.z),
        d = hypot(f.x - st.x, f.z - st.z);
      f.yaw += atan2(sin(to - f.yaw), cos(to - f.yaw)) * min(1, dt * 4);
      o.plays = {
        name: f.begs ? 'pleads' : 'cowers',
        t: f.t * (0.8 + 0.4 * hash(num(id), 5, 2703)),
        mirror: hash(num(id), 6, 2704) < 0.5,
      };
      if (d > 14 || f.t > 90) this.#leaves(f, f.within?.door ?? f);
    } else this.#aloft(id, f, o, st, dt, up);
    Object.assign(o, {
      x: f.x,
      z: f.z,
      y: f.mode === 'cornered' ? f.floor : up(f.x, f.z) + (f.lift = max(0, f.up?.over ?? 0)),
      yaw: f.yaw,
    });
    return true;
  }
  #aloft(id, f, o, st, dt, up) {
    const U = f.up,
      n = num(id),
      mirror = hash(n, 8, 2705) < 0.5;
    U.t += dt;
    U.over = 0;
    if (U.leg === 'window') {
      const w = U.w;
      f.x = w.x;
      f.z = w.z;
      if (U.t < 0) return void (o.unseen = true);
      // the first to be seen of them is that they are out on the sill
      const h = max(0.6, w.y - up(w.x, w.z)),
        hangs = h > 2.2 && hash(n, 9, 2706) < (f.age > 40 ? 0.8 : 0.45);
      this.#drops(f, h, hangs, w.yaw);
    }
    if (U.leg === 'climbs') {
      const { act } = U,
        k = max(0, min(1, (U.t - act.from) / (act.long - act.from)));
      f.x = U.x - sin(f.yaw) * U.on * k;
      f.z = U.z - cos(f.yaw) * U.on * k;
      U.over = up(U.x, U.z) - up(f.x, f.z); // the height is in the movement
      o.plays = { name: act.name, t: U.t, mirror };
      if (U.t >= act.long) Object.assign(U, { leg: 'perches', t: 0, top: up(U.x, U.z) + U.h });
    }
    if (U.leg === 'perches') {
      const d = hypot(st.x - f.x, st.z - f.z);
      U.over = U.top - up(f.x, f.z);
      o.plays = { name: 'perches', t: U.t * (0.8 + 0.4 * hash(n, 5, 2703)), mirror };
      const to = atan2(f.x - st.x, f.z - st.z);
      f.yaw += atan2(sin(to - f.yaw), cos(to - f.yaw)) * min(1, dt * 1.5);
      if (U.t > U.stays && d > 7) {
        this.#drops(f, U.top - up(f.x, f.z), false, atan2(U.x - f.x, U.z - f.z) + PI);
        U.after = 'back';
      } else return;
    }
    if (U.leg === 'drops') {
      const { act } = U,
        // where the movement itself takes them becomes where they are while they get up
        on = (act.hangs ? -0.4 : 0.26) * max(0, min(1, (U.t - act.lands) / (act.long - 0.05 - act.lands))),
        far =
          (act.hangs ? 0 : 1.05) * max(0, min(1, (U.t - act.falls * 0.6) / (act.lands - act.falls * 0.6))) +
          on;
      f.x = U.x - sin(f.yaw) * far;
      f.z = U.z - cos(f.yaw) * far;
      U.over = U.base - up(f.x, f.z);
      if (U.t > act.lands) U.over *= max(0, 1 - (U.t - act.lands) * 6);
      o.plays = { name: act.name, t: U.t, mirror, root: [0, on] };
      if (U.t >= act.lands && !U.down) {
        U.down = true;
        // from a hang it is a man's height less
        const h = U.h - (act.hangs ? 1.7 : 0),
          risk = 0.13 * max(0, h - 1.4) * (f.age > 45 ? 1.8 : 1);
        this.people.onClash?.(f.x, f.z, min(0.5, 0.12 * h));
        if (Math.random() < risk) {
          this.hurt++;
          const { wounds } = this.people,
            leg = Math.random() < 0.5 ? 'legL' : 'legR';
          wounds?.add(o.p, leg, min(0.9, 0.2 + 0.13 * h * Math.random() + 0.08 * h), 'blunt');
          f.lame = true;
          this.people.onFall?.(o, h);
        }
      }
      if (U.t < act.long - 0.02) return;
      Object.assign(f, { mode: U.after ?? 'flee', t: 0, end: 12, refuge: U.after ? undefined : null, up: null, within: null }); // prettier-ignore
    }
  }
  #drops(f, h, hangs, yaw) {
    const { up } = this.people.land;
    this.leapt++;
    f.yaw = hangs ? yaw + PI : yaw;
    // the ground under the sill, a little way out
    Object.assign(f.up, {
      leg: 'drops',
      t: 0,
      act: drop(h, hangs),
      h,
      x: f.x,
      z: f.z,
      base: up(f.x, f.z),
      down: false,
    });
  }
}

// Going in and coming out by a door, for everybody in a crowd's list. Whatever moves them only says that they are there, or, once they are at home, that they are not;
// here somebody who is gone at a door walks through it, and somebody who has just come is let out by it. Nobody plans it, so it works for any house of any game.
// Those who are on their way through one door at the same time know of each other: the first opens it, the others go through one behind the other while it stands
// open, and the last shuts it. A door is only drawn while it is in use, over the one that is part of the house (held.js, doorleaf and doorhole).
//   const d = new Doorways((x, z) => door)     the nearest door to a place, or null: { id, x, y, z: its sill in the wall, yaw: out of the house is -z of that, wide, high }
//   d.update(list, dt, eye)                    changes the list: places, and those who are still to be seen on their way in
//   d.things                                   what is to be drawn: [{ thing, T }], in the world (Crowd.also)
import { stick } from './goods.js';
import { WOOD, IRON } from './stuff.js';

const { hypot, min, max, sin, cos, atan2, abs } = Math,
  NEAR = 1.5, // from somebody to the door, in metres, for them to be using it
  SEEN = 26, // farther off nobody looks so closely
  INSIDE = 0.75, // so far behind the wall nobody is seen any more
  TURNS = 1.65, // how far a leaf opens, inwards
  STEP = 0.6, // so far before the wall they are out
  APART = 0.75; // from one to the next in the doorway
export const THINGS = {
  // hinge at 0, a metre wide and high; its face towards -z
  doorleaf: {
    build(b) {
      const w = { mat: WOOD, solid: false },
        I = { mat: IRON, solid: false };
      for (let i = 0; i < 5; i++) b.block((i + 0.5) / 5, 0.008 * (i % 2), 0, 0.195, 0.985 - 0.006 * ((i * 2) % 3), 0.05, { ...w, seed: 0.2 + 0.13 * i }); // prettier-ignore
      for (const y of [0.16, 0.76]) {
        for (const s of [-1, 1]) b.block(0.5, y, s * 0.036, 0.92, 0.06, 0.025, { ...w, seed: 0.7 });
        b.block(0.24, y + 0.02, -0.052, 0.44, 0.02, 0.01, I);
      }
      for (const s of [-1, 1]) stick(b, [0.88, 0.47, s * 0.06], [0.88, 0.57, s * 0.06], 0.014, I);
    },
    grips: [{ at: [0.88, 0.52, -0.06], r: 0.014 }],
    end: [0, 0, 0],
  },
  // it is dark in there
  doorhole: {
    build: b => b.block(0, 0, 0, 1, 1, 0.012, { mat: 25, solid: false }),
    grips: [{ at: [0, 0, 0], r: 0.01 }],
    end: [0, 0, 0],
  },
};
export class Doorways {
  constructor(near) {
    this.near = near;
    this.was = new Map(); // everybody of the frame before, by their number
    this.on = new Map(); // the doors in use
    this.things = [];
  }
  #use(d) {
    let q = this.on.get(d.id);
    if (!q) {
      // out of the house, and along the wall
      const n = [-sin(d.yaw), -cos(d.yaw)],
        u = [cos(d.yaw), -sin(d.yaw)];
      this.on.set(d.id, (q = { ...d, n, u, now: 0, idle: 0, line: [], last: null }));
    }
    return q;
  }
  // The place so far out before a door, or in behind it.
  #at(q, far) {
    return [q.x + q.n[0] * far, q.z + q.n[1] * far];
  }
  update(list, dt, eye) {
    const now = new Map(),
      fresh = !(dt > 0 && dt < 0.25); // time has been turned, or stands still
    for (const o of list) if (!o.piece) now.set(o.id, o);
    if (!fresh && this.knows) {
      for (const [id, o] of now) if (!this.was.has(id) && this.#can(o, eye)) this.#begins(o, false);
      for (const [id, o] of this.was) if (!now.has(id) && !o.passed && this.#can(o, eye)) this.#begins({ ...o }, true); // prettier-ignore
    }
    if (fresh) this.on.clear();
    this.things.length = 0;
    for (const [id, q] of this.on) if (!this.#runs(q, now, list, dt)) this.on.delete(id);
    // as they are drawn: where somebody is then is where they go on from
    this.was.clear();
    this.knows = true;
    for (const o of list) if (!o.piece) this.was.set(o.id, o);
  }
  #can(o, eye) {
    return !o.fray && !o.down && !o.dead && !o.plays && !o.seat && !o.hauls && hypot(o.x - eye.x, o.z - eye.z) < SEEN; // prettier-ignore
  }
  #begins(o, into) {
    const d = this.near(o.x, o.z);
    if (!d || hypot(d.x - o.x, d.z - o.z) > NEAR || abs((d.y ?? o.y) - o.y) > 1) return;
    const q = this.#use(d);
    if (q.line.some(m => m.id === o.id)) return;
    q.line.push({ id: o.id, o, into, x: o.x, z: o.z, k: into ? max(0.25, (o.x - q.x) * q.n[0] + (o.z - q.z) * q.n[1]) : -INSIDE }); // prettier-ignore
  }
  // One door, for a moment. Whether it is still in use.
  #runs(q, now, list, dt) {
    const l = q.line,
      wants = l.some(m => m.into || m.k < STEP);
    q.idle = wants ? 0 : q.idle + dt;
    // it stays open for whoever is about to go through, too
    if (!wants && q.now > 0)
      for (const o of now.values()) if (o.low !== undefined && hypot(o.x - q.x, o.z - q.z) < 3 && o.id !== q.last?.id) q.idle = 0; // prettier-ignore
    const opens = wants || q.idle < (q.last?.into ? 0.35 : 0.1);
    q.now = max(0, min(1, q.now + (opens ? dt : -dt) * 1.9));
    const a = q.now * (2 - q.now) * TURNS,
      ends = [];
    l.forEach((m, i) => {
      const o = m.into ? m.o : now.get(m.id),
        before = l[i - 1]?.k < STEP || l[i - 1]?.into ? l[i - 1] : null;
      // back again, or gone altogether
      if (m.into ? now.has(m.id) : !o) return void ends.push(m);
      const [tx, tz] = m.into ? [0, 0] : [o.x, o.z],
        free = q.now > 0.62 && !(before && abs(before.k - m.k) < APART && before.into === m.into) && !(before && before.into !== m.into); // prettier-ignore
      let going = false;
      if (m.into) {
        // up to the sill in a curve, and straight on in
        if (free || m.k > 1) {
          m.k -= 1.25 * dt;
          going = true;
        }
        const aside = (m.x - q.x) * q.u[0] + (m.z - q.z) * q.u[1],
          k = max(0, 1 - (going ? 2.4 * dt : 0)) * aside,
          [x, z] = this.#at(q, m.k);
        m.x = x + q.u[0] * k;
        m.z = z + q.u[1] * k;
        if (m.k < -INSIDE) return void ends.push(m);
        Object.assign(o, { x: m.x, z: m.z, yaw: q.yaw + Math.PI, act: undefined, work: 0, sit: 0, touch: undefined, exact: true, passed: true }); // prettier-ignore
        list.push(o);
      } else {
        const [ix, iz] = this.#at(q, m.k);
        if (m.k < STEP) {
          if (free) ((m.k += 1.25 * dt), (going = true));
          if (m.k >= STEP) q.last = m;
          ((m.x = ix), (m.z = iz));
        } else if (q.last === m && !wants && q.now > 0.2 && !(m.kept > 1)) {
          // nobody else is coming: they turn round and pull it to
          m.kept = (m.kept ?? 0) + dt;
          m.yaw = q.yaw + Math.PI * 0.85;
        } else {
          // out, and after where they ought to be by now
          const dx = tx - m.x,
            dz = tz - m.z,
            far = hypot(dx, dz),
            step = dt * min(2.3, max(1.7, 1.2 * far));
          going = true;
          if (far <= step + 0.02) return void ends.push(m);
          m.x += (dx / far) * step;
          m.z += (dz / far) * step;
          m.yaw = atan2(-dx, -dz);
        }
        Object.assign(o, { x: m.x, z: m.z, yaw: m.yaw ?? q.yaw, ...(m.k < STEP && { act: undefined, work: 0, sit: 0 }) }); // prettier-ignore
      }
      // the first of them has a hand on it until it stands open
      if (!i && q.now < 0.97 && opens) o.touch = this.#hand(q, a, m.into);
    });
    for (const m of ends) {
      l.splice(l.indexOf(m), 1);
      if (m.into) q.last = m;
    }
    // the last to come out pulls it to behind them
    if (!opens && q.now > 0 && q.last && !q.last.into) {
      const o = now.get(q.last.id);
      if (o && !o.touch && hypot(o.x - q.x, o.z - q.z) < 1.1) o.touch = this.#hand(q, a, true);
    }
    const [n, u] = [q.n, q.u],
      y = q.y,
      out = 0.14,
      // as somebody outside sees it the hinge is on the right, and the leaf goes away from them
      c = cos(a),
      s = sin(a),
      hx = q.x + n[0] * out + (u[0] * q.wide) / 2,
      hz = q.z + n[1] * out + (u[1] * q.wide) / 2,
      along = [-u[0] * c - n[0] * s, -u[1] * c - n[1] * s];
    if (q.now > 0.001 || wants) {
      this.things.push({ thing: 'doorhole', T: { at: [q.x + n[0] * 0.125, y, q.z + n[1] * 0.125], X: [u[0] * q.wide, 0, u[1] * q.wide], Y: [0, q.high, 0], Z: [-n[0], 0, -n[1]] } }); // prettier-ignore
      this.things.push({ thing: 'doorleaf', T: { at: [hx, y, hz], X: [along[0] * q.wide, 0, along[1] * q.wide], Y: [0, q.high, 0], Z: [-along[1], 0, along[0]] } }); // prettier-ignore
    }
    q.edge = [hx + along[0] * q.wide * 0.88, hz + along[1] * q.wide * 0.88];
    return l.length > 0 || q.now > 0;
  }
  // The hand on the handle, for as long as it can be reached.
  #hand(q, a, outside) {
    if (!q.edge) return undefined;
    const k = outside ? 0.06 : -0.06,
      g = { x: q.edge[0] + q.n[0] * k, y: q.y + 0.52 * q.high, z: q.edge[1] + q.n[1] * k, way: [0, 1, 0], r: 0.014 }; // prettier-ignore
    return { hands: outside ? [null, g] : [g, null], most: 0.25 };
  }
}

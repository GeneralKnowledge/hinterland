// A crowd in which everybody finds their way through everybody else. Whoever moves people says where each of them is going, by the hour or however they
// like; this draws them a little beside that place while they pass somebody, and back to it. So nothing about it has to be known, or saved, anywhere else.
//   const weave = new Weave({ shut, low })        shut(x, z, y): a wall is there, low(x, z, y): [{ x, z, c, s, x0, x1, z0, z1 }], tables, stalls and whatever else
//                                                 somebody may not stand midway through, as boxes turned by an angle whose cosine and sine are c and s
//   weave.begin(now)
//   weave.put(id, x, z, { r, going, of, heavy, minds, y })   everybody and everything near. going: may be moved, r: half as wide as they are,
//                                                 close: two who are at something together, who may touch,
//                                                 beast: an animal or a cart, which those who stand there get well out of the way of,
//                                                 of: whose company they are in, firm: who steps aside for hardly anybody, as a guard does, heavy: a cart, minds: false for whoever is too far off to matter
// Those who stand there do not stand in each other either: whoever came last, or was put there, keeps a step beside whoever was there before.
//   weave.step() -> then weave.of(id) -> [x, z, turn]   for each that is going
//
// Two who will meet push each other aside the harder the sooner that is: not how near they are counts, but how long it is until they touch. That is
// how people were found to do it (Karamouzas, Skinner and Guy, "Universal power law governing pedestrian interactions", 2014, arxiv.org/abs/1412.1082);
// the formula is theirs, the code is not. Lanes in a two-way street come out of it by themselves.
// Nobody walks along a ruler either, with the whole square to themselves: see drift().
import { noise } from './random.js';

const { max, min, sqrt, exp, floor, atan2 } = Math,
  span = (a, b) => sqrt(a * a + b * b), // Math.hypot is many times slower, and this is asked thousands of times a picture
  CELL = 4,
  FAR = 6, // metres: further off nobody is minded
  SOON = 3, // seconds before two touch from which on they mind it (their tau0)
  HARD = 1.5, // their k
  MOST = 1.5, // metres beside where they should be
  YIELD = 0.45, // so far somebody who stands there steps aside for whoever comes through
  TOUCH = 0.84, // drawn nearer than so much of both their widths, they would be in each other
  ROOM = 1.2, // and so far to stand beside whoever is standing there already
  BACK = 1.1, // how strongly they are drawn there again
  EDGE = 0.2, // so far from the edge of a table
  LOOK = 9; // at most so many of the nearest are minded
// How far to the right of a straight line somebody is who comes by here: up to some 40 cm, never the same as the one behind. The same place and the
// same person always give the same, so whoever draws them from far off, without any of the rest, has them where they will be when one comes near.
export const drift = (who, x, z) =>
  0.42 * noise(x / 7.3 + who * 0.317, z / 7.3 - who * 0.193, 2111) + 0.2 * noise(x / 2.9 - who * 0.071, z / 2.9 + who * 0.137, 2112); // prettier-ignore

const tag = id => {
  let h = 7;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return h;
};

export class Weave {
  constructor({ shut = null, low = null } = {}) {
    this.shut = shut;
    this.low = low;
    this.who = new Map();
    this.all = [];
    this.grid = new Map();
    this.D = new Float64Array(LOOK);
    this.Q = [];
    this.now = 0;
    this.dt = 0;
    this.turn = 0;
  }
  begin(now) {
    this.dt = now - this.now;
    this.now = now;
    this.all.length = 0;
    this.grid.clear();
    if (this.who.size > 900) for (const [k, o] of this.who) if (now - o.now > 2) this.who.delete(k);
  }
  put(
    id,
    x,
    z,
    {
      r = 0.27,
      going = false,
      of = null,
      heavy = false,
      minds = true,
      firm = false,
      close = false,
      beast = false,
      y = 0,
    } = {},
  ) {
    let o = this.who.get(id);
    const dt = o ? this.now - o.now : 0;
    if (!o || dt < 0 || dt > 0.6 || span(x - o.x, z - o.z) > 0.6 + 8 * dt)
      this.who.set(
        id,
        (o = {
          id,
          ox: 0,
          oz: 0,
          ux: 0,
          uz: 0,
          vx: 0,
          vz: 0,
          amp: 0,
          fx: 0,
          fz: 0,
          rx: 0,
          rz: 0,
          still: null,
          haste: -1,
          turn: 0,
          px: x,
          pz: z,
          tag: tag(id),
        }),
      );
    else if (dt > 0) {
      const k = min(1, dt * 6);
      o.vx += ((x - o.x) / dt - o.vx) * k;
      o.vz += ((z - o.z) / dt - o.vz) * k;
    }
    o.x = x;
    o.z = z;
    o.y = y;
    o.now = this.now;
    o.r = r;
    o.going = going;
    o.of = of;
    o.heavy = heavy;
    o.minds = minds;
    o.firm = firm;
    o.close = close;
    o.beast = beast;
    this.all.push(o);
    // where they are drawn is what the others see
    const i = floor((x + o.ox) / CELL) * 100003 + floor((z + o.oz) / CELL),
      c = this.grid.get(i);
    if (c) c.push(o);
    else this.grid.set(i, [o]);
    return o;
  }
  // The nearest of those round somebody, at most LOOK of them: into this.Q, and how far off each is into this.D. Returns how many. No list is made for it: this
  // is asked for everybody in a street, in every picture.
  #near(o, x, z) {
    const { D, Q } = this,
      i = floor(x / CELL),
      j = floor(z / CELL);
    let n = 0,
      sorted = false;
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++) {
        const c = this.grid.get((i + a) * 100003 + j + b);
        if (!c) continue;
        for (let m = 0; m < c.length; m++) {
          const q = c[m];
          if (q === o || (o.of !== null && q.of === o.of)) continue;
          const d = span(q.x + q.ox - x, q.z + q.oz - z);
          if (!(d < FAR + q.r)) continue;
          if (n < LOOK) {
            D[n] = d;
            Q[n++] = q;
            continue;
          }
          // one too many: from here on they are kept in order, and the furthest falls out
          if (!sorted) for (let k = 1; k < n; k++) this.#sinks(D[k], Q[k], k);
          sorted = true;
          if (d < D[n - 1]) this.#sinks(d, q, n - 1);
        }
      }
    return n;
  }
  #sinks(d, q, k) {
    const { D, Q } = this;
    for (; k > 0 && D[k - 1] > d; k--) {
      D[k] = D[k - 1];
      Q[k] = Q[k - 1];
    }
    D[k] = d;
    Q[k] = q;
  }
  // What the others do to somebody: [x, z], as an acceleration.
  #push(o, x, z) {
    let ax = 0,
      az = 0;
    const { D, Q } = this,
      n = this.#near(o, x, z);
    for (let m = 0; m < n; m++) {
      const d = D[m],
        q = Q[m];
      // most give a guard more room than anybody else, and give it sooner; one in thirty does not see why
      const wary = q.firm && !o.firm && o.tag % 30 ? 1 : 0;
      let dx = q.x + q.ox - x,
        dz = q.z + q.oz - z;
      const r = o.r + q.r + 0.4 * wary,
        wx = o.vx + o.ux - q.vx - q.ux,
        wz = o.vz + o.uz - q.vz - q.uz,
        mine = (q.going && !q.heavy && span(q.vx, q.vz) > 0.25 ? 1 : 1.5) + 0.7 * wary; // whoever stands there, or cannot turn, leaves it all to them
      if (d < r + 0.12) {
        // too near already
        const k = (min(9, 26 * (r + 0.12 - d)) * mine) / (d || 1);
        if (d < 0.01) [dx, dz] = [o.vz, -o.vx];
        ax -= dx * k;
        az -= dz * k;
        if (d < r) continue;
      }
      const a = wx * wx + wz * wz,
        b = dx * wx + dz * wz,
        c = d * d - r * r,
        e = b * b - a * c;
      if (a < 0.01 || b <= 0 || e <= 0) continue; // they will not touch
      const t = max(0.12, (b - sqrt(e)) / a);
      if (t > SOON * 1.4) continue;
      // straight away from where they would touch; but whoever is nearly dead in line steps to that side of it where they are already, or both to
      // their left, for else they would only stop
      let nx = -(dx - wx * t),
        nz = -(dz - wz * t);
      const W = sqrt(a),
        s = (dx * wz - dz * wx) / W,
        l = span(nx, nz) || 1,
        side = (s < 0.03 ? 0.9 : -0.9) * max(0, 1 - Math.abs(s) / r);
      nx = nx / l + (wz / W) * side;
      nz = nz / l - (wx / W) * side;
      const f = min(7, ((HARD * exp(-t / SOON)) / (t * t)) * (2 / t + 1 / SOON)) * mine;
      ax += nx * f;
      az += nz * f;
    }
    return [ax, az];
  }
  // Where somebody stands who would otherwise stand in somebody else: a little further off, and there they stay until they go on.
  #stands(o, x, z, dt) {
    const { D, Q } = this,
      n = this.#near(o, x, z);
    let ax = 0,
      az = 0,
      hurry = 1;
    for (let m = 0; m < n; m++) {
      const q = Q[m],
        by = span(q.vx, q.vz) > 0.35, // and comes through here: half a step aside for them, and no further
        big = by && q.beast, // but well out of the way of a donkey or a cart, and before it is there
        need = o.r + q.r + (big ? 1.3 : 0.03);
      if (D[m] >= need || q.close || Math.abs(q.y - o.y) > 1) continue;
      // whoever was there first stays; whoever only goes by is no reason to move
      if (by ? !big && span(o.rx, o.rz) > YIELD : q.going && (q.still === null || q.still > o.still || (q.still === o.still && q.tag + q.r <= o.tag + o.r))) continue; // prettier-ignore
      let dx = x - q.x - q.ox,
        dz = z - q.z - q.oz;
      if (big) {
        // to the side of its way where they are already; whoever is beside it, or has it behind them, stays where they are
        const v = span(q.vx, q.vz),
          on = (dx * q.vx + dz * q.vz) / v,
          to = (dz * q.vx - dx * q.vz) / v,
          lack = o.r + q.r + 0.15 - Math.abs(to);
        if (on < -0.5 || lack <= 0) continue;
        hurry = 2.4;
        o.haste = this.now + 0.5;
        const k = min(1, lack * 4 + 0.15) * (to > 0 || (to === 0 && o.tag % 2) ? 1 : -1);
        ax -= (q.vz / v) * k;
        az += (q.vx / v) * k;
        continue;
      }
      if (D[m] < 0.02) ((dx = Math.cos(o.tag)), (dz = Math.sin(o.tag)));
      const l = span(dx, dz) || 1,
        k = min(1, (need - D[m]) * 4 + 0.15);
      ax += (dx / l) * k;
      az += (dz / l) * k;
    }
    if (!ax && !az) return;
    const l = max(1, span(ax, az)),
      rx = o.rx + (ax / l) * 0.5 * hurry * dt,
      rz = o.rz + (az / l) * 0.5 * hurry * dt;
    if (span(rx, rz) > ROOM || this.shut?.(o.x + rx, o.z + rz, o.y)) {
      // no room on that side: round it
      const t = o.tag % 2 ? 1 : -1,
        sx = o.rx - (az / l) * t * 0.5 * hurry * dt,
        sz = o.rz + (ax / l) * t * 0.5 * hurry * dt;
      if (span(sx, sz) < ROOM && !this.shut?.(o.x + sx, o.z + sz, o.y)) ((o.rx = sx), (o.rz = sz));
      return;
    }
    o.rx = rx;
    o.rz = rz;
  }
  // Out of a table or a stall: [dx, dz] to where there is room, or null where nobody is in one. Whoever walks goes round it, and is not sent back.
  #out(o, x, z, fx = 0, fz = 0) {
    let far = 0,
      best = null;
    for (const b of this.low(x, z, o.y)) {
      const a = x - b.x,
        e = z - b.z,
        p = a * b.c - e * b.s,
        q = a * b.s + e * b.c,
        l = [p - b.x0, b.x1 - p, q - b.z0, b.z1 - q]; // how far in from each side
      if (l.some(v => v <= -EDGE)) continue;
      let by = null,
        least = 1e9;
      for (let i = 0; i < 4; i++) {
        const w = (l[i] + EDGE) * (i % 2 ? 1 : -1),
          dx = i < 2 ? w * b.c : w * b.s,
          dz = i < 2 ? -w * b.s : w * b.c,
          d = l[i] + EDGE,
          cost = d * (1.2 - (dx * fx + dz * fz) / (d || 1)) + (this.shut?.(x + dx, z + dz, o.y) ? 9 : 0);
        if (cost < least) ((least = cost), (by = [dx, dz, d]));
      }
      if (least < 9 && by[2] > far) ((far = by[2]), (best = by));
    }
    return best;
  }
  // Nobody walks on through somebody: whoever has come into another all the same goes to that side of them where there is room, or else waits. [ox, oz]
  #parts(o, ox, oz, v, fx, fz, dt) {
    const { D, Q } = this,
      x = o.x + ox,
      z = o.z + oz,
      n = this.#near(o, x, z);
    let q = null,
      deep = 0;
    for (let m = 0; m < n; m++) {
      const e = (o.r + Q[m].r) * TOUCH - D[m];
      if (e > deep && Math.abs(Q[m].y - o.y) < 1) ((deep = e), (q = Q[m]));
    }
    if (!q) return [ox, oz];
    const dx = q.x + q.ox - x,
      dz = q.z + q.oz - z,
      on = dx * fx + dz * fz,
      to = dz * fx - dx * fz, // how far they are to that side which is (-fz, fx)
      by = min(deep, 1.3 * dt) * (to > 0 || (to === 0 && o.tag % 2) ? -1 : 1),
      sx = ox - fz * by,
      sz = oz + fx * by;
    if (!this.shut?.(o.x + sx, o.z + sz, o.y)) ((ox = sx), (oz = sz));
    // and not on into them meanwhile
    if (on > 0) ((ox -= fx * v * 0.7 * dt), (oz -= fz * v * 0.7 * dt));
    return [ox, oz];
  }
  step() {
    const dt = min(0.1, this.dt);
    if (dt <= 0) return;
    this.turn ^= 1;
    for (const o of this.all) {
      if (!o.going) {
        // sat down, or at work: they are where they should be, and go there without a jump
        const k = max(0, 1 - 4 * dt);
        o.ox *= k;
        o.oz *= k;
        o.ux = o.uz = 0;
        o.amp *= k;
        continue;
      }
      const v = span(o.vx, o.vz),
        x = o.x + o.ox,
        z = o.z + o.oz;
      if (v > 0.35) {
        o.still = null;
        o.rx *= max(0, 1 - 1.5 * dt);
        o.rz *= max(0, 1 - 1.5 * dt);
      } else if (v <= 0.25) {
        o.still ??= this.now;
        const out = this.low && o.minds && !o.close && o.tag % 2 === this.turn && this.#out(o, x, z);
        if (out) {
          const k = min(1, (1.6 * dt) / (out[2] || 1)),
            rx = o.rx + out[0] * k,
            rz = o.rz + out[1] * k;
          if (span(rx, rz) < MOST) ((o.rx = rx), (o.rz = rz));
        }
        if (o.minds && !o.close && o.tag % 2 === this.turn) this.#stands(o, x, z, 2 * dt);
      }
      // each looks about them every other time only
      if (v <= 0.25 || !o.minds) o.fx = o.fz = 0;
      else if (o.tag % 2 === this.turn) {
        // and it takes a moment to change one's mind
        const [a, b] = this.#push(o, x, z);
        o.fx += (a - o.fx) * 0.5;
        o.fz += (b - o.fz) * 0.5;
      }
      let ax = o.fx,
        az = o.fz;
      const k = o.heavy ? 0.45 : o.firm ? 0.25 : 1;
      // nobody walks along a ruler: what draws them back is not the line, but a place that strays from side to side of it
      o.amp += ((v > 0.35 ? (o.heavy ? 0.4 : 1) : 0) - o.amp) * min(1, dt * 1.2);
      const by = o.amp > 0.01 ? (o.amp * drift(o.tag, o.x, o.z)) / (v || 1) : 0;
      const back = o.haste > this.now ? 5 : BACK;
      ax = ax * k - back * (o.ox - o.rx + o.vz * by) - 2.1 * o.ux;
      az = az * k - back * (o.oz - o.rz - o.vx * by) - 2.1 * o.uz;
      o.ax = ax;
      o.az = az;
    }
    for (const o of this.all) {
      if (!o.going) continue;
      const v = span(o.vx, o.vz),
        fx = v > 0.05 ? o.vx / v : 0,
        fz = v > 0.05 ? o.vz / v : 0;
      o.ux += o.ax * dt;
      o.uz += o.az * dt;
      // a step aside is a step: no faster than they walk, and nobody is pushed backwards
      let on = o.ux * fx + o.uz * fz,
        by = o.uz * fx - o.ux * fz;
      const w = (o.heavy ? 0.18 : 0.3) + (o.heavy ? 0.12 : 0.4) * v;
      by = max(-w, min(w, by));
      on = max(-0.75 * v - 0.1, min(0.35 * v + 0.15, on));
      if (v > 0.05) {
        o.ux = on * fx - by * fz;
        o.uz = on * fz + by * fx;
      } else {
        // come to a stand: back to where they should be, without hurry
        const k = min(1, (o.haste > this.now ? 1.1 : 0.35) / (span(o.ux, o.uz) || 1));
        o.ux *= k;
        o.uz *= k;
      }
      let ox = o.ox + o.ux * dt,
        oz = o.oz + o.uz * dt;
      if (v > 0.25 && o.minds) {
        [ox, oz] = this.#parts(o, ox, oz, v, fx, fz, dt);
        const out = this.low && this.#out(o, o.x + ox, o.z + oz, fx, fz);
        if (out) {
          const k = min(1, ((1 + v) * dt) / (out[2] || 1));
          ((ox += out[0] * k), (oz += out[1] * k));
        }
      }
      const l = span(ox, oz);
      if (l > MOST) {
        ox *= MOST / l;
        oz *= MOST / l;
      }
      if (this.shut?.(o.x + ox, o.z + oz, o.y)) {
        // along the wall, back towards where they should be, which is never in one
        ox = o.ox * (1 - 3 * dt);
        oz = o.oz * (1 - 3 * dt);
        o.ux *= 0.3;
        o.uz *= 0.3;
      }
      o.ox = ox;
      o.oz = oz;
      const dx = o.x + ox - o.px,
        dz = o.z + oz - o.pz;
      let turn = 0;
      if (v > 0.25 && span(dx, dz) > 0.2 * dt) {
        turn = atan2(-dx, -dz) - atan2(-o.vx, -o.vz);
        turn = max(-0.9, min(0.9, turn - 6.2831853 * Math.round(turn / 6.2831853)));
      }
      o.turn += (turn - o.turn) * min(1, dt * 5);
      o.px = o.x + ox;
      o.pz = o.z + oz;
    }
  }
  // Who is in the way of somebody at x, z who wants to go on towards fx, fz: { q, d: how much room there is before they touch, v: how fast that one goes the
  // same way }, or null. As they were drawn last.
  ahead(id, x, z, fx, fz, { r = 0.27, far = 1.2, of = null } = {}) {
    let best = null;
    const i = floor(x / CELL),
      j = floor(z / CELL);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (const q of this.grid.get((i + a) * 100003 + j + b) ?? []) {
          if (q.id === id || (of !== null && q.of === of)) continue;
          const dx = q.x + q.ox - x,
            dz = q.z + q.oz - z,
            on = dx * fx + dz * fz;
          if (on <= 0.05 || on > far + r + q.r) continue;
          const by = Math.abs(dx * fz - dz * fx) / (r + q.r);
          if (by >= 1) continue;
          const d = on - (r + q.r) * sqrt(1 - by * by);
          if (d < (best?.d ?? far)) best = { q, d, v: (q.vx + q.ux) * fx + (q.vz + q.uz) * fz };
        }
    return best;
  }
  // Whoever moves people has taken them to where they are drawn: from here on that is where they should be. [dx, dz], by how much.
  settles(id) {
    const o = this.who.get(id);
    if (!o) return [0, 0];
    const by = [o.ox, o.oz];
    o.x += o.ox;
    o.z += o.oz;
    o.ox = o.oz = 0;
    return by;
  }
  // By how much somebody is drawn beside where they should be, for whatever follows them: [dx, dz].
  aside(id) {
    const o = this.who.get(id);
    return o && this.now - o.now < 0.3 ? [o.ox, o.oz] : [0, 0];
  }
  // Anybody within r of a place.
  any(id, x, z, r) {
    const i = floor(x / CELL),
      j = floor(z / CELL);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (const q of this.grid.get((i + a) * 100003 + j + b) ?? [])
          if (q.id !== id && span(q.x + q.ox - x, q.z + q.oz - z) < r + q.r - 0.27) return q;
    return null;
  }
  // [dx, dz, turn] of somebody who is only drawn as a picture, far off: as they were a moment ago, or else no more than how they stray, which costs next to
  // nothing. who: whatever stands for them; what is remembered of them is kept on it.
  far(who, id, x, z, yaw, going) {
    const o = this.who.get(id),
      q = (who.strays ??= { tag: tag(id), by: null });
    if (o && this.now - o.now < 0.3 && this.now >= o.now) {
      q.by = null;
      return [o.ox, o.oz, o.turn];
    }
    const by = going ? drift(q.tag, x, z) : 0;
    q.by = q.by === null ? by : q.by + (by - q.by) * 0.04;
    return [Math.cos(yaw) * q.by, -Math.sin(yaw) * q.by, 0];
  }
  of(id) {
    const o = this.who.get(id);
    return o ? [o.x + o.ox, o.z + o.oz, o.turn] : null;
  }
}

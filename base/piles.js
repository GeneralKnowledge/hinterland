// Many with nothing but their hands against one: they do not wait for their turn to strike, they take hold of whoever it is by the arms and hang on, one from each
// side, and those who find no arm left use their fists on somebody who can no longer hit back. Whoever is held can throw them off, one at a time, the harder the more
// of them there are; and nobody hangs on for ever. For whoever is playing, against those of brawl.js who fight with their fists (f.fists).
//   piles.update(dt, st)   before anybody moves        piles.after(dt, at, st)   once everybody has: they go where the one they hold goes
//   people.onPiled(p)      { n, v: how they pull, metres a second, wrench() }, every step while somebody has hold, and null when nobody has any more
const { hypot, atan2, sin, cos, min, max, abs } = Math,
  between = (a, b) => a + (b - a) * Math.random(),
  wrap = a => atan2(sin(a), cos(a)),
  MOST = 4, // there are two arms, and two places on each
  // to the right of whoever is held, ahead of them, how high; and where whoever takes hold there stands
  PLACES = [
    { side: 0.2, ahead: 0, high: 1.3, from: 1.75 },
    { side: -0.2, ahead: 0, high: 1.3, from: -1.75 },
    { side: 0.17, ahead: -0.07, high: 1.42, from: 2.75 },
    { side: -0.17, ahead: -0.07, high: 1.42, from: -2.75 },
  ],
  AWAY = 0.6; // metres from middle to middle
export class Piles {
  constructor(people) {
    this.people = people;
    this.list = [];
    this.began = this.thrown = 0;
  }
  #can(f) {
    return f.mode === 'fight' && !(f.stun > 0.1) && !(f.flat > 0) && !f.kneel;
  }
  update(dt, st) {
    const { fray, me } = this.people,
      m = me?.();
    for (const h of [...this.list]) {
      h.t += dt;
      if (!m?.up || fray.get(h.id) !== h.f || !this.#can(h.f) || h.t > h.until || hypot(h.f.x - st.x, h.f.z - st.z) > 1.5) this.#lets(h); // prettier-ignore
    }
    if (m?.up) {
      const mob = [];
      for (const [id, f] of fray) if (f.fists && f.foe === 'you' && !f.spares && this.#can(f)) mob.push([id, f, hypot(f.x - st.x, f.z - st.z)]); // prettier-ignore
      // one or two box; with a third there it becomes something else
      const near = mob.filter(q => q[2] < 3).length;
      if (near > 2)
        for (const [id, f, d] of mob) {
          if (f.piled || d > 1.75 || f.lands > 0 || (f.tires ?? 0) > f.t || this.list.length >= min(MOST, near - 1)) continue; // prettier-ignore
          if (Math.random() > dt * 1.6) continue;
          const i = this.#place(f, st, m.yaw);
          if (i >= 0) this.#takes(id, f, i);
        }
    }
    for (const h of this.list) Object.assign(h.f, { lands: 0, blow: null, ward: null, close: null, hop: 0, next: max(h.f.next ?? 0, 0.35) }); // prettier-ignore
    if (this.list.length) {
      const v = [0, 0];
      for (const h of this.list) {
        // each heaves when it suits them, and not all the same way
        const k = 0.75 * max(0, sin(h.t * h.beat + h.seed));
        h.heave = k;
        v[0] += ((h.f.x - st.x) / AWAY) * k;
        v[1] += ((h.f.z - st.z) / AWAY) * k;
      }
      this.told = true;
      this.people.onPiled?.({ n: this.list.length, v, wrench: () => this.wrench(st) });
    } else if (this.told) {
      this.told = false;
      this.people.onPiled?.(null);
    }
  }
  // The place nearest to where they stand that nobody has, or -1.
  #place(f, st, yaw) {
    const a = wrap(atan2(st.x - f.x, st.z - f.z) - yaw); // 0: right before them, to the left counts up
    let best = -1,
      least = 1.5;
    PLACES.forEach((p, i) => {
      const d = abs(wrap(a + p.from));
      if (d < least && !this.list.some(h => h.i === i)) ((least = d), (best = i));
    });
    return best;
  }
  #takes(id, f, i) {
    const h = { id, f, i, t: 0, until: between(3.5, 9), hold: between(0.7, 1.2), beat: between(1.6, 3.1), seed: between(0, 6), heave: 0 }; // prettier-ignore
    f.piled = h;
    this.list.push(h);
    this.began++;
  }
  #lets(h, rest = between(0.8, 2.5)) {
    this.list.splice(this.list.indexOf(h), 1);
    h.f.piled = null;
    h.f.tires = (h.f.t ?? 0) + rest;
  }
  // Whoever is held throws themselves about. Whether there was anybody to throw off.
  wrench(st) {
    const n = this.list.length;
    if (!n) return false;
    const weak = this.list.reduce((a, b) => (b.hold < a.hold ? b : a));
    for (const h of [...this.list]) {
      h.hold -= (h === weak ? between(0.3, 0.5) : 0.07) / (1 + 0.22 * (n - 1));
      if (h.hold > 0) continue;
      const { f } = h,
        d = hypot(f.x - st.x, f.z - st.z) || 1;
      this.#lets(h, between(1.5, 3.5));
      this.thrown++;
      Object.assign(f, { stun: between(0.4, 0.8), back: 0.22, push: 2.8, bx: (f.x - st.x) / d, bz: (f.z - st.z) / d, next: between(0.9, 1.8) }); // prettier-ignore
    }
    return true;
  }
  after(dt, at, st) {
    const yaw = this.people.me?.()?.yaw ?? 0,
      [c, s] = [cos(yaw), sin(yaw)];
    for (const h of this.list) {
      const o = at.get(h.id),
        { f } = h,
        p = PLACES[h.i];
      if (!o) continue;
      // round to it, and then with them wherever they go
      const a = yaw - p.from,
        x = st.x - sin(a) * (AWAY + 0.08 * h.heave) - f.x,
        z = st.z - cos(a) * (AWAY + 0.08 * h.heave) - f.z,
        d = hypot(x, z),
        k = d ? min(1, (4.5 * dt) / d) : 0;
      f.x += x * k;
      f.z += z * k;
      f.vx = f.vz = 0;
      f.yaw += wrap(atan2(f.x - st.x, f.z - st.z) - f.yaw) * min(1, dt * 9);
      Object.assign(o, { x: f.x, z: f.z, yaw: f.yaw });
      if (d > 0.45) continue;
      const tall = 1,
        e = [c * p.side - s * p.ahead, -s * p.side - c * p.ahead];
      o.tug = [{ holds: 'arm', both: true, at: [st.x + e[0], (st.y ?? o.y) + p.high * tall, st.z + e[1]], lean: 1.2 * h.heave - 0.2 }]; // prettier-ignore
    }
  }
}

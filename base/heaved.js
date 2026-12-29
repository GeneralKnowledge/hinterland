// A cart that stands in the way of soldiers, and what becomes of it: the nearest of them run up to it, push it towards the side with their hands and
// shoulders, and at the end give it a heave, so that it rolls on, goes over on its side with everything that was on it, or is flung there. Nobody looks where.
//   const h = new Heaved(rig, { n: [x, z], far, hard, h, shut, up })     rig: { x, z, yaw }; n: which way, level and 1 long; far: metres; h(k): their dice
//   h.crew(list, dt)      list: the soldiers as people.js has them; some of them are somewhere else because of it, and do something else
//   h.update(dt)          then x, z, y, yaw, tip (how far it has rolled over, about its length) and spilt (true once its load lies in the road)
//   h.right(dt)           somebody sets it on its wheels again. h.gathers(): one of what lay there is on it again; false when that was all
// It is a thing like others that homes.js draws, and lies where it is until somebody comes for it.
const { hypot, min, max, abs, sin, cos, sign, atan2, exp, PI } = Math,
  HALF = 0.67, // from the middle to the outside of a wheel
  LONG = 0.8, // to the end behind
  OVER = 1.78, // as far as it rolls, on to the wheel and the edge of its side
  RUN = 4.2,
  HITS = 0.46, // seconds until they have it off the ground (`heaves` in acts.js)
  FALLS = 0.75;
export class Heaved {
  constructor(rig, { n, far, hard = 0.5, h, shut = () => false, up }) {
    Object.assign(this, { id: rig.id, x: rig.x, z: rig.z, y: rig.y, yaw: rig.yaw, n, h, shut, up, tip: 0, spilt: null, men: new Map(), t: 0, phase: 'called' }); // prettier-ignore
    const across = n[0] * cos(this.yaw) - n[1] * sin(this.yaw); // how much of the push goes over the wheel, and over which
    this.over = sign(across) || 1;
    const how = h(31);
    // endways on it only rolls
    this.how = abs(across) < 0.6 || how > 0.45 + 0.5 * hard ? 'rolls' : how < 0.35 * hard ? 'flies' : 'tips';
    // so far as there is no wall
    let free = 0;
    while (free < far && !shut(this.x + n[0] * (free + 0.9), this.z + n[1] * (free + 0.9), this.y))
      free += 0.2;
    this.far = min(far, free);
    // as far over as it goes before its upper side is against one
    let room = 0.9;
    while (room < 2 && !shut(this.x + n[0] * (this.far + room), this.z + n[1] * (this.far + room), this.y))
      room += 0.1;
    this.most = 0;
    while (this.most < OVER && HALF + 0.9 * sin(min(PI / 2, this.most)) - 0.2 * cos(this.most) < room)
      this.most += 0.05;
    this.last = min(this.far, { rolls: 0.3, tips: 0.6, flies: 1.6 }[this.how]);
    this.turn = (h(32) - 0.5) * (this.how === 'flies' ? 1.6 : 0.7);
    this.gone = 0;
    this.v = 0;
  }
  get moves() {
    return this.phase === 'pushed' || this.phase === 'thrown';
  }
  // Where the i-th of them has it by.
  #spot(i) {
    const [a, b] = this.n,
      s = sin(this.yaw),
      c = cos(this.yaw),
      deep = abs(a * c - b * s) * HALF + abs(a * s + b * c) * LONG + 0.42,
      v = [0.45, -0.45, 0, 0.9][i];
    return [this.x - a * deep - b * v, this.z - b * deep + a * v];
  }
  crew(list, dt) {
    if (this.phase === 'called' && this.men.size < 3) {
      const l = list.filter(o => !o.rides && o.act !== 'bears' && !o.plays && !o.heaves && hypot(o.x - this.x, o.z - this.z) < 20); // prettier-ignore
      l.sort((a, b) => hypot(a.x - this.x, a.z - this.z) - hypot(b.x - this.x, b.z - this.z));
      for (const o of l) {
        if (this.men.size > 2) break;
        if (!this.men.has(o.id)) this.men.set(o.id, { i: this.men.size, x: o.x, z: o.z, yaw: o.yaw });
      }
    }
    let there = 0;
    for (const o of list) {
      const m = this.men.get(o.id);
      if (!m) continue;
      const back = this.phase === 'lies' || (this.phase === 'thrown' && this.t > 1.25),
        [X, Z] = back ? [o.x, o.z] : this.#spot(m.i),
        dx = X - m.x,
        dz = Z - m.z,
        d = hypot(dx, dz),
        k = d > 0.01 ? min(1, (RUN * dt) / d) : 0;
      if (back && d < 0.12) {
        this.men.delete(o.id);
        continue;
      }
      // while they heave they stay where they were, and it goes from them
      if (this.phase !== 'thrown' || back) {
        m.x += dx * k;
        m.z += dz * k;
      }
      const at = !back && (d < 0.4 || this.phase === 'thrown');
      if (at) there++;
      const yaw = at ? atan2(-this.n[0], -this.n[1]) : d > 0.3 ? atan2(-dx, -dz) : o.yaw,
        w = yaw - m.yaw;
      m.yaw += (w - 6.2831853 * Math.round(w / 6.2831853)) * (1 - exp(-dt * 9));
      Object.assign(o, { x: m.x, z: m.z, y: this.up(m.x, m.z), yaw: m.yaw, act: undefined, time: undefined, heaves: true, go: at ? (this.phase === 'pushed' ? 1.4 : 0) : 3 }); // prettier-ignore
      if (at) o.plays = this.phase === 'thrown' ? { name: 'heaves', t: this.t } : { name: 'leans', t: this.t + m.i * 0.4 }; // prettier-ignore
    }
    if (this.phase === 'called' && (there > 1 || this.t > 6)) this.#now('pushed');
  }
  #now(phase) {
    this.phase = phase;
    this.t = 0;
  }
  #on(d) {
    this.gone += d;
    this.x += this.n[0] * d;
    this.z += this.n[1] * d;
    this.yaw += (this.turn * d) / max(0.5, this.far);
  }
  update(dt) {
    this.t += dt;
    let hop = 0;
    if (this.phase === 'pushed') {
      this.v = min(2.1, this.v + 3.4 * dt);
      const left = this.far - this.last - this.gone;
      if (left > 0) this.#on(min(left, this.v * dt));
      this.tip = 0.05 * sin(this.gone * 7) * min(1, this.v);
      if (left <= 0.01) this.#now('thrown');
    } else if (this.phase === 'thrown') {
      const u = min(1, max(0, (this.t - HITS) / FALLS)),
        rolls = this.how === 'rolls',
        { most } = this;
      if (u > 0) this.#on(max(0, this.far - this.last + this.last * u * (2 - u) - this.gone));
      const late = this.t - HITS - FALLS;
      if (rolls)
        this.tip = this.over * (0.24 * sin(PI * u) + (late > 0 ? 0.05 * exp(-late * 4) * abs(sin(late * 9)) : 0)); // prettier-ignore
      else this.tip = this.over * (u < 1 ? most * u * u : most - 0.16 * exp(-late * 4) * abs(sin(late * 8)));
      if (this.how === 'flies') hop = 1.6 * u * (1 - u);
      if (!rolls && u > 0.6 && !this.spilt) this.#spill();
      if (late > 1.2) {
        this.tip = rolls ? 0 : this.over * most;
        this.#now('lies');
      }
    }
    this.y = this.up(this.x, this.z) + hop;
  }
  #spill() {
    const n = 4 + ((this.h(33) * 4) | 0);
    this.spilt = Array.from({ length: n }, (_, i) => {
      let d = 1 + 1.3 * this.h(40 + i);
      const v = 1.7 * (this.h(50 + i) - 0.5),
        at = d => [this.x + this.n[0] * d - this.n[1] * v, this.z + this.n[1] * d + this.n[0] * v];
      while (d > 0.4 && this.shut(...at(d), this.y)) d -= 0.2;
      const [x, z] = at(d);
      return { x, z, y: this.up(x, z), yaw: 6.28 * this.h(60 + i), tip: this.h(70 + i) < 0.3 ? 1.57 : 0 };
    });
  }
  // Where somebody stands who wants it on its wheels: where it went over, if there is room, and with which way to look.
  get by() {
    for (const [d, s] of [
      [1.75, 1],
      [-1.2, -1],
    ]) {
      const x = this.x + this.n[0] * d,
        z = this.z + this.n[1] * d;
      if (s < 0 || !this.shut(x + 0.3 * this.n[0], z + 0.3 * this.n[1], this.y)) return { x, z, yaw: atan2(this.n[0] * s, this.n[1] * s) }; // prettier-ignore
    }
  }
  // Between its shafts.
  get shafts() {
    return { x: this.x - 1.7 * sin(this.yaw), z: this.z - 1.7 * cos(this.yaw), yaw: this.yaw };
  }
  right(dt) {
    this.rights = (this.rights ?? 0) + dt;
    const u = min(1, max(0, (this.rights - HITS) / 1.1)),
      from = (this.from ??= this.tip);
    this.tip = from * (1 - u * u * (3 - 2 * u));
    return this.rights < HITS + 1.5;
  }
  gathers() {
    this.spilt?.pop();
    if (this.spilt?.length) return true;
    this.spilt = null;
    return false;
  }
}

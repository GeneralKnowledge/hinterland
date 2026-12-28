// People on foot go round what stands in their way: trunks, rocks, posts. Whoever moves them says only where they are going; this says how far to one
// side they step on the way, and it never puts anybody inside of anything.
//   const aside = new Aside((x, z, r) => things)     things as in walker.js: { d: { x, z, yaw }, solids: [{ lo, hi }] }
//   aside.step(who, x, z, yaw, now, going) -> [x, z, turn]   for whoever walks along a way of their own. now: seconds, going up; going: they are
//                                                     on the way already when first seen, and not at work beside a tree
//   aside.at(who, x, z, now)                         where somebody is whom something else moves just now: from there they go on
//   aside.off(p, r)                                   moves p, { x, z }, out of whatever it is in, for whoever goes where they like (a fight)
const { hypot, cos, sin, min, max, abs, floor, atan2 } = Math,
  CELL = 8,
  KEEP = 4, // seconds a square is remembered: trees are planted while one walks up, and felled
  BODY = 0.42, // half as wide as somebody with their elbows
  BIG = 3.2, // larger than this is a building, and whoever goes there knows where its door is
  LATE = 60, // metres somebody may be behind and still walk to their place
  MOST = 3.6; // nobody steps further aside than this; what is wider they had to know of before

// What of a thing is in the way of legs, as rounds [x, z, r].
export function rounds({ d, solids = [] }) {
  const l = [];
  for (const { lo, hi } of solids) {
    if (hi[1] < 0.45 || lo[1] > 1.7) continue; // stepped over, or walked under
    const a = (hi[0] - lo[0]) / 2,
      b = (hi[2] - lo[2]) / 2;
    if (max(a, b) > BIG) continue;
    const r = max(0.08, min(a, b)),
      n = Math.ceil(max(a, b) / r - 0.5) || 1, // something long is a row of rounds
      c = cos(d.yaw ?? 0),
      s = sin(d.yaw ?? 0);
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? (max(a, b) - r) * ((2 * i) / (n - 1) - 1) : 0,
        x = (lo[0] + hi[0]) / 2 + (a > b ? u : 0),
        z = (lo[2] + hi[2]) / 2 + (a > b ? 0 : u);
      l.push([d.x + x * c + z * s, d.z - x * s + z * c, r]);
    }
  }
  return l;
}

export class Aside {
  constructor(things) {
    this.things = things;
    this.cells = new Map();
    this.who = new Map();
    this.now = 0;
  }
  // All rounds that reach into a square of ground.
  #cell(i, j) {
    const k = i * 100003 + j;
    let c = this.cells.get(k);
    if (!c || this.now - c.at > KEEP || this.now < c.at) {
      if (this.cells.size > 900) this.cells.clear();
      const x = (i + 0.5) * CELL,
        z = (j + 0.5) * CELL,
        l = this.things(x, z, CELL + 1)
          .flatMap(rounds)
          .filter(q => abs(q[0] - x) < CELL / 2 + q[2] + 1 && abs(q[1] - z) < CELL / 2 + q[2] + 1);
      this.cells.set(k, (c = { at: this.now, l }));
    }
    return c.l;
  }
  near(x, z, r) {
    const l = new Set();
    for (let i = floor((x - r) / CELL); i <= floor((x + r) / CELL); i++)
      for (let j = floor((z - r) / CELL); j <= floor((z + r) / CELL); j++)
        for (const q of this.#cell(i, j)) if (hypot(q[0] - x, q[1] - z) < r + q[2]) l.add(q);
    return [...l];
  }
  // How far to the right (below 0: the left) of their way somebody has to be to pass everything between here and `far` metres on, as little as
  // possible away from `s`, where they are now.
  #gap(x, z, fx, fz, s, far) {
    const shut = [];
    for (const [a, b, r] of this.near(x + (fx * far) / 2, z + (fz * far) / 2, far / 2 + MOST)) {
      const u = (a - x) * fx + (b - z) * fz,
        v = (b - z) * fx - (a - x) * fz,
        w = r + BODY;
      if (u > -w && u < far + r) shut.push([v - w, v + w]);
    }
    if (!shut.some(([a, b]) => a < s && b > s) && abs(s) < 0.02) return s;
    // back onto the way as soon as that is free
    let best = null;
    for (const c of [0, ...shut.flat()])
      if (abs(c) <= MOST && !shut.some(([a, b]) => a < c - 1e-6 && b > c + 1e-6)) {
        const v = abs(c) + 0.6 * abs(c - s);
        if (!best || v < best.v) best = { c, v };
      }
    return best?.c ?? s;
  }
  at(who, x, z, now) {
    this.who.set(who, { x, z, now, v: 0, ox: 0, oz: 0, lx: 0, lz: 0, held: true });
  }
  step(who, x, z, yaw, now, going = true) {
    this.now = now;
    let o = this.who.get(who);
    // Told to be somewhere else all at once, as when a file of people turns about or gets up from behind the trees: they walk there.
    let lx = o?.lx ?? 0,
      lz = o?.lz ?? 0;
    if (o && now >= o.now && now - o.now <= 1) {
      const d = hypot(x - o.x, z - o.z);
      if ((d > 0.3 + 7 * (now - o.now) || o.held) && d < LATE) {
        lx += o.x - x;
        lz += o.z - z;
        Object.assign(o, { x, z, held: false });
      }
      const l = hypot(lx, lz),
        k = l > 0.01 ? max(0, 1 - ((1.1 + min(2.6, l * 0.5)) * (now - o.now)) / l) : 0;
      Object.assign(o, { lx: (lx *= k), lz: (lz *= k) });
    }
    const fx = -sin(yaw),
      fz = -cos(yaw),
      dt = o ? now - o.now : 0,
      gone = o ? hypot(x - o.x, z - o.z) : 0;
    if (!o || dt < 0 || dt > 1 || gone > 3) {
      if (this.who.size > 400) this.who.clear();
      const s = going ? this.#gap(x, z, fx, fz, 0, 1) : 0;
      this.who.set(
        who,
        (o = { x, z, now, v: 0, ox: -fz * s, oz: fx * s, lx: 0, lz: 0, px: x - fz * s, pz: z + fx * s }),
      );
      return [x + o.ox, z + o.oz, 0];
    }
    if (dt > 0) o.v += (gone / dt - o.v) * min(1, dt * 4);
    const v = o.v,
      was = [o.px ?? x + lx, o.pz ?? z + lz];
    let s = -o.ox * fz + o.oz * fx;
    if (v > 0.15 || dt === 0) {
      const to = this.#gap(x + lx, z + lz, fx, fz, s, 1 + 1.3 * v),
        go = (0.25 + 0.55 * v) * dt;
      s += max(
        -go,
        min(go, (to - s) * min(1, dt * 5) + (abs(to - s) > 0.02 ? Math.sign(to - s) * go * 0.3 : 0)),
      );
    }
    Object.assign(o, { x, z, now, ox: -fz * s, oz: fx * s });
    const p = { x: x + o.ox + lx, z: z + o.oz + lz };
    if ((v > 0.15 || going) && this.off(p)) {
      o.ox = p.x - x - lx;
      o.oz = p.z - z - lz;
    }
    o.px = p.x;
    o.pz = p.z;
    const dx = p.x - was[0],
      dz = p.z - was[1];
    let turn = 0;
    if (dt > 0 && hypot(dx, dz) > 0.3 * dt) {
      turn = atan2(-dx, -dz) - yaw;
      turn -= 6.2831853 * Math.round(turn / 6.2831853);
      if (hypot(lx, lz) < 0.3) turn = max(-0.8, min(0.8, turn));
    }
    o.turn = (o.turn ?? 0) + (turn - (o.turn ?? 0)) * min(1, dt * 7);
    return [p.x, p.z, o.turn];
  }
  // Out of what they are in, and a little on round it, so that nobody runs against the middle of a trunk for ever.
  off(p, body = BODY * 0.85) {
    let any = false;
    for (const [a, b, r] of this.near(p.x, p.z, 1)) {
      let dx = p.x - a,
        dz = p.z - b;
      const d = hypot(dx, dz),
        w = r + body;
      if (d >= w) continue;
      if (d < 0.01) [dx, dz] = [1, 0];
      const k = w / (d < 0.01 ? 1 : d),
        t = 0.05 * (1 - d / w) + 0.004;
      p.x = a + (dx - dz * t) * k;
      p.z = b + (dz + dx * t) * k;
      any = true;
    }
    return any;
  }
}

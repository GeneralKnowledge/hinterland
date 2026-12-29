// A line of large birds on a long journey: geese, cranes. One leads, the others fly each a little behind and to the side of the one before, where the air that its
// wingtip has pushed up carries them, and beat so that their own wingtip follows the same way through the air as the one before (nature.com/articles/nature12939).
// Nobody draws a V: it comes from that. So a turn runs through the line like a wave, one arm is longer than the other, and when the one in front has had enough it
// falls back to the end and the next one leads.
//   const s = new Skein({ look, n, size, speed, beats, x, z, yaw, high, ground }); s.step(dt); birds.lines.push(s) and they are drawn with the others (birds.js).
// Only sums, no drawing: tests/journeys.test.mjs.
const { sin, cos, atan2, hypot, max, min, exp, sqrt } = Math,
  R = (a, b) => a + (b - a) * Math.random(),
  BACK = 1.15, // wingspans behind the one before
  SIDE = 0.92, // and beside it: just inside its wingtip
  CALM = 0.7,
  KEEP = 2.2; // metres a second at most, faster or slower than the others, to come to one's place
export class Skein {
  // yaw: which way the journey goes. high: how far over the ground. beats: wing beats a second.
  constructor({
    look = 'goose',
    n = 20,
    size = 1.5,
    speed = 16,
    beats = 4,
    x,
    z,
    yaw,
    high = 90,
    ground = () => 0,
    wander = 0.13,
  }) {
    Object.assign(this, { look, size, speed, beats, yaw, to: yaw, high, ground, wander, t: R(0, 900), done: false }); // prettier-ignore
    this.x = x;
    this.z = z;
    this.y = this.#over(x, z);
    this.tires = R(40, 110);
    const share = Math.random() < 0.2 ? 0.08 : R(0.28, 0.5), // hardly ever two equal arms
      side = Math.random() < 0.5 ? 1 : -1;
    // whom each goes by: arms[0] and arms[1] are who flies behind the leader, the nearest first
    this.birds = Array.from({ length: n }, (_, i) => ({ i, seed: Math.random(), yaw, vx: -sin(yaw) * speed, vz: -cos(yaw) * speed, y: this.y, roll: 0, pitch: 0, beat: 0, late: R(-0.12, 0.12) })); // prettier-ignore
    this.first = this.birds[0];
    const few = Math.round((n - 1) * share);
    this.arms = [this.birds.slice(1, 1 + few), this.birds.slice(1 + few)].map((l, k) => ({
      l,
      side: k ? side : -side,
    }));
    Object.assign(this.first, { x, z });
    this.#each((b, a, s) => Object.assign(b, this.#place(b, a, s), { y: a.y - 0.05 }));
  }
  #over(x, z) {
    return this.ground(x, z) + this.high;
  }
  #each(fn) {
    for (const { l, side } of this.arms) l.forEach((b, i) => fn(b, i ? l[i - 1] : this.first, side));
  }
  // Where b wants to be, behind a: never quite the same place, and never quite the right one.
  #place(b, a, side) {
    const w = this.size,
      back = w * (BACK + 0.28 * sin(this.t * 0.31 + b.seed * 40) + b.late),
      out = w * (SIDE + 0.16 * sin(this.t * 0.23 + b.seed * 70)) * side;
    // it goes by where the one before it is, and more by where that one should be: else every small mistake would grow from one to the next, as it does among carts
    const [X, Z] = a.px === undefined ? [a.x, a.z] : [a.x + (a.px - a.x) * CALM, a.z + (a.pz - a.z) * CALM],
      p = { x: X + sin(a.yaw) * back + cos(a.yaw) * out, z: Z + cos(a.yaw) * back - sin(a.yaw) * out };
    [b.px, b.pz] = [p.x, p.z];
    return p;
  }
  step(dt) {
    this.t += dt;
    const { first: f, speed, size } = this,
      t = this.t;
    // the first one looks where the journey goes, and drifts to this side and that of it
    const want = this.to + this.wander * sin(t * 0.037) + 0.6 * this.wander * sin(t * 0.101 + 2),
      turn = atan2(sin(want - f.yaw), cos(want - f.yaw)) * (1 - exp(-dt * 0.5));
    f.yaw += turn;
    f.roll += (max(-0.6, min(0.6, (turn / max(dt, 1e-4)) * 1.6)) - f.roll) * min(1, dt * 2);
    f.vx = -sin(f.yaw) * speed;
    f.vz = -cos(f.yaw) * speed;
    f.x += f.vx * dt;
    f.z += f.vz * dt;
    const ahead = this.#over(f.x + f.vx * 12, f.z + f.vz * 12) + 5 * sin(t * 0.05),
      up = max(-1.6, min(1.6, (max(ahead, this.#over(f.x, f.z) - this.high * 0.4) - f.y) * 0.12));
    f.y += up * dt;
    f.pitch = up / speed;
    f.beat += dt * this.beats * 6.283;
    this.#each((b, a, side) => {
      const p = this.#place(b, a, side);
      // whoever falls back to the end goes along outside the others, and under them, until it is there
      if (b.falls) {
        const back = ((b.x - a.x) * sin(a.yaw) + (b.z - a.z) * cos(a.yaw)) / size,
          far = min(1, max(0, (BACK - back) * 1.4)) * 2 * size * side;
        p.x += cos(a.yaw) * far;
        p.z -= sin(a.yaw) * far;
      }
      // and never into the one before it
      const gap = hypot(b.x - a.x, b.z - a.z) || 1e-3,
        off = b.falls ? 0 : (2.2 * max(0, 1.15 * size - gap)) / gap;
      p.x += (b.x - a.x) * off;
      p.z += (b.z - a.z) * off;
      const dx = p.x - b.x,
        dz = p.z - b.z,
        d = hypot(dx, dz),
        // it goes along as fast as the one before it, and makes up a little of what it lacks
        k = d > 1e-6 ? min(KEEP, d * 0.9) / d : 0,
        e = 1 - exp(-dt * 2.2);
      b.vx += (dx * k - sin(a.yaw) * speed - b.vx) * e;
      b.vz += (dz * k - cos(a.yaw) * speed - b.vz) * e;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      const yaw = atan2(-b.vx, -b.vz),
        by = atan2(sin(yaw - b.yaw), cos(yaw - b.yaw)) * min(1, dt * 3);
      b.yaw += by;
      b.roll += (max(-0.6, min(0.6, (by / max(dt, 1e-4)) * 1.6)) - b.roll) * min(1, dt * 2);
      const low = d > size * 2 ? -1.5 * size : 0,
        y = f.y + 0.22 * size * sin(t * 0.4 + b.seed * 60) + (b.falls ? low : 0),
        vy = (y - b.y) * (b.falls ? 2.4 : 0.8);
      if (d < 0.7 * size) b.falls = false;
      b.y += vy * dt;
      b.pitch = vy / speed;
      // the beat runs down the line as fast as they fly
      const far = hypot(b.x - a.x, b.z - a.z),
        phase = a.beat - (far * this.beats * 6.283) / speed + b.late * 3 - b.beat;
      b.beat += dt * this.beats * 6.283 * (1 + 0.12 * sin(phase));
    });
    if ((this.tires -= dt) < 0) this.#change();
  }
  // The next one leads.
  #change() {
    this.tires = R(40, 110);
    const [s, l] = [...this.arms].sort((a, b) => a.l.length - b.l.length);
    if (l.l.length < 2) return;
    const old = this.first;
    this.first = l.l.shift();
    this.first.px = undefined;
    old.falls = true;
    s.l.push(old);
  }
  // How far the farthest is from its place, in wingspans: for tests.
  get loose() {
    let m = 0;
    this.#each((b, a, s) => {
      const p = this.#place(b, a, s);
      m = max(m, sqrt((p.x - b.x) ** 2 + (p.z - b.z) ** 2) / this.size);
    });
    return m;
  }
}

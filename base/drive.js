// Hunting together without running anything down: a net hung across the way that deer take, or an edge they do not see in time, and a line of people who
// walk towards it and make a noise. Deer drives are as old as hunting gets: walls and fences that narrow towards a net, a pit or a drop, with up to two
// dozen people behind the herd (https://en.wikipedia.org/wiki/Game_drive_system). What the deer do about it is in beasts.js.
//
//   crosses(net, a, b)         whether whoever goes from a to b runs into it. net: { x, z, yaw, long }
//   edge(h, x, z, reach)       the nearest drop that would kill a deer, { x, z, yaw, falls }, yaw being the way over it, or null
//   new Drive(o)               the hunters of one drive, step by step
const { sin, cos, hypot, atan2, abs, min, PI } = Math;

// How long a net keeps hold of a deer, in seconds, and how close to it one has to be to see it: whoever is driven sees it too late.
export const NET = { holds: 24, sees: 9, most: 2 };

const along = (net, p) => (p.x - net.x) * cos(net.yaw) - (p.z - net.z) * sin(net.yaw),
  before = (net, p) => (p.x - net.x) * sin(net.yaw) + (p.z - net.z) * cos(net.yaw);
export function crosses(net, a, b) {
  const p = before(net, a),
    q = before(net, b);
  if (p * q > 0 || p === q) return false;
  const u = p / (p - q);
  return abs(along(net, a) * (1 - u) + along(net, b) * u) < net.long / 2;
}

// Eight ways out from the middle, and the drop has to come within a deer's length and a half of the edge.
export function edge(h, x, z, reach = 110, falls = 6) {
  let best = null;
  for (let k = 0; k < 16; k++) {
    const yaw = (k / 16) * 2 * PI,
      dx = -sin(yaw),
      dz = -cos(yaw);
    let y = h(x, z);
    for (let r = 4; r < min(reach, best?.r ?? reach); r += 4) {
      const v = h(x + dx * r, z + dz * r);
      if (v - y > 3.4) break; // nobody runs up that
      if (y - v > 3) {
        const low = h(x + dx * (r + 6), z + dz * (r + 6));
        if (y - low >= falls) best = { x: x + dx * (r - 4), z: z + dz * (r - 4), yaw, falls: y - low, r };
        break;
      }
      y = v;
    }
  }
  return best;
}

const WALK = 2, // through undergrowth, all at once, shouting
  RUN = 5.6;
export class Drive {
  // herd: { x, z }; goal: { x, z } where they should go; n: how many walk behind them; wait: how many kneel by the goal.
  constructor({ herd, goal, n = 3, wait = 2, gap = 15, back = 62 }) {
    const d = hypot(goal.x - herd.x, goal.z - herd.z) || 1,
      u = [(goal.x - herd.x) / d, (goal.z - herd.z) / d];
    Object.assign(this, { goal, u, yaw: atan2(-u[0], -u[1]), far: d + back, phase: 'wait', t: 0, gone: 0 });
    const at = (f, s) => ({ x: herd.x + u[0] * f - u[1] * s, z: herd.z + u[1] * f + u[0] * s });
    this.men = [
      ...Array.from({ length: n }, (_, i) => {
        const s = i - (n - 1) / 2;
        // the ends of the line are ahead of its middle, so that the deer do not slip out at the sides
        return { beats: true, yaw: this.yaw, v: 0, ...at(-back + 7 * abs(s) * abs(s), s * gap) };
      }),
      ...Array.from({ length: wait }, (_, i) => ({
        beats: false,
        yaw: this.yaw + PI,
        v: 0,
        ...at(d + 4, (i - (wait - 1) / 2) * (goal.long ?? 12) * 0.8),
      })),
    ];
    for (const m of this.men) m.from = { x: m.x, z: m.z };
  }
  begin() {
    if (this.phase === 'wait') this.phase = 'beat';
  }
  // Those the deer can see and hear. Whoever kneels by the net keeps still, with the wind in the face.
  get heard() {
    return this.phase === 'wait' ? [] : this.men.filter(m => m.beats || this.phase === 'close');
  }
  // deer: those that are near. Comes back with one that somebody has just reached with a spear, or null.
  step(dt, deer) {
    this.t += dt;
    if (this.phase === 'wait' || this.phase === 'done') return null;
    const stuck = deer.filter(b => !b.fall && (b.held > 0 || b.broken));
    let hit = null;
    if (stuck.length) this.phase = 'close';
    else if (this.phase === 'close') this.phase = 'done';
    for (const m of this.men) {
      let to = null,
        v = 0;
      if (this.phase === 'close') {
        to = stuck.reduce((a, b) => (hypot(b.x - m.x, b.z - m.z) < hypot(a.x - m.x, a.z - m.z) ? b : a));
        const d = hypot(to.x - m.x, to.z - m.z);
        v = d > 60 ? 0 : d > 1.5 ? RUN : 0;
        m.yaw = atan2(m.x - to.x, m.z - to.z);
        m.reach = d < 1.7 ? (m.reach ?? 0) + dt : 0;
        if (m.reach > 0.5 && !hit) hit = to;
      } else if (m.beats && this.gone < this.far - 14) v = WALK;
      m.v = v;
      m.x -= sin(m.yaw) * v * dt;
      m.z -= cos(m.yaw) * v * dt;
    }
    if (this.phase === 'beat') {
      this.gone += WALK * dt;
      if (this.gone > this.far + 12) this.phase = 'done'; // they stood about a while, and nothing came
    }
    return hit;
  }
}
// What comes of a drive that nobody saw: about every second one ends with a deer. k: 0..1, luck of the day.
export const ends = (k, cliff = false) => k < (cliff ? 0.4 : 0.5);

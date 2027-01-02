// People of a crowd with things in their hands: puts a Worker (uses.js) onto a pose of moves.js. Crowd asks `at()` what somebody holds, `pose()` bends
// their body to it before it is written out, and `list` then says where the things are.
import { SHED } from './shed.js';
import { PART, JOINT, OFF } from './moves.js';
import { USES, LED, Worker, add, spot, turned, nearest, unit, arm, second } from './uses.js';
import { THINGS } from './held.js';
import { hold } from './archery.js';
import { atHip } from './sheathed.js';
import { hash } from './random.js';
import { legOf, leg } from './seat.js';
import { BOARDS } from './boards.js';

const UPPER = [10, 9, 5, 6, 7, 8, 11, 12],
  HEAD = [9],
  LEGS = [1, 2, 3, 4, 13, 14],
  len = p => Math.hypot(...OFF[p]);
export const BODY = {
    upper: len(PART.foreR),
    fore: len(PART.handR),
    palm: 0.062, // from the joint of the hand to the middle of its fist
    right: [1, 0, 0],
    up: [0, 1, 0],
    ahead: [0, 0, -1],
  },
  REACH = BODY.upper + BODY.fore + BODY.palm;
const { hypot, min, max, sin, cos } = Math;
const rot = (a, i, [x, y, z]) => {
  const p = 3 + i * 4,
    X = a[p],
    Y = a[p + 1],
    Z = a[p + 2],
    W = a[p + 3],
    k = 2 / (X * X + Y * Y + Z * Z + W * W || 1),
    u = k * (Y * z - Z * y),
    v = k * (Z * x - X * z),
    w = k * (X * y - Y * x);
  return [x + W * u + Y * w - Z * v, y + W * v + Z * u - X * w, z + W * w + X * v - Y * u];
};
export { rot };
export const chest = a => add(add(JOINT[0], [a[0], a[1], a[2]]), rot(a, PART.hips, OFF[PART.chest])),
  shoulder = (a, i, c = chest(a)) => add(c, rot(a, PART.chest, OFF[PART.armL + i])),
  wrist = (a, i) =>
    add(add(shoulder(a, i), rot(a, PART.armL + i, OFF[PART.foreL + i])), rot(a, PART.foreL + i, OFF[PART.handL + i])),
  fist = (a, i, r) =>
    add(wrist(a, i), rot(a, PART.handL + i, [(i ? -1 : 1) * max(0.004, r - 0.004), -BODY.palm, 0])); // prettier-ignore

// Where a thing of THINGS is that the right hand holds by its first handle. hand(v): a direction of the hand at rest (fingers down, thumb ahead) as it is now; at: the fist.
export function led({ grips: [h], level }, hand, at) {
  // most things go on past the thumb with their edge below the knuckles; what has a handle on top stands under it, its spout ahead
  const top = h.way && Math.abs(h.way[1]) < 0.5,
    T = top ? turned(hand([0, 1, 0]), hand([0, 0, -1])) : turned(hand([0, 0, -1]), hand([0, -1, 0]));
  if (level !== undefined) {
    const [x, , z] = unit(add(hand([0, 0, -1]), [0, 0, -0.5]));
    Object.assign(T, turned([x * Math.sin(level), Math.cos(level), z * Math.sin(level)], [x, 0, z]));
  }
  T.at = [0, 0, 0];
  T.at = add(at, spot(T, h.at), -1);
  return T;
}
// What somebody does with their hands now: { use } by name, { led: a thing in a recorded movement }, { down: a thing that stands beside them }, or null.
// clip: the movement they are in; use: what habit() chose.
export function holding(p, v, clip, use) {
  if (p.gear === 7 && !p.down && !(p.sit > 0.5)) return BOW;
  if (p.down || p.fray || p.holds) return null;
  if (p.hauls) return { use: 'pull' };
  if (use && (v < 0.25 || USES[use].walks)) return { use };
  if (LED[clip]) return { led: LED[clip] };
  if (p.gear === 0 && p.calm && !(p.sit > 0.5)) return { use: `has-${toolOf(p)}` };
  if (p.gear === 3 && !(p.sit > 0.5)) return /^(walk|jog|sprint|idle|interact)/.test(clip) ? { use: 'basket' } : { down: 'basket' }; // prettier-ignore
  return null;
}

// Which tool somebody has with them who is only said to have one.
const TOOL = {
    woodcutter: ['axe'],
    digger: ['pick', 'spade'],
    farmer: ['hoe', 'hoe', 'spade'],
    robs: ['rollingpin'],
  },
  ANY = ['axe', 'hammer', 'pick', 'spade', 'hammer'],
  BY_TASK = { mow: 'scythe', plough: 'spade', stack: 'fork', split: 'axe' };
export function toolOf(p) {
  const l = TOOL[p.doing] ?? TOOL[p.p?.job] ?? ANY;
  return BY_TASK[p.task] ?? l[Math.floor(hash(p.id, 3, 6051) * l.length)];
}
const BOW = { bow: true },
  OVER = 0.45, // seconds
  // what is taken up from the ground with both arms, and put down again
  LOADS = n =>
    !!n && !!USES[n]?.walks && USES[n].things.some(q => q.keys && !q.hang && !q.rolls && HEAVY.has(q.thing)),
  HEAVY = new Set([
    'hamper',
    'armful',
    'sack',
    'crate',
    'bale',
    'faggot',
    'sheaf',
    'headbasket',
    'hod',
    'tray',
    'washing',
    'pack',
    'litter',
  ]);
// Bends and turns a body as far as `w` found it has to, and keeps its eyes on the work.
export function lean(M, a, w, k = 1) {
  const l = w.lean * k;
  M.turn(a, UPPER, -l);
  if (w.use.sill) M.turn(a, LEGS, -1.75);
  M.turn(a, UPPER, -w.turn * k, 1);
  if (w.use.walks) return;
  M.turn(a, HEAD, l * 0.35 + (w.use.mouth ? 0.2 * (w.sip ?? 0) : -0.16 * k));
  a[2] += 0.13 * l; // the hips go back as the chest goes forward
}
// By number, as GEAR in crowd.js has them: what takes both hands, where the right one has it at rest, which way it points, and where the left may go.
const GRIP = {
  0: { at: [0.23, 0.84, 0], way: [0, 0, -1], r: 0.016, other: [[-0.32, -0.14], [0.16, 0.5]] },
  1: { at: [0.25, 0.84, -0.03], way: [0, 1, 0], r: 0.014, other: [[-0.62, -0.18], [0.2, 0.6]] },
}; // prettier-ignore
for (const [k, { other }] of Object.entries(SHED)) if (other) GRIP[k] = { ...GRIP[0], other };
export class AtWork {
  constructor(id) {
    this.w = new Worker(id);
    this.shut = [false, false];
    this.list = [];
    this.by = [0, 0, 0];
  }
  // M: the Moves, a: the pose, about to be written out. how: as holding() gave it. p: the person, k: where they are drawn { x, y, z, yaw }.
  // far: how far off they are. Somebody who stands and works is only worked out every second or third time from there; in between they stay as they were.
  pose(M, a, dt, how, p, k, far = 0) {
    how = this.#lifts(how, dt, p, k);
    const { w } = this,
      name = how && (how.use ?? how.led ?? how.down ?? 'bow'),
      every = far < 18 || !how || p.bow?.up > 0 || USES[how.use]?.walks ? 1 : far < 35 ? 2 : 3;
    this.owed = (this.owed ?? 0) + dt;
    if (
      every > 1 &&
      name === this.name &&
      this.since > 0.4 &&
      this.was &&
      (this.turns = (this.turns ?? w.id) + 1) % every
    )
      return a.set(this.was);
    dt = this.owed;
    this.owed = 0;
    this.was = null;
    const was = this.name;
    this.v = this.at0 && dt > 0 ? hypot(k.x - this.at0[0], k.z - this.at0[1]) / dt : 0;
    this.at0 = [k.x, k.z];
    this.#work(M, a, dt, how, name, p, k);
    this.#over(a, dt, this.name !== was && !p.down);
    if (every > 1) (this.was = this.kept ??= new Float32Array(a.length)).set(a);
  }
  // Whether something is on its way up from the ground into their arms, or down again: the act for it goes on until it lies there. Leaves `low`, 0 to 1.
  #lifts(how, dt, p, k) {
    const name = how?.use ?? null,
      quick = !this.at0 || dt <= 0 || dt > 0.25 || p.fray || p.down || p.time !== undefined || hypot(k.x - this.at0[0], k.z - this.at0[1]) > 0.4 * dt; // prettier-ignore
    if (name !== this.asked) {
      if (this.asked !== undefined && !quick) {
        if (LOADS(name) && !LOADS(this.asked)) ((this.up = 0), (this.lays = null));
        else if (LOADS(this.asked) && !LOADS(name) && !how) ((this.lays = this.asked), (this.up = 1));
      }
      this.asked = name;
    }
    this.up ??= 1;
    if (this.lays) {
      if (quick || how || (this.up -= dt / 1.1) <= -0.25) ((this.lays = null), (this.up = 1));
      else how = { use: this.lays };
    } else if (this.up < 1) this.up = min(1, this.up + dt / (quick ? 0.3 : 1.1));
    const u = 1 - max(0, this.up);
    this.low = u * u * (3 - 2 * u);
    return how;
  }
  // The knees give, the feet stay.
  #down(M, a, by) {
    const legs = [0, 1].map(i => legOf(a, i));
    a[1] -= by;
    a[2] += by * 0.35;
    legs.forEach((l, i) => leg(M, a, i, add(l.h, [0, -by, by * 0.35]), l.f, [0, 0, -1], 1, null));
  }
  // From one thing they do to the next: chest, head and arms go over from where they were, and what is in the hands goes with them.
  #over(a, dt, other) {
    if (other && this.last && dt > 0 && dt < 0.25) ((this.from = this.from ?? new Float32Array(a.length)).set(this.last), (this.gone = 0)); // prettier-ignore
    if (this.gone < OVER) {
      const u = (this.gone += dt) / OVER,
        q = min(1, u * u * (3 - 2 * u));
      if (q < 1) {
        for (const part of UPPER) {
          const i = 3 + part * 4;
          let d = 0,
            l = 0;
          for (let j = i; j < i + 4; j++) d += a[j] * this.from[j];
          for (let j = i; j < i + 4; j++)
            l += (a[j] = this.from[j] * (1 - q) * (d < 0 ? -1 : 1) + a[j] * q) ** 2;
          for (let j = i; j < i + 4; j++) a[j] /= Math.sqrt(l) || 1;
        }
        // each thing by the first hand that has it
        const { w } = this,
          done = new Set();
        if (this.name && this.list === w.list)
          for (const i of [1, 0]) {
            const g = w.want[i];
            if (!g?.T || done.has(g.T) || g.fast) continue;
            done.add(g.T);
            const h = g.h,
              on = spot(g.T, add(h.at, h.way ?? [0, 1, 0], h.flat ? 0 : (g.slide ?? 0)));
            g.T.at = add(g.T.at, add(fist(a, i, h.flat ? 0 : h.r), on, -1), 1 - q);
          }
      }
    }
    if (dt > 0) (this.last ??= new Float32Array(a.length)).set(a);
  }
  #work(M, a, dt, how, name, p, k) {
    const { w } = this;
    this.list = [];
    this.shut = [false, false];
    if (!how) {
      this.name = null;
      w.name = null;
      return;
    }
    if (name !== this.name) {
      this.name = name;
      w.seen = w.set = false;
      this.since = 0;
      w.lean = w.turn = 0;
    }
    this.since += dt;
    // from doing nothing to having it in hand
    const ease = min(1, this.since / 0.35);
    if (how.bow) {
      Object.assign(this, hold(M, a, p.bow, (this.bow ??= {}), { BODY, shoulder, chest, rot, arm: (...l) => this.arm(...l), t: k.worn?.t ?? 1, hip: atHip(p.id) })); // prettier-ignore
      return;
    }
    if (how.down) {
      const T = turned([0, 1, 0], [1, 0, 0.3]);
      T.at = [0.42, 0.42, -0.3];
      this.list.push({ thing: how.down, T, open: 0 });
      return;
    }
    if (how.led) return this.#led(M, a, dt, how.led);
    const tall = p.tall ?? 1,
      t = USES[how.use].mouth ? add(add(chest(a), rot(a, PART.chest, OFF[PART.head])), rot(a, PART.head, [0, 0.082, -0.112])) : null; // prettier-ignore
    let stands = null;
    if (p.hauls) {
      // the cart as they see it
      const h = p.hauls,
        [c, s] = [cos(k.yaw), sin(k.yaw)],
        [x, z] = [(h.x - k.x) / tall, (h.z - k.z) / tall],
        q = h.yaw - k.yaw,
        [cq, sq] = [cos(q) / tall, sin(q) / tall];
      stands = {
        at: [c * x - s * z, (h.y - k.y) / tall, s * x + c * z],
        X: [cq, 0, -sq],
        Y: [0, 1 / tall, 0],
        Z: [sq, 0, cq],
      };
    }
    w.begin(how.use, dt, {
      high: p.high && p.high / tall,
      stands,
      mouth: t,
      by: this.by1,
      time: p.time,
      v: this.v / tall,
      reach: p.reach && p.reach / tall,
      low: this.low,
    });
    if (this.low > 0.01) this.#down(M, a, 0.5 * this.low);
    const c = chest(a),
      S = [shoulder(a, 0, c), shoulder(a, 1, c)];
    if (w.want[0] || w.want[1]) {
      w.back(c, S, REACH, dt);
      lean(M, a, w, ease);
      const c1 = chest(a);
      w.reach([shoulder(a, 0, c1), shoulder(a, 1, c1)], BODY, dt);
      for (const i of [0, 1]) if (w.want[i]) this.arm(M, a, i, w.arms[i], w.w[i] * ease);
    }
    for (const [thing, i] of w.hung) {
      // the weight pulls the arm straight, and it swings less than an empty one
      const s = i ? 1 : -1;
      M.point(a, PART.armL + i, [0.16 * s, -1, 0.04], [1, 0, 0], 0.8);
      M.point(a, PART.foreL + i, [0.05 * s, -1, -0.12], [1, 0, 0], 0.8);
      M.point(a, PART.handL + i, [0, -1, 0], [1, 0, 0], 1);
      const h = THINGS[thing].grips[0];
      w.hang(thing, i, fist(a, i, h.r), rot(a, PART.handL + i, [0, 0, -1]), dt);
    }
    this.list = w.list;
    this.shut = w.shut.map((r, i) => r >= 0 && (w.hung.some(h => h[1] === i) || w.w[i] > 0.4));
  }
  // The recorded right hand leads; what is in it goes the way the hand does, and the left hand comes to the other handle.
  #led(M, a, dt, thing) {
    const { w } = this,
      [h, h2] = THINGS[thing].grips,
      T = led(THINGS[thing], v => rot(a, PART.handR, v), fist(a, 1, h.r));
    w.want = [
      h2 ? { T, h: h2, slide: nearest(T, h2, fist(a, 0, h2.r)), fast: true } : null,
      THINGS[thing].level === undefined ? null : { T, h, slide: 0, fast: true },
    ];
    w.hung = [];
    w.list = [];
    if (w.want[0] || w.want[1]) {
      const c = chest(a);
      w.reach([shoulder(a, 0, c), shoulder(a, 1, c)], BODY, dt);
      for (const i of [0, 1]) if (w.want[i]) this.arm(M, a, i, w.arms[i], w.w[i]);
    }
    this.list = [{ thing, T, open: 0 }];
    this.shut = [!!h2 && w.w[0] > 0.4, true];
  }
  // The left hand on a weapon that takes both, for somebody fighting. The pose is already written out, and with it where the weapon is: it is part of
  // their body's shape (GRIP says where at rest). True if the arm was moved, and all has to be written again.
  second(M, a, dt, out, o, p, m) {
    const G = GRIP[p.gear],
      // with a shield on that arm the other hand is not to be had: even a spear is held in one
      free = p.braced || p.hurt || p.down || p.stung || ((p.wear ?? -1) > 0 && p.wear & BOARDS && !m.slung);
    let k = 0,
      g;
    if (G && ((p.fray === 'fight' && !free) || this.k2 > 0.01)) {
      const q = o + PART.grip * 8,
        turn = [0, 0, 0, out[q], out[q + 1], out[q + 2], out[q + 3]],
        j = PART.handR * 3,
        way = rot(turn, 0, G.way),
        at = add([M.at[j], M.at[j + 1], M.at[j + 2]], rot(turn, 0, add(G.at, JOINT[PART.handR], -1)));
      g = second(
        add(at, this.by),
        way,
        G.other,
        G.r,
        fist(a, 0, G.r),
        shoulder(a, 0),
        BODY,
        this.g2,
        this.k2,
      );
      // between blows it is held where both hands can have it; in a blow it goes its own way
      const still = p.gear === 1 && p.fray === 'fight' && !free && !(m.busy > 0) && !(m.wards > 0.1),
        e = 1 - Math.exp(-dt * 12);
      this.by = this.by.map((v, i) => v + (still ? g.off[i] : -v) * e);
      const far = hypot(...this.by);
      if (far > 0.004) {
        this.g1 = arm(shoulder(a, 1), 1, { at: add(at, this.by), way, r: G.r, either: true }, BODY, this.g1);
        this.arm(M, a, 1, this.g1, min(1, far / 0.05));
      }
      this.g2 = g;
      if (p.fray === 'fight' && !free) k = max(0, min(1, (0.13 - g.miss) / 0.08));
    }
    this.k2 = (this.k2 ?? 0) + (k - (this.k2 ?? 0)) * (1 - Math.exp(-dt * 13));
    if (!g || this.k2 < 0.01) return false;
    this.arm(M, a, 0, g, this.k2);
    if (this.k2 > 0.4) this.shut[0] = true;
    return true;
  }
  // Turns the three parts of one arm to where arm() in grips.js says they go.
  arm(M, a, i, g, k) {
    if (!(k > 0.001)) return;
    const s = i ? 1 : -1,
      S = shoulder(a, i),
      out = g.back.map(v => v * s),
      bone = (part, next, from, to, x) => {
        // the joint after this part does not lie straight below it at rest
        const v = OFF[next],
          l = hypot(v[0], v[1]),
          D = unit(add(to, from, -1)),
          X = unit(add(x, D, -(x[0] * D[0] + x[1] * D[1] + x[2] * D[2]))),
          c = -v[1] / l,
          n = v[0] / l;
        M.point(a, part, add(D.map(q => q * c), X, -n), add(X.map(q => q * c), D, n), k); // prettier-ignore
      };
    bone(PART.armL + i, PART.foreL + i, S, g.e, [1, 0, 0.0001]);
    bone(PART.foreL + i, PART.handL + i, g.e, g.w, add([0.6, 0, 0], out, 0.7));
    M.point(a, PART.handL + i, g.f, out, k);
  }
}

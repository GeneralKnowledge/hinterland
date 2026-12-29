// What flies off somebody and lies there afterwards: an arm, a leg, a head, a sword struck out of a hand. Each goes on the way it was struck, turning over, falls, bounces off
// the ground, walls and people, rolls and comes to rest. They are drawn as people of whom nothing else is there (moves.js, piece), so they keep skin and sleeve.
import { PART } from './moves.js';

const { hypot, sin, cos, min, max, abs, exp } = Math,
  between = (a, b) => a + (b - a) * Math.random(),
  MOST = 60,
  FALLS = 9.8;
// which parts go with it, where its middle is on somebody who stands there with their arms hanging, how thick it is, and how well it rolls
const arm = (s, i) => ({ mid: [0.226 * s, 1.0, 0], parts: [PART.foreL + i, PART.handL + i], r: 0.05, rolls: 0.3, long: 0.2 }),
  all = (s, i) => ({ mid: [0.21 * s, 1.14, 0], parts: [PART.armL + i, PART.foreL + i, PART.handL + i], r: 0.06, rolls: 0.25, long: 0.3 }),
  shin = (s, i) => ({ mid: [0.09 * s, 0.27, 0], parts: [PART.shinL + i, PART.footL + i], r: 0.065, rolls: 0.25, long: 0.22 }),
  leg = (s, i) => ({ mid: [0.09 * s, 0.5, 0], parts: [PART.thighL + i, PART.shinL + i, PART.footL + i], r: 0.08, rolls: 0.2, long: 0.4 }); // prettier-ignore
export const KINDS = {
  board: { mid: [-0.3, 1, 0], parts: [PART.foreL], r: 0.04, rolls: 0.12, long: 0.3 },
  head: { mid: [0, 1.62, 0], parts: [PART.head], r: 0.1, rolls: 0.8, long: 0.03 },
  // all of somebody from the belt up
  waist: { mid: [0, 1.3, 0], parts: [PART.chest, PART.head, PART.armL, PART.armR, PART.foreL, PART.foreR, PART.handL, PART.handR], r: 0.15, rolls: 0.1, long: 0.3 }, // prettier-ignore
  weapon: { mid: [0.23, 0.84, -0.35], parts: [PART.grip], r: 0.02, rolls: 0.15, long: 0.45 },
  spear: { mid: [0.25, 1.15, -0.03], parts: [PART.grip], r: 0.02, rolls: 0.3, long: 1 },
  armLlow: arm(-1, 0),
  armRlow: arm(1, 1),
  armL: all(-1, 0),
  armR: all(1, 1), // prettier-ignore
  legLlow: shin(-1, 0),
  legRlow: shin(1, 1),
  legL: leg(-1, 0),
  legR: leg(1, 1), // prettier-ignore
};
const times = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const ONLY = [-1, 0, 0, 0]; // glsl-folk.js: the shield without the arm
let next = 0;
export class Pieces {
  constructor() {
    this.list = [];
  }
  // look: the entry of whoever it came off; kind: of KINDS; at: [x, y, z]; v: metres a second, [x, y, z]; q: how it is turned.
  throw(look, kind, at, v, q = [0, 0, 0, 1]) {
    const K = KINDS[kind],
      s = hypot(...v);
    if (!K) return null;
    if (this.list.length >= MOST)
      this.list.splice(
        max(
          0,
          this.list.findIndex(o => !o.keeps),
        ),
        1,
      ); // a shield with a spear in it is kept longest
    // it turns over about the line square to its way, faster the faster it goes
    const w = [v[2], between(-2, 2), -v[0]].map(c => c * between(1.2, 2.4) * 0.9 + between(-2, 2));
    const o = {
      id: 7e8 + next++,
      K,
      kind,
      look,
      of: look.p, // whose it was
      x: at[0],
      y: at[1],
      z: at[2],
      v: v.slice(),
      w,
      q,
      t: 0,
      still: 0,
      s,
    };
    this.list.push(o);
    return o;
  }
  // The arm, leg or head that a blow has just taken off somebody. o: their entry; hit: from solid.js, with fast, how fast the edge came; l: { what, side, low }.
  // It leaves at a part of that speed, the way the edge was going and a little up out of the wound.
  sever(o, l, hit) {
    const kind =
        l.what === 'head' || l.what === 'waist'
          ? l.what
          : l.what + (l.side > 0 ? 'R' : 'L') + (l.low ? 'low' : ''),
      k =
        (l.what === 'head' ? 0.24 : l.what === 'arm' ? 0.3 : l.what === 'waist' ? 0.1 : 0.13) *
        (hit.fast ?? 12) *
        between(0.7, 1.15),
      yaw = o.yaw ?? 0;
    const at = l.what === 'waist' ? [o.x, (o.y ?? hit.y - 1) + 1.32 * (o.tall ?? 1), o.z] : [hit.x, hit.y + (l.what === 'head' ? 0.08 : 0), hit.z]; // prettier-ignore
    // it has blood on it, and an end
    const gone = this.throw(o, kind, at, [hit.dx * k, hit.dy * k + between(0.8, 2), hit.dz * k], [0, sin(yaw / 2), 0, cos(yaw / 2)]); // prettier-ignore
    if (gone && this.ended) gone.gore = this.ended(o, l);
    return gone;
  }
  // up(x, z): how high the ground is; stops(x, y, z): whether there is something solid; people: whoever stands about.
  update(dt, up, stops, people) {
    for (const o of this.list) {
      o.t += dt;
      if (o.held || o.still > 0.4) continue;
      const { v, w, K } = o,
        n = max(1, Math.ceil((hypot(...v) * dt) / 0.12)),
        h = dt / n;
      for (let i = 0; i < n; i++) {
        v[1] -= FALLS * h;
        const x = o.x + v[0] * h,
          z = o.z + v[2] * h;
        let hits = null;
        if (stops?.(x, o.y, z)) hits = [-v[0], -v[2]];
        else if (o.t > 0.12)
          for (const p of people) {
            if (abs(p.x - x) > 0.4 || abs(p.z - z) > 0.4 || p.dead || p.down || o.y > p.y + 1.75 * (p.tall ?? 1)) continue; // prettier-ignore
            const dx = x - p.x,
              dz = z - p.z;
            if (dx * dx + dz * dz < 0.08 && dx * v[0] + dz * v[2] < 0) hits = [dx, dz];
          }
        if (hits) {
          // off it, with a third of the speed
          const l = hypot(...hits) || 1,
            a = hits[0] / l,
            b = hits[1] / l,
            d = v[0] * a + v[2] * b;
          v[0] = (v[0] - 1.35 * d * a) * 0.8;
          v[2] = (v[2] - 1.35 * d * b) * 0.8;
          for (let c = 0; c < 3; c++) w[c] = -w[c] * 0.6 + between(-2, 2);
        } else {
          o.x = x;
          o.z = z;
        }
        o.y += v[1] * h;
        const floor = up(o.x, o.z) + K.r;
        if (o.y < floor) {
          o.y = floor;
          const hard = -v[1];
          v[1] = hard > 0.9 ? hard * 0.32 : 0;
          const f = hard > 0.9 ? 0.72 : exp(-h * (K.rolls > 0.5 ? 1.6 : 6));
          v[0] *= f;
          v[2] *= f;
          // on the ground it turns as it rolls
          const to = [v[2] / K.r, 0, -v[0] / K.r],
            k = hard > 0.9 ? 0.5 : K.rolls;
          for (let c = 0; c < 3; c++)
            w[c] += (to[c] * K.rolls - w[c]) * k * (hard > 0.9 ? 1 : min(1, h * 14));
          if (v[1] === 0) this.#lies(o, h);
        }
      }
      const a = hypot(...w) * dt;
      if (a > 1e-4) {
        const s = sin(a / 2) / (a / dt),
          q = times([w[0] * s, w[1] * s, w[2] * s, cos(a / 2)], o.q),
          l = hypot(...q) || 1;
        o.q = q.map(c => c / l);
      }
      o.still = v[1] === 0 && hypot(v[0], v[2]) < 0.25 && hypot(...w) < 1.5 ? o.still + dt : 0;
      if (o.still > 0) for (let c = 0; c < 3; c++) w[c] *= 0.8;
    }
  }
  // What is long comes to lie along the ground: its own up-and-down (a blade: its forwards) is turned level.
  #lies(o, h) {
    const { q, K, kind } = o;
    if (kind === 'board') return this.#flat(o, h);
    if (K.rolls > 0.5) return;
    const [x, y, z, s] = q,
      // where it points now
      e = kind === 'weapon' ? [2 * (x * z + s * y), 2 * (y * z - s * x), 1 - 2 * (x * x + y * y)] : [2 * (x * y - s * z), 1 - 2 * (x * x + z * z), 2 * (y * z + s * x)], // prettier-ignore
      l = hypot(e[0], e[2]);
    if (abs(e[1]) < 0.03) return;
    // down about the line that is level and square to that
    const a = min(1, h * 9) * Math.asin(max(-1, min(1, e[1]))) * 0.5,
      ax = l > 0.05 ? [e[2] / l, -e[0] / l] : [1, 0],
      t = times(
        [ax[0] * sin(a) * -1, 0, ax[1] * sin(a) * -1, cos(a)].map((c, i) => (i < 3 ? -c : c)),
        q,
      ),
      n = hypot(...t) || 1;
    o.q = t.map(c => c / n);
  }
  // A shield comes to lie on one of its sides.
  #flat(o, h) {
    const [x, y, z, s] = o.q,
      e = [1 - 2 * (y * y + z * z), 2 * (x * y + s * z), 2 * (x * z - s * y)], // the way through it
      // with a spear in it, that side up
      up = o.keeps || e[1] < 0 ? -1 : 1,
      l = hypot(e[0], e[2]);
    if (l < 0.03) return;
    // about the level line square to that, towards straight up or straight down
    const a = min(1, h * 9) * Math.acos(max(-1, min(1, e[1] * up))) * 0.5 * up,
      t = times([(-e[2] / l) * sin(a), 0, (e[0] / l) * sin(a), cos(a)], o.q),
      n = hypot(...t) || 1;
    o.q = t.map(c => c / n);
  }
  // Something of somebody's own that is in their hand no longer. gear: a weapon; wear: a shield. Whoever lies near it may take it.
  drop(look, { gear = -1, wear = 0 }, at, v) {
    const o = this.throw(look, wear ? 'board' : gear === 1 ? 'spear' : 'weapon', at, v);
    return Object.assign(o, { gear, wear, thing: true });
  }
  take(o) {
    const i = this.list.indexOf(o);
    if (i >= 0) this.list.splice(i, 1);
    return i >= 0;
  }
  // Somebody carries it: it goes where they hold it, at: [x, y, z], turned q, until it is let go (with a push, v) or taken off the list.
  hold(o, at, q) {
    o.held = true;
    [o.x, o.y, o.z] = at;
    if (q) o.q = q;
  }
  letGo(o, v = [0, 0, 0]) {
    o.held = false;
    o.still = 0;
    o.v = v.slice();
  }
  // Puts them among those the crowd draws.
  show(add, eye, far = 70) {
    for (const o of this.list) {
      if (o.thing && hypot(o.x - eye.x, o.z - eye.z) > 45) continue;
      const d = hypot(o.x - eye.x, o.z - eye.z);
      if (d > far) continue;
      const { look: L, K } = o,
        board = o.kind === 'board',
        thing = board || K.parts[0] === PART.grip;
      add({ id: o.id, d, p: L.p, world: L.world, folk: L.folk, tone: L.tone, hood: L.hood, fit: board ? ONLY : L.fit, build: L.build, stoop: 0, tall: L.tall ?? 1, x: o.x, y: o.y, z: o.z, yaw: 0, work: 0, sit: 0, look: 0, gear: thing ? o.gear : -1, wear: board ? o.wear : o.kind === 'head' ? (L.wear ?? 0) : 0, dead: true, piece: { K, q: o.q }, gore: o.gore ?? null }); // prettier-ignore
    }
  }
}

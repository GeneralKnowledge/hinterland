// What throws stones: a great trebuchet with a weight, and a small one that people pull down with ropes. And what a stone does that comes down among people, or
// against a wall. Only sums; enginery.js draws it. Nothing here knows what will be hit. The beam swings as its weight, its length and its sling make it swing,
// the sling lets go when the stone goes the way the crew has bent the pin for, the stone flies as anything flies (flight.js), and whoever stands in its way is
// thrown as far as so heavy a thing throws so heavy a body. What is left of its speed goes on to the next.
//
//   swing(kind, { weight, pin })     one throw from beginning to end: { lets, vx, vy, x, y, at(t) }, x towards the enemy, from the foot of the engine
//   ranged(kind, far, up, { pin })   the same with as much weight as it takes to get that far
//   new Engines(battle)              belongs to a battle:  add({ kind, x, z, yaw, side, load, ... });  battle.update() sees to the rest
//     e.aims = { x, z }              where its next one is meant to go. Or e.marks = true: they have tried out the distance to one place beforehand, and let go
//                                    when those who come will be there by the time the stone is
//   loads   'boulder' one great stone | 'stones' a basket of small ones | 'fire' pots of burning pitch | 'block' what is thrown at walls
import { flies } from './flight.js';
import { WEAR } from './crowd.js';
import { weighs } from './charge.js';

const { sin, cos, hypot, atan2, sqrt, min, max, abs, PI, ceil } = Math,
  G = 9.8,
  BODY = 82, // kilograms, and what they wear is in weighs()
  TALL = 1.72,
  WIDE = 0.24;
// Lengths in metres, weights in kilograms.  high: of the axle;  long, short: the two ends of the beam;  hangs: how far under its end the weight hangs;
// sling;  beam: the weight of the beam;  most: the heaviest the box can be filled;  pulls: what its crew pulls with, in newtons, instead of a weight;
// again: seconds until it is ready once more;  crew: how many it takes
export const KINDS = {
  trebuchet: { high: 6.4, long: 9, short: 2.1, hangs: 1.7, sling: 7.6, beam: 900, most: 16000, again: 150, crew: 8, front: 5.2 }, // prettier-ignore
  puller: { high: 3.1, long: 4, short: 1.15, hangs: 0.9, sling: 1.9, beam: 70, most: 40, pulls: 11000, again: 17, crew: 10, front: 1.6 }, // prettier-ignore
};
// What one throw consists of: { n, mass and r of each, spread: how far they come apart, as a share of their speed }.
export const LOADS = {
  boulder: { n: 1, mass: 420, r: 0.36, spread: 0 },
  block: { n: 1, mass: 260, r: 0.31, spread: 0 },
  stones: { n: 34, mass: 1.5, r: 0.06, spread: 0.055 },
  fire: { n: 3, mass: 9, r: 0.13, spread: 0.035 },
};
const heavy = load => LOADS[load].n * LOADS[load].mass;

// ---- one throw. th: how the beam stands, ps: how the weight hangs, ph: how the sling lies; x towards the enemy, y up, from the axle.
const STEP = 1 / 1500;
export function swing(kind, { weight = KINDS[kind].most, pin = 0.7, load = 'boulder' } = {}) {
  const K = KINDS[kind],
    { long: L, short: s, hangs: w, sling: l, high } = K,
    M = K.pulls ? K.most : weight,
    F = K.pulls ? (K.pulls * weight) / K.most : 0,
    m = heavy(load),
    I = (K.beam * ((L + s) ** 2 / 12 + ((L - s) / 2) ** 2)) / 1,
    mid = (L - s) / 2, // where the beam itself weighs
    floor = 0.25 - high,
    // cocked: the long end nearly on the ground behind, the sling in its trough under the frame
    first = PI + Math.asin(min(0.98, (high - 0.55) / L));
  let th = first,
    ps = 0,
    a = 0,
    b = 0,
    c = 0,
    t = 0,
    rests = true;
  const tip = () => [L * cos(th), L * sin(th)];
  let ph = Math.asin(max(-1, min(1, (floor - tip()[1]) / l)));
  const path = [[0, th, ps, ph]];
  let out = null;
  for (let i = 1; i < 9000; i++) {
    const n = [-sin(th), cos(th)],
      u = [cos(th), sin(th)],
      p = [cos(ps), sin(ps)],
      k = [-sin(ph), cos(ph)],
      // with no stone in it the sling only trails behind
      q = out ? 2 : m,
      np = n[0] * p[0] + n[1] * p[1],
      nk = n[0] * k[0] + n[1] * k[1],
      // what each of the two weights would do by itself, going round
      Wx = s * a * a * u[0] - w * b * b * sin(ps),
      Wy = s * a * a * u[1] + w * b * b * cos(ps),
      Sx = -L * a * a * u[0] - l * c * c * cos(ph),
      Sy = -L * a * a * u[1] - l * c * c * sin(ph),
      A = [
        [I + M * s * s + q * L * L, -M * s * w * np, q * L * l * nk],
        [-M * s * w * np, M * w * w, 0],
        [q * L * l * nk, 0, q * l * l],
      ],
      // the crew lets go of the ropes when the short end is down
      pull = F && u[1] * -s > -s * 0.93 && !out ? F : 0,
      fx = -M * Wx,
      fy = -M * (G + Wy) - pull,
      B = [
        -K.beam * G * mid * u[0] - s * (fx * n[0] + fy * n[1]) + L * (-q * Sx * n[0] - q * (G + Sy) * n[1]),
        w * (fx * p[0] + fy * p[1]),
        l * (-q * Sx * k[0] - q * (G + Sy) * k[1]),
      ];
    if (out)
      ((B[0] -= (I + M * s * s) * a * 0.5), (B[1] -= M * w * w * b * 0.5), (B[2] -= q * l * l * c * 2));
    let d = solve(A, B);
    if (rests) {
      // it slides along the trough for as long as it would otherwise sink through it
      const y = d => L * d[0] * n[1] + l * d[2] * k[1] + Sy,
        J = [L * n[1], 0, l * k[1]],
        e = solve(A, J),
        N = -y(d) / (J[0] * e[0] + J[2] * e[2]);
      if (N > 0) d = d.map((v, i) => v + N * e[i]);
      else rests = false;
    }
    a += d[0] * STEP;
    b += d[1] * STEP;
    c += d[2] * STEP;
    th += a * STEP;
    ps += b * STEP;
    ph += c * STEP;
    t = i * STEP;
    if (!out) {
      const vx = -L * a * sin(th) - l * c * sin(ph),
        vy = L * a * cos(th) + l * c * cos(ph);
      // up there, and going the way the pin is bent for
      if (!rests && vx > 0 && th < first - 0.9 && atan2(vy, vx) < pin)
        out = { lets: t, vx, vy, x: L * cos(th) + l * cos(ph), y: high + L * sin(th) + l * sin(ph) };
      else if (th < 0.2) return null; // it never went anywhere sensible
    }
    if (i % 25 === 0) path.push([t, th, ps, ph]);
    if (t > 6 || (out && t > out.lets + 3.5)) break;
  }
  if (!out) return null;
  return Object.assign(out, {
    kind,
    weight,
    pin,
    load,
    long: path.at(-1)[0],
    at: t => {
      const i = max(0, min(path.length - 2, Math.floor(t / (25 * STEP)))),
        k = min(1, max(0, t / (25 * STEP) - i));
      return [1, 2, 3].map(c => path[i][c] + (path[i + 1][c] - path[i][c]) * k);
    },
  });
}
function solve(A, B) {
  const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]), // prettier-ignore
    D = det(A);
  return [0, 1, 2].map(c => det(A.map((r, i) => r.map((v, j) => (j === c ? B[i] : v)))) / D);
}
// How far it gets, and how long it is on its way, to something `up` metres higher than where the engine stands.
export function carries(S, up = 0) {
  const o = {
      x: 0,
      y: S.y,
      z: -S.x,
      vx: 0,
      vy: S.vy,
      vz: -S.vx,
      kind: LOADS[S.load].n > 9 ? 'pebble' : 'stone',
    },
    h = 1 / 60;
  for (let t = 0; t < 20; t += h) {
    const was = [o.y, o.z];
    flies(o, h, null, 20);
    if (o.y > up || o.vy > 0) continue;
    const k = (was[0] - up) / (was[0] - o.y || 1);
    return { far: -(was[1] + (o.z - was[1]) * k), secs: t + h * k, down: atan2(-o.vy, -o.vz) };
  }
  return { far: 0, secs: 0, down: 0 };
}
const known = new Map();
export function ranged(kind, far, up = 0, { pin = 0.7, load = 'boulder' } = {}) {
  const id = [kind, load, pin.toFixed(2), far.toFixed(1), up.toFixed(1)].join();
  if (known.has(id)) return known.get(id);
  let lo = 0.06,
    hi = 1,
    S = null;
  const t = k => swing(kind, { weight: KINDS[kind].most * k, pin, load });
  S = t(hi);
  if (S && carries(S, up).far > far)
    for (let i = 0; i < 11; i++) {
      const k = (lo + hi) / 2,
        s = t(k);
      if (s && carries(s, up).far > far) ((hi = k), (S = s));
      else lo = k;
    }
  if (S) Object.assign(S, carries(S, up));
  if (known.size > 60) known.clear();
  known.set(id, S);
  return S;
}

// ---- in a battle
export class Engines {
  constructor(battle) {
    this.battle = battle;
    battle.engines = this;
    this.list = [];
    this.flying = []; // stones on their way, or still rolling
    this.lying = []; // and those that have come to rest: { x, z, r, yaw }
    this.thrown = []; // people who are in the air, or sliding
    this.count = { thrown: 0, struck: 0, bowled: 0 }; // people, each of them once
    this.had = new WeakSet();
    this.fires = null; // ablaze.js, if anything burns
  }
  // yaw: which way it throws. pin: how flat (0.1) or high (0.8) they want it to go. ready: seconds until the first one.
  add({
    kind = 'trebuchet',
    x,
    z,
    yaw = 0,
    side = 1,
    load = 'boulder',
    pin = 0.5,
    aims = null,
    marks = false,
    ready = 0,
    shots = 1e9,
  }) {
    const e = { id: this.list.length, kind, K: KINDS[kind], x, z, y: this.battle.up(x, z), yaw, side, load, pin, aims, marks, wait: ready, t: -1, S: null, shots, crew: [] }; // prettier-ignore
    this.list.push(e);
    return e;
  }
  // Those who work it. They strike at nobody who leaves them alone.
  serves(e, who, n = e.K.crew) {
    const { battle } = this,
      c = cos(e.yaw),
      s = sin(e.yaw);
    for (let i = 0; i < n; i++) {
      // the right of it, and ahead
      const [a, b] = e.K.pulls ? [(i % 5) * 0.62 - 1.24, e.K.short + 1 + Math.floor(i / 5) * 0.8] : [(i % 2 ? 1 : -1) * (2.3 + 0.5 * ((i * 7) % 3)), 3 - i * 1.25], // prettier-ignore
        at = { x: e.x + c * a - s * b, z: e.z - s * a - c * b },
        m = battle.add({ gear: -1, heart: 0.5, skill: 0.2, ...who(i), side: e.side, ...at, yaw: e.K.pulls ? e.yaw + PI : e.yaw + (i % 2 ? PI / 2 : -PI / 2), home: [e.x + s * 60, e.z + c * 60] }); // prettier-ignore
      battle.began[e.side]--;
      m.serves = e;
      m.stands = { ...at, yaw: m.yaw };
      e.crew.push(m);
    }
    return e;
  }
  #manned(e) {
    return (
      !e.crew.length || e.crew.filter(m => m.mode === 'fight' && m.serves === e).length > e.crew.length * 0.4
    );
  }
  update(dt) {
    for (const e of this.list) this.#works(e, dt);
    if (this.flying.length) this.flying = this.flying.filter(o => this.#goes(o, dt));
    if (this.thrown.length) this.thrown = this.thrown.filter(q => this.#sails(q, dt));
    this.fires?.update(dt);
    for (const w of this.battle.walls) if (w.hit >= 3 && !w.ring) this.#answers(w);
  }
  // Nobody who has had such a stone among them stands there until the next one. While they still have the heart for it they go at whoever is before them, and run.
  #answers(w) {
    const { battle } = this,
      since = battle.t - w.hitAt,
      l = w.up;
    w.draws = 0; // they stop: everybody looks at what has happened
    if (since < 2.6 || !l.length) return;
    w.hit = 0;
    w.draws = undefined;
    if (l.reduce((n, m) => n + m.heart, 0) / l.length < 0.35 || !w.goes) return;
    for (const m of l) m.wall = m.post = m.steps = null;
    w.men = [];
    w.slots = [];
    const it = battle.line(l, { x: w.x, z: w.z, yaw: w.yaw, pace: 4.2, from: 400, keeps: 0.75, stays: true });
    this.onCharge?.(it);
  }
  #works(e, dt) {
    if (e.t >= 0) {
      e.t += dt;
      if (!e.gone && e.t >= e.S.lets) this.#lets(e);
      if (e.t > e.S.long) ((e.t = -1), (e.rest = e.S.at(e.S.long)));
      return;
    }
    if (!this.#manned(e)) return;
    if (e.wait > 0) return void (e.wait -= dt);
    if (!e.aims || e.shots <= 0) return;
    const far = hypot(e.aims.x - e.x, e.aims.z - e.z) - (e.short ?? 0),
      up = this.battle.up(e.aims.x, e.aims.z) + (e.aims.high ?? 0.9) - e.y;
    e.S = ranged(e.kind, far, up, { pin: e.pin, load: e.load });
    if (!e.S) return;
    if (e.marks && !this.#comes(e)) return;
    e.yaw = atan2(e.x - e.aims.x, e.z - e.aims.z);
    Object.assign(e, { t: 0, gone: false, wait: e.K.again, shots: e.shots - 1 });
    this.onSwing?.(e);
  }
  // They have thrown at that spot before today, and know how long a stone takes to it. Whether those who come will be there by then.
  #comes(e) {
    const secs = e.S.lets + e.S.secs,
      R = 1.9;
    let now = 0,
      n = 0,
      then = 0;
    for (const m of this.battle.men) {
      if (m.side === e.side || m.mode !== 'fight') continue;
      n++;
      if (hypot(m.x + m.vx * secs - e.aims.x, m.z + m.vz * secs - e.aims.z) < R) now++;
      if (hypot(m.x + m.vx * (secs + 0.5) - e.aims.x, m.z + m.vz * (secs + 0.5) - e.aims.z) < R) then++;
    }
    // the best moment is when as many are there as there will ever be: a little later it would be fewer
    return n && now >= 3 && then < now;
  }
  #lets(e) {
    const { r } = this.battle,
      L = LOADS[e.load],
      { S } = e,
      fx = -sin(e.yaw),
      fz = -cos(e.yaw),
      // no two stones weigh the same, and no two lie in the sling the same way
      care = e.marks ? 0.3 : 1, // whoever has tried out the distance has weighed the stones as well
      off = (r() + r() - 1) * 0.008 * care,
      k = 1 + (r() + r() - 1) * 0.008 * care;
    e.gone = true;
    this.count.thrown++;
    for (let i = 0; i < L.n; i++) {
      const g = () => (r() + r() + r() - 1.5) * 1.2 * L.spread,
        v = k * (1 + g()),
        a = off + g(),
        vx = S.vx * v,
        vy = S.vy * v * (1 + g());
      this.flying.push({
        by: e, side: e.side, load: e.load, kind: L.n > 9 ? 'pebble' : 'stone',
        r: L.r * (L.n > 1 ? 0.8 + 0.4 * r() : 1), mass: L.mass * (L.n > 1 ? 0.6 + 0.8 * r() : 1),
        x: e.x + fx * S.x, y: e.y + S.y, z: e.z + fz * S.x,
        vx: (fx * cos(a) - fz * sin(a)) * vx, vy, vz: (fz * cos(a) + fx * sin(a)) * vx,
        met: new Set(), t: 0, turn: 0, hops: 0,
      }); // prettier-ignore
    }
    this.onLets?.(e);
  }
  // One step of a stone. Returns whether there is more of it to come.
  #goes(o, dt) {
    const { battle } = this,
      n = max(1, ceil((hypot(o.vx, o.vy, o.vz) * dt) / max(0.12, o.r * 0.8))),
      h = dt / n;
    o.t += dt;
    for (let i = 0; i < n; i++) {
      const X = o.x,
        Z = o.z;
      if (o.rolls) {
        // over grass and through earth: what is round goes on for a while
        const v = hypot(o.vx, o.vz),
          k = max(0, v - 3.4 * h) / (v || 1);
        o.vx *= k;
        o.vz *= k;
        o.x += o.vx * h;
        o.z += o.vz * h;
        o.y = battle.up(o.x, o.z) + o.r * 0.9;
        if (v < 0.35) return this.#rests(o);
      } else flies(o, h, battle.air, 9);
      o.turn += (hypot(o.vx, o.vz) * h) / o.r;
      // a wall, a gate
      const wall = battle.fort?.stops(o, o.x, o.z);
      if (wall && !o.past) {
        if (o.load === 'fire') return this.#bursts(o);
        if (o.mass < 9) return false;
        // it falls back from it, and there is dust
        const in_ = o.vx * wall.nx + o.vz * wall.nz;
        o.x = X;
        o.z = Z;
        o.vx -= 1.16 * in_ * wall.nx;
        o.vz -= 1.16 * in_ * wall.nz;
        o.vy *= 0.5;
        this.onLands?.(o, -in_, true);
      }
      const g = battle.up(o.x, o.z);
      if (!o.rolls && o.y - o.r < g) {
        if (o.load === 'fire') return this.#bursts(o);
        const down = -o.vy;
        o.y = g + o.r;
        o.hops++;
        this.onLands?.(o, down);
        if (down < 2.2 || (o.mass < 9 && o.hops > 1)) ((o.rolls = true), (o.vy = 0));
        else o.vy = down * 0.24;
        // it digs itself in a little, each time
        o.vx *= 0.8;
        o.vz *= 0.8;
      }
      if (o.y - o.r - g > TALL) continue;
      for (const q of battle.men) {
        if (q.mode === 'gone' || o.met.has(q) || abs(q.x - o.x) > 1 || abs(q.z - o.z) > 1) continue;
        const d = hypot(q.x - o.x, q.z - o.z),
          lies = q.mode === 'hurt' || q.mode === 'dead' || q.flat > 0 || q.sails,
          low = o.y - o.r - battle.up(q.x, q.z);
        if (d > o.r + (lies ? 0.4 : WIDE) || low > (q.sails ? q.sails.h + 1 : lies ? 0.3 : TALL) || low < -2)
          continue;
        o.met.add(q);
        if (o.load === 'fire') return this.#bursts(o);
        if (this.#meets(o, q, d, low) === 'stops') return false;
      }
    }
    return o.t < 40;
  }
  #rests(o) {
    if (o.r > 0.1) this.lying.push({ x: o.x, z: o.z, y: o.y - 0.1 * o.r, r: o.r, turn: o.turn, yaw: atan2(-o.vx, -o.vz) }); // prettier-ignore
    return false;
  }
  #bursts(o) {
    this.fires?.pool(o.x, o.z, 1.1 + 0.5 * this.battle.r(), o);
    this.onBursts?.(o);
    return false;
  }
  // It has come upon somebody. d: how far its middle is from theirs; low: how high over the ground its lower edge is.
  #meets(o, q, d, low) {
    const { battle } = this,
      v = hypot(o.vx, o.vy, o.vz),
      ux = o.vx / v,
      uz = o.vz / v,
      M = BODY * weighs(q),
      // 0: it takes them in the middle, 1: it only brushes past
      graze = min(1, abs((q.x - o.x) * uz - (q.z - o.z) * ux) / (o.r + WIDE)),
      side = (q.x - o.x) * uz - (q.z - o.z) * ux > 0 ? 1 : -1,
      share = 1 - 0.8 * graze * graze,
      gives = (1.15 * o.mass * v * share) / (o.mass + M), // how fast they go from then on
      at = low + o.r,
      part = at > 1.45 ? 'head' : at > 0.95 ? (graze > 0.6 ? 'arm' : 'chest') : graze > 0.5 || at < 0.5 ? 'leg' : 'belly', // prettier-ignore
      k = gives / v,
      // aside as well, when it does not take them in the middle
      off = (side * graze * 0.6 + 0.5 * (battle.r() - 0.5)) * gives,
      to = [o.vx * k + uz * off, min(6.5, max(0.6, o.vy * k * 0.3 + (0.08 + 0.17 * battle.r()) * gives)), o.vz * k - ux * off]; // prettier-ignore
    o.vx -= (to[0] * M) / o.mass;
    o.vz -= (to[2] * M) / o.mass;
    if (o.mass < 9) {
      this.#pelts(o, q, v, part, ux, uz);
      return 'stops';
    }
    if (q.mode === 'dead') return;
    this.#counts(q, 'struck');
    if (q.wall)
      ((q.wall.hit = (q.wall.hit ?? 0) + 1), (q.wall.hitAt = battle.t), (q.wall.stunned = battle.t + 3.2));
    battle.tale?.met();
    this.onStruck?.(q, o, gives);
    this.throws(q, to, { part, side, gives, by: o.by });
  }
  #counts(q, how) {
    if (!this.had.has(q)) this.count[how]++;
    this.had.add(q);
  }
  // A stone as large as a fist: a helmet or a shield may be enough.
  #pelts(o, q, v, part, ux, uz) {
    const { battle } = this,
      r = battle.r,
      hit = { part, side: r() < 0.5 ? -1 : 1, square: 0.4 + 0.6 * r(), dx: ux, dz: uz, fx: ux, fz: uz };
    if (q.mode === 'dead') return;
    const from = abs(wrap(atan2(ux, uz) - q.yaw));
    if (battle.boarded(q) && from < 1.1 && q.mode === 'fight' && !(q.flat > 0) && r() < (q.wear & WEAR.tall ? 0.8 : 0.5)) hit.part = 'shield'; // prettier-ignore
    this.#counts(q, 'struck');
    // (a good blow with a sword is 1: about 70 joules)
    battle.struck(q, hit, { weight: min(2.2, (0.5 * o.mass * v * v) / 190), blunt: true, by: o.by, arrow: hit.part === 'shield' }); // prettier-ignore
  }
  // Somebody goes through the air, or along the ground, that way: to = [x, y, z] in metres a second. gives: how hard it took them.
  throws(q, to, { part = 'chest', side = 1, gives = hypot(...to), by = null, high = 0 } = {}) {
    const { battle } = this,
      l = hypot(to[0], to[2]) || 1,
      hit = { part, side, square: 1, dx: to[0] / l, dy: to[1] / l, dz: to[2] / l, fx: to[0] / l, fz: to[2] / l, flung: to, weight: 2.5 }, // prettier-ignore
      // what so sudden a push does to somebody: at four metres a second bones break, at nine nobody lives
      left = 1.05 - gives / 8.5 + 0.25 * (battle.r() - 0.5) - (part === 'head' ? 0.35 : 0);
    if (q.iron) return;
    if (gives < 3.2 && left > 0.4 && q.mode !== 'hurt' && !high) {
      battle.flings(q, hit.dx, hit.dz, gives);
      battle.falls(q, hit.dx, hit.dz);
      q.health -= 0.05 * gives;
      return;
    }
    if (part === 'arm' || part === 'leg') hit.crush = { what: part, side, low: false, much: min(1, gives / 8), bone: gives > 6 }; // prettier-ignore
    q.sails = { vx: to[0], vy: to[1], vz: to[2], h: high, hard: gives, met: new Set([q]) };
    this.thrown.push(q);
    if (q.mode === 'hurt') q.health = 0.01;
    else battle.fell(q, hit, max(0, left * 0.6), by);
  }
  // Whoever goes through the air takes others with them. Where a body is drawn that falls by itself (ends.js) it says where it is; otherwise it is reckoned here.
  #sails(q, dt) {
    const { battle } = this,
      A = q.sails,
      E = q.ends?.T && q.ends;
    if (E) {
      if (A.x !== undefined && dt > 0) ((A.vx = (q.x - A.x) / dt), (A.vz = (q.z - A.z) / dt));
      A.h = max(0, E.high ?? 0);
    } else if (!q.led) {
      const g = battle.up(q.x, q.z);
      q.x += A.vx * dt;
      q.z += A.vz * dt;
      A.h += g - battle.up(q.x, q.z); // off an edge the ground is suddenly further down
      A.vy -= G * dt;
      A.h += A.vy * dt;
      if (A.h <= 0) {
        if (A.vy < -7) this.lands(q, -A.vy);
        A.h = 0;
        A.vy = 0;
        const v = hypot(A.vx, A.vz),
          k = max(0, v - 6.5 * dt) / (v || 1);
        A.vx *= k;
        A.vz *= k;
      }
    }
    A.x = q.x;
    A.z = q.z;
    const v = hypot(A.vx, A.vz);
    if (v > 2 && A.h < 1.3)
      for (const o of battle.about(q.x, q.z, 1)) {
        if (A.met.has(o) || o.mode !== 'fight' || hypot(o.x - q.x, o.z - q.z) > 0.62) continue;
        const dx = o.x - q.x,
          dz = o.z - q.z;
        if (dx * A.vx + dz * A.vz < 0) continue;
        A.met.add(o);
        this.#counts(o, 'bowled');
        // half of it, and then they have hold of each other
        const k = (0.62 * weighs(q)) / (weighs(q) + weighs(o)) + 0.1;
        if (v * k > 2.9)
          this.throws(o, [A.vx * k, 0.7, A.vz * k], { part: battle.r() < 0.4 ? 'leg' : 'chest', side: battle.r() < 0.5 ? -1 : 1, gives: v * k }); // prettier-ignore
        else {
          battle.flings(o, A.vx / v, A.vz / v, v * k);
          battle.falls(o, A.vx, A.vz);
        }
        if (!E) ((A.vx *= 1 - k), (A.vz *= 1 - k));
      }
    if ((E ? E.done : v < 0.3 && A.h <= 0) || (!q.ends && q.body && battle.seen)) {
      q.sails = null;
      return false;
    }
    return true;
  }
  // Somebody comes down from high up, at v metres a second: five metres is ten of them.
  lands(q, v) {
    const { battle } = this;
    if (q.mode === 'dead') return;
    q.health -= (v - 5.5) * (0.1 + 0.1 * battle.r());
    if (battle.r() < (v - 5) / 7) q.legs = 0;
    if (q.health <= 0) battle.ends(q);
  }
}
const wrap = a => a - 2 * PI * Math.round(a / (2 * PI));

// Two bodies of people who run at each other, and what is in the air before they meet. Belongs to battle.js, which has the rest of the rules; no drawing here.
//   Line      people who go forward together at a pace of their own, in some order, until they are among the others
//   clash     two who run into each other: how fast, how heavy, who stands behind them, who is braced
//   Volleys   arrows that really fly: from higher up they go further
//   Tale      looks on, changes nothing, and can say afterwards what happened in the first moments: who fell, where it gave way, who came out at the back
// Nothing here knows who will win. Speed, weight, courage, slope, breath and who stands behind whom are all there is.
import { GEAR, WEAR } from './crowd.js';
import { ACTS } from './acts.js';
import { flies, lays } from './flight.js';

const { hypot, sin, cos, min, max, abs, sqrt, atan, atan2, floor } = Math,
  clamp = (x, a, b) => max(a, min(b, x)),
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  G = 9.81;
// How a body of people stands. Gives [to the right, back] for each of n, the front first.
export const FORMS = {
  line: n => rows(n, Math.ceil(n / 2), 0.95, 1.3),
  deep: n => rows(n, max(3, Math.round(sqrt(n / 1.6))), 0.85, 1.15),
  loose: n => rows(n, Math.ceil(n / 3), 1.7, 1.9, 0.5),
  // the point first, every rank two wider
  wedge: n => {
    const l = [];
    for (let r = 0; l.length < n; r++) {
      const k = min(2 * r + 1, n - l.length);
      for (let i = 0; i < k; i++) l.push([(i - (k - 1) / 2) * 0.85, r * 1.1]);
    }
    return l;
  },
};
function rows(n, files, wide, back, off = 0) {
  return Array.from({ length: n }, (_, i) => {
    const r = floor(i / files),
      k = min(files, n - r * files);
    return [((i % files) - (k - 1) / 2 + off * (r % 2)) * wide, r * back];
  });
}
// What somebody weighs, 1 for most, with what they wear.
export const weighs = m =>
  (m.mass ??= 0.86 + 0.28 * ((m.hand * 7.13) % 1)) * (m.wear & WEAR.plates ? 1.2 : 1) * (m.wear & WEAR.tall ? 1.1 : m.wear & WEAR.shield ? 1.05 : 1); // prettier-ignore
// How fast somebody can run, metres a second. up: how steep it goes up the way they go.
export const runs = (m, up = 0) =>
  (4.4 + 1.1 * ((m.hand * 3.77) % 1)) * (m.wear & WEAR.plates ? 0.9 : 1) * (m.wear & WEAR.tall ? 0.86 : 1) * (0.6 + 0.4 * m.breath) * (m.leg > 0.2 ? 0.4 : 1) * clamp(1 - 1.7 * up, 0.45, 1.18); // prettier-ignore

export class Line {
  // pace: how fast they mean to go, metres a second; from: how many metres before the others they begin to run (until then they walk).
  // keeps: 0 to 1, how well they have learnt to stay beside each other.
  constructor(
    battle,
    men,
    { x, z, yaw, form = 'line', pace = 4.4, from = 30, keeps = 0.6, waits = false, stays = false },
  ) {
    // waits: held back until the others have met, then sent to where their own give way
    this.waits = waits;
    Object.assign(this, { battle, men, x, z, yaw, pace, from, keeps, stays, v: 0, met: 0 });
    // whoever is the best of them stands in front
    // in front go those with a shield, and the bravest and best of them
    if (stays) {
      // from where they stand now
      for (const m of men) {
        const X = m.x - x,
          Z = m.z - z;
        m.line = this;
        m.slot = [cos(yaw) * X - sin(yaw) * Z, sin(yaw) * X + cos(yaw) * Z];
      }
      return;
    }
    const fit = m => m.heart + m.skill + (m.wear & (WEAR.shield | WEAR.tall) ? 0.4 : 0),
      l = [...men].sort((a, b) => fit(b) - fit(a));
    FORMS[form](men.length).forEach(([a, b], i) => {
      const m = l[i];
      m.line = this;
      m.slot = [a, b];
      m.x = x + cos(yaw) * a + sin(yaw) * b;
      m.z = z - sin(yaw) * a + cos(yaw) * b;
      m.yaw = yaw;
    });
  }
  update(dt) {
    const l = this.men.filter(m => m.line === this && m.mode === 'fight');
    if (!l.length) return void (this.done = true);
    const foes = this.battle.men.filter(
      q => q.side !== l[0].side && q.mode === 'fight' && q.gear !== GEAR.bow,
    );
    if (this.waits) {
      const T = this.battle.tale;
      if (!(T?.at >= 0) || T.at === null || this.battle.t < T.at + 2.5) return;
      const b = T.buckled();
      if (b?.side === l[0].side && this.battle.t < T.at + 9) {
        const [X, Z] = T.place(b.at);
        this.yaw = atan2(this.x - X, this.z - Z);
      } else if (this.battle.t < T.at + 5) return;
      this.waits = false;
      this.from = 99;
    }
    let least = 1e9,
      fx = 0,
      fz = 0;
    for (const f of foes) {
      least = min(least, hypot(f.x - this.x, f.z - this.z));
      fx += f.x / foes.length;
      fz += f.z / foes.length;
    }
    // they turn towards them while they are still far off
    if (foes.length && least > 12) this.yaw += clamp(wrap(atan2(this.x - fx, this.z - fz) - this.yaw), -0.25 * dt, 0.25 * dt); // prettier-ignore
    const X = -sin(this.yaw),
      Z = -cos(this.yaw);
    // on foot nobody rides through and comes round again: when the line has got to where the others are, it is everybody for themselves
    if (this.stays && foes.length && (fx - this.x) * X + (fz - this.z) * Z < 1) {
      for (const m of l) m.line = null;
      return void (this.done = true);
    }
    const up = this.battle.steep(this.x, this.z, X, Z),
      all = l.map(m => runs(m, up)).sort((a, b) => a - b),
      // those who keep together go as fast as the slow ones, the others as fast as the quick ones
      can = all[floor(all.length * (0.75 - 0.65 * this.keeps))];
    this.running ||= least < this.from;
    const v = foes.length ? min(this.running ? this.pace : min(1.4, this.pace), can) : 0;
    this.v += (v - this.v) * (1 - Math.exp(-dt * 1.3));
    this.x += X * this.v * dt;
    this.z += Z * this.v * dt;
  }
  // Where m wants to go: [vx, vz, yaw].
  wants(m, foe, dt) {
    const [a, b] = m.slot,
      { yaw } = this,
      X = -sin(yaw),
      Z = -cos(yaw),
      dx = this.x + cos(yaw) * a + sin(yaw) * b - m.x,
      dz = this.z - sin(yaw) * a + cos(yaw) * b - m.z,
      ahead = dx * X + dz * Z,
      side = dx * cos(yaw) - dz * sin(yaw),
      most = runs(m, this.battle.steep(m.x, m.z, X, Z));
    // ahead with the others, or after them if they have fallen behind
    let v = clamp(this.v + ahead * (0.5 + this.keeps), 0, most);
    const d = foe ? hypot(foe.x - m.x, foe.z - m.z) : 99;
    // the last steps ask for courage: some slow down before the points
    if (d < 6) v *= clamp(0.45 + 0.75 * m.heart + 0.08 * (d - 2), 0.35, 1);
    const s = clamp(side * 1.4, -1.6, 1.6);
    if (v > 2) m.breath = max(0.05, m.breath - dt * 0.03 * (v / 4.5) ** 2 * (1 + 3 * max(0, this.battle.steep(m.x, m.z, X, Z)))); // prettier-ignore
    // nobody runs past them: whoever has nobody in front of them turns in
    if (d < 7 && (foe.x - m.x) * X + (foe.z - m.z) * Z < 0.55 * d) m.line = null;
    if (d < 1.7) {
      // among them: a moment longer it carries them on, then it is everybody for themselves
      m.among = (m.among ?? 0) + dt;
      if (m.among > 0.9 || hypot(m.vx, m.vz) < 0.9) m.line = null;
    }
    return [X * v + cos(yaw) * s, Z * v - sin(yaw) * s, d < 5 && foe ? yaw + clamp(wrap(atan2(m.x - foe.x, m.z - foe.z) - yaw), -0.7, 0.7) : yaw]; // prettier-ignore
  }
}
// Two of them have run into each other, or m into somebody who stands. dx, dz: the way from m to q; c: how fast they close. Gives how much each is thrown back, in metres a
// second: what the one loses the other has to take, and whoever has people at their back shares it with them.
export function clash(battle, m, q, dx, dz, c) {
  const hold = (a, s) => {
      let n = 0;
      for (const o of battle.about(a.x, a.z, 1.5)) {
        if (o === a || o.side !== a.side) continue;
        const x = (o.x - a.x) * s * dx + (o.z - a.z) * s * dz;
        if (x > 0.35 && x < 1.5 && abs((o.x - a.x) * dz - (o.z - a.z) * dx) < 0.55) n++;
      }
      // braced: standing still, and in the order they have learnt
      const still = 1 - min(1, hypot(a.vx, a.vz) / 2);
      return weighs(a) * (1 + 0.32 * min(3, n) + (a.post ? 0.45 : 0.15) * still);
    },
    A = hold(m, -1),
    B = hold(q, 1);
  return [(c * B) / (A + B), (c * A) / (A + B)];
}

// How far off somebody can hit with a bow that throws at v, when the mark is h metres higher up than they are.
export const range = (v, h) => (v * sqrt(max(0, v * v - 2 * G * h))) / G;
const HURL = ACTS.throws.flings; // seconds: when a throwing spear leaves the hand, and how long it all takes
const THROWS = 31; // metres a second: a hunting bow in an ordinary hand
export class Volleys {
  constructor(battle) {
    this.battle = battle;
    this.list = []; // in the air: { x, y, z, vx, vy, vz, side, by }
    this.fell = []; // and those that stand in the ground, for whoever draws them
    this.shot = [0, 0];
    this.hits = [0, 0];
    this.cast = [0, 0]; // throwing spears
  }
  // Somebody with a bow: how far they are with the next one, and at whom.
  aims(m, dt) {
    const { battle } = this,
      { r } = battle;
    const B = (m.bow ??= { up: 0, draw: 0, pitch: 0, nocked: false, t: 1 + 2 * r() });
    B.t -= dt;
    const foes = battle.men.filter(q => q.side !== m.side && q.mode === 'fight');
    if (!foes.length) return ((B.up = max(0, B.up - dt * 2)), (B.draw = 0), null);
    // into the thick of them, not at the one who is nearest
    if (!B.at || B.at.mode !== 'fight') B.at = foes[floor(r() * foes.length)];
    const q = B.at,
      d = hypot(q.x - m.x, q.z - m.z),
      h = battle.up(q.x, q.z) - battle.up(m.x, m.z),
      can = range(THROWS, h),
      face = atan2(m.x - q.x, m.z - q.z);
    if (d > can * 0.96) {
      B.at = null;
      B.up = max(0, B.up - dt * 2);
      return face;
    }
    B.up = min(1, B.up + dt * 2.2);
    B.nocked = B.t < 1.6;
    B.draw = B.t < 1.1 ? min(1, (1.1 - B.t) / 0.8) : 0;
    // where they will be: twice, for the way there takes as long as it takes
    let x = q.x,
      z = q.z,
      a = 0;
    for (let i = 0; i < 2; i++) {
      const D = hypot(x - m.x, z - m.z),
        k = THROWS ** 4 - G * (G * D * D + 2 * (h - 0.4) * THROWS * THROWS),
        // over the heads of those in front whenever there is anybody in front
        root = sqrt(max(0, k)) * (D > 22 ? 1 : -1);
      a = atan((THROWS * THROWS + root) / (G * max(1, D)));
      const t = D / (THROWS * cos(a));
      x = q.x + (q.vx ?? 0) * t;
      z = q.z + (q.vz ?? 0) * t;
    }
    B.pitch = a;
    if (B.t > 0) return atan2(m.x - x, m.z - z);
    B.t = 3.2 + 2.6 * r() * (1.4 - 0.6 * m.skill);
    B.at = null;
    // nobody who has their wits about them shoots at a heap of people half of whom are their own
    if (battle.about(x, z, 3).some(o => o.side === m.side) && r() < 0.5 + m.skill) return face;
    const err = 0.018 + 0.05 * (1 - m.skill),
      to = { x, y: battle.up(x, z) + 1.1, z },
      from = { x: m.x, y: battle.up(m.x, m.z) + 1.5, z: m.z },
      // they feel the wind where they stand; how hard it blows up there they can only guess
      wind = (battle.air?.at(m.x, m.z) ?? [0, 0]).map(w => w * (0.6 + 0.8 * m.skill)),
      how = lays(from, to, THROWS, { high: hypot(x - m.x, z - m.z) > 22, wind }),
      yaw = how.yaw + (r() + r() - 1) * err * 1.6,
      p = how.pitch + (r() + r() - 1) * err,
      v = THROWS * (1 + (r() + r() - 1) * (0.02 + 0.05 * (1 - m.skill)));
    this.list.push({ x: m.x - sin(yaw) * 0.4, y: battle.up(m.x, m.z) + 1.5, z: m.z - cos(yaw) * 0.4, vx: -sin(yaw) * cos(p) * v, vy: sin(p) * v, vz: -cos(yaw) * cos(p) * v, side: m.side, by: m, t: 0 }); // prettier-ignore
    this.shot[m.side]++;
    return face;
  }
  // Somebody with a throwing spear in the hand: drawn back when the others are near enough, thrown over or past whoever stands in front, and then the blade comes out.
  hurls(m, dt) {
    const { battle } = this,
      { r } = battle;
    if (m.hurl) {
      m.hurl.t += dt;
      if (m.hurl.t > HURL.lets && !m.hurl.gone) this.#lets(m);
      if (m.hurl.t < HURL.long) return;
      m.hurl = null;
      if (!m.darts) m.gear = m.own;
      return;
    }
    if (m.mode !== 'fight' || m.flat > 0 || m.gear !== GEAR.spear) return void (m.darts = 0);
    m.cast = (m.cast ?? 0.5 * r()) - dt;
    if (m.stun > 0 || m.lands > 0 || m.cast > 0) return;
    m.cast = 0.15 + 0.15 * r();
    const q = this.#target(m);
    if (!q) return;
    if (q.d < 3.2) {
      // too close by now: it is let fall, and they draw
      this.fell.push({ kind: 'dart', x: m.x, y: battle.up(m.x, m.z), z: m.z, yaw: m.yaw + r(), flat: true });
      Object.assign(m, { darts: 0, gear: m.own });
      return;
    }
    if (q.d < 12 + 7 * m.hand) m.hurl = { t: 0, at: q.o };
  }
  #target(m) {
    let best = null,
      least = 20;
    for (const o of this.battle.men) {
      if (o.side === m.side || o.mode !== 'fight') continue;
      const d = hypot(o.x - m.x, o.z - m.z);
      if (d < least && abs(wrap(atan2(m.x - o.x, m.z - o.z) - m.yaw)) < 0.7) ((least = d), (best = o));
    }
    return best && { o: best, d: least };
  }
  #lets(m) {
    const { battle } = this,
      { r } = battle,
      { at: q } = m.hurl,
      most = 16.5 + 2 * m.skill,
      from = battle.up(m.x, m.z) + 1.75;
    m.hurl.gone = true;
    m.darts--;
    m.cast = 1 + r();
    let { x, z } = q,
      a = 0,
      v = most,
      face = m.yaw;
    for (let i = 0; i < 2; i++) {
      const d = hypot(x - m.x, z - m.z),
        h = battle.up(x, z) + 1.15 - from,
        k = most ** 4 - G * (G * d * d + 2 * h * most * most),
        // over the heads of their own
        high = battle.about(m.x - sin(face) * 1.6, m.z - cos(face) * 1.6, 0.8).some(o => o.side === m.side && o !== m); // prettier-ignore
      a = max(atan((most * most - sqrt(max(0, k))) / (G * max(1, d))), high ? 0.24 : -1);
      v = min(most, d * sqrt(G / (2 * cos(a) ** 2 * max(0.1, d * Math.tan(a) - h))));
      const t = d / (v * cos(a));
      x = q.x + (q.vx ?? 0) * t;
      z = q.z + (q.vz ?? 0) * t;
      face = atan2(m.x - x, m.z - z);
    }
    const err = 0.12 + 0.1 * (1 - m.skill), // at a run, over the others: hardly half of them meet anybody
      yaw = face + (r() + r() - 1) * err,
      p = a + (r() + r() - 1) * err;
    this.list.push({ kind: 'dart', x: m.x - sin(yaw) * 0.5, y: from, z: m.z - cos(yaw) * 0.5, vx: -sin(yaw) * cos(p) * v + (m.vx ?? 0) * 0.5, vy: sin(p) * v, vz: -cos(yaw) * cos(p) * v + (m.vz ?? 0) * 0.5, side: m.side, by: m, t: 0 }); // prettier-ignore
    this.cast[m.side]++;
  }
  update(dt) {
    const { battle } = this;
    this.list = this.list.filter(o => {
      const n = 3,
        h = dt / n;
      let up = 2;
      for (let i = 0; i < n; i++) {
        flies(o, h, battle.air, up);
        o.t += h;
        const y = (up = o.y - battle.up(o.x, o.z));
        if (y <= 0) {
          this.fell.push(o);
          if (this.fell.length > 260) this.fell.shift();
          return false;
        }
        if (y > 1.95 || o.t < 0.15) continue;
        for (const q of battle.about(o.x, o.z, 0.5)) {
          if (o.kind && q.side === o.side && o.t < 0.35) continue; // past the ears of those in front
          if (hypot(q.x - o.x, q.z - o.z) > 0.32 || (q.flat > 0 && y > 0.4)) continue;
          this.#into(q, o, y);
          return false;
        }
      }
      return true;
    });
  }
  #into(q, o, y) {
    const { battle } = this,
      { r } = battle,
      v = hypot(o.vx, o.vy, o.vz),
      l = hypot(o.vx, o.vz) || 1,
      hit = { side: r() < 0.5 ? -1 : 1, square: 1, dx: o.vx / v, dy: o.vy / v, dz: o.vz / v, fx: o.vx / l, fz: o.vz / l, x: o.x, y: o.y, z: o.z }, // prettier-ignore
      from = abs(wrap(atan2(o.vx, o.vz) - q.yaw)), // 0: right into their face
      tall = q.wear & WEAR.tall;
    // whoever has a shield and sees them come gets it up, sooner when they stand than when they run; a spear is seen from the moment it is drawn back
    if (battle.boarded(q) && !(q.stun > 0) && from < 1.2 && r() < (tall ? 0.9 : 0.62) * (hypot(q.vx, q.vz) > 2.5 && o.kind !== 'dart' ? 0.6 : 1) * (o.kind === 'dart' ? 1.25 : 1)) hit.part = 'shield'; // prettier-ignore
    else hit.part = y > 1.62 ? 'head' : y > 1.5 ? 'neck' : y > 1.1 ? (r() < 0.3 ? 'arm' : 'chest') : y > 0.85 ? 'belly' : 'leg'; // prettier-ignore
    if (hit.part !== 'shield') this.hits[o.side]++;
    battle.shotAt(q, hit, o);
  }
}

// ---- looking on
const FIRST = 3; // seconds that count as the moment they met
export class Tale {
  constructor(battle, { x, z, yaw }) {
    Object.assign(this, { battle, x, z, yaw, at: null, through: new Set() });
    this.first = { down: [0, 0], dead: [0, 0], thrown: 0, limbs: 0 };
    this.before = [0, 0];
  }
  // How far along the way of the first side somebody is, and how far to its right.
  #on(m) {
    const x = m.x - this.x,
      z = m.z - this.z;
    return [-x * sin(this.yaw) - z * cos(this.yaw), x * cos(this.yaw) - z * sin(this.yaw)];
  }
  // A place on the front, so far to the right of the middle.
  place(right) {
    return [this.x + cos(this.yaw) * right, this.z - sin(this.yaw) * right];
  }
  // Where the two stand against each other now, for every five metres of the front: [how far to the right, how far forward it is].
  front() {
    const bins = new Map();
    for (const m of this.battle.men) {
      if (m.mode !== 'fight' || m.gear === GEAR.bow) continue;
      const [a, b] = this.#on(m),
        k = Math.round(b / 5),
        o = bins.get(k) ?? bins.set(k, [[], []]).get(k);
      o[m.side].push(a);
    }
    const l = [];
    for (const [k, [p, q]] of bins) {
      if (p.length < 2 || q.length < 2) continue;
      p.sort((a, b) => b - a);
      q.sort((a, b) => a - b);
      l.push([k * 5, (p[1] + q[1]) / 2]);
    }
    return l.sort((a, b) => a[0] - b[0]);
  }
  met() {
    if (this.at !== null) return;
    this.at = this.battle.t;
    this.began = this.front();
    this.before = [0, 1].map(s => this.battle.men.filter(m => m.side === s && (m.mode === 'hurt' || m.mode === 'dead')).length); // prettier-ignore
  }
  // Somebody has been knocked off their feet, or has lost an arm, a leg or their head.
  thrown() {
    if (this.at !== null && this.battle.t - this.at < FIRST) this.first.thrown++;
  }
  maimed() {
    if (this.at !== null && this.battle.t - this.at < FIRST) this.first.limbs++;
  }
  update() {
    if (this.at === null) return;
    const t = this.battle.t - this.at,
      { men } = this.battle;
    if (t < FIRST) this.last = this.front();
    if (t >= FIRST && !this.told) {
      this.told = true;
      for (const m of men) {
        if (m.mode === 'hurt' || m.mode === 'dead') this.first.down[m.side]++;
        if (m.mode === 'dead') this.first.dead[m.side]++;
      }
      for (const s of [0, 1]) this.first.down[s] -= this.before[s];
    }
    if (t < 9 && (this.n = (this.n ?? 0) + 1) % 10 === 0) {
      // whoever stands behind the last of the others has come through
      const back = [0, 1].map(s => {
        const l = men.filter(m => m.side === s && m.mode === 'fight' && m.gear !== GEAR.bow).map(m => this.#on(m)[0]).sort((a, b) => a - b); // prettier-ignore
        return l.length < 6 ? null : s ? l[floor(l.length * 0.85)] : l[floor(l.length * 0.15)];
      });
      for (const m of men) {
        if (m.mode !== 'fight' || back[1 - m.side] === null || m.gear === GEAR.bow) continue;
        const [a] = this.#on(m);
        if (m.side ? a < back[0] - 1.5 : a > back[1] + 1.5) this.through.add(m);
      }
    }
  }
  // Where it has given way the most since they met: { side: who had to give ground there, at: how far to the right, by: how many metres }.
  buckled() {
    if (!this.began?.length) return null;
    const mid = l => l.reduce((s, q) => s + q[1], 0) / l.length,
      now = this.last ?? this.front();
    if (!now.length) return null;
    let best = null;
    for (const [at, a] of now) {
      const was = this.began.find(q => q[0] === at)?.[1] ?? mid(this.began),
        by = a - was;
      if (!best || abs(by) > best.by) best = { side: by > 0 ? 1 : 0, at, by: abs(by) };
    }
    return best;
  }
}
export { THROWS };

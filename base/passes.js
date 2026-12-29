// Somebody who has fallen before a wall, or in it, is got back through the rows by those who stand there. When the enemy is far enough off, whoever of the front row has them at his feet
// leans out, takes hold with one hand and pulls them past himself without leaving his place; the one behind him does the same, and the next, until they lie clear behind the
// wall, where those who fetch the wounded get at them (respite.js). As long as the walls are at each other nobody does it: whoever leans forward then has his head under the
// swords. Once in a great while somebody very bold does it all the same, and mostly it ends badly (Reuben, 29 December 2026).
// Rules only, for battle.js. How it looks where they have bodies is rescues.js, which then says how far the one on the ground has really come.
//   passes.update(dt)          every step
//   m.pulls                    { q, how far into it: t, u: 0 the hand is out at them, 1 it has them behind him, yaw, rash }, for whoever pulls just now; nobody strikes or wards in it
//   passes.of                  whom they have in hand: Map q → { m or null, side, rows: how many hands they have gone through, shown }
import { hash } from './random.js';

const { hypot, sin, cos, min, max, abs, atan2, floor } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  SAFE = 3, // metres to the nearest enemy, for whoever leans out before the front
  CLOSE = 1.9, // the same for those behind him
  BENDS = 0.55, // seconds until he has hold
  PULL = 0.62, // and to get them past himself
  ON = 0.95; // metres a pull is worth
export class Passes {
  constructor(battle, relief) {
    Object.assign(this, { battle, relief, of: new Map(), look: 0 });
    this.began = this.through = this.broken = this.rash = this.paid = 0;
  }
  update(dt) {
    for (const [q, P] of this.of) this.#goes(q, P, dt);
    if ((this.look -= dt) > 0) return;
    this.look = 0.4;
    if (this.battle.over === null) for (const w of this.battle.walls) if (w.slots.length) this.#looks(w);
  }
  // Whether somebody has a hand free for it.
  #free(m) {
    return m.mode === 'fight' && m.post && !m.pulls && !m.steps && !m.tug && !m.gives && !m.kneel && !(m.flat > 0) && !(m.stun > 0) && !(m.lands > 0) && !m.takes; // prettier-ignore
  }
  #at(w, o) {
    const c = cos(w.yaw),
      s = sin(w.yaw);
    return [c * (o.x - w.x) - s * (o.z - w.z), s * (o.x - w.x) + c * (o.z - w.z)];
  }
  // Those who lie at somebody's feet.
  #looks(w) {
    const { battle, relief } = this,
      { side } = w.slots[0].m;
    for (const q of battle.men) {
      if (q.side !== side || q.mode !== 'hurt' || q.led || q.safe || q.rolls || q.ends || q.t < 2 || this.of.has(q)) continue; // prettier-ignore
      const [, v] = this.#at(w, q);
      if (v < -1.7) continue;
      const p = this.#next(w, q, v - 0.5);
      if (!p) continue;
      const e = min(relief.enemy(q, side), relief.enemy(p.m, side) - 0.3),
        front = !p.row;
      let rash = false;
      if (e < (front ? SAFE : CLOSE)) {
        // the very bold, or the stupid
        if (!front || p.m.brave < 0.8 || e < 0.9 || battle.r() > 0.004) continue;
        rash = true;
        this.rash++;
      }
      this.began++;
      this.of.set(q, { side, w, rows: 0, m: null, rest: 0 });
      this.#takes(q, this.of.get(q), p.m, rash);
      break; // one at a time in a wall that has just drawn breath
    }
  }
  // Whoever stands nearest behind that place, with the one who lies there before him.
  #next(w, q, v) {
    const [u] = this.#at(w, q);
    let best = null,
      least = 1.75;
    for (const p of w.slots) {
      const [a, b] = this.#at(w, p.m);
      if (b < v + 0.35 || !this.#free(p.m)) continue;
      const d = hypot(1.3 * (a - u), b - v - 0.5);
      if (d < least) ((least = d), (best = p));
    }
    return best;
  }
  #takes(q, P, m, rash = false) {
    const { w } = P,
      [u] = this.#at(w, q),
      [a] = this.#at(w, m),
      // past him on the side they lie nearer to, between him and the next
      side = abs(u - a) > 0.08 ? Math.sign(u - a) : hash(floor(m.hand * 65000), 3, 2721) < 0.5 ? -1 : 1;
    P.m = m;
    P.rows++;
    q.led = m;
    q.crawl = 0;
    m.blow = m.ward = m.foe = null;
    m.lands = 0;
    m.pulls = { q, t: 0, u: 0, side, rash, yaw: w.yaw, from: [q.x, q.z], quick: 0.85 + 0.35 * ((m.hand * 7.7) % 1), look: null }; // prettier-ignore
  }
  #lets(P) {
    if (P.m) P.m.pulls = null;
    P.m = null;
  }
  #ends(q, P) {
    this.#lets(P);
    if (q.led?.mode !== undefined && !q.led.takes) q.led = null;
    this.of.delete(q);
  }
  #goes(q, P, dt) {
    const { relief } = this,
      { m, w } = P;
    if (q.mode !== 'hurt' || !w.slots.length) return this.#ends(q, P);
    if (!m) {
      // between two pairs of hands
      if ((P.rest -= dt) > 0) return;
      const [u, v] = this.#at(w, q),
        // whether anybody still stands behind them there: a row has holes in it by now
        clear = !w.slots.some(p => {
          const [a, b] = this.#at(w, p.m);
          return b > v - 0.2 && abs(a - u) < 0.75;
        }),
        next = !clear && this.#next(w, q, v - 0.35);
      if (next && relief.enemy(q, P.side) > CLOSE) return this.#takes(q, P, next.m);
      if (!clear && (P.waits = (P.waits ?? 0) + 1) < 9) return void (P.rest = 0.4);
      if (clear) this.through++;
      return this.#ends(q, P);
    }
    const G = m.pulls,
      near = relief.enemy(m, P.side);
    // struck, thrown down, or somebody is upon them: he lets go at once and has his shield up again
    if (
      m.mode !== 'fight' ||
      m.stun > 0 ||
      m.flat > 0 ||
      m.stung > 0 ||
      !m.post ||
      (near < (P.rows > 1 ? 1.6 : 2.1) && !G.rash)
    ) {
      if (G?.rash && (m.mode !== 'fight' || m.stung > 0 || m.stun > 0)) this.paid++;
      this.broken++;
      return this.#ends(q, P);
    }
    // somebody who lies on their face is turned over first, and that takes a moment
    if (P.shown && !P.ready) {
      if ((G.t += dt) > 3.5) this.#ends(q, P);
      return;
    }
    G.t += P.shown ? 0 : dt;
    if (!P.shown && G.t < BENDS) return;
    G.u = min(1, G.u + (dt * G.quick) / PULL);
    if (!P.shown) {
      if (this.battle.head(q) < 0 && !q.rolls) q.lies = 'back';
      const k = (dt * G.quick) / PULL,
        [u] = this.#at(w, q),
        [a] = this.#at(w, m),
        over = max(-0.5, min(0.5, a + 0.39 * G.side - u)) * min(1, 2 * k);
      q.x += sin(w.yaw) * ON * k + cos(w.yaw) * over;
      q.z += cos(w.yaw) * ON * k - sin(w.yaw) * over;
      const to = w.yaw;
      q.yaw += atan2(sin(to - q.yaw), cos(to - q.yaw)) * min(1, 1.5 * k);
    }
    if (G.u < 1) return;
    if ((G.hold = (G.hold ?? 0) + dt) < 0.18) return;
    this.#lets(P);
    P.rest = this.battle.between(0.1, 0.45);
  }
}

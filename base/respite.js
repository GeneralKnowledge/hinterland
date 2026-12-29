// What a long fight between two walls is made of, besides blows. Both press until their arms are heavy; then they draw apart a few steps, without anybody having
// said so, and stand and breathe. In that pause a drilled wall lets its next row through to the front. And behind each side a few without a shield wait for
// somebody to lie there with no enemy over them any more: they run in, take hold of them and drag them out. They stay behind their own front row: whoever lies
// before it, between the two walls, lies there until those of the front row can pull them in (passes.js), or the wall has gone on over them, or it is over (Reuben, 29 December 2026). Belongs to battle.js; no drawing here.
//   relief.update(dt)          every step
//   aids(battle, side, men)    those who wait behind: people of battle.add() with { aid: true }
//   grind(battle, how)         two walls against each other, each with a few behind it
import { GEAR, WEAR } from './crowd.js';
import { swap } from './relief.js';
import { Passes } from './passes.js';

const { hypot, min, max, sin, cos, atan2, abs } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  mean = l => (l.length ? l.reduce((s, v) => s + v, 0) / l.length : 1),
  TOUCH = 2.7, // that near two walls are at each other
  CLEAR = 2.6, // nobody goes for somebody who has an enemy nearer than that
  WEARS = 150, // seconds
  HOME = 10; // metres behind their own, where they are taken
export class Relief {
  constructor(battle) {
    this.battle = battle;
    this.pairs = new Map(); // wall: { with, phase: 'press' | 'apart' | 'rest', t, until }
    this.look = 0;
    this.passes = new Passes(battle, this); // those of the rows who hand the fallen back
    this.saved = [0, 0];
    this.pauses = this.relieved = 0;
  }
  update(dt) {
    const { battle } = this;
    if (battle.walls.length > 1) this.#walls(dt);
    if (battle.aids) this.passes.update(dt); // otherwise there is nobody to carry them on
    if (!battle.aids) return;
    if ((this.look -= dt) < 0) {
      this.look = 0.5;
      for (const side of [0, 1]) this.#waits(side);
      if (battle.over === null) for (const m of battle.men) if (m.aid && m.mode === 'fight') this.#goes(m);
    }
  }
  // ---- two walls
  #walls(dt) {
    const { battle } = this;
    for (const w of battle.walls) {
      this.#passes(w, dt);
      if (!w.slots.length || w.ring || !w.goes) {
        this.#free(w);
        continue;
      }
      const P = this.pairs.get(w);
      if (!P) {
        const side = w.slots[0].m.side,
          o = battle.walls.find(o => o.slots[0] && o.slots[0].m.side !== side && !o.ring && !this.pairs.has(o) && D(o, w) < TOUCH); // prettier-ignore
        if (o) {
          const q = { a: w, b: o, phase: 'press', t: 0, until: battle.between(18, 34) };
          this.pairs.set(w, q);
          this.pairs.set(o, q);
        }
        continue;
      }
      if (P.a === w) this.#pair(P, dt);
    }
  }
  #free(w) {
    const P = this.pairs.get(w);
    if (!P) return;
    for (const o of [P.a, P.b]) {
      o.draws = undefined;
      o.rests = false;
      this.pairs.delete(o);
    }
  }
  #pair(P, dt) {
    const { battle } = this,
      { a, b } = P,
      front = w => mean(w.slots.filter(p => !p.row).map(p => p.m.breath)),
      gap = D(a, b);
    if (!b.slots.length || b.ring) return this.#free(a);
    P.t += dt;
    // nobody bears this for ever: after a few minutes it wears on everybody, and most on the side that has lost more
    if ((P.long = (P.long ?? 0) + dt) > WEARS) {
      const [A, B] = [a, b].map(
        w => battle.fallen[w.slots[0].m.side] / max(1, battle.began[w.slots[0].m.side]),
      );
      for (const [w, k] of [
        [a, A < B ? 0.6 : 1],
        [b, B < A ? 0.6 : 1],
      ])
        // prettier-ignore
        for (const { m } of w.slots) {
          m.brave = max(0, m.brave - 0.0022 * k * (1.3 - 0.6 * m.hand) * dt);
          m.heart = min(m.heart, m.brave + 0.15);
        }
    }
    if (P.phase === 'press') {
      // whoever waited goes too
      if (P.late > 0 && (P.late -= dt) <= 0) a.draws = b.draws = undefined;
      // holding a shield up against somebody else's is work, also when nobody strikes
      for (const w of [a, b])
        if (gap < TOUCH + 0.6)
          for (const p of w.slots) if (!p.row && p.m.near !== undefined) p.m.breath = max(0, p.m.breath - 0.062 * dt); // prettier-ignore
      if (gap > 7) return this.#free(a);
      const A = front(a),
        B = front(b);
      // both have to have had enough: whoever still has breath goes after them
      if ((max(A, B) < 0.62 && P.t > 9) || (P.t > P.until && abs(A - B) < 0.3)) {
        P.phase = 'apart';
        P.t = 0;
        P.wide = battle.between(4.4, 6.2);
        for (const w of [a, b]) w.draws = -battle.between(0.45, 0.7);
        this.pauses++;
      }
    } else if (P.phase === 'apart') {
      if (gap < P.wide && P.t < 7) return;
      P.phase = 'rest';
      P.t = 0;
      P.until = battle.between(6, 13);
      for (const w of [a, b]) {
        w.draws = 0;
        w.rests = true;
        this.#rows(w);
      }
    } else {
      for (const w of [a, b]) this.#through(w, dt);
      // the braver of them goes first, and the others meet them
      if (P.t < P.until || min(front(a), front(b)) < 0.55) if (P.t < 20) return;
      P.phase = 'press';
      P.t = 0;
      P.until = battle.between(18, 34);
      const A = mean(a.up.map(m => m.heart)),
        B = mean(b.up.map(m => m.heart));
      for (const w of [a, b]) {
        w.rests = false;
        w.swaps = null;
        w.draws = undefined;
      }
      (A > B ? b : a).draws = 0;
      P.late = battle.between(1, 3);
    }
  }
  // The next row to the front, one file after another, from wherever it begins.
  #rows(w) {
    const { battle } = this,
      front = w.slots.filter(p => !p.row),
      from = battle.between(-4, 4);
    w.swaps = front
      .map(p => ({ p, t: battle.between(0.6, 1.4) + 0.22 * abs(p.off[0] - from) }))
      .filter(({ p }) => p.m.breath < 0.85);
  }
  // Past each other: he who goes back keeps behind his shield, the fresh one comes by on the other side (relief.js says how). Whatever happens to either ends it.
  #passes(w, dt) {
    if (!w.passing?.length) return;
    w.passing = w.passing.filter(s => {
      const { back, up } = s,
        ok = m =>
          m.mode === 'fight' &&
          m.post &&
          !m.pulls &&
          !m.tug &&
          !(m.flat > 0) &&
          !(m.stun > 0) &&
          m.wall === w;
      if (ok(back) && ok(up)) {
        s.t += dt;
        // from the places as they are now: the one who goes back stood where the other's post is
        const at = (m, p) => ({ x: p.post.x, z: p.post.z, yaw: p.post.yaw, id: Math.floor(m.hand * 65000), board: m.wear & (WEAR.shield | WEAR.tall) }), // prettier-ignore
          go = swap(s.t, at(back, up), at(up, back));
        if (!go.done && D(back, go.front) < 1.2 && D(up, go.rear) < 1.2) {
          back.steps = go.front;
          up.steps = go.rear;
          return true;
        }
      }
      back.steps = up.steps = null;
      return false;
    });
  }
  #through(w, dt) {
    if (!w.swaps) return;
    for (const s of w.swaps) {
      if ((s.t -= dt) > 0 || s.done) continue;
      s.done = true;
      const { p } = s,
        q = w.slots.filter(q => q.row === 1 && q.m.mode === 'fight' && !q.m.pulls && q.m.breath > p.m.breath && D(q, p) < 1.6).sort((a, b) => D(a, p) - D(b, p))[0]; // prettier-ignore
      if (!q || p.m.mode !== 'fight' || p.m.pulls) continue;
      [p.m, q.m] = [q.m, p.m];
      p.m.post = p;
      q.m.post = q;
      (w.passing ??= []).push({ t: 0, back: q.m, up: p.m });
      this.relieved++;
    }
    w.swaps = w.swaps.filter(s => !s.done);
  }
  // ---- those behind
  // Where they wait: behind the middle of their own, spread out, nearer or further as each of them likes.
  #waits(side) {
    const { battle } = this,
      us = battle.men.filter(m => m.side === side && m.mode === 'fight' && !m.aid),
      them = battle.men.filter(m => m.side !== side && m.mode === 'fight' && !m.aid);
    if (!us.length || !them.length) return;
    const x = mean(us.map(m => m.x)),
      z = mean(us.map(m => m.z)),
      a = atan2(x - mean(them.map(m => m.x)), z - mean(them.map(m => m.z))),
      l = battle.men.filter(m => m.side === side && m.aid);
    (this.back ??= [])[side] = { x: x + sin(a) * HOME, z: z + cos(a) * HOME, yaw: a };
    l.forEach((m, i) => {
      const at = (i - (l.length - 1) / 2) * 2.6 + 1.4 * (m.hand - 0.5),
        far = 5.5 + 3.5 * ((m.hand * 5.7) % 1);
      m.spot = { x: x + sin(a) * far + cos(a) * at, z: z + cos(a) * far - sin(a) * at, yaw: a };
    });
  }
  // Whether somebody lies under the feet of a wall: nobody gets at them there.
  under(q) {
    return this.battle.walls.some(w => {
      if (!w.slots.length) return false;
      const { wide, deep, at } = this.#block(w),
        [u, v] = at(q.x, q.z);
      // in a row with holes in it there is room round them
      return abs(u) < wide - 0.6 && v > -0.3 && v < deep - 0.3 && w.slots.some(p => D(p.m, q) < 1);
    });
  }
  // A wall as the ground it stands on, a little larger. at: from the world to it, across and back; from: the other way.
  #block(w) {
    const c = cos(w.yaw),
      s = sin(w.yaw);
    let wide = 0,
      deep = 0;
    for (const { off } of w.slots) ((wide = max(wide, abs(off[0]))), (deep = max(deep, off[1])));
    return {
      wide: wide + 0.95,
      deep: deep + 0.8,
      at: (x, z) => [c * (x - w.x) - s * (z - w.z), s * (x - w.x) + c * (z - w.z)],
      from: (u, v) => ({ x: w.x + c * u + s * v, z: w.z - s * u + c * v }),
    };
  }
  // The way from one place to another for somebody of that side, round the end of their own wall and never through it: where to go to next.
  round(side, x, z, to) {
    for (const w of this.battle.walls) {
      if (!w.slots.length || w.slots[0].m.side !== side) continue;
      const { wide, deep, at, from } = this.#block(w),
        [u, v] = at(x, z),
        [U, V] = at(to.x, to.z),
        front = -0.8;
      if ((v < front && V < front) || (v > deep && V > deep) || (u > wide && U > wide) || (u < -wide && U < -wide)) continue; // prettier-ignore
      // inside it already: straight on
      if (abs(u) < wide - 0.3 && v > front + 0.3 && v < deep - 0.3) continue;
      const cross = V === v ? u : u + ((U - u) * ((v < front ? front : deep) - v)) / (V - v);
      if (abs(cross) > wide && abs(u) > wide - 0.3) continue;
      const end = (abs(u) > 0.4 ? Math.sign(u) : Math.sign(U) || 1) * (wide + 0.6);
      // first along it to its end, then past that
      return abs(u) < wide - 0.05 ? from(end, v < front ? min(v, front - 0.1) : max(v, deep + 0.1)) : from(end, V < v ? front - 0.2 : deep + 0.2); // prettier-ignore
    }
    return to;
  }
  // How far behind the front of their own a place is, in metres; less than 0 is before it, where only those with a shield and a place in the row have any business.
  behind(q, side) {
    const b = this.back?.[side];
    if (!b) return -9;
    const [s, c] = [sin(b.yaw), cos(b.yaw)],
      deep = o => o.x * s + o.z * c,
      across = o => abs((o.x - q.x) * c - (o.z - q.z) * s),
      near = this.battle.men
        .filter(m => m.side === side && m.mode === 'fight' && !m.aid)
        .sort((a, b) => across(a) - across(b))
        .slice(0, 5)
        .map(deep)
        .sort((a, b) => a - b);
    // somebody who stands out there by themselves is not a front
    return near.length ? deep(q) - near[min(1, near.length - 1)] : -9;
  }
  enemy(q, side) {
    let least = 99;
    for (const m of this.battle.men) if (m.side !== side && m.mode === 'fight' && !m.aid) least = min(least, D(m, q)); // prettier-ignore
    return least;
  }
  #goes(m) {
    const { battle } = this;
    if (m.takes) {
      // somebody is upon them, or their own have gone back past them: they let go and run
      if (this.enemy(m, m.side) > 1.7 && this.behind(m, m.side) > -0.6) return;
      this.fled = (this.fled ?? 0) + 1;
      const { q } = m.takes;
      q.led = null;
      q.up = false;
      m.takes = null;
      m.waits = battle.between(3, 7);
      return;
    }
    if (m.helps) {
      const T = m.helps;
      if (T.q.led?.takes === T && this.enemy(m, m.side) > 1.7 && this.behind(m, m.side) > -0.6) return;
      if (T.with === m) T.with = null;
      m.helps = null;
      m.waits = battle.between(2, 5);
      return;
    }
    if ((m.waits = (m.waits ?? 0) - 0.5) > 0) return;
    let best = null,
      least = 30;
    for (const q of battle.men) {
      if (q.side !== m.side || q.mode !== 'hurt' || q.led || q.safe) continue;
      const back = this.back?.[m.side];
      if (back && D(q, back) < 4) continue;
      const d = D(q, m);
      if (d < least && this.enemy(q, m.side) > CLEAR && this.behind(q, m.side) > 0.4 && !this.under(q))
        ((least = d), (best = q));
    }
    // it takes some of them a moment to dare
    if (!best || battle.r() > 0.35 + 0.5 * m.brave) return;
    this.went = (this.went ?? 0) + 1;
    battle.takes(m, best);
    // each to a place of their own, so that they do not lie in a heap
    const b = this.back[m.side],
      off = battle.between(-5, 5);
    m.takes.to = { x: b.x + cos(b.yaw) * off + sin(b.yaw) * battle.between(-1, 2), z: b.z - sin(b.yaw) * off + cos(b.yaw) * battle.between(-1, 2) }; // prettier-ignore
    m.takes.runs = 3 + 1.2 * m.hand;
    if (m.takes.what !== 'drags') return;
    // whoever stands nearest and dares goes with them; best if one of the two has a shield
    let mate = null,
      far = 9;
    for (const k of battle.men) {
      if (!k.aid || k === m || k.side !== m.side || k.mode !== 'fight' || k.takes || k.helps || k.waits > 0)
        continue;
      const d = D(k, m) + (!(k.wear > 0) === !(m.wear > 0) ? 3 : 0);
      if (d < far) ((far = d), (mate = k));
    }
    if (!mate || battle.r() > 0.35 + 0.5 * mate.brave) return;
    mate.helps = m.takes;
    m.takes.with = mate;
  }
  // Where somebody who waits wants to be: [vx, vz, yaw].
  wants(m) {
    if (m.helps) {
      if (m.helps.looks || m.helps.shown) return [0, 0, m.yaw];
      const { q } = m.helps,
        to = this.round(m.side, m.x, m.z, q),
        x = to.x - m.x,
        z = to.z - m.z,
        d = hypot(x, z) || 1,
        v = D(q, m) > 1.3 ? 3.1 : 0;
      return [(x / d) * v, (z / d) * v, atan2(-x, -z)];
    }
    const s = m.spot;
    if (!s) return [0, 0, m.yaw];
    const x = s.x - m.x,
      z = s.z - m.z,
      d = hypot(x, z),
      v = d < 0.5 ? 0 : min(3.6, d * 1.2);
    return [(x / (d || 1)) * v, (z / (d || 1)) * v, d > 1.5 ? atan2(-x, -z) : s.yaw + 0.5 * sin(this.battle.t * 0.4 + m.hand * 9)]; // prettier-ignore
  }
}
export function aids(battle, n, side, { x, z, who, home }) {
  battle.aids = true;
  return Array.from({ length: n }, (_, i) =>
    battle.add({
      gear: GEAR.none,
      wear: i % 2 ? 0 : WEAR.shield, // to hold over whoever they fetch
      heart: 0.45 + 0.5 * battle.r(),
      skill: 0.1,
      health: 0.9,
      ...who(side, i),
      side,
      aid: true,
      x: x + (i - n / 2) * 2.4,
      z,
      yaw: side ? Math.PI : 0,
      home,
    }),
  );
}
// n on each side, in three rows, equally good; whatever makes one of them win is what happens to them.
export function grind(battle, { x, z, n = 30, apart = 16, helpers = 4, who }) {
  for (const side of [0, 1]) {
    const s = side ? -1 : 1,
      men = Array.from({ length: n }, (_, i) =>
        battle.add({
          gear: battle.r() < 0.6 ? GEAR.spear : GEAR.sword,
          wear: WEAR.tall + WEAR.helmet + (battle.r() < 0.35 ? WEAR.plates : 0),
          heart: 0.75 + 0.3 * battle.r(),
          skill: 0.45 + 0.35 * battle.r(),
          health: 1 + 0.2 * battle.r(),
          ...who(side, i),
          side,
          x: x + ((i % 10) - 4.5) * 0.8,
          z: z + s * (apart / 2 + Math.floor(i / 10) * 1.1),
          yaw: side ? Math.PI : 0,
          chief: i === 4,
          home: [x, z + s * 60],
        }),
      );
    battle.wall(men, { x, z: z + (s * apart) / 2, yaw: side ? Math.PI : 0, ranks: 3 });
    aids(battle, helpers, side, { x, z: z + s * (apart / 2 + 8), who: (sd, i) => who(sd, n + i), home: [x, z + s * 60] }); // prettier-ignore
  }
}

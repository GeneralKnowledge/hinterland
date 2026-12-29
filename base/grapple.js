// Somebody takes hold of what the other one has in the hand: of a spear behind its point, of a blade (a poor idea with bare fingers, a better one in iron), of the
// edge of a shield. From then on they hang on one thing. Neither goes anywhere without the other; whoever owns it cannot use it, whoever has hold of it has only one
// hand left, and neither can step out of the way of somebody else. They heave at it by turns, until it slips, or tears loose, or somebody stabs one of them. A second
// and a third can take hold as well, each at a place of their own, and what one cannot pull loose two or three can; or they pull whoever it is off their feet with it.
// Nothing here is a movement for two that was made beforehand: there are places on the thing where a hand fits (ANCHORS), each says where a body has to stand for it,
// and the hand goes to where that place really is (solid.js), whatever the arm behind it is doing.
//   grip: { b, hs, what, ... }     b owns it; hs: whoever has a hand on it, each { f, o, at: the anchor, s, hold, heave, P }
//   f.tug: { weapon, shield }      grips on what they have themselves; { holds }: the one they have a hand on. Null for everybody else.
import { GEAR, WEAR } from './crowd.js';
import { SHED } from './shed.js';

const { min, max, hypot, sin, cos, abs, atan2, exp } = Math,
  chance = () => Math.random(),
  between = (a, b) => a + (b - a) * Math.random(),
  clamp = (x, a, b) => max(a, min(b, x)),
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  unit = v => {
    const l = hypot(...v) || 1;
    return v.map(c => c / l);
  };
const BOARDS = WEAR.shield | WEAR.tall,
  IRON = WEAR.plates;
// What there is to take hold of on a weapon: an edge, or a shaft; and how far out from the fist a hand gets to it.
export const held = gear =>
  gear === GEAR.sword
    ? { what: 'blade', from: 0.5, to: 0.8, least: 0.45 }
    : gear === GEAR.spear
      ? { what: 'shaft', from: 0.75, to: 1.2, least: 0.5 }
      : gear === GEAR.mace || gear === GEAR.tool || gear in SHED
        ? { what: 'shaft', from: 0.32, to: 0.5, least: 0.3 }
        : null;

const twoHanded = gear => gear === GEAR.spear || gear === GEAR.tool || !!SHED[gear]?.blow.both;

// Where a hand fits. angle: from where it is pulled, to the side of the way it is pulled (radians); s: how far along a weapon; edge: which part of a rim, [right, up]
// as whoever owns it sees it.
const ANCHORS = {
  blade: [{ angle: 0 }],
  shaft: [
    { angle: 0.12, along: 0 },
    { angle: -1.15, along: -0.36 },
    { angle: 1.2, along: -0.52 },
  ],
  shield: [
    { angle: 0.1, edge: [0.12, 1] },
    { angle: -0.95, edge: [-1, 0.1] },
    { angle: 0.95, edge: [1, 0.15] },
  ],
};
// How far their middle is from their hand, when that has hold of something, and how far to the right of it: it is the left hand. No hand gets further than FAR.
const ARM = 0.44,
  ASIDE = 0.14,
  FAR = 0.8;

export class Grapples {
  constructor(brawl) {
    this.brawl = brawl;
    this.list = [];
    this.began = this.joined = 0; // since the game began, for those who count
    this.ended = {};
  }
  // Whoever is playing, as one more who can be held: people.me says how they are.
  you(st) {
    const m = this.brawl.people.me?.();
    if (!m) return null;
    const Y = (this.mine ??= {
      o: { id: 'you', p: { id: 'you', skill: 0.6, bold: 1 }, tall: 1 },
      f: { id: 'you' },
    });
    Object.assign(Y.o, { x: st.x, y: st.y, z: st.z, yaw: m.yaw, gear: m.gear, wear: m.wear });
    Object.assign(Y.f, { x: st.x, z: st.z, yaw: m.yaw, gear: m.gear, mode: m.up ? 'fight' : 'out' });
    return Y;
  }
  // Whoever is playing wrenches at what somebody has hold of. Whether there was anything to wrench at.
  wrench() {
    const G = this.mine?.f.tug?.weapon ?? this.mine?.f.tug?.shield;
    if (!G || this.wait > 0) return !!G;
    this.wait = 0.32;
    G.next = between(0.5, 0.9);
    this.#wrenches(G, 1.2 * G.hs.length, 1.75);
    return true;
  }
  // Whether somebody has a left hand for it: nothing on that arm, and nothing else to do.
  free(o, f) {
    const { brawl } = this;
    return !f.tug && !brawl.shielded(o, f) && !f.kneel && !f.post && !(f.stun > 0) && !(f.flat > 0) && f.mode === 'fight' && brawl.sore(o, -1) < 0.5 && !brawl.people.wounds.has(o.p, 'arm'); // prettier-ignore
  }
  // How likely o is to go for what q has, now that it is within reach.
  odds(o, f, q, g, what) {
    const { brawl } = this,
      s = brawl.skill(o),
      iron = !!(max(0, o.wear ?? 0) & IRON);
    // with somebody there to make use of it
    let help = 0;
    for (const m of brawl.people.fray.values()) if (m !== f && m !== g && m.mode === 'fight' && this.#with(m, f, q.id) && hypot(m.x - g.x, m.z - g.z) < 3.2) help++; // prettier-ignore
    if (twoHanded(f.gear) && !help) return 0; // what they have themselves takes both hands
    // a trained hand knows how, and a crowd dares
    const dares = 0.07 * min(3, help);
    let k = what === 'shield' ? 0.05 + 0.12 * s + dares : what === 'shaft' ? 0.06 + 0.3 * s + dares : iron ? 0.05 + 0.3 * s : 0.012 + 0.04 * (1 - s); // prettier-ignore
    if (f.gear === GEAR.none) k *= what === 'blade' && !iron ? 3 : 2; // what else are they to do
    return min(0.6, k * (help ? 1.3 : 1) * (0.6 + 0.4 * brawl.strong(o)));
  }
  // Whether m is on f's side of it, against whoever goes by that id.
  #with(m, f, id) {
    return m.side !== undefined && f.side !== undefined ? m.side === f.side : m.foe === id;
  }
  // o takes hold of what q has: of the weapon, or of the shield.
  takes(o, f, q, g, board = false) {
    if (f.tug || g.tug?.holds || !o || !q) return null;
    const H = board ? { what: 'shield', from: 0, to: 0, least: 0 } : held(g.gear),
      mine = board ? 'shield' : 'weapon';
    if (!H) return null;
    const D = hypot(f.x - g.x, f.z - g.z);
    if (D > (g.gear === GEAR.spear && !board ? 3 : 2.3)) return null;
    let G = g.tug?.[mine];
    const all = ANCHORS[H.what],
      at = all.findIndex((_, i) => !G?.hs.some(h => h.i === i));
    if (at < 0) return null;
    if (!G) {
      G = {
        b: { id: q.id, o: q, f: g },
        what: H.what,
        H,
        mine,
        s: board ? 0 : clamp(D - 0.95 + between(-0.1, 0.1), H.from, H.to),
        hs: [],
        t: 0,
        high: between(1.05, 1.25),
        turns: between(-0.45, 0.45), // how fast it goes round
        seed: chance() * 9,
        next: between(0.35, 0.6),
        wrench: 0,
        u: [(f.x - g.x) / (D || 1), (f.z - g.z) / (D || 1)],
      };
      (g.tug ??= {})[mine] = G;
      g.once = g.close = null;
      g.ward = null;
      g.waits = g.hop = 0;
      // whatever was on its way with it comes to nothing
      if (!board && g.lands > 0) ((g.lands = 0), (g.blow = null));
      this.list.push(G);
      this.began++;
    } else this.joined++;
    G.hs.push({ id: o.id, o, f, i: at, a: all[at], hold: between(0.75, 1.1), heave: 0, next: between(0.2, 0.5), last: between(4, 8), t: 0, v: [0, 0], seed: chance() * 9 }); // prettier-ignore
    f.tug = { holds: G };
    f.ward = f.once = f.close = null;
    f.waits = f.hop = 0;
    f.foe = q.id;
    f.next = max(f.next ?? 0, between(0.35, 0.8));
    // those beside them see it
    for (const m of this.brawl.people.fray.values())
      if (
        m !== f &&
        m !== g &&
        m.mode === 'fight' &&
        !m.tug &&
        !(m.lands > 0) &&
        this.#with(m, f, q.id) &&
        hypot(m.x - g.x, m.z - g.z) < 3.4 &&
        chance() < 0.65
      )
        // prettier-ignore
        ((m.foe = q.id), (m.next = min(m.next ?? 0, between(0.1, 0.5))), (m.look = 1.5));
    // and so do those beside whoever it is: a man with one hand on a shield has nothing up
    for (const m of this.brawl.people.fray.values())
      if (
        m !== f &&
        m !== g &&
        m.mode === 'fight' &&
        !m.tug &&
        !(m.lands > 0) &&
        m.gear !== GEAR.none &&
        this.#with(m, g, o.id) &&
        hypot(m.x - f.x, m.z - f.z) < 2.7 &&
        chance() < 0.4 + 0.5 * (m.skill ?? 0.3)
      )
        // prettier-ignore
        ((m.foe = o.id), (m.next = min(m.next ?? 0, between(0.15, 0.6))), (m.look = 1.5));
    this.brawl.people.onClash?.(f.x, f.z, 0.12);
    return G;
  }
  // Every step, before anybody moves. at: everybody there is, by id.
  update(dt, at, st) {
    this.wait = (this.wait ?? 0) - dt;
    if (!this.list.length) return;
    if (this.mine?.f.tug) this.you(st);
    for (const G of this.list) for (const e of [G.b, ...G.hs]) e.o = at.get(e.id) ?? e.o;
    for (const G of this.list) if (!G.done) this.#one(G, dt);
    this.list = this.list.filter(G => !G.done);
  }
  // And once everybody has moved.
  after() {
    const seen = new Set();
    for (const G of this.list) {
      if (G.done || !G.hs.length) continue; // a blow has just ended it
      if (!seen.has(G.b.o)) ((G.b.o.tug = []), seen.add(G.b.o));
      this.#places(G);
    }
    const { mine } = this,
      { people } = this.brawl;
    if (mine?.f.tug) {
      const heave = Math.max(
        0,
        ...[mine.f.tug.weapon, mine.f.tug.shield].flatMap(G => G?.hs.map(h => h.heave) ?? []),
      );
      people.onHeld?.({ tug: mine.o.tug, v: this.pull(mine.f), heave, wrench: () => this.wrench() });
    } else if (this.told) people.onHeld?.(null);
    this.told = !!mine?.f.tug;
  }
  // Where f is dragged to, by everything that hangs on them, metres a second.
  pull(f) {
    const { holds, weapon, shield } = f.tug;
    if (holds) return holds.hs.find(h => h.f === f).v;
    const l = [weapon, shield].filter(Boolean);
    return [0, 1].map(i => l.reduce((n, G) => n + (G.v?.[i] ?? 0), 0) / l.length);
  }
  #up(e) {
    if (e.id === 'you') return e.f.mode === 'fight';
    return (
      this.brawl.people.fray.get(e.id) === e.f && e.f.mode === 'fight' && !(e.f.flat > 0) && !e.o.p?.dead
    );
  }
  #one(G, dt) {
    const { b, hs } = G,
      { brawl } = this;
    G.t += dt;
    const has = G.what === 'shield' ? max(0, b.o.wear ?? 0) & BOARDS : held(b.f.gear)?.what === G.what;
    if (!this.#up(b) || !has) return this.#ends(G, 'broken');
    for (const h of [...hs])
      if (!this.#up(h) || h.f.stun > 0.45 || hypot(h.f.x - b.f.x, h.f.z - b.f.z) > 3.2)
        this.#slips(G, h, 'broken');
    if (G.done) return;
    // the way it is pulled: to where they all are
    let x = 0,
      z = 0;
    for (const h of hs) ((x += h.f.x - b.f.x), (z += h.f.z - b.f.z));
    const l = hypot(x, z) || 1,
      k = 1 - exp(-dt * 7),
      w = G.turns * (0.6 + 0.4 * sin(G.t * 1.9 + G.seed)) * dt;
    G.u = unit([G.u[0] + (x / l - G.u[0]) * k - G.u[1] * w, G.u[1] + (z / l - G.u[1]) * k + G.u[0] * w]);
    const iron = h => (max(0, h.o.wear ?? 0) & IRON ? 1.15 : 1),
      // whoever has their hand on it; the others are still on their way
      at = hs.filter(h => (h.on ||= this.#arrives(G, h))),
      A = at.reduce((n, h) => n + brawl.strong(h.o) * (h.f.gear === GEAR.none ? 1.4 : 1) * iron(h), 0),
      B = brawl.strong(b.o) * (G.what === 'shield' ? 0.9 : 1.1) * (0.85 + 0.4 * brawl.skill(b.o)) * (b.f.stun > 0 ? 0.4 : 1) * (1 - 0.35 * min(1, b.f.tired ?? 0)); // prettier-ignore
    G.wrench *= exp(-dt * 5.5);
    let drag = 0;
    for (const h of [...hs]) {
      h.t += dt;
      if (!h.on) {
        if (h.t > 0.9) this.#slips(G, h, 'broken');
        if (G.done) return;
        continue;
      }
      h.heave *= exp(-dt * 5.5);
      // it goes further than their arm does
      const out = h.P && hypot(h.P[0] - h.f.x, h.P[2] - h.f.z) > FAR;
      h.out = out ? (h.out ?? 0) + dt : 0;
      if (h.t > h.last || h.out > 0.25) this.#slips(G, h, 'slips');
      else if ((h.next -= dt) < 0) {
        h.next = between(0.45, 1);
        // one after the other, and now and then all at once
        for (const o of at) if (o !== h && chance() < 0.4) o.next = min(o.next, 0.08);
        this.#heaves(G, h, A, B);
      }
      if (G.done) return;
      drag += h.heave;
    }
    if (at.length && (G.next -= dt) < 0) {
      G.next = between(0.45, 0.95);
      this.#wrenches(G, A, B);
      if (G.done) return;
    }
    // hand over hand up the shaft
    if (G.what === 'shaft') G.s = max(G.H.least, G.s - dt * 0.12);
    // where everybody goes: each to where their own place on it is, and all of it to whoever heaves
    const go = 1.7 * min(1.8, drag) * clamp(A / B, 0.5, 1.6) - 1.5 * G.wrench;
    let bx = 0,
      bz = 0;
    for (const h of hs) {
      const [X, Z] = this.#stand(G, h),
        ex = X - h.f.x,
        ez = Z - h.f.z,
        side = 0.5 * sin(h.t * 2.1 + h.seed) * 0.4;
      const fast = h.on ? 0.6 : 1.15; // a quick step to get to it
      h.v = [clamp(ex * 5, -2.6, 2.6) * fast + G.u[0] * go - G.u[1] * side, clamp(ez * 5, -2.6, 2.6) * fast + G.u[1] * go + G.u[0] * side]; // prettier-ignore
      if (!h.on) continue;
      bx -= clamp(ex * 5, -2.6, 2.6);
      bz -= clamp(ez * 5, -2.6, 2.6);
      // nobody stands in whoever it is
      const near = hypot(h.f.x - b.f.x, h.f.z - b.f.z) || 0.01;
      if (near < 0.72)
        for (const i of [0, 1]) h.v[i] += ((i ? h.f.z - b.f.z : h.f.x - b.f.x) / near) * (0.72 - near) * 9;
      if (h.i === 0) this.#turns(h.f, b.f.x - h.f.x, b.f.z - h.f.z, dt);
      else if (h.P) this.#turns(h.f, (h.P[0] + b.f.x) / 2 - h.f.x, (h.P[2] + b.f.z) / 2 - h.f.z, dt);
      h.f.ward = null;
      h.f.foe = b.id;
    }
    const m = at.length || 1;
    G.v = [(bx / m) * 0.4 + G.u[0] * go, (bz / m) * 0.4 + G.u[1] * go];
    if (G.what !== 'shield' || !b.f.tug.weapon) this.#turns(b.f, G.u[0], G.u[1], dt);
    if (!hs.some(h => h.id === b.f.foe)) b.f.foe = hs[0].id;
    if (G.what === 'shield') b.f.open = max(b.f.open ?? 0, 0.1);
    else ((b.f.blow = null), (b.f.lands = 0));
    b.f.ward = null;
  }
  // Whether they are near enough for an arm of theirs to get there. No arm is ever longer than it is.
  #arrives(G, h) {
    const [X, Z] = this.#stand(G, h);
    return h.t > 0.12 && hypot(X - h.f.x, Z - h.f.z) < 0.3;
  }
  // Where whoever has hold of it there has to stand for that.
  #stand(G, { a }) {
    const { b, u } = G,
      c = cos(a.angle),
      n = sin(a.angle),
      w = [u[0] * c - u[1] * n, u[0] * n + u[1] * c],
      out = G.what === 'shield' ? 0.5 : 0.4 + G.s + (a.along ?? 0),
      far = G.what === 'shield' ? [out * u[0] + 0.3 * n * -u[1], out * u[1] + 0.3 * n * u[0]] : [out * u[0], out * u[1]]; // prettier-ignore
    return [b.f.x + far[0] + w[0] * ARM + w[1] * ASIDE, b.f.z + far[1] + w[1] * ARM - w[0] * ASIDE];
  }
  #turns(f, x, z, dt) {
    f.yaw += clamp(wrap(atan2(-x, -z) - f.yaw), -9 * dt, 9 * dt);
  }
  // One of them heaves: whoever has it comes along, a step out of their stance, and may have to let go, or go down with it.
  #heaves(G, h, A, B) {
    const { b, hs } = G,
      { brawl } = this,
      more = A / B;
    h.heave = between(0.7, 1.1);
    b.f.tired = min(1.2, (b.f.tired ?? 0) + 0.1);
    b.f.next = max(b.f.next ?? 0, between(0.2, 0.55));
    if (b.f.lands > 0.15) ((b.f.lands = 0), (b.f.blow = null)); // no striking while one is dragged off one's feet
    b.f.open = max(b.f.open ?? 0, 0.45);
    // two who heave at the same moment have three times what one has
    const both = hs.filter(o => o.on && o.heave > 0.45).length;
    if (b.id !== 'you' && both > 1 && more > 1.35 && chance() < 0.13 * (more - 0.9) * (both - 1)) {
      this.#ends(G, 'lost');
      brawl.pulledOver(b.o, G.u[0], G.u[1]);
      this.ended.over = (this.ended.over ?? 0) + 1;
      return;
    }
    if (chance() < { blade: 0.09, shaft: 0.13, shield: 0.15 }[G.what] * clamp(more, 0.4, 3.5) ** 1.3) this.#ends(G, 'lost'); // prettier-ignore
  }
  // And whose it is wrenches at it. An edge in a bare hand goes through that every time.
  #wrenches(G, A, B) {
    const { b } = G;
    G.wrench = between(0.6, 1) * clamp(B / A, 0.3, 1);
    for (const h of [...G.hs]) {
      if (!h.on) continue;
      const bare = G.what === 'blade' && !(max(0, h.o.wear ?? 0) & IRON);
      h.hold -= { blade: bare ? 0.42 : 0.24, shaft: 0.24, shield: 0.28 }[G.what] * between(0.6, 1.4) * clamp(B / A, 0.35, 2); // prettier-ignore
      if (bare) this.#cuts(h, b, h.hold < 0 ? 0.09 : 0.035);
      if (G.done) return;
      if (h.hold < 0) this.#slips(G, h, 'slips');
    }
  }
  #cuts(h, b, n) {
    const { P, o, f } = h,
      deep = n > 0.06 && chance() < 0.35;
    if (!P || !(o.world?.harm || o.man)) return;
    const l = hypot(b.f.x - f.x, b.f.z - f.z) || 1;
    this.brawl.marks(o, { part: 'arm', side: -1, low: true, edge: true, square: 1, x: P[0], y: P[1], z: P[2], dx: (b.f.x - f.x) / l, dy: 0.1, dz: (b.f.z - f.z) / l, deep: deep ? 'hand' : null }, { n, weight: 0.25, blunt: false, by: b.o }); // prettier-ignore
    f.stung = 0.3;
    if (deep) h.hold = -1;
  }
  // Somebody in it has been struck. Hardly anybody goes on holding what is not theirs with a blade in their side.
  hurt(f, weight, n = 0) {
    const G = f.tug?.holds;
    if (G) {
      if (chance() < 0.45 + 2.5 * n + 0.4 * weight) this.#slips(G, G.hs.find(h => h.f === f), 'hurt'); // prettier-ignore
    } else
      for (const G of [f.tug.weapon, f.tug.shield])
        if (G && chance() < 0.25 * weight + n) this.#ends(G, 'lost');
  }
  // One of them has it no longer.
  #slips(G, h, how) {
    const { b, hs } = G;
    h.f.tug = h.o.tug = null;
    G.hs = hs.filter(q => q !== h);
    if (how === 'slips') {
      // whoever let go has the other before them, for a moment, with nothing up
      h.f.open = max(h.f.open ?? 0, 0.55);
      h.f.next = max(h.f.next ?? 0, 0.5);
    }
    if (G.hs.length) return;
    if (how === 'slips') b.f.next = min(b.f.next ?? 1, between(0.12, 0.4));
    this.#done(G, how);
  }
  #done(G, how) {
    const { f, o } = G.b;
    G.done = true;
    if (f.tug) {
      delete f.tug[G.mine];
      if (!f.tug.weapon && !f.tug.shield) f.tug = o.tug = null;
    }
    this.ended[how] = (this.ended[how] ?? 0) + 1;
  }
  // It is over for all of them. how: 'lost' (it is not theirs any more), 'broken' (something else came between).
  #ends(G, how) {
    const { b, hs, u } = G,
      { brawl } = this,
      a = hs.find(h => h.heave > 0.3) ?? hs[0];
    for (const h of hs) h.f.tug = h.o.tug = null;
    this.#done(G, how);
    if (how !== 'lost') return;
    const gear = b.f.gear;
    if (b.id === 'you') {
      const gets = G.what !== 'shield' && a.f.gear === GEAR.none;
      if (gets) {
        brawl.carries(a.o, a.f, { gear });
        a.f.empty = false;
      }
      brawl.people.onSeized?.(a.o, G.what, { gets, u, at: a.P });
      return;
    }
    if (G.what !== 'shield' && a.f.gear === GEAR.none) {
      // and now it is the other's
      brawl.carries(b.o, b.f, { gear: GEAR.none });
      b.f.empty = true;
      brawl.carries(a.o, a.f, { gear });
      a.f.empty = false;
      a.f.picks = null;
    } else {
      const [x, y, z] = a.P ?? [];
      brawl.loses(b.o, b.f, { x, y, z, dx: u[0], dz: u[1], dy: 0.4, fast: 13 }, G.what === 'shield');
    }
    Object.assign(b.f, { open: 0.7, back: 0.15, push: 1.2, bx: u[0], bz: u[1] });
    b.f.next = max(b.f.next ?? 0, 0.8);
    for (const h of hs) h.f.next = min(h.f.next ?? 1, between(0.2, 0.5));
  }
  // Where the hands are, and how everybody has to stand for that: o.tug, for tugs.js.
  #places(G) {
    const { b, hs, u } = G,
      t = b.o.tall ?? 1,
      r = [-u[1], u[0]], // to the right of whoever owns it
      { x, z } = b.f,
      base = b.o.y ?? 0,
      drag = hs.reduce((n, h) => n + h.heave, 0),
      way = clamp(drag - G.wrench, -1, 1.3),
      out = max(0, way),
      jerk = 0.03 * sin(G.t * 11 + G.seed) * min(1, abs(way)) + 0.025 * sin(G.t * 5.3),
      solid = b.id === 'you' ? this.brawl.people.solidOf?.() : this.brawl.people.crowd.solid?.(b.id);
    let P;
    if (G.what === 'shield') {
      // it is drawn out and down, and the arm behind goes with it
      const far = 0.44 + 0.14 * out,
        at = [x + u[0] * far - r[0] * 0.1, base + (1.13 - 0.12 * out + jerk) * t, z + u[1] * far - r[1] * 0.1],
        up = unit([u[0] * 0.4 * out + r[0] * (0.9 - 0.2 * out), 0.45, u[1] * 0.4 * out + r[1] * (0.9 - 0.2 * out)]); // prettier-ignore
      b.o.tug.push({ owns: 'shield', at, up, way: [u[0], 0.12 + 0.35 * out, u[1]], lean: -way });
      const S = solid?.shield,
        near = S && hypot(S.at[0] - at[0], S.at[2] - at[2]) < 0.5,
        c = near ? S.at : at,
        n = unit(near ? S.out : [u[0], 0.2, u[1]]),
        tall = !!S?.down;
      P = h => {
        // the nearest of its rim to where they reach for it, in the plane of the board
        const [e, v] = h.a.edge,
          d = [r[0] * e, v, r[1] * e],
          k = d[0] * n[0] + d[1] * n[1] + d[2] * n[2],
          q = unit(d.map((c, i) => c - n[i] * k)),
          R = tall && abs(v) > 0.7 ? 0.36 : 0.32;
        return c.map((c, i) => c + q[i] * R * t + n[i] * 0.02);
      };
    } else {
      const far = 0.38 + 0.18 * out - 0.08 * max(0, -way),
        fist = [x + u[0] * far + r[0] * 0.14, base + (1.08 + jerk) * t, z + u[1] * far + r[1] * 0.14],
        a = hs.find(h => h.i === 0) ?? hs[0],
        to = [x + u[0] * (0.4 + G.s), (a.o.y ?? base) + (G.high + 0.06 * sin(G.t * 2.7 + G.seed)) * (a.o.tall ?? 1), z + u[1] * (0.4 + G.s)], // prettier-ignore
        dir = unit(to.map((c, i) => c - fist[i]));
      b.o.tug.push({ owns: 'weapon', at: fist, way: dir, both: twoHanded(b.f.gear), lean: -way });
      const B = solid?.blade,
        l = B && hypot(...B.b.map((c, i) => c - B.a[i])),
        k = B && B.b.map((c, i) => (c - B.a[i]) / l),
        // where along it the fist is
        g = B && fist.reduce((n, c, i) => n + (c - B.a[i]) * k[i], 0),
        near = B && hypot(...B.a.map((c, i) => c + k[i] * g - fist[i])) < 0.35 && k[0] * dir[0] + k[1] * dir[1] + k[2] * dir[2] > 0.6; // prettier-ignore
      P = h => {
        const s = max(0.22, G.s + (h.a.along ?? 0));
        return near ? B.a.map((c, i) => c + k[i] * min(l - 0.04, g + s)) : fist.map((c, i) => c + dir[i] * s);
      };
    }
    for (const h of hs) {
      h.P = P(h);
      h.o.tug = [{ holds: G.what, at: h.P, both: h.f.gear === GEAR.none, lean: h.heave - 0.6 * G.wrench }];
    }
  }
}

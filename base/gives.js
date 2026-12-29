// Somebody whose leg no longer carries them still has a spear and a shield; a comrade beside them has lost theirs. Rather than let that one go back with bare hands,
// or run, they hold it up to them. A soldier keeps the sword at their side. Both reach for the same place, and there it goes from one hand to the other.
import { GEAR, WEAR } from './crowd.js';

const { hypot, max, min, atan2 } = Math,
  chance = () => Math.random(),
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  BOARDS = WEAR.shield | WEAR.tall,
  APART = 0.98, // how far from each other they stand for it
  OVER = 0.5, // seconds until it changes hands
  DONE = 0.85;
export class Gives {
  constructor(brawl) {
    this.brawl = brawl;
    this.list = [];
    this.given = 0;
  }
  // f, with nothing in their hand or no shield, looks round for somebody who can spare one. board: it is a shield they want.
  asks(o, f, board, at) {
    const { brawl } = this;
    let best = null,
      least = 6.5;
    for (const [id, g] of brawl.people.fray) {
      const P = g.pain;
      if (g === f || !P || P.how === 'limps' || P.ends || P.up !== undefined || g.gives || g.tug || g.mode !== 'fight') continue; // prettier-ignore
      if (g.side !== undefined && f.side !== undefined ? g.side !== f.side : !g.p || g.p.folk !== f.p?.folk || g.foe === o.id || f.foe === id) continue; // prettier-ignore
      const d = hypot(g.x - f.x, g.z - f.z),
        q = at.get(id);
      if (d > least || !q) continue;
      const spare = this.#sidearm(q, g) || P.how === 'lies' || P.v > 0.7;
      if (board ? !(max(0, q.wear ?? 0) & BOARDS) : g.gear === GEAR.none || g.gear === GEAR.bow || !spare)
        continue;
      least = d;
      best = [q, g, id];
    }
    if (!best || chance() < 0.25) return false;
    const [q, g, id] = best,
      V = {
        to: { id: o.id, o, f },
        from: { id, o: q, f: g },
        board,
        t: 0,
        late: 0,
        high: 0.8 + 0.2 * chance(),
      };
    f.gives = g.gives = V;
    f.ward = f.once = f.blow = null;
    f.lands = 0;
    this.list.push(V);
    return true;
  }
  #sidearm(q, g) {
    return g.gear === GEAR.spear && !!(max(0, q.wear ?? 0) & (BOARDS | WEAR.plates | WEAR.helmet));
  }
  // Where whoever fetches it is to go, metres a second.
  pull(f) {
    const { to, from } = f.gives;
    if (to.f !== f) return [0, 0];
    const x = from.f.x - f.x,
      z = from.f.z - f.z,
      d = hypot(x, z) || 1,
      v = max(-1.5, min(3.4, (d - APART) * 5));
    return [(x / d) * v, (z / d) * v];
  }
  update(dt, at) {
    if (!this.list.length) return;
    const { fray } = this.brawl.people;
    for (const V of this.list) {
      const { to, from } = V;
      for (const e of [to, from]) e.o = at.get(e.id) ?? e.o;
      const P = from.f.pain,
        there = fray.get(to.id) === to.f && fray.get(from.id) === from.f && to.f.mode === 'fight' && from.f.mode === 'fight', // prettier-ignore
        x = from.f.x - to.f.x,
        z = from.f.z - to.f.z;
      if (
        !there ||
        (!V.over && (!P || P.how === 'limps')) ||
        to.f.stun > 0 ||
        from.f.stun > 0 ||
        to.f.flat > 0 ||
        to.f.tug ||
        from.f.tug ||
        (V.late += dt) > 4.5
      ) {
        // prettier-ignore
        this.#ends(V);
        continue;
      }
      P && (P.until = max(P.until, P.t + 0.4));
      for (const [f, a] of [
        [to.f, atan2(-x, -z)],
        [from.f, atan2(x, z)],
      ])
        // prettier-ignore
        if (!(f.flat > 0)) f.yaw += max(-7 * dt, min(7 * dt, wrap(a - f.yaw)));
      from.f.next = max(from.f.next ?? 0, 0.3);
      if (V.t > 0 || hypot(x, z) < APART + 0.2) V.t += dt;
      if (V.t > OVER && !V.over) this.#over(V);
      if (V.t > DONE) this.#ends(V);
    }
    this.list = this.list.filter(V => !V.done);
  }
  #over(V) {
    const { to, from, board } = V,
      { brawl } = this;
    V.over = true;
    this.given++;
    if (board) {
      const it = max(0, from.o.wear ?? 0) & BOARDS;
      if (!it) return;
      brawl.carries(from.o, from.f, { wear: from.o.wear & ~BOARDS });
      brawl.carries(to.o, to.f, { wear: max(0, to.o.wear ?? 0) | it });
      to.f.board = from.f.board;
      to.f.bare = false;
      return;
    }
    const { gear } = from.f,
      draws = this.#sidearm(from.o, from.f);
    brawl.carries(to.o, to.f, { gear });
    to.f.empty = false;
    to.f.picks = null;
    brawl.carries(from.o, from.f, { gear: draws ? GEAR.sword : GEAR.none });
    from.f.empty = !draws;
  }
  #ends(V) {
    V.done = true;
    V.to.f.gives = V.from.f.gives = null;
    V.to.f.begs = 0.1; // perhaps a shield as well
  }
  // What their hands do, for tugs.js, once everybody has moved.
  after() {
    for (const { to, from, board, t, over, high } of this.list) {
      if (!(t > 0)) continue;
      const x = to.f.x - from.f.x,
        z = to.f.z - from.f.z,
        d = hypot(x, z) || 1,
        u = [x / d, z / d],
        k = min(1, t / OVER),
        y = (from.o.y ?? 0) + high + 0.2 * k,
        at = [from.f.x + u[0] * (0.3 + 0.2 * k), y, from.f.z + u[1] * (0.3 + 0.2 * k)],
        has = over ? to.o : from.o,
        wants = over ? from.o : to.o,
        way = over ? -1 : 1;
      has.tug = [board ? { owns: 'shield', at, up: [0.25 * u[1], 0.95, -0.25 * u[0]], way: [u[0] * way, 0.1, u[1] * way], lean: 0 } : { owns: 'weapon', at, way: [u[0] * 0.15, 1, u[1] * 0.15], lean: 0 }]; // prettier-ignore
      // their own shield stays beside them meanwhile, and does not swing into whoever is served
      if (!board && max(0, from.o.wear ?? 0) & BOARDS && !(from.f.flat > 0)) {
        const own = { owns: 'shield', at: [from.f.x + u[1] * 0.4 + u[0] * 0.08, (from.o.y ?? 0) + 0.8, from.f.z - u[0] * 0.4 + u[1] * 0.08], up: [0, 1, 0], way: [u[1] * 0.8 + u[0] * 0.5, 0, u[1] * 0.5 - u[0] * 0.8], lean: 0 }; // prettier-ignore
        from.o.tug = [...(from.o.tug ?? []), own];
      }
      if (!over) wants.tug = [{ holds: board ? 'shield' : 'gift', right: !board, at: [at[0], at[1] + 0.14, at[2]], lean: 0 }]; // prettier-ignore
    }
  }
}

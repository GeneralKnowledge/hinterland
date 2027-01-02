// Whoever is hurt on the road, where it can be seen: they go down and lie there, and once it is quiet their own come, take them up between them and put them on the cart,
// or on two poles and a cloak, and walk on with them; or one of them has an arm round them. Who carries whom, and how fast they get on, is base/borne.js; how somebody is
// lifted is base/pickup.js. Here is where they all are meanwhile, for wayfarers.js:
//   show(p, w, put, line)    draws those of a party who are hurt, or have their hands full; gives the men who are left to walk as they always do, null for a gap.
//                            line: { wide, long }, how many go beside each other, and how much of the road the cart takes
//   placed(list, dt)         when everybody has their place, and nobody has been drawn yet
//   drawn()                  afterwards: the pose of whoever is just being lifted
import { Pickup, between, ends, height, holds, lying, seenFrom } from 'base/pickup.js';
import { litter, sickcart } from 'base/litter.js';
import { lies } from 'base/borne.js';
import { PARTS } from 'base/moves.js';
import { WEAR } from 'base/crowd.js';
import { longOf } from 'base/acting.js';
import { hash } from 'base/random.js';

const { hypot, sin, cos, atan2, min, max, abs, PI, sign, exp } = Math,
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  N = PARTS * 8,
  QUIET = 2.5, // seconds after the last blow, before anybody bends down
  LOST = 150, // seconds after which nobody waits any longer
  CLIMBS = 2.2,
  UPS = longOf('getsup'),
  KINDS = ['back', 'back', 'back', 'curled'];

export class Hurts {
  constructor(roads) {
    this.roads = roads;
    this.clear();
  }
  clear() {
    this.of = new Map(); // m.i -> how it is with them
    this.lit = [];
    this.now = 0;
  }
  get trade() {
    return this.roads.trade;
  }
  #id(p, m) {
    const { people, world } = this.roads;
    return people.id(world, this.roads.body(p, m).p);
  }
  // Somebody goes down in front of the traveller, and is alive.
  falls(p, m) {
    const { people, world } = this.roads,
      b = this.roads.body(p, m).p,
      id = people.id(world, b),
      o = people.list.find(q => q.id === id);
    if (!o || !people.brawls) return;
    if (!people.fray.has(id)) people.brawl(world, b, b, o.x, o.z);
    const f = people.fray.get(id),
      foe = people.fray.get(f.foe) ?? null,
      x = foe && foe !== f ? foe.x - f.x : sin(o.yaw),
      z = foe && foe !== f ? foe.z - f.z : cos(o.yaw),
      l = hypot(x, z) || 1;
    if (f.mode !== 'down')
      people.brawls.drop(f, { dx: -x / l, dz: -z / l, part: 'chest', side: 1, weight: 1 });
    this.of.set(m.i, { ...this.#new(m, id), leg: 'lies', x: f.x, z: f.z, yaw: f.yaw });
  }
  // Somebody lies there already, and how they came to was seen elsewhere (besieged.js).
  lay(p, m, { x, z, yaw }) {
    this.of.set(m.i, { ...this.#new(m, this.#id(p, m)), leg: 'lies', x, z, yaw });
  }
  #new(m, id) {
    const h = n => hash(m.i, n, 7433);
    return {
      m,
      id,
      leg: 'lies',
      t: 0,
      seen: this.now,
      mixes: { kind: KINDS[Math.floor(4 * h(1))], sore: { part: ['belly', 'leg', 'chest'][Math.floor(3 * h(2))], side: h(3) < 0.5 ? -1 : 1 }, weak: 0.95, moves: 0, asks: 0, round: 7 * h(4), limp: 0 }, // prettier-ignore
    };
  }

  // ---- who has what to do
  show(p, w, put, { wide = 1, long = 0 } = {}) {
    const { borne } = this.trade,
      hurt = p.men.some(lies) ? borne.hurt(p) : [];
    if (!hurt.length) return p.men;
    const { up } = this.roads,
      ables = borne.able(p),
      waits = p.kind === 'left' || !!p.fight || !ables.length,
      busy = new Set(),
      fx = -sin(w.yaw),
      fz = -cos(w.yaw),
      share = waits ? { ride: [], carried: [], leans: [], rest: hurt } : borne.share(p),
      by = new Map(); // who does what for whom
    share.ride.forEach((m, i) => by.set(m, { to: 'cart', slot: i ? 1 : -1 }));
    share.carried.forEach(([m, ...who]) => by.set(m, { to: 'litter', who }));
    share.leans.forEach(([m, a]) => by.set(m, { to: 'walks', who: [a] }));
    for (const m of hurt) {
      const how = by.get(m) ?? { to: waits ? 'lies' : 'walks', who: [] },
        id = this.#id(p, m);
      let K = this.of.get(m.i);
      if (!K) {
        // met on the way, long after: they have been seen to
        K = { ...this.#new(m, id), leg: how.to };
        const a = 6.28 * hash(m.i, 5, 7433),
          r = 0.8 + 1.6 * hash(m.i, 6, 7433);
        Object.assign(K, { x: w.x + cos(a) * r, z: w.z + sin(a) * r, yaw: a * 2.6 });
        this.of.set(m.i, K);
      }
      Object.assign(K, { m, p, id, how, seen: this.now, waits });
    }
    // both hands full
    for (const m of hurt) {
      const K = this.of.get(m.i);
      if (K.job) for (const a of K.job.men) busy.add(a);
      else if (K.leg === 'litter' && !(p.camp || p.inn)) for (const a of K.how.who ?? []) busy.add(a);
      else if (K.leg === 'walks' && K.how.who?.[0]) busy.add(K.how.who[0]);
    }
    const quiet = !waits && this.#quiet(p, w);
    let waiting = false;
    for (const m of hurt) {
      const K = this.of.get(m.i);
      if (K.leg === K.how.to || waits) continue;
      if (K.job || K.leg === 'ups' || K.leg === 'climbs') {
        waiting = true;
        continue;
      }
      if (K.leg !== 'lies') {
        K.leg = K.how.to; // it has been shared out anew
        continue;
      }
      waiting = true;
      if (!quiet) continue;
      this.#begins(K, ables, busy);
    }
    if (waiting && (p.sought = (p.sought ?? 0) + this.dt) < LOST) p.wait = max(p.wait ?? 0, 1);
    else if (p.picks !== undefined && !waits && !waiting) {
      if (p.wait > 0 && p.wait <= 4) p.wait = 0; // nothing keeps them now
      delete p.picks;
      delete p.sought;
    }
    // where they go: behind everybody else
    // everybody keeps their place; those with their hands full leave a gap, and what they carry goes in it
    const free = ables.map(m => (busy.has(m) ? null : m)),
      side = p.legs ? (hash(p.id, 1, 973) > 0.5 ? 1 : -1) : 0,
      spot = (back, out) => ({ x: w.x - fx * back - fz * out, z: w.z - fz * back + fx * out, yaw: w.yaw });
    let back = Math.ceil(free.length / wide) * 1.7 + long + 1.4;
    for (const m of hurt) {
      const K = this.of.get(m.i);
      if (K.leg === 'litter' || K.leg === 'walks') {
        const camp = p.camp || p.inn;
        const gap = wide === 1 ? (K.how.who ?? []).map(a => ables.indexOf(a)).filter(i => i > 0) : [],
          far = gap.length ? (gap.reduce((n, i) => n + i, 0) / gap.length) * 1.7 + long : back;
        K.goes = camp ? { ...spot(-2 - 1.2 * (back % 3), side * 5.2), yaw: w.yaw + 0.8 } : spot(far, 0.9 * side); // prettier-ignore
        K.down = !!camp;
        if (far === back) back += K.leg === 'litter' ? 3.6 : 1.6;
      }
      const at = this.#at(K);
      put(p, m, { x: at.x, z: at.z, y: at.y, yaw: at.yaw, gear: -1, exact: true, borne: K, sprawls: true, armed: false, mixes: K.leg === 'walks' ? undefined : K.mixes }); // prettier-ignore
      const who =
        K.job?.men ?? (K.leg === 'litter' && !K.down ? K.how.who : K.leg === 'walks' ? K.how.who : null);
      who?.forEach((a, i) => {
        const o = K.job ? K.job.P.who.find(q => q.m === a) : K.leg === 'litter' && K.l ? ends(K.l)[K.turned ? 1 - i : i] : at; // prettier-ignore
        put(p, a, {
          x: o.x,
          z: o.z,
          y: up(o.x, o.z),
          yaw: o.yaw,
          gear: -1,
          armed: false,
          exact: true,
          helps: K,
          end: i,
        });
      });
    }
    return free;
  }
  #at(K) {
    const { up } = this.roads;
    if (K.job) return K.job.P.body;
    if (K.leg === 'litter' && K.l) return lying(K.l);
    if (K.leg === 'litter' && K.goes) return K.goes;
    return { x: K.x, z: K.z, y: up(K.x, K.z), yaw: K.yaw };
  }
  #quiet(p, w) {
    const { people } = this.roads;
    if (this.roads.busy.has(p.id)) return false;
    for (const f of people.fray.values())
      if (f.mode === 'fight' && D(f, w) < 28) {
        p.calm = this.now;
        return false;
      }
    return this.now - (p.calm ??= this.now) > QUIET;
  }
  // The two who are nearest go to him; or he gets up, if there is nobody for it.
  #begins(K, ables, busy) {
    const { people, up } = this.roads,
      { how } = K,
      row = m => people.list.find(o => o.id === this.#id(K.p, m)),
      { crowd } = people,
      k = crowd.known.get(K.id),
      cart = how.to === 'cart' && this.#cart(K.p, this.last); // as it stood a moment ago: this time's is not there yet
    if (!k || k.row === undefined || k.seen !== crowd.tick || (how.to === 'cart' && !cart)) return;
    const f = people.fray.get(K.id);
    if (f && f.t < 3.5) return; // hardly down
    let two = how.to === 'litter' ? how.who : how.to === 'cart' ? ables.filter(m => !busy.has(m)).map(m => [row(m), m]).filter(([o]) => o).sort((a, b) => D(a[0], K) - D(b[0], K)).slice(0, 2).map(([, m]) => m) : []; // prettier-ignore
    const alone = how.to === 'walks' || (how.to === 'cart' && ables.length < 2);
    if (!alone && (two.length < 2 || two.some(m => busy.has(m) || !row(m)))) return;
    const l = { x: k.x, z: k.z, yaw: k.yaw, pose: Float32Array.from(crowd.pose.subarray(k.row * N, k.row * N + N)), how: { id: K.id, tall: k.p.tall ?? 1, lost: k.p.lost ?? [] } }; // prettier-ignore
    if (f?.mixes) K.mixes = f.mixes;
    K.mixes.asks = K.mixes.moves = 0;
    people.fray.delete(K.id);
    Object.assign(K, { x: l.x, z: l.z, yaw: l.yaw, t: 0 });
    if (alone) {
      K.leg = 'ups';
      K.belly = K.mixes.kind === 'belly';
      return;
    }
    const who = two.map(m => {
      const o = row(m);
      busy.add(m);
      people.fray.delete(o.id);
      return { m, id: o.id, x: o.x, z: o.z, yaw: o.yaw, tall: o.tall ?? 1 };
    });
    K.leg = 'lifted';
    K.job = {
      men: two,
      P: new Pickup(l, who, up, {
        cart: cart || null,
        slot: how.slot ?? 1,
        life: 0.35,
        shuns: this.#cart(K.p, this.last),
      }),
    };
  }
  #cart(p, among = this.roads.carts) {
    return among?.find(c => c.id === `road ${p.id}`);
  }

  // ---- in every frame
  begin(dt) {
    this.dt = dt;
    this.now += dt;
    this.lit = [];
    this.last = this.roads.carts;
    for (const [i, K] of this.of) if (this.now - K.seen > 1) this.of.delete(i);
  }
  placed(list, dt) {
    if (!this.of.size) return;
    const { people, up } = this.roads,
      rows = new Map(),
      help = new Map();
    for (const o of list) {
      if (o.borne) rows.set(o.borne, o);
      if (o.helps) help.set(o.id, o);
    }
    for (const [K, o] of rows) {
      const f = people.fray.get(K.id),
        cart = this.#cart(K.p);
      K.t += dt;
      if (K.leg === 'lies') {
        // brawl.js has them, as long as they have not been picked up
        if (f) {
          if (f.mode !== 'down') people.brawls?.drop(f, { dx: 0, dz: 1, part: 'chest', side: 1 });
          f.t = min(f.t, 15);
          Object.assign(K, { x: f.x, z: f.z, yaw: f.yaw });
          if (f.mixes) o.mixes = f.mixes;
          else delete o.mixes;
        }
        continue;
      }
      if (f) people.fray.delete(K.id);
      if (K.job) this.#lifts(K, o, help, dt);
      else if (K.leg === 'cart') this.#rides(K, o, cart);
      else if (K.leg === 'litter') this.#carried(K, o, help, dt);
      else if (K.leg === 'ups') this.#ups(K, o);
      else if (K.leg === 'climbs') this.#climbs(K, o, cart);
      else if (K.leg === 'walks') this.#walks(K, o, help, dt);
      if (
        cart &&
        (K.leg === 'cart' ||
          K.leg === 'climbs' ||
          (K.job?.P.cart && !['comes', 'binds'].includes(K.job.P.leg)))
      )
        // prettier-ignore
        Object.assign(cart, { sig: 'sick', make: b => sickcart(b, K.p.id) });
      o.y ??= up(o.x, o.z);
    }
    this.roads.carts?.push(...this.lit);
  }
  #poles(K, l) {
    this.lit.push({ id: `litter ${K.m.i}`, sig: 'l', make: b => litter(b, K.m.i), litter: true, x: l.x, y: l.y, z: l.z, yaw: l.yaw }); // prettier-ignore
  }
  #lifts(K, o, help, dt) {
    const { P, men } = K.job,
      { people } = this.roads;
    // whoever is set upon has to let go of him
    if (
      K.waits ||
      P.who.some(q => ['fight', 'flee', 'down'].includes(people.fray.get(q.id)?.mode) || !help.has(q.id))
    ) {
      // prettier-ignore
      const b = P.body;
      P.lets();
      Object.assign(K, { leg: 'lies', job: null, x: b.x, z: b.z, yaw: b.yaw });
      return;
    }
    for (const { o: q, look } of P.step(dt))
      Object.assign(help.get(q.id), { x: q.x, y: q.y, z: q.z, yaw: q.yaw }, look);
    // from here on there is no room to turn about, and the shield stays off
    if (P.limp || K.mixes.kind === 'borne') this.#still(K, o);
    Object.assign(o, P.body, { mixes: K.mixes });
    if (P.litter) this.#poles(K, P.litter);
    if (!P.done) return;
    K.flip = P.flip;
    if (P.litter) {
      K.l = { ...P.litter };
      K.turned = P.who[0].m !== men[0];
    }
    K.leg = P.litter ? 'litter' : 'cart';
    K.job = null;
  }
  #still(K, o) {
    if (K.mixes.kind !== 'borne') K.mixes = { ...K.mixes, kind: 'borne', behind: undefined };
    o.mixes = K.mixes;
    if (o.wear > 0) o.wear &= ~WEAR.shield;
  }
  #rides(K, o, cart) {
    this.#still(K, o);
    if (cart) Object.assign(o, lying(cart, K.how.slot ?? 1, K.flip), { rides: true });
  }
  // It goes after its place in the row, at a walk, and those who carry it go with it.
  #carried(K, o, help, dt) {
    const { up } = this.roads,
      who = [...help.values()].filter(q => q.helps === K).sort((a, b) => a.end - b.end),
      tall = min(...(who.length ? who.map(q => height(q.tall ?? 1)) : [0.94])),
      to = K.goes,
      l = (K.l ??= { ...to, y: up(to.x, to.z) + tall, high: tall });
    const d = D(l, to);
    if (d > 26 || K.down) Object.assign(l, { x: to.x, z: to.z, yaw: to.yaw });
    else {
      const yaw = d > 0.5 ? atan2(l.x - to.x, l.z - to.z) : to.yaw,
        off = wrap(yaw - l.yaw),
        v = min(d, 1.65) * (d > 0.5 ? max(0, cos(off)) ** 2 : 0.6);
      l.v = (l.v ?? 0) + max(-0.8 * dt, min(0.8 * dt, v - (l.v ?? 0)));
      l.yaw += max(-0.7, min(0.7, 1.6 * off)) * dt;
      const go = d > 0.5 ? l.yaw : atan2(l.x - to.x, l.z - to.z);
      l.x -= sin(go) * min(d, l.v * dt);
      l.z -= cos(go) * min(d, l.v * dt);
    }
    l.high = (l.high ?? tall) + ((K.down ? 0.1 : tall) - (l.high ?? tall)) * (1 - exp(-3 * dt));
    const E = ends(l),
      ground = (up(E[0].x, E[0].z) + up(E[1].x, E[1].z)) / 2,
      y = ground + l.high;
    l.y = l.at === undefined ? y : l.y + (y - l.y) * (1 - exp(-8 * dt));
    l.at = 1;
    this.#poles(K, l);
    this.#still(K, o);
    Object.assign(o, lying(l), { rides: true });
    if (!K.down)
      for (const q of who) {
        const e = E[K.turned ? 1 - q.end : q.end];
        Object.assign(q, e, { y: up(e.x, e.z) });
        Object.assign(q, holds(l, q));
      }
  }
  // By himself, because there is nobody who could lift him.
  #ups(K, o) {
    delete o.mixes;
    Object.assign(o, { x: K.x, z: K.z, yaw: K.yaw, plays: { name: 'getsup', t: K.t } });
    if (K.t < UPS) return;
    K.leg = 'walks';
    K.t = 0;
  }
  #walks(K, o, help, dt) {
    const cart = K.how.to === 'cart' && this.#cart(K.p),
      side = cart && sign((K.x - cart.x) * cos(cart.yaw) - (K.z - cart.z) * sin(cart.yaw) || 1),
      to = cart ? { x: cart.x + side * 0.98 * cos(cart.yaw), z: cart.z - side * 0.98 * sin(cart.yaw), yaw: cart.yaw } : (K.goes ?? K), // prettier-ignore
      d = D(K, to);
    delete o.mixes;
    if (d > 26) Object.assign(K, to);
    else {
      const v = min(d, 1.1);
      if (d > 0.05) {
        K.x += ((to.x - K.x) / d) * v * dt;
        K.z += ((to.z - K.z) / d) * v * dt;
      }
      const off = wrap((d > 0.4 ? atan2(K.x - to.x, K.z - to.z) : to.yaw) - K.yaw);
      K.yaw += max(-2, min(2, 4 * off)) * dt;
    }
    Object.assign(o, { x: K.x, z: K.z, y: this.roads.up(K.x, K.z), yaw: K.yaw, sprawls: false, frail: { legL: 0.55 }, stoop: 0.2 }); // prettier-ignore
    if (cart && d < 0.12) {
      K.leg = 'climbs';
      K.t = 0;
      K.how.slot = side;
      return;
    }
    // an arm round each other
    for (const q of help.values())
      if (q.helps === K) {
        const c = cos(K.yaw),
          s = sin(K.yaw),
          near = 0.47;
        Object.assign(q, { x: K.x + c * near, z: K.z - s * near, yaw: K.yaw });
        q.y = this.roads.up(q.x, q.z);
        q.lifts = { end: 'poles', grips: [[-near + 0.02, 1.08, 0.13], [-0.14, 1.12, -0.3]] }; // prettier-ignore
        o.lifts = { end: 'poles', grips: [[0.02, 1.1, -0.26], [near + 0.12, 1.42, -0.06]] }; // prettier-ignore
      }
  }
  #climbs(K, o, cart) {
    if (!cart) return void (K.leg = 'walks');
    this.#still(K, o);
    const at = lying(cart, K.how.slot);
    Object.assign(o, at, { mixes: K.mixes });
    if (K.t > CLIMBS) K.leg = 'cart';
  }
  drawn() {
    if (!this.of.size) return;
    const { crowd } = this.roads.people,
      { moves } = this.roads.stage;
    for (const K of this.of.values()) {
      const k = crowd.known.get(K.id);
      if (!k || k.row === undefined || k.seen !== crowd.tick) continue;
      const o = k.row * N;
      if (K.job) K.job.P.write(moves, crowd.pose, o);
      else if (K.leg === 'climbs') {
        const u = min(1, K.t / CLIMBS),
          e = u * u * (3 - 2 * u),
          a = seenFrom(K.held, K.from, k, k.p.tall ?? 1);
        for (let i = 0; i < PARTS; i++) a[i * 8 + 5] += 0.42 * min(1, u * 2.4);
        between(a, Float32Array.from(crowd.pose.subarray(o, o + N)), e, crowd.pose, o, (K.ways ??= []));
      } else {
        // as they stood last, for whoever climbs up in a moment
        if (K.leg === 'walks' && K.how.to === 'cart') {
          K.held = Float32Array.from(crowd.pose.subarray(o, o + N));
          K.from = { x: k.x, y: k.y, z: k.z, yaw: k.yaw };
        }
        continue;
      }
      crowd.poses.needsUpdate = true;
    }
  }
}

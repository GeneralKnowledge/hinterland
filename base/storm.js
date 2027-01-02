// A wall that is stormed: a ram against the gate, ladders that are carried up, put against the wall and pushed off it again, hot oil that is poured on whoever is below, and people who fight
// up there, where there is a step between them and the ground. Only sums; stormery.js draws it. It belongs to a battle (battle.fort) and knows nothing of cities: whoever has a
// wall says how it runs. Nothing is arranged: the gate gives way when it has had blows enough, a ladder goes over when those who push are stronger than what hangs on it, and
// somebody falls because they have been pushed, struck, scalded or set on fire where there was nothing behind them.
//
//   new Storm(battle, place)     after engines.js and ablaze.js
//     place = { up(x, z), ground(x, z)   how high it is there, with the wall and without it
//               inside(x, z)             whether that is behind the wall
//               runs: [{ x, z, ux, uz, nx, nz, L, in, out, foot }]    straight pieces of the way along the top: where it begins, which way it goes, which way is out; how far from
//                                        that line one can stand, on the inner side (less than 0) and the outer; foot: how far out the wall comes at the bottom
//               gate: { x, z, nx, nz, half, high } }                  its middle, out, half its width, how high its doors are
//   ladder({ run, u, at }), ram({ at }), pot({ x, z, over: [x, z], ... })     what there is;  sends(m, what), holds(m, run, u): who does what
//   keep(m)     puts back whoever would walk through a wall or off the top of it, and lets those fall who are thrown

const { sin, cos, hypot, atan2, min, max, abs, sqrt, floor, ceil } = Math,
  G = 9.8,
  REACH = 1.25, // what is further up or down than that nobody can strike at
  RISES = 2.6, // seconds to put a ladder up
  CLIMB = 0.75, // metres a second, with a shield on the back
  GAP = 1.35, // from one on a ladder to the next
  POURS = 2.4,
  STROKE = 2.5; // from one blow of the ram to the next
const clamp = (v, a, b) => max(a, min(b, v)),
  // how far towards the teeth somebody can stand: their shoulder is against the stone, and not in it
  lip = R => R.out - 0.64;

export class Storm {
  constructor(battle, { up, ground, inside, runs, gate }) {
    // which of them is drawn how: battlefield.js asks each time
    Object.assign(this, { battle, ladders: [], rams: [], pots: [], streams: [], t: 0, broken: null, door: 1, slick: [] }, { up, ground, inside, runs, gate }); // prettier-ignore
    battle.fort = this;
    this.count = { fell: 0, pushed: 0, scalded: 0, blows: 0, over: 0 };
  }
  get E() {
    return this.battle.engines;
  }
  get open() {
    return this.broken !== null;
  }
  // Where somebody is, seen along a piece of the wall: how far along it, and how far out from its middle.
  along(R, m) {
    const x = m.x - R.x,
      z = m.z - R.z;
    return [x * R.ux + z * R.uz, x * R.nx + z * R.nz];
  }
  at(R, u, v) {
    return { x: R.x + R.ux * u + R.nx * v, z: R.z + R.uz * u + R.nz * v };
  }
  // How high somebody's feet are.
  high(m) {
    return this.up(m.x, m.z) + (m.lift ?? 0);
  }
  // Whether two can get at each other at all.
  meets(a, b) {
    if (abs(this.high(a) - this.high(b)) > REACH) return false;
    return this.open || !!a.top || !!b.top || this.inside(a.x, a.z) === this.inside(b.x, b.z);
  }
  // ---- what there is
  ladder({ run, u, at, yaw = 0 }) {
    const top = this.at(run, u, run.out + 0.42),
      y1 = this.up(...Object.values(this.at(run, u, run.out - 0.3))) + 1.25,
      // a third of its height away from the foot of the wall
      g0 = this.at(run, u, run.foot + 0.6),
      H = y1 - this.ground(g0.x, g0.z),
      foot = this.at(run, u, max(run.foot + 0.25, run.out + 0.42 + H * 0.3)),
      y0 = this.ground(foot.x, foot.z),
      L = {
        id: this.ladders.length, run, u, top: { ...top, y: y1 }, foot: { ...foot, y: y0 }, long: hypot(top.x - foot.x, top.z - foot.z, y1 - y0) + 0.5,
        fights: true, state: 'carried', t: 0, x: at.x, z: at.z, yaw, crew: [], on: [], off: 0, push: 0, K: { crew: 6 },
      }; // prettier-ignore
    // on the shoulder while they carry it, then with both hands from below
    L.looks = m => {
      const e = L.crew.indexOf(m) % 2 ? -1 : 1,
        near = hypot(m.x - m.stands.x, m.z - m.stands.z) < 1.2;
      if (!near) return {};
      return L.state === 'carried' ? { hefts: { hands: e < 0 ? [[-0.34, 1.5, -0.12], null] : [null, [0.34, 1.5, -0.12]] } } : { hefts: { hands: [[-0.2, 1.75, -0.42], [0.2, 1.6, -0.42]], lean: -0.12 } }; // prettier-ignore
    };
    this.ladders.push(L);
    return L;
  }
  ram({ at, yaw }) {
    const R = { fights: true, x: at.x, z: at.z, yaw, v: 0, crew: [], swing: 0, wait: STROKE, blows: 0, K: { crew: 12 }, home: false, roll: 0 }; // prettier-ignore
    // a hand on the bar of the frame, and the other on the rope of the beam
    R.looks = m => {
      if (hypot(m.x - m.stands.x, m.z - m.stands.z) > 1.1) return {};
      const e = R.crew.indexOf(m) % 2 ? -1 : 1, // on which side of him it is
        p = R.pull ?? 0;
      if (!R.home) return { hefts: { hands: [[-0.16, 1.12, -0.44], [0.16, 1.12, -0.44]], lean: 0.34 } }; // prettier-ignore
      return { hefts: { hands: [[e * 0.5 - 0.1, 1.05, -0.12 - 0.34 * p], [e * 0.5 + 0.1, 1.05, 0.1 - 0.34 * p]], lean: 0.1 + 0.22 * p } }; // prettier-ignore
    };
    this.rams.push(R);
    return R;
  }
  // x, z: where it stands; over: the place under which it comes down; y: how high its rim is.
  pot({ x, z, over, stands = [] }) {
    const P = { x, z, y: this.up(x, z), over, t: -1, wait: 2, full: 3, crew: [], stands, K: { crew: stands.length } }; // prettier-ignore
    // how long it is on its way down
    P.falls = sqrt((2 * max(0.5, P.y + 0.85 - this.ground(...over))) / G);
    P.looks = () => (P.t >= 0 ? { hefts: { hands: [[-0.2, 1.1 - 0.1 * min(1, P.t), -0.5], [0.2, 1.1 - 0.1 * min(1, P.t), -0.5]], lean: 0.3 } } : {}); // prettier-ignore
    this.pots.push(P);
    return P;
  }
  // Somebody gets something to do there.
  serve(what, m, at) {
    m.serves = what;
    m.stands = { x: at.x, z: at.z, yaw: at.yaw ?? m.yaw ?? 0, busy: !!what.over };
    m.yaw ??= m.stands.yaw;
    if (what.over) this.battle.began[m.side]--; // they are counted with nobody
    what.crew.push(m);
    return m;
  }
  // Up there, to look after so much of it.
  holds(m, run, u) {
    const p = this.at(run, u, lip(run) - 0.1);
    Object.assign(m, {
      ...p,
      yaw: atan2(-run.nx, -run.nz),
      top: run,
      storms: { kind: 'holds', run, u },
      lift: 0,
    });
  }
  waits(m) {
    m.storms = { kind: 'waits', x: m.x, z: m.z };
  }
  // ---- one step
  update(dt) {
    this.t += dt;
    const { battle } = this;
    for (const L of this.ladders) this.#ladder(L, dt);
    for (const R of this.rams) this.#rams(R, dt);
    for (const P of this.pots) this.#pot(P, dt);
    for (const s of this.slick) s.t += dt;
    this.slick = this.slick.filter(s => s.t < 40);
    if ((this.look = (this.look ?? 0) - dt) < 0) {
      this.look = 0.4;
      this.#calls();
    }
    for (const m of battle.men) {
      if (m.soaked > 0) m.soaked -= dt;
      if (m.mode === 'fight' || m.mode === 'flee') this.keep(m);
      if (m.top && (m.mode === 'hurt' || m.mode === 'dead') && !m.sails) m.lift = 0;
    }
  }
  // Who is sent where: to a ladder that stands, or to the ram when there are too few of them left. When the gate is gone everybody else goes there.
  #calls() {
    const { battle } = this,
      free = battle.men.filter(m => m.storms?.kind === 'waits' && m.mode === 'fight' && !(m.flat > 0));
    for (const R of this.rams) {
      R.crew = R.crew.filter(m => m.serves === R && m.mode === 'fight');
      while (!this.open && R.crew.length < R.K.crew - 2 && free.length) {
        const m = free.pop();
        m.storms = null;
        m.serves = R;
        m.stands = { x: m.x, z: m.z, yaw: m.yaw };
        R.crew.push(m);
      }
    }
    // when so many of them lie there that it is no use any more, somebody has it blown, and whoever can still get away does
    const side = this.rams[0]?.crew[0]?.side ?? this.side ?? 0;
    this.side = side;
    const left = battle.men.reduce((n, m) => n + (m.side === side && m.mode === 'fight' && !this.E.list.includes(m.serves)), 0); // prettier-ignore
    if ((battle.fallen[side] > battle.began[side] * 0.6 || left < battle.began[side] * 0.1) && !this.blown) {
      this.blown = this.t;
      this.onBlown?.();
      for (const m of battle.men)
        if (
          m.side === side &&
          m.mode === 'fight' &&
          !m.top &&
          !m.ladder &&
          !(this.open && this.inside(m.x, m.z))
        ) {
          m.serves = m.storms = null;
          battle.flees(m);
        }
    }
    if (this.blown) {
      // and a while after that those do too who had got in
      if (this.t > this.blown + 14)
        for (const m of battle.men)
          if (m.side === side && m.mode === 'fight' && !m.ladder) {
            m.serves = m.storms = null;
            battle.flees(m);
          }
      return;
    }
    if (this.open) {
      // Nobody goes through there alone, to where the spears are. They come together before it, out of reach of what is poured, and then go in, all of them.
      if (!this.rush) {
        const l = battle.men.filter(m => m.storms?.kind === 'in' && m.mode === 'fight'),
          { gate: g } = this,
          near = l.filter(m => {
            const v = (m.x - g.x) * g.nx + (m.z - g.z) * g.nz;
            return v > 6 && v < 17;
          }).length;
        if ((near && near >= 0.8 * l.length && this.t > this.broken + 5) || this.t > this.broken + 22) this.rush = this.t; // prettier-ignore
      }
      // one of the garrison who has come down on the wrong side of their own wall has nobody to go back to
      for (const m of battle.men) if (m.side !== side && m.mode === 'fight' && !m.top && !m.serves && !m.ladder && !this.inside(m.x - 3 * this.gate.nx, m.z - 3 * this.gate.nz)) battle.flees(m); // prettier-ignore
      // whoever still stands in the queue at the foot of a ladder would rather have a gate
      for (const m of battle.men) if (m.storms?.kind === 'climbs' && !m.ladder && m.side === side && m.mode === 'fight') free.push(m); // prettier-ignore
      // (nor does anybody hold the foot of a ladder any more that nobody is on)
      for (const L of this.ladders) if (!L.on.length) for (const m of L.crew.splice(0)) if (m.serves === L && m.mode === 'fight') ((m.serves = null), free.push(m)); // prettier-ignore
      for (const m of free) m.storms = { kind: 'in', side: 1.6 * (m.hand * 2 - 1) };
      // when nobody is left behind it who stands in their way they go up to those who are still on the wall
      this.#sweeps(side);
      for (const R of this.rams) for (const m of R.crew.splice(0)) if (m.serves === R) ((m.serves = null), (m.storms = { kind: 'in', side: 1.6 * (m.hand * 2 - 1) })); // prettier-ignore
      return;
    }
    this.#sweeps(side);
    // every ladder lies there broken or has nobody left to carry it, and nobody is at the gate: that was all they had
    const some = this.rams.some(R => R.crew.length > 3) || this.ladders.some(L => L.state === 'stands' || L.state === 'rises' || L.on.length || (L.state === 'falls') || (L.tries ?? 0) < 3); // prettier-ignore
    if (!some && !battle.men.some(m => m.side === side && m.top && m.mode === 'fight')) this.blown = this.t;
    // with a ram at the gate a small army does not send everybody up the ladders: somebody has to be there when it gives way
    this.many ??= free.length;
    const most = this.rams.length
      ? clamp(Math.round(this.many / (1.6 * (this.ladders.length || 1))), 3, 7)
      : 7;
    for (const L of this.ladders) {
      if (L.state === 'lies' || L.state === 'falls') {
        // somebody takes it up again, if there is anybody
        L.crew = L.crew.filter(m => m.serves === L && m.mode === 'fight');
        if (L.state === 'lies' && L.t > 6 && L.tries < 3 && free.length > 3) {
          Object.assign(L, { state: 'carried', t: 0, off: 0, push: 0 });
          while (L.crew.length < L.K.crew && free.length) {
            const m = free.pop();
            m.storms = null;
            this.serve(L, m, m);
          }
        }
        continue;
      }
      if (L.state === 'carried') {
        L.crew = L.crew.filter(m => m.serves === L && m.mode === 'fight');
        while (L.crew.length < 4 && free.length) {
          const m = free.pop();
          m.storms = null;
          this.serve(L, m, m);
        }
      }
      if (L.state !== 'stands') continue;
      const q = battle.men.filter(m => m.storms?.ladder === L && m.storms.kind === 'climbs' && m.mode === 'fight').length; // prettier-ignore
      // when nobody is left to go up, those go who have held it
      if (!q && !L.on.length && !free.length && L.t > 8) for (const m of L.crew.splice(0)) if (m.serves === L && m.mode === 'fight') ((m.serves = null), free.push(m)); // prettier-ignore
      for (let i = q; i < most && free.length; i++) {
        free.sort((a, b) => hypot(b.x - L.foot.x, b.z - L.foot.z) - hypot(a.x - L.foot.x, a.z - L.foot.z));
        free.pop().storms = { kind: 'climbs', ladder: L };
      }
    }
  }
  // Those who have got in go up to whoever is still on the wall, when nobody is left below who stands in their way.
  #sweeps(side) {
    const { battle } = this,
      held = this.runs.filter(R =>
        battle.men.some(m => m.top === R && m.side !== side && m.mode === 'fight'),
      );
    if (!held.length || battle.men.some(m => m.side !== side && m.mode === 'fight' && !m.top && !m.serves)) return; // prettier-ignore
    for (const m of battle.men)
      if (m.side === side && m.mode === 'fight' && !m.top && !m.ladder && !m.serves && !m.storms && this.inside(m.x, m.z)) m.storms = { kind: 'up', run: held[m.id % held.length] }; // prettier-ignore
  }
  // ---- ladders
  #ladder(L, dt) {
    const { battle } = this,
      { r } = battle,
      { run } = L;
    L.t += dt;
    if (L.state === 'carried') {
      const n = L.crew.filter(m => m.serves === L && m.mode === 'fight' && hypot(m.x - m.stands.x, m.z - m.stands.z) < 2.2).length, // prettier-ignore
        dx = L.foot.x - L.x,
        dz = L.foot.z - L.z,
        d = hypot(dx, dz),
        // its foot goes first, and where that stays it is put up
        v = n < 2 || this.#early(L) ? 0 : min(d * 1.5 + 0.2, 1.9 * (0.45 + 0.55 * min(1, n / 5)));
      L.v = (L.v ?? 0) + (v - (L.v ?? 0)) * (1 - Math.exp(-dt * 2));
      L.x += (dx / (d || 1)) * L.v * dt;
      L.z += (dz / (d || 1)) * L.v * dt;
      L.yaw = atan2(-run.nx * -1, -run.nz * -1); // it lies square to the wall, and they go in
      L.crew.forEach((m, i) => {
        const back = 0.8 + (floor(i / 2) * (L.long - 1.6)) / max(1, ceil(L.K.crew / 2) - 1),
          side = i % 2 ? 0.42 : -0.42;
        m.stands = { x: L.x + run.nx * back + run.ux * side, z: L.z + run.nz * back + run.uz * side, yaw: atan2(run.nx, run.nz), v: 2.6 }; // prettier-ignore
      });
      if (d < 0.25 && n >= 2) Object.assign(L, { state: 'rises', t: 0 });
      return;
    }
    if (L.state === 'rises') {
      const n = L.crew.filter(m => m.serves === L && m.mode === 'fight').length;
      if (n < 2) L.t -= dt * 1.6; // it comes down again slowly
      L.crew.forEach((m, i) => {
        const k = clamp(L.t / RISES, 0, 1),
          b = 0.5 + (i >> 1) * (1 - k) * 1.8;
        m.stands = { x: L.foot.x + run.nx * b + run.ux * (i % 2 ? 0.55 : -0.55), z: L.foot.z + run.nz * b + run.uz * (i % 2 ? 0.55 : -0.55), yaw: atan2(run.nx, run.nz) }; // prettier-ignore
      });
      if (L.t >= RISES) {
        Object.assign(L, { state: 'stands', t: 0, off: 0, push: 0 });
        this.onKnock?.(L);
        // two hold its foot, and the others go up
        L.crew.forEach((m, i) => {
          if (i < 2 || m.serves !== L) return;
          m.serves = null;
          m.storms = { kind: 'climbs', ladder: L };
        });
        L.crew.length = min(2, L.crew.length);
      } else if (L.t < -1) Object.assign(L, { state: 'carried', t: 0 });
      return;
    }
    // whoever has been struck down on it does not hang on to it
    for (const m of L.on) if (m.ladder === L && m.mode !== 'fight' && L.state !== 'falls') this.#lets(m, [run.nx * 1.4, 0.2, run.nz * 1.4]); // prettier-ignore
    L.on = L.on.filter(m => m.ladder === L);
    if (L.state === 'stands') {
      L.on.sort((a, b) => b.k - a.k).forEach((m, i) => this.#climbs(L, m, L.on[i - 1], dt));
      // those at its upper end set a fork against it. What hangs on it holds it; the nearer to the top, the more
      const by = battle.men.filter(m => m.top === run && m.side !== (L.side ?? 0) && m.mode === 'fight' && !(m.flat > 0) && !m.fire && abs(this.along(run, m)[0] - L.u) < 1.5); // prettier-ignore
      L.forks = by.length;
      const load = L.on.reduce((s, m) => s + 0.35 + 1.1 * m.k, 0) + 0.35 * L.crew.filter(m => m.serves === L && m.mode === 'fight').length, // prettier-ignore
        force = by.reduce((s, m) => s + (m.lands > 0 ? 0.3 : 0.75) * (0.5 + 0.5 * m.breath), 0);
      // (the forks have to be fetched and set first, and they are not equally quick about it everywhere)
      L.hard ??= 0.5 + r();
      L.push = clamp(
        L.push + dt * (L.t > 4 && force > load * 0.8 ? 0.19 * L.hard * (force - load * 0.7) : -0.2),
        0,
        1,
      );
      if (L.push >= 1 && r() < dt * 1.2) {
        L.hard = null;
        Object.assign(L, { state: 'falls', t: 0, off: 0.02, w: 0.5, tries: (L.tries ?? 0) + 1 });
        this.count.pushed++;
        this.onPushed?.(L);
      }
      return;
    }
    if (L.state !== 'falls') return;
    // it stands on its foot and goes over backwards, the slower the longer it is
    const from = atan2(hypot(L.top.x - L.foot.x, L.top.z - L.foot.z), L.top.y - L.foot.y),
      a = L.off - from; // from upright, outwards
    L.w += dt * ((1.5 * G * sin(a)) / L.long + (a < 0 ? 1.1 : 0.15));
    L.off += L.w * dt;
    for (const m of L.on) {
      this.#rung(L, m);
      const way = L.off - from,
        v = L.w * m.k * L.long;
      // they hold on for as long as they can; some jump
      if (way < 0.35 + 0.9 * m.hand) continue;
      this.#lets(m, [run.nx * v * cos(way), -v * sin(way) * 0.7, run.nz * v * cos(way)]);
    }
    if (L.off - from > 1.5) {
      Object.assign(L, { state: 'lies', t: 0 });
      L.x = L.foot.x;
      L.z = L.foot.z;
      this.onCrash?.(L);
      for (const m of battle.about(
        L.foot.x + run.nx * L.long * 0.6,
        L.foot.z + run.nz * L.long * 0.6,
        L.long * 0.5,
      )) {
        const [u, v] = this.along(run, m);
        if (!m.ladder && !m.top && abs(u - L.u) < 0.5 && v > 0 && v < run.foot + L.long + 3) battle.falls(m, run.nx, run.nz); // prettier-ignore
      }
      for (const m of L.crew) if (m.serves === L) ((m.serves = null), this.waits(m));
      L.crew = [];
      for (const m of battle.men) if (m.storms?.ladder === L) this.waits(m);
    }
  }
  // They all start together, and the ram is the slowest: the ladders set off when they will be there as it is.
  #early(L) {
    const R = this.rams.find(R => R.crew.length);
    if (!R || R.home || this.open) return false;
    const d = (a, b) => hypot(a.x - b.x, a.z - b.z);
    return d(R, this.gate) / 0.8 > d(L, L.foot) / 1.7 + 6;
  }
  // Where on it somebody is: k of the way up.
  #rung(L, m) {
    const { foot: f, top: t } = L,
      H = t.y - f.y,
      B = hypot(t.x - f.x, t.z - f.z),
      a = atan2(B, H) - L.off,
      l = hypot(B, H) * m.k,
      out = -sin(a) * l,
      { run } = L;
    m.x = f.x + run.nx * (out + 0.18);
    m.z = f.z + run.nz * (out + 0.18);
    m.lift = f.y + cos(a) * l - this.up(m.x, m.z);
    m.yaw = atan2(run.nx, run.nz);
    m.tilt = a;
    m.vx = m.vz = 0;
  }
  #climbs(L, m, above, dt) {
    const { battle } = this,
      { run } = L,
      H = hypot(L.top.x - L.foot.x, L.top.z - L.foot.z, L.top.y - L.foot.y),
      last = 1 - 1.15 / H, // from there on they can see over the top, and be seen
      room = above ? above.k - GAP / H : 2;
    const foes = battle.men.filter(q => q.side !== m.side && q.top === run && q.mode === 'fight' && !(q.flat > 0) && abs(this.along(run, q)[0] - L.u) < 1.35); // prettier-ignore
    let v = (CLIMB * (0.55 + 0.45 * m.breath) * (m.leg > 0.2 ? 0.5 : 1)) / H;
    m.climbs = m.stun > 0 ? 0 : 1;
    if (m.stun > 0) v = 0;
    // with somebody there who strikes at them they stay below the edge, strike back, and go over when there is a moment for it
    if (m.k > last) {
      if (foes.length && !(m.dares > 0)) {
        v = 0;
        m.climbs = 0;
        if (battle.r() < dt * (0.34 + 0.5 * m.skill) * (foes.some(q => q.stun > 0 || q.lands > 0) ? 2 : 1))
          m.dares = 1.6;
      } else v *= 1.25;
    }
    if (m.dares > 0) m.dares -= dt;
    m.k = min(m.k + v * dt, room);
    if (m.k >= 1 && !(foes.length > 2 && !(m.dares > 0))) {
      // over the edge, and on his feet among them
      const p = this.at(run, L.u, lip(run) - 0.1 - 0.5 * battle.r());
      Object.assign(m, { ladder: null, top: run, x: p.x, z: p.z, lift: 0, k: 0, tilt: 0, climbs: 0, storms: { kind: 'holds', run, u: L.u, ours: true }, next: 0.1, heart: max(m.heart, 0.75) }); // prettier-ignore
      this.count.over++;
      this.onOver?.(m);
      return;
    }
    m.k = min(1, m.k);
    this.#rung(L, m);
    // whoever burns, or has been struck off their feet, or can't hold on any more
    if ((m.fire && m.fire.much > 0.22) || m.flat > 0 || m.health < 0.16) this.#lets(m, [run.nx * 1.2, 0.3, run.nz * 1.2]); // prettier-ignore
  }
  // They have let go, and are in the air.
  #lets(m, to) {
    const y = this.high(m),
      high = max(0.05, y - this.ground(m.x, m.z));
    m.ladder = m.storms = m.top = null;
    m.climbs = m.tilt = 0;
    m.flat = 0;
    this.count.fell++;
    this.battle.tale?.met();
    this.onFalls?.(m, high);
    m.lift = y - this.up(m.x, m.z);
    // how hard it is depends on how far down it is; what is between counts for nothing until then
    this.E.throws(m, to, { part: 'chest', gives: 1.2, high: m.lift, drop: high });
  }
  // ---- the ram
  #rams(R, dt) {
    const { gate, battle } = this,
      crew = R.crew.filter(m => m.serves === R && m.mode === 'fight' && !(m.flat > 0)),
      there = crew.filter(m => hypot(m.x - m.stands.x, m.z - m.stands.z) < 1.3).length,
      // its head is so far before its middle when it hangs still
      to = { x: gate.x + gate.nx * 4.9, z: gate.z + gate.nz * 4.9 },
      dx = to.x - R.x,
      dz = to.z - R.z,
      d = hypot(dx, dz);
    R.n = there;
    R.home = d < 0.3;
    const go = R.home || there < 4 || this.open ? 0 : min(d + 0.15, 1.05 * min(1, there / 9));
    R.v += (go - R.v) * (1 - Math.exp(-dt * 1.5));
    if (d > 0.05) {
      R.x += (dx / d) * R.v * dt;
      R.z += (dz / d) * R.v * dt;
      R.roll += R.v * dt;
      const yaw = atan2(-dx, -dz);
      if (d > 3) R.yaw += clamp(wrap(yaw - R.yaw), -0.3 * dt, 0.3 * dt);
      else R.yaw += clamp(wrap(atan2(gate.nx, gate.nz) - R.yaw), -0.5 * dt, 0.5 * dt);
    }
    const s = sin(R.yaw),
      c = cos(R.yaw);
    R.crew.forEach((m, i) => {
      const side = i % 2 ? 1 : -1,
        back = -2.3 + (i >> 1) * 0.95,
        x = side * 1.02;
      m.stands = { x: R.x + c * x + s * back, z: R.z - s * x + c * back, yaw: R.yaw, v: 2.4 };
    });
    // drawn back, held, and let go: it goes as a pendulum goes
    if (R.home && !this.open && (there >= 4 || R.swing > 0)) {
      const was = R.swing;
      R.swing += (dt / STROKE) * (0.6 + 0.4 * min(1, there / 9));
      if (was < 0.78 && R.swing >= 0.78) {
        R.blows++;
        this.count.blows++;
        this.door -= 0.062 * (0.4 + 0.6 * min(1, there / 10)) * (0.85 + 0.3 * battle.r());
        this.struckAt = this.t;
        this.onBlow?.(R, this.door);
        if (this.door <= 0) this.#breaks();
      }
      if (R.swing >= 1) R.swing = 0;
    } else if (this.open) R.swing = max(0, R.swing - dt * 0.4);
    // how far back it is now: -1 drawn right back, 0 hanging, a little more than 0 when it meets the gate
    const k = R.swing;
    R.pull = k < 0.55 ? -0.5 + 0.5 * cos((k / 0.55) * 3.1416) : k < 0.78 ? -cos(((k - 0.55) / 0.23) * 1.5708) + 0.3 * ((k - 0.55) / 0.23) : 0.3 * (1 - (k - 0.78) / 0.22); // prettier-ignore
  }
  #breaks() {
    const { gate, battle } = this;
    this.broken = this.t;
    this.door = 0;
    this.onBreaks?.();
    // whoever stood behind it with a shoulder against it
    for (const m of battle.about(gate.x - gate.nx * 2, gate.z - gate.nz * 2, 3.5)) if (!m.top) battle.falls(m, -gate.nx, -gate.nz); // prettier-ignore
  }
  // ---- what is poured
  #pot(P, dt) {
    const { battle } = this,
      { r } = battle,
      up = P.crew.filter(m => m.serves === P && m.mode === 'fight' && !(m.flat > 0)).length;
    if (P.t >= 0) {
      P.t += dt;
      if (P.t > 0.45 + P.falls && P.t < POURS + P.falls && (P.drip = (P.drip ?? 0) - dt) < 0) {
        P.drip = 0.14;
        this.#scalds(P);
      }
      if (P.t > POURS + P.falls + 0.6) Object.assign(P, { t: -1, wait: 24, full: P.full - 1, torch: P.full > 1 || r() < 0.8 ? 0.6 + 1.4 * r() : null }); // prettier-ignore
      return;
    }
    if (P.torch != null && (P.torch -= dt) < 0) {
      // and a torch after it
      P.torch = null;
      if (this.E.fires) {
        this.E.fires.pool(P.over[0], P.over[1], 1.9);
        for (const m of battle.men) if (m.soaked > 0 && hypot(m.x - P.over[0], m.z - P.over[1]) < 3.2) this.E.fires.catches(m, 0.5); // prettier-ignore
        this.onTorch?.(P);
      }
    }
    if (!up || P.full <= 0) return;
    if (P.wait > 0) return void (P.wait -= dt * (up > 1 ? 1 : 0.5));
    // they wait until it is worth it
    let n = 0;
    for (const m of battle.men)
      if (m.side !== P.crew[0].side && (m.mode === 'fight') && !m.top && hypot(m.x - P.over[0], m.z - P.over[1]) < 1.9) n += m.ladder ? 1.3 : 1; // prettier-ignore
    if (n < (P.full > 1 ? 3 : 4)) return;
    P.t = 0;
    P.wait = 24;
    this.onPours?.(P);
  }
  #scalds(P) {
    const { battle } = this,
      { r } = battle,
      a = r() * 6.283,
      d = 1.25 * sqrt(r()),
      x = P.over[0] + cos(a) * d,
      z = P.over[1] + sin(a) * d;
    if (!this.slick.some(s => hypot(s.x - x, s.z - z) < 0.7))
      this.slick.push({ x, z, t: 0, r: 0.9 + 0.5 * r() });
    for (const m of battle.men) {
      if (m.top || (m.mode !== 'fight' && m.mode !== 'flee' && m.mode !== 'hurt')) continue;
      if (hypot(m.x - x, m.z - z) > 0.62 || (m.scald ?? -9) > this.t - 0.35) continue;
      m.scald = this.t;
      if (!(m.soaked > 0)) this.count.scalded++;
      m.soaked = 9;
      // a shield over the head keeps off the worst of it
      const n = (0.1 + 0.16 * r()) * (battle.boarded(m) && !m.serves ? 0.55 : 1);
      m.health -= n;
      m.heart -= n * 0.8;
      m.stun = max(m.stun ?? 0, 0.7 + 0.8 * r());
      this.onScald?.(m, n);
      if (m.mode === 'hurt') {
        if (m.health <= 0) battle.ends(m);
      } else if (m.health <= 0.1 && !m.ladder)
        battle.fell(m, { part: 'head', dx: 0, dz: 1 }, max(0, m.health), null);
      else if (m.ladder && r() < 0.45) this.#lets(m, [m.ladder.run.nx * 1.5, 0.2, m.ladder.run.nz * 1.5]);
    }
  }
  // ---- what those want who have something to do here: battle.js asks. True: that is all they want.
  wants(m, out, foe) {
    const S = m.storms,
      { r } = this.battle;
    if (!S) return false;
    const goes = (x, z, v, yaw = null) => {
      const X = x - m.x,
        Z = z - m.z,
        d = hypot(X, Z),
        w = min(v, d * 2.2);
      if (d > 0.12) ((out[0] = (X / d) * w), (out[1] = (Z / d) * w));
      out[2] = yaw !== null && d < 0.9 ? yaw : atan2(-X, -Z);
      return d;
    };
    if (S.kind === 'waits') {
      goes(S.x, S.z, 2.4, atan2(this.gate.nx, this.gate.nz));
      return true;
    }
    if (S.kind === 'climbs') {
      const L = S.ladder;
      if (m.ladder) return ((out[2] = m.yaw), true);
      // in a queue beside its foot, and up when it is their turn
      const q = this.battle.men.filter(o => o.storms?.ladder === L && !o.ladder && o.mode === 'fight' && o.storms.kind === 'climbs'), // prettier-ignore
        i = q
          .sort((a, b) => hypot(a.x - L.foot.x, a.z - L.foot.z) - hypot(b.x - L.foot.x, b.z - L.foot.z))
          .indexOf(m),
        p = this.at(
          L.run,
          L.u + (i ? (i % 2 ? 0.5 : -0.5) : 0),
          this.along(L.run, L.foot)[1] + 0.35 + i * 0.62,
        ),
        d = goes(p.x, p.z, 3, atan2(L.run.nx, L.run.nz));
      if (i === 0 && d < 0.55 && L.state === 'stands' && !(m.stun > 0) && !(m.flat > 0)) {
        const low = L.on.length ? min(...L.on.map(o => o.k)) : 1;
        if (low * L.long > GAP + 0.3) {
          m.ladder = L;
          m.k = 0.04;
          L.on.push(m);
          L.side = m.side;
        }
      }
      return true;
    }
    if (S.kind === 'holds') {
      const near = foe && foe.top === m.top && hypot(foe.x - m.x, foe.z - m.z) < (S.ours ? 30 : 7);
      if (near) return false; // as anybody fights
      if (S.ours) {
        // along the top, to wherever there are some of them; when it is theirs, down the steps in the tower beside the gate, and so to those behind it
        const other = this.battle.men.filter(q => q.side !== m.side && q.top === m.top && q.mode === 'fight')
          .sort((a, b) => hypot(a.x - m.x, a.z - m.z) - hypot(b.x - m.x, b.z - m.z))[0]; // prettier-ignore
        const { run: R } = S,
          p = other ?? this.at(R, this.#near(R), R.in * 0.3);
        if (goes(p.x, p.z, 2.4) < 1 && !other) this.#down(m);
        return true;
      }
      // to the ladder that is nearest, if anybody comes up it; otherwise to their own place at the edge
      let u = S.u,
        v = lip(S.run) - 0.08,
        best = 9;
      for (const L of this.ladders) {
        if (L.run !== S.run || (L.state !== 'stands' && L.state !== 'rises')) continue;
        const d = abs(L.u - S.u);
        if (d < best) ((best = d), (u = L.u + clamp(S.u - L.u, -1, 1) * 0.75), (v = lip(S.run)));
      }
      const p = this.at(S.run, u, v);
      goes(p.x, p.z, 2, atan2(-S.run.nx, -S.run.nz));
      return true;
    }
    if (S.kind === 'up') {
      // in at the foot of the tower beside the gate, and out at the top of the wall a little later. Whoever has houses in the way of that looks for the steps that are nearest
      const { gate: g } = this,
        R = S.run,
        e = this.#near(R),
        q = this.at(R, e, 0),
        side = (q.x - g.x) * -g.nz + (q.z - g.z) * g.nx > 0 ? 1 : -1,
        far = (S.t = (S.t ?? 0) + 1 / 30) > 12,
        u = clamp((m.x - R.x) * R.ux + (m.z - R.z) * R.uz, 2, R.L - 2),
        to = far ? this.at(R, u, R.in - 1.5) : { x: g.x - g.nx * 7 - g.nz * side * (g.half + 2), z: g.z - g.nz * 7 + g.nx * side * (g.half + 2) }, // prettier-ignore
        d = goes(to.x, to.z, 3);
      if ((d < (far ? 4 : 1.6) || S.t > 40) && (m.stairs = (m.stairs ?? 6 + 9 * r()) - 1 / 30) < 0)
        Object.assign(m, { top: R, lift: 0, stairs: null, storms: { kind: 'holds', run: R, u: far ? u : e, ours: true }, ...this.at(R, far ? u : e, 0) }); // prettier-ignore
      return true;
    }
    if (S.kind === 'in') {
      const { gate } = this,
        v = (m.x - gate.x) * gate.nx + (m.z - gate.z) * gate.nz,
        u = (m.x - gate.x) * -gate.nz + (m.z - gate.z) * gate.nx,
        to = v > 7 && abs(u) > gate.half - 1 ? 7.5 : -9;
      if (!this.rush && v > -1) {
        const row = 9.5 + 1.3 * (m.id % 4),
          far = S.side * (1 + 1.6 * m.hand);
        goes(gate.x + gate.nx * row - gate.nz * far, gate.z + gate.nz * row + gate.nx * far, 3.2, atan2(gate.nx, gate.nz)); // prettier-ignore
        return true;
      }
      if (v < -6 || (foe && !foe.top && hypot(foe.x - m.x, foe.z - m.z) < 4)) {
        if (v < -6) m.storms = null;
        return false;
      }
      goes(gate.x + gate.nx * to - gate.nz * S.side, gate.z + gate.nz * to + gate.nx * S.side, 3.6);
      return true;
    }
    return false;
  }
  // The end of a piece of the wall that is nearer to the gate: how far along it.
  #near(R) {
    const { gate: g } = this;
    return hypot(R.x - g.x, R.z - g.z) < hypot(R.x + R.ux * R.L - g.x, R.z + R.uz * R.L - g.z)
      ? 0.5
      : R.L - 0.5;
  }
  // Down through the tower: in at the top, and out at its foot a little later.
  #down(m) {
    const { gate: g } = this,
      side = (m.x - g.x) * -g.nz + (m.z - g.z) * g.nx > 0 ? 1 : -1;
    if ((m.stairs = (m.stairs ?? 5 + 2 * m.hand) - 1 / 30) > 0) return;
    Object.assign(m, { top: null, storms: null, stairs: null, x: g.x - g.nx * 7 - g.nz * side * (g.half + 2), z: g.z - g.nz * 7 + g.nx * side * (g.half + 2) }); // prettier-ignore
  }
  // ---- walls are in the way, and edges are edges
  keep(m) {
    if (m.ladder || m.sails || m.led) return;
    const R = m.top;
    if (R) {
      const [u, v] = this.along(R, m);
      m.lift = 0;
      const thrown = m.back > 0 || m.flat > 0 || m.stun > 0.3 || m.fire?.much > 0.3;
      if (v < R.in && (thrown || v < R.in - 0.6)) return this.#lets(m, [-R.nx * 1.9, 0.5, -R.nz * 1.9]);
      // on the outside there are teeth, and low places between them
      if (v > lip(R) + 0.04 && (m.back > 0 || m.fire?.much > 0.4) && this.battle.r() < 0.12) return this.#lets(m, [R.nx * 2.1, 1.1, R.nz * 2.1]); // prettier-ignore
      const a = clamp(u, 0.4, R.L - 0.4),
        b = clamp(v, R.in + 0.04, lip(R));
      if (a !== u || b !== v) Object.assign(m, this.at(R, a, b));
      // whoever runs goes down by the tower at the end of it
      if (m.mode === 'flee' && (u < 1.6 || u > R.L - 1.6)) m.mode = 'gone';
      return;
    }
    if (m.serves && this.pots.includes(m.serves)) return;
    for (const W of this.runs) {
      const [u, v] = this.along(W, m);
      if (u < -6 || u > W.L + 6 || abs(v) > W.foot + 0.35) continue;
      const k = v < 0 ? W.in - 0.5 - v : W.foot + 0.35 - v;
      m.x += W.nx * k;
      m.z += W.nz * k;
    }
    const { gate } = this,
      X = m.x - gate.x,
      Z = m.z - gate.z,
      v = X * gate.nx + Z * gate.nz,
      u = X * -gate.nz + Z * gate.nx;
    if (abs(v) < 7 && abs(u) < 18) {
      // the towers to both sides of it
      if (abs(u) > gate.half - 0.4 && v < 6.6 && v > -5.6) {
        if (abs(u) < gate.half + 1.5) {
          const k = (gate.half - 0.4) * (u < 0 ? -1 : 1) - u;
          m.x += -gate.nz * k;
          m.z += gate.nx * k;
        } else {
          const k = (v > 0 ? 6.9 : -5.9) - v;
          m.x += gate.nx * k;
          m.z += gate.nz * k;
        }
      }
      if (!this.open && abs(v) < 0.8) {
        const k = (v < 0 ? -0.8 : 0.8) - v;
        m.x += gate.nx * k;
        m.z += gate.nz * k;
      }
    }
  }
  // Somebody up there who runs: along, away from whoever is after them.
  away(m, out) {
    const R = m.top,
      [u] = this.along(R, m),
      foe = this.battle.men.filter(q => q.side !== m.side && q.top === R && q.mode === 'fight').map(q => this.along(R, q)[0]).sort((a, b) => abs(a - u) - abs(b - u))[0], // prettier-ignore
      e = foe === undefined ? (u < R.L / 2 ? -1 : 1) : foe > u ? -1 : 1;
    out[0] = R.ux * e * 3.4;
    out[1] = R.uz * e * 3.4;
    out[2] = atan2(-out[0], -out[1]);
  }
  // Where a stone meets the wall, or the doors: engines.js asks. True: it goes no further.
  stops(o, X, Z) {
    for (const W of this.runs) {
      const [u, v] = this.along(W, { x: X, z: Z });
      if (u < -4 || u > W.L + 4 || v > W.foot || v < W.in - 0.3) continue;
      const top = this.up(...Object.values(this.at(W, clamp(u, 0.5, W.L - 0.5), 0))) + 1.1;
      if (o.y - o.r > top) continue;
      return { nx: W.nx, nz: W.nz, run: W, u };
    }
    return null;
  }
}
const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853);

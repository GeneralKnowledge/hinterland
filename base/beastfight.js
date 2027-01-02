// Two cocks, or two dogs, set at each other in a ring: every step of it, and how it ends.
//   const f = new BeastFight(seed, 'cocks', { big, quick, game }, { ... })     game: how much one of them bears before it has had enough, all 0 to 1
//   f.step(dt)      f.men[i].look is what bodies.js draws, round the middle of the ring; f.news what there is to be heard; f.over { won, how: 'ran' | 'dead' | 'yielded', t }
//   f.ends()        all of it at once, for whoever is not looking: the same as it would have been seen
// The same number is the same fight. What lands is what meets: a spur where the other bird is just then, a jaw where the other's neck is. Being quick, fresh and big decides
// when somebody moves, how high and how hard, and nothing else decides.
// How cocks do it (circling, pretending to peck, the hackle, the leap with both feet in front) and dogs (stiff legs, up against each other, the neck, the back): base/ANIMALS.md.
import { hash } from './random.js';

const { sin, cos, max, min, abs, hypot, atan2, exp, PI, sign, sqrt } = Math,
  STEP = 1 / 50,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  soft = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, // prettier-ignore
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI));
export const WIDE = 2.25, // how far from the middle they can get
  LONG = 170; // seconds, after which whoever is worse off turns away
export const COATS = {
  // back and hackle, breast and tail, face, beak and legs, eyes and spurs, the under row of the hackle
  gamecock: [
    [0x8f3a10, 0x15211c, 0x8a1a12, 0x9a8650, 0x120e0b, 0xb8661c],
    [0xb8944e, 0x201c1a, 0x8a1a12, 0x8a8f78, 0x120e0b, 0xd8c08a],
    [0x1c1917, 0x24201d, 0x741612, 0x3a3a34, 0x0c0a09, 0x3b2c22],
    [0x9a948a, 0x5a3a2c, 0x8a1a12, 0xa89458, 0x120e0b, 0xcfc8ba],
  ],
};
// Where the parts of a cock are that strike and are struck: the hips, the two bones of a leg (KINDS.gamecock), and the breast.
const HIP = [0.215, 0.012],
  THIGH = 0.1,
  SHANK = 0.1,
  BREAST = 0.27;

// What becomes slowly of what is wanted: every number of a pose goes there at its own pace.
const eases = (P, to, dt) => {
  for (const k in to) {
    const [v, f = 9] = to[k].length ? to[k] : [to[k]];
    P[k] = (P[k] ?? 0) + (v - (P[k] ?? 0)) * (1 - exp(-f * dt));
  }
};

export class BeastFight {
  constructor(seed, kind, a, b) {
    Object.assign(this, { seed: seed % 999983, kind, t: 0, n: 0, left: 0, news: [], over: null, phase: 'set', since: 0 }); // prettier-ignore
    const dog = kind === 'dogs';
    this.men = [a, b].map((o, i) => {
      const s = i ? 1 : -1,
        size = dog ? 0.98 + 0.2 * o.big : 0.98 + 0.18 * o.big;
      return { i, o, size, hp: 1, wind: 1, x: s * (dog ? 1.35 : 0.95), z: s * 0.1, y: 0, vx: 0, vz: 0, vy: 0, yaw: (s * PI) / 2, act: 'stands', at: 0, step: i * 1.7, P: {}, marks: 0, off: this.r() * 9, look: { kind: dog ? 'dog' : 'gamecock', id: `ring${i}`, size, coat: i && o.coat !== undefined && o.coat === a.coat ? (o.coat + 1) % 4 : (o.coat ?? i), seed: hash(this.seed, i, 2361), head: 0 } }; // prettier-ignore
    });
    this.men.forEach((m, i) => (m.foe = this.men[1 - i]));
    this.turn = this.r() < 0.5 ? 1 : -1;
    this.dog = dog;
    this.men.forEach(m => this.#looks(m, STEP));
  }
  r() {
    return hash(this.seed, this.n++, 2360);
  }
  says(what, m, hard = 0, at = null) {
    this.news.push({ what, who: m.i, hard, at });
  }
  step(dt) {
    this.left += min(dt, 0.25);
    while (this.left >= STEP) {
      this.left -= STEP;
      this.#step(STEP);
    }
  }
  ends() {
    for (let i = 0; i < 300 / STEP && !this.over; i++) {
      this.#step(STEP);
      this.news.length = 0;
    }
    return (this.over ??= { won: +(this.men[1].hp > this.men[0].hp), how: 'ran', t: this.t });
  }
  phases(p, long = 0) {
    this.phase = p;
    this.since = 0;
    this.long = long;
  }
  acts(m, act) {
    m.act = act;
    m.at = 0;
  }
  #step(dt) {
    this.t += dt;
    this.since += dt;
    const [a, b] = this.men;
    this.D = hypot(b.x - a.x, b.z - a.z) || 1e-6;
    for (const m of this.men) {
      m.at += dt;
      const far = 1 - m.o.quick * 0.2;
      m.wind = min(1, m.wind + dt * (this.phase === 'circles' ? 0.05 : 0.012) * (0.6 + 0.4 * m.hp) * far);
      m.to = atan2(-(m.foe.x - m.x), -(m.foe.z - m.z)); // the way to look at the other one
      m.hp -= dt * 0.0011 * m.marks; // it bleeds
    }
    if (this.dog) this.#dogs(dt);
    else this.#cocks(dt);
    for (const m of this.men) this.#moves(m, dt);
    this.#apart();
    for (const m of this.men) this.#looks(m, dt);
  }
  // whoever wants to be somewhere: m.go [x, z] a second, in the ring's own directions
  #moves(m, dt) {
    const air = m.y > 0 || m.vy > 0,
      [gx, gz] = m.go ?? [0, 0];
    if (!air) {
      const k = 1 - exp(-(m.grip ?? 9) * dt);
      m.vx += (gx - m.vx) * k;
      m.vz += (gz - m.vz) * k;
      const w = m.face ?? m.to;
      m.yaw += clamp(wrap(w - m.yaw) * (1 - exp(-8 * dt)), -9 * dt, 9 * dt);
    } else {
      m.vy -= (m.act === 'flies' && m.vy < 0.6 ? 6.2 : 8.5) * dt; // the wings carry it a little
      m.y += m.vy * dt;
      if (m.y <= 0) {
        m.y = m.vy = 0;
        m.vx *= 0.35;
        m.vz *= 0.35;
        this.says('lands', m, 0.2);
      }
    }
    m.x += m.vx * dt;
    m.z += m.vz * dt;
    m.x = clamp(m.x, -WIDE, WIDE);
    m.z = clamp(m.z, -WIDE, WIDE);
    const v = hypot(m.vx, m.vz);
    m.v = air ? 0 : v;
    if (!air) m.step += dt * (this.dog ? (v < 1.6 ? v * 5.2 : 6 + v * 1.6) : v * 13);
  }
  // Two bodies are not in the same place, unless one is over the other.
  #apart() {
    const [a, b] = this.men,
      dx = b.x - a.x,
      dz = b.z - a.z,
      d = hypot(dx, dz) || 1e-6,
      wide = this.dog ? (this.near ?? 0.62) : abs(a.y - b.y) > 0.24 ? 0.07 : 0.2 * a.size;
    if (d >= wide) return;
    const k = (wide - d) / 2 / d;
    for (const [m, s] of [[a, -1], [b, 1]]) ((m.x += s * dx * k), (m.z += s * dz * k)); // prettier-ignore
  }
  // so far along the line to the other one and so far across it
  way(m, on, by = 0) {
    const c = cos(m.to),
      s = sin(m.to);
    return [-s * on + c * by, -c * on - s * by];
  }
  finish(won, how) {
    if (this.over) return;
    this.over = { won, how, t: this.t };
    const W = this.men[won],
      L = W.foe;
    this.says('over', W);
    this.acts(W, 'wins');
    this.acts(L, how === 'dead' ? 'dead' : how === 'yielded' ? 'yields' : 'flees');
  }

  // ---------------------------------------------------------------- cocks
  #cocks(dt) {
    const { men, D, phase } = this,
      [a, b] = men;
    if (this.over) return this.#after(dt);
    for (const m of men) m.go = [0, 0];
    if (phase === 'set') {
      if (this.since > 1.4) this.phases('circles', 3.5 + 4 * this.r());
      return;
    }
    if (this.t > LONG) return this.finish(+(b.hp + 0.3 * b.wind > a.hp + 0.3 * a.wind), 'ran');
    if (phase === 'circles') {
      const u = this.since / this.long,
        want = 0.92 - 0.36 * u;
      for (const m of men) {
        const by = this.turn * (0.2 + 0.12 * sin(this.t * 0.9 + m.off)),
          still = m.act === 'pecks';
        m.go = still ? [0, 0] : this.way(m, 1.1 * (D - want) * 0.5, by);
        if (still && m.at > 0.5 + 0.5 * m.o.quick) this.acts(m, 'stands');
        // it pretends that there is something to eat
        else if (!still && u < 0.8 && this.r() < 0.35 * dt) this.acts(m, 'pecks');
        if (still && m.foe.act !== 'pecks' && m.foe.wind > 0.4 && D < 0.85 && this.r() < 0.5 * dt * m.foe.o.quick) return this.#up(m.foe); // prettier-ignore
      }
      if (u > 1) (men.forEach(m => this.acts(m, 'faces')), this.phases('faces', 0.5 + 1.6 * this.r()));
      return;
    }
    if (phase === 'faces') {
      for (const m of men) m.go = this.way(m, 1.6 * (D - 0.4) * 0.5, 0.05 * this.turn);
      if (this.since < this.long || D > 0.5) return;
      // whoever is fresher and quicker goes first, but not always
      const w = m => m.o.quick * 0.6 + m.wind * 0.7 + 0.5 * this.r();
      return this.#up(w(a) > w(b) ? a : b);
    }
    if (phase === 'flies') {
      for (const m of men) {
        if (m.act === 'waits' && m.at > m.late) (m.wind > 0.12 || this.r() < 0.4) && !m.foe.done ? this.#leaps(m) : this.acts(m, 'ducks'); // prettier-ignore
        if (m.act === 'flies') this.#spurs(m);
        if (m.act === 'flies' && !m.y && m.at > 0.1) (this.acts(m, 'lands'), (m.done = true));
        if (m.act === 'ducks') m.go = this.way(m, -0.25, 0.3 * this.turn);
      }
      if (men.some(m => m.y || (!m.done && m.act !== 'ducks')) || this.since < 0.4) return;
      const low = men.find(m => this.#beaten(m));
      if (low) return this.finish(low.foe.i, low.hp <= 0 ? 'dead' : 'ran');
      const fresh = (a.wind + b.wind) / 2,
        u = this.r();
      if (this.row++ < 5 && u < 0.2 + 0.62 * fresh) return this.#up(this.r() < 0.5 + 0.25 * (a.wind - b.wind) ? a : b); // prettier-ignore
      if (u > 0.72 - 0.25 * (1 - fresh)) return this.#locks();
      men.forEach(m => this.acts(m, 'stands'));
      this.turn = this.r() < 0.5 ? 1 : -1;
      return this.phases('circles', 1.4 + 3.5 * (1 - fresh) + 1.5 * this.r());
    }
    if (phase === 'locks') {
      // one has the other by the hackle and beats it with its wings; or they are too tired for either, and lean on each other
      const m = this.has;
      m.go = this.way(m, 1.2 * (D - 0.27), 0.12 * sin(this.t * 7));
      m.foe.go = this.way(m.foe, -0.35, 0.2 * this.turn);
      if (!this.rest && (this.beat -= dt) < 0) {
        this.beat = 0.34 + 0.2 * this.r();
        this.#hurts(m.foe, 0.007 + 0.012 * m.o.big * m.wind, [m.foe.x, 0.36, m.foe.z], 0.25);
        m.wind = max(0, m.wind - 0.02);
      }
      if (this.since < this.long) return;
      const low = this.#beaten(m.foe) ? m.foe : null;
      if (low) return this.finish(low.foe.i, low.hp <= 0 ? 'dead' : 'ran');
      if (m.wind > 0.3) return this.#up(m);
      men.forEach(m => this.acts(m, 'stands'));
      this.phases('circles', 2 + 3 * this.r());
    }
  }
  #beaten(m) {
    return m.hp < 0.45 * (1 - m.o.game) ** 1.8 || m.hp <= 0;
  }
  #locks() {
    const [a, b] = this.men;
    this.has = a.hp + 0.4 * a.o.big + 0.5 * this.r() > b.hp + 0.4 * b.o.big + 0.5 * this.r() ? a : b;
    this.rest = (a.wind + b.wind) / 2 < 0.28;
    this.acts(this.has, this.rest ? 'leans' : 'holds');
    this.acts(this.has.foe, this.rest ? 'leans' : 'held');
    this.beat = 0.2;
    this.phases('locks', this.rest ? 2 + 2 * this.r() : 0.8 + 1.4 * this.r());
  }
  // The first one leaves the ground; the other sees it, and needs a moment.
  #up(m) {
    if (this.phase !== 'flies') this.row = 0;
    this.phases('flies');
    for (const q of this.men) q.done = false;
    this.#leaps(m);
    this.acts(m.foe, 'waits');
    m.foe.late = 0.05 + 0.17 * (1 - m.foe.o.quick) + 0.12 * (1 - m.foe.wind) + 0.08 * this.r();
  }
  #leaps(m) {
    this.acts(m, 'flies');
    m.hit = [false, false];
    m.vy = 1.55 + 0.75 * m.wind + 0.75 * m.o.quick - 0.15 * m.o.big + 0.35 * this.r() - 0.3 * (1 - m.hp);
    const on = min(1.6, 0.5 + 1.3 * (this.D - 0.2));
    [m.vx, m.vz] = this.way(m, on, 0.35 * (this.r() - 0.5));
    m.y = 1e-4;
    m.long = (2 * m.vy) / 7.4; // about when it is down again
    m.wind = max(0, m.wind - 0.075);
    this.says('leaps', m, 0.4 + 0.3 * m.wind);
  }
  // The feet while it is up: both forwards, one a little after the other, spurs in front. [thigh, knee] and where each foot is.
  kick(m, j) {
    const u = m.at / m.long,
      at = m.at / (0.8 - 0.45 * m.o.quick), // whoever is quick has them out sooner
      out = soft(0.2 + 0.12 * j, 0.36 + 0.12 * j, at) * (1 - soft(0.7, 0.92, u)),
      tuck = soft(0, 0.2, u) * (1 - out) * (1 - soft(0.8, 1, u));
    return { out, a: 0.35 + 0.75 * tuck + 1.35 * out, b: 0.6 + 1.25 * tuck - 0.42 * out };
  }
  foot(m, j) {
    const { a, b } = this.kick(m, j),
      p = m.P.pitch ?? 0,
      y0 = HIP[0] - THIGH * cos(a) - SHANK * cos(a - b),
      f0 = -HIP[1] + THIGH * sin(a) + SHANK * sin(a - b), // forwards
      y = HIP[0] + (y0 - HIP[0]) * cos(p) + (f0 + HIP[1]) * sin(p),
      f = -HIP[1] + (f0 + HIP[1]) * cos(p) - (y0 - HIP[0]) * sin(p),
      k = m.size,
      s = (j ? -1 : 1) * 0.042 * k;
    return [
      m.x - sin(m.yaw) * f * k + cos(m.yaw) * s,
      m.y + y * k,
      m.z - cos(m.yaw) * f * k - sin(m.yaw) * s,
    ];
  }
  #spurs(m) {
    for (const j of [0, 1]) {
      if (m.hit[j] || this.kick(m, j).out < 0.6) continue;
      const [x, y, z] = this.foot(m, j),
        q = m.foe,
        dy = (y - q.y - BREAST * q.size) / (0.16 * q.size),
        d = hypot(x - q.x, z - q.z) / (0.135 * q.size);
      if (hypot(dy, d) > 1) continue;
      m.hit[j] = true;
      // from above it goes in, from below it is only a kick
      const over = clamp(0.5 + 1.6 * (m.y - q.y) + 0.25 * dy),
        hard = clamp(0.25 + 0.55 * over + 0.2 * m.o.big);
      this.#hurts(q, 0.04 * hard * (0.6 + 0.8 * m.o.big) * (0.6 + 0.4 * m.wind), [x, y, z], hard);
      if (over > 0.72 && this.r() < 0.4) q.marks++;
      q.vx += -sin(m.yaw) * 0.2 * hard;
      q.vz += -cos(m.yaw) * 0.2 * hard;
      if (q.y) q.vy -= 0.5 * over;
    }
  }
  #hurts(m, n, at, hard) {
    m.hp -= n;
    m.jolt = 1;
    this.says('hit', m, hard, at);
  }

  // ---------------------------------------------------------------- dogs
  #dogs(dt) {
    const { men, D, phase } = this,
      [a, b] = men;
    if (this.over) return this.#after(dt);
    for (const m of men) ((m.go = [0, 0]), (m.face = null), (m.grip = 9));
    if (phase === 'set') {
      this.near = 0.9;
      if (this.since < 0.1) men.forEach(m => this.acts(m, 'strains'));
      if ((this.beat = (this.beat ?? 0.3) - dt) < 0) ((this.beat = 0.5 + 0.6 * this.r()), this.says('snarls', men[+(this.r() < 0.5)], 0.6)); // prettier-ignore
      if (this.since > 2.6) (men.forEach(m => this.acts(m, 'runs')), this.phases('runs'));
      return;
    }
    if (this.t > LONG) return this.finish(+(b.hp + 0.3 * b.wind > a.hp + 0.3 * a.wind), 'ran');
    if (phase === 'runs') {
      this.near = 0.5;
      for (const m of men) ((m.go = this.way(m, 3.2 + 1.6 * m.o.quick)), (m.grip = 5));
      if (D < 1.3) this.#rears();
      return;
    }
    if (phase === 'rears') {
      // breast against breast, each with its mouth where the other's neck might be
      this.near = 0.84 - 0.44 * min(1, (a.P.tip + b.P.tip) / 2);
      const p = q => q.wind * 0.6 + q.o.big + 0.25 * q.hp,
        shove = 0.5 * (p(a) - p(b)) + 0.25 * sin(this.t * 3.1 + a.off);
      for (const m of men) {
        m.go = this.way(m, 2.4 * (D - 0.46) * 0.5 + (m === a ? shove : -shove), 0.12 * this.turn);
        m.wind = max(0, m.wind - 0.05 * dt);
        // the head goes to and fro, and whoever is quick follows the other's neck with it
        const own = sin(this.t * (3 + 2.2 * m.o.quick) + m.off) * 0.9;
        m.side = (m.side ?? 0) + (own - (m.side ?? 0)) * (1 - exp(-7 * dt));
        m.bite = (m.bite ?? 0.4) - dt * (0.7 + 0.8 * m.o.quick * (0.4 + 0.6 * m.wind));
        if (m.bite > 0) continue;
        m.bite = 0.5 + 0.35 * this.r();
        // its mouth is there; the neck lies open on the side the other one has turned away from
        const gap = abs(m.side - -m.foe.side * 0.75);
        if (gap > 0.85) this.says('snaps', m, 0.4);
        else {
          this.#hurts(m.foe, 0.012 + 0.016 * m.o.big * (1 - 0.6 * gap), this.neck(m.foe), 0.45);
          if (gap < 0.5) m.close = (m.close ?? 0) + 1;
        }
      }
      const w = men.find(m => m.close > 1);
      if (w) return this.#grips(w);
      if (this.since < this.long) return;
      men.forEach(m => this.acts(m, 'stiff'));
      this.turn = -this.turn;
      this.phases('circles', 1 + 2.4 * this.r() + 2.5 * (1 - (a.wind + b.wind) / 2));
      return;
    }
    if (phase === 'grips' || phase === 'pins') {
      const m = this.has,
        q = m.foe,
        pins = phase === 'pins';
      this.near = pins ? 0.42 : 0.52;
      const pull = 0.35 * sin(this.t * 2.6 + m.off);
      // the side of the neck is what it has, so the other one stands turned away from it
      if (!pins) ((q.face = q.to - 0.6 * this.side), (m.face = m.to - 0.12 * this.side));
      m.go = this.way(m, 2 * (D - (pins ? 0.5 : 0.58)) - 0.1 - pull, 0.25 * this.turn);
      q.go = pins ? this.way(q, 0.15 - pull) : this.way(q, -0.3 + pull, 0.3 * this.turn);
      m.wind = max(0, m.wind - 0.028 * dt);
      q.wind = max(0, q.wind - 0.036 * dt);
      if ((this.beat -= dt) < 0) {
        this.beat = 0.42 + 0.3 * this.r();
        this.#hurts(q, (pins ? 0.017 : 0.012) * (0.6 + 0.8 * m.o.big) * (0.5 + 0.5 * m.wind), this.neck(q), pins ? 0.5 : 0.4); // prettier-ignore
        if (this.r() < 0.12) q.marks++;
        if (this.r() < 0.4) this.says('yelps', q, 0.5);
      }
      if (this.#beaten(q)) return this.finish(m.i, q.hp <= 0 ? 'dead' : pins || q.o.game > 0.5 ? 'yielded' : 'ran'); // prettier-ignore
      if (this.since < this.long) return;
      // over on its back with it, if there is the weight for that; or the other one tears itself away
      const heave = m.o.big + 0.5 * m.wind - q.o.big - 0.4 * q.wind + 0.7 * (this.r() - 0.4);
      if (!pins && heave > 0.05) {
        this.acts(m, 'pins');
        this.acts(q, 'pinned');
        this.says('falls', q, 0.6);
        return this.phases('pins', 1.6 + 2.4 * this.r());
      }
      if (this.r() < 0.35 && m.wind > 0.25 && q.wind > 0.25) return this.#rears();
      men.forEach(m => this.acts(m, 'stiff'));
      return this.phases('circles', 1.2 + 2 * this.r() + 3 * (1 - (a.wind + b.wind) / 2));
    }
    if (phase === 'circles') {
      this.near = 0.8;
      for (const m of men) m.go = this.way(m, 0.8 * (D - 1.25) * 0.5, 0.42 * this.turn);
      if ((this.beat = (this.beat ?? 0) - dt) < 0) ((this.beat = 0.7 + this.r()), this.says('snarls', men[+(this.r() < 0.5)], 0.5)); // prettier-ignore
      if (this.since > this.long) (men.forEach(m => this.acts(m, 'runs')), this.phases('runs'));
    }
  }
  neck(m) {
    const f = 0.34 * m.size;
    return [m.x - sin(m.yaw) * f, m.act === 'rears' ? 0.95 : m.act === 'pinned' ? 0.16 : 0.52, m.z - cos(m.yaw) * f]; // prettier-ignore
  }
  #rears() {
    for (const m of this.men) (this.acts(m, 'rears'), (m.close = 0), (m.bite = 0.3 + 0.3 * this.r()));
    this.says('meets', this.men[0], 0.7);
    this.phases('rears', 1.3 + 1.8 * this.r());
  }
  #grips(m) {
    this.has = m;
    this.side = m.side > 0 ? 1 : -1;
    this.acts(m, 'holds');
    this.acts(m.foe, 'held');
    this.beat = 0.3;
    this.phases('grips', 1.4 + 2.2 * this.r());
  }

  // ---------------------------------------------------------------- and afterwards
  #after(dt) {
    const L = this.men[1 - this.over.won],
      W = L.foe,
      s = this.t - this.over.t,
      { D } = this;
    this.near = 0.62;
    L.go = W.go = [0, 0];
    L.face = W.face = null;
    if (L.act === 'flees') {
      // round the ring, and then into a corner of it with its back to everybody
      const a = atan2(L.z, L.x) + 0.8 * this.turn,
        v = (this.dog ? 3.4 : 2) * (s < 2.4 ? 1 : 0),
        to = [cos(a) * (WIDE - 0.15) - L.x, sin(a) * (WIDE - 0.15) - L.z],
        l = hypot(...to) || 1;
      if (s < 2.4) L.go = to.map(q => (q / l) * v);
      L.face = s < 2.4 ? atan2(-L.go[0], -L.go[1]) : atan2(-L.x, -L.z);
      if (s < 1.8 && D > 0.7) W.go = this.way(W, this.dog ? 2.8 : 1.7);
    } else if (this.dog && L.act === 'yields' && s < 6) W.go = this.way(W, 1.2 * (D - 0.62), 0.1);
    if (!this.dog && s > 2.2 && W.act === 'wins') (this.acts(W, 'crows'), this.says('beats', W, 0.6));
    if (W.act === 'crows' && W.at > 1.3 && !this.crowed) ((this.crowed = true), this.says('crows', W, 1));
    if (this.dog && s > 1 && !this.crowed) ((this.crowed = true), this.says('barks', W, 1));
  }

  // ---------------------------------------------------------------- what all that looks like
  #looks(m, dt) {
    m.jolt = max(0, (m.jolt ?? 0) - 4 * dt);
    this.dog ? this.#dog(m, dt) : this.#cock(m, dt);
    Object.assign(m.look, {
      x: m.x,
      y: m.y + (m.P.lies ?? 0) * m.size,
      z: m.z,
      yaw: m.yaw,
      v: m.v ?? 0,
      step: m.step,
    });
  }
  #cock(m, dt) {
    const { P, look: l, act, at } = m,
      t = this.t + m.off,
      hot = this.phase !== 'set' && !(act === 'flees' || act === 'yields') && !(this.over && act !== 'wins'),
      near = this.D < 0.8,
      tired = 1 - m.wind;
    let to = { pitch: 0.12, nod: 0.1, peck: 0, turn: 0, fold: 1, rise: 0, flap: 0, bank: 0, sink: 0.012 + 0.02 * tired, wide: 0.02, fall: [0, 7], tilt: 0 }; // prettier-ignore
    const up = hot && (near || act === 'faces' || act === 'flies') ? 1 : 0,
      set = o => (to = { ...to, ...o });
    if (act === 'pecks') set({ nod: 1.9 + 0.25 * sin(t * 21), pitch: -0.22, peck: [0.9, 14], sink: 0.03 });
    else if (act === 'stands' && this.phase === 'circles') {
      // the wing on that side hangs down to the sand, and it goes round the other one sideways
      set({ nod: 0.45 + 0.12 * sin(t * 3), pitch: 0.02, bank: -0.12 * this.turn, sink: 0.025, fold: 0.86, rise: -0.9, turn: 0.12 * sin(t * 1.7) }); // prettier-ignore
    } else if (act === 'faces') {
      // beak to beak, up and down together like a thing in a mirror
      const u = sin(this.t * 5.2) * 0.35 + sin(this.t * 8.3) * 0.16;
      set({
        nod: [0.95 + u, 16],
        pitch: -0.1 - 0.12 * u,
        sink: 0.045,
        fold: 0.8,
        rise: -0.7,
        tilt: 0.1 * sin(t * 2),
      });
    } else if (act === 'waits') set({ nod: 0.6, pitch: 0.05, sink: [0.06, 20], fold: [0.4, 14] });
    else if (act === 'flies') {
      const u = clamp(at / m.long);
      set({ pitch: [0.35 + 0.62 * soft(0.1, 0.4, u) - 0.5 * soft(0.75, 1, u), 22], nod: [0.25 + 0.5 * soft(0.3, 0.5, u), 16], fold: [0, 30], rise: [0.55, 18], flap: [1.05, 20], sink: 0, wide: 0.12, peck: 0.3 }); // prettier-ignore
    } else if (act === 'lands')
      set({ pitch: 0.05, nod: 0.5, fold: [0.35, 10], rise: 0.2, flap: 0.35, sink: [0.055, 24], wide: 0.16 }); // prettier-ignore
    else if (act === 'ducks')
      set({ pitch: [-0.3, 16], nod: [1.5, 16], sink: [0.075, 18], fold: 0.7, rise: -0.4, wide: 0.12 });
    else if (act === 'holds')
      set({ pitch: 0.12 + 0.1 * sin(t * 9), nod: [1.05 + 0.2 * sin(t * 11), 18], peck: 0.5, fold: [0.12, 14], rise: 0.35, flap: [0.8, 12], sink: 0.02, wide: 0.12 }); // prettier-ignore
    else if (act === 'held')
      set({ pitch: -0.25, nod: [1.55 + 0.15 * sin(t * 10), 18], bank: 0.2 * sin(t * 6), fold: 0.45, rise: -0.1, flap: 0.3, sink: 0.05, wide: 0.18, tilt: 0.4 * sin(t * 7) }); // prettier-ignore
    else if (act === 'leans')
      set({ pitch: -0.05, nod: 0.75 + 0.05 * sin(t * 2.4), sink: 0.05, fold: 0.82, rise: -0.8, turn: 0.5 * (m.i ? 1 : -1), wide: 0.1 }); // prettier-ignore
    else if (act === 'flees')
      set({ pitch: 0, nod: 0.35, sink: 0.03, fold: at < 2.4 ? 0.7 : 1, flap: 0.5, rise: 0 });
    else if (act === 'dead') {
      const kicks = max(0, 1 - at / 2.6);
      set({ fall: [1, 6], nod: [0.9 + 0.3 * kicks * sin(t * 13), 9], fold: [0.35 + 0.3 * (1 - kicks), 8], rise: 0.1, flap: [0.7 * kicks, 12], wide: 0.1, sink: 0 }); // prettier-ignore
    } else if (act === 'crows') {
      // it beats its wings against itself, stretches, and says so
      const c = soft(1.1, 1.4, at) * (1 - soft(2.7, 3, at));
      set({ pitch: [0.5 - 0.1 * c, 9], nod: [-0.15 + 0.35 * c, 9], peck: [-0.45 * c, 9], fold: at < 1.1 ? [0.1, 14] : [1, 8], rise: 0.3, flap: at < 1.1 ? [1, 14] : 0, sink: 0 }); // prettier-ignore
    } else if (act === 'wins') set({ pitch: 0.3, nod: 0 });
    eases(P, to, dt);
    const beat = act === 'flies' || act === 'lands' ? 58 : act === 'dead' ? 34 : 46;
    m.wing = (m.wing ?? 0) + dt * beat;
    // the feet stay on the sand however low it stands
    let legs;
    if (act === 'flies')
      legs = [0, 1].map(j => { const { a, b } = this.kick(m, j); return [a, b, P.wide]; }); // prettier-ignore
    else if (act === 'dead')
      legs = [0, 1].map(j => [0.7 + 0.5 * max(0, 1 - at / 2.6) * sin(t * 15 + 2.6 * j), 1 + 0.4 * sin(t * 12 + j) * max(0, 1 - at / 2.6), P.wide]); // prettier-ignore
    else {
      const long = clamp(HIP[0] - P.sink - 0.015, 0.1, 0.199),
        k = Math.acos(clamp(long / 2 / THIGH)), // both bones are about as long
        amp = min(0.62, 0.55 * (m.v ?? 0));
      legs = [0, 1].map(j => {
        const u = m.step + (j ? PI : 0),
          up = max(0, cos(u)) * min(1, 3 * amp);
        return [k + amp * sin(u) + 0.7 * up - P.pitch, 2 * k + 1.15 * up, P.wide];
      });
    }
    const jolt = m.jolt * 0.35;
    Object.assign(l, { head: (m.flare = clamp((m.flare ?? 0) + (up ? 5 : -2.5) * dt)) > 0.5 ? 1 : 0, pitch: P.pitch + jolt * 0.5, nod: P.nod - jolt, peck: P.peck, look: P.turn, tilt: P.tilt, fold: clamp(P.fold), rise: P.rise, flap: P.flap, beat: m.wing, bank: P.bank, fall: P.fall < 0.02 ? 0 : P.fall, legs, low: 0, jaw: 0, hop: -P.sink * m.size * (P.fall < 0.5 ? 1 : 0) }); // prettier-ignore
  }
  #dog(m, dt) {
    const { P, look: l, act, at } = m,
      t = this.t + m.off,
      side = m.i ? -this.side : this.side,
      to = { tip: 0, bank: 0, lies: act === 'pinned' || act === 'yields' ? 0.03 : 0 }; // the neck is thinner than the back: on its back it would hang into the sand
    if (act === 'rears') {
      to.tip = [1.02 + 0.08 * sin(t * 3.3), 9];
      to.bank = [0.16 * (m.side ?? 0), 8];
    } else if (act === 'dead') l.fall = clamp((l.fall ?? 0) + 2.4 * dt);
    eases(P, to, dt);
    const doing = { strains: 'snarls', stiff: 'snarls', rears: 'grapples', holds: 'shakes', held: 'heldby', pins: 'standsover', pinned: 'pinned', yields: 'pinned', flees: at > 2.4 ? 'cowers' : undefined, wins: at > 0.6 ? 'stiffens' : undefined }[act]; // prettier-ignore
    if (doing !== l.doing) l.began = this.t;
    Object.assign(l, { doing, did: doing ? this.t - (l.began ?? 0) : undefined, long: undefined, side: act === 'rears' ? 1 : side || 1, turns: m.side ?? 0, tip: P.tip, bank: P.bank, low: 0, lie: 0, look: 0, tail: act === 'flees' ? 0 : 0.7, jaw: 0.4 * m.jolt, gives: act === 'yields' ? 1 : 0 }); // prettier-ignore
  }
}
// How likely it is that the first of the two wins, for whoever sets a price: found by letting a few thousand of them fight.
const SCALES = { cocks: { big: 5.1, quick: 2.3, game: 3.3 }, dogs: { big: 3.2, quick: 5.1, game: 1.3 } };
export const chance = (kind, a, b) =>
  1 / (1 + exp(-Object.entries(SCALES[kind]).reduce((s, [k, v]) => s + v * (a[k] - b[k]), 0)));

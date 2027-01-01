// Herons: one bird by itself at the edge of the water, so still that it is taken for a post. It stands, looks, wades a few slow steps, leans
// out over the water, and stabs; what it has caught goes down head first. Whoever comes near sends it up with a croak, on slow wings, to another
// place along the shore. In the dark they sit in trees, and in spring by day also on their nests in the tree tops, where the young stand up and clap their
// beaks for what it brings. In the air birds.js draws and moves them, on foot they are bodies (bodies.js).
import { Birds } from './birds.js';
import { Bodies } from './bodies.js';
import { wrap } from './kin.js';

const { sin, cos, atan2, hypot, min, max, floor, exp, sqrt } = Math,
  R = (a, b) => a + (b - a) * Math.random(),
  to = (v, w, k) => v + (w - v) * (1 - exp(-k)),
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  way = (a, b) => atan2(a.x - b.x, a.z - b.z);
export const COATS = {
  heron: [[0x59626b, 0xa3a39c, 0x6b5a2c, 0x0a0b0d]],
  catch: [[0x5c6a66, 0x8c948c, 0x5c6a66, 0x0a0a0a]],
};
// How deep it goes in.
export const DEEP = 0.26;

export class Waders {
  // land: { h(x, z), level(x, z): how high the water stands, dark(): 0..1, trees(x, z, r, n) to sleep in,
  //   nests(home): [{ x, y: the top of it, z, chicks, size: 0..1 }] of that stretch of water, if they have any;
  //   shore(x, z): a place to stand in the shallows, { x, z, yaw: which way the deeper water is, fish: 0..1 how likely a stab is to bring something up }, or null }
  // call(what, x, y, z): 'heron' when it is put up. ring(x, z, size): on the water. onSeen(heron): it is looking at somebody.
  constructor(
    stage,
    uniforms,
    land,
    { many = 2, call = () => {}, ring = () => {}, coats = COATS, bodies, birds } = {},
  ) {
    Object.assign(this, { land, ring, t: 0 });
    this.bodies = bodies ?? new Bodies(stage, uniforms, { heron: coats.heron, fish: coats.catch }, { many: { heron: many * (land.nests ? 7 : 1), fish: many }, h: land.h }); // prettier-ignore
    this.birds =
      birds ??
      new Birds(stage, {
        max: many,
        ground: (x, z) => max(land.h(x, z), land.level(x, z)),
        perches: (x, z, r, n) => land.trees?.(x, z, r, n) ?? [],
        call: (what, x, y, z) => what === 'alarm' && call('heron', x, y, z),
      });
    this.list = Array.from({ length: many }, () => {
      const f = this.birds.flock({ n: 1, look: 'heron', size: 1.75, home: { x: 0, z: 1e6, r: 30 }, high: 16, shy: 27, speed: 8.5 }); // prettier-ignore
      Object.assign(f, { afoot: true, at: null, spots: () => this.#spot(f) });
      return f;
    });
    this.shown = [];
  }
  // To a stretch of water, { x, z, r }, or nowhere.
  put(f, home) {
    f.at = home;
    if (home) this.birds.put(f, home);
    else {
      f.home = { x: 0, z: 1e6, r: 30 };
      f.birds[0].z = 1e6;
    }
  }
  #spot(f) {
    f.asleep = this.land.dark() > 0.6;
    f.pose = null;
    f.tends = null;
    if (f.asleep || !f.at) return null;
    const own = this.land.nests?.(f.at) ?? [];
    if (own.length && Math.random() < 0.45) {
      const n = own[floor(Math.random() * own.length)];
      Object.assign(f, { tends: n, place: null });
      return [{ x: n.x + 0.3, y: n.y, z: n.z, exact: true }];
    }
    let best = null;
    // of a few places the one with the most fish, and far from whoever sent it up
    for (let i = 0; i < 7; i++) {
      const a = R(0, 6.28),
        d = f.at.r * sqrt(Math.random()),
        p = this.land.shore(f.at.x + sin(a) * d, f.at.z + cos(a) * d);
      if (!p || (this.who && far(p, this.who) < 45)) continue;
      const v = (p.fish ?? 0.4) + R(0, 0.25);
      if (!best || v > best.v) best = { v, p };
    }
    f.place = best?.p;
    return best ? [{ x: best.p.x, y: this.land.h(best.p.x, best.p.z), z: best.p.z }] : [];
  }
  hide() {
    this.bodies.draw((this.shown = []));
    for (const f of this.list) if (f.at) this.put(f, null);
    this.birds.update(0, { x: 0, y: 0, z: 0 });
  }
  update(dt, who, v = 0) {
    dt = min(dt, 0.1);
    this.t += dt;
    this.who = who;
    const out = [],
      night = this.land.dark() > 0.6;
    for (const f of this.list) {
      const b = f.birds[0];
      if (!f.at) continue;
      this.#young(f, b, dt, who, out);
      // between day and night it changes places
      // and while there are young, now and then the water and the nest
      f.since = f.mood === 'sit' ? (f.since ?? 0) + dt : 0;
      const turn = f.tends ? 50 + 50 * b.seed : this.land.nests?.(f.at).length ? 90 + 60 * b.seed : 1e9;
      if (f.mood === 'sit') f.left = night !== !!f.asleep || (!night && f.since > turn) ? 0 : max(f.left, 1);
      if (!b.down) {
        f.pose = null;
        continue;
      }
      const p = (f.pose ??= { do: 'still', t: 0, long: R(3, 9), low: 0, look: 0, v: 0, yaw: f.asleep ? b.yaw : (f.place?.yaw ?? b.yaw), step: 0, n: 0 }); // prettier-ignore
      if (f.asleep) Object.assign(p, { low: to(p.low, 0.12, dt), lie: to(p.lie ?? 0, 0.25, dt) });
      else if (f.tends) this.#tend(f, b, p, dt);
      else this.#fish(f, b, p, dt, who, v);
      b.yaw += wrap(p.yaw - b.yaw) * (1 - exp(-dt * 1.6));
      out.push({ kind: 'heron', x: b.x, y: b.y, z: b.z, yaw: b.yaw, size: 1, v: p.v, step: p.step, low: p.low, look: p.look, bank: 0, lie: p.lie ?? 0, seed: b.seed, coat: 0 }); // prettier-ignore
      if (p.fish) {
        const r = 0.13 + 0.3 * sin(min(1, p.low) * 2);
        out.push({ kind: 'fish', x: b.x - sin(b.yaw + p.look) * r, y: b.y + 0.95 - 0.55 * p.low, z: b.z - cos(b.yaw + p.look) * r, yaw: b.yaw + 1.57, size: 0.75, v: 1, step: this.t * 26, low: 0, look: 0, seed: 0, coat: 0 }); // prettier-ignore
      }
    }
    this.bodies.draw((this.shown = out));
    this.birds.update(dt, { x: who.x, y: who.y, z: who.z, v });
  }
  // On the edge of the nest: a look round, and then down to the young with what it has in its crop, or a stick put straight.
  #tend(f, b, p, dt) {
    p.t += dt;
    p.v = 0;
    const down = sin(p.t * 0.45 + b.seed * 6) > 0.35;
    p.low = to(p.low, down ? 0.75 + 0.12 * sin(p.t * 5) : 0.05, dt * 2.5);
    p.look = to(p.look, down ? 0 : 0.7 * sin(this.t * 0.4 + b.seed * 9), dt * 2);
    p.yaw = way(b, f.tends);
  }
  #young(f, b, dt, who, out) {
    for (const n of this.land.nests?.(f.at) ?? []) {
      if (!n.chicks || far(n, who) > 130) continue;
      const fed = f.tends && b.down && far(b, n) < 1 && !f.asleep;
      for (let i = 0; i < n.chicks; i++) {
        const a = i * 2.1 + n.x,
          s = i * 1.7 + n.z,
          up = fed ? 1 : 0.5 + 0.5 * sin(this.t * 0.21 + s);
        out.push({ kind: 'heron', x: n.x + 0.17 * sin(a), y: n.y - 0.02, z: n.z + 0.17 * cos(a), yaw: fed ? way({ x: n.x, z: n.z }, b) : a + 0.4 * sin(this.t * 0.17 + s), size: 0.28 + 0.6 * n.size, v: 0, step: 0, low: fed ? 0.1 + 0.1 * sin(this.t * 9 + s) : 0.35 - 0.3 * up, look: 0.5 * sin(this.t * 0.5 + s), bank: 0, lie: fed ? 0 : 0.7 * (1 - up) + 0.25 * (1 - n.size), seed: (i + 1) / 4, coat: 0 }); // prettier-ignore
      }
    }
  }
  #fish(f, b, p, dt, who, v) {
    const { land } = this,
      next = (what, long) => Object.assign(p, { do: what, t: 0, long });
    p.t += dt;
    p.v = 0;
    let low = 0.2,
      look = 0,
      quick = 1.5;
    if (far(b, who) < f.shy * 1.7 && v > 0.2 && p.do !== 'stab' && p.do !== 'gulp') {
      // up goes the neck: it has seen somebody
      low = 0;
      look = max(-1.3, min(1.3, wrap(atan2(b.x - who.x, b.z - who.z) - b.yaw)));
      quick = 5;
      if (!p.wary) this.onSeen?.(f);
      p.wary = true;
      next('still', R(4, 8));
    } else if (p.do === 'still') {
      low = 0.22;
      look = 0.35 * sin(this.t * 0.25 + b.seed * 9);
      if (p.t > p.long) Math.random() < 0.5 && p.n < 6 ? next('wade', R(3, 8)) : next('lean', R(2.5, 6));
    } else if (p.do === 'wade') {
      // a foot at a time, along the shore
      low = 0.3;
      if (!p.way) p.way = Math.random() < 0.5 ? 1.3 : -1.3;
      p.yaw = (f.place?.yaw ?? b.yaw) + p.way;
      const s = 0.26 * max(0, sin(p.t * 2.2)),
        x = b.x - sin(b.yaw) * s * dt,
        z = b.z - cos(b.yaw) * s * dt,
        deep = land.level(x, z) - land.h(x, z);
      if (deep > 0.02 && deep < DEEP + 0.08) [b.x, b.z] = [x, z];
      else p.way = -p.way;
      b.y = land.h(b.x, b.z);
      p.v = s;
      p.step += dt * s * 7;
      if (p.t > p.long) {
        p.n++;
        p.way = 0;
        next('lean', R(3, 7));
      }
    } else if (p.do === 'lean') {
      low = 0.62;
      p.yaw = (f.place?.yaw ?? b.yaw) + 0.3 * sin(b.seed * 40 + p.n);
      quick = 0.9;
      if (p.t > p.long) next(Math.random() < 0.7 ? 'stab' : 'still', R(6, 20));
    } else if (p.do === 'stab') {
      low = p.t < 0.28 ? 1.12 : 0.5;
      quick = 26;
      if (p.t > 0.16 && !p.hit) {
        p.hit = true;
        this.ring(b.x - sin(b.yaw) * 0.55, b.z - cos(b.yaw) * 0.55, 0.5);
        p.fish = Math.random() < 0.25 + 0.6 * (f.place?.fish ?? 0.4);
      }
      if (p.t > 0.5) {
        p.hit = false;
        next(p.fish ? 'gulp' : 'still', p.fish ? 3.2 : R(8, 22));
      }
    } else {
      // held crosswise, turned, and down with it
      low = p.t < 1.8 ? 0.42 + 0.05 * sin(p.t * 14) : -0.12;
      quick = 6;
      if (p.t > 2.3) p.fish = false;
      if (p.t > p.long) next('still', R(14, 40));
    }
    if (p.wary && far(b, who) > f.shy * 2) p.wary = false;
    p.low = to(p.low, low, dt * quick);
    p.look = to(p.look, look, dt * 3);
  }
}

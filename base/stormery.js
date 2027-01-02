// Draws what storm.js only reckons: ladders wherever they are just now, the ram under its frame, the two leaves of the gate and what is left of them, the cauldrons, and what runs out
// of them. enginery.js has one of these when there is a wall in the battle.
import * as THREE from './vendor/three.module.min.js';
import { Mason, given } from './blocks.js';
import { WOOD, IRON, STRAW, BURNT } from './stuff.js';
import { drum } from './homestead.js';
import { between } from './enginery.js';
import { Spray, Vapour, STUFF } from './spray.js';
import { hash } from './random.js';

const { sin, cos, min, max, sqrt, PI, atan2, hypot, round } = Math,
  no = { solid: false },
  wood = { mat: WOOD, ...no },
  iron = { mat: IRON, ...no },
  rope = { mat: STRAW, ...no };
// Poles with the bark off, a little crooked, and rungs let into them. It stands up along y.
function ladder(long, n) {
  const b = new Mason(0.37 + 0.01 * n),
    wide = 0.25;
  for (const e of [-1, 1]) {
    let p = [e * wide * 1.15, 0, 0];
    for (let i = 1; i <= 4; i++) {
      const q = [e * wide * (1.15 - 0.3 * (i / 4)) + 0.02 * (hash(n, i, 88 + e) - 0.5), (long * i) / 4, 0.03 * (hash(n, i, 99 + e) - 0.5)]; // prettier-ignore
      b.round(p, q, 0.052 - 0.004 * i, 0.048 - 0.004 * i, { ...wood, course: 0 }, 7);
      p = q;
    }
  }
  for (let y = 0.34, i = 0; y < long - 0.1; y += 0.33, i++) {
    const w = wide * (1.15 - 0.3 * (y / long)) + 0.05;
    b.round([-w, y + 0.02 * (hash(n, i, 71) - 0.5), 0], [w, y + 0.02 * (hash(n, i, 72) - 0.5), 0], 0.021, 0.021, { ...wood, course: 0 }, 6); // prettier-ignore
  }
  return given(b.geometry());
}
// The frame on its four wheels, and the beam that hangs in it. -z is forward.
function ram() {
  const F = new Mason(0.41),
    B = new Mason(0.43),
    half = 0.72;
  for (const e of [-1, 1]) {
    between(F, [e * half, 0.5, -2.7], [e * half, 0.5, 2.9], 0.2, 0.2);
    between(F, [e * half * 1.3, 1.06, -2.4], [e * half * 1.3, 1.06, 2.9], 0.09, 0.09); // to push at
    for (const z of [-2.2, 0.1, 2.4]) {
      between(F, [e * half, 0.55, z], [e * 0.16, 2.45, z], 0.15, 0.15);
      between(F, [e * half, 1.06, z], [e * half * 1.3, 1.06, z], 0.07, 0.07);
    }
    for (const z of [-1.9, 2.1]) {
      drum(F, [e * (half + 0.13), 0.44, z], [e * (half + 0.27), 0.44, z], 0.44, wood, 14);
      drum(F, [e * (half + 0.27), 0.44, z], [e * (half + 0.34), 0.44, z], 0.1, iron, 8);
    }
  }
  for (const z of [-2.5, 0.2, 2.7]) between(F, [-half, 0.5, z], [half, 0.5, z], 0.16, 0.16);
  between(F, [0, 2.45, -2.5], [0, 2.45, 2.7], 0.18, 0.18);
  for (const z of [-1.9, 2.1]) drum(F, [-half - 0.1, 0.44, z], [half + 0.1, 0.44, z], 0.06, iron, 7);
  // a whole tree, shod with iron
  B.round([0, 0, 3.4], [0, 0.02, -3.6], 0.23, 0.29, { ...wood, course: 0 }, 12);
  B.round([0, 0.02, -3.45], [0, 0.02, -4.05], 0.335, 0.335, { ...iron, course: 0 }, 12);
  B.round([0, 0.02, -4.05], [0, 0.02, -4.5], 0.335, 0.16, { ...iron, course: 0 }, 12);
  for (const z of [-2.2, 0.1, 2.4]) drum(B, [0, 0, z - 0.1], [0, 0, z + 0.1], 0.31, rope, 10);
  for (const z of [-0.9, 1.3]) drum(B, [0, 0, z - 0.05], [0, 0, z + 0.05], 0.29, iron, 10);
  return [F, B].map(m => given(m.geometry()));
}
// One leaf, hung at x = 0 and as wide as w; how: 0 as good as new, 1 broken through, planks gone. arch: how far round the middle the vault goes over it, above h.
function leaf(w, h, e, how, arch = 0) {
  const b = new Mason(0.47 + 0.01 * how),
    n = round(w / 0.33),
    r = (i, q) => hash(i * 3 + (e > 0), q, 613);
  for (let i = 0; i < n; i++) {
    const x0 = (w * i) / n,
      x1 = (w * (i + 1)) / n - 0.015,
      gone = how && r(i, 1) < 0.34 + 0.5 * (i / n),
      top = h * (1 - 0.01 * r(i, 2)) + (arch ? sqrt(max(0, arch ** 2 - (w - (x0 + x1) / 2 + 0.16) ** 2)) : 0);
    if (!gone) {
      b.box(e * x0, e * x1, 0.06, top, -0.07, 0.07, { ...wood, seed: r(i, 3) });
      continue;
    }
    const low = 0.3 + 1.1 * r(i, 4),
      high = 2.2 + 1.9 * r(i, 5);
    b.box(e * x0, e * x1, 0.06, low, -0.07, 0.07, { ...wood, seed: r(i, 3) });
    if (high < top) b.box(e * x0, e * x1, high, top, -0.07, 0.07, { ...wood, seed: r(i, 6) });
    // and its end, splintered
    between(b, [(e * (x0 + x1)) / 2, low - 0.1, 0], [(e * (x0 + x1)) / 2 + 0.05, low + 0.45, -0.22 * r(i, 7)], 0.14, 0.05); // prettier-ignore
  }
  for (const y of [0.7, h * 0.5, h - 0.7]) {
    b.box(0, e * w * (how ? 0.55 : 0.97), y - 0.16, y + 0.16, -0.17, -0.07, wood); // on the inner side
    b.box(0, e * w * (how ? 0.4 : 0.93), y - 0.06, y + 0.06, 0.07, 0.1, iron);
    for (let i = 1; i < 8 * (how ? 0.4 : 1); i++) b.box(e * (w * i) / 8 - 0.035, e * (w * i) / 8 + 0.035, y - 0.035, y + 0.035, 0.1, 0.135, iron); // prettier-ignore
  }
  return given(b.geometry());
}
function cauldron() {
  const b = new Mason(0.53),
    rows = [
      [0.16, 0],
      [0.4, 0.05],
      [0.55, 0.26],
      [0.58, 0.5],
      [0.5, 0.7],
      [0.56, 0.78],
      [0.5, 0.78],
      [0.44, 0.62],
    ].map(([r, y]) =>
      // prettier-ignore
      Array.from({ length: 12 }, (_, i) => [r * cos((i / 12) * 2 * PI), y, r * sin((i / 12) * 2 * PI)]),
    );
  b.loft(rows, { ...iron });
  b.round([0, 0.56, 0], [0, 0.63, 0], 0.46, 0.46, { mat: BURNT, course: 0, seed: 0.2, solid: false }, 12);
  drum(b, [-0.78, 0.55, 0], [0.78, 0.55, 0], 0.045, iron, 7);
  return given(b.geometry());
}
function trivet() {
  const b = new Mason(0.57);
  for (const e of [-1, 1]) {
    between(b, [e * 0.72, 0, 0.3], [e * 0.72, 1, 0], 0.09, 0.09);
    between(b, [e * 0.72, 0, -0.3], [e * 0.72, 1, 0], 0.09, 0.09);
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    between(b, [0.42 * cos(a), 0.06, 0.42 * sin(a)], [-0.1 * cos(a), 0.2, -0.1 * sin(a)], 0.09, 0.09, { mat: BURNT, ...no }); // prettier-ignore
  }
  return given(b.geometry());
}

export class Stormery {
  constructor(stage, mat, battle, { sound = null } = {}) {
    Object.assign(this, { stage, mat, battle, sound, F: battle.fort, puffs: [], placed: [], t: 0 });
    const { F } = this,
      { gate: g } = F,
      also = (k, f) => {
        const was = F[k];
        F[k] = (...l) => (was?.(...l), f(...l));
      };
    this.ladders = F.ladders.map(L => this.#put(ladder(L.long, L.id), {}));
    const [frame, beam] = F.rams.length ? ram() : [];
    this.rams = F.rams.map(() => ({ frame: this.#put(frame, {}), beam: this.#put(beam, {}) }));
    const pot = F.pots.length ? [cauldron(), trivet()] : [];
    this.pots = F.pots.map(P => ({ pot: this.#put(pot[0], { x: P.x, y: P.y + 0.45, z: P.z }), foot: this.#put(pot[1], { x: P.x, y: P.y, z: P.z }) })); // prettier-ignore
    for (const [i, q] of this.pots.entries()) q.foot.object.rotation.y = this.#faces(F.pots[i]);
    // the doors, where the inner face of the gate is
    this.low = F.ground(g.x, g.z);
    this.hung = [-1, 1].map(e => {
      const wide = g.wide ?? g.half,
        p = { x: g.x - g.nz * e * wide, z: g.z + g.nx * e * wide, y: this.low - 0.05 },
        make = how => {
          const m = this.#put(leaf(wide, g.high, e, how, g.arch), { ...p });
          m.object.visible = !how;
          return m;
        };
      return { e, p, whole: make(0), split: make(1), turn: 0, falls: 0 };
    });
    also('onBlow', () => this.#blow());
    also('onBreaks', () => this.#breaks());
    also('onPours', P => this.sound?.('pours', P));
    also('onKnock', L => this.sound?.('knocks', { x: L.foot.x, z: L.foot.z }));
    also('onCrash', L => {
      this.sound?.('crash', { x: L.foot.x, z: L.foot.z });
      const { run } = L;
      this.#dust(L.foot.x + run.nx * L.long * 0.6, L.foot.z + run.nz * L.long * 0.6, 8, L.long * 0.35);
    });
  }
  #put(g, at, casts = true) {
    const m = new THREE.Mesh(g, this.mat);
    m.renderOrder = 1;
    m.frustumCulled = false;
    m.rotation.order = 'YXZ';
    const e = this.stage.put(m, Object.assign(at, { x: at.x ?? 0, y: at.y ?? -99, z: at.z ?? 0 }), casts);
    this.placed.push(e);
    return e;
  }
  #faces(P) {
    return atan2(P.over[0] - P.x, P.over[1] - P.z);
  }
  #dust(x, z, n, wide, y = null) {
    const at = { x, y: y ?? this.F.ground(x, z), z },
      h = (i, q) => hash(i + this.puffs.length * 31, q, 719);
    this.puffs.push({ t: 0, long: 5, v: new Vapour(this.stage, at, Array.from({ length: n }, (_, i) => ({ t: 0.03 * i, p: [(h(i, 1) - 0.5) * 2 * wide, 0.2, (h(i, 2) - 0.5) * 2 * wide], v: [(h(i, 3) - 0.5) * 3, 0.8 + h(i, 4), (h(i, 5) - 0.5) * 3], size: 1 + 1.4 * h(i, 6), long: 2 + 2.4 * h(i, 7), much: 0.34 })), [0.4, 0.34, 0.26]) }); // prettier-ignore
  }
  // Splinters fly, and the whole of it shudders.
  #blow() {
    const { gate: g, door } = this.F,
      at = { x: g.x + g.nx * 0.1, y: this.low + 1.15, z: g.z + g.nz * 0.1 },
      n = this.puffs.length,
      h = (i, q) => hash(i + n * 17, q, 727),
      chips = Array.from({ length: round(10 + 26 * (1 - door)) }, (_, i) => {
        const up = 1 + 2.6 * h(i, 1);
        return { t: 0, p: [0, 0, 0], v: [g.nx * (1 + 3 * h(i, 2)) - g.nz * 5 * (h(i, 3) - 0.5), up, g.nz * (1 + 3 * h(i, 2)) + g.nx * 5 * (h(i, 3) - 0.5)], size: 0.014 + 0.03 * h(i, 4), lands: (up + sqrt(up * up + 19.6 * 1.15)) / 9.8, stuff: STUFF.chip }; // prettier-ignore
      });
    this.puffs.push({ t: 0, long: 60, v: new Spray(this.stage, at, chips) });
    this.shock = 1;
    this.sound?.('blow', at, 1 - door);
  }
  #breaks() {
    for (const d of this.hung) {
      d.whole.object.visible = false;
      d.split.object.visible = true;
      d.w = 0.4 + 0.9 * (d.e > 0);
    }
    const { gate: g } = this.F;
    this.#dust(g.x - g.nx, g.z - g.nz, 12, g.half * 0.8);
    this.sound?.('breaks', g);
  }
  // Oil on its way down: a rope of drops, steam where it lands, and it stays there.
  #pours(P, D) {
    const r = (i, q) => hash(i + P.full * 131, q, 733),
      far = [P.over[0] - P.x, P.over[1] - P.z],
      l = hypot(...far) || 1,
      lip = [(far[0] / l) * 0.75, 0.85, (far[1] / l) * 0.75],
      low = P.y + lip[1] - this.F.ground(P.over[0], P.over[1]),
      secs = sqrt((2 * low) / 9.8),
      v = (l - 0.75) / secs,
      n = 620,
      drops = Array.from({ length: n }, (_, i) => {
        const a = r(i, 1) * 6.283,
          s = 0.62 * sqrt(r(i, 2)) * (0.3 + 0.7 * (i % 3 > 0));
        return { t: (i / n) * 1.9 + 0.05 * r(i, 3), p: lip, v: [(far[0] / l) * v + (cos(a) * s) / secs, 0, (far[1] / l) * v + (sin(a) * s) / secs], size: 0.02 + 0.036 * r(i, 4) ** 2, lands: secs, stuff: STUFF.oil }; // prettier-ignore
      }),
      at = { x: P.x, y: P.y, z: P.z };
    this.puffs.push({ t: -0.45, long: 90, v: new Spray(this.stage, at, drops) });
    const ground = { x: P.over[0], y: this.F.ground(...P.over), z: P.over[1] };
    this.puffs.push({ t: -0.45 - secs, long: 7, v: new Vapour(this.stage, ground, Array.from({ length: 26 }, (_, i) => ({ t: 0.09 * i, p: [(r(i, 5) - 0.5) * 2.2, 0.3 + 0.8 * r(i, 6), (r(i, 7) - 0.5) * 2.2], v: [0.5 * (r(i, 8) - 0.5), 2 + 1.4 * r(i, 9), 0.5 * (r(i, 10) - 0.5)], size: 0.7 + 1.1 * r(i, 11), long: 1.6 + 1.8 * r(i, 12), much: 0.3, rises: true }))) }); // prettier-ignore
    D.full = P.full;
  }
  update(dt) {
    const { F } = this,
      { gate: g } = F;
    this.t += dt;
    F.ladders.forEach((L, i) => {
      const { object, at } = this.ladders[i],
        from = atan2(hypot(L.top.x - L.foot.x, L.top.z - L.foot.z), L.top.y - L.foot.y),
        k = min(1, max(0, L.t / 2.6)),
        flat = L.state === 'carried' || L.state === 'lies',
        off = flat ? PI / 2 : L.state === 'rises' ? PI / 2 - (PI / 2 + from) * k * k * (3 - 2 * k) : L.state === 'falls' ? L.off - from : -from - 0.06 * L.push * sin(this.t * 9), // prettier-ignore
        foot = flat ? L : L.foot,
        ground = F.ground(foot.x, foot.z),
        n = L.crew.filter(m => m.serves === L && m.mode === 'fight' && hypot(m.x - m.stands.x, m.z - m.stands.z) < 1.5).length, // prettier-ignore
        up = L.state === 'carried' ? (L.lift = (L.lift ?? 0) + ((n > 1 ? 1.5 : 0.08) - (L.lift ?? 0)) * min(1, dt * 3)) : L.state === 'rises' ? 1.5 * (1 - k) ** 2 : L.state === 'lies' ? 0.08 : 0; // prettier-ignore
      Object.assign(at, { x: foot.x, y: ground + up, z: foot.z });
      // leaning outwards is turning about the way the wall goes
      object.rotation.set(off, atan2(L.run.nx, L.run.nz), 0);
      if (L.state !== 'lies') this.stage.dirty();
    });
    F.rams.forEach((R, i) => {
      const { frame, beam } = this.rams[i],
        y = F.ground(R.x, R.z),
        s = sin(R.yaw),
        c = cos(R.yaw),
        fore = (F.ground(R.x - s * 2, R.z - c * 2) - F.ground(R.x + s * 2, R.z + c * 2)) / 4,
        p = (R.pull ?? 0) * 1.35;
      Object.assign(frame.at, { x: R.x, y, z: R.z });
      frame.object.rotation.set(Math.atan(fore), R.yaw, 0);
      Object.assign(beam.at, { x: R.x - s * p, y: y + 1.3 + 0.2 * p * p - p * fore, z: R.z - c * p });
      beam.object.rotation.set(Math.atan(fore), R.yaw, 0);
      beam.object.visible = !(R.made < 0.6);
      this.stage.dirty();
    });
    this.shock = max(0, (this.shock ?? 0) - dt * 2.2);
    const yaw = atan2(g.nx, g.nz);
    for (const d of this.hung) {
      const shakes = this.shock * sin(this.t * 60) * 0.05 * (1.4 - F.door);
      if (!F.open) {
        // it gives a little more with every blow
        d.whole.object.rotation.set(0, yaw + d.e * (0.05 * (1 - F.door) + shakes), 0);
        continue;
      }
      // one leaf goes over flat, the other swings in and hangs there
      if (d.e > 0) {
        d.w += dt * 9 * sin(max(0.06, d.falls));
        d.falls = min(PI / 2 - 0.03, d.falls + d.w * dt);
        d.split.object.rotation.set(-d.falls, yaw, 0);
      } else {
        d.w *= Math.exp(-dt * 1.3);
        d.turn = min(1.25, d.turn + d.w * 4 * dt);
        d.split.object.rotation.set(0, yaw + d.e * d.turn, 0.05);
      }
      this.stage.dirty();
    }
    F.pots.forEach((P, i) => {
      const D = this.pots[i],
        k = P.t < 0 ? 0 : P.t < 0.6 ? P.t / 0.6 : P.t < 2.4 ? 1 : max(0, 1 - (P.t - 2.4));
      D.pot.object.rotation.set(1.75 * k * k * (3 - 2 * k), this.#faces(P), 0);
      if (P.t >= 0 && D.full !== P.full) this.#pours(P, D);
    });
    for (const p of this.puffs) {
      p.t += dt;
      p.v.show(p.t);
      if (p.t > p.long && p.v.mesh) p.v.end();
    }
  }
  // Under each cauldron as long as there is anything in it, and the torch on its way down.
  flames() {
    const l = [];
    for (const P of this.F.pots) {
      if (P.full > 0)
        l.push({ x: P.x, y: P.y + 0.28, z: P.z, wide: 0.4, high: 0.42, power: 0.9, hand: (P.x * 0.37) % 1 });
      if (P.torch > 0 && P.torch < 1.2) {
        const k = 1 - P.torch / 1.2,
          low = this.F.ground(...P.over);
        l.push({ x: P.x + (P.over[0] - P.x) * k, y: P.y + 1.4 - (P.y + 1.4 - low) * k * k, z: P.z + (P.over[1] - P.z) * k, wide: 0.22, high: 0.34, power: 1, hand: 0.4 }); // prettier-ignore
      }
    }
    return l;
  }
  end() {
    for (const e of this.placed) this.stage.take(e);
    for (const p of this.puffs) p.v.end();
  }
}

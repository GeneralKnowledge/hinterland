// On the water: rowing a boat, a line with something on the end of it, and what is seen of the fish. The rules are in fish.js; here they
// get a boat, oars, a rod and rings on the water. What it keeps between two days is only where the boat lies (s.boat).
import * as THREE from 'base/vendor/three.module.min.js';
import { Toy, toyMesh } from 'base/toys.js';
import { hash } from 'base/random.js';
import { sample, water } from '../map.js';
import { KINDS, bites, which, shoals, lively, count, BASKET } from './fish.js';

const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  UP = new THREE.Vector3(0, 1, 0),
  deep = (x, z) => water(x, z) - sample(x, z),
  WOOD = '#6b5238',
  CAST = 7.5,
  SPARE = 14; // rings that can be on the water at once
const LOOK = {
  roach: ['#9aa39a', '#c26a4a', 0.2],
  perch: ['#6f7a45', '#b5563a', 0.22],
  trout: ['#8a7350', '#a98a5a', 0.34],
  pike: ['#5d6b41', '#7b7a4c', 0.62],
};
const fishToy = kind => {
  const [body, fin, L] = LOOK[kind];
  return new Toy()
    .ball([0, 0, 0], [L * 0.13, L * 0.2, L * 0.5], body)
    .ball([0, -L * 0.06, -L * 0.04], [L * 0.11, L * 0.14, L * 0.42], '#cfcab4')
    .gem([0, 0, L * 0.58], [L * 0.03, L * 0.2, L * 0.16], fin)
    .gem([0, L * 0.18, L * 0.05], [L * 0.02, L * 0.12, L * 0.16], fin);
};

export class Water {
  // o: { at() the lake { x, z, r }, y its level, s what is kept, caught(kind), say(line, seconds), blocked(x, z) }
  // and for other water than a lake (js/angling.js): level() instead of y, shoals() [{ kind, x, z }], least: how deep it must be, far: as in bites(), casts: how far to try
  constructor(g, o) {
    Object.assign(this, {
      g,
      o,
      line: null,
      shoal: [],
      look: 0,
      dip: 0,
      stroke: 0,
      aboard: null,
      landed: [],
    });
    const stage = (this.stage = g.stage.part()),
      put = (toy, casts = false) => {
        const at = { x: 0, y: -999, z: 0 },
          mesh = toyMesh(stage, toy);
        mesh.rotation.order = 'YXZ';
        mesh.visible = false;
        stage.put(mesh, at, casts);
        return { at, mesh };
      };
    this.rod = put(
      new Toy()
        .tube([0, 0, -0.7], 0.018, 0.011, 1.4, WOOD, { turn: [-Math.PI / 2, 0, 0] })
        .tube([0, 0.02, -2.0], 0.011, 0.005, 1.3, WOOD, { turn: [-Math.PI / 2 + 0.05, 0, 0] }),
    );
    this.cord = put(new Toy().tube([0, 0, 0], 0.004, 0.004, 1, '#d8d2c0'));
    this.float = put(
      new Toy()
        .ball([0, 0.03, 0], [0.085, 0.13, 0.085], '#b0392b')
        .ball([0, -0.03, 0], [0.075, 0.08, 0.075], '#e9e2d3'),
    );
    this.oars = [-1, 1].map(() =>
      put(
        new Toy()
          .tube([0, 0, 0.75], 0.024, 0.022, 2.3, WOOD, { turn: [Math.PI / 2, 0, 0] })
          .box([0, 0, 1.95], [0.15, 0.025, 0.5], WOOD),
        true,
      ),
    );
    this.rings = Array.from({ length: SPARE }, () => ({
      ...put(new Toy().ring([0, 0, 0], 1, 0.016, '#7d948a', { turn: [Math.PI / 2, 0, 0] })),
      t: 9,
    }));
    this.leap = Object.fromEntries(Object.keys(KINDS).map(k => [k, { ...put(fishToy(k)), t: 9 }]));
    this.lie = Array.from({ length: 8 }, (_, i) =>
      Object.fromEntries(Object.keys(KINDS).map(k => [k, put(fishToy(k))])),
    );
  }
  get boat() {
    return this.o.s.boat;
  }
  get level() {
    return this.o.level?.() ?? this.o.y;
  }
  show(on) {
    this.stage.show(on);
  }
  ring(x, z, size = 1) {
    if (this.stage.ripples?.drop(x, z, size)) return;
    const r = this.rings.reduce((a, b) => (b.t > a.t ? b : a));
    Object.assign(r, { t: 0, size });
    r.at.x = x;
    r.at.z = z;
  }

  // ---------------------------------------------------------------- the boat
  board() {
    const { st, body, one } = this.g,
      { boat } = this;
    this.aboard = { y: this.level + 0.13, v: 0 };
    this.arm = st.sword;
    st.sword = 0; // an axe is of no use out there
    Object.assign(st, { x: boat.x, z: boat.z, y: this.aboard.y });
    Object.assign(body, { vx: 0, vz: 0, vy: 0, ground: true, bob: 0, dip: 0 });
    one.place(st, boat.yaw);
    this.ring(boat.x, boat.z, 2);
    this.g.sound.slap(0.25);
    if (!this.o.s.pulls)
      this.o.say('Row to where the rings are, and cast a line there. When the float goes under, pull.', 8);
  }
  // Out of it, at p; without p, because one is somewhere else altogether already.
  leave(p) {
    const { st, one } = this.g;
    this.reel();
    this.aboard = null;
    if (!st.sword && st.arms.includes(this.arm)) st.sword = this.arm;
    if (!p) return;
    Object.assign(st, { x: p.x, z: p.z });
    st.y = p.y ?? sample(p.x, p.z);
    one.place(st, st.yaw);
    this.g.sound.slap(0.2);
  }
  // Ground to step on to near the boat, the way one looks first.
  ashore() {
    const { boat } = this,
      { st } = this.g;
    for (let r = 1.6; r < 5.2; r += 0.6)
      for (let k = 0; k < 16; k++) {
        const a = st.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.393,
          x = boat.x - Math.sin(a) * r,
          z = boat.z - Math.cos(a) * r;
        if (deep(x, z) < 0.12 && Math.abs(sample(x, z) - this.level) < 0.9) return { x, z };
      }
    return null;
  }
  #afloat(x, z, yaw) {
    if (this.o.blocked(x, z)) return false;
    for (const u of [-1.7, 0, 1.7])
      if (deep(x - Math.sin(yaw) * u, z - Math.cos(yaw) * u) < (u ? 0.16 : 0.3)) return false;
    return true;
  }
  row(dt, want) {
    const { st, one, body } = this.g,
      { boat, aboard: A } = this,
      push = this.line ? 0 : Math.min(1, Math.hypot(want.x, want.z)),
      was = { x: st.x, y: st.y, z: st.z };
    let turn = 0;
    if (push > 0.1) {
      const off = wrap(st.yaw + Math.atan2(-want.x, -want.z) - boat.yaw);
      turn = Math.max(-1, Math.min(1, off * 1.6));
      boat.yaw = wrap(boat.yaw + turn * 1.05 * dt);
      A.v += (Math.max(0, Math.cos(off)) * push * (want.jog ? 3.4 : 2.2) - A.v) * (1 - Math.exp(-dt * 1.1));
    } else A.v *= Math.exp(-dt * 0.55);
    // aground: only the way out is open. Against the landing stage or a shallow it slides along, as a boat does.
    const free = this.#afloat(boat.x, boat.z, boat.yaw),
      way = [0, 0.6, -0.6, 1.2, -1.2].find(a => {
        const x = boat.x - Math.sin(boat.yaw + a) * A.v * Math.cos(a) * dt,
          z = boat.z - Math.cos(boat.yaw + a) * A.v * Math.cos(a) * dt;
        if (!this.#afloat(x, z, boat.yaw) && (free || deep(x, z) <= deep(boat.x, boat.z))) return false;
        boat.x = x;
        boat.z = z;
        return true;
      });
    if (way === undefined) {
      if (A.v > 0.8) this.g.sound.thud(0.25);
      A.v = 0;
    } else if (way) A.v *= Math.exp(-dt * 0.9);
    const before = Math.floor(this.stroke);
    if (push > 0.1) this.stroke += dt * (want.jog ? 0.85 : 0.6);
    if (Math.floor(this.stroke) !== before) {
      this.g.sound.slap(0.12);
      for (const e of [-1, 1]) this.ring(...this.#spot(e * 1.9, 1.1), 0.7);
    }
    this.turn = turn;
    st.x = boat.x + 0.3 * Math.sin(boat.yaw);
    st.z = boat.z + 0.3 * Math.cos(boat.yaw);
    st.y = A.y + 0.02 * Math.sin(this.g.clock * 1.1);
    st.walked += Math.hypot(st.x - was.x, st.z - was.z);
    body.vx = body.vz = body.vy = 0;
    body.ground = true;
    body.room = 0;
    one.carry(st.x - was.x, st.y - was.y, st.z - was.z);
    const aim = this.line ? this.line.yaw : boat.yaw;
    one.yaw += Math.max(-2.2 * dt, Math.min(2.2 * dt, wrap(aim - one.yaw)));
  }
  // The middle thwart, as base/seat.js has it.
  get chair() {
    if (!this.aboard) return null;
    const [x, z] = this.#spot(0, 0.25),
      y = this.aboard.y - 0.12;
    return { x, y: y + 0.405, z, lip: 0.12, floor: y + 0.02 };
  }
  // A place in the boat's own measure: right, and back from the middle.
  #spot(u, v) {
    const { x, z, yaw } = this.boat,
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    return [x + u * c + v * s, z - u * s + v * c];
  }

  // ---------------------------------------------------------------- the line
  cast() {
    const { st, one } = this.g;
    if (count(this.o.s.fish) >= BASKET) return this.o.say('There is no room for another fish.', 4);
    // a little to the right, or one's own back is in the way of seeing the float; straight ahead where the water is narrow
    for (const yaw of [st.yaw - (st.first ? 0.05 : 0.3), st.yaw])
      for (const d of this.o.casts ?? [CAST, 5.5, 4]) {
        const x = st.x - Math.sin(yaw) * d,
          z = st.z - Math.cos(yaw) * d;
        if (deep(x, z) < (this.o.least ?? 0.45) || this.o.blocked(x, z)) continue;
        this.line = { x, z, yaw, state: 'fly', t: 0 };
        if (!this.aboard) one.play('interact', { arms: true });
        this.g.sound.swish();
        return true;
      }
    return this.o.say('There is no water deep enough there.', 3);
  }
  reel() {
    this.line = null;
  }
  // What the one button does with it now, and what it is called.
  get word() {
    const l = this.line;
    return !l
      ? 'Cast'
      : l.state === 'bite' || l.state === 'tired'
        ? 'Pull'
        : l.state === 'runs'
          ? 'Hold'
          : 'Reel in';
  }
  pull() {
    const l = this.line,
      { say } = this.o;
    if (!l) return this.cast();
    if (l.state === 'fly') return;
    if (l.state === 'runs') {
      // pulling against it while it runs
      l.strain = (l.strain ?? 0) + 1;
      if (Math.random() < 0.3 * l.strain) {
        this.reel();
        this.g.sound.twang();
        return say('The line parts. It was a good one.', 4);
      }
      return say('It is still running. Let it.', 2);
    }
    if (l.state === 'bite' || l.state === 'tired') {
      l.left--;
      this.g.sound.slap(0.25);
      this.ring(l.x, l.z, 1.4);
      l.x += (this.g.st.x - l.x) * 0.22;
      l.z += (this.g.st.z - l.z) * 0.22;
      if (l.left <= 0) return this.#land(l);
      if (l.state === 'bite')
        say(l.kind === 'pike' ? 'It nearly takes the rod out of your hands.' : 'A heavy one.', 3);
      Object.assign(l, { state: 'runs', t: 0, long: 1 + 1.4 * Math.random() });
      return;
    }
    const early = l.nibble > 0;
    this.reel();
    if (early) say('Too soon. It had only touched it.', 3);
  }
  #land(l) {
    const { kind } = l;
    this.reel();
    this.jump(kind, l.x, l.z, 1);
    this.o.caught(kind);
  }
  // A fish out of the water for a moment; to: towards whoever has caught it.
  jump(kind, x, z, to = 0) {
    const { st } = this.g;
    Object.assign(this.leap[kind], { t: 0, x, z, a: Math.random() * 6.283, to });
    if (to) this.leap[kind].a = Math.atan2(x - st.x, z - st.z);
    this.ring(x, z, 1.6);
  }
  #fish(dt, day, rain) {
    const l = this.line,
      { s } = this.o;
    l.t += dt;
    if (l.state === 'fly') {
      if (l.t < 0.7) return;
      l.state = 'wait';
      l.t = 0;
      this.ring(l.x, l.z, 0.8);
      this.g.sound.slap(0.1);
      return;
    }
    if (l.state === 'wait') {
      l.nibble = Math.max(0, (l.nibble ?? 0) - dt);
      if (l.next > 0) {
        // it has touched the bait, and now it takes it
        if ((l.next -= dt) <= 0) {
          const { pulls } = KINDS[l.kind];
          Object.assign(l, { state: 'bite', t: 0, left: pulls, next: 0 });
          this.g.sound.slap(0.35);
          this.ring(l.x, l.z, 1.5);
          s.pulls = (s.pulls ?? 0) + 1;
          if (s.pulls < 6) this.o.say('Pull!', 1.4);
        }
        return;
      }
      const { rate, of } = bites(l.x, l.z, this.shoal, s.lake, day, rain, this.o.far);
      if (Math.random() < 1 - Math.exp(-rate * dt)) {
        l.kind = which(of, Math.random());
        l.next = 0.5 + 0.8 * Math.random();
        l.nibble = 1.4;
        this.ring(l.x, l.z, 0.5);
      }
      return;
    }
    if (l.state === 'runs') {
      const a = this.g.clock * 1.7;
      l.x += Math.cos(a) * 0.9 * dt;
      l.z += Math.sin(a) * 0.9 * dt;
      if (Math.random() < dt * 3) this.ring(l.x, l.z, 0.7);
      if (l.t > l.long) Object.assign(l, { state: 'tired', t: 0, strain: 0 });
      return;
    }
    // bite or tired: only for a moment
    if (l.t < (l.state === 'bite' ? 1.8 : 1.6)) return;
    if (l.state === 'tired' && (l.lost = (l.lost ?? 0) + 1) < 3)
      return Object.assign(l, { state: 'runs', t: 0, long: 1.2 });
    this.reel();
    this.o.say(l.state === 'bite' ? 'Gone, and the bait with it.' : 'It has had enough of you, and goes.', 3);
  }

  // ---------------------------------------------------------------- every frame
  update(dt, { day, rain, playing, rate }) {
    const { st, one } = this.g,
      { boat, level: y, line } = this,
      lake = this.o.at();
    if ((this.look -= dt) < 0) {
      this.look = 1;
      this.shoal = this.o.shoals?.() ?? shoals(lake, this.o.s.lake, day, (x, z) => deep(x, z) > 0.6);
    }
    if (line && playing) rate > 3 ? this.reel() : this.#fish(dt, day, rain);
    // what gives them away: rings where they feed, and now and then a whole fish
    const w = lively(day, rain);
    for (const q of this.shoal)
      if (Math.random() < dt * 0.55 * w) {
        const a = Math.random() * 6.283,
          r = 4 * Math.sqrt(Math.random()),
          x = q.x + Math.cos(a) * r,
          z = q.z + Math.sin(a) * r;
        if (Math.random() < 0.07) {
          this.jump(q.kind, x, z);
          if (Math.hypot(x - st.x, z - st.z) < 40) this.g.sound.slap(0.12);
        } else this.ring(x, z, 0.5 + 0.5 * Math.random());
      }
    for (const r of this.rings) {
      r.t += dt;
      const u = r.t / 2.6;
      r.mesh.visible = u < 1;
      if (u >= 1) continue;
      r.mesh.scale.set(r.size * (0.15 + 1.1 * u), 1 - u, r.size * (0.15 + 1.1 * u));
      r.at.y = y + 0.012 - 0.03 * u;
    }
    for (const f of Object.values(this.leap)) {
      const long = f.to ? 0.8 : 0.75,
        u = (f.t += dt) / long;
      f.mesh.visible = u < 1;
      if (u >= 1) {
        if (!f.to && !f.done && f.t < 2) this.ring(f.x - Math.sin(f.a) * 1.2, f.z - Math.cos(f.a) * 1.2, 1.2);
        f.done = true;
        continue;
      }
      f.done = false;
      const far = f.to ? Math.hypot(f.x - st.x, f.z - st.z) - 0.5 : 1.2;
      f.at.x = f.x - Math.sin(f.a) * far * u;
      f.at.z = f.z - Math.cos(f.a) * far * u;
      f.at.y = y + (f.to ? 1.6 : 0.6) * 4 * u * (1 - u) + (f.to ? 0.5 * u : 0) - 0.05;
      f.mesh.rotation.set(1.1 * (1 - 2 * u), f.a, f.to ? u * 9 : 0);
    }
    this.#rod(line, st, one, y);
    this.#aboard(boat, y);
  }
  #rod(line, st, one, y) {
    for (const o of [this.rod, this.cord, this.float]) o.mesh.visible = !!line;
    if (!line) return;
    const yaw = one.yaw,
      f = [-Math.sin(yaw), -Math.cos(yaw)],
      r = [Math.cos(yaw), -Math.sin(yaw)],
      low = this.aboard ? 0.72 : 1.05,
      strain =
        line.state === 'runs' ? 0.25 + 0.06 * Math.sin(this.g.clock * 31) : line.state === 'tired' ? 0.4 : 0,
      up = line.state === 'fly' ? 1.5 - 1.1 * Math.min(1, line.t / 0.35) : 0.42 + strain;
    this.rod.at.x = st.x + f[0] * 0.42 + r[0] * 0.26;
    this.rod.at.z = st.z + f[1] * 0.42 + r[1] * 0.26;
    this.rod.at.y = st.y + low;
    this.rod.mesh.rotation.set(up, yaw, 0);
    const L = 2.62,
      tip = [
        this.rod.at.x + f[0] * Math.cos(up) * L,
        this.rod.at.y + Math.sin(up) * L,
        this.rod.at.z + f[1] * Math.cos(up) * L,
      ];
    const u = line.state === 'fly' ? Math.min(1, line.t / 0.7) : 1,
      dip =
        line.state === 'bite' || line.state === 'runs' || line.state === 'tired'
          ? -0.12
          : line.nibble > 0
            ? -0.04 * Math.abs(Math.sin(this.g.clock * 16))
            : 0.012 * Math.sin(this.g.clock * 2.1),
      end = [
        tip[0] + (line.x - tip[0]) * u,
        (line.state === 'fly' ? tip[1] + (y - tip[1]) * u + 1.6 * u * (1 - u) : y + 0.02) + dip,
        tip[2] + (line.z - tip[2]) * u,
      ];
    [this.float.at.x, this.float.at.y, this.float.at.z] = end;
    const d = new THREE.Vector3(end[0] - tip[0], end[1] - tip[1], end[2] - tip[2]),
      long = d.length();
    this.cord.at.x = (tip[0] + end[0]) / 2;
    this.cord.at.y = (tip[1] + end[1]) / 2;
    this.cord.at.z = (tip[2] + end[2]) / 2;
    this.cord.mesh.quaternion.setFromUnitVectors(UP, d.divideScalar(long || 1));
    this.cord.mesh.scale.set(1, long, 1);
  }
  // The oars, and what has been caught, on the boards.
  #aboard(boat, y) {
    const a = this.stroke * 6.283,
      going = this.aboard && this.aboard.v > 0.15 && !this.line;
    this.oars.forEach((o, i) => {
      const e = i ? 1 : -1;
      o.mesh.visible = !!boat;
      if (!boat) return;
      if (!this.aboard) {
        [o.at.x, o.at.z] = this.#spot(e * 0.2, 0.9);
        o.at.y = y + 0.46;
        o.mesh.rotation.set(0, boat.yaw + Math.PI, 0);
        return;
      }
      [o.at.x, o.at.z] = this.#spot(e * 0.55, 0.45);
      o.at.y = y + 0.56;
      const sweep = going ? 0.42 * Math.cos(a) : 0.5,
        dip = going ? 0.2 - 0.15 * Math.sin(a) : 0.12;
      o.mesh.rotation.set(dip, boat.yaw + e * (1.5 - sweep), 0);
    });
    const { fish } = this.o.s,
      l = Object.keys(KINDS)
        .reverse()
        .flatMap(k => Array(Math.min(8, fish[k] ?? 0)).fill(k));
    this.lie.forEach((of, i) => {
      for (const k in of) {
        const o = of[k];
        o.mesh.visible = !!this.aboard && l[i] === k;
        if (!o.mesh.visible) continue;
        [o.at.x, o.at.z] = this.#spot(
          -0.18 + 0.12 * (i % 4),
          -0.55 - 0.3 * (i >> 2) + 0.1 * hash(i, 3, 1539),
        );
        o.at.y = y + 0.2;
        o.mesh.rotation.set(0, boat.yaw + 0.5 * hash(i, 4, 1539), 1.45);
      }
    });
  }
}

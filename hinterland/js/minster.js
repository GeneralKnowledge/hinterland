// The cathedral of a city and the statues in its square, as one can see and visit them. What they are and why is in monuments.js; how they are drawn in
// base/great.js, base/statues.js and base/light.js. They stand on ground that nobody builds on (`keep` of the quarter, city.js).
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason, given } from 'base/blocks.js';
import { Soil, soilMesh } from 'base/soil.js';
import { great, hallOf, pews, plan } from 'base/great.js';
import { monument } from 'base/statues.js';
import { Light } from 'base/light.js';
import { Leaf } from 'base/leaf.js';
import { hash } from 'base/random.js';
import { minster, since, statues, service, pages, SIZE } from './monuments.js';

const FLOOR = 0.34, // over the ground
  COME = 44, // so many at a great service
  FEW = 9,
  // where the statues stand, across and before the door
  SPOTS = { old: [-6.4, -8.6], new: [6.4, -8.6], god: [-9.6, -4.6], hero: [9.6, -4.6] },
  EARLY = 0.075, // they set out so long before, and stay so long after
  LATE = 0.03;

export class Minster {
  // at: { x, z } the middle of its ground from the middle of the city, along: [x, z] which way it is long, L: how long; street: the nearest one, its radius
  constructor(city, { at, along, L, street, names }) {
    Object.assign(this, { city, at, along, L, street, names });
    this.meshes = new Map();
    this.things = new Map();
    this.leaf = new Leaf({
      title: () => this.head,
      onShut: () => city.g.shell.play(),
      lines: () => this.page(),
    });
  }
  // A world begins: how it came about there.
  begin(seed) {
    if (this.seed === seed) return;
    this.clear();
    this.seed = seed;
    const { at, along, L, names, city } = this,
      s = hash(Math.floor(seed) % 1e6, Math.floor((seed % 1) * 1e6), 2100),
      m = (this.m = minster(s, along, names)),
      P = (this.P = plan(m.rec)),
      C = city.at;
    m.hero = names[0][Math.floor(hash(1, Math.floor(s * 9973), 2108) * names[0].length)] + names[1][Math.floor(hash(2, Math.floor(s * 9973), 2108) * names[1].length)]; // prettier-ignore
    // its far end 1.4 m from the end of its ground, and the square before its door
    const dir = along.map(v => v * m.aim.to),
      s0 = L / 2 - 1.4 - P.end;
    this.d = {
      x: C.x + at.x + dir[0] * s0,
      y: C.y + FLOOR,
      z: C.z + at.z + dir[1] * s0,
      yaw: Math.atan2(dir[0], dir[1]),
    };
    this.seats = pews(m.rec)
      .flatMap(q => [-0.45, 0.45].map(e => [q.x + e * Math.min(1, q.w / 1.7), q.z - 0.02]))
      .sort((a, b) => b[1] - a[1]);
    this.came = new Map();
  }
  // Between the frame of the building (x across, z from its door to the altar) and the world.
  to(u, v) {
    const { d } = this,
      c = Math.cos(d.yaw),
      s = Math.sin(d.yaw);
    return [d.x + u * c + v * s, d.z - u * s + v * c];
  }
  from(x, z) {
    const { d } = this,
      c = Math.cos(d.yaw),
      s = Math.sin(d.yaw);
    return [(x - d.x) * c - (z - d.z) * s, (x - d.x) * s + (z - d.z) * c];
  }
  // How much higher than the ground one stands there. x, z: from the middle of the city.
  lift(x, z) {
    if (!this.d) return 0;
    const C = this.city.at,
      [u, v] = this.from(x + C.x, z + C.z),
      { P } = this;
    if (v < -1.9 || v > P.end) return 0;
    if (v < -0.2) return Math.abs(u) < 2.2 ? (v < -1.1 ? FLOOR - 0.16 : FLOOR - 0.05) : 0;
    const w = v < P.z1 ? P.side : v < P.zc ? P.wing : P.half;
    return Math.abs(u) < w ? FLOOR + 0.02 : 0;
  }

  // ---------------------------------------------------------------- drawing it
  #put(id, mason, casts = true) {
    const { stage, homes } = this.city,
      o = new THREE.Mesh(given(mason.geometry()), homes.mat);
    o.rotation.y = this.d.yaw;
    o.renderOrder = 1;
    this.meshes.set(id, stage.put(o, this.d, casts));
    return o;
  }
  #take(id) {
    const e = this.meshes.get(id);
    if (!e) return;
    this.city.stage.take(e);
    e.object.geometry.dispose();
    this.meshes.delete(id);
  }
  *build() {
    const { m, d, city, P } = this,
      [b, near, fine, glass] = [0.3, 0.4, 0.5, 0.6].map(s => new Mason(s)),
      panes = [];
    great(b, near, m.rec, { fine, glass, panes });
    yield;
    this.#put('all', b);
    this.inner = this.#put('near', near);
    this.fine = this.#put('fine', fine);
    this.glass = this.#put('glass', glass, false);
    this.#feet();
    yield;
    const hall = hallOf(m.rec);
    this.light ??= new Light(city.stage);
    this.light.set('minster', d, panes, hall);
    this.things.set('all', {
      d,
      solids: b.solids,
      rooms: [{ c: hall.c, h: hall.h }],
      R: P.end + 14,
      reach: 60,
    });
  }
  // Dirt and moss along the foot of the walls and round whatever statues stand there.
  #feet() {
    const { P } = this,
      y = 0.055 - FLOOR,
      soil = new Soil(0.7),
      long = (w, a, b) => soil.square(0, (a + b) / 2, 2 * w, b - a, 0, y, { wide: 0.95, full: 0.9, moss: 0.8 }), // prettier-ignore
      { z1, zc, z2, R } = P;
    long(P.side + 0.6, -0.2, z1);
    long(P.wing + 0.5, z1, zc);
    if (z2 > zc) {
      long(P.half + 0.6, zc, z2);
      soil.foot(Array.from({ length: 9 }, (_, i) => [Math.cos((i * Math.PI) / 8) * (R + 0.35), z2 + Math.sin((i * Math.PI) / 8) * (R + 0.35)]), y, { wide: 0.95, full: 0.9, moss: 0.8 }); // prettier-ignore
    }
    soil.square(0, -1.05, 4.4, 1.7, 0, y, { wide: 0.5, moss: 0.3 });
    for (const s of this.list ?? []) soil.square(...SPOTS[s.at], 2.36, 2.36, 0, y, { wide: 0.45, full: 0.8, moss: 0.8 }); // prettier-ignore
    this.#take('feet');
    const o = soilMesh(soil, this.city.stage, this.city.homes);
    o.rotation.y = this.d.yaw;
    this.meshes.set('feet', this.city.stage.put(o, this.d, false));
  }
  #statue(s) {
    const id = 'st ' + s.at,
      b = new Mason(0.4),
      [u, v] = SPOTS[s.at],
      [x, z] = this.to(u, v),
      at = { x, y: this.city.at.y, z, yaw: this.d.yaw },
      { stage, homes } = this.city;
    monument(b, s.q, { years: s.years, candles: s.at === 'god' ? 3 : 0 });
    this.#take(id);
    const o = new THREE.Mesh(given(b.geometry()), homes.mat);
    o.rotation.y = at.yaw;
    o.renderOrder = 1;
    this.meshes.set(id, stage.put(o, at));
    this.things.set(id, { d: at, solids: b.solids, rooms: [], R: 4, reach: 6 });
  }
  update(dt, day) {
    if (!this.d) return;
    const { city, d } = this,
      { eye } = city,
      far = Math.hypot(eye.x - d.x, eye.z - d.z);
    if (this.work) {
      if (this.work.next().done) this.work = null;
    } else if (!this.meshes.has('all') && far < 700) this.work = this.build();
    if (!this.inner) return;
    const [u, v] = this.from(eye.x, eye.z);
    this.inner.visible = this.glass.visible = Math.abs(u) < 60 && v > -70 && v < 95;
    this.fine.visible = far < 110;
    this.lightUp ??= city.stage.before.push(() => this.light?.on.size && this.light.update(city.stage.eye)); // after the taverns have said how dark it is with them
    if ((this.look = (this.look ?? 0) - dt) > 0) return;
    this.look = 2;
    const { books, side, g } = city,
      seen = since(
        g.ledger.deeds({ kind: ['died', 'slain', 'overthrown'], to: side }, 40),
        side,
        books?.ruler,
        city.trade?.court?.(side)?.reigns,
      );
    this.list = statues(this.m, seen, day);
    for (const s of this.list) {
      const sig = JSON.stringify([s.q, Math.floor(s.years / 8)]);
      if (this.things.get('st ' + s.at)?.sig === sig) continue;
      this.#statue(s);
      this.things.get('st ' + s.at).sig = sig;
      this.#feet();
      return void (this.look = 0.1); // one at a time
    }
  }
  clear() {
    for (const id of [...this.meshes.keys()]) this.#take(id);
    this.things.clear();
    this.light?.drop('minster');
    this.work = this.inner = this.d = null;
  }
  around(x, z, r, out) {
    for (const t of this.things.values()) if (Math.hypot(t.d.x - x, t.d.z - z) < r + t.R) out.push(t);
  }

  // ---------------------------------------------------------------- who comes
  // Where one of the city's people is in a stretch of the day, if that is any of our business. from: when it begins; long: how long it is.
  spot(m, from, long) {
    if (
      !this.d ||
      m.role ||
      m.moved ||
      ['guard', 'trader', 'carrier', 'child'].includes(m.job) ||
      (m.i >= 700 && m.i < 780)
    )
      return null;
    const d = Math.floor(from + long),
      s = service(this.m, from + long);
    if (!s) return null;
    const t = d + s.hour;
    if (from > t + LATE || from + long < t - EARLY) return null;
    const n = this.#list(d, s).indexOf(m.i);
    if (n < 0) return null;
    const { city, d: D } = this,
      C = city.at,
      polar = (u, v) => {
        const [x, z] = this.to(u, v);
        return [Math.hypot(x - C.x, z - C.z), Math.atan2(z - C.z, x - C.x)];
      },
      leads = !n,
      altar = this.m.rec.parts.choir ? this.P.z2 - 0.4 : this.P.zc - 2.2,
      [u, v] = leads ? [0, altar - 1.9] : this.seats[n - 1],
      [r, a] = polar(u, v),
      way = [polar(0, -9), polar(0, -2.6), polar(0, 1.5), polar(0, leads ? v - 1.2 : v)];
    return {
      r,
      a,
      act: leads
        ? hash(m.i, d, 2110) < 0.5
          ? 'singing'
          : 'pray'
        : hash(m.i, d, 2111) < 0.5
          ? 'sitting-idle'
          : 'sitting-talking',
      yaw: D.yaw + (leads ? 0 : Math.PI),
      gear: 0,
      street: this.street,
      place: 'minster',
      via: [[this.street, way[0][1]], ...way],
      ...(leads ? {} : { seat: true, high: 0.5 }),
    };
  }
  // The same people all through one day, and mostly the same from day to day.
  #list(d, { great }) {
    if (!this.came.has(d)) {
      const l = this.city.folk
        .filter(
          m =>
            !m.role &&
            !m.moved &&
            !['guard', 'trader', 'carrier', 'child'].includes(m.job) &&
            !(m.i >= 700 && m.i < 780),
        )
        .map(m => [
          hash(m.i, 0, 2112) * 0.8 + hash(m.i, d, 2113) * 0.2 + (m.job === 'faithful' ? 0 : 0.5),
          m.i,
        ])
        .sort((a, b) => a[0] - b[0])
        .slice(0, 1 + Math.min(this.seats.length, great ? COME : FEW));
      if (this.came.size > 4) this.came.clear();
      this.came.set(d, l.map(q => q[1])); // prettier-ignore
    }
    return this.came.get(d);
  }

  // ---------------------------------------------------------------- reading
  hands(st, l) {
    if (!this.d) return;
    const [u, v] = this.from(st.x, st.z);
    if (Math.abs(u) > 14 || v < -14 || v > this.P.end) return;
    for (const s of this.list ?? []) {
      const [a, b] = SPOTS[s.at],
        e = Math.hypot(u - a, v - b);
      if (e < 2.9) l.push({ d: e * 0.6, label: 'Read what it says', stay: true, act: () => this.open(s) });
    }
    const e = Math.hypot(u, v - 2.2);
    if (e < 2.4) l.push({ d: e, label: 'Look round', stay: true, act: () => this.open(null) });
  }
  open(s) {
    this.head = s ? s.title : 'The cathedral';
    this.at_ = s;
    this.city.g.shell.aside(this.leaf);
  }
  page() {
    return this.at_ ? [{ text: this.at_.text, small: this.at_.small }] : pages(this.m);
  }
  // Somewhere to look at it from, for front() of the city.
  front(k) {
    if (!['minster', 'in minster', 'statues'].includes(k)) return null;
    if (!this.d) this.begin(this.city.g.st.seed); // somebody goes there before the city stands
    const at = {
      minster: [3, -20, 0, 10, 0.16],
      'in minster': [0, 5.5, 0, 26, 0.08],
      statues: [2.4, -13.5, 6.4, -8.6, 0.1],
    }[k];
    return at ? this.view(...at) : null;
  }
  // u, v in its own frame, looking at U, V.
  view(u, v, U, V, pitch) {
    const [x, z] = this.to(u, v),
      [X, Z] = this.to(U, V);
    return { x, z, yaw: Math.atan2(x - X, z - Z), pitch };
  }
}
export { SIZE };

// Moths, spiders and storks. Moths go round whatever burns or hangs lit in the night. A spider sits in a web strung beside a tree, waits at the middle, runs to
// what flies into it, and goes to the edge when somebody comes close; rain takes the web down. From spring to late summer a pair of storks has a nest on the
// highest tower of a city: one stands by the young and clatters its bill, the other is out feeding in the wet ground and flies back.
import * as THREE from 'base/vendor/three.module.min.js';
import { Birds } from 'base/birds.js';
import { cry } from 'base/calls.js';
import { own } from 'base/herds.js';
import { YEAR } from 'base/season.js';
import { sample, water } from './map.js';

const { sin, cos, hypot, min, max, floor, PI, random, atan2 } = Math,
  R = (a, b) => a + (b - a) * random(),
  MOTHS = 8, // to a light
  LIGHTS = 4,
  WEBS = 5;

// The threads of one web, flat in x and y, half a metre across: spokes, and rings that sag between them.
export function web(seed) {
  const N = 13,
    at = (i, r) => {
      const a = (i / N) * 2 * PI + own(`${seed} ${i % N}`, 3501) * 0.25;
      return [sin(a) * r, cos(a) * r, 0];
    },
    p = [];
  for (let i = 0; i < N; i++) p.push(0, 0, 0, ...at(i, 0.52));
  for (let r = 0.07; r < 0.46; r += 0.06)
    for (let i = 0; i < N; i++) p.push(...at(i, r), ...at(i + 1, r));
  return p;
}

// A stork's nest: a heap of crossed sticks, about a metre across.
export function heap(seed) {
  const p = [],
    h = (i, k) => own(`${seed} ${i}`, k);
  for (let i = 0; i < 90; i++) {
    const a = h(i, 3511) * 2 * PI,
      r = 0.28 + 0.24 * h(i, 3512),
      b = a + 0.9 + 0.9 * h(i, 3513),
      y = 0.22 * h(i, 3514) - 0.06,
      w = 0.025,
      A = [sin(a) * r, y, cos(a) * r],
      B = [sin(b) * r, y + 0.1 * (h(i, 3515) - 0.5), cos(b) * r];
    p.push(...A, ...B, B[0], B[1] + w, B[2], ...A, B[0], B[1] + w, B[2], A[0], A[1] + w, A[2]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x4a3a28, side: THREE.DoubleSide }));
}

// Where storks build in a city: the point of the highest roofed tower of its wall, [x, y, z] in the world, or null.
export function perch(c) {
  const towers = (c.rampart?.w?.towers ?? []).filter(t => t.left !== 'gone' && !t.open),
    roofed = towers.filter(t => t.roof),
    high = t => t.y + t.high + (t.roof ? 2 + (t.wide / 2 - 0.3) * t.steep : 0),
    t = (roofed.length ? roofed : towers).sort((a, b) => high(b) - high(a))[0];
  if (!t) return null;
  const S = c.rampart.w.line.sides,
    s = S[t.side],
    o = t.corner ? S[(t.side + S.length - 1) % S.length] : s,
    a = atan2(s.nz + o.nz, s.nx + o.nx),
    v = ((t.corner ? 1.75 : 1.5) + t.wide - 0.9) / 2;
  return [c.at.x + t.x + cos(a) * v, c.at.y + high(t), c.at.z + t.z + sin(a) * v];
}

export class Roosts {
  // g: { st, date(), smalls, grove, cities, folk(), ledger, roads, air, sound, edge.stage, sky }
  constructor(g, land = { h: sample, water }) {
    Object.assign(this, { g, land, t: 0, look: 0, moths: new Map(), webs: new Map(), storks: null, birds: null });
  }
  #make(kind, x, y, z, o = {}) {
    return this.g.smalls.put(kind, x, y, z, R(0, 6.28), { size: 1, coat: 0, seed: random(), ...o });
  }
  #drop(l) {
    for (const b of l) this.g.smalls.take(b);
    l.length = 0;
  }
  hide() {
    for (const l of this.moths.values()) this.#drop(l);
    this.moths.clear();
    for (const w of this.webs.values()) this.#unhang(w);
    this.webs.clear();
    this.#leave();
  }
  // ---- moths
  lights(who) {
    const { g } = this,
      l = [];
    // (a city keeps its lamps from its own middle)
    for (const c of g.cities ?? []) for (const [x, y, z, size] of c.lamps ?? []) if (size < 5 && hypot(c.at.x + x - who.x, c.at.z + z - who.z) < 24) l.push({ x: c.at.x + x, y: (c.at.y ?? 0) + y, z: c.at.z + z }); // prettier-ignore
    const fires = [...(g.roads?.fires ?? []), ...(g.ledger?.made(who.x, who.z, 24, 'fire') ?? []).filter(o => o.lit !== false), ...(g.folk?.() ?? []).flatMap(p => p.people.camps ?? [])]; // prettier-ignore
    for (const f of fires) if (hypot(f.x - who.x, f.z - who.z) < 24) l.push({ x: f.x, y: (f.y ?? this.land.h(f.x, f.z)) + 0.9, z: f.z }); // prettier-ignore
    return l.sort((a, b) => hypot(a.x - who.x, a.z - who.z) - hypot(b.x - who.x, b.z - who.z)).slice(0, LIGHTS);
  }
  #moths(dt, on) {
    for (const l of this.moths.values())
      for (const b of l) {
        const p = b.p,
          a = b.turn + this.t * b.rate,
          // round and round, in and out, and now and then at rest on the post below
          still = sin(this.t * 0.21 + b.seed * 40) > 0.75,
          r = still ? 0.09 : b.r * (1 + 0.5 * sin(a * 2.3));
        b.x = p.x + sin(still ? b.turn : a) * r;
        b.z = p.z + cos(still ? b.turn : a * 1.25) * r;
        b.y = on ? p.y + (still ? -0.25 : 0.25 * sin(a * 1.7 + b.seed * 6)) : -999;
        b.yaw = a + PI / 2;
        b.size = still ? 1 : 0.75 + 0.5 * Math.abs(sin(this.t * 31 + b.seed * 9)); // the beat of its wings
      }
  }
  // ---- spiders
  #hang(t, key) {
    const a = own(key, 3502) * 6.28,
      x = t.x + sin(a) * ((t.r ?? 0.3) + 0.5),
      z = t.z + cos(a) * ((t.r ?? 0.3) + 0.5),
      y = this.land.h(x, z) + 0.7 + own(key, 3503) * 0.8,
      at = { x, y, z },
      geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(web(key), 3));
    const mesh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xd8d8d0, transparent: true, opacity: 0.4, depthWrite: false })); // prettier-ignore
    mesh.rotation.y = a + PI / 2;
    const placed = this.g.edge.stage.put(mesh, at, false);
    const spider = this.#make('spider', x, y, z, { coat: +(own(key, 3504) < 0.5), size: R(1.8, 2.6), pitch: -PI / 2, out: 0, fly: true }); // prettier-ignore
    return { at, mesh, placed, spider, a: a + PI / 2, fly: R(8, 30), to: null };
  }
  #unhang(w) {
    this.g.edge.stage.take(w.placed);
    w.mesh.geometry.dispose();
    w.mesh.material.dispose();
    this.g.smalls.take(w.spider);
  }
  #spider(w, dt, who, rain) {
    const b = w.spider,
      near = hypot(w.at.x - who.x, w.at.z - who.z) < 1.4;
    w.mesh.visible = !rain;
    // where in the web it is: [along, up] from the middle
    let u = 0,
      v = 0;
    if (near || rain) [u, v] = [0, 0.5];
    else if ((w.fly -= dt) < 0) {
      // something has flown in: out to it, wrap it, and back
      w.to ??= [R(-0.3, 0.3), R(-0.3, 0.3)];
      [u, v] = w.to;
      if (w.fly < -3.5) Object.assign(w, { fly: R(15, 60), to: null });
    }
    const du = u - (w.u ?? 0),
      dv = v - (w.v ?? 0),
      d = hypot(du, dv),
      s = min(d, dt * 0.45);
    w.u = (w.u ?? 0) + (d ? (du / d) * s : 0);
    w.v = (w.v ?? 0) + (d ? (dv / d) * s : 0);
    b.x = w.at.x + cos(w.a) * w.u;
    b.z = w.at.z - sin(w.a) * w.u;
    b.y = w.at.y + w.v;
    b.yaw = w.a;
    b.wag = d > 0.01 ? 0.3 * sin(this.t * 30) : w.to && w.fly < 0 ? 0.6 * sin(this.t * 12) : 0;
  }
  // ---- storks
  #leave() {
    if (!this.storks) return;
    this.#drop(this.storks.all);
    const { heap: h, placed } = this.storks;
    this.g.edge.stage.take(placed);
    h.geometry.dispose();
    h.material.dispose();
    this.storks = null;
  }
  #storks(dt, who, date) {
    const season = floor((((date % YEAR) + YEAR) % YEAR) / (YEAR / 4)),
      part = date - floor(date),
      c = season < 2 && (this.g.cities ?? []).find(c => hypot(c.at.x - who.x, c.at.z - who.z) < c.at.wide + 200),
      top = c && perch(c);
    if (!top) return this.#leave();
    if (this.storks?.c !== c) {
      this.#leave();
      const [x, y, z] = top,
        nest = { x, y: y + 0.2, z };
      // wet ground to feed in, outside the walls
      let field = null;
      for (let k = 0; k < 40 && !field; k++) {
        const a = k * 2.399,
          r = c.at.wide + 25 + k * 4,
          X = c.at.x + r * sin(a),
          Z = c.at.z + r * cos(a);
        if (this.land.water(X, Z) < this.land.h(X, Z) - 0.05 && (k > 25 || this.land.water(X + 9, Z) > this.land.h(X + 9, Z) - 1)) field = { x: X, z: Z }; // prettier-ignore
      }
      field ??= { x: c.at.x + c.at.wide + 30, z: c.at.z };
      const s = (this.storks = { c, nest, field, all: [], t: 20, away: 'feeds' });
      s.stays = this.#make('stork', x + 0.35, nest.y, z, { fly: true });
      s.goes = this.#make('stork', field.x, this.land.h(field.x, field.z), field.z, { size: 1.04 });
      s.young = season === 0 || part < 1 ? [0, 1, 2].map(i => this.#make('stork', x - 0.3 + 0.2 * i, nest.y - 0.25, z - 0.25 + 0.2 * (i % 2), { size: season ? 0.7 : 0.4, fly: true })) : []; // prettier-ignore
      s.all.push(s.stays, s.goes, ...s.young);
      s.heap = heap(`${x | 0},${z | 0}`);
      s.placed = this.g.edge.stage.put(s.heap, { x, y, z }, false);
    }
    const s = this.storks,
      { stays, goes, nest, field } = s;
    s.t -= dt;
    // on the nest: preens, looks about, and now and then throws its head back and clatters
    s.clatter = (s.clatter ?? R(6, 25)) - dt;
    if (s.clatter < 0) {
      if (!s.said) {
        s.said = true;
        const { eye } = this.g.edge.stage,
          d = hypot(stays.x - eye.x, stays.z - eye.z);
        if (d < 90) cry(this.g.sound, 'clapper', 0.5, 1 / (1 + (d / 30) ** 2), 0);
      }
      stays.pitch = 0.35 + 0.12 * sin(this.t * 28);
      if (s.clatter < -2) Object.assign(s, { clatter: R(20, 60), said: false });
    } else {
      stays.pitch = 0;
      stays.low = 0.35 * max(0, sin(this.t * 0.4));
      stays.look = 0.8 * sin(this.t * 0.23);
    }
    s.young.forEach((b, i) => (b.low = s.away === 'home' ? 0 : 0.25 * max(0, sin(this.t * 2 + i * 2)))); // begging
    if (s.away === 'feeds') {
      // it paces the wet ground, and stabs
      s.step = (s.step ?? 0) - dt;
      if (s.step < -2.5) Object.assign(s, { step: R(0.8, 2), head: R(0, 6.28) });
      const v = s.step > 0 ? 0.5 : 0;
      goes.x -= sin(s.head ?? 0) * v * dt;
      goes.z -= cos(s.head ?? 0) * v * dt;
      if (hypot(goes.x - field.x, goes.z - field.z) > 9) s.head = atan2(goes.x - field.x, goes.z - field.z);
      goes.yaw = s.head ?? 0;
      goes.v = v;
      goes.walked = (goes.walked ?? 0) + v * dt;
      goes.step = goes.walked * 7;
      goes.y = this.land.h(goes.x, goes.z);
      goes.low = v ? 0.15 : max(0, sin(this.t * 2.5)) ** 3;
      if (s.t < 0 || hypot(goes.x - who.x, goes.z - who.z) < 14) Object.assign(s, { away: 'flies', t: 7, from: { x: goes.x, y: goes.y, z: goes.z }, to: { ...nest, x: nest.x - 0.35 } }); // prettier-ignore
    } else if (s.away === 'flies' || s.away === 'leaves') {
      const u = min(1, 1 - s.t / 7);
      goes.x = s.from.x + (s.to.x - s.from.x) * u;
      goes.z = s.from.z + (s.to.z - s.from.z) * u;
      goes.y = s.from.y + (s.to.y - s.from.y) * u + sin(u * PI) * 8;
      goes.yaw = atan2(s.from.x - s.to.x, s.from.z - s.to.z);
      goes.pitch = -0.25;
      goes.v = goes.low = 0;
      if (u >= 1) {
        goes.pitch = 0;
        Object.assign(s, s.away === 'flies' ? { away: 'home', t: R(12, 30) } : { away: 'feeds', t: R(30, 80) });
      }
    } else if (s.t < 0) Object.assign(s, { away: 'leaves', t: 7, from: { x: goes.x, y: goes.y, z: goes.z }, to: { x: field.x, y: this.land.h(field.x, field.z), z: field.z } }); // prettier-ignore
  }
  update(dt) {
    const { g } = this,
      who = g.st,
      date = g.date(),
      part = date - floor(date),
      night = part > 0.68 || part < 0.02,
      winter = floor((((date % YEAR) + YEAR) % YEAR) / (YEAR / 4)) === 3,
      rain = (g.air?.rain ?? 0) > 0.25;
    this.t += dt;
    if ((this.look -= dt) < 0) {
      this.look = 1.2;
      const lit = night && !winter && !rain ? this.lights(who) : [],
        keys = new Set(lit.map(p => `${p.x | 0},${p.z | 0}`));
      for (const p of lit) {
        const key = `${p.x | 0},${p.z | 0}`;
        if (!this.moths.has(key)) this.moths.set(key, Array.from({ length: MOTHS }, () => this.#make('moth', p.x, p.y, p.z, { p, fly: true, coat: +(random() < 0.4), turn: R(0, 6.28), rate: R(1.5, 4) * (random() < 0.5 ? -1 : 1), r: R(0.25, 0.7) }))); // prettier-ignore
      }
      for (const [k, l] of this.moths)
        if (!keys.has(k)) {
          this.#drop(l);
          this.moths.delete(k);
        }
      const trees = winter ? [] : (g.grove?.around(who.x, who.z, 13) ?? []).map(e => e.d ?? e),
        have = new Set();
      for (const t of trees) {
        const key = `web ${floor(t.x * 3)},${floor(t.z * 3)}`;
        if (have.size >= WEBS || own(key, 3505) > 0.14) continue;
        have.add(key);
        if (!this.webs.has(key)) this.webs.set(key, this.#hang(t, key));
      }
      for (const [k, w] of this.webs)
        if (!have.has(k)) {
          this.#unhang(w);
          this.webs.delete(k);
        }
    }
    this.#moths(dt, true);
    for (const w of this.webs.values()) this.#spider(w, dt, who, rain);
    this.#storks(dt, who, date);
  }
}

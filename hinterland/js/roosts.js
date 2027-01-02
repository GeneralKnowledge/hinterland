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
  for (let r = 0.07; r < 0.46; r += 0.06) for (let i = 0; i < N; i++) p.push(...at(i, r), ...at(i + 1, r));
  return p;
}

// Made things of wood, coloured face by face and shaded as if lit from above.
const BROWNS = [[0.23, 0.17, 0.1], [0.32, 0.25, 0.15], [0.16, 0.12, 0.08], [0.38, 0.33, 0.24]], // prettier-ignore
  wood = () => {
    const p = [],
      c = [],
      tri = (A, B, C, col) => {
        const u = B.map((v, i) => v - A[i]),
          w = C.map((v, i) => v - A[i]),
          n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
          lit = 0.55 + (0.45 * Math.abs(n[1] + 0.4 * n[0])) / (hypot(...n) || 1);
        for (const v of [A, B, C]) {
          p.push(...v);
          c.push(...col.map(k => (k * lit) ** 2.2)); // (the renderer wants them linear)
        }
      },
      // a stick from A to B, three-sided, thinner at B
      stick = (A, B, r, col, thin = 0.5) => {
        const d = B.map((v, i) => v - A[i]),
          l = hypot(...d) || 1,
          s = hypot(d[0], d[2]) > 0.01 * l ? [d[2], 0, -d[0]] : [1, 0, 0],
          m = hypot(...s),
          e = s.map(v => v / m),
          f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]].map(v => v / l), // prettier-ignore
          ring = (P, k) => [0, 2.1, 4.2].map(a => P.map((v, i) => v + (e[i] * cos(a) + f[i] * sin(a)) * k)), // prettier-ignore
          a = ring(A, r),
          b = ring(B, r * thin);
        for (let i = 0; i < 3; i++) {
          const j = (i + 1) % 3;
          tri(a[i], a[j], b[j], col);
          tri(a[i], b[j], b[i], col);
        }
      },
      mesh = () => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
        return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); // prettier-ignore
      };
    return { tri, stick, mesh };
  };

// A stork's nest: a deep, ragged bowl of sticks a good metre across, built up over years, with ends poking out all round and some hanging down the roof.
export function heap(seed) {
  const W = wood(),
    h = (i, k) => own(`${seed} ${i}`, k),
    N = 13,
    // [out, up] from the middle: the underside, the rim, and the hollow
    SHAPE = [[0.06, -0.42], [0.3, -0.24], [0.5, -0.02], [0.54, 0.12], [0.4, 0.15], [0.2, 0.05], [0.01, 0.04]], // prettier-ignore
    ring = SHAPE.map(([r, y], k) =>
      Array.from({ length: N }, (_, i) => {
        const a = ((i + 0.5 * (k % 2)) / N) * 2 * PI,
          m = r * (0.8 + 0.4 * h(i + k * N, 3511));
        return [sin(a) * m, y + 0.07 * (h(i + k * N, 3512) - 0.5), cos(a) * m];
      }),
    );
  for (let k = 0; k + 1 < ring.length; k++)
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N,
        col = BROWNS[floor(h(i + k * N, 3513) * 3)];
      W.tri(ring[k][i], ring[k][j], ring[k + 1][j], col);
      W.tri(ring[k][i], ring[k + 1][j], ring[k + 1][i], col);
    }
  for (let i = 0; i < 170; i++) {
    const a = h(i, 3514) * 2 * PI,
      up = h(i, 3515),
      r = 0.25 + 0.3 * sin(min(1, up * 1.3) * PI * 0.6),
      A = [sin(a) * r, -0.3 + 0.46 * up, cos(a) * r],
      // round the bowl more than out of it
      b = a + (h(i, 3516) < 0.5 ? -1 : 1) * (1.05 + 0.6 * h(i, 3517)),
      l = 0.25 + 0.4 * h(i, 3518),
      B = [A[0] + sin(b) * l, A[1] + 0.22 * (h(i, 3519) - 0.5), A[2] + cos(b) * l];
    W.stick(A, B, 0.012 + 0.012 * h(i, 3520), BROWNS[floor(h(i, 3521) * 4)]);
  }
  for (let i = 0; i < 9; i++) {
    const a = h(i, 3522) * 2 * PI,
      A = [sin(a) * 0.42, 0, cos(a) * 0.42],
      r = 0.6 + 0.15 * h(i, 3523);
    W.stick(A, [sin(a + 0.2) * r, -0.25 - 0.35 * h(i, 3524), cos(a + 0.2) * r], 0.014, BROWNS[i % 4]);
  }
  return W.mesh();
}

// What a web is strung on: threads from its rim to the trunk, D along x from its middle, and on the other side to a dead stick stood in the ground.
export function rig(seed, D, drop) {
  const q = k => own(seed, k),
    // the stick: a little beyond the web, crooked, with a twig or two
    X = -0.66,
    foot = [X - 0.1, -drop - 0.15, 0.06],
    knee = [X + 0.03 * (q(3531) - 0.5), -drop * 0.35, -0.02],
    top = [X + 0.08, 0.6, 0.02],
    W = wood();
  W.stick(foot, knee, 0.028, BROWNS[2], 0.75);
  W.stick(knee, top, 0.021, BROWNS[2], 0.3);
  W.stick(knee, [X - 0.22, knee[1] + 0.3, 0.05], 0.011, BROWNS[0], 0.25);
  W.stick([X + 0.05, 0.28, 0.01], [X - 0.08, 0.52, -0.03], 0.008, BROWNS[0], 0.25);
  const rim = (x, y) => [sin(atan2(x, y)) * 0.46, cos(atan2(x, y)) * 0.46, 0],
    threads = [
      [rim(1, 1.2), [D, 0.62, 0]],
      [rim(1, 0), [D, 0.06, 0]],
      [rim(1, -1), [D, -0.48, 0]],
      [rim(-0.5, 1), top],
      [rim(-1, 0), [X + 0.04, 0.02, 0]],
      [rim(-1, -1.3), [knee[0], knee[1], knee[2]]],
      [rim(0.15, -1), [0.12, -drop, 0]],
    ];
  return { stick: W.mesh(), lines: threads.flat(2) };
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
    Object.assign(this, {
      g,
      land,
      t: 0,
      look: 0,
      moths: new Map(),
      webs: new Map(),
      storks: null,
      birds: null,
    });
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
    return l
      .sort((a, b) => hypot(a.x - who.x, a.z - who.z) - hypot(b.x - who.x, b.z - who.z))
      .slice(0, LIGHTS);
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
  // How bright what is made here should be drawn: these things have no light of their own.
  #light() {
    return 0.16 + 0.84 * min(1, max(0, (this.g.edge.stage.sky?.sun.y ?? 1) * 3));
  }
  // t: a tree's trunk, { x, z, girth }.
  #hang(t, key) {
    const a = own(key, 3502) * 6.28,
      D = 0.62, // from the middle of the web to the bark
      out = (t.girth ?? 0.3) * 0.9 + D,
      x = t.x + sin(a) * out,
      z = t.z + cos(a) * out,
      ground = this.land.h(x, z),
      drop = 0.75 + own(key, 3503) * 0.6,
      at = { x, y: ground + drop, z },
      geo = new THREE.BufferGeometry(),
      // (to well inside the trunk, which hides the end of the thread)
      R0 = rig(key, D + (t.girth ?? 0.3) * 0.5, drop);
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...web(key), ...R0.lines], 3));
    const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xd8d8d0, transparent: true, opacity: 0.45, depthWrite: false })), // prettier-ignore
      mesh = new THREE.Group();
    mesh.add(lines, R0.stick);
    mesh.rotation.y = a + PI / 2;
    const placed = this.g.edge.stage.put(mesh, at, false);
    const spider = this.g.cabinet?.empty(key) ? null : this.#make('spider', x, at.y, z, { coat: +(own(key, 3504) < 0.5), size: R(0.7, 1), pitch: -PI / 2, out: 0, fly: true }); // prettier-ignore
    return { at, mesh, lines, stick: R0.stick, placed, spider, a: a + PI / 2, fly: R(8, 30), to: null };
  }
  // For whoever catches them: [body], and one of them is gone. An empty web hangs there for a while yet.
  within(x, z, r) {
    return [...[...this.moths.values()].flat(), ...[...this.webs.values()].map(w => w.spider)].filter(b => b && hypot(b.x - x, b.z - z) < r); // prettier-ignore
  }
  lift(b) {
    for (const l of this.moths.values()) if (l.includes(b)) l.splice(l.indexOf(b), 1);
    for (const [key, w] of this.webs)
      if (w.spider === b) {
        w.spider = null;
        this.g.cabinet?.emptied(key);
      }
    this.g.smalls.take(b);
    return true;
  }
  #unhang(w) {
    this.g.edge.stage.take(w.placed);
    for (const m of [w.lines, w.stick]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.g.smalls.take(w.spider);
  }
  #spider(w, dt, who, rain) {
    const b = w.spider,
      near = hypot(w.at.x - who.x, w.at.z - who.z) < 1.4;
    w.lines.visible = !rain;
    const lit = this.#light();
    w.stick.material.color.setScalar(lit);
    w.lines.material.color.setScalar(0.85 * lit);
    if (!b) return;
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
      c =
        season < 2 &&
        (this.g.cities ?? []).find(c => hypot(c.at.x - who.x, c.at.z - who.z) < c.at.wide + 200),
      top = c && perch(c);
    if (!top) return this.#leave();
    if (this.storks?.c !== c) {
      this.#leave();
      const [x, y, z] = top,
        nest = { x, y: y + 0.26, z };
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
      s.young = season === 0 || part < 1 ? [0, 1, 2].map(i => this.#make('stork', x - 0.3 + 0.2 * i, nest.y - 0.06, z - 0.25 + 0.2 * (i % 2), { size: season ? 0.7 : 0.4, fly: true })) : []; // prettier-ignore
      s.all.push(s.stays, s.goes, ...s.young);
      s.heap = heap(`${x | 0},${z | 0}`);
      s.placed = this.g.edge.stage.put(s.heap, { x, y: y + 0.2, z }, false);
    }
    const s = this.storks,
      { stays, goes, nest, field } = s;
    s.heap.material.color.setScalar(this.#light());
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

// The trades and the places to meet, on the stage: the large ones are there from far off, the small ones when somebody is near.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason, given } from 'base/blocks.js';
import { span } from 'base/spans.js';
import { build, isBig } from './yards.js';
import { alive } from './past.js';
import { works, busy, scaffold, Cut, mesh } from './works.js';

const { hypot, min, max, cos, sin, floor, atan2 } = Math;
export class Places {
  constructor(stage, past, homes, { near = 150, fine = 60 } = {}) {
    Object.assign(this, { stage, past, homes, near, fine, shown: new Map(), year: null, now: [] });
    this.all = [
      ...past.places.map(p => ({ p, big: isBig(p), born: p.born, died: p.died, works: works(p, past) })),
      ...this.#bridges(),
      ...past.verge.filter(v => v.kind !== 'tree').map((v, i) => ({ p: { ...v, id: 2e6 + i, wide: 1.5, deep: 1.5, town: 0 }, big: false, born: v.born, died: v.died })), // prettier-ignore
    ];
    stage.before.push(() => {
      const { eye, lift } = stage;
      for (const o of this.shown.values()) {
        if (!o.small) continue;
        const v = !lift && hypot(o.p.x - eye.x, o.p.z - eye.z) < fine + o.R;
        if (o.small.visible !== v) o.small.visible = v;
      }
      for (const o of this.shown.values()) {
        if (!o.site) continue;
        const { w, high, y, wall, poles } = o.site,
          k = min(1, max(0, (this.exact - w.from) / (w.to - w.from))),
          h = high * (w.low + (1 - w.low) * k);
        wall.aim(o.p, hypot(o.p.wide, o.p.deep) / 2 + 9, y + h);
        poles.aim(o.p, hypot(o.p.wide, o.p.deep) / 2 + 9, y + h + 2.2);
      }
    });
  }
  // Wherever a way goes over the river.
  #bridges() {
    const l = [],
      { land } = this.past;
    for (const w of this.past.ways) {
      let a = null;
      for (let i = 1; i < w.pts.length; i++) {
        const [p, q] = [w.pts[i - 1], w.pts[i]],
          n = Math.max(1, Math.ceil(hypot(q[0] - p[0], q[1] - p[1]) / 0.8));
        for (let k = 0; k <= n; k++) {
          const x = p[0] + ((q[0] - p[0]) * k) / n,
            z = p[1] + ((q[1] - p[1]) * k) / n,
            wet = land.wet(x, z) < 2.6;
          if (wet && !a) a = [x, z];
          if (!wet && a) {
            const long = hypot(x - a[0], z - a[1]);
            if (long > 9 && land.wet((x + a[0]) / 2, (z + a[1]) / 2) < 0) l.push({ p: { kind: 'bridge', x: (x + a[0]) / 2, z: (z + a[1]) / 2, id: w.id * 7 + 1e6, long: long + 1.6, wide: w.half * 2 + 0.6, yaw: atan2(x - a[0], z - a[1]), ends: [a, [x, z]] }, big: true, born: w.born, died: w.died }); // prettier-ignore
            a = null;
          }
        }
      }
    }
    return l;
  }
  // Which state of it is wanted: being built from such a year on, or as it was left by then.
  #state(o, y) {
    if (!o.works?.length) return 'whole';
    const w = busy(o.works, y),
      rich = o.p.kind === 'seat' && this.past.places.some(q => q.kind === 'forecourt' && q.town === o.p.town && q.level > 1 && q.born < y) ? 'r' : ''; // prettier-ignore
    return w ? `w${w.from}` : `${rich}s${o.works.findLast(w => w.to <= y)?.to ?? 0}`;
  }
  set(year) {
    const y = floor(year);
    this.exact = year;
    if (y === this.year) return;
    this.year = y;
    this.now = this.all.filter(o => alive(o, y));
    const ids = new Set(this.now);
    for (const [k, o] of [...this.shown])
      if (!ids.has(o.of) || o.state !== this.#state(o.of, y)) this.#drop(k);
  }
  #drop(k) {
    const o = this.shown.get(k);
    for (const e of o.meshes) {
      this.stage.take(e);
      e.object.geometry.dispose();
    }
    for (const c of [o.site?.wall, o.site?.poles]) c?.mat.dispose();
    this.shown.delete(k);
  }
  // One that is missing, or one too many. True if there was something to do.
  tend(st) {
    let best = null,
      d = 1e9;
    for (const o of this.now) {
      const e = hypot(o.p.x - st.x, o.p.z - st.z),
        has = this.shown.has(o.p.id);
      if (!o.big && has && e > this.near * 1.4) return (this.#drop(o.p.id), true);
      if (has || (!o.big && (e > this.near || st.air))) continue;
      if (e < d) ((d = e), (best = o));
    }
    if (!best) return false;
    this.#draw(best);
    return true;
  }
  // The bridges go up with the water, when that is lifted for an eye high above (main.js).
  lift(up) {
    for (const o of this.shown.values())
      if (o.p.kind === 'bridge') for (const e of o.meshes) e.at.y = o.y + up;
  }
  all_(st) {
    while (this.tend(st));
  }
  #draw(o) {
    const p = o.works?.length ? { ...o.p, year: max(this.year, o.p.born + 1) } : o.p,
      state = this.#state(o, this.year),
      w = o.works?.length ? busy(o.works, this.year) : null,
      big = new Mason(0.5),
      small = new Mason(0.3),
      things = [];
    let y = this.past.y(p.x, p.z),
      parts,
      yaw = p.yaw;
    if (p.kind === 'bridge') {
      const b = new Mason(0.4),
        top = max(...p.ends.map(e => this.past.y(...e))) + 0.12;
      const c = cos(yaw),
        s = sin(yaw);
      span(b, { long: p.long, wide: p.wide, top: top - y, sort: p.wide > 3 ? 'slabs' : 'planks', x: p.x, z: p.z }, (u, v) => this.past.y(p.x + u * c + v * s, p.z - u * s + v * c) - y); // prettier-ignore
      parts = [{ b, f: new Mason(0.2), x: 0, y: 0, z: 0, yaw: 0 }];
    } else parts = build(p, this.past).parts;
    const C = cos(yaw),
      S = sin(yaw);
    let R = 4;
    for (const q of parts) {
      const x = p.x + q.x * C + q.z * S,
        z = p.z - q.x * S + q.z * C,
        t = yaw + q.yaw,
        c = cos(t),
        s = sin(t);
      R = max(R, hypot(q.x, q.z) + 4);
      for (const [m, g] of [
        [q.b, big],
        [q.f, small],
      ]) {
        // prettier-ignore
        for (let i = 0; i < m.p.length; i += 3) {
          const [u, h, v, n, e, w] = [m.p[i], m.p[i + 1], m.p[i + 2], m.n[i], m.n[i + 1], m.n[i + 2]];
          g.p.push(x - p.x + u * c + v * s, q.y + h, z - p.z - u * s + v * c);
          g.n.push(n * c + w * s, e, -n * s + w * c);
        }
        for (const v of m.f) g.f.push(v);
        for (const v of m.m) g.m.push(v);
      }
      if (q.b.solids.length) {
        let r = 0;
        for (const h of q.b.solids) for (const a of [h.lo[0], h.hi[0]]) for (const e of [h.lo[2], h.hi[2]]) r = max(r, hypot(a, e)); // prettier-ignore
        things.push({ d: { x, z, y: y + q.y, yaw: t }, solids: q.b.solids, rooms: [], R: r });
      }
    }
    const meshes = [];
    let fine = null,
      site = null;
    if (w) {
      let high = 0;
      for (let i = 1; i < big.p.length; i += 3) high = max(high, big.p[i]);
      high += 0.3;
      site = { w, high, y, wall: new Cut(this.stage, this.homes), poles: new Cut(this.stage, this.homes) };
      const b = scaffold(p.wide + 2.4, p.deep + 2.4, min(high, 34), p.id),
        e = mesh(b, site.poles.mat);
      e.rotation.y = yaw;
      meshes.push(this.stage.put(e, { x: p.x, y, z: p.z }, false));
    }
    for (const m of [big, small]) {
      if (!m.p.length) continue;
      const e = new THREE.Mesh(given(m.geometry()), site ? site.wall.mat : this.homes.mat);
      e.renderOrder = 1;
      meshes.push(this.stage.put(e, { x: p.x, y, z: p.z }, m === big && !site));
      if (m === small) fine = e;
    }
    this.shown.set(p.id, {
      of: o,
      y,
      state,
      site,
      p,
      meshes,
      small: fine,
      things,
      R,
      tris: [big.p.length / 9, small.p.length / 9],
    });
  }
  around(x, z, r) {
    const l = [];
    for (const o of this.shown.values())
      if (hypot(o.p.x - x, o.p.z - z) < o.R + 24)
        for (const t of o.things) if (hypot(t.d.x - x, t.d.z - z) < r + t.R) l.push(t);
    return l;
  }
}

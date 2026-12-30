// The brooks, laid a square at a time as one comes near: a line is walked along the bottom of each little valley and water put in it.
import { Water } from 'base/water.js';
import { smooth } from 'base/random.js';
import { where } from 'base/where.js';
import { bed, brook, mere, meresNear, fen, fensNear, tide } from './shire.js';

const TILE = 160,
  STEP = 8,
  REACH = where.ground ? 900 : 300; // a river out in the open is seen from further off than a brook among trees
export class Brooks {
  constructor(stage) {
    this.stage = stage;
    this.water = new Water(stage);
    this.water.trees.value.set(0.62, 0);
    if (where.ground) (this.open = new Water(stage)).trees.value.set(0.04, 0); // out on a lake no tree stands between the water and the sky
    this.tiles = new Map();
    this.key = null;
    this.queue = [];
    this.loud = [];
    this.meres = new Map();
  }
  // The meres, and the fens, are seen from further off than a brook is, so they come and go by themselves, each as wide as its own shore in every direction.
  // A map with lakes of its own (where.ground): each in a few large pieces.
  #lakes() {
    const { eye } = this.stage;
    for (const l of where.ground.lakes) {
      const d = Math.hypot(l.x - eye.x, l.z - eye.z),
        near = d < 4000 + 4 * Math.min(2000, Math.max(0, eye.y - l.y)),
        e = this.meres.get(l.id);
      if (near === !!e) continue;
      if (e) {
        this.stage.take(e);
        e.object.geometry.dispose();
        this.meres.delete(l.id);
      } else {
        this.meres.set(l.id, this.open.still(l.squares, 100, l));
        if (d > 1700) return; // the near ones all at once, they are only a few flat squares; far ones one at a time
      }
    }
  }
  #still() {
    if (where.ground) {
      const { x, z } = this.stage.eye;
      this.water.trees.value.x = 0.06 + 0.56 * where.ground.shade(x, z);
      return this.#lakes();
    }
    const { eye } = this.stage,
      up = Math.min(1500, Math.max(0, eye.y - 100)),
      // a fen's water is laid anew when the time of year has moved it
      fens = fensNear(eye.x, eye.z, 700 + 3 * up).map(f => ({
        ...f,
        id: `${f.id} ${tide.y}`,
        y: f.y + tide.y,
      })),
      near = [...meresNear(eye.x, eye.z, 1500 + 3 * up), ...fens],
      keep = new Set(near.map(m => m.id));
    for (const [k, e] of this.meres)
      if (!keep.has(k)) {
        this.stage.take(e);
        e.object.geometry.dispose();
        this.meres.delete(k);
      }
    for (const m of near)
      if (!this.meres.has(m.id)) {
        this.meres.set(
          m.id,
          this.water.disc(
            m.x,
            m.y - 0.02,
            m.z,
            a => {
              const c = Math.cos(a),
                s = Math.sin(a);
              let q = m.r * 0.5;
              if (m.pools) while (q < m.r * 2.4 && fen(m.x + c * q, m.z + s * q).e < m.r + 1) q += 1;
              else while (q < m.r * 2.4 && mere(m.x + c * q, m.z + s * q).e < m.r + 7) q += 2;
              return q;
            },
            undefined,
            14,
          ),
        );
        return;
      }
  }
  // The lines where `bed` crosses nothing inside one square, each from high to low.
  #lines(X, Z) {
    if (where.ground) return where.ground.lines(X, Z, TILE);
    const n = TILE / STEP,
      V = [],
      cut = new Map(),
      link = new Map();
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) V.push(bed(X + i * STEP, Z + j * STEP));
    const v = (i, j) => V[j * (n + 1) + i],
      edge = (i, j, d) => {
        const k = i + ',' + j + d;
        if (!cut.has(k)) {
          const a = v(i, j),
            b = d ? v(i, j + 1) : v(i + 1, j),
            t = a / (a - b);
          cut.set(k, d ? [X + i * STEP, Z + (j + t) * STEP] : [X + (i + t) * STEP, Z + j * STEP]);
          link.set(k, []);
        }
        return k;
      };
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = v(i, j) > 0,
          b = v(i + 1, j) > 0,
          c = v(i + 1, j + 1) > 0,
          d = v(i, j + 1) > 0,
          e = [];
        if (a !== b) e.push(edge(i, j, 0));
        if (b !== c) e.push(edge(i + 1, j, 1));
        if (c !== d) e.push(edge(i, j + 1, 0));
        if (d !== a) e.push(edge(i, j, 1));
        for (let k = 0; k + 1 < e.length; k += 2) {
          link.get(e[k]).push(e[k + 1]);
          link.get(e[k + 1]).push(e[k]);
        }
      }
    const done = new Set(),
      out = [];
    for (const start of [...link.keys()].sort((a, b) => link.get(a).length - link.get(b).length)) {
      if (done.has(start)) continue;
      const l = [];
      let k = start;
      while (k !== undefined && !done.has(k)) {
        done.add(k);
        l.push(cut.get(k));
        k = link.get(k).find(q => !done.has(q));
      }
      if (l.length > 1) out.push(l);
    }
    return out;
  }
  #lay(i, j) {
    const on = [],
      wet = l => {
        const all = [[]];
        for (const p of l)
          if (brook(...p).w > 0.12) all.at(-1).push(p);
          else if (all.at(-1).length) all.push([]);
        return all.filter(q => q.length > 1).map(finer);
      },
      // more rows where it falls, a metre or so apart, or a step would be only a slope
      finer = l => {
        const m = [l[0]];
        for (let k = 1; k < l.length; k++) {
          const [a, b] = [l[k - 1], l[k]];
          if (Math.abs(brook(...a).level - brook(...b).level) > 0.09)
            for (let q = 1; q < 9; q++) {
              const c = brook(a[0] + ((b[0] - a[0]) * q) / 9, a[1] + ((b[1] - a[1]) * q) / 9);
              m.push([c.x, c.z]);
            }
          m.push(b);
        }
        return m;
      };
    for (const l of this.#lines(i * TILE, j * TILE).flatMap(wet)) {
      const y = l.map(p => brook(...p).level),
        rows = l.map((p, k) => {
          const a = l[Math.max(0, k - 1)],
            b = l[Math.min(l.length - 1, k + 1)],
            dx = b[0] - a[0],
            dz = b[1] - a[1],
            s = Math.hypot(dx, dz) || 1,
            fall = (y[Math.min(l.length - 1, k + 1)] - y[Math.max(0, k - 1)]) / s,
            way = fall > 0 ? -1 : 1,
            f = Math.abs(fall),
            w = brook(...p).w,
            white = smooth(0.05, 0.16, f) * 0.75;
          if (f > 0.06) this.loud.push([p[0], p[1], f]);
          return {
            x: p[0],
            z: p[1],
            y: () => y[k],
            half: w,
            dx: dx * way,
            dz: dz * way,
            speed: 0.5 + 9 * f,
            white: u => white * Math.max(0, 1 - (u / w) ** 2),
            way,
          };
        });
      // the ribbon is laid along one direction, whichever way the water runs in it
      for (const r of rows)
        if (r.way < 0) {
          const { white } = r;
          r.dx = -r.dx;
          r.dz = -r.dz;
          r.back = true;
          r.white = white;
        }
      on.push(
        this.water.ribbon(
          rows.map(r => ({ ...r, speed: r.back ? -r.speed : r.speed })),
          7,
          2.4,
        ),
      );
    }
    return on;
  }
  tend(all) {
    this.#still();
    const { eye } = this.stage,
      ci = Math.floor(eye.x / TILE),
      cj = Math.floor(eye.z / TILE),
      key = ci + ',' + cj;
    if (key !== this.key) {
      this.key = key;
      const n = Math.ceil(REACH / TILE);
      for (const [k, t] of this.tiles)
        if (Math.abs(t.i - ci) > n || Math.abs(t.j - cj) > n) {
          for (const e of t.on) {
            this.stage.take(e);
            e.object.geometry.dispose();
          }
          this.tiles.delete(k);
        }
      this.queue = [];
      for (let i = ci - n; i <= ci + n; i++)
        for (let j = cj - n; j <= cj + n; j++)
          if (!this.tiles.has(i + ',' + j)) this.queue.push([Math.hypot(i - ci, j - cj), i, j]);
      this.queue.sort((a, b) => b[0] - a[0]);
      this.loud = this.loud.filter(q => Math.hypot(q[0] - eye.x, q[1] - eye.z) < REACH * 1.6);
    }
    for (let k = all ? 1e9 : 1; k > 0 && this.queue.length;) {
      const [, i, j] = this.queue.pop(),
        on = this.#lay(i, j);
      this.tiles.set(i + ',' + j, { i, j, on });
      if (on.length || !where.ground) k--; // where there is no river it costs nothing
    }
  }
  // Where water can be heard from, for nature.js: the nearest of the brook, wherever it tumbles, and the shore of a mere (`shore`).
  spots(x, z) {
    const b = brook(x, z),
      l = [];
    if (b.d < 100) l.push({ kind: 'brook', x: b.x, y: b.level, z: b.z, loud: smooth(0.2, 1.6, b.w) });
    for (const [X, Z, k] of this.loud)
      if (Math.hypot(X - x, Z - z) < 70)
        l.push({ kind: 'fall', x: X, z: Z, loud: 0.3 * Math.min(1, k * 5), near: 8 });
    const { m, e } = mere(x, z);
    if (m && e < m.r + 90) {
      const d = Math.hypot(m.x - x, m.z - z) || 1,
        k = Math.max(0, e - m.r) / d;
      l.push({ kind: 'shore', x: x + (m.x - x) * k, y: m.y, z: z + (m.z - z) * k, loud: 1 });
    }
    const { f, e: fe } = fen(x, z);
    if (f && fe < f.r + 70) {
      const d = Math.hypot(f.x - x, f.z - z) || 1,
        k = Math.max(12, fe - f.r) / d;
      l.push({ kind: 'shore', x: x + (f.x - x) * k, y: f.y + tide.y, z: z + (f.z - z) * k, loud: 1 });
    }
    return l;
  }
  // How loud the water is here: near any of it, and nearer where it tumbles.
  sound(x, z) {
    const b = brook(x, z),
      r = 0.75 / (1 + (b.d / 11) ** 2);
    let f = 0;
    for (const [X, Z, k] of this.loud) {
      const d = Math.hypot(X - x, Z - z);
      if (d < 40) f = Math.max(f, Math.min(1, k * 5) / (1 + (d / 8) ** 2));
    }
    return [r, f * 0.22];
  }
}

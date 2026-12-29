// What a city hangs out and sets up for a great funeral, as much as was spent on it (base/pomp.js): cloth from the windows and down the fronts, the standards of the army, what
// people have painted on boards and hold up, a roof of cloth over the coffin, iron bowls of fire round it, and flowers thrown from both sides. Who stands where is funerals.js.
//   const w = new Mourning(city)
//   w.dress({ P, way, middle, up, dye, dear, dais })      way, middle: as the procession goes, in the city's own frame; dye: its colour; up: how high the ground is
//   w.sills       windows out of which somebody may lean: [{ x, y, z, yaw }] in the world, the ones with the best view first
//   w.panes       the same as holes in the wall, from the middle of the market, for open()
//   w.fires       where a bowl of fire stands: [[x, y, z], ..] in the city's own frame
//   w.goes(s)     the coffin has come so far;  w.show(carried)    who carries what: [{ x, y, z, yaw, .. }] as standards.js has it
import { Color } from 'base/vendor/three.module.min.js';
import { within } from 'base/blocks.js';
import { BURNT, DYES, IRON, WOOD } from 'base/homes.js';
import { Festoon } from 'base/festoon.js';
import { Standards } from 'base/standards.js';
import { Line } from 'base/makeway.js';
import { rag, stick } from 'base/goods.js';
import { hash } from 'base/random.js';

const { sin, cos, min, max, hypot, atan2, PI, abs } = Math,
  ROOF = 3.9,
  BLACK = [0.024, 0.022, 0.028],
  GOLD = [0.62, 0.34, 0.05],
  PALE = [0.44, 0.39, 0.28],
  fresh = n => {
    const l = new Color(DYES[n]).toArray(),
      k = max(...l);
    return l.map(v => 0.17 * (0.2 + 0.8 * (v / k))); // a grave one, for the day
  };

export class Mourning {
  constructor(city) {
    this.city = city;
    this.sills = [];
    this.panes = [];
    this.fires = [];
  }
  clear() {
    this.festoon?.clear();
    this.sills = [];
    this.panes = [];
    this.fires = [];
    this.standards?.show([]);
  }
  show(l) {
    if (l.length || this.standards) (this.standards ??= new Standards(this.city.stage, 160)).show(l);
  }
  goes(s, on) {
    // they throw what they have as it comes by, and nobody goes on throwing at a coffin that has gone in
    this.festoon?.goes(on ? s + 5 : -1e6, on ? s - 9 : -1e6, 0.75);
  }
  // What each of them carries. n: which of them it is.
  colour(kind, n, dye) {
    const own = fresh(dye);
    if (kind === 'sign')
      return { kind: 3, dye: [PALE, [0.3, 0.2, 0.11], PALE][n % 3], band: n % 4 === 1 ? own : BLACK, device: [2, 1, 0, 2][n % 4] }; // prettier-ignore
    return n % 3 === 2
      ? { kind: 1, dye: BLACK, band: GOLD, device: 0 }
      : { kind: 0, dye: n % 3 ? BLACK : own, band: GOLD, device: n % 3 ? 1 : 0 };
  }
  // The first wall one comes to, going from there that way at that height: metres, or 0.
  #front(x, z, fx, fz, high, most = 16) {
    const { city } = this,
      y = city.up(x + city.at.x, z + city.at.z) + high;
    for (let v = 1.4; v < most; v += 0.12) {
      const X = x + fx * v + city.at.x,
        Z = z + fz * v + city.at.z;
      for (const e of city.around(X, Z, 0.4))
        if (e.solids && !e.tree && within(e.solids, e.d, X, y, Z)) return v;
    }
    return 0;
  }
  dress({ P, way, middle, dye, dear, halt }) {
    this.clear();
    const { city } = this,
      { at: C } = city,
      L = new Line(way),
      own = fresh(dye),
      cloths = [],
      petals = [],
      hung = [],
      [mx, mz] = middle,
      ground = (x, z) => city.up(x + C.x, z + C.z);
    if (P.banners <= 0 && P.windows <= 0) return;
    const wins = [...city.quarter.wins.values()]
      .flat()
      .map((w, i) => {
        const x = w.x - C.x,
          z = w.z - C.z,
          d = hypot(x - mx, z - mz),
          near = L.of(x, z, 13),
          // only where one sees something of it
          [fx, fz] = [-sin(w.yaw), -cos(w.yaw)],
          looks = near ? 1 : ((mx - x) * fx + (mz - z) * fz) / (d || 1);
        return { i, w, x, z, fx, fz, d, see: (near || d < 52) && looks > 0.15, near };
      })
      .filter(o => o.see)
      .sort((a, b) => a.d - b.d);
    for (const { i, w, x, z, fx, fz } of wins) {
      const h = n => hash(i, n, 2721),
        { sill = 0.95, out = 0.085, w: wide = 0.62 } = w.size ?? {},
        y = w.y + sill;
      if (y - ground(x, z) < 1.9) continue;
      // whoever looks out of it stands in the room, a little back from the wall; cloth hangs over the sill before them
      const seen = h(1) < P.windows;
      if (seen) {
        this.sills.push({ x: w.x + 0.03 * fx, y: w.y + 0.07, z: w.z + 0.03 * fz, yaw: w.yaw });
        this.panes.push({ x: x - mx + (out + 0.035) * fx, y: y - ground(mx, mz), z: z - mz + (out + 0.035) * fz, yaw: w.yaw, wide, tall: w.size?.t ?? 0.85 }); // prettier-ignore
      }
      if (h(2) > P.banners && !seen) continue;
      const v = out + (seen ? 0.2 : 0.06);
      hung.push([x, z]);
      cloths.push({
        x: w.x + fx * v,
        y: y + (seen ? 0.03 : -0.05),
        z: w.z + fz * v,
        yaw: w.yaw + PI,
        wide: wide + 0.16 + 0.12 * h(3),
        long: min(y - ground(x, z) - 1.2, 1 + 1 * h(4)),
        ...(h(5) < 0.62 ? { dye: BLACK, band: h(6) < 0.6 ? GOLD : own } : { dye: own, band: BLACK }),
      });
    }
    // long ones down the fronts: along the way on both sides, and all round the market. Not over a door upstairs, or on the steps to it.
    const steps = city.quarter.list.filter(d => d.aloft).flatMap(d => [[d.x, d.z], ...d.via.slice(-5)]),
      from = [];
    for (let s = 6; s < L.long - 4; s += 3.4) {
      const [x, z, fx, fz] = L.at(s);
      from.push([x, z, -fz, fx], [x, z, fz, -fx]);
    }
    for (let i = 0; i < 40; i++) from.push([mx, mz, cos((i * PI) / 20), sin((i * PI) / 20)]);
    from.forEach(([x, z, fx, fz], i) => {
      const h = n => hash(i, n, 2722);
      if (h(1) > P.banners) return;
      const high = 4.1 + 1.5 * h(2),
        wide = 0.95 + 0.55 * h(3),
        far = 36,
        [a, m, b] = [-wide / 2, 0, wide / 2].map(u => this.#front(x - fz * u, z + fx * u, fx, fz, high - 0.1, far)); // prettier-ignore
      if (!a || !m || !b || abs(a + b - 2 * m) > 0.2 || abs(a - b) > 0.8) return;
      // which way that wall faces
      const p = [x - (fz * -wide) / 2 + fx * a, z + (fx * -wide) / 2 + fz * a],
        q = [x - (fz * wide) / 2 + fx * b, z + (fx * wide) / 2 + fz * b],
        e = hypot(q[0] - p[0], q[1] - p[1]);
      let [nx, nz] = [(q[1] - p[1]) / e, -(q[0] - p[0]) / e];
      if (nx * fx + nz * fz > 0) [nx, nz] = [-nx, -nz];
      const X = x + fx * m + nx * 0.16,
        Z = z + fz * m + nz * 0.16;
      if (hung.some(c => hypot(c[0] - X, c[1] - Z) < 1.7)) return;
      if (steps.some(c => hypot(c[0] - X, c[1] - Z) < 0.9 + wide / 2)) return;
      hung.push([X, Z]);
      const y = ground(X + nx * 0.6, Z + nz * 0.6);
      cloths.push({ x: X + C.x, y: ground(x, z) + high, z: Z + C.z, yaw: atan2(nx, nz), wide, long: min(ground(x, z) + high - y - 1.6, 1.6 + 1.4 * h(5)), ...(h(6) < 0.55 ? { dye: BLACK, band: GOLD } : { dye: own, band: h(7) < 0.5 ? BLACK : GOLD }) }); // prettier-ignore
    });
    if (dear > 0.35 && P.grade > 0.25)
      for (let s = 4; s < L.long - 6; s += 1.3)
        for (const side of [-1, 1]) {
          if (hash(s, side, 2723) > dear * 0.9) continue;
          const [x, z, fx, fz] = L.at(s),
            v = side * (0.5 + 1.4 * hash(s, side, 2724)),
            [X, Z] = [x - fz * v, z + fx * v],
            y = ground(X, Z);
          petals.push({ x: X + C.x, z: Z + C.z, y: y + 2, down: y, s });
        }
    this.halt = halt;
    (this.festoon ??= new Festoon(city.stage)).hang({ at: [mx + C.x, ground(mx, mz), mz + C.z], cloths, petals }); // prettier-ignore
    this.cloths = cloths.length;
    for (let i = 0; i < P.fires; i++) {
      // at the corners, and out of the way of whoever carries it
      const k = i % 4,
        r = 1 + 0.75 * (i >> 2),
        u = 2.75 * (k & 1 ? 1 : -1),
        v = (k & 2 ? 2.5 : -2.5) * r,
        [, , fx, fz] = L.at(halt),
        x = mx - fz * u + fx * v,
        z = mz + fx * u + fz * v;
      if (hypot(x - (this.dais?.x ?? 1e9), z - (this.dais?.z ?? 1e9)) > 1.9) this.fires.push([x, ground(x, z), z]); // prettier-ignore
    }
  }
}
// Those windows stand open: one looks into a dark room.
export function open(b, panes) {
  for (const { x, y, z, yaw, wide, tall } of panes)
    b.block(x, y, z, wide, tall, 0.02, { mat: BURNT, yaw, solid: false });
  return b;
}
// Four poles and a roof of cloth over whatever stands there, high enough for the standards to go under it: along z, as the coffin lies.
export function canopy(b, dye, edge) {
  const X = 2.15,
    Z = 1.9,
    pole = { mat: WOOD, solid: false };
  for (const x of [-X, X])
    for (const z of [-Z, Z]) {
      stick(b, [x, 0, z], [x, ROOF + 0.35, z], 0.055, pole);
      b.block(x, ROOF + 0.33, z, 0.15, 0.16, 0.15, rag(edge));
    }
  const n = 6,
    // it hangs through a little, and is highest along the middle
    y = (u, v) => ROOF + 0.55 * (1 - abs(u)) - 0.1 * sin(PI * abs(u)) - 0.07 * (1 - v * v);
  for (let i = -n; i < n; i++)
    for (let j = -3; j < 3; j++) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, c]) => [(a / n) * (X + 0.06), y(a / n, c / 3), (c / 3) * (Z + 0.06)]); // prettier-ignore
      b.hex([...q.map(p => [p[0], p[1] - 0.02, p[2]]), ...q], rag(dye));
    }
  // what hangs down all round, in scallops
  const falls = (p, q, k) => {
    const long = hypot(q[0] - p[0], q[2] - p[2]);
    for (let i = 0, m = Math.round(long / 0.3); i < m; i++) {
      const at = u => p.map((v, e) => v + (q[e] - v) * u),
        a = at(i / m),
        c = at((i + 1) / m),
        low = 0.26 + 0.05 * hash(i, k, 2725),
        [dx, dz] = k < 2 ? [0, 0.02] : [0.02, 0];
      b.hex([[a[0], a[1] - low * 0.75, a[2]], [c[0], c[1] - low, c[2]], [c[0] + dx, c[1] - low, c[2] + dz], [a[0] + dx, a[1] - low * 0.75, a[2] + dz], a, c, [c[0] + dx, c[1], c[2] + dz], [a[0] + dx, a[1], a[2] + dz]], rag(i & 1 ? edge : dye)); // prettier-ignore
    }
  };
  for (const s of [-1, 1]) {
    falls([-X, ROOF, s * (Z + 0.07)], [0, ROOF + 0.55, s * (Z + 0.07)], 0);
    falls([0, ROOF + 0.55, s * (Z + 0.07)], [X, ROOF, s * (Z + 0.07)], 1);
    falls([s * (X + 0.07), ROOF, -Z], [s * (X + 0.07), ROOF, Z], 2);
  }
  return b;
}
// An iron bowl on three legs.
export function bowl(b) {
  const I = { mat: IRON, solid: false };
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * PI) / 3;
    stick(b, [0.34 * cos(a), 0, 0.34 * sin(a)], [0.16 * cos(a), 1.02, 0.16 * sin(a)], 0.02, I);
  }
  b.round([0, 0.92, 0], [0, 1.12, 0], 0.13, 0.3, { mat: IRON }, 9);
  b.round([0, 1.1, 0], [0, 1.13, 0], 0.26, 0.24, { mat: BURNT, solid: false }, 7);
  return b;
}

// Small bridges, each a little different: trunks side by side, planks on beams, or slabs of stone on piers of piled stones.
// o: { long, wide, top: the deck above where it stands, sort: 'trunks' | 'planks' | 'slabs', x, z }. h(x, z): the ground there. They lie along z.
import { STONE, WOOD, OLD } from './homes.js';
import { hash } from './random.js';

export function span(b, o, h) {
  const { long: L, wide: W, top: y } = o,
    r = (i, n = 0) => hash(Math.round(o.x) * 31 + i, Math.round(o.z) + n, 2112),
    soft = { solid: false };
  if (o.sort === 'boards') {
    // one after the other along o.way, each on whatever ground is under it or just above the wet: some doubled, one or two gone under
    const lift = o.level - o.y;
    for (let i = 1; i < o.way.length; i++) {
      const [a, c] = [o.way[i - 1], o.way[i]].map(q => [q[0] - o.x, q[1] - o.z]),
        far = Math.hypot(c[0] - a[0], c[1] - a[1]),
        n = Math.max(1, Math.round(far / 2.4)),
        yaw = Math.atan2(c[0] - a[0], c[1] - a[1]);
      for (let k = 0; k < n; k++) {
        const q = i * 7 + k,
          t = (k + 0.5) / n,
          e = 0.16 * (r(q, 30) - 0.5),
          x = a[0] + (c[0] - a[0]) * t + e * Math.cos(yaw),
          z = a[1] + (c[1] - a[1]) * t - e * Math.sin(yaw),
          l = far / n + 0.15 + 0.35 * r(q, 31),
          y = Math.max(h(x, z), lift - 0.04 * r(q, 32)),
          two = r(q, 33) < 0.45,
          turn = yaw + 0.1 * (r(q, 34) - 0.5);
        for (const s of two ? [-1, 1] : [0])
          b.block(x + s * 0.17 * Math.cos(yaw), y - 0.05, z - s * 0.17 * Math.sin(yaw), two ? 0.29 : 0.42 + 0.14 * r(q, 35), 0.075, l - 0.2 * r(q, 36 + s), { mat: r(q, 38 + s) < 0.5 ? OLD : WOOD, yaw: turn + 0.05 * s, roll: 0.09 * (r(q, 40 + s) - 0.5), solid: false }); // prettier-ignore
        // a stick or a split log across, to hold it up out of the mud
        b.block(x - (Math.sin(yaw) * l) / 2.3, y - 0.22, z - (Math.cos(yaw) * l) / 2.3, 0.8 + 0.4 * r(q, 41), 0.17, 0.15, { mat: OLD, yaw: yaw + 0.4 * (r(q, 42) - 0.5), solid: false }); // prettier-ignore
        const [u, v] = [Math.cos(yaw) * 0.36, -Math.sin(yaw) * 0.36],
          [p, w] = [(Math.sin(yaw) * l) / 2, (Math.cos(yaw) * l) / 2],
          ring = up => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([m, d]) => [x + m * u + d * p, up, z + m * v + d * w]); // prettier-ignore
        b.solidOnly([...ring(y - 0.3), ...ring(y + 0.03)]);
      }
    }
    return;
  }
  if (o.sort === 'slabs') {
    const n = Math.max(2, Math.round(L / 2.7)),
      at = i => -L / 2 + (L * i) / n;
    for (let i = 0; i <= n; i++) {
      const z = at(i) + (i && i < n ? 0.3 * (r(i) - 0.5) : 0),
        low = Math.min(h(0, z), y - 0.5) - 0.5;
      for (let q = 0, up = low; up < y - 0.24 && q < 9; q++) {
        const t = 0.26 + 0.14 * r(i, q + 1);
        b.block(0.12 * (r(i, q + 20) - 0.5), Math.min(up, y - 0.22 - t), z, W * (0.86 + 0.16 * r(i, q + 40)), t, 0.62 + 0.3 * r(i, q + 60), { mat: STONE, yaw: 0.12 * (r(i, q + 80) - 0.5), tx: 0.9, tz: 0.85, ...soft }); // prettier-ignore
        up += t;
      }
      if (i === n) break;
      // one or two slabs from pier to pier, neither quite level nor quite square
      const two = r(i, 101) < 0.45,
        l = L / n + 0.25 + 0.2 * r(i, 102);
      for (const e of two ? [-1, 1] : [0]) {
        const w = two ? W * 0.5 : W * (0.92 + 0.14 * r(i, 103));
        b.block(e * W * 0.26, y - 0.2 + 0.03 * r(i, 104 + e), z + L / n / 2, w, 0.22, l, { mat: STONE, yaw: 0.07 * (r(i, 107 + e) - 0.5), roll: 0.025 * (r(i, 110 + e) - 0.5), tx: 0.94, tz: 0.96, ...soft }); // prettier-ignore
      }
    }
  } else {
    const trunks = o.sort === 'trunks',
      n = trunks ? Math.max(3, Math.round(W / 0.42)) : 2;
    // what carries it: for planks two beams, else the trunks themselves with their upper side hewn flat
    for (let i = 0; i < n; i++) {
      const x = trunks ? (i - (n - 1) / 2) * (W / n) : (i ? 1 : -1) * W * 0.33,
        t = (trunks ? 0.36 : 0.27) + 0.07 * r(i, 1),
        l = L + 0.5 + 0.9 * r(i, 2);
      b.block(x, y - t + (trunks ? 0.02 * r(i, 3) : -0.07), 0.5 * (r(i, 4) - 0.5), W / n + (trunks ? 0.02 : -W / 2 + 0.28), t, l, { mat: trunks && r(i, 5) < 0.4 ? OLD : WOOD, yaw: 0.03 * (r(i, 6) - 0.5), tx: 0.8, ...soft }); // prettier-ignore
    }
    if (trunks) {
      // a branch or two across, so that nobody slips, and stones to hold the ends
      for (let i = 0; i < 5; i++) b.block(0, y - 0.01, (i / 4 - 0.5) * L * 0.9 + 0.4 * (r(i, 7) - 0.5), W * (0.7 + 0.3 * r(i, 8)), 0.05, 0.07, { mat: WOOD, yaw: 0.3 * (r(i, 9) - 0.5), ...soft }); // prettier-ignore
    } else {
      let z = -L / 2;
      for (let i = 0; z < L / 2 - 0.1; i++) {
        const d = 0.24 + 0.17 * r(i, 10),
          w = W * (0.94 + 0.16 * r(i, 11));
        b.block(0.09 * (r(i, 13) - 0.5), y - 0.06 + 0.02 * r(i, 14), z + d / 2, w, 0.07, d, { mat: r(i, 15) < 0.35 ? OLD : WOOD, yaw: 0.05 * (r(i, 16) - 0.5), ...soft }); // prettier-ignore
        z += d + 0.015 + 0.03 * r(i, 17);
      }
      if (L > 7.5)
        for (const x of [-W * 0.34, W * 0.34])
          for (const e of [-0.2, 0.22]) {
            const low = h(x, e * L) - 0.5;
            b.block(x, low, e * L, 0.22, Math.max(0.3, y - 0.3 - low), 0.22, { mat: OLD, roll: -0.08 * Math.sign(x), ...soft }); // prettier-ignore
          }
    }
    // something to hold on to: on one side, as a rule, and none on the shortest
    const side = r(0, 18) < 0.5 ? -1 : 1,
      rails = L < 6.6 && trunks ? [] : r(0, 19) < 0.25 ? [-1, 1] : [side];
    for (const e of rails) {
      const m = Math.max(2, Math.round(L / 2.4)),
        x = e * (W / 2 + 0.04),
        top = i => y + 0.86 + 0.13 * (r(i, 20 + e) - 0.5);
      for (let i = 0; i <= m; i++) b.block(x, y - 0.35, (i / m - 0.5) * L, 0.09 + 0.03 * r(i, 22), top(i) - y + 0.4, 0.09, { mat: WOOD, roll: 0.12 * (r(i, 23) - 0.5), pitch: 0.1 * (r(i, 24) - 0.5), ...soft }); // prettier-ignore
      for (let i = 0; i < m; i++) {
        const l = L / m,
          a = top(i),
          c = top(i + 1);
        b.block(x, (a + c) / 2 - 0.05, ((i + 0.5) / m - 0.5) * L, 0.08, 0.08, Math.hypot(l, c - a) + 0.25, { mat: WOOD, pitch: Math.atan2(a - c, l), ...soft }); // prettier-ignore
      }
    }
    for (const e of [-1, 1]) for (const x of [-1, 1]) b.block(x * (W / 2 + 0.1), h(x * W * 0.5, e * (L / 2)) - 0.2, e * (L / 2 + 0.1 * r(x + 2, 25)), 0.5, 0.45, 0.42, { mat: STONE, yaw: 3 * r(x + e + 4, 26), tx: 0.75, tz: 0.8, ...soft }); // prettier-ignore
  }
  // what one walks on, and up to it from either side
  const w = W / 2,
    box = (z0, z1, a0, a1, deep) => b.solidOnly([[-w, a0 - deep, z0], [w, a0 - deep, z0], [w, a1 - deep, z1], [-w, a1 - deep, z1], [-w, a0, z0], [w, a0, z0], [w, a1, z1], [-w, a1, z1]]); // prettier-ignore
  box(-L / 2, L / 2, y + 0.05, y + 0.05, 0.35);
  box(L / 2, L / 2 + 1.8, y + 0.05, y - 0.75, 0.9);
  box(-L / 2 - 1.8, -L / 2, y - 0.75, y + 0.05, 0.9);
}

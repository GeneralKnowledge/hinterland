// A map as somebody draws it who has walked there and never seen it from above: what is near is large, what is far is squeezed in at the edge, a road bends where
// one remembers that it bends, and not everything is on it. Nothing here knows any land; it is told.
//   scrawl({ x, z, R, k, crude, see, lines, places }) -> { d: a drawing for pen.js, names: [{ x, y, s, t, tilt }], at(x, z) }
//     x, z, R: the middle and how many metres to the edge; k: which drawing, whose hand; crude: 0 a steady hand with a good memory .. 1
//     see(x, z) -> { h, wood, sand, rock (0 to 1), wet }; lines: [{ way: [[x, z] …], use, water }]; places: [{ x, z, name, kind: 'city' | 'town' | 'ruin' | 'wonder' | 'mill' | 'inn' | 'here' }]
//   paper(scrawled, wide, font) -> a canvas with it on a folded sheet, names and all
import { hash, noise } from './random.js';
import { Pen, ink } from './pen.js';

const { sin, cos, hypot, atan2, min, max, floor, PI, abs, pow } = Math,
  N = 46, // squares of country, each way
  A = 0.8; // how high the sheet is, for 1 across
export function scrawl({ x: cx, z: cz, R, k = 1, crude = 0.5, see, lines = [], places = [] }) {
  const q = (i, n = 0) => hash(floor(k) + 7 * n, i, 3041),
    p = new Pen(floor(k) % 997, 0.8 + 1.6 * crude),
    turn = (q(1) - 0.5) * 0.3 * crude,
    pull = 1 - 0.3 * crude,
    // from the land on to the sheet
    at = (x, z) => {
      let u = (x - cx) / R,
        v = (z - cz) / R;
      u += 0.16 * crude * (noise(u * 1.7 + 9, v * 1.7, 3042 + k) - 0.5) * 2;
      v += 0.16 * crude * (noise(u * 1.7 + 40, v * 1.7, 3043 + k) - 0.5) * 2;
      const r = hypot(u, v) || 1e-6,
        s = pow(r, pull) / r,
        a = atan2(v, u) + turn;
      return [0.5 + 0.5 * r * s * cos(a), A * (0.5 + 0.5 * r * s * sin(a))];
    },
    on = ([a, b], e = 0.03) => a > e && a < 1 - e && b > e && b < A - e,
    full = [], // what is taken: [x, y, how far round]
    free = (x, y, r) => full.every(f => hypot(f[0] - x, f[1] - y) > f[2] + r),
    names = [];
  // as much of a line as is on the sheet
  const parts = (way, step) => {
    const l = [];
    let now = null,
      last = null;
    for (const [x, z] of way) {
      if (last && hypot(x - last[0], z - last[1]) < step) continue;
      last = [x, z];
      const e = at(x, z);
      if (on(e, 0.025)) (now ??= (l.push([]), l.at(-1))).push(e);
      else now = null;
    }
    return l.filter(e => e.length > 1);
  };
  // the country itself, square by square
  const g = Array.from({ length: (N + 1) * (N + 1) }, (_, i) => {
      const x = cx + ((i % (N + 1)) / N - 0.5) * 2.1 * R,
        z = cz + (floor(i / (N + 1)) / N - 0.5) * 2.1 * R;
      return { x, z, ...see(x, z) };
    }),
    G = (i, j) => g[j * (N + 1) + i];
  // the shores: round every square that is half in the water, joined up
  const bits = [];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const c = [G(i, j), G(i + 1, j), G(i + 1, j + 1), G(i, j + 1)],
        cut = [];
      c.forEach((a, n) => {
        const b = c[(n + 1) % 4];
        if (a.wet !== b.wet) cut.push([(a.x + b.x) / 2, (a.z + b.z) / 2]);
      });
      for (let n = 0; n + 1 < cut.length; n += 2) bits.push([cut[n], cut[n + 1]]);
    }
  const same = (a, b) => abs(a[0] - b[0]) < 1 && abs(a[1] - b[1]) < 1;
  while (bits.length) {
    const l = bits.pop();
    for (let more = true; more;) {
      more = false;
      for (let i = 0; i < bits.length; i++) {
        const [a, b] = bits[i],
          e = l.at(-1),
          s = l[0];
        if (same(a, e)) l.push(b);
        else if (same(b, e)) l.push(a);
        else if (same(a, s)) l.unshift(b);
        else if (same(b, s)) l.unshift(a);
        else continue;
        bits.splice(i, 1);
        more = true;
        break;
      }
    }
    if (l.length < 4) continue;
    for (const e of parts(l, 0)) {
      p.curve(e.length > 14 ? e.filter((_, i) => i % 2 === 0 || i === e.length - 1) : e, 1.35);
      for (const v of e) if (free(...v, 0.008)) full.push([...v, 0.012]);
    }
  }
  for (const c of g) {
    if (!c.wet || q(c.x | 0, c.z | 0) > 0.3) continue;
    const [x, y] = at(c.x, c.z);
    if (!on([x, y], 0.05) || !free(x, y, 0.02)) continue;
    p.curve([[x - 0.014, y], [x - 0.006, y - 0.004], [x + 0.002, y + 0.002], [x + 0.013, y - 0.002]], 0.6); // prettier-ignore
    full.push([x, y, 0.016]);
  }
  for (const { way, use = 1, water } of [...lines].sort((a, b) => +!!b.water - +!!a.water)) {
    if (!water && use < 0.3 + 0.35 * crude) continue; // nobody draws every path
    for (const e of parts(way, R / 26)) {
      if (water) {
        const side = d => e.map(([x, y], i) => {
          const [a, b] = [e[max(0, i - 1)], e[min(e.length - 1, i + 1)]],
            L = hypot(b[0] - a[0], b[1] - a[1]) || 1;
          return [x - ((b[1] - a[1]) / L) * d, y + ((b[0] - a[0]) / L) * d];
        }); // prettier-ignore
        p.curve(side(0.005), 1.2).curve(side(-0.005), 1.0);
      } else p.curve(e, use > 0.8 ? 1.5 : 0.9);
      for (const v of e) full.push([...v, 0.012]);
    }
  }
  // what stands there, the great things first
  const RANK = { here: 0, city: 1, town: 2, wonder: 3, inn: 4, mill: 5, ruin: 6 },
    known = places
      .filter((o, i) => RANK[o.kind] < 3 || q(i, 5) > 0.55 * crude)
      .sort((a, b) => RANK[a.kind] - RANK[b.kind] || hypot(a.x - cx, a.z - cz) - hypot(b.x - cx, b.z - cz)); // prettier-ignore
  const house = (x, y, s) => p.line([[x - s, y], [x - s, y - s], [x, y - 1.9 * s], [x + s, y - s], [x + s, y], [x - s, y]], 0.9); // prettier-ignore
  for (const [i, o] of known.entries()) {
    const [x, y] = at(o.x, o.z),
      s = 0.011,
      size = { here: 0.034, city: 0.05, town: 0.032, wonder: 0.024 }[o.kind] ?? 0.018;
    if (!on([x, y], 0.055) || full.some(f => f[3] && hypot(f[0] - x, f[1] - y) < f[2] + size)) continue;
    if (o.kind === 'city') {
      // a wall with a tower at every corner, and more roofs than fit in it
      const c = Array.from({ length: 7 }, (_, n) => [x + 0.043 * cos(n * 0.898 + 0.3), y + 0.026 * sin(n * 0.898 + 0.3)]); // prettier-ignore
      for (let n = 0; n < 6; n++) house(x + 0.026 * (q(n, i + 9) - 0.5) * 2, y - 0.004 + 0.012 * (q(n, i + 19) - 0.5) * 2, 0.007); // prettier-ignore
      p.line([[x - 0.004, y - 0.01], [x - 0.004, y - 0.04], [x, y - 0.056], [x + 0.004, y - 0.04], [x + 0.004, y - 0.01]], 1.1); // prettier-ignore
      p.line([...c, c[0]], 1.3);
      for (const [a, b] of c) p.line([[a - 0.005, b + 0.004], [a - 0.005, b - 0.012], [a + 0.005, b - 0.012], [a + 0.005, b + 0.004]], 1.1); // prettier-ignore
    } else if (o.kind === 'town' || o.kind === 'here') {
      house(x - 0.012, y, s * 0.85);
      house(x + 0.011, y + 0.003, s);
      if (o.kind === 'here' || q(i, 7) < 0.6) house(x + 0.001, y + 0.013, s * 0.8);
    } else if (o.kind === 'mill') {
      p.line(
        [
          [x - 0.006, y],
          [x - 0.004, y - 0.018],
          [x + 0.004, y - 0.018],
          [x + 0.006, y],
        ],
        0.9,
      );
      p.line([[x - 0.012, y - 0.028], [x + 0.012, y - 0.008]], 0.8).line([[x + 0.012, y - 0.028], [x - 0.012, y - 0.008]], 0.8); // prettier-ignore
    } else if (o.kind === 'inn') {
      house(x, y, s);
      p.line(
        [
          [x + 0.014, y],
          [x + 0.014, y - 0.02],
          [x + 0.024, y - 0.02],
        ],
        0.8,
      );
    } else {
      for (const e of [-1, 0, 1]) p.line([[x + e * 0.008 - 0.002, y], [x + e * 0.008 - 0.002, y - 0.012 - 0.008 * q(i + e, 11)], [x + e * 0.008 + 0.002, y - 0.012 - 0.008 * q(i + e, 12)], [x + e * 0.008 + 0.002, y]], 0.8); // prettier-ignore
      if (o.kind === 'wonder')
        p.line(
          [
            [x - 0.013, y - 0.021],
            [x + 0.013, y - 0.022],
          ],
          1,
        );
    }
    full.push([x, y - 0.006, size, 1]);
    if (!o.name || (RANK[o.kind] > 3 && names.length > 9)) continue;
    // under it, or over it where there is something under it
    const t = o.kind === 'city' ? o.name.toUpperCase() : o.name,
      h = o.kind === 'city' ? 0.03 : 0.025,
      w = (o.kind === 'city' ? 0.62 : 0.44) * h * t.length,
      spot = [[0, size * 0.75 + h * 0.7], [0, -size - 0.018], [size + w / 2 + 0.006, 0.004], [-size - w / 2 - 0.006, 0.004]] // prettier-ignore
        .map(([a, b]) => [x + a, y + b])
        .find(([a, b]) => a - w / 2 > 0.02 && a + w / 2 < 0.98 && b < A - 0.02 && names.every(n => abs(n.x - a) > (n.w + w) / 2 || abs(n.y - b) > 0.026) && full.every(f => !f[3] || abs(f[0] - a) > w / 2 + 0.01 || abs(f[1] - b) > 0.02)); // prettier-ignore
    if (!spot) continue;
    names.push({ x: spot[0], y: spot[1], s: h, t, w, tilt: (q(i, 13) - 0.5) * 0.14 * crude });
    for (let n = -2; n <= 2; n++) full.push([spot[0] + (n * w) / 5, spot[1] - 0.006, 0.02]);
    if (o.kind === 'here') p.line([[x + size * 0.9, y - 0.03], [x + size * 0.9 + 0.014, y - 0.016]], 1.8).line([[x + size * 0.9 + 0.014, y - 0.03], [x + size * 0.9, y - 0.016]], 1.8); // prettier-ignore
  }
  // woods, mountains and sand where there is room left: a sign for each, not a tree for each tree
  const mean = g.reduce((s, c) => s + c.h, 0) / g.length,
    order = g.map((c, i) => [q(i, 21), c]).sort((a, b) => a[0] - b[0]);
  let many = 0;
  for (const [, c] of order) {
    if (c.wet || many > 170) continue;
    const [x, y] = at(c.x, c.z),
      v = q((c.x | 0) + 3, c.z | 0);
    if (!on([x, y], 0.04)) continue;
    const high = c.rock > 0.35 && c.h > mean + 0.02 * R;
    if (high) {
      const s = 0.02 + 0.02 * min(1, (c.h - mean) / (0.12 * R));
      if (!free(x, y, s)) continue;
      p.line([[x - s, y], [x - 0.3 * s, y - 1.1 * s], [x, y - 1.35 * s], [x + 0.35 * s, y - 0.9 * s], [x + s, y]], 1.1); // prettier-ignore
      for (let i = 0; i < 4; i++) p.line([[x + 0.08 * s + 0.2 * s * i, y - (1.2 - 0.27 * i) * s], [x + 0.28 * s + 0.17 * s * i, y - (0.65 - 0.2 * i) * s]], 0.5); // prettier-ignore
      full.push([x, y - 0.4 * s, s]);
    } else if (c.wood > 0.45 && v < c.wood) {
      if (!free(x, y - 0.008, 0.012)) continue;
      p.line(
        [
          [x, y],
          [x, y - 0.007],
        ],
        0.8,
      );
      if (v < 0.3)
        p.line([[x - 0.007, y - 0.006], [x, y - 0.026], [x + 0.007, y - 0.006], [x - 0.007, y - 0.006]], 0.8); // prettier-ignore
      else p.round(x, y - 0.014, 0.0078, 0.8, 0.0085);
      full.push([x, y - 0.012, 0.0125]);
    } else if (c.sand > 0.5 && v < 0.5) {
      if (!free(x, y, 0.02)) continue;
      p.curve(
        [
          [x - 0.02, y + 0.004],
          [x - 0.006, y - 0.006],
          [x + 0.005, y - 0.004],
          [x + 0.02, y + 0.003],
        ],
        0.6,
      );
      full.push([x, y, 0.024]);
    } else continue;
    many++;
  }
  // which way is north, in the emptiest corner
  const [nx, ny] = [[0.08, 0.1], [0.92, 0.1], [0.08, A - 0.07], [0.92, A - 0.07]].map(c => [full.filter(f => hypot(f[0] - c[0], f[1] - c[1]) < 0.09).length, c]).sort((a, b) => a[0] - b[0])[0][1], // prettier-ignore
    [ux, uy] = [sin(turn), -cos(turn)];
  p.line(
    [
      [nx - ux * 0.03, ny - uy * 0.03],
      [nx + ux * 0.035, ny + uy * 0.035],
    ],
    1.2,
  );
  p.line([[nx + ux * 0.02 - uy * 0.008, ny + uy * 0.02 + ux * 0.008], [nx + ux * 0.037, ny + uy * 0.037], [nx + ux * 0.02 + uy * 0.008, ny + uy * 0.02 - ux * 0.008]], 1.2); // prettier-ignore
  names.push({ x: nx + ux * 0.05, y: ny + uy * 0.05 + 0.008, s: 0.024, t: 'N', w: 0.02, tilt: turn });
  return { d: p.done(A), names, at };
}
export function paper({ d, names }, wide = 1100, font = 'Grenze, Palatino, Georgia, serif', k = 1) {
  const high = floor(wide * d.a),
    c = Object.assign(document.createElement('canvas'), { width: wide, height: high }),
    g = c.getContext('2d');
  g.fillStyle = '#ece0c2';
  g.fillRect(0, 0, wide, high);
  // stained, and folded twice to go into a pocket
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [
        hash(k, i, 3051) * wide,
        hash(k, i, 3052) * high,
        (0.06 + 0.2 * hash(k, i, 3053)) * wide,
      ],
      s = g.createRadialGradient(x, y, 0, x, y, r),
      a = 0.09 * hash(k, i, 3054);
    s.addColorStop(0, `rgba(122,84,40,${a})`);
    s.addColorStop(1, 'rgba(122,84,40,0)');
    g.fillStyle = s;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (const [a, b] of [[1 / 3, 0], [2 / 3, 0], [0, 0.5]]) {
    for (const [e, o] of [[-1.5, 'rgba(90,60,30,.16)'], [1, 'rgba(255,250,230,.4)']]) { // prettier-ignore
      g.fillStyle = o;
      if (a) g.fillRect(a * wide + e, 0, 2.2, high);
      else g.fillRect(0, b * high + e, wide, 2.2);
    }
  } // prettier-ignore
  ink(g, d, { x: 0, y: 0, w: wide });
  g.fillStyle = 'rgba(48,32,20,.93)';
  g.textAlign = 'center';
  for (const { x, y, s, t, tilt } of names) {
    g.save();
    g.translate(x * wide, y * wide);
    g.rotate(tilt);
    g.font = `italic ${s * wide * 1.15}px ${font}`;
    // room was left for it
    g.lineWidth = s * wide * 0.34;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(234,222,192,.85)';
    g.strokeText(t, 0, 0);
    g.fillText(t, 0, 0);
    g.restore();
  }
  return c;
}

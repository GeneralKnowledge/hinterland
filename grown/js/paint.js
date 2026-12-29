// The land seen from above, as dots: S to a square. The colours say what grows; the light comes from the north-west.
import { noise, hash, smooth } from 'base/random.js';
import { COVER } from './cover.js';

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)),
  { max, min, sin, cos } = Math,
  TINT = {
    snow: '#eef2f4', rock: '#9a9184', heath: '#a5a273', pine: '#3b5f4c', leaf: '#456b3a', grass: '#97a85f',
    steppe: '#cdbb7a', sand: '#e6bf80', stone: '#bd9468', marsh: '#6f8f6a', salt: '#f1e9da', lake: '#3f86a0', sea: '#2d6f8c',
  }, // prettier-ignore
  COL = Object.keys(COVER).map(k => rgb(TINT[k]));
export { TINT };

// before settle(): bare rock and earth, as it still is while the rain is at work
export function paint(g, S = 3, into = null, layer = 'land') {
  const { n, h, sea, size, cover, trees, flat, ocean, seed, mm, dials } = g,
    W = n * S,
    D = into ?? new Uint8ClampedArray(W * W * 4),
    a = (dials.wind * Math.PI) / 180,
    wx = -sin(a),
    wy = cos(a),
    done = !!cover && layer === 'land',
    top = layer === 'height' ? h.reduce((x, y) => max(x, y)) - sea : 1,
    k = 100 / size,
    even = new Float32Array(h); // the light falls on ground a little rounder than the squares it is kept in
  for (let i = n + 1; i < n * n - n - 1; i++) even[i] = 0.4 * h[i] + 0.15 * (h[i - 1] + h[i + 1] + h[i - n] + h[i + n]);
  for (let y = 0, o = 0; y < W; y++) {
    const fy = min(n - 1.001, max(0, (y + 0.5) / S - 0.5)),
      j = fy | 0,
      v = fy - j;
    for (let x = 0; x < W; x++, o += 4) {
      const fx = min(n - 1.001, max(0, (x + 0.5) / S - 0.5)),
        i = fx | 0,
        u = fx - i,
        q = j * n + i,
        at = A => (A[q] * (1 - u) + A[q + 1] * u) * (1 - v) + (A[q + n] * (1 - u) + A[q + n + 1] * u) * v,
        H = at(h) - sea;
      let R, G, B;
      const here = min(n - 1, Math.round(fy)) * n + min(n - 1, Math.round(fx));
      if (H <= 0 && ocean[here]) {
        const d = min(1, -H / 70);
        R = 96 - 58 * d;
        G = 160 - 62 * d;
        B = 172 - 44 * d;
      } else {
        // the slope here, between the squares
        const dx = ((even[q + 1] - even[q]) * (1 - v) + (even[q + n + 1] - even[q + n]) * v) / size,
          dy = ((even[q + n] - even[q]) * (1 - u) + (even[q + n + 1] - even[q + 1]) * u) / size;
        let l = max(0.5, min(1.24, 1 + 1.2 * k * (dx + dy))),
          c;
        if (layer === 'rain') {
          const m = at(mm),
            t = smooth(0, 1, Math.log2(max(60, m) / 60) / 5.4);
          c = [236 - 214 * t, 222 - 130 * t, 176 - 20 * t];
          l = 0.45 + 0.55 * l;
        } else if (layer === 'height') {
          const t = min(1, H / max(300, top));
          c = t < 0.3 ? [120 + 330 * t, 150 + 190 * t, 90 + 100 * t] : [219 - 60 * (t - 0.3), 207 - 130 * (t - 0.3), 120 + 90 * (t - 0.3)];
        } else if (!done) {
          const t = min(1, H / 700);
          c = [186 - 30 * t, 170 - 24 * t, 138 - 4 * t];
          if (flat[here] > h[here] + 1.5) c = [96, 146, 160];
        } else {
          // the edge between two kinds is never a row of squares
          const e = 0.9,
            X = min(n - 1, max(0, Math.round(fx + e * noise(x / (S * 1.3), y / (S * 1.3), 71)))),
            Y = min(n - 1, max(0, Math.round(fy + e * noise(x / (S * 1.3), y / (S * 1.3), 72)))),
            f = Y * n + X,
            kind = cover[f];
          c = COL[kind];
          if (kind === COVER.sea) c = COL[COVER.sand];
          else if (kind === COVER.lake) l = 1;
          else if (kind === COVER.sand) {
            // dunes lie across the wind
            const s = (fx * wx + fy * wy) * 2.1 + 2.4 * noise(fx / 9, fy / 9, seed + 60) + 0.8 * noise(fx / 3, fy / 3, seed + 61);
            l *= 1 + 0.1 * sin(s * 2.2) * (0.6 + 0.4 * noise(fx / 14, fy / 14, seed + 62));
          } else if (kind === COVER.stone) l *= 0.94 + 0.12 * hash(x, y, 73);
          else if (kind === COVER.marsh) {
            if (noise(x / 3, y / 2, 74) > 0.25) c = [88, 138, 146];
          } else {
            // single trees where the wood is thin, single clearings where it is thick
            const t = trees[f],
              r = hash(x >> 1, y >> 1, 75);
            if (kind !== COVER.pine && kind !== COVER.leaf) {
              if (t > 0.04 && r < t * 0.75) c = COL[COVER.leaf];
            } else l *= r > 0.35 + 0.65 * t ? 1.28 : 0.88 + 0.2 * r;
          }
        }
        R = c[0] * l;
        G = c[1] * l;
        B = c[2] * l;
      }
      D[o] = R;
      D[o + 1] = G;
      D[o + 2] = B;
      D[o + 3] = 255;
    }
  }
  return D;
}
// Where the rivers run, as lines that round their corners: [{ q, line: [[x, y] ...] }], thin ones first; x and y in squares.
export const LEAST = g => 0.03 * ((g.n * g.size) / 25000) ** 1.5;
export function rivers(g, least = LEAST(g)) {
  const { n, order, count, to, q, ocean, pool } = g,
    into = new Uint8Array(n * n),
    done = new Uint8Array(n * n),
    on = i => i >= 0 && q[i] >= least && !ocean[i],
    px = i => (i % n) + 0.5 + 0.55 * (hash(i, 1, 9) - 0.5),
    py = i => ((i / n) | 0) + 0.5 + 0.55 * (hash(i, 2, 9) - 0.5),
    wet = i => pool && (pool[i] === 1 || pool[i] === 3),
    l = [];
  for (let a = 0; a < count; a++) if (on(order[a]) && to[order[a]] >= 0) into[to[order[a]]] = 1;
  for (let a = count - 1; a >= 0; a--) {
    let i = order[a];
    if (!on(i) || into[i]) continue;
    let part = [[px(i), py(i)]],
      size = q[i];
    while (on(i) && !done[i]) {
      done[i] = 1;
      const r = to[i];
      if (r < 0) break;
      part.push([px(r), py(r)]);
      // a new line where it has grown by half, or a lake begins or ends
      if (q[r] > 1.5 * size || pool?.[r] !== pool?.[i]) {
        if (!wet(i)) l.push({ q: size, line: part });
        part = [part.at(-2), part.at(-1)];
        size = q[r];
      }
      i = r;
    }
    if (part.length > 1 && !wet(i)) l.push({ q: size, line: part });
  }
  return l.sort((a, b) => a.q - b.q);
}

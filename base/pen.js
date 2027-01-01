// Drawing with a pen: a picture as lines of ink and a little wash, the way somebody with a steady hand puts down what is in front of them. Plain data and
// plain functions, so that it can be made and looked at without a game.
//   const d = seen(px, w, h, k)      out of what the eye sees (RGBA, about 600 wide): outlines first, then hatching where it is dark
//   const p = new Pen(k); p.line([[x, y] ...], ink); ...; p.done(wide, high)      out of the head: places are 0 to 1 across, and as far down
//   ink(ctx, d, { x, y, w, h }, upto)      puts it on a canvas, up to a part of it (0 to 1): somebody is still at it
//   pack(d), unpack(text)            a drawing as a short text, for a save
// A drawing: { a: how high it is for 1 across, lines: [{ p: [x, y, x, y ...], w: how thick, 1 is a pen's line }], wash: { n, m, v: [0..3 ...] } or null }
import { hash, noise } from './random.js';

const { max, min, abs, hypot, floor, round, sqrt, sin, cos, PI } = Math,
  INK = [52, 38, 27],
  FINE = 4095,
  LINES = 1150;

// ------------------------------------------------------------------ from what is seen
const blur = (a, w, h, r) => {
  // three times a box is nearly a soft round one
  let from = a,
    to = new Float32Array(a.length);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) {
      let s = 0;
      for (let x = -r; x <= r; x++) s += from[y * w + min(w - 1, max(0, x))];
      for (let x = 0; x < w; x++) {
        to[y * w + x] = s / (2 * r + 1);
        s += from[y * w + min(w - 1, x + r + 1)] - from[y * w + max(0, x - r)];
      }
    }
    const back = new Float32Array(a.length);
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += to[min(h - 1, max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        back[y * w + x] = s / (2 * r + 1);
        s += to[min(h - 1, y + r + 1) * w + x] - to[max(0, y - r) * w + x];
      }
    }
    from = back;
  }
  return from;
};
// Fewer points for the same line. l: [[x, y] ...]
export function simpler(l, e) {
  if (l.length < 3) return l;
  const [a, b] = [l[0], l.at(-1)],
    L = hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
  let far = 0,
    at = 0;
  for (let i = 1; i < l.length - 1; i++) {
    const d = abs((b[0] - a[0]) * (a[1] - l[i][1]) - (a[0] - l[i][0]) * (b[1] - a[1])) / L;
    if (d > far) [far, at] = [d, i];
  }
  return far < e ? [a, b] : [...simpler(l.slice(0, at + 1), e).slice(0, -1), ...simpler(l.slice(at), e)];
}
// Lines along which the picture changes: [{ l: [[x, y] ...], v: how much }]. Where it changes everywhere (leaves, grass) only the strongest count, or it is all ink.
function edges(soft, warm, w, h, { loud, least, spread, short }) {
  const n = w * h,
    size = new Float32Array(n),
    way = new Float32Array(n),
    edge = new Uint8Array(n),
    used = new Uint8Array(n),
    lines = [];
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x,
        of = a => [
          a[i - w + 1] + 2 * a[i + 1] + a[i + w + 1] - a[i - w - 1] - 2 * a[i - 1] - a[i + w - 1],
          a[i + w - 1] + 2 * a[i + w] + a[i + w + 1] - a[i - w - 1] - 2 * a[i - w] - a[i - w + 1],
        ],
        [a, b] = of(soft),
        [c, d] = of(warm),
        m = loud * hypot(a, b),
        q = 1.1 * loud * hypot(c, d);
      size[i] = max(m, q);
      way[i] = m > q ? Math.atan2(b, a) : Math.atan2(d, c);
    }
  const busy = blur(size, w, h, 12);
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x,
        v = size[i],
        s = [1, w + 1, w, w - 1][((round(way[i] / (PI / 4)) % 4) + 4) % 4];
      if (v < size[i - s] || v <= size[i + s]) continue;
      const m = least + spread * busy[i];
      edge[i] = v > m * 1.5 ? 2 : v > m ? 1 : 0;
    }
  const along = (i, sign) => {
    const l = [];
    for (let a = null; ; ) {
      used[i] = 1;
      l.push([i % w, floor(i / w)]);
      let best = -1,
        bv = 0;
      for (const [dx, dy] of [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]) {
        const j = i + dx + dy * w;
        if (!edge[j] || used[j]) continue;
        const b = Math.atan2(dy, dx),
          t = a === null ? sign * sin(b - way[i]) : cos(b - a);
        if (t < (a === null ? -0.2 : 0.2)) continue;
        const v = size[j] * (1 + 0.6 * t);
        if (v > bv) [best, bv] = [j, v];
      }
      if (best < 0 || l.length > 200) return l;
      a = Math.atan2(floor(best / w) - floor(i / w), (best % w) - (i % w));
      i = best;
    }
  }; // prettier-ignore
  for (let i = 0; i < n; i++) {
    if (edge[i] !== 2 || used[i]) continue;
    const a = along(i, 1),
      l = [...along(i, -1).reverse(), ...a.slice(1)];
    if (l.length < short) continue;
    lines.push({ l, v: l.reduce((s, [x, y]) => s + size[y * w + x], 0) / l.length });
  }
  return lines;
}
export function seen(px, w, h, k = 1) {
  const n = w * h,
    tone = new Float32Array(n),
    hue = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [r, g, b] = [px[i * 4] / 255, px[i * 4 + 1] / 255, px[i * 4 + 2] / 255];
    tone[i] = 0.3 * r + 0.59 * g + 0.11 * b;
    hue[i] = 0.9 * (r - b); // sky from hill, leaf from bark, where both are as bright
  }
  // the whole range of the picture, whatever hour it is
  const sorted = Float32Array.from({ length: 2000 }, (_, i) => tone[floor((i / 2000) * n)]).sort(),
    lo = sorted[60],
    hi = max(lo + 0.12, sorted[1940]);
  for (let i = 0; i < n; i++) tone[i] = min(1, max(0, (tone[i] - lo) / (hi - lo)));
  const warm = blur(hue, w, h, 2),
    wide = blur(tone, w, h, 5),
    taken = new Uint8Array(n), // where there is a line already, or right beside one
    all = [];
  // Twice: first the great shapes with the eyes half shut, then what one sees on looking closer.
  for (const [r, loud, least, spread, short] of [
    [3, 2.6, 0.17, 0.75, 16],
    [1, 1, 0.17, 0.95, 10],
  ]) {
    const l = edges(blur(tone, w, h, r), r > 1 ? blur(hue, w, h, 3) : warm, w, h, {
      loud,
      least,
      spread,
      short,
    });
    for (const o of l) {
      const free = o.l.filter(([x, y]) => !taken[y * w + x]).length;
      if (free < 0.6 * o.l.length) continue;
      all.push({ ...o, great: r > 1 });
    }
    for (const { l } of all) for (const [x, y] of l) for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) taken[(y + b) * w + x + a] = 1; // prettier-ignore
  }
  // the long and the clear first: that is also the order in which they are drawn
  all.sort((a, b) => b.great - a.great || b.l.length * (0.4 + b.v) - a.l.length * (0.4 + a.v));
  const out = all.slice(0, floor(LINES * 0.66)).map(({ l, v, great }) => ({ p: simpler(l, 0.8).flatMap(([x, y]) => [x / w, y / w]), w: great ? min(1.7, 0.8 + 0.3 * v + l.length / 400) : min(1.2, 0.45 + 0.4 * v + l.length / 400) })); // prettier-ignore
  // hatching: one way where it is dark, across it as well where it is darker still
  const hatch = [];
  for (const [a, gap, dark] of [
    [-0.86, 6.2, 0.4],
    [-0.62, 7.6, 0.2],
  ]) {
    const u = [cos(a), sin(a)],
      v = [-u[1], u[0]],
      R = hypot(w, h);
    for (let r = -R / 2; r < R / 2; r += gap) {
      let l = null;
      const c = [w / 2 + v[0] * r, h / 2 + v[1] * r],
        off = 9 * hash(round(r * 10), 3, 2881 + k);
      for (let s = -R / 2; s < R / 2 + 3; s += 3) {
        const wob = 1.3 * (noise(s * 0.02, r * 0.31, 2882 + k) - 0.5),
          x = c[0] + u[0] * (s + off) + v[0] * wob,
          y = c[1] + u[1] * (s + off) + v[1] * wob,
          inside = x > 3 && y > 3 && x < w - 3 && y < h - 3,
          t = inside ? wide[floor(y) * w + floor(x)] + 0.09 * (hash(round(s), round(r * 3), 2883) - 0.5) : 1;
        if (t < dark && (!l || l.length < 13)) (l ??= []).push([x, y]);
        else {
          if (l && l.length > 2) hatch.push({ p: [...l[0], ...(l.length > 7 ? l[l.length >> 1] : []), ...l.at(-1)].map(q => q / w), w: 0.42 }); // prettier-ignore
          l = null;
        }
      }
    }
  }
  // from top to bottom, a patch at a time, as a hand goes
  hatch.sort((a, b) => floor(a.p[1] * 6) - floor(b.p[1] * 6) || a.p[0] - b.p[0]);
  const room = LINES - out.length,
    keep = hatch.length > room ? hatch.filter((_, i) => hash(i, 1, 2884) < room / hatch.length) : hatch,
    N = 64,
    M = round((N * h) / w),
    cells = [];
  for (let j = 0; j < M; j++)
    for (let i = 0; i < N; i++) {
      const t = wide[min(h - 1, floor(((j + 0.5) / M) * h)) * w + min(w - 1, floor(((i + 0.5) / N) * w))];
      cells.push(t < 0.2 ? 3 : t < 0.42 ? 2 : t < 0.66 ? 1 : 0);
    }
  return { a: h / w, lines: [...out, ...keep], wash: { n: N, m: M, v: cells } };
}

// ------------------------------------------------------------------ out of the head
// Lines are never quite straight, and never quite meet. shake: how unsure the hand is.
export class Pen {
  constructor(k = 1, shake = 1) {
    Object.assign(this, { k, shake, lines: [], n: 0 });
  }
  line(l, w = 1) {
    const { k, shake } = this,
      p = [],
      i = ++this.n,
      long = l.reduce((s, q, j) => s + (j ? hypot(q[0] - l[j - 1][0], q[1] - l[j - 1][1]) : 0), 0),
      e = 0.0035 * shake * min(1, 0.3 + long * 4);
    let s = 0;
    for (let j = 0; j < l.length; j++) {
      const a = l[j],
        b = l[j + 1];
      p.push(a[0] + e * (noise(s * 9, i * 1.7, 2891 + k) - 0.5) * 2, a[1] + e * (noise(s * 9, i * 2.3, 2892 + k) - 0.5) * 2);
      if (!b) break;
      const L = hypot(b[0] - a[0], b[1] - a[1]),
        m = min(6, floor(L / 0.05));
      for (let q = 1; q <= m; q++) {
        const u = q / (m + 1);
        p.push(a[0] + (b[0] - a[0]) * u + e * (noise((s + L * u) * 9, i * 1.7, 2891 + k) - 0.5) * 2, a[1] + (b[1] - a[1]) * u + e * (noise((s + L * u) * 9, i * 2.3, 2892 + k) - 0.5) * 2); // prettier-ignore
      }
      s += L;
    } // prettier-ignore
    this.lines.push({ p, w });
    return this;
  }
  // A soft line through a few places.
  curve(l, w = 1, closed = false) {
    const q = closed ? [l.at(-1), ...l, l[0], l[1]] : [l[0], ...l, l.at(-1)],
      out = [];
    for (let i = 1; i < q.length - 2; i++)
      for (let u = 0; u < 1; u += 0.2) {
        const [a, b, c, d] = [q[i - 1], q[i], q[i + 1], q[i + 2]],
          f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u ** 3); // prettier-ignore
        out.push([f(0), f(1)]);
      }
    out.push(closed ? out[0] : l.at(-1));
    return this.line(out, w);
  }
  round(x, y, r, w = 1, s = r, from = 0, to = 2 * PI) {
    const n = max(5, round(((to - from) / 6.28) * (10 + r * 60)));
    return this.line(Array.from({ length: n + 1 }, (_, i) => [x + r * cos(from + ((to - from) * i) / n), y + s * sin(from + ((to - from) * i) / n)]), w); // prettier-ignore
  }
  // Slanting lines within an outline [[x, y] ...].
  hatch(l, { gap = 0.014, way = -0.8, w = 0.45, gappy = 0.12 } = {}) {
    const u = [cos(way), sin(way)],
      v = [-u[1], u[0]],
      at = l.map(([x, y]) => [x * u[0] + y * u[1], x * v[0] + y * v[1]]),
      lo = min(...at.map(p => p[1])),
      hi = max(...at.map(p => p[1]));
    for (let r = lo + gap * 0.6, i = 0; r < hi; r += gap * (0.8 + 0.4 * hash(i, this.n, 2893)), i++) {
      const cuts = [];
      at.forEach((a, j) => {
        const b = at[(j + 1) % at.length];
        if (a[1] > r !== b[1] > r) cuts.push(a[0] + ((r - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      });
      cuts.sort((a, b) => a - b);
      for (let j = 0; j + 1 < cuts.length; j += 2) {
        if (hash(i, j + this.n, 2894 + this.k) < gappy || cuts[j + 1] - cuts[j] < 0.006) continue;
        const e = 0.004 * hash(i, j, 2895),
          p = s => [s * u[0] + r * v[0], s * u[1] + r * v[1]];
        this.line([p(cuts[j] + e), p(cuts[j + 1] - e)], w);
      }
    }
    return this;
  }
  done(a = 1) {
    return { a, lines: this.lines, wash: null };
  }
}

// ------------------------------------------------------------------ on paper
export function ink(g, d, { x, y, w }, upto = 1, dark = 1) {
  const h = w * d.a,
    n = d.lines.length,
    till = upto * n;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  if (d.wash && upto > 0.25) {
    // thin brown, put on with a wet brush once the outlines stand
    const { n: N, m: M, v } = d.wash,
      c = Object.assign(document.createElement('canvas'), { width: N, height: M }),
      q = c.getContext('2d'),
      im = q.createImageData(N, M),
      k = min(1, (upto - 0.25) / 0.5);
    for (let i = 0; i < v.length; i++) im.data.set([112, 82, 52, [0, 26, 58, 92][v[i]] * k * dark], i * 4);
    q.putImageData(im, 0, 0);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(c, x, y, w, h);
  }
  g.lineCap = g.lineJoin = 'round';
  const px = w / 620;
  for (let i = 0; i < min(n, Math.ceil(till)); i++) {
    const { p, w: thick } = d.lines[i],
      part = min(1, till - i),
      m = max(2, Math.ceil((p.length / 2) * part));
    g.strokeStyle = `rgba(${INK},${(0.62 + 0.3 * hash(i, 5, 2896)) * dark})`;
    g.lineWidth = max(0.6, thick * px * (0.85 + 0.4 * hash(i, 6, 2896)) * 1.25);
    g.beginPath();
    g.moveTo(x + p[0] * w, y + p[1] * w);
    if (m > 2 && p.length > 4) {
      for (let j = 1; j < m - 1 && j * 2 + 3 < p.length + 0; j++)
        g.quadraticCurveTo(x + p[j * 2] * w, y + p[j * 2 + 1] * w, x + ((p[j * 2] + p[j * 2 + 2]) / 2) * w, y + ((p[j * 2 + 1] + p[j * 2 + 3]) / 2) * w); // prettier-ignore
      if (m * 2 >= p.length) g.lineTo(x + p.at(-2) * w, y + p.at(-1) * w);
    } else g.lineTo(x + p[2] * w, y + p[3] * w);
    g.stroke();
  }
  g.restore();
}

// ------------------------------------------------------------------ kept
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',
  two = v => ((v = max(0, min(FINE, round(v)))), ABC[v >> 6] + ABC[v & 63]);
export function pack(d) {
  const l = d.lines.map(({ p, w }) => {
    // two places can be told from each other to about half a pixel; every line has at most 63 of them
    const q = p.length > 126 ? p.filter((_, i) => floor(i / 2) % Math.ceil(p.length / 126) === 0) : p;
    return ABC[q.length / 2] + ABC[min(63, round(w * 20))] + q.map(v => two((v * FINE) / 2)).join('');
  });
  let wash = '';
  if (d.wash) {
    const { n, m, v } = d.wash;
    wash = ABC[n - 1] + ABC[m];
    for (let i = 0; i < v.length; i += 3) wash += ABC[v[i] * 16 + (v[i + 1] ?? 0) * 4 + (v[i + 2] ?? 0)];
  }
  return [round(d.a * 1000), wash, l.join('')].join(';');
}
export function unpack(text) {
  const [a, w, s] = text.split(';'),
    of = c => ABC.indexOf(c),
    lines = [];
  for (let i = 0; i < s.length;) {
    const n = of(s[i]) * 2,
      thick = of(s[i + 1]) / 20,
      p = [];
    i += 2;
    for (let j = 0; j < n; j++, i += 2) p.push(((of(s[i]) * 64 + of(s[i + 1])) * 2) / FINE);
    lines.push({ p, w: thick });
  }
  let wash = null;
  if (w) {
    const n = of(w[0]) + 1,
      m = of(w[1]),
      v = [];
    for (const c of w.slice(2)) v.push(of(c) >> 4, (of(c) >> 2) & 3, of(c) & 3);
    wash = { n, m, v: v.slice(0, n * m) };
  }
  return { a: a / 1000, lines, wash };
}

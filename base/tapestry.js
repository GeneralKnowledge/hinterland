// A woven hanging as wide as a wall: a thousand flowers on a dark ground, a tree or two on a green island, and beasts that somebody has described to the weavers.
//   weave({ k, a, dyes: [ground, border], beasts: [plates of drawn.js, seen before nothing at all], sand }) → a canvas; a: high for 1 across
// How it hangs is up to regal.js (tapestry), and whoever has it lays the picture over it.
import { hash } from './random.js';

const { sin, cos, PI, floor, min, max, round } = Math,
  GROUNDS = ['#20343a', '#5c1c1a', '#22361f', '#1d2742', '#3f1f33'],
  WOOL = ['#c9b17a', '#b5553c', '#8fa3a0', '#d8c9a0', '#6f8a4a', '#a8743a', '#7d3a4a', '#5b7a86'];
export function weave({ k = 1, a = 0.72, wide = 720, beasts = [], sand = false }) {
  const q = i => hash(floor(k) % 999983, i, 3141),
    W = wide,
    H = round(W * a),
    c = Object.assign(document.createElement('canvas'), { width: W, height: H }),
    g = c.getContext('2d', { willReadFrequently: true }),
    u = W / 100,
    ground = GROUNDS[floor(q(1) * GROUNDS.length)],
    disc = (x, y, r, col, sy = 1, turn = 0) => {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(x, y, r, r * sy, turn, 0, 7);
      g.fill();
    },
    wool = n => WOOL[floor(q(n) * WOOL.length)];
  g.fillStyle = ground;
  g.fillRect(0, 0, W, H);
  // one small plant, no two of them alike
  const plant = (x, y, s, n) => {
    const green = q(n) < 0.5 ? '#6f8a4a' : '#4f6e46',
      col = wool(n + 1),
      heads = 1 + floor(3 * q(n + 2));
    g.strokeStyle = green;
    g.lineWidth = 0.28 * u * s;
    for (let i = 0; i < heads; i++) {
      const X = x + (i - (heads - 1) / 2) * 1.7 * u * s,
        Y = y - (2.2 + q(n + 3 + i)) * u * s;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x, y - 1.2 * u * s, X, Y);
      g.stroke();
      const petals = 4 + floor(3 * q(n + 4));
      for (let j = 0; j < petals; j++) disc(X + cos((j / petals) * 2 * PI) * 0.55 * u * s, Y + sin((j / petals) * 2 * PI) * 0.55 * u * s, 0.42 * u * s, col); // prettier-ignore
      disc(X, Y, 0.32 * u * s, '#d9b45a');
    }
    for (const e of [-1, 1]) disc(x + e * 0.8 * u * s, y - 0.7 * u * s, 0.8 * u * s, green, 0.4, -e * 0.6);
  };
  for (let i = 0, n = 0; i < 12; i++)
    for (let j = 0; j < 17; j++, n++) plant((j + (i % 2) / 2 + 0.6 * q(700 + n)) * 6.1 * u, (i + 0.7 * q(900 + n)) * (H / 11), 0.85 + 0.4 * q(1100 + n), 2000 + 9 * n); // prettier-ignore
  // the island everything stands on
  const y0 = H - 13 * u;
  g.fillStyle = sand ? '#8a6a3c' : '#3f5a34';
  g.beginPath();
  g.moveTo(8 * u, H);
  for (let x = 8; x <= 92; x += 2) g.lineTo(x * u, y0 + 3.2 * u * ((x - 50) / 42) ** 4 + 0.8 * u * sin(x * 0.9 + 6 * q(3)) - 2 * u); // prettier-ignore
  g.lineTo(92 * u, H);
  g.fill();
  for (let i = 0; i < 26; i++) plant((11 + 78 * q(3000 + i)) * u, y0 + (1 + 7 * q(3100 + i)) * u, 0.8, 4000 + 9 * i); // prettier-ignore
  // trees: a trunk, and leaves laid one over the other as weavers do it, with whatever grows on them
  const tree = (x, s, n) => {
    const top = y0 - 27 * u * s,
      leaf = q(n) < 0.6 ? ['#48683c', '#5f8048', '#7b9a58'] : ['#3e5c50', '#5a7d68', '#86a184'];
    g.fillStyle = '#6b4a2c';
    g.beginPath();
    g.moveTo(x - 1.1 * u, y0);
    g.lineTo(x - 0.5 * u, top);
    g.lineTo(x + 0.5 * u, top);
    g.lineTo(x + 1.3 * u, y0);
    g.fill();
    for (let i = 0; i < 95; i++) {
      const t = i * 2.4,
        r = 9.2 * u * s * Math.sqrt(q(n + 2 * i + 1)) * (1 - 0.16 * sin(t * 3)),
        X = x + cos(t) * r,
        Y = top + sin(t) * r * 0.85;
      disc(X, Y, 1.5 * u, leaf[i % 3], 0.5, t);
      if (i > 60 && i % 4 === 0) disc(X, Y, 0.95 * u, q(n) < 0.5 ? '#c98a35' : '#a83e30');
    }
  };
  const two = q(4) < 0.55;
  if (two) for (const e of [-1, 1]) tree((50 + e * (35 + 3 * q(5 + e))) * u, 0.85, 5000 + 300 * e);
  else tree(50 * u, 1.08, 5000);
  // the beasts, each as a plate has it: what is nearer than the sky is beast
  const put = (P, x, w, flip, col) => {
    const m = Object.assign(document.createElement('canvas'), { width: P.wide, height: P.high }),
      z = m.getContext('2d'),
      im = z.createImageData(P.wide, P.high),
      [r1, g1, b1] = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16));
    let [lo, X0, X1] = [0, P.wide, 0];
    for (let y = 0; y < P.high; y++)
      for (let i = 0; i < P.wide; i++) {
        const n = 4 * ((P.high - 1 - y) * P.wide + i),
          o = 4 * (y * P.wide + i),
          on = P.px[n + 2] < 236 && P.px[n + 3] < 120;
        if (!on) continue;
        lo = max(lo, y);
        X0 = min(X0, i);
        X1 = max(X1, i);
        // three wools for light, half and shade, and a dark thread round everything
        const t = P.px[n] / 255,
          l = P.px[n + 1] > 60 ? 0.3 : t < 0.3 ? 0.62 : t < 0.55 ? 0.88 : 1.12;
        im.data.set([min(255, r1 * l), min(255, g1 * l), min(255, b1 * l), 255], o);
      }
    if (X1 <= X0) return;
    z.putImageData(im, 0, 0);
    const s = (w * u) / (X1 - X0);
    g.save();
    g.translate(x * u, y0 + 1.6 * u - lo * s);
    g.scale(flip ? -s : s, s);
    g.drawImage(m, -(X0 + X1) / 2, 0);
    g.restore();
  };
  const hue = i => ['#cdbb94', '#b98a52', '#d6cdb6', '#a9785a'][floor(4 * q(10 + i))];
  if (beasts.length > 1)
    for (const [i, e] of [-1, 1].entries()) put(beasts[i], 50 + e * (two ? 14 : 23), 24, (q(20) < 0.5) === e > 0, hue(i)); // prettier-ignore
  else if (beasts[0]) put(beasts[0], two ? 50 : 27, 31, q(20) < 0.5, hue(0));
  // a border all round it: leaves on a winding stem
  const B = 5.4 * u,
    edge = GROUNDS[(GROUNDS.indexOf(ground) + 1 + floor(3 * q(6))) % GROUNDS.length];
  g.lineWidth = B;
  g.strokeStyle = edge;
  g.strokeRect(B / 2, B / 2, W - B, H - B);
  g.lineWidth = 0.55 * u;
  g.strokeStyle = '#c9a75a';
  g.strokeRect(B, B, W - 2 * B, H - 2 * B);
  g.strokeRect(0.5 * u, 0.5 * u, W - u, H - u);
  const round1 = 2 * (W + H) - 4 * B,
    N = floor(round1 / (3.4 * u));
  for (let i = 0; i < N; i++) {
    let t = (i / N) * round1;
    const [w, h] = [W - B, H - B],
      [x, y, nx, ny] = t < w ? [t, 0, 0, 1] : (t -= w) < h ? [w, t, 1, 0] : (t -= h) < w ? [w - t, h, 0, 1] : [0, h - (t - w), 1, 0], // prettier-ignore
      s = 1.05 * u * sin(i * 1.05);
    disc(x + B / 2 + nx * s, y + B / 2 + ny * s, 1.15 * u, i % 6 === 5 ? wool(60 + i) : i % 2 ? '#6f8a4a' : '#8a9a5c', i % 6 === 5 ? 1 : 0.5, i); // prettier-ignore
  }
  // the threads: a rib to every row, wool that was never dyed quite the same twice, and what the sun has taken
  const im = g.getImageData(0, 0, W, H),
    { data } = im;
  for (let y = 0; y < H; y++) {
    const row = 0.9 + 0.14 * hash(y, 1, 3142);
    for (let x = 0; x < W; x++) {
      const i = 4 * (y * W + x),
        l = row * (x % 3 === 2 ? 0.8 : 1.04) * (0.93 + 0.14 * hash(x >> 1, y, 3143)),
        m = data[i] * 0.3 + data[i + 1] * 0.55 + data[i + 2] * 0.15;
      for (let n = 0; n < 3; n++) data[i + n] = (m + (data[i + n] - m) * 0.86) * l * [1.02, 0.98, 0.9][n] + 7;
    }
  }
  g.putImageData(im, 0, 0);
  return c;
}

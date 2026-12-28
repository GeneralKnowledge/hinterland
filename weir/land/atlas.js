// The map of a land that rain carves (carve.js): plays its history, lets one drag through it, and follows a drop of water from where one taps.
import { hash, noise } from 'base/random.js';
import { Land, STEP, STEPS } from './carve.js';

const $ = id => document.getElementById(id),
  cv = $('map'),
  g = cv.getContext('2d'),
  S = 3, // dots of the picture to a square of the land
  under = document.createElement('canvas'),
  still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let land,
  kept = [],
  playing = true,
  way = null,
  mills = false,
  large = false,
  seed = 2,
  drop = 0;

function begin() {
  land = new Land(seed, { size: large ? 200 : 80 });
  kept = [{ h: land.h.slice(), sea: 0 }];
  way = null;
  playing = true;
  tell();
  paint();
}
function show(k) {
  if (!kept[k]) return;
  land.h.set(kept[k].h);
  land.sea = kept[k].sea;
  land.step = k;
  land.route();
  if (way) follow(way.way[0]);
  paint();
}
// ------------------------------------------------------------------ the ground
let pic;
function ground() {
  const { n, h, sea, brim, size, seed } = land,
    W = n * S;
  if (under.width !== W) {
    under.width = under.height = W;
    pic = null;
  }
  const c = under.getContext('2d');
  pic ??= c.createImageData(W, W);
  const D = pic.data,
    lit = new Float32Array(n * n);
  for (let i = n; i < n * n - n; i++) {
    const dx = (h[i + 1] - h[i - 1]) / (2 * size),
      dy = (h[i + n] - h[i - n]) / (2 * size),
      k = large ? 7 : 4;
    lit[i] = (0.62 + k * 0.5 * (dx + dy)) / Math.sqrt(1 + k * k * (dx * dx + dy * dy) * 0.5);
  }
  for (let y = 0, o = 0; y < W; y++) {
    const fy = Math.min(n - 1.001, Math.max(0, y / S - 0.33)),
      j = fy | 0,
      v = fy - j;
    for (let x = 0; x < W; x++, o += 4) {
      const fx = Math.min(n - 1.001, Math.max(0, x / S - 0.33)),
        i = fx | 0,
        u = fx - i,
        a = j * n + i,
        at = A => (A[a] * (1 - u) + A[a + 1] * u) * (1 - v) + (A[a + n] * (1 - u) + A[a + n + 1] * u) * v,
        y0 = at(h) - sea;
      let R, G, B;
      if (y0 <= 0) {
        const d = Math.min(1, -y0 / 60);
        R = 92 - 48 * d;
        G = 148 - 58 * d;
        B = 150 - 48 * d;
        if (y0 > -1.2) R = G = B = 214;
      } else if (at(brim) > at(h) + 0.5) {
        R = 70;
        G = 128;
        B = 142;
      } else {
        // meadow, wood, heath, bare rock
        const t = y0 / 330,
          w = noise(fx / 9, fy / 9, seed + 40) * 0.5 + noise(fx / 2.6, fy / 2.6, seed + 41) * 0.3,
          l = 0.34 + 0.95 * Math.max(0, at(lit)),
          k = Math.max(0, Math.min(1, (t + w * 0.25 - 0.1) * 5)),
          m = Math.max(0, Math.min(1, (t + w * 0.3 - 0.5) * 4)),
          r = Math.max(0, Math.min(1, (t + w * 0.2 - 0.95) * 4));
        R = 178 - 74 * k + 62 * m + 26 * r;
        G = 182 - 46 * k + 12 * m + 24 * r;
        B = 112 - 38 * k + 26 * m + 60 * r;
        R *= l;
        G *= l;
        B *= l * 0.97 + 0.03;
      }
      D[o] = R;
      D[o + 1] = G;
      D[o + 2] = B;
      D[o + 3] = 255;
    }
  }
  c.putImageData(pic, 0, 0);
}
// Where in its square a brook runs: not in the middle of each, or it would show that there are squares.
const px = i => (i % land.n) + 0.5 + 0.6 * (hash(i, 1, 9) - 0.5),
  py = i => ((i / land.n) | 0) + 0.5 + 0.6 * (hash(i, 2, 9) - 0.5),
  LEAST = () => (large ? 0.05 : 0.012),
  line = q => (large ? 0.62 : 0.95) * Math.sqrt(q) + 0.16;
function rivers(k) {
  const { order, count, to, q, h, sea } = land,
    least = LEAST();
  g.lineCap = 'round';
  g.strokeStyle = '#2f6d84';
  // thin ones first; one stroke for all of about the same width
  const sets = new Map();
  for (let a = 0; a < count; a++) {
    const i = order[a];
    if (q[i] < least || h[i] <= sea) continue;
    const b = Math.round(Math.log2(q[i] / least) * 2);
    (sets.get(b) ?? sets.set(b, []).get(b)).push(i);
  }
  for (const b of [...sets.keys()].sort((x, y) => x - y)) {
    g.beginPath();
    for (const i of sets.get(b)) {
      const r = to[i];
      if (r < 0) continue;
      const s = to[r],
        x = px(r),
        y = py(r);
      // from halfway in to halfway out, bent round the corner between
      g.moveTo(((px(i) + x) / 2) * k, ((py(i) + y) / 2) * k);
      if (s >= 0) g.quadraticCurveTo(x * k, y * k, ((x + px(s)) / 2) * k, ((y + py(s)) / 2) * k);
      else g.lineTo(x * k, y * k);
    }
    g.lineWidth = line(least * 2 ** (b / 2)) * k;
    g.stroke();
  }
}
function paint() {
  ground();
  over();
  const y = land.step * STEP;
  $('when').value = land.step;
  $('age').textContent = `${y ? `After ${y < 1e6 ? `${Math.round(y / 1000)},000` : (y / 1e6).toFixed(1) + ' million'} years` : 'A young land, as it came out of the sea'}. The map is ${Math.round((land.n * land.size) / 1000)} km across.`;
}
function over() {
  const W = (cv.width = cv.height = Math.round(Math.min(1600, cv.clientWidth * Math.min(3, devicePixelRatio || 1)))),
    k = W / land.n;
  g.imageSmoothingQuality = 'high';
  g.drawImage(under, 0, 0, W, W);
  rivers(k);
  if (mills) wheels(k);
  if (way) {
    const p = way.way;
    g.beginPath();
    p.forEach((i, a) => (a ? g.lineTo(px(i) * k, py(i) * k) : g.moveTo(px(i) * k, py(i) * k)));
    g.strokeStyle = '#c4431d';
    g.lineJoin = 'round';
    g.lineWidth = Math.max(2, 0.42 * k);
    g.stroke();
    const i = p[Math.min(p.length - 1, drop | 0)];
    for (const [c, r, col] of [[p[0], 1.6, '#fff'], [p[0], 1.05, '#c4431d'], ...(drop > 0 ? [[i, 1.5, '#fff'], [i, 1, '#1f444f']] : [])]) {
      g.beginPath();
      g.arc(px(c) * k, py(c) * k, r * k, 0, 7);
      g.fillStyle = col;
      g.fill();
    } // prettier-ignore
  }
}
// The best places for a wheel, not two within a kilometre and a half of each other.
function wheels(k) {
  const l = [];
  for (let a = 0; a < land.count; a++) {
    const i = land.order[a];
    if (land.q[i] < 0.06 || land.h[i] <= land.sea) continue;
    const r = land.river(i);
    if (r.watts > 900 && !r.lake) l.push([r.watts * (1 + 0.1 * hash(i, 3, 9)), i, r]);
  }
  l.sort((a, b) => b[0] - a[0]);
  const put = [],
    far = 1500 / land.size;
  for (const [, i, r] of l) {
    if (put.length > 160 || put.some(o => Math.hypot(px(o) - px(i), py(o) - py(i)) < far)) continue;
    put.push(i);
    const x = px(i) * k,
      y = py(i) * k,
      R = (r.watts > 3000 ? 2.1 : 1.5) * k;
    g.beginPath();
    g.arc(x, y, R, 0, 7);
    g.fillStyle = '#f3ead4';
    g.fill();
    g.strokeStyle = '#26302a';
    g.lineWidth = 0.32 * k;
    g.stroke();
    g.beginPath();
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 4 + 0.3;
      g.moveTo(x - Math.cos(a) * R, y - Math.sin(a) * R);
      g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
    }
    g.lineWidth = 0.2 * k;
    g.stroke();
  }
  cv.dataset.mills = put.length;
}
// ------------------------------------------------------------------ following a drop
const flow = q => (q < 0.001 ? 'a trickle' : q < 1 ? `${q < 0.02 ? (q * 1000).toFixed(0) : Math.round(q * 100) * 10} litres a second` : `${q.toFixed(1)} cubic metres a second`),
  metres = v => (v < 1.5 ? 'about a metre' : `${Math.round(v)} metres`);
function follow(i) {
  way = land.h[i] > land.sea && land.to[i] >= 0 ? land.trace(i) : null;
  drop = 0;
  tell();
}
function tell() {
  const o = $('told'),
    put = (t, x) => {
      const e = document.createElement(t);
      e.textContent = x;
      return e;
    };
  o.replaceChildren();
  if (!way) {
    o.append(put('p', 'Tap the land to let a drop of rain fall there, and see where it goes and what the river is good for.'));
    return;
  }
  const { way: p, joins } = way,
    r = land.river(p[0]);
  let km = 0;
  for (let a = 1; a < p.length; a++) km += (land.size / 1000) * (Math.abs(p[a] - p[a - 1]) === 1 || Math.abs(p[a] - p[a - 1]) === land.n ? 1 : 1.414);
  const end = p.findLast(i => land.h[i] > land.sea) ?? p[0],
    m = land.river(end),
    dl = document.createElement('dl'),
    row = (a, b) => dl.append(put('dt', a), put('dd', b));
  o.append(put('h2', r.q < 0.003 ? 'Rain on a hillside' : r.q < 0.06 ? 'A brook' : r.q < 0.8 ? 'A stream' : 'A river'));
  row('Water', flow(r.q));
  if (r.q >= 0.003) {
    row('Full, it is', `${metres(r.wide)} wide, ${r.deep < 0.95 ? `${Math.round(r.deep * 10) * 10} cm` : `${r.deep.toFixed(1)} m`} deep`);
    row('To get over', r.cross);
    row('A wheel', r.wheel ? `${r.wheel === 'over' ? 'filled from above' : 'pushed from below'}, ${r.drives}` : r.q < 0.03 ? 'too little water' : 'too little fall');
    row('To dam it', r.dam ?? 'one person in an afternoon');
  }
  o.append(dl);
  o.append(put('p', `${km < 1 ? 'Less than a kilometre' : `${km.toFixed(0)} km`} to the sea. ${joins.length ? `On the way ${joins.length === 1 ? 'one other stream joins' : `${joins.length} others of some size join`} it, and at the mouth it is ${metres(m.wide)} wide and carries ${flow(m.q)}.` : `It meets no other of any size.`}`));
}
cv.addEventListener('pointerup', e => {
  const b = cv.getBoundingClientRect(),
    x = ((e.clientX - b.left) / b.width) * land.n,
    y = ((e.clientY - b.top) / b.height) * land.n,
    R = (9 / b.width) * land.n;
  // a finger is wide: the largest water under it is what is meant, if there is any
  let best = -1,
    most = -1;
  for (let j = Math.floor(y - R); j <= y + R; j++)
    for (let i = Math.floor(x - R); i <= x + R; i++) {
      if (i < 1 || j < 1 || i > land.n - 2 || j > land.n - 2) continue;
      const c = j * land.n + i,
        d = Math.hypot(i + 0.5 - x, j + 0.5 - y);
      if (land.h[c] <= land.sea || d > R + 0.7) continue;
      const w = land.q[c] > LEAST() ? 1 + land.q[c] : 1 / (1 + d);
      if (w > most) {
        most = w;
        best = c;
      }
    }
  if (best < 0) way = null;
  else follow(best);
  if (best < 0) tell();
  over();
});
// ------------------------------------------------------------------ the controls
const label = () => ($('play').textContent = playing ? 'Pause' : land.step >= STEPS ? 'Again' : 'Go on');
$('play').onclick = () => {
  if (!playing && land.step >= STEPS) show(0);
  playing = !playing;
  label();
};
$('when').oninput = e => {
  playing = false;
  const k = +e.target.value;
  while (kept.length <= k) step(false);
  show(k);
  label();
};
$('next').onclick = () => {
  seed = 1 + Math.floor(Math.random() * 99999);
  begin();
  label();
};
$('big').onclick = () => {
  large = !large;
  $('big').setAttribute('aria-pressed', large);
  begin();
  label();
};
$('mills').onclick = () => {
  mills = !mills;
  $('mills').setAttribute('aria-pressed', mills);
  over();
};
addEventListener('resize', () => over());
function step(draw = true) {
  const k = land.step + 1;
  if (kept[k]) return show(k);
  if (!draw && land.step !== kept.length - 1) {
    land.h.set(kept.at(-1).h);
    land.step = kept.length - 1;
    land.sea = kept.at(-1).sea;
    land.route();
  }
  land.grow();
  kept.push({ h: land.h.slice(), sea: land.sea });
  if (draw) {
    if (way) follow(way.way[0]);
    paint();
  }
}
let last = 0,
  was = 0;
function frame(t) {
  const dt = Math.min(0.1, (t - was) / 1000);
  was = t;
  if (playing && t - last > 90) {
    last = t;
    step();
    if (land.step >= STEPS) playing = false;
    label();
  } else if (way && !playing && drop < way.way.length - 1 && !still) {
    drop += dt * Math.max(16, way.way.length / 5);
    over();
  }
  requestAnimationFrame(frame);
}
begin();
window.atlas = { get land() { return land; }, follow, show, step, paint, over, px, py }; // prettier-ignore
requestAnimationFrame(frame);

// What stands behind people who have themselves painted: a chair of state, a column, velvet that nobody would hang there otherwise, a table with whatever they want
// to be remembered by, and their land through an arch, tidied up. studio.js puts them in it and base/drawn.js paints it.
//   stateroom({ k, who: [body…], as, rich, dyes, sign, crowned, keen, sand }) → a set for Studio.take()
// who: the first is whom it is of; then whoever they are married to, then their children. as: 'seated', 'standing' or 'half' (to the waist, at a table), or nothing. Two or more always
// make a group. rich 0 to 1: how much there is of all of it. crowned: they rule, so the crown lies there if they have none on. keen: 'books', 'stars', 'arms' or
// 'garden': what they like to be seen with. The same k is the same picture.
import * as THREE from './vendor/three.module.min.js';
import { Mason } from './blocks.js';
import { DAUB, STONE } from './homes.js';
import { put, rag } from './goods.js';
import { candle } from './furniture.js';
import { hash } from './random.js';
import * as R from './regal.js';

const { sin, cos, PI, floor, min, max, abs } = Math,
  no = { solid: false };
// What kind of picture it is, and how high for 1 across, before anybody has sat down for it.
export function sort({ k = 1, who, as }) {
  const u = hash(floor(k) % 999983, 2, 3121),
    kind = who.length > 1 ? 'group' : (as ?? (u < 0.5 ? 'seated' : u < 0.78 ? 'standing' : 'half'));
  return { kind, a: { seated: 1.3, standing: 1.45, half: 1.25, group: who.slice(1).some(p => (p.tall ?? 1) >= SMALL) ? 0.86 : 1.12 }[kind] }; // prettier-ignore
}
const SMALL = 0.86; // of a grown body: they are children
export function stateroom({
  k = 1,
  who,
  as,
  rich = 1,
  dyes = [3, 4],
  sign = 0,
  crowned = false,
  keen = 'books',
  sand = false,
}) {
  // prettier-ignore
  const q = i => hash(floor(k) % 999983, i, 3121),
    b = new Mason(q(0)),
    s = q(1) < 0.5 ? -1 : 1, // the side the light comes from, and the land lies on
    [dye, two] = dyes,
    [o, ...others] = who,
    kids = others.filter(p => (p.tall ?? 1) < SMALL),
    mate = others.find(p => !kids.includes(p)),
    { kind, a } = sort({ k, who, as }),
    group = kind === 'group',
    BACK = 1.7,
    SIDE = 4.2,
    HIGH = 4.6,
    folk = [],
    add = (p, x, z, yaw, act, more) => folk.push({ ...p, x, y: 0, z, yaw, act, ...more });
  // ---------------------------------------------------------------- the room: the wall behind, and in it an arch to the land
  b.block(0, -0.3, 0, 2 * SIDE, 0.3, 8, { mat: STONE, course: 5, ...no, seed: q(3) });
  const open = rich > 0.35 && q(4) < 0.78,
    from = s * (kind === 'half' ? 0.3 : group ? 0.85 : 0.4), // where the wall ends and the view begins
    wall = (x0, x1) => {
      const [a, c] = [min(x0, x1), max(x0, x1)];
      if (q(9) < 0.55) R.drape(b, { x0: a, x1: c, y1: HIGH, H: HIGH, z: BACK - 0.005, k: q(9), m: rag([8, 2, 13, 1, 7][floor(5 * q(5))]), deep: 0.02, rows: 2 }); // prettier-ignore
      b.block((a + c) / 2, 0, BACK + 0.15, c - a, HIGH, 0.3, { mat: DAUB, course: [17, 16, 15, 7, 6][floor(5 * q(5))], ...no, seed: q(6) }); // prettier-ignore
      if (q(9) >= 0.55) R.wainscot(put(b, a, 0, BACK), c - a, q(7));
    };
  let land = null;
  if (open) {
    wall(from, -s * SIDE);
    // a balustrade, and past it the country
    const X = from + s * 0.22;
    R.column(b, X, BACK - 0.1, HIGH, 0.2);
    const n = 9,
      L = SIDE - abs(X);
    for (let i = 0; i < n; i++) {
      const x = X + s * (0.42 + (i * (L - 0.4)) / n);
      b.round([x, 0.16, BACK], [x, 0.42, BACK], 0.045, 0.075, { mat: DAUB, course: 2, ...no }, 9);
      b.round([x, 0.42, BACK], [x, 0.84, BACK], 0.075, 0.04, { mat: DAUB, course: 2, ...no }, 9);
    }
    for (const [y, h, d] of [[0, 0.16, 0.34], [0.84, 0.12, 0.36]]) b.block(X + (s * L) / 2, y, BACK, L, h, d, { mat: DAUB, course: 2, ...no, seed: q(8) }); // prettier-ignore
    land = view(q, sand);
    land.position.set(s * 6, 3.4, 13);
  } else {
    wall(-SIDE, SIDE);
    if (rich > 0.5) for (const e of [-1, 1]) R.column(b, e * 1.75, BACK - 0.2, HIGH, 0.19); // prettier-ignore
  }
  // ---------------------------------------------------------------- velvet: from the upper corner on the side away from the light, across and down
  const H = kind === 'half' ? 2.15 : group ? 2.55 : 2.65,
    m = rag(two), // plain, for it is the chair that has the figure in it,
    far = kind === 'half' ? 1.15 : group ? 2.15 : 1.5;
  R.drape(b, { x0: -s * (far + 0.75), x1: -s * (far - 0.95), y1: H, H: H - 0.02, z: BACK - 0.45, k: q(10), m, to: -s, tie: 0.4, deep: 0.085, folds: 7, rows: 15, fringe: rich > 0.6 }); // prettier-ignore
  R.swag(b, [-s * (far + 0.5), H + 0.05], [from + s * (open ? 0.2 : 0.5), H + 0.1], { sag: 0.55, H: 0.62, z: BACK - 0.5, k: q(11), m, deep: 0.16 }); // prettier-ignore
  // ---------------------------------------------------------------- what lies on the table
  const things = (t, y, l) => {
    for (const [i, what] of l.entries()) {
      const x = l.length > 1 ? (i / (l.length - 1) - 0.5) * 0.62 : 0,
        S = put(t, x, y, 0.06 * (i % 2 ? 1 : -1), 0.3 * (q(20 + i) - 0.5));
      if (what === 'crown') R.crownOn(S, q(21), dye);
      if (what === 'heavens') R.heavens(S, q(22), 1.05);
      if (what === 'flowers') R.flowerVase(S, q(23), 0.95);
      if (what === 'candle') candle(S, q(24));
      if (what === 'books')
        for (let j = 0; j < 3; j++) {
          const [w, d] = [0.24 - 0.02 * j, 0.31 - 0.03 * j],
            turn = 0.5 * (q(25 + j) - 0.5);
          S.block(0, 0.056 * j, 0, w, 0.055, d, { ...rag([13, 2, 8][j]), yaw: turn });
          S.block(0.006, 0.056 * j + 0.008, -0.004, w, 0.039, d, { mat: DAUB, course: 2, ...no, yaw: turn });
        }
      if (what === 'letter') {
        S.block(0, 0, 0, 0.2, 0.004, 0.28, { mat: DAUB, course: 2, ...no, yaw: 0.5 });
        S.block(0.05, 0.004, -0.06, 0.035, 0.008, 0.035, rag(3));
      }
      if (what === 'helmet') {
        S.loft([[0, 0.1, 0.12], [0.1, 0.105, 0.125], [0.18, 0.085, 0.1], [0.23, 0.02, 0.03]].map(([v, a, c]) => Array.from({ length: 12 }, (_, i) => [a * cos((i / 12) * 2 * PI), v, c * sin((i / 12) * 2 * PI)])), R.GILT); // prettier-ignore
        for (let j = 0; j < 5; j++) S.block(0.02 * j - 0.04, 0.2, 0.03 * j, 0.045, 0.14, 0.05, { ...rag(dye), roll: 0.3 * (j - 2) }); // prettier-ignore
      }
    }
  };
  const like = { books: ['books', 'letter'], stars: ['heavens', 'books'], arms: ['helmet', 'letter'], garden: ['flowers', 'letter'] }[keen], // prettier-ignore
    has = crowned && !((o.fit?.[5] ?? 0) & 1) ? ['crown', like[0]] : like,
    carpet = (x, z, w, d, yaw = 0) => R.carpet(put(b, x, 0, z, yaw), q(30), w, d, [dye, two, 0]);
  let at, look, fov;
  const chair = (x, z, yaw, tall) => {
      R.stateChair(put(b, x, 0, z, yaw), q(31), { dye: rich > 0.4 ? dye : 9, tall });
    },
    sat = { seat: R.SEATED, high: 0.78 };
  if (kind === 'seated') {
    const turn = s * (0.22 + 0.3 * q(32));
    chair(0, 0.35, turn, 1.62);
    add(o, 0, 0.35, turn, q(33) < 0.55 ? 'posing-reigns' : q(33) < 0.8 ? 'posing-leans' : 'posing-lap', sat);
    carpet(0, -0.1, 3.4, 2.2);
    const t = put(b, -s * 1.12, 0, 0.45, 0.1 * s);
    things(t, R.clothTable(t, q(34), { L: 0.95, D: 0.7, dye: two }), has);
    if (rich > 0.7 && q(35) < 0.6) stool(b, s * 0.05, -0.62, dye);
    at = [s * 0.12, 1.32, -4.6];
    look = [-s * 0.12, 1.06, 0.3];
    fov = 28.5;
  } else if (kind === 'standing') {
    const turn = s * (0.12 + 0.3 * q(32));
    // the table on their left hand, wherever the light is
    const t = put(b, -0.7, 0, 0.32, 0.08);
    things(t, R.clothTable(t, q(34), { L: 0.85, D: 0.68, dye: two }), has);
    add(o, 0, 0.1, turn * 0.5, 'posing-proud');
    chair(1.1, 0.95, 0.5, 1.5);
    carpet(0, -0.1, 3.2, 2);
    at = [s * 0.1, 1.2, -4.9];
    look = [-0.08, 1.0, 0.2];
    fov = 26.5;
  } else if (kind === 'half') {
    const turn = s * (0.3 + 0.25 * q(32));
    chair(0, 0.35, turn, 1.45);
    add(o, 0, 0.35, turn, 'posing-lap', sat);
    const t = put(b, -s * 0.62, 0, -0.28);
    things(t, R.clothTable(t, q(34), { L: 1.0, D: 0.6, dye: two }), has);
    at = [s * 0.1, 1.36, -2.9];
    look = [-s * 0.06, 1.12, 0.3];
    fov = 25;
  } else {
    // one sits, the other stands with a hand on the chair; the children where they would stay
    const e = q(36) < 0.5 ? -1 : 1,
      X = mate ? e * 0.38 : 0;
    chair(X, 0.35, -e * 0.12, 1.6);
    add(o, X, 0.35, -e * 0.12, q(33) < 0.5 ? 'posing-reigns' : 'posing-leans', sat);
    if (mate) add(mate, X - e * 0.8, 0.5, e * 0.16, e > 0 ? 'posing-beside-' : 'posing-beside');
    for (const [i, p] of kids.slice(0, 2).entries())
      add(p, i ? X - e * 0.32 : mate ? X + e * 0.72 : e * 0.75, i ? -0.1 : 0, (i ? -e : e) * 0.2, i ? 'posing-folded' : e > 0 ? 'posing-beside' : 'posing-beside-'); // prettier-ignore
    carpet(0, -0.2, 4.2, 2.4);
    if (kids.length < 2) {
      const t = put(b, X + e * 1.45, 0, 0.6, 0.1);
      things(t, R.clothTable(t, q(34), { L: 0.9, D: 0.68, dye: two }), has);
    }
    at = [0, 1.32, -5.6];
    look = [mate ? -e * 0.05 : 0, 1.06, 0.3];
    fov = 25.5;
  }
  return {
    b,
    extra: land ? [land] : [],
    folk,
    at,
    look,
    fov,
    a,
    close: 1.4,
    ambient: [0.05, 0.047, 0.05],
    // one tall window high up beside whoever paints; a little comes back off the other wall
    lamps: [{ at: [s * 2.5, 3.1, -2.5], c: [10, 9, 7.4], r: 1.45 }, { at: [-s * 2.6, 1.8, -2.6], c: [0.6, 0.62, 0.75], r: 2 }, { at: [s * 3, 2.4, 2.6], c: [0.5, 0.5, 0.55], r: 1.6 }], // prettier-ignore
  };
}
// Something under their feet.
function stool(b, x, z, dye) {
  const o = put(b, x, 0, z);
  for (const u of [-1, 1]) for (const v of [-1, 1]) o.round([u * 0.17, 0, v * 0.11], [u * 0.16, 0.09, v * 0.1], 0.03, 0.022, R.GILT, 7); // prettier-ignore
  o.block(0, 0.09, 0, 0.44, 0.03, 0.32, R.GILT);
  o.block(0, 0.12, 0, 0.42, 0.06, 0.3, { ...R.brocade(dye), tx: 0.9, tz: 0.88 });
}
// The country as they would like it to be: a wide evening, hills one behind the other, a river that catches the light, and what is theirs on the nearest hill.
let last = null;
function view(q, sand) {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 384 }),
    g = c.getContext('2d'),
    sky = g.createLinearGradient(0, 0, 0, 230),
    h = i => q(100 + i);
  for (const [t, col] of [[0, '#4d6676'], [0.5, '#8b9a93'], [0.82, '#d2b98a'], [1, '#e8cf9c']]) sky.addColorStop(t, col); // prettier-ignore
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 384);
  for (let i = 0; i < 46; i++) {
    const x = 560 * h(i) - 20,
      y = 20 + 150 * h(i + 50),
      r = 16 + 40 * h(i + 100);
    g.fillStyle = `rgba(${i % 3 ? '232,214,180' : '96,104,108'},${0.05 + 0.13 * h(i + 150)})`;
    g.beginPath();
    g.ellipse(x, y, r * 1.8, r * 0.5, 0, 0, 7);
    g.fill();
  }
  const cols = sand ? ['#b8a588', '#b0885c', '#94683f', '#6d4a2c'] : ['#8d9c98', '#6c8074', '#4d6248', '#33422a']; // prettier-ignore
  cols.forEach((col, j) => {
    const y0 = 205 + 34 * j,
      top = x => y0 - 22 * sin(x / (92 - 13 * j) + 9 * h(200 + j)) - 9 * sin(x / 27 + 7 * h(210 + j));
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, 384);
    for (let x = 0; x <= 512; x += 8) g.lineTo(x, top(x));
    g.lineTo(512, 384);
    g.fill();
    if (j === 1) {
      const x = 130 + 250 * h(220),
        y = top(x) + 5;
      g.fillStyle = sand ? '#c9a878' : '#a9a28c';
      for (const [u, w, t] of [[-26, 12, 34], [-12, 26, 20], [14, 14, 42], [30, 9, 26]]) g.fillRect(x + u, y - t, w, t + 8); // prettier-ignore
      g.fillStyle = '#6a4a3c';
      for (const [u, w, t] of [[-28, 16, 34], [12, 18, 42]]) { g.beginPath(); g.moveTo(x + u, y - t); g.lineTo(x + u + w / 2, y - t - 16); g.lineTo(x + u + w, y - t); g.fill(); } // prettier-ignore
    }
    if (j === 2) {
      g.strokeStyle = 'rgba(236,216,172,.85)';
      for (let i = 0; i < 26; i++) { const t = i / 25; g.lineWidth = 2 + 9 * t; g.beginPath(); g.moveTo(250 + 90 * sin(3 * t + 5 * h(230)) * (0.3 + t), 262 + 60 * t); g.lineTo(256 + 90 * sin(3 * t + 0.13 + 5 * h(230)) * (0.33 + t), 265 + 60 * t); g.stroke(); } // prettier-ignore
    }
    if (j > 1)
      for (let i = 0; i < 40; i++) {
        const x = 512 * h(300 + i + 60 * j),
          r = (4 + 9 * h(340 + i)) * (j - 1);
        g.fillStyle = sand ? '#5d5a34' : ['#2c3b22', '#3f5130', '#55602f'][i % 3];
        g.beginPath();
        g.ellipse(x, top(x) - r * 0.6 + 26 * h(380 + i), r * (sand ? 0.6 : 1), r * 1.1, 0, 0, 7);
        g.fill();
      }
  });
  last?.geometry.dispose();
  last?.material.map.dispose();
  last?.material.dispose();
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  last = new THREE.Mesh(new THREE.PlaneGeometry(17, 12.75), new THREE.MeshBasicMaterial({ map, fog: false, side: THREE.DoubleSide })); // prettier-ignore
  last.frustumCulled = false;
  return last;
}

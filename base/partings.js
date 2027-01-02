// Where carts and people on foot part. A road is one way for both as long as both can take it. Where it goes up too steeply for a loaded cart, the carts have
// worn a longer way of their own beside it; and where it makes a great bend, whoever is on foot has worn a shorter one across.
//   partings(way, { height, cart, foot }) gives { loops, cuts }, each [{ from, to, way }]: from and to in metres along the road, where it leaves it and
//     comes back, and way the whole of it, beginning and ending on the road
//   height(x, z): the ground before there was a road. cart(x, z), foot(x, z): how much worse than open level ground a metre is for them, NEVER where
//     they can't or mustn't go. Each is asked right after height() of the same place
//   aside(list, m): { x, z } on whichever of those goes round there, or null. paces(list, m, far): how far along the road somebody is who was at m and
//     has walked `far` metres more, some of them on one of those (far below 0: the other way)
import { aslant, even, sway, thin, long, CART, STEEP } from './winding.js';

export const NEVER = 20;
const STEP = 6,
  TOO = 1.3 * CART, // from here on it is worth going round
  { hypot, abs, min, max, round } = Math,
  D = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
// What it takes to get along there, in metres of level ground.
function toil(l, height, steep) {
  const p = even(l, STEP),
    y = p.map(q => height(...q));
  let v = 0;
  for (let i = 1; i < p.length; i++) {
    const a = max(0, i - 2),
      b = min(p.length - 1, i + 1);
    v += D(p[i], p[i - 1]) * (1 + (abs(y[b] - y[a]) / (STEP * (b - a)) / steep) ** 2);
  }
  return v;
}
// Whether it goes anywhere they can't go. Its ends are on the road.
const barred = (l, height, hard) => even(l, 4).slice(3, -3).some(q => (height(...q), hard(...q)) >= NEVER); // prettier-ignore
// How far the furthest of its points is from a line.
const strays = (l, line) => max(...l.map(q => min(...line.map(p => D(p, q)))));

export function partings(way, { height, cart, foot }) {
  const all = long(way),
    loops = [],
    cuts = [];
  if (all < 90) return { loops, cuts };
  const p = even(way, STEP),
    by = all / (p.length - 1),
    last = p.length - 1,
    y = p.map(q => height(...q)),
    bad = p.map((_, i) => {
      const [a, b] = [max(0, i - 2), min(last, i + 2)];
      return abs(y[b] - y[a]) / (by * (b - a)) > TOO;
    });
  // ---- carts
  const AWAY = round(48 / by); // they see it coming, and leave the road before it
  for (let i = bad.indexOf(true); i >= 0; i = bad.indexOf(true, i)) {
    let to = i,
      n = 1;
    for (let k = i + 1; k <= last && k < to + 11; k++)
      if (bad[k]) {
        to = k;
        n++;
      }
    const from = max(0, loops.at(-1)?.k ?? 0, i - AWAY),
      end = min(last, to + AWAY);
    i = to + 1;
    if (n * by < 24) continue; // the bank of a brook: they push
    const line = p.slice(from, end + 1),
      climbs = y.slice(from, end + 1),
      room = min(125, 50 + 4 * (max(...climbs) - min(...climbs))), // the more there is to climb, the further afield
      round1 = aslant(line, { height, hard: cart, steep: CART, room, wide: 1.8, never: NEVER, step: 9 });
    if (
      !round1 ||
      barred(round1, height, cart) ||
      strays(round1, line) < 11 ||
      long(round1) > 3.5 * long(line)
    )
      continue;
    if (toil(round1, height, CART) > 0.9 * toil(line, height, CART)) continue;
    loops.push({ from: from * by, to: end * by, way: thin(round1), k: end });
  }
  // ---- feet
  const found = [];
  for (let a = 2; a < last - 10; a += 3)
    for (let b = a + round(80 / by); b < last - 1 && (b - a) * by < 520; b += 3) {
      const c = D(p[a], p[b]),
        m = (b - a) * by;
      if (c > 50 && m / c > 1.11) found.push({ a, b, v: (m - c) * (m / c - 1) });
    }
  let asked = 0;
  for (const { a, b } of found.sort((p, q) => q.v - p.v)) {
    const from = a * by,
      to = b * by;
    if (loops.some(l => from < l.to + 25 && to > l.from - 25)) continue;
    if (cuts.some(l => from < l.to + 160 && to > l.from - 160)) continue;
    const c = D(p[a], p[b]),
      n = round(c / STEP),
      line = Array.from({ length: n + 1 }, (_, k) => [0, 1].map(q => p[a][q] + ((p[b][q] - p[a][q]) * k) / n)); // prettier-ignore
    // what is plainly in the way need not be looked for a way round
    if (line.filter((q, k) => k % 2 && (height(...q), foot(...q)) >= NEVER).length > 2) continue;
    if (++asked > 9) break;
    let l = aslant(line, { height, hard: foot, steep: STEEP, room: 36, wide: 0.5, never: NEVER, step: 8 });
    if (!l) continue;
    l = thin(sway(l, 1, 2));
    if (barred(l, height, foot)) continue;
    if (long(l) > 0.91 * (to - from) || strays(p.slice(a, b + 1), l) < 9) continue;
    if (toil(l, height, STEEP) > 0.93 * toil(p.slice(a, b + 1), height, STEEP)) continue;
    cuts.push({ from, to, way: l });
  }
  return { loops: loops.map(({ k, ...l }) => l), cuts };
}

const along = l => (l.d ??= l.way.reduce((d, q, i) => (i && d.push(d[i - 1] + D(q, l.way[i - 1])), d), [0]));
const which = (list, m) => list?.find(l => m > l.from && m < l.to);
export function aside(list, m) {
  const l = which(list, m);
  if (!l) return null;
  const d = along(l),
    g = ((m - l.from) / (l.to - l.from)) * d.at(-1);
  let k = 1;
  while (k < d.length - 1 && d[k] < g) k++;
  const t = (g - d[k - 1]) / (d[k] - d[k - 1] || 1),
    [A, B] = [l.way[k - 1], l.way[k]];
  return { x: A[0] + (B[0] - A[0]) * t, z: A[1] + (B[1] - A[1]) * t };
}
export function paces(list, m, far) {
  const way = Math.sign(far);
  let left = abs(far);
  for (let n = 0; n < 40 && left > 1e-9; n++) {
    const l = which(list, m + way * 1e-6),
      end = l ? (way > 0 ? l.to : l.from) : way > 0 ? min(1e18, ...(list ?? []).map(q => q.from).filter(f => f > m)) : max(-1e18, ...(list ?? []).map(q => q.to).filter(f => f < m)), // prettier-ignore
      pace = l ? (l.to - l.from) / along(l).at(-1) : 1, // so much of the road for each metre they walk
      go = min(left, abs(end - m) / pace);
    m = go < left ? end : m + way * go * pace;
    left -= go;
  }
  return m;
}

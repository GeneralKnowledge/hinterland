// Nobody does anything twice in the same way. A recorded clip (moves.js) goes through here before it is seen: how large the strokes are, when within a stroke
// they hurry, how they hold themselves, all a little different for everybody, and for each stroke from the one before. Where a blow lands and when stays.
import { hash } from './random.js';

const P = 15,
  // how much of it each part shows, in the order of PART in moves.js; the legs stay, so that the feet do
  SHOWS = [0, 0, 0, 0, 0, 1, 1, 1, 1, 0.6, 1, 0.8, 0.8, 0, 0],
  UPPER = [10, 9, 5, 6, 7, 8, 11, 12],
  means = new Map();
// Left becomes right.
export function turnOver(a) {
  a[0] = -a[0];
  for (let p = 3; p < 63; p += 4) {
    a[p + 1] = -a[p + 1];
    a[p + 2] = -a[p + 2];
  }
  for (const i of [1, 3, 5, 7, 11, 13])
    for (let p = 3 + i * 4, c = 0; c < 4; c++) [a[p + c], a[p + 4 + c]] = [a[p + 4 + c], a[p + c]];
  return a;
}
// Whoever falls or lies: arms, legs and head come to rest somewhere else each time. They turn along the ground, not into it. n: which time it is.
export function sprawl(moves, a, id, n = 0, much = 1) {
  const h = i => (hash(id * 7 + n, i, 5603) * 2 - 1) * much,
    [x, y, z, w] = [a[43], a[44], a[45], a[46]],
    l = x * x + y * y + z * z + w * w || 1,
    up = [(2 * (x * y - w * z)) / l, 1 - (2 * (x * x + z * z)) / l, (2 * (y * z + w * x)) / l],
    k = Math.max(0, Math.min(1, (0.75 - Math.abs(up[1])) / 0.4)),
    Y = [0, 1, 0];
  for (const s of [0, 1]) {
    moves.spin(a, [5 + s, 7 + s, 11 + s], Y, 0.45 * h(1 + s) * k);
    moves.spin(a, [7 + s, 11 + s], Y, 0.4 * h(3 + s) * k);
    moves.spin(a, [5 + s, 7 + s, 11 + s], [0, 0, 1], 0.22 * h(5 + s) * (1 - k));
    moves.spin(a, [5 + s, 7 + s, 11 + s], [1, 0, 0], 0.3 * h(7 + s) * (1 - k));
    moves.spin(a, [1 + s, 3 + s, 13 + s], Y, 0.22 * h(9 + s) * k);
    moves.spin(a, [3 + s, 13 + s], Y, 0.3 * h(11 + s) * k);
  }
  return moves.spin(a, [9], up, 0.45 * h(13));
}
// The pose in the middle of all there is of a clip.
function mean(moves, name) {
  let m = means.get(name);
  if (m) return m;
  const n = 12,
    a = new Float64Array(3 + P * 4);
  m = new Float64Array(3 + P * 4);
  for (let i = 0; i < n; i++) {
    moves.sample(name, (moves.long(name) * (i + 0.5)) / n, a);
    for (let p = 3; p < m.length; p += 4) {
      const s = m[p] * a[p] + m[p + 1] * a[p + 1] + m[p + 2] * a[p + 2] + m[p + 3] * a[p + 3] < 0 ? -1 : 1;
      for (let c = 0; c < 4; c++) m[p + c] += a[p + c] * s;
    }
  }
  for (let p = 3; p < m.length; p += 4) {
    const l = Math.hypot(m[p], m[p + 1], m[p + 2], m[p + 3]) || 1;
    for (let c = 0; c < 4; c++) m[p + c] /= l;
  }
  means.set(name, m);
  return m;
}
export class Vary {
  constructor(id) {
    this.id = id;
    const h = i => hash(id, i, 5601) - 0.5;
    this.own = [0.3 * h(1), 0.12 * h(2), 0.1 * h(3), 0.09 * h(4), 0.16 * h(5)]; // size, bent, leaning, turned, head
  }
  // What stroke n is like: how large, how it hurries, bent, leaning, turned.
  #stroke(n) {
    const h = i => hash(this.id * 7 + n, i, 5602) - 0.5;
    return [0.34 * h(1), 0.5 * h(2), 0.1 * h(3), 0.08 * h(4), 0.14 * h(5)];
  }
  // The clip `name` at t seconds, into out. lands: when in it a blow lands; n: which stroke this is, if it is not a clip that goes round.
  // manner: dials as in takes.js: somebody old or sad does everything like that.
  pose(moves, name, t, out, { lands, n, manner } = {}) {
    const long = moves.long(name),
      once = n !== undefined,
      u = once ? 0 : t / long - Math.floor(t / long),
      i = once ? n : Math.floor(t / long),
      A = this.#stroke(i),
      B = once ? A : this.#stroke(i + 1),
      k = once ? 0 : Math.max(0, u - 0.7) / 0.3,
      w = k * k * (3 - 2 * k),
      of = c => A[c] + (B[c] - A[c]) * w,
      less = lands ? 0.45 : 1; // where a blow goes is settled elsewhere (solid.js)
    if (lands) {
      if (t < lands) t = lands * Math.max(0, t / lands) ** (1 + of(1) * 0.8);
    } else t += long * 0.045 * of(1) * (1 - Math.cos(6.2832 * u));
    moves.sample(name, t, out);
    const m = mean(moves, name),
      size = less * (this.own[0] + of(0));
    for (let p = 0; p < P; p++) {
      const r = size * SHOWS[p];
      if (!r) continue;
      const o = 3 + p * 4,
        s =
          out[o] * m[o] + out[o + 1] * m[o + 1] + out[o + 2] * m[o + 2] + out[o + 3] * m[o + 3] < 0 ? -1 : 1;
      let l = 0;
      for (let c = 0; c < 4; c++) l += (out[o + c] += (out[o + c] - s * m[o + c]) * r) ** 2;
      l = 1 / Math.sqrt(l);
      for (let c = 0; c < 4; c++) out[o + c] *= l;
    }
    moves.turn(out, UPPER, -less * (this.own[1] + of(2)));
    moves.spin(out, UPPER, [0, 0, 1], less * (this.own[2] + of(3)));
    moves.spin(out, UPPER, [0, 1, 0], less * (this.own[3] + of(4)));
    moves.turn(out, [9], this.own[4]);
    return bears(moves, out, manner);
  }
}
// How somebody old, sad or proud holds themselves, whatever they do. manner: dials as in takes.js.
export function bears(moves, a, { old = 0, sad = 0, tired = 0, proud = 0, drunk = 0, belly = 0 } = {}) {
  const bent = 0.32 * old + 0.13 * sad + 0.1 * tired - 0.07 * proud + 0.08 * drunk + 0.3 * belly;
  if (Math.abs(bent) < 0.005) return a;
  moves.turn(a, UPPER, -bent);
  // the head is lifted again, except by those who are sad
  moves.turn(a, [9], 0.7 * bent - 0.2 * sad);
  return a;
}

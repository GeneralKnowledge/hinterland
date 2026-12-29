// The same movement in as many versions as there are people. base/takes-data.js holds what hundreds of recordings of, say, walking have in common: the middle
// of them all as a few key poses, how it changes with the pace, the ways in which people differ, and dials (old, drunk, limping, proud ...).
// Out of that everybody gets a walk of their own from their number, and it changes with what happens to them. tools/takes.mjs makes the data.
//
//   const own = new Own('walk', id);                    // always the same for that number
//   own.set({ old: 0.7, limp: -0.5 }, dt);              // how much of each dial; it goes over to that by itself. limp, hop, belly ...: below 0 the left side
//   own.pose(moves.a, u, v);                            // the pose at u, 0 to 1 round, at v metres a second
//   u += (v * dt) / own.far(v);                         // so the feet stay where they are put
//
// What has no round (standing about, talking, weeping) is a handful of pieces of recordings, and people go from one to another in an order of their own:
//   const s = new Spell('talks', id); s.pose(moves.a, dt);
import { KINDS, KEYS } from './takes-data.js';
import { hash } from './random.js';

const P = 15,
  W = 3 + P * 3,
  SWAP = [0, 2, 1, 4, 3, 6, 5, 8, 7, 9, 10, 12, 11, 14, 13];
const HEAD = j => j > 29 && j < 33;
let data;
const rows = new Map();
// kind: with a - behind it, it is the same with left and right changed over.
// The rows of a kind of movement: the middle, what a metre a second more does, the ways, the dials; each T keys, and then how long and how far.
function open(kind) {
  if (rows.has(kind)) return rows.get(kind);
  if (!data) {
    const s = atob(KEYS),
      b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    data = new Int16Array(b.buffer);
  }
  const other = kind.endsWith('-'),
    K = KINDS[other ? kind.slice(0, -1) : kind],
    n = K.T * W + 2,
    row = i => {
      const r = Float32Array.from(data.subarray(K.at + i * n, K.at + (i + 1) * n), x => x * K.by);
      return other ? mirror(r, K) : r;
    },
    all = K.pieces
      ? { ...K, n, row }
      : { ...K, n, names: K.dials, middle: row(0), quicker: row(1), ways: Array.from({ length: K.m }, (_, i) => row(2 + i)), dials: {}, others: {} }; // prettier-ignore
  if (!K.pieces)
    K.dials.forEach((d, i) => {
      all.dials[d] = row(2 + K.m + i);
      all.others[d] = mirror(all.dials[d], K);
    });
  rows.set(kind, all);
  return all;
}
export const has = kind => kind in KINDS;
export const dialsOf = kind => KINDS[kind].dials;
// Left and right changed over; in what goes round, half a round later.
function mirror(c, { T, round }) {
  const o = Float32Array.from(c);
  for (let k = 0; k < T; k++) {
    const s = ((k + (round ? T / 2 : 0)) % T) * W,
      d = k * W;
    o[d] = -c[s];
    o[d + 1] = c[s + 1];
    o[d + 2] = c[s + 2];
    for (let p = 0; p < P; p++) {
      const a = s + 3 + SWAP[p] * 3,
        b = d + 3 + p * 3;
      o[b] = c[a];
      o[b + 1] = -c[a + 1];
      o[b + 2] = -c[a + 2];
    }
  }
  return o;
}
// The recordings, put on our body, walk with their knees bent all the time, by so many degrees at each key while the left leg goes round (it carries for the
// first eleven). Whoever is well is straightened by that much, thigh and shin alike, so the foot stays under the same place; the old, tired or hurt less.
const BENT = [17, 15, 14, 14, 15, 16, 15, 11, 6, 2, 0, 0, 0, 0, 1, 4, 8, 11, 13, 14],
  // and over the ground the sole of the leg that comes forward has to be so many metres, or it would brush along now that it is longer
  CLEAR = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.02, 0.022, 0.022, 0.022, 0.018, 0.01],
  STAYS = ['old', 'tired', 'limp', 'hop', 'belly', 'sneak'];
function straighten(keys, T, k) {
  for (let i = 0; i < T; i++)
    for (const s of [0, 1]) {
      const thigh = i * W + 6 + s * 3,
        shin = thigh + 6,
        knee = keys[thigh] - keys[shin],
        at = (i + (s ? T / 2 : 0)) % T,
        by = (BENT[at] / 57.3) * k,
        // never quite straight, and never over to the other side
        to = 0.05 + 0.06 * Math.log1p(Math.exp((knee - by - 0.05) / 0.06)),
        off = Math.max(0, knee - to);
      keys[thigh] -= off * 0.46;
      keys[shin] += off * 0.54;
    }
}
// A number from the middle of a bell, never far out: most are ordinary, few are odd, nobody is broken.
const bell = (id, i) => {
  const x = hash(id, i, 5501) + hash(id, i, 5502) + hash(id, i, 5503) - 1.5;
  return x * 2 * 0.95;
};

// Where the heel and the toes of a foot are in a key: x, y, z of each into out.
function foot(keys, o, s, out, at) {
  let x = keys[o],
    y = 0.95 + keys[o + 1],
    z = keys[o + 2];
  const go = (part, a, b, c) => {
    const p = o + 3 + part * 3,
      X = keys[p],
      Y = keys[p + 1],
      Z = keys[p + 2],
      l = Math.sqrt(X * X + Y * Y + Z * Z) || 1e-9,
      S = Math.sin(l) / l,
      C = (1 - Math.cos(l)) / (l * l),
      cx = Y * c - Z * b,
      cy = Z * a - X * c,
      cz = X * b - Y * a;
    return [
      a + S * cx + C * (Y * cz - Z * cy),
      b + S * cy + C * (Z * cx - X * cz),
      c + S * cz + C * (X * cy - Y * cx),
    ];
  };
  for (const v of [go(0, s ? 0.09 : -0.09, -0.02, 0), go(1 + s, 0, -0.46, 0), go(3 + s, 0, -0.385, 0)]) {
    x += v[0];
    y += v[1];
    z += v[2];
  }
  const heel = go(13 + s, 0, -0.085, 0.065),
    toes = go(13 + s, 0, -0.085, -0.13);
  out[at] = x + heel[0];
  out[at + 1] = y + heel[1];
  out[at + 2] = z + heel[2];
  out[at + 3] = x + toes[0];
  out[at + 4] = y + toes[1];
  out[at + 5] = z + toes[2];
}
export class Own {
  // spread: how far apart people are, 1 as in the recordings.
  constructor(kind, id, spread = 1) {
    const K = (this.K = open(kind));
    this.at = {};
    this.base = Float32Array.from(K.middle);
    K.ways.forEach((w, i) => {
      const k = bell(id, i) * spread;
      // where they look is less their own than how they go
      for (let j = 0; j < K.n; j++) this.base[j] += w[j] * k * (HEAD(j % W) ? 0.45 : 1);
    });
    this.mix = Float32Array.from(this.base);
    this.keys = new Float32Array(K.n);
    this.v = null;
  }
  // Goes over to so much of each dial, in about a second; without dt at once.
  set(dials = {}, dt = Infinity) {
    const { K, at } = this,
      e = 1 - Math.exp(-dt * 2.5);
    let off = false;
    for (const d of K.names) {
      const to = dials[d] ?? 0,
        was = at[d] ?? 0;
      if (was === to) continue;
      at[d] = Math.abs(to - was) < 0.02 ? to : was + (to - was) * e;
      off = true;
    }
    if (!off) return this;
    const { mix } = this;
    mix.set(this.base);
    // somebody who is several things at once is not all of them in full
    let sum = 0;
    for (const d in at) sum += Math.abs(at[d]);
    const less = sum > 1.2 ? 1.2 / sum : 1;
    for (const d in at) {
      const k = at[d] * less,
        a = Math.abs(k),
        r = k > 0 ? K.dials[d] : K.others[d];
      if (k) for (let j = 0; j < K.n; j++) mix[j] += r[j] * a;
    }
    this.v = null;
    return this;
  }
  // The keys for a pace. In steps, whichever foot carries is then on the ground and stays where it is: the hips give way for it, a finger's breadth or two.
  #ready(v) {
    const { K, mix, keys } = this,
      { T, quicker, n } = K,
      dv = K.steps ? Math.max(-0.75, Math.min(v - K.pace, K.pace * 1.1)) : 0;
    this.v = v;
    for (let j = 0; j < n; j++) keys[j] = mix[j] + dv * quicker[j];
    if (!K.steps) return;
    const walk = K === rows.get('walk') || K === rows.get('walk-');
    if (walk) {
      let ill = 0;
      for (const d of STAYS) ill = Math.max(ill, Math.abs(this.at[d] ?? 0));
      straighten(keys, T, 1 - 0.7 * Math.min(1, ill));
    }
    const run = K.steps === 2,
      feet = (this.feet ??= new Float64Array(T * 12)); // for each key: left heel, left toes, right heel, right toes
    let low = 1e9;
    for (let k = 0; k < T; k++) {
      const a = k * 12;
      for (const s of [0, 1]) foot(keys, k * W, s, feet, a + s * 6);
      if (walk)
        for (const s of [0, 1]) {
          const i = a + s * 6,
            j = a + 6 - s * 6,
            low =
              Math.min(feet[j + 1], feet[j + 4]) +
              CLEAR[(k + (s ? T / 2 : 0)) % T] -
              Math.min(feet[i + 1], feet[i + 4]),
            up = Math.min(0.12, low / 0.3);
          if (!CLEAR[(k + (s ? T / 2 : 0)) % T] || low <= 0) continue;
          for (const part of [1 + s, 3 + s]) keys[k * W + 3 + part * 3] += up;
          foot(keys, k * W, s, feet, i);
        }
      for (let i = 1; i < 12; i += 3) low = Math.min(low, feet[k * 12 + i]);
    }
    const go = new Float64Array(T * 4); // for each key: how the ground goes by, aside and back, how much is carried, and the lowest point
    let sum = 0,
      part = 0,
      aside = 0;
    for (let k = 0; k < T; k++) {
      const a = k * 12,
        b = ((k + 1) % T) * 12;
      let x = 0,
        z = 0,
        w = 0,
        floor = 1e9;
      for (let i = 0; i < 12; i += 3) floor = Math.min(floor, feet[a + i + 1]);
      if (run) floor = low;
      for (let i = 0; i < 12; i += 3) {
        // what carries is on the ground now and next, and of that it is what goes back the fastest under them
        const h = Math.max(feet[a + i + 1], feet[b + i + 1]) - floor,
          back = feet[b + i + 2] - feet[a + i + 2],
          q = Math.exp(-((h / 0.045) ** 2) + back * 90) + 1e-12;
        x += q * (feet[b + i] - feet[a + i]);
        z += q * back;
        w += q;
      }
      go[k * 4] = x / w;
      go[k * 4 + 1] = z / w;
      const on = run
        ? Math.exp(-(((Math.min(feet[a + 1], feet[a + 4], feet[a + 7], feet[a + 10]) - low) / 0.03) ** 2))
        : 1;
      sum += on * (z / w);
      aside += on * (x / w);
      part += on;
      go[k * 4 + 2] = on;
      go[k * 4 + 3] = floor;
    }
    const far = sum / part;
    keys[n - 1] = Math.max(0.3, far * T);
    aside /= part;
    let x = 0,
      z = 0,
      mx = 0,
      mz = 0;
    for (let k = 0; k < T; k++) {
      const o = k * W,
        on = go[k * 4 + 2];
      keys[o] += x;
      keys[o + 1] -= go[k * 4 + 3];
      keys[o + 2] += z;
      mx += x / T;
      mz += z / T;
      x += on * (aside - go[k * 4]);
      z += on * (far - go[k * 4 + 1]);
    }
    for (let k = 0; k < T; k++) {
      keys[k * W] -= mx;
      keys[k * W + 2] -= mz;
    }
  }
  // How far once round goes, in metres. v: metres a second.
  far(v = this.K.pace) {
    if (this.v === null || Math.abs(v - this.v) > 0.04) this.#ready(v);
    return this.keys[this.K.n - 1];
  }
  // How long it takes once through, in seconds.
  long() {
    return Math.max(0.3, this.mix[this.K.n - 2]);
  }
  // The pose at u, 0 to 1, into out: as Moves.sample() leaves it. range: how large their movements are, 1 as recorded.
  pose(out, u, v = this.K.pace) {
    const { K, keys } = this,
      { T, round } = K;
    let f, i;
    if (this.v === null || (K.steps && Math.abs(v - this.v) > 0.04)) this.#ready(v);
    if (round) {
      f = (u - Math.floor(u)) * T;
      i = Math.floor(f) % T;
    } else {
      f = Math.max(0, Math.min(1, u)) * (T - 1);
      i = Math.min(T - 2, Math.floor(f));
    }
    const k = f - Math.floor(f) || (f >= T - 1 && !round ? 1 : 0),
      k2 = k * k,
      k3 = k2 * k,
      a = (2 * k2 - k3 - k) / 2,
      b = (3 * k3 - 5 * k2 + 2) / 2,
      c = (4 * k2 - 3 * k3 + k) / 2,
      d = (k3 - k2) / 2,
      at = round ? j => ((j + T) % T) * W : j => Math.max(0, Math.min(T - 1, j)) * W,
      A = at(i - 1),
      B = at(i),
      C = at(i + 1),
      D = at(i + 2),
      get = j => a * keys[A + j] + b * keys[B + j] + c * keys[C + j] + d * keys[D + j];
    for (let j = 0; j < 3; j++) out[j] = get(j);
    for (let p = 0; p < P; p++) {
      const x = get(3 + p * 3),
        y = get(4 + p * 3),
        z = get(5 + p * 3),
        l = Math.sqrt(x * x + y * y + z * z),
        s = l < 1e-6 ? 0.5 : Math.sin(l / 2) / l,
        o = 3 + p * 4;
      out[o] = x * s;
      out[o + 1] = y * s;
      out[o + 2] = z * s;
      out[o + 3] = Math.cos(l / 2);
    }
    return out;
  }
}

// The key between those of a row at f, into out.
function between(row, f, T, out) {
  const i = Math.max(0, Math.min(T - 2, Math.floor(f))),
    k = Math.max(0, Math.min(1, f - i)),
    k2 = k * k,
    k3 = k2 * k,
    a = (2 * k2 - k3 - k) / 2,
    b = (3 * k3 - 5 * k2 + 2) / 2,
    c = (4 * k2 - 3 * k3 + k) / 2,
    d = (k3 - k2) / 2,
    A = Math.max(0, i - 1) * W,
    B = i * W,
    C = B + W,
    D = Math.min(T - 1, i + 2) * W;
  for (let j = 0; j < W; j++) out[j] = a * row[A + j] + b * row[B + j] + c * row[C + j] + d * row[D + j];
  return out;
}
// The same pieces for those far off, who are posed from a table: there and back again in a few seconds, so that it can go round. u: 0 to 1.
export function piece(kind, i, u, out) {
  const all = piecesOf(kind),
    k = new Float32Array(W),
    s = new Float64Array(12);
  between(
    all[i % all.length],
    (0.15 + 0.35 * (1 - Math.cos(2 * Math.PI * u))) * (open(kind).T - 1),
    open(kind).T,
    k,
  );
  foot(k, 0, 0, s, 0);
  foot(k, 0, 1, s, 6);
  k[1] -= Math.min(s[1], s[4], s[7], s[10]);
  turns(k, out);
  return out;
}
const flat = new Map(), // the pieces, and each with left and right changed over
  piecesOf = kind => {
    if (!flat.has(kind)) {
      const K = open(kind),
        rows = Array.from({ length: K.m }, (_, i) => K.row(i));
      flat.set(kind, [...rows, ...rows.map(r => mirror(r, K))]);
    }
    return flat.get(kind);
  },
  key = new Float32Array(W),
  old = new Float32Array(W),
  soles = new Float64Array(12),
  LEFT = new Set([1, 3, 13]),
  RIGHT = new Set([2, 4, 14]),
  ease = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k)),
  CHANGE = 0.9; // seconds from one piece to the next: first one foot is put somewhere else, then the other
export class Spell {
  constructor(kind, id) {
    this.kind = kind;
    this.K = open(kind);
    this.id = id;
    this.n = 0;
    this.#next();
    this.at = this.long * 0.8 * hash(id, 3, 5511);
    this.was = null;
  }
  #next() {
    const { K, id } = this,
      h = i => hash(id, this.n, 5520 + i),
      all = piecesOf(this.kind);
    this.was = this.row && { row: this.row, at: this.at, rate: this.rate, large: this.large };
    let i = Math.floor(h(0) * all.length);
    if (all[i] === this.row) i = (i + 1) % all.length;
    this.row = all[i];
    this.rate = 0.82 + 0.36 * h(1);
    this.large = 0.8 + 0.45 * h(2);
    this.at = K.long * 0.35 * h(3);
    this.long = this.at + (K.long - this.at) * (0.6 + 0.4 * h(4)) - CHANGE * this.rate;
    this.since = 0;
    this.n++;
  }
  // The pose after another dt seconds, into out: as Moves.sample() leaves it.
  pose(out, dt) {
    const { K } = this,
      { T, long } = K;
    this.at += dt * this.rate;
    this.since += dt;
    if (this.was) this.was.at = Math.min(long, this.was.at + dt * this.was.rate);
    if (this.at > this.long && this.since > CHANGE) this.#next();
    between(this.row, (this.at / long) * (T - 1), T, key);
    const k = this.was ? this.since / CHANGE : 1;
    if (k >= 1) this.was = null;
    else {
      between(this.was.row, (this.was.at / long) * (T - 1), T, old);
      const all = ease(k),
        l = ease(k * 2),
        r = ease(k * 2 - 1);
      for (let j = 0; j < 3; j++) key[j] = old[j] + (key[j] - old[j]) * all;
      for (let p = 0; p < P; p++) {
        const w = LEFT.has(p) ? l : RIGHT.has(p) ? r : all;
        for (let j = 3 + p * 3; j < 6 + p * 3; j++) key[j] = old[j] + (key[j] - old[j]) * w;
      }
      // the foot that goes is lifted
      for (const s of [0, 1]) {
        const up = Math.sin(Math.PI * Math.max(0, Math.min(1, k * 2 - s)));
        key[3 + (1 + s) * 3] += 0.22 * up;
        key[3 + (3 + s) * 3] -= 0.3 * up;
      }
    }
    foot(key, 0, 0, soles, 0);
    foot(key, 0, 1, soles, 6);
    key[1] -= Math.min(soles[1], soles[4], soles[7], soles[10]);
    turns(key, out);
    return out;
  }
}
// A key, which has a turn for each part as axis times angle, as Moves.sample() leaves a pose.
function turns(key, out) {
  for (let j = 0; j < 3; j++) out[j] = key[j];
  for (let p = 0; p < P; p++) {
    const x = key[3 + p * 3],
      y = key[4 + p * 3],
      z = key[5 + p * 3],
      l = Math.sqrt(x * x + y * y + z * z),
      s = l < 1e-6 ? 0.5 : Math.sin(l / 2) / l,
      o = 3 + p * 4;
    out[o] = x * s;
    out[o + 1] = y * s;
    out[o + 2] = z * s;
    out[o + 3] = Math.cos(l / 2);
  }
}
// Which kind of these somebody is at who is in the clip `name` and was asked to do `act` (which may be one of the kinds itself), if any.
export const spellOf = (name, act) =>
  name.startsWith('idle') && KINDS[act]?.pieces ? act : { 'idle-a': 'stands', 'idle-subtle': 'stands', 'idle-listening': 'stands', 'idle-talking': 'talks', 'sitting-idle': 'sits', 'sitting-talking': 'talks' }[name]; // prettier-ignore

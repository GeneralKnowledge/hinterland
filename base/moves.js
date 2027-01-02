// How a body moves: recorded clips (base/moves-data.js, in the public domain), mixed into one another and handed over as where each part of a
// figure is. A game that wants its people to use them says `stage.moves = new Moves()` before it makes them; without it they are posed as before.
import { Gait } from './gaits.js';
import { WORK as FIELD } from './fieldwork.js';
import * as THREE from 'base/vendor/three.module.min.js';
import { CLIPS, FRAMES } from './moves-data.js';
import { hash } from './random.js';
import { stepping } from './stride.js';
import { fours, strideOf } from './fours.js';
import { Player, Knees, highstep, spun } from './acting.js';
import { ACTS } from './acts.js';
import { SHED } from './shed.js';
import { MEDLEYS } from './medleys.js';
import { strike, parries, own, TAKES } from './swing.js';
import { tugs } from './tugs.js';
import { Own, Spell, spellOf, piece, has } from './takes.js';
import { Vary, bears, sprawl, turnOver } from './vary.js';
import { dials, hold, hops, frail, lacks } from './frail.js';
import { drags, carries, grip, ducks } from './heaves.js';
import { climbs, hefts } from './rungs.js';
import { BOARDS, clears } from './boards.js';
import { Shielded, holds as both } from './shielded.js';

// The parts, in the order they are stored in. Our bodies face -z, stand on y = 0 and are 1.8 m tall, with their arms hanging.
export const PART = {
    hips: 0,
    thighL: 1,
    thighR: 2,
    shinL: 3,
    shinR: 4,
    armL: 5,
    armR: 6,
    foreL: 7,
    foreR: 8,
    head: 9,
    chest: 10,
    handL: 11,
    handR: 12,
    footL: 13,
    footR: 14,
    grip: 15,
  },
  PARTS = 16;
const N = 15,
  WIDE = 3 + N * 4;
// Where each part turns about, at rest, and which part carries it.
export const JOINT = [
    [0, 0.95, 0],
    [-0.09, 0.93, 0],
    [0.09, 0.93, 0],
    [-0.09, 0.47, 0],
    [0.09, 0.47, 0],
    [-0.185, 1.42, 0],
    [0.185, 1.42, 0],
    [-0.222, 1.13, 0],
    [0.222, 1.13, 0],
    [0, 1.5, 0.01],
    [0, 1.1, 0],
    [-0.23, 0.89, 0],
    [0.23, 0.89, 0],
    [-0.09, 0.085, 0],
    [0.09, 0.085, 0],
  ],
  FROM = [-1, 0, 0, 1, 2, 10, 10, 5, 6, 10, 0, 7, 8, 3, 4],
  ORDER = [0, 10, 1, 2, 3, 4, 13, 14, 5, 6, 7, 8, 11, 12, 9],
  OFF = JOINT.map((j, i) => (FROM[i] < 0 ? j : j.map((x, k) => x - JOINT[FROM[i]][k])));
const LOOPS =
  /^(idle-(a|subtle|fold|talking|listening|lantern|torch|sword)|one-hand|polearm|walk|jog|sprint|sitting|sit-|fixing|hammering|mining|shovel|chop|farm|pray|clapping|drumming|guitar|dance|singing|push|sleeping|fighting|jump-air|angry)/;
// When a blow lands, in seconds from its start.
export const LANDS = {
  'sword-regular-a': 0.27,
  'sword-regular-b': 0.29,
  'sword-regular-c': 0.65,
  'sword-attack': 0.56,
  'spear-thrust': 0.54,
  'two-handed-horizontal-swing': 0.58,
  'two-handed-overhead-slam': 0.7,
  'punch-cross': 0.27,
  'punch-jab': 0.22,
  'melee-hook': 0.27,
  'kick-front': 0.37,
  'chop-tree': 0.15,
};
const FAR_WAYS = {
  walk: ['walk', 1.2],
  'walk-relaxed': ['walk', 1.1, { tired: 0.3 }],
  'walk-female': ['walk', 1.1],
  'walk-formal': ['walk', 1.2, { march: 0.75 }],
  'walk-injured': ['walk', 0.7, { limp: 0.8 }],
  jog: ['run', 2.8],
  sprint: ['run', 4],
};
const LEFT = [PART.armL, PART.foreL, PART.handL],
  RIGHT = [PART.armR, PART.foreR, PART.handR],
  TRUNK = [PART.belly, PART.chest].filter(i => i !== undefined);

export class Moves {
  constructor() {
    const s = atob(FRAMES),
      b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    this.d = new Int16Array(b.buffer);
    stepping(this.d, CLIPS, WIDE);
    this.a = new Float64Array(WIDE);
    this.b = new Float64Array(WIDE);
    this.c = new Float64Array(WIDE);
    this.at = new Float64Array(PARTS * 3);
  }
  has(name) {
    return name in CLIPS;
  }
  long(name) {
    return CLIPS[name][2];
  }
  pace(name) {
    return CLIPS[name][3];
  }
  beat(name) {
    return CLIPS[name][4];
  }
  // The pose of a clip t seconds in, into out: how far the hips have moved, then a turn for every part.
  sample(name, t, out = this.a) {
    const [first, n, long] = CLIPS[name],
      d = this.d;
    let u = t / long;
    u = LOOPS.test(name) ? u - Math.floor(u) : Math.max(0, Math.min(1, u));
    const f = u * (n - 1),
      i = Math.min(n - 2, Math.floor(f)),
      k = f - i,
      p = (first + i) * WIDE,
      q = p + WIDE;
    for (let c = 0; c < 3; c++) out[c] = (d[p + c] + (d[q + c] - d[p + c]) * k) / 8192;
    for (let c = 3; c < WIDE; c++) out[c] = (d[p + c] + (d[q + c] - d[p + c]) * k) / 32767;
    return out;
  }
  // Moves pose a towards pose b by w. only: which parts, as a list of weights.
  mix(a, b, w, only) {
    if (!only) for (let c = 0; c < 3; c++) a[c] += (b[c] - a[c]) * w;
    else {
      const k = w * only[0];
      for (let c = 0; c < 3; c++) a[c] += (b[c] - a[c]) * k;
    }
    for (let i = 0; i < N; i++) {
      const p = 3 + i * 4,
        k = only ? w * only[i] : w;
      if (!k) continue;
      const s = a[p] * b[p] + a[p + 1] * b[p + 1] + a[p + 2] * b[p + 2] + a[p + 3] * b[p + 3] < 0 ? -k : k,
        r = 1 - k;
      for (let c = 0; c < 4; c++) a[p + c] = a[p + c] * r + b[p + c] * s;
    }
    return a;
  }
  // Longer or shorter steps than the clip has: the legs, and half as much the arms, swing k times as far.
  stretch(a, k) {
    for (const i of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const p = 3 + i * 4,
        q = i < 5 ? k : 1 + (k - 1) * 0.5,
        s = a[p + 3] < 0 ? -1 : 1;
      for (let c = 0; c < 3; c++) a[p + c] *= q;
      void s;
    }
    return a;
  }
  // Turns one part, or several, by an angle about x (nodding) or y (looking), as seen from the front of the body.
  turn(a, parts, angle, axis = 0) {
    const s = Math.sin(angle / 2),
      c = Math.cos(angle / 2),
      x = axis ? 0 : s,
      y = axis ? s : 0;
    for (const i of parts) {
      const p = 3 + i * 4,
        X = a[p],
        Y = a[p + 1],
        Z = a[p + 2],
        W = a[p + 3];
      a[p] = c * X + x * W + y * Z;
      a[p + 1] = c * Y + y * W - x * Z;
      a[p + 2] = c * Z + x * Y - y * X;
      a[p + 3] = c * W - x * X - y * Y;
    }
    return a;
  }
  // On all fours (fours.js). ph: where in the stride, 0..1; v: metres a second; how: { low: 0..1 crouched to spring, leap: 0..1 through a leap, or null }.
  fours(ph, v, how, out = this.a) {
    return fours(out, PART, JOINT[0][1], ph, v, how);
  }
  // Turns parts about any line [x, y, z] (one long), as seen from the front of the body.
  spin(a, parts, [ax, ay, az], angle) {
    const s = Math.sin(angle / 2),
      w = Math.cos(angle / 2),
      x = ax * s,
      y = ay * s,
      z = az * s;
    for (const i of parts) {
      const p = 3 + i * 4,
        X = a[p],
        Y = a[p + 1],
        Z = a[p + 2],
        W = a[p + 3];
      a[p] = w * X + x * W + y * Z - z * Y;
      a[p + 1] = w * Y + y * W + z * X - x * Z;
      a[p + 2] = w * Z + z * W + x * Y - y * X;
      a[p + 3] = w * W - x * X - y * Y - z * Z;
    }
    return a;
  }
  // Points a part somewhere, by weight w: what hangs down at rest goes along down, what lies towards x at rest turns as near to out as it can.
  // keep: an object that stays the same while something fades in or out. A part that has to go nearly half round could go either way, and without this it
  // changes its mind in the middle of it: the hand jumps.
  point(a, part, down, out, w = 1, keep = null) {
    const l = Math.hypot(...down) || 1,
      Y = down.map(v => -v / l),
      k = out[0] * Y[0] + out[1] * Y[1] + out[2] * Y[2],
      X = out.map((v, i) => v - Y[i] * k),
      m = Math.hypot(...X) || 1;
    for (let i = 0; i < 3; i++) X[i] /= m;
    const Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]],
      q = turned(X, Y, Z),
      p = 3 + part * 4,
      was = w < 0.999 && keep?.[part],
      g = was ? 0 : p,
      by = was || a,
      s = by[g] * q[0] + by[g + 1] * q[1] + by[g + 2] * q[2] + by[g + 3] * q[3] < 0 ? -1 : 1;
    if (keep) keep[part] = q.map(v => v * s);
    for (let c = 0; c < 4; c++) a[p + c] = a[p + c] * (1 - w) + q[c] * s * w;
    return a;
  }
  // An arm bends so that its hand gets to `to`, in the body's own space, or as near as it can. side: 0 left, 1 right; elbow: which way that points.
  // out, o: where the pose is written to, to find the shoulder; it has to be written once more afterwards.
  reach(a, side, to, elbow, out, o, w = 1, keep = null) {
    this.write(a, out, o);
    const { at } = this,
      up = PART.armL + side,
      low = PART.foreL + side,
      hand = PART.handL + side,
      S = [0, 1, 2].map(i => at[up * 3 + i]),
      A = Math.hypot(...OFF[low]),
      B = Math.hypot(...OFF[hand]),
      v = to.map((q, i) => q - S[i]),
      l = Math.hypot(...v) || 1,
      d = Math.max(0.12, Math.min(A + B - 0.01, l)),
      n = v.map(q => q / l),
      along = (A * A - B * B + d * d) / (2 * d),
      off = Math.sqrt(Math.max(0, A * A - along * along)),
      k = elbow[0] * n[0] + elbow[1] * n[1] + elbow[2] * n[2],
      e = elbow.map((q, i) => q - n[i] * k),
      m = Math.hypot(...e) || 1,
      E = n.map((q, i) => q * along + (e[i] / m) * off);
    this.point(a, up, E, [1, 0, 0], w, keep);
    for (const i of [low, hand])
      this.point(
        a,
        i,
        n.map((q, c) => q * d - E[c]),
        [1, 0, 0],
        w,
        keep,
      );
  }
  // Whatever strikes in a recorded blow goes higher, or lower, by turning at the shoulder.
  raise(a, name, angle) {
    if (name === 'kick-front') return this.spin(a, [PART.thighL, PART.shinL], [1, 0, 0], angle * 0.6);
    const both = /two-handed|spear/.test(name);
    this.spin(a, name === 'punch-jab' ? LEFT : both ? [...LEFT, ...RIGHT] : RIGHT, [1, 0, 0], angle * 0.8);
    this.spin(a, TRUNK, [1, 0, 0], angle * 0.2);
  }
  // Turns a hand so that what it holds, which goes the way -z does at rest, goes along f.
  along(a, part, f, w = 1) {
    const l = Math.hypot(...f) || 1,
      Z = f.map(v => -v / l),
      m = Math.hypot(Z[0], Z[2]) || 1,
      X = m > 0.05 ? [Z[2] / m, 0, -Z[0] / m] : [1, 0, 0],
      Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]];
    return this.point(
      a,
      part,
      Y.map(v => -v),
      X,
      w,
    );
  }
  // The pose as what the graphics card wants: for every part a turn and a shift that take it from its place at rest to its place now. level: how far what is
  // in the hand is kept as it is at rest, turned only with the body (a spear held upright). Also leaves in `at` where each joint is.
  write(a, out, o, level = 0) {
    const at = this.at;
    for (const i of ORDER) {
      const p = 3 + i * 4,
        l = 1 / (Math.sqrt(a[p] ** 2 + a[p + 1] ** 2 + a[p + 2] ** 2 + a[p + 3] ** 2) || 1),
        x = (a[p] *= l),
        y = (a[p + 1] *= l),
        z = (a[p + 2] *= l),
        w = (a[p + 3] *= l),
        f = FROM[i],
        j = i * 3;
      if (f < 0) {
        at[j] = JOINT[0][0] + a[0];
        at[j + 1] = JOINT[0][1] + a[1];
        at[j + 2] = JOINT[0][2] + a[2];
      } else {
        const g = 3 + f * 4,
          v = OFF[i],
          X = a[g],
          Y = a[g + 1],
          Z = a[g + 2],
          W = a[g + 3],
          tx = 2 * (Y * v[2] - Z * v[1]),
          ty = 2 * (Z * v[0] - X * v[2]),
          tz = 2 * (X * v[1] - Y * v[0]);
        at[j] = at[f * 3] + v[0] + W * tx + Y * tz - Z * ty;
        at[j + 1] = at[f * 3 + 1] + v[1] + W * ty + Z * tx - X * tz;
        at[j + 2] = at[f * 3 + 2] + v[2] + W * tz + X * ty - Y * tx;
      }
      this.#put(out, o + i * 8, x, y, z, w, JOINT[i], at[j], at[j + 1], at[j + 2]);
    }
    const p = 3 + PART.handR * 4,
      k = 1 - level,
      s = a[p + 3] < 0 ? -1 : 1,
      x = a[p] * k,
      y = a[p + 1] * k,
      z = a[p + 2] * k,
      w = a[p + 3] * k + s * level,
      l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1),
      j = PART.handR * 3;
    this.#put(
      out,
      o + PART.grip * 8,
      x * l,
      y * l,
      z * l,
      w * l,
      JOINT[PART.handR],
      at[j],
      at[j + 1],
      at[j + 2],
    );
    return at;
  }
  // What stands upright in the hand at rest (a spear) goes along way instead. Call it after write().
  lay(out, o, way) {
    const l = Math.hypot(...way) || 1,
      [x, y, z] = way.map(v => v / l),
      w = Math.sqrt(Math.max(0.0005, (1 + y) / 2)),
      j = PART.handR * 3,
      { at } = this;
    this.#put(
      out,
      o + PART.grip * 8,
      z / (2 * w),
      0,
      -x / (2 * w),
      w,
      JOINT[PART.handR],
      at[j],
      at[j + 1],
      at[j + 2],
    );
  }
  // An arm that ends at the elbow. side: 0 left, 1 right. What is below shrinks to a point there: a turn that is none does that in the shader. After write().
  cut(out, o, side) {
    const j = (PART.foreL + side) * 3,
      { at } = this;
    for (const i of [PART.foreL + side, PART.handL + side]) {
      const q = o + i * 8;
      out.fill(0, q, q + 7);
      out[q] = Math.SQRT1_2;
      out[q + 4] = at[j] - JOINT[i][0];
      out[q + 5] = at[j + 1];
      out[q + 6] = at[j + 2];
    }
  }
  // Whatever they have lost: { what, side, low }, as in wounds.js. After write().
  lacks(out, o, { what, side, low }) {
    const s = side > 0 ? 1 : 0;
    if (what === 'head') this.#ends(out, o, PART.head, [PART.head]);
    else if (what === 'waist') this.#ends(out, o, PART.chest, [PART.chest, PART.head, PART.armL, PART.armR, PART.foreL, PART.foreR, PART.handL, PART.handR, PART.grip]); // prettier-ignore
    else if (what === 'arm') this.#ends(out, o, (low ? PART.foreL : PART.armL) + s, [...(low ? [] : [PART.armL + s]), PART.foreL + s, PART.handL + s, ...(s ? [PART.grip] : [])]); // prettier-ignore
    else if (what === 'leg') this.#ends(out, o, (low ? PART.shinL : PART.thighL) + s, [...(low ? [] : [PART.thighL + s]), PART.shinL + s, PART.footL + s]); // prettier-ignore
  }
  // These parts shrink to a point at that joint.
  #ends(out, o, joint, parts) {
    const j = joint * 3;
    for (const i of parts)
      this.#point(out, o + i * 8, JOINT[i] ?? JOINT[PART.handR], this.at[j], this.at[j + 1], this.at[j + 2]);
  }
  #point(out, q, r, x, y, z) {
    out.fill(0, q, q + 7);
    out[q] = Math.SQRT1_2;
    out[q + 4] = x - r[0];
    out[q + 5] = y;
    out[q + 6] = z;
    out[q + 7] = 1;
  }
  // Something of somebody that lies about by itself (pieces.js): only those parts, turned by q about their middle.
  piece(out, o, { K, q: [x, y, z, w] }) {
    for (let i = 0; i < PARTS; i++)
      if (!K.parts.includes(i)) this.#point(out, o + i * 8, JOINT[i] ?? JOINT[PART.handR], 0, 0, 0);
      else this.#put(out, o + i * 8, x, y, z, w, K.mid, 0, 0, 0);
    this.at.fill(0);
    return this.at;
  }
  #put(out, q, x, y, z, w, r, X, Y, Z) {
    const tx = 2 * (y * r[2] - z * r[1]),
      ty = 2 * (z * r[0] - x * r[2]),
      tz = 2 * (x * r[1] - y * r[0]);
    out[q] = x;
    out[q + 1] = y;
    out[q + 2] = z;
    out[q + 3] = w;
    out[q + 4] = X - (r[0] + w * tx + y * tz - z * ty);
    out[q + 5] = Y - (r[1] + w * ty + z * tx - x * tz);
    out[q + 6] = Z - (r[2] + w * tz + x * ty - y * tx);
    out[q + 7] = 1;
  }
  // A table of finished poses for people too far off to be worth mixing: every clip named, a row a moment. at[name] = [first row, rows, seconds].
  // names: of clips, or { name, long, pose(moves, t, out, o), level } for what is not simply one of them.
  // The same names give the same table.
  table(names, rate = 10) {
    const kept = (this.tables ??= new Map()).get(names);
    if (kept) return kept;
    const rows = [];
    const at = {},
      many = {};
    for (const n of names) {
      const long = n.long ?? CLIPS[n][2],
        k = Math.max(2, Math.round(long * rate));
      at[n.name ?? n] = [rows.length, k, long];
      for (let i = 0; i < k; i++) rows.push([n, (i / k) * long]);
      // those who walk or run far off do it in a few ways too: many[clip] are the first rows of each
      if (FAR_WAYS[n]) {
        const [kind, v, dials] = FAR_WAYS[n];
        many[n] = Array.from({ length: 6 }, (_, w) => {
          const own = new Own(kind, w * 17 + 5).set({ ...dials, ...(w === 5 ? { old: 0.6 } : {}) }),
            first = rows.length,
            by = { pose: (M, t) => own.pose(M.a, CLIPS[n][4] + t / long, v), level: 1 };
          for (let i = 0; i < k; i++) rows.push([by, (i / k) * long]);
          return first;
        });
      } else if (!n.pose && !LIES.test(n) && rows.length < 3400) {
        // (a picture may be no more than 4,096 high on some telephones)
        const spell = !n.startsWith('sitting') && spellOf(n);
        many[n] = Array.from({ length: spell ? 5 : 3 }, (_, w) => {
          const first = rows.length,
            own = new Vary(w * 31 + 7),
            by = { pose: (M, t) => (spell ? piece(spell, w * 3 + 1, t / long, M.a) : own.pose(M, n, t, M.a, { n: 0 })), level: 1 }; // prettier-ignore
          for (let i = 0; i < k; i++) rows.push([by, (i / k) * long]);
          return first;
        });
      }
    }
    const d = new Float32Array(rows.length * PARTS * 8);
    rows.forEach(([n, t], i) => {
      if (n.pose) {
        this.write(n.pose(this, t, d, i * PARTS * 8), d, i * PARTS * 8, n.level ?? 0);
        if (n.lays) this.lay(d, i * PARTS * 8, n.lays); // which way what they hold points
        return;
      }
      const a = this.sample(n, t);
      if (/^walk/.test(n)) this.stretch(a, 1.25);
      this.write(a, d, i * PARTS * 8, /^polearm/.test(n) ? 0 : 1);
    });
    const o = { at, many, rows: rows.length, texture: poses(d, rows.length) };
    this.tables.set(names, o);
    return o;
  }
}
// The turn that takes the axes to X, Y and Z.
export function turned(X, Y, Z) {
  const t = X[0] + Y[1] + Z[2];
  if (t > 0) {
    const s = 0.5 / Math.sqrt(t + 1);
    return [(Y[2] - Z[1]) * s, (Z[0] - X[2]) * s, (X[1] - Y[0]) * s, 0.25 / s];
  }
  if (X[0] > Y[1] && X[0] > Z[2]) {
    const s = 2 * Math.sqrt(1 + X[0] - Y[1] - Z[2]);
    return [0.25 * s, (Y[0] + X[1]) / s, (Z[0] + X[2]) / s, (Y[2] - Z[1]) / s];
  }
  if (Y[1] > Z[2]) {
    const s = 2 * Math.sqrt(1 + Y[1] - X[0] - Z[2]);
    return [(Y[0] + X[1]) / s, 0.25 * s, (Z[1] + Y[2]) / s, (Z[0] - X[2]) / s];
  }
  const s = 2 * Math.sqrt(1 + Z[2] - X[0] - Y[1]);
  return [(Z[0] + X[2]) / s, (Z[1] + Y[2]) / s, 0.25 * s, (X[1] - Y[0]) / s];
}
export function poses(d, rows, wide = PARTS * 2) {
  const t = new THREE.DataTexture(d, wide, rows, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

// ---- what somebody does with themselves
const of = (id, k, list) => list[Math.floor(hash(id, k, 931) * list.length) % list.length],
  SPEAR = 1,
  BOW = 7,
  SWORD = 4,
  MACE = 5,
  TOOL = 0,
  BASKET = 3;
// The same with the right thing in their hands, where a game has uses (uses.js).
const BY_HAND = {
  reap: 'reap',
  sow: 'sow',
  plough: 'hoe', // clods; whoever holds the plough itself has oxen before them
  weed: 'hoe',
  glean: 'pick-up',
  thresh: 'thresh',
  stack: 'pitch',
  split: 'split',
};
const WORK = {
  ...FIELD,
  thresh: ['chop-wood', 'pick-up'],
  farmer: ['hoe', 'shovel-dig', 'farm-harvest', 'rake', 'farm-plantseed', 'hoe', 'farm-watering'],
  woodcutter: ['chop-tree', 'chop-wood'],
  digger: ['mining', 'shovel-dig'],
  gatherer: ['farm-harvest', 'pick-up'],
  smith: ['hammering'],
  mason: ['hammering', 'fixing-kneeling'],
};
// p: someone as the crowd is told of them; v: how fast they go; t: the time. Returns [clip, how fast it runs, how far the steps stretch, how upright the spear,
// what they do with their hands on top of it]. uses: what there is of that (USES in uses.js), for games that have it.
export function habit(p, v, t, uses) {
  const g = p.gear ?? -1,
    id = p.id,
    tall = p.tall ?? 1,
    bad = (p.p?.health ?? 1) < 0.5;
  // fall: whether what struck them came from in front, so that they go over backwards, or from behind
  if (p.down)
    return [
      of(
        id,
        1,
        p.fall === 'front'
          ? ['death-b', 'death-c', 'death-d']
          : p.fall
            ? ['death-a']
            : ['death-a', 'death-b', 'death-c', 'death-d'],
      ),
      1.5,
      1,
      0,
    ];
  if (v > 0.25 && !p.rides) {
    // rides: carried along by something, so it is not their legs that move them
    const s = v / tall;
    // stepping round somebody they face. aside: how much of the way they go is to their right; ahead: how much is forwards
    if (p.fray === 'fight' && s < 2.3 && !p.lame) {
      if (Math.abs(p.aside ?? 0) > 0.6) return [p.aside > 0 ? 'strafe-right' : 'strafe-left', s / 0.95, 1, 0];
      if ((p.ahead ?? 1) < -0.5) return ['walk-backwards', s / CLIPS['walk-backwards'][3], 1, 0];
    }
    if (s > 2.3) {
      const c = g === SPEAR ? 'polearm-run' : s > 3.4 ? 'sprint' : 'jog',
        k = s / CLIPS[c][3],
        q = Math.min(1.4, Math.sqrt(k));
      return uses?.[p.act]?.walks ? [c, k / q, q, 1, p.act] : [c, k / q, q, 0];
    }
    const c =
        g === BASKET && !uses
          ? 'walk-carry'
          : bad || p.lame
            ? 'walk-injured'
            : /^(march|display|bears)$/.test(p.act)
              ? 'walk-formal'
              : of(id, 2, ['walk', 'walk-relaxed', 'walk-relaxed', 'walk-female', 'walk']),
      k = s / CLIPS[c][3],
      q = Math.max(0.8, Math.min(1.5, Math.sqrt(k)));
    return [c, k / q, q, 1, uses?.[p.act]?.walks ? p.act : undefined];
  }
  const does = c => (c in CLIPS ? [c, 1, 1, 0] : uses?.[c] ? [uses[c].clip ?? 'idle-a', 1, 1, 1, c] : ['shovel-dig', 1, 1, 0]); // prettier-ignore
  if (uses?.[p.act]) return does(p.act);
  if (p.act && p.act in CLIPS) return [p.act, 1, 1, 1];
  const slow = Math.floor(t / 9 + id * 0.37);
  if (p.sit > 0.5)
    return [of(id + slow, 3, ['sit-ground-idle', 'sit-ground-idle', 'sit-ground-idle', 'pray']), 1, 1, 1];
  if (p.fray === 'fight' || (p.work > 0 && p.doing === 'fighting'))
    return [
      g === SPEAR
        ? 'polearm-idle'
        : g === BOW
          ? 'idle-a'
          : g === SWORD || g === MACE
            ? 'idle-sword'
            : g === TOOL || g in SHED
              ? 'one-hand-weapon-idle'
              : 'fighting-idle',
      1,
      1,
      0,
    ];
  if (p.work > 0 && uses && BY_HAND[p.task]) return does(BY_HAND[p.task]);
  if (p.work > 0)
    return does(
      of(id + (p.doing === 'farmer' ? slow >> 1 : 0), 4, WORK[p.task] ?? WORK[p.doing] ?? WORK.farmer),
    );
  if (uses && p.doing === 'at the door' && !p.talks && hash(id, 7, 931) < 0.3) return does('sweep');
  if (g === SPEAR) return ['idle-a', 1, 1, 1];
  if (Math.abs(p.look ?? 0) > 0.01 || p.talks) return [slow % 3 ? 'idle-listening' : 'idle-talking', 1, 1, 1];
  return [
    of(id + slow, 5, ['idle-a', 'idle-subtle', 'idle-foldarms', 'idle-a', 'idle-subtle', 'idle-listening']),
    1,
    1,
    1,
  ];
}
export const BLOWS = {
  [SPEAR]: ['spear-thrust'],
  15: ['spear-thrust'], // a pike
  [SWORD]: ['sword-regular-a', 'sword-regular-b', 'sword-attack'],
  [MACE]: ['sword-regular-a', 'sword-regular-b', 'two-handed-overhead-slam'],
  [TOOL]: ['two-handed-overhead-slam', 'two-handed-horizontal-swing'],
  '-1': ['punch-cross', 'melee-hook', 'kick-front'],
};
for (const [k, { clips }] of Object.entries(SHED)) BLOWS[k] = clips;
// ---- what a body does about being hit, on top of whatever it is doing
const HIGH = [10, 5, 6, 7, 8, 11, 12, 9],
  LEGS = Array(N).fill(0),
  over = (x, z) => [z, 0, -x]; // the line about which something upright leans towards x, z
for (const i of ['hips', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR']) LEGS[PART[i]] = 1;
// Somebody is hit in the middle of something: a blow, a spin, a parry, a kick. None of that goes on. Where they are at that moment is kept, and what they do about
// being hit comes out of it, quickly. keeps() after every frame; breaks() when it happens; joins() while the new comes in.
export class Broken {
  constructor() {
    this.t = 9;
  }
  keeps(a, yaw = 0) {
    (this.last ??= new Float64Array(a.length)).set(a);
    this.yaw = yaw;
  }
  breaks(yaw = 0, jolts = null, least = 0.12) {
    if (!this.last) return false;
    (this.from ??= new Float64Array(this.last.length)).set(this.last);
    // turned round as they are hit, they stay where they were in the world, and come round from there
    const by = this.yaw - yaw - 6.2831853 * Math.round((this.yaw - yaw) / 6.2831853);
    if (Math.abs(by) > 0.02) spun(this.from, by);
    this.t = 0;
    this.secs = 0;
    this.fresh = true;
    this.least = least;
    jolts?.settles();
    return true;
  }
  joins(a, dt) {
    if (this.t > 0 && this.t >= (this.secs ?? 0)) return;
    // the further it is, the longer that takes, or it would be a jump after all
    if (!this.secs) {
      let most = 0;
      for (let p = 3; p < a.length; p += 4) {
        const f = this.from,
          c = Math.abs(f[p] * a[p] + f[p + 1] * a[p + 1] + f[p + 2] * a[p + 2] + f[p + 3] * a[p + 3]) / (Math.hypot(f[p], f[p + 1], f[p + 2], f[p + 3]) * Math.hypot(a[p], a[p + 1], a[p + 2], a[p + 3]) || 1); // prettier-ignore
        most = Math.max(most, 2 * Math.acos(Math.min(1, c)));
      }
      this.secs = this.least + 0.1 * most;
    }
    this.t += dt;
    const u = Math.min(1, this.t / this.secs),
      k = u * u * (3 - 2 * u),
      f = this.from,
      // which way round each part comes is settled as it begins, or half way somebody upside down would change their mind
      was = (this.goes ??= new Float64Array(a.length));
    for (let c = 0; c < 3; c++) a[c] = f[c] + (a[c] - f[c]) * k;
    for (let p = 3; p < a.length; p += 4) {
      const by = this.fresh ? f : was,
        s = by[p] * a[p] + by[p + 1] * a[p + 1] + by[p + 2] * a[p + 2] + by[p + 3] * a[p + 3] < 0 ? -1 : 1;
      let d = 0,
        n = 0,
        m = 0;
      for (let c = p; c < p + 4; c++) {
        was[c] = a[c] * s;
        d += f[c] * was[c];
        n += f[c] * f[c];
        m += was[c] * was[c];
      }
      // at an even pace, however far round it is
      const w = Math.acos(Math.max(-0.9999, Math.min(1, d / (Math.sqrt(n * m) || 1)))),
        A = w < 0.05 ? 1 - k : Math.sin((1 - k) * w) / Math.sin(w),
        B = w < 0.05 ? k : Math.sin(k * w) / Math.sin(w);
      for (let c = p; c < p + 4; c++) a[c] = (f[c] * A) / Math.sqrt(n) + (was[c] * B) / Math.sqrt(m);
    }
    this.fresh = false;
  }
}
// Head, chest and legs each give way to a blow and come back, a little past where they were. push() is one blow; bend() is called every frame.
export class Jolts {
  constructor() {
    this.s = { head: [0, 0, 0, 0, 0, 0], chest: [0, 0, 0, 0, 0, 0], leg: [0, 0, 0, 0, 0, 0] }; // towards x, towards z, turned about, and how fast each
    this.side = 1;
    this.on = false;
  }
  // How far they lean is in the pose they are left in; only how fast goes on.
  settles() {
    for (const k in this.s) this.s[k].fill(0, 0, 3);
  }
  // part, side: from Solid; x, z: which way it pushes, as seen from the front of the body (-z is forwards); force: 1 is a good blow.
  push({ part, side = 0 }, x, z, force) {
    const { head, chest, leg } = this.s,
      f = Math.min(2, force),
      add = (q, k, turn = 0) => {
        q[3] = Math.max(-16, Math.min(16, q[3] + x * k * f));
        q[4] = Math.max(-16, Math.min(16, q[4] + z * k * f));
        q[5] = Math.max(-14, Math.min(14, q[5] + turn * f));
      };
    this.on = true;
    if (part === 'head' || part === 'neck') {
      add(head, 14, -x * 9);
      add(chest, 4, -x * 2);
    } else if (part === 'leg') {
      this.side = side || 1;
      add(leg, 12);
      add(chest, -5);
      add(head, -3);
    } else if (part === 'arm') {
      add(chest, 5, side * z * 7 - x * 2);
      add(head, 2);
    } else if (part === 'belly') {
      add(chest, -9); // folded over it
      add(head, -5);
    } else if (part === 'shield' || part === 'blade') {
      add(chest, 4, (part === 'shield' ? -1 : 1) * z * 3);
      add(head, 1.5);
    } else {
      add(chest, 9, -x * 5);
      add(head, -7); // the head is left behind for a moment
    }
  }
  bend(moves, a, dt) {
    if (!this.on) return;
    let sum = 0;
    const n = Math.max(1, Math.ceil(dt / 0.017)),
      h = dt / n;
    for (const k in this.s) {
      const q = this.s[k];
      for (let i = 0; i < n; i++)
        for (let c = 0; c < 3; c++) {
          q[c + 3] += (-130 * q[c] - 9.5 * q[c + 3]) * h;
          q[c] += q[c + 3] * h;
        }
      for (const v of q) sum += Math.abs(v);
    }
    if (sum < 0.02) {
      for (const k in this.s) this.s[k].fill(0);
      this.on = false;
      return;
    }
    const lean = (q, parts, most) => {
      const m = Math.hypot(q[0], q[1]);
      if (m > 1e-4) moves.spin(a, parts, over(q[0] / m, q[1] / m), Math.min(most, m));
      if (Math.abs(q[2]) > 1e-4) moves.spin(a, parts, [0, 1, 0], Math.max(-most, Math.min(most, q[2])));
    };
    const { head, chest, leg } = this.s;
    lean(leg, this.side < 0 ? [1, 3, 13] : [2, 4, 14], 0.7);
    lean(chest, HIGH, 0.75);
    lean(head, [PART.head], 0.95);
  }
}
// Two poses that are held for as long as somebody asks for them. t: how far along in its own movement, 1 for once round.
// Braced against something larger: a foot dug in behind, both hands up against it. high: how high its arms are, in metres; far: how far in front;
// give: 0 to 1, how much they are giving way.
export function braced(moves, a, k, { high = 1.5, far = 0.62, give = 0 }, t, out, o) {
  const s = Math.sin(t * 6.283),
    low = 0.13 * give + 0.012 * s,
    { point } = moves,
    leg = (part, way) => point.call(moves, a, part, way, [1, 0, 0], k);
  // the front knee bends, the leg behind holds; giving way, both go lower and tread a little
  leg(PART.thighL, [-0.14, -0.78 + low * 1.4, -0.62 - 0.06 * s * give]);
  leg(PART.shinL, [-0.03, -0.96, 0.3 + low]);
  leg(PART.thighR, [0.16, -0.84, 0.42 - 0.2 * give + 0.06 * s * give]);
  leg(PART.shinR, [0.05, -0.72, 0.68 + low]);
  leg(PART.footL, [0, -1, 0]);
  point.call(moves, a, PART.footR, [0, -0.86, 0.5], [1, 0, 0], k);
  const lean = 0.42 - 0.3 * give + 0.02 * s,
    down = [0, -Math.cos(lean), Math.sin(lean)];
  point.call(moves, a, PART.hips, [0, -Math.cos(lean * 0.5), Math.sin(lean * 0.5)], [1, 0, 0.1], k);
  point.call(moves, a, PART.chest, down, [1, 0, 0.12 * s], k);
  // the face is turned aside from it
  point.call(moves, a, PART.head, [0, -Math.cos(lean * 0.6), Math.sin(lean * 0.6)], [0.9, 0, -0.42], k);
  a[0] *= 1 - k;
  a[1] = a[1] * (1 - k) + (-0.1 - low) * k;
  a[2] = a[2] * (1 - k) + 0.08 * give * k;
  for (const side of [0, 1])
    moves.reach(
      a,
      side,
      [(side ? 1 : -1) * 0.21, high + 0.02 * s * (side ? 1 : -1), -(far - 0.14 * give)],
      [side ? 0.7 : -0.7, -0.8, 0.2],
      out,
      o,
      k,
    );
}
// Hurt, on the ground: on their back, up on the left elbow, a hand over the face, pushing themselves backwards with their heels. face: 0 to 1, whether the
// hand is there. Once round takes them DRAGS metres backwards, the way they do not face.
export const DRAGS = 0.42;
// asks: 0 to 1, whether that hand goes up instead, to whoever is passing.
export function hurt(moves, a, k, { face = 1, asks = 0 }, t, out, o) {
  const u = t - Math.floor(t),
    push = 0.5 - 0.5 * Math.cos(6.283 * u), // the right heel, and half a turn later the left one
    pull = Math.sin(6.283 * u);
  moves.mix(a, moves.sample('laytoidle', moves.long('laytoidle') * (0.335 + 0.018 * pull), moves.c), k);
  [
    [PART.thighL, PART.shinL, -1, 1 - push],
    [PART.thighR, PART.shinR, 1, push],
  ].forEach(([thigh, shin, x, q]) => {
    // q: how far that leg is stretched out
    moves.point(a, thigh, [0.22 * x, 0.72 - 0.62 * q, -0.75], [1, 0, 0], k);
    moves.point(a, shin, [0.05 * x, -0.95 + 0.72 * q, -0.32 - 0.6 * q], [1, 0, 0], k);
  });
  if (face > 0.01) {
    moves.write(a, out, o);
    const { at } = moves,
      h = PART.head * 3,
      c = a.subarray(3 + PART.head * 4, 7 + PART.head * 4),
      // from the neck to the front of the face, turned as the head is
      v = [0.02, 0.13, -0.13],
      tx = 2 * (c[1] * v[2] - c[2] * v[1]),
      ty = 2 * (c[2] * v[0] - c[0] * v[2]),
      tz = 2 * (c[0] * v[1] - c[1] * v[0]),
      to = [
        at[h] + v[0] + c[3] * tx + c[1] * tz - c[2] * ty,
        at[h + 1] + v[1] + c[3] * ty + c[2] * tx - c[0] * tz,
        at[h + 2] + v[2] + c[3] * tz + c[0] * ty - c[1] * tx,
      ];
    moves.reach(a, 1, to, [0.9, -0.1, -0.5], out, o, k * face);
  }
  if (asks > 0.01) moves.reach(a, 1, [0.12, 0.98, -0.12], [0.9, -0.3, 0.2], out, o, k * asks);
}
// Three more ways of being on the ground alive. limp: 0 to 1, how far the life has gone out of it; at 1 it is somebody who died like that.
// Face down, going forward on the elbows, the way they face, DRAGS metres for once round. legs: 1 if one of them still helps, 0 if both only trail behind.
export function crawls(moves, a, k, { legs = 1, limp = 0 }, t, out, o) {
  const u = t - Math.floor(t),
    up = 1 - limp,
    sway = Math.sin(6.283 * u) * up,
    point = (part, way, x = [1, 0, 0]) => moves.point(a, part, way, x, k);
  a[0] *= 1 - k;
  a[1] += (-0.83 - a[1]) * k;
  a[2] += (-0.6 - a[2]) * k;
  point(PART.hips, [0.07 * sway, 0.03, 1], [1, 0.1 * sway, 0]);
  point(PART.chest, [-0.1 * sway, -0.06 - 0.3 * up, 0.95], [1, -0.14 * sway, 0]);
  // the head hangs between two pulls
  const looks = up * (0.55 + 0.45 * Math.sin(12.566 * u));
  point(PART.head, [0.25 * limp, -0.1 - 0.62 * looks, 0.8], [1, 0.5 * limp, 0.1]);
  // the right leg draws up and pushes, the other does nothing
  const push = legs * up * (0.5 - 0.5 * Math.cos(6.283 * u));
  point(PART.thighL, [-0.08, -0.07, 1], [1, 0.25, 0]);
  point(PART.shinL, [-0.02 - 0.05 * sway, 0.0, 1], [1, 0.3, 0]);
  point(PART.thighR, [0.1 + 0.75 * push, -0.07 + 0.02 * push, 1 - 0.55 * push], [1, -0.2, 0]);
  point(PART.shinR, [0.06 - 0.35 * push, 0.0, 1], [1, -0.2, 0]);
  point(PART.footL, [-0.25, 0.9, 0.35]);
  point(PART.footR, [0.3, 0.9, 0.35]);
  for (const side of [0, 1]) {
    const x = side ? 1 : -1,
      q = (u + side * 0.5) % 1,
      down = Math.min(1, q / 0.6), // on the ground, and the body goes past it
      over = q > 0.6 ? (q - 0.6) / 0.4 : 0,
      z = -1.42 + 0.25 * (over ? 1 - over : down);
    moves.reach(
      a,
      side,
      [x * (0.2 + 0.1 * limp), 0.05 + 0.12 * Math.sin(3.1416 * over) * up, z * up - 1.3 * limp],
      [x * 0.9, 0.25 - 0.2 * limp, 0.15],
      out,
      o,
      k,
    );
  }
}
// On one side, bent round whatever it is that hurts, both arms over it. head: which way that lies, 1 behind them and -1 in front; front: which side the
// face is on, -1 for their left. rolls: this is halfway in turning over, for which the middle of them stays where it is.
export function curls(moves, a, k, { head = 1, front = -1, limp = 0, rolls = false }, t, out, o) {
  const up = 1 - limp,
    rock = rolls ? 0 : (Math.sin(t * 5.1) + 0.5 * Math.sin(t * 8.3 + 1)) * 0.06 * up,
    h = head,
    x = [0.12, -front * h, 0],
    // f: how far that part goes to the front, l: and how far towards the feet
    way = (part, f, l) => moves.point(a, part, [front * f, 0, -h * l], x, k),
    tight = 0.75 + 0.25 * up + rock;
  a[0] += (-front * 0.12 - a[0]) * k;
  a[1] += (-0.79 - a[1]) * k;
  a[2] += ((h > 0 ? 0.2 : rolls ? -0.2 : -0.7) - a[2]) * k;
  way(PART.hips, -0.12 * tight, 1);
  way(PART.chest, -0.62 * tight, 0.8);
  way(PART.head, -0.95 * tight, 0.55);
  way(PART.thighL, 0.95 * tight + 0.1, 0.35);
  way(PART.thighR, 0.75 * tight, 0.55);
  way(PART.shinL, -0.75, 0.65 + rock);
  way(PART.shinR, -0.6, 0.8 - rock);
  way(PART.footL, -0.5, 0.8);
  way(PART.footR, -0.5, 0.8);
  moves.write(a, out, o);
  const { at } = moves,
    c = PART.chest * 3;
  for (const side of [0, 1]) {
    const to = [
      at[c] + front * (0.17 + 0.03 * side),
      at[c + 1] + 0.05 * (side ? 1 : -1) * -front * h,
      at[c + 2] + h * (0.06 * side - 0.02),
    ];
    moves.reach(a, side, to, [front * 0.5, 0.1, -0.8 * h], out, o, k);
  }
}
// Sitting up with a leg that no longer carries: one hand on it, the other on the ground behind.
export function sits(moves, a, k, _, t, out, o) {
  const breath = Math.sin(t * 4.2),
    bad = 0.5 + 0.5 * Math.sin(t * 0.9), // it comes and goes
    point = (part, way, x = [1, 0, 0]) => moves.point(a, part, way, x, k);
  a[0] *= 1 - k;
  a[1] += (-0.83 - a[1]) * k;
  a[2] += (0.22 - a[2]) * k;
  point(PART.hips, [0, -0.9, -0.42]);
  point(PART.chest, [0.05, -0.95, -0.18 + 0.3 * bad + 0.02 * breath]);
  point(PART.head, [0.1, -0.9, 0.62 * bad - 0.35 * (1 - bad) + 0.03 * breath], [1, 0.1, 0.12]);
  point(PART.thighL, [-0.12, -0.02, -1]);
  point(PART.shinL, [-0.04, -0.07, -1], [1, 0.25, 0]);
  point(PART.footL, [-0.3, -0.8, -0.5]);
  point(PART.thighR, [0.3, 0.72, -0.7]);
  point(PART.shinR, [0.02, -1, -0.12 - 0.1 * bad]);
  point(PART.footR, [0, -1, 0]);
  moves.reach(a, 0, [-0.12, 0.2, -0.14], [-0.9, 0.2, 0.2], out, o, k);
  moves.reach(a, 1, [0.32, 0.04, 0.52], [0.6, 0.1, 0.6], out, o, k);
}
// One of two who walk side by side, an arm round the other. side: -1 for whoever has the other on their left, 1 on their right; hurt: it is they who lean.
function leans(moves, a, k, { side, hurt }, t, out, o) {
  moves.spin(a, [PART.chest, PART.head], [0, 0, 1], (hurt ? -0.2 : 0.05) * side * k);
  const i = side < 0 ? 0 : 1;
  moves.reach(
    a,
    i,
    hurt ? [side * 0.52, 1.46, -0.02] : [side * 0.42, 1.06, 0.12],
    [side * 0.6, -0.5, 0.4],
    out,
    o,
    k,
  );
}
// Arms that hold something in the way of a blow, by k: a shield on the left, or what is in the right hand. side: -1 to 1, where the blow comes from as they see
// it (1 is their right); high: -1 at the legs, 1 at the head.
export function ward(moves, a, k, { shield, both }, side, high) {
  if (k < 0.01) return;
  const lift = high > 0 ? high * 0.55 : high * 0.35;
  if (shield) {
    const fa = [0.93, 0.22 + lift * 0.5, -0.28 - 0.15 * side],
      out = [0.45 * side, 0.12 * high, -1];
    moves.point(a, PART.armL, [0.06 + 0.3 * side, -0.72 + lift, -0.72], [1, 0, 0], k);
    for (const i of [PART.foreL, PART.handL])
      moves.point(
        a,
        i,
        fa,
        out.map(v => -v),
        k,
      );
    return;
  }
  const over = Math.max(0, side),
    tip = high < -0.4 ? [-0.55 + 1.1 * over, -0.72, -0.35] : [-0.88 + 1.5 * over, 0.62 + 0.2 * over, -0.28],
    fa = [-0.4 + 0.45 * over, 0.42 + lift, -0.82];
  moves.point(a, PART.armR, [-0.12 + 0.25 * over, -0.66 + lift, -0.74], [1, 0, 0], k);
  moves.point(a, PART.foreR, fa, [1, 0, 0], k);
  // the hand turns so that what is in it, which goes the way -z does, lies across
  const l = Math.hypot(...tip),
    f = tip.map(v => v / l);
  moves.along(a, PART.handR, f, k);
  if (both) {
    moves.point(a, PART.armL, [0.25, -0.5 + lift, -0.8], [1, 0, 0], k);
    moves.point(a, PART.foreL, [0.35, 0.65 + lift, -0.6], [1, 0, 0], k);
  }
}
// How somebody goes about: what is known of them as dials of takes.js. p.manner may give any of them (old, drunk, sad, proud, tired ...), 0 to 1; what
// injuries do (frail.js) comes on top.
export function manner(p, name = '') {
  const m = { ...p.manner };
  if (p.lame) m.limp ??= p.lame < 0 ? -1 : 1;
  else if ((p.p?.health ?? 1) < 0.5) m.belly ??= 0.8;
  if (name === 'walk-formal') m.march ??= 0.75;
  return dials(p, m);
}
// A hand on their own belly. side: 0 left, 1 right.
function shuts(moves, a, side, k, out, o) {
  moves.write(a, out, o);
  const [x, y, z] = moves.at,
    q = [a[3], a[4], a[5], a[6]],
    v = [side ? 0.05 : -0.04, 0.1 + 0.05 * side, -0.165],
    tx = 2 * (q[1] * v[2] - q[2] * v[1]),
    ty = 2 * (q[2] * v[0] - q[0] * v[2]),
    tz = 2 * (q[0] * v[1] - q[1] * v[0]);
  moves.reach(
    a,
    side,
    [
      x + v[0] + q[3] * tx + q[1] * tz - q[2] * ty,
      y + v[1] + q[3] * ty + q[2] * tx - q[0] * tz,
      z + v[2] + q[3] * tz + q[0] * ty - q[1] * tx,
    ],
    [side ? 0.9 : -0.9, -0.5, 0.3],
    out,
    o,
    k,
  );
}
const STEPS = /^walk(?!-backwards)|^jog|^sprint|-run$/,
  ARMS = [0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0],
  LEGLESS = [1, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0].map((w, i) => (i ? w : 0)),
  // whoever does this lies in the end: vary.js has them lie differently each time. Everything else is done a little differently at every stroke
  LIES = /^(death|sleeping|laytoidle|roll)/,
  // half of all people do these the other way round, if there is nothing in their hands
  EITHER = /^(death|sleeping|hit|sit-|sitting|kneel|insult|reject|angry|cheer|dance|idle-foldarms|fixing)/;
// One body going from one thing to the next. show() is called once a frame with what they do now.
const HOLDS = [
  ['braced', braced],
  ['climbs', climbs],
  ['hefts', hefts],
  ['hurt', hurt],
  ['crawls', crawls],
  ['curls', curls],
  ['sits', sits],
  ['leans', leans],
  ['ducks', ducks],
  ['drags', drags],
  ['lifts', drags],
  ['bears', carries],
];
// in time with their steps, once round for two
const STEPPED = { drags, lifts: drags, bears: carries };
const BACK = Array.from({ length: 15 }, (_, i) => (i === PART.chest || i === PART.head ? 1 : 0)),
  ONE = [0, 1].map(s => Array.from({ length: 15 }, (_, i) => (i === PART.armL + s || i === PART.foreL + s || i === PART.handL + s ? 1 : 0))); // prettier-ignore
// How far an arm of pose b is lifted, 0 to 1: hanging down it is not saying anything. i: 0 left, 1 right.
function says(b, i) {
  let most = 0;
  for (const part of [PART.armL + i, PART.foreL + i]) {
    const p = 3 + part * 4,
      l = b[p] ** 2 + b[p + 1] ** 2 + b[p + 2] ** 2 + b[p + 3] ** 2 || 1;
    most = Math.max(most, (2 * (b[p] ** 2 + b[p + 2] ** 2)) / l); // 1 - cos of how far it is from hanging
  }
  const k = Math.max(0, Math.min(1, (most - 0.12) / 0.6));
  return k * k * (3 - 2 * k);
}
export class Mover {
  constructor(id) {
    this.id = id;
    this.now = null;
    this.t = hash(id, 9, 931) * 5;
    this.was = null;
    this.wt = 0;
    this.fade = 1;
    this.level = 1;
    this.blow = 0;
    this.look = 0;
    this.call = 0; // how far the head is thrown back to call: p.call, 0 to 1
    this.roar = 0; // leaning at somebody and roaring: p.roar, 0 to 1
    this.four = 0; // how far down on all fours: p.fours, true or false
    this.ph = hash(id, 7, 931);
    this.reach = 1;
  }
  // What they do at t seconds of a clip, in their own way: walking and running (their clips' names only say which of the two), standing about and talking are
  // takes.js, work and blows are vary.js.
  #own(moves, name, t, p, v, dt, out) {
    const m = (this.manners = manner(p, name)),
      // whoever holds something keeps the arms of the clip
      arms = () => moves.mix(out, moves.sample(name, t, (moves.d1 ??= new Float64Array(WIDE))), 1, ARMS);
    if (STEPS.test(name)) {
      const own = this.#legs(p, name);
      own.set(m, dt).pose(out, this.step, v);
      if (name === 'walk-carry' || name === 'polearm-run') arms();
      return out;
    }
    const spell = spellOf(name, p.act),
      free = (p.gear ?? -1) < 0;
    if (spell && has(spell) && !p.down) {
      const sits = name.startsWith('sitting');
      if (this.spell?.kind !== spell) this.spell = new Spell(spell, this.id);
      if (sits) return this.#seated(moves, name, t, p, dt, out, m);
      this.spell.pose(out, name === this.now ? dt : 0);
      if (!free) arms();
      return bears(moves, out, m);
    }
    const blow = name in LANDS,
      once = blow || !LOOPS.test(name),
      n = p.down || !once ? 0 : (this.strokes ?? 0), // whoever is dead lies as they lie
      over = free && !(p.wear & 8) && EITHER.test(name) && hash(this.id, n, 5604) < 0.5;
    if (LIES.test(name)) sprawl(moves, moves.sample(name, t, out), this.id, n, name === 'sleeping' ? 0.35 : 1);
    else (this.vary ??= new Vary(this.id)).pose(moves, name, t, out, { lands: LANDS[name], n: once ? n : undefined, manner: m }); // prettier-ignore
    return over ? turnOver(out) : out;
  }
  // Sitting: the hips and legs as recorded, which seat.js then puts on whatever it is; back, head and arms from the recordings of people who sit. Those who
  // talk do it as others do standing, and in between their hands go back to where those of somebody sitting are. Whoever has something in their hands only sits differently.
  #seated(moves, name, t, p, dt, out, m) {
    const way = (this.vary ??= new Vary(this.id)).pose(moves, name, t, out, { manner: m }),
      own = this.spell.pose((moves.d1 ??= new Float64Array(WIDE)), name === this.now ? dt : 0);
    if (p.act && p.act !== name) moves.mix(way, own, 0.35, BACK);
    else if (this.spell.kind === 'sits') moves.mix(way, own, 1, LEGLESS);
    else {
      moves.mix(way, own, 0.6, BACK);
      for (const i of [0, 1]) moves.mix(way, own, says(own, i), ONE[i]);
    }
    return way;
  }
  // Their own legs: a walk, a run, or hopping on the one that is left.
  #legs(p, name) {
    const hop = hops(p),
      kind = hop ? (hop < 0 ? 'hops' : 'hops-') : name.startsWith('walk') ? 'walk' : 'run',
      all = (this.legs ??= {});
    return (all[kind] ??= new Own(kind, this.id).set(manner(p, name)));
  }
  #go(name, quick) {
    this.was = this.now;
    this.wt = this.t;
    this.wr = this.rate;
    this.now = name;
    this.fade = this.was ? 0 : 1;
    this.quick = quick;
  }
  // Something done once, over whatever else goes on: a blow, or being hit. lands: in how many seconds the blow should arrive. rate, from, to: how
  // fast, and which stretch of it, 0 to 1; stay: it ends there and is held until something else is asked for.
  once(name, lands, { rate, from = 0, to = 1, stay = false } = {}) {
    const long = CLIPS[name][2];
    this.strokes = (this.strokes ?? 0) + 1;
    this.#go(name, 0.09);
    this.t = from * long;
    this.busy = (to - from) * long;
    this.stay = stay;
    this.rate = rate ?? (lands && LANDS[name] ? LANDS[name] / lands : 1);
  }
  // A blow of swing.js, for as long as it takes. Stopped short it comes back a little the way it came; broken off it comes to nothing.
  #swings(moves, a, p, dt, out, o) {
    const S = this.sw;
    if (S.held > 0) S.held -= dt;
    else if (S.back) {
      S.t -= dt * 0.45;
      S.w -= dt * 4.5;
    } else S.t += dt;
    if (p.down || (p.blow !== S.of && S.t < S.s.lands - 0.03) || p.once?.stay) S.w -= dt * 7;
    if (S.w <= 0 || S.t > S.s.lands + TAKES) return (this.sw = null);
    return strike(moves, a, S.s, S.t, out, o, S.w);
  }
  // A spear in a fight points at whoever it is meant for; in a thrust it goes the way the hand does, and warding it lies across.
  #spear(moves, a, p, dt, out, o) {
    const q = 3 + PART.handR * 4,
      [x, y, z, w] = [a[q], a[q + 1], a[q + 2], a[q + 3]],
      hand = [-2 * (x * z + w * y), -2 * (y * z - w * x), 2 * (x * x + y * y) - 1],
      on = p.fray === 'fight' && !p.down,
      thrust = on && this.busy > 0 && this.now === 'spear-thrust',
      k = 1 - Math.exp(-dt * 16);
    this.lays = (this.lays ?? 0) + ((on ? 1 : 0) - (this.lays ?? 0)) * (1 - Math.exp(-dt * 9));
    const g = this.wards,
      held = this.pulls > 0.3 && this.tug.find(T => T.owns === 'weapon'),
      to = held
        ? held.way
        : this.pulls > 0.3 && !thrust
          ? [0.2, 0.93, -0.3]
          : thrust || g > 0.3
            ? hand
            : (p.points ?? [0, 0.3, -0.95]);
    this.lie ??= [0, 1, 0];
    for (let i = 0; i < 3; i++) this.lie[i] += (to[i] - this.lie[i]) * (thrust ? 1 - Math.exp(-dt * 30) : k);
    const l = this.lays;
    const way = [this.lie[0] * l, this.lie[1] * l + 1 - l, this.lie[2] * l];
    moves.lay(out, o, this.parts ? this.parts.spear(way, dt) : way);
  }
  // p may also say: blow { name, lands }, a new one each time they strike; act once { name, rate, from, to, stay }; jolt { part, side, dx, dz, force }, a blow
  // they have felt; blow { swing, lands }: one of swing.js; caught { back }, their own blow has met something, and with back it was turned aside; ward { shield, both, side, high }, what they hold up;
  // kneel, lame. drags, lifts, bears, ducks { deep }: heaves.js. See brawl.js. braced { high, far, give, at }, hurt { face, asks, at }, crawls { legs, limp, at }, curls { head, limp }, sits {}: the poses
  // above; whoever asks also moves them. plays { name, t, ... }: a movement of acts.js; an Actor (acting.js) makes it; or { made: a pose, whole: it goes on from the one before by itself }.
  // mixes { kind, sore, ... }: their own way through key poses, medley.js. cut: 1 their right arm ends at the elbow, -1 the left.
  // points: which way a spear goes that is held out at nobody yet. highstep: 0 to 1, they lift their feet over something.
  show(moves, p, v, dt, time, out, o) {
    if (p.piece) return moves.piece(out, o, p.piece);
    const [name, rate, far, level, use] = habit(p, v, time, moves.uses);
    const falls = p.down && !this.fell;
    if (falls) {
      this.busy = 0; // falling comes before anything else, also before feeling the blow that did it
      this.stay = false;
    }
    this.fell = !!p.down;
    if (this.held > 0) this.held -= dt;
    else if (this.busy > 0) {
      this.busy -= dt * this.rate;
      if (this.busy < (this.stay ? 0.001 : 0.12)) this.busy = this.stay ? 0.001 : 0;
      if (this.back && (this.back -= dt) <= 0) this.busy = this.back = 0;
    }
    // something has got through to them, or they have been turned about by it: whatever they were doing is over
    const hit = !!p.jolt && p.jolt !== this.felt && !/^(shield|blade)$/.test(p.jolt.part) && p.jolt.force > 0.12,
      about = this.broken?.last && (p.fray || p.down) && !this.player?.now && Math.abs(Math.sin((p.yaw - this.broken.yaw) / 2)) > 0.24; // prettier-ignore
    if (
      (hit || about || falls) &&
      !p.dead &&
      !p.plays?.whole &&
      this.broken?.breaks(p.yaw, this.jolts, falls ? 0.24 : 0.12)
    ) {
      this.sw = null;
      this.held = this.back = 0;
      if (!(this.stay && p.once === this.did)) this.busy = 0;
      if (!p.ward) this.wards = 0;
      if (this.player && !p.plays && !p.mixes && !(p.act in ACTS)) this.player.stops();
      if (hit) this.stung = false; // also straight after another
    }
    if (!p.down) {
      if (p.once !== this.did) {
        this.did = p.once;
        if (p.once) this.once(p.once.name, 0, p.once);
        else if (this.stay) this.busy = 0;
        this.stay = !!p.once?.stay;
      }
      if (p.blow?.swing && p.blow !== this.struck && !this.stay)
        this.sw = { s: p.blow.swing, t: 0, w: 1, of: p.blow };
      else if (p.blow && p.blow !== this.struck && !this.stay) {
        this.aims = p.blow.up ?? 0;
        this.back = 0;
        this.once(p.blow.name, p.blow.lands);
      } else if (!p.blow && p.wind && !this.wound && !p.fours)
        this.once(of(p.id + Math.floor(time * 3), 6, BLOWS[p.gear ?? -1] ?? BLOWS[-1]), p.wind);
      else if (p.stung && !this.stung && !this.stay && (p.jolt ? p.jolt.force > 0.4 : !(this.busy > 0.4)))
        this.once(
          p.jolt
            ? p.jolt.part === 'head' || p.jolt.part === 'neck'
              ? 'hit-head'
              : 'hit-chest'
            : hash(p.id, Math.floor(time * 4), 931) < 0.5
              ? 'hit-chest'
              : 'hit-head',
        );
      if (p.caught && p.caught !== this.met) {
        this.held = p.caught.back ? 0.09 : 0.05;
        if (this.sw) {
          this.sw.held = this.held;
          this.sw.back = p.caught.back;
        } else if (p.caught.back && this.now) {
          // whoever comes into sight at this moment has no blow yet that could be turned aside
          this.rate = -Math.abs(this.rate) * 0.55;
          this.back = 0.16;
          this.busy = 9;
        }
      }
    }
    if (p.jolt && p.jolt !== this.felt) {
      const c = Math.cos(p.yaw),
        s = Math.sin(p.yaw);
      (this.jolts ??= new Jolts()).push(
        p.jolt,
        c * p.jolt.dx - s * p.jolt.dz,
        s * p.jolt.dx + c * p.jolt.dz,
        p.jolt.force,
      );
    }
    this.felt = p.jolt;
    this.met = p.caught;
    if (p.blow && p.blow !== this.struck) this.blows = (this.blows ?? 0) + 1;
    this.struck = p.blow;
    this.wound = !!p.wind;
    this.stung = !!p.stung;
    if ((!(this.busy > 0) || !this.now) && name !== this.now) {
      const keep = /^walk|^jog|^sprint|-run$/,
        step = keep.test(name) && this.now && keep.test(this.now),
        u = step ? this.t / CLIPS[this.now][2] : 0;
      this.#go(name, p.down ? 0.12 : 0.28);
      this.t = step
        ? u * CLIPS[name][2]
        : LOOPS.test(name)
          ? hash(this.id, 8, 931) * CLIPS[name][2]
          : p.dead && p.old
            ? 99
            : falls && this.head < 0.95
              ? 0.7 * CLIPS[name][2] // low already, in a roll or half up: they do not stand up first to fall
              : 0;
    }
    if (!(this.busy > 0)) this.rate = rate;
    if (!(this.held > 0) && !(this.stay && this.busy <= 0.001)) this.t += dt * this.rate;
    if (p.at !== undefined && name === this.now && !(this.busy > 0)) this.t = p.at; // in time with others: the second of the clip is given
    this.wt += dt * (this.wr ?? 1);
    this.fade = Math.min(1, this.fade + dt / (this.quick ?? 0.28));
    const e = 1 - Math.exp(-dt * 6);
    this.reach += (far - this.reach) * e;
    this.level += ((this.busy > 0 || p.gear !== SPEAR ? 0 : level) - this.level) * e;
    this.look += (Math.max(-1.1, Math.min(1.1, p.look ?? 0)) - this.look) * (1 - Math.exp(-dt * 4));
    this.call += ((p.call ?? 0) - this.call) * (1 - Math.exp(-dt * 3));
    this.roar += ((p.roar ?? 0) - this.roar) * (1 - Math.exp(-dt * 7));
    const pace = v / (p.tall ?? 1),
      get = (name, t, out) => this.#own(moves, name, t, p, pace, dt, out),
      steps = STEPS.test(this.now) ? this.now : this.fade < 1 && STEPS.test(this.was) ? this.was : null;
    // once round for as far as two of their steps go; whoever drags somebody backwards takes them the other way round
    if (steps) {
      const back = p.drags && grip(p.drags, this.id).way < 0 ? -1 : 1,
        step = (this.step ?? hash(this.id, 11, 931)) + (back * dt * Math.max(0.2, pace)) / this.#legs(p, steps).far(pace); // prettier-ignore
      this.step = step - Math.floor(step);
    }
    let a = get(this.now, this.t, moves.a);
    if (this.fade < 1) {
      const b = get(this.was, this.wt, moves.b),
        k = this.fade;
      moves.mix(b, a, k * k * (3 - 2 * k));
      a = b;
    }
    const ease = (k, to, up, down = up) =>
      k === to ? k : k + (to - k) * (1 - Math.exp(-dt * (to > k ? up : down))); // most are at rest, and stay there
    // a blow goes as high as it is aimed
    this.raise = ease(
      this.raise ?? 0,
      this.busy > 0 && p.blow && this.now === p.blow.name ? this.aims : 0,
      12,
      12,
    );
    if (Math.abs(this.raise) > 0.01) moves.raise(a, this.now, this.raise);
    this.kneels = ease(this.kneels ?? 0, p.kneel && !p.down ? 1 : 0, 7, 3);
    if (this.kneels > 0.01) {
      const T = p.tug,
        g = p.gear ?? -1,
        busy = this.busy > 0 || !!this.sw || !!p.ward || !!T || this.wards > 0.05;
      (this.knees ??= new Knees(p.id)).bend(moves, a, this.kneels, p.kneel || null, busy, [g in SHED || g === SPEAR || !!(p.wear & 8388736), g >= 0], dt); // prettier-ignore
    }
    this.wards = ease(
      this.wards ?? 0,
      p.ward && !p.down && !((this.busy > 0 || this.sw) && !p.ward.through) ? 1 : 0,
      22,
      11,
    );
    if (this.wards > 0.01) {
      if (p.ward) {
        this.kind = p.ward;
        this.side = ease(this.side ?? 0, p.ward.side ?? 0, 14);
        this.high = ease(this.high ?? 0, p.ward.high ?? 0, 14);
      }
      const q = this.kind.stops;
      if (q) {
        // from wherever it was held before
        const S = (this.stops ??= { at: q.at.slice(), way: q.way, comes: q.comes });
        for (let i = 0; i < 3; i++) S.at[i] = ease(S.at[i], q.at[i], 26);
        S.way = q.way;
        S.comes = q.comes;
        parries(moves, a, S, this.kind, this.wards, out, o);
      } else {
        this.stops = null;
        ward(moves, a, this.wards, this.kind, this.side, this.high);
      }
    }
    // held for as long as they are asked for; `at` says how far along, otherwise it goes by itself, or with the ground they cover
    for (const [name, f] of HOLDS) {
      const w = (this[name] = ease(this[name] ?? 0, p[name] && !p.down ? 1 : 0, 9, 5));
      if (w < 0.01) continue;
      const how = (this.holds ??= {});
      if (p[name]) how[name] = p[name];
      this.turns =
        (this.turns ?? 0) + dt * (name === 'hurt' || name === 'crawls' ? v / DRAGS : 0.45 + v * 0.8);
      f(
        moves,
        a,
        w,
        how[name],
        how[name].at ?? (name in STEPPED ? (this.step ?? 0) : this.turns),
        out,
        o,
        this.id,
      );
    }
    this.high1 = ease(this.high1 ?? 0, p.highstep ?? 0, 14, 6);
    if (this.high1 > 0.02) highstep(a, this.high1);
    // a movement made of key poses: acts.js
    if (this.player || p.plays || p.mixes || p.act in ACTS || p.act in MEDLEYS)
      (this.player ??= new Player()).bend(moves, a, p, dt, time, v);
    if (!p.plays?.whole) this.broken?.joins(a, dt);
    const carries = (p.wear ?? -1) > 0 && p.wear & BOARDS && !this.slung && !lacks(p, 'arm', -1),
      guards = carries && !p.cut && both(p) && (p.fray === 'fight' || !!p.ward || this.shields?.w > 0.01),
      tall = !!(p.wear & 8388608),
      blown = this.busy > 0 && !!p.blow && this.now === p.blow.name; // a recorded blow
    if (guards)
      (this.shields ??= new Shielded(this.id)).weapon(moves, a, dt, out, o, {
        on: (p.fray === 'fight' || !!p.ward) && !(this.busy > 0 && !blown),
        busy: this.busy > 0,
        wall: !!p.ward?.tall,
        strokes: this.blows ?? 0,
        spear: p.gear === SPEAR,
      });
    else this.shields = null;
    this.jolts?.bend(moves, a, dt);
    const struck = this.sw && this.#swings(moves, a, p, dt, out, o);
    if (guards) {
      const S = this.sw;
      this.shields.shield(moves, a, dt, out, o, { blow: S ? S.s : blown, left: S ? S.s.lands - S.t : (LANDS[this.now] ?? 0.3) - this.t, ward: this.sw || blown ? 0 : this.wards, tall }); // prettier-ignore
    }
    if (p.fray || p.down) (this.broken ??= new Broken()).keeps(a, p.yaw);
    else this.broken = null;
    if (this.roar > 0.02 && !p.down) {
      const r = this.roar;
      moves.turn(a, [PART.chest], -0.5 * r);
      moves.turn(a, [PART.head], 0.12 * r + 0.05 * r * Math.sin(time * 31));
      moves.turn(a, [PART.armL, PART.armR], -0.95 * r);
      moves.turn(a, [PART.foreL, PART.foreR, PART.handL, PART.handR], 0.15 * r);
    }
    this.four += ((p.fours && !p.down ? 1 : 0) - this.four) * (1 - Math.exp(-dt * (p.wind ? 14 : 6)));
    if (p.fours && p.wind && !(this.leap < 1)) this.leap = 0;
    if (this.leap < 1) this.leap += dt / 0.62;
    if (this.four > 0.01) {
      const s = v / (p.tall ?? 1);
      this.ph = (this.ph + (s * dt) / strideOf(s)) % 1;
      const w = this.four;
      moves.mix(a, moves.fours(this.ph, s, { low: p.low ?? (s < 0.4 ? 0.8 : 0), leap: this.leap < 1 ? this.leap : null }, a === moves.a ? moves.b : moves.a), w * w * (3 - 2 * w)); // prettier-ignore
    }
    if (p.gait || this.gait || p.signs !== undefined || p.strikes !== undefined)
      (this.gait ??= new Gait(p.id)).bend(moves, a, p, v, dt, time, out, o, PART);
    if (!p.down) {
      if (this.look) moves.turn(a, [9], -this.look, 1);
      if (this.call > 0.02) {
        // calling at the sky: the back bent, the head thrown back, the arms a little away and behind
        moves.turn(a, [PART.chest], 0.38 * this.call);
        moves.turn(a, [PART.head], 1.15 * this.call);
        moves.turn(
          a,
          [PART.armL, PART.armR, PART.foreL, PART.foreR, PART.handL, PART.handR],
          -0.35 * this.call,
        );
      }
      if (p.stoop > 0.03 && this.four < 0.5) moves.turn(a, [10, 5, 6, 7, 8, 11, 12], -p.stoop);
    }
    if (p.frail || p.lost) {
      hold(moves, a, p, PART);
      // an open belly is held shut with whichever hand has nothing else to do, or with both
      const open =
        p.down || this.busy > 0 || this.wards > 0.05 || p.mixes || p.plays ? 0 : (frail(p).belly ?? 0);
      this.shut = ease(this.shut ?? 0, open > 0.3 ? 1 : 0, 5);
      if (this.shut > 0.02)
        for (const side of [0, 1])
          if (!lacks(p, 'arm', side ? 1 : -1) && (side ? (p.gear ?? -1) < 0 && open > 0.6 : !(p.wear & 8)))
            shuts(moves, a, side, this.shut, out, o);
    }
    this.does = use;
    this.hands?.(moves, a, dt); // things held, if the crowd draws them: atwork.js
    // a hand on a blade, a spear or a shield, and somebody else at the other end of it
    this.pulls = ease(this.pulls ?? 0, p.tug && !p.down ? 1 : 0, 13, 8);
    if (this.pulls > 0.01) {
      if (p.tug)
        this.tug = p.tug.map(T => {
          const q = { ...T, at: own(T.at, p, p.yaw) };
          for (const k of ['way', 'up']) if (T[k]) q[k] = own(T[k], { x: 0, y: 0, z: 0 }, p.yaw);
          return q;
        });
      for (const T of this.tug) tugs(moves, a, T, this.pulls, out, o, PART, (this.tugged ??= {}));
    } else this.tugged = null;
    const busy = this.pulls > 0.3 && this.tug.some(T => (T.holds && !T.right) || T.owns === 'shield'); // that hand is somewhere else
    // and whatever all that has come to, a shield does not go through them
    const board = carries && !busy;
    if (board && (!p.down || this.cleared?.w > 0))
      clears(moves, a, out, o, (this.cleared ??= { w: 0, up: 0, off: [0, 0, 0] }), dt, p.down);
    else this.cleared = null;
    this.parts = board && !p.down ? (this.shields ?? (this.apart ??= new Shielded(this.id))) : null;
    if (this.parts) this.parts.clear(moves, a, dt, out, o, { gear: p.gear, tall }); // prettier-ignore
    moves.write(a, out, o, this.level);
    const hurls = p.plays?.name === 'throws',
      spear = p.gear === SPEAR && !hurls && (p.fray === 'fight' || this.lays > 0.01);
    if (spear) this.#spear(moves, a, p, dt, out, o);
    // the other hand on what takes both: atwork.js again
    if (!busy && !hurls && this.second?.(moves, a, dt, out, o)) {
      moves.write(a, out, o, this.level);
      if (spear) this.#spear(moves, a, p, 0, out, o);
    }
    if (struck && p.gear === SPEAR) {
      const way = [0, 1, 2].map(i => this.lie?.[i] * (1 - struck.w) + struck.blade[i] * struck.w);
      moves.lay(out, o, this.parts ? this.parts.spear(way, dt) : way);
    }
    if (this.player?.shaft && p.gear === SPEAR) moves.lay(out, o, this.player.shaft);
    if (p.cut) moves.cut(out, o, p.cut > 0 ? 1 : 0);
    if (p.lost) for (const l of p.lost) moves.lacks(out, o, l);
    this.head = moves.at[PART.head * 3 + 1];
    this.props = this.gait?.props(moves, a, PART);
    return moves.at;
  }
}

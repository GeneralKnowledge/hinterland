// Cuts blows, kicks, blocks and dodges out of recordings and writes them down as key poses: base/blows-data.js, for base/blows.js.
//   node base/tools/blows.mjs <folder of Carnegie Mellon's recordings as .bvh, from github.com/sfd158/cmu-mocap> [look]
// Which moments: blows-list.mjs. Where they come from and what may be done with them: base/moves.md. Only wanted for adding movements; games use the result.
//
// Each version is a row of the same moments (TIMES, before and after it lands), and in each stands what acts.js calls a key: hips, up, front, bend, head, the
// hands and feet, and which way elbows and knees point. As all versions of a blow have the same keys, any two can be mixed, and everybody gets one of their own.
// They are turned so that where it lands is straight ahead, and all of them strike with the right.
import fs from 'node:fs';
import path from 'node:path';
import { read, turn, mul } from './bvh.mjs';
import { BLOWS, GUARDS } from './blows-list.mjs';

const [dir, look] = process.argv.slice(2),
  TIMES = [-0.55, -0.4, -0.28, -0.18, -0.1, -0.04, 0, 0.06, 0.16, 0.32, 0.55],
  LAND = TIMES.indexOf(0),
  FIELDS = [
    'hips',
    'up',
    'front',
    'bend',
    'head',
    'handL',
    'handR',
    'elbowL',
    'elbowR',
    'footL',
    'footR',
    'kneeL',
    'kneeR',
  ],
  F = Object.fromEntries(FIELDS.map((f, i) => [f, i * 3])),
  W = FIELDS.length * 3,
  add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k),
  sub = (a, b) => a.map((x, i) => x - b[i]),
  dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0),
  unit = v => v.map(x => x / (Math.hypot(...v) || 1)),
  inv = q => [-q[0], -q[1], -q[2], q[3]],
  smooth = u => ((u = Math.max(0, Math.min(1, u))), u * u * (3 - 2 * u)),
  DEG = 180 / Math.PI,
  UPPER = 0.292,
  FORE = 0.24;
const cache = {},
  load = id => (cache[id] ??= read(path.join(dir, 'data', id.split('_')[0].padStart(3, '0'), id + '.bvh')));

// ---- where everything is in a frame, in the world of the recording
function body(r, f) {
  f = Math.max(0, Math.min(r.n - 1, f));
  const q = p => r.turns.subarray(f * 60 + p * 4, f * 60 + p * 4 + 4),
    hip = [...r.hips.subarray(f * 3, f * 3 + 3)],
    chest = add(hip, turn(q(0), [0, 0.15, 0])),
    neck = add(chest, turn(q(10), [0, 0.4, 0])),
    o = { hip, chest, q, head: add(neck, turn(q(9), [0, 0.12, 0])), sides: [] };
  for (const s of [0, 1]) {
    const x = s ? 1 : -1,
      shoulder = add(chest, turn(q(10), [x * 0.185, 0.32, 0])),
      elbow = add(shoulder, turn(q(5 + s), [0, -UPPER, 0])),
      wrist = add(elbow, turn(q(7 + s), [0, -FORE, 0])),
      root = add(hip, turn(q(0), [x * 0.09, -0.02, 0])),
      knee = add(root, turn(q(1 + s), [0, -0.46, 0])),
      ankle = add(knee, turn(q(3 + s), [0, -0.385, 0])),
      foot = q(13 + s);
    o.sides[s] = { shoulder, elbow, wrist, root, knee, ankle, sole: Math.min(ankle[1] + turn(foot, [0, -0.085, 0.065])[1], ankle[1] + turn(foot, [0, -0.085, -0.13])[1]) }; // prettier-ignore
  }
  return o;
}
// ---- every moment in a recording at which a hand or a foot goes fast and then comes to its end
const found = new Map();
function hits(id) {
  if (found.has(id)) return found.get(id);
  const r = load(id),
    B = Array.from({ length: r.n }, (_, f) => body(r, f)),
    out = [];
  for (const s of [0, 1])
    for (const what of ['hand', 'foot']) {
      const at = f => (what === 'hand' ? sub(B[f].sides[s].wrist, B[f].chest) : B[f].sides[s].ankle),
        V = f => (f > 1 && f < r.n - 2 ? sub(at(f + 1), at(f - 1)).map(x => x * 30) : [0, 0, 0]),
        fast = B.map((_, f) => Math.hypot(...V(f)));
      let last = -99;
      for (let f = 36; f < r.n - 36; f++) {
        if (fast[f] < 3 || f - last < 14) continue;
        let top = true;
        for (let k = -8; k <= 8; k++) if (fast[f + k] > fast[f]) top = false;
        if (!top) continue;
        last = f;
        const way = unit(V(f));
        let e = f;
        while (e < f + 20 && dot(V(e), way) > 0.35 * fast[f]) e++;
        const d = turn(B[f - 15].q(10), [0, 0, -1]),
          ahead = unit([d[0], 0, d[2]]),
          right = [-ahead[2], 0, ahead[0]],
          S = B[e].sides[s],
          reach = dot(what === 'hand' ? sub(S.wrist, B[e].chest) : sub(S.ankle, B[e].hip), ahead),
          inwards = (s ? -1 : 1) * dot(way, right),
          on = dot(way, ahead),
          open = dot(unit(sub(S.shoulder, S.elbow)), unit(sub(S.wrist, S.elbow))) < -0.26,
          high = (what === 'hand' ? S.wrist : S.ankle)[1],
          line = unit(sub(S.wrist, B[f - 15].hip).map((x, i) => (i === 1 ? 0 : x))),
          lead = dot(sub(B[f - 15].sides[s].ankle, B[f - 15].sides[1 - s].ankle), line) > 0.06;
        const kind = what === 'foot' ? (reach > 0.1 && high > 0.45 && Math.abs(inwards) < 0.6 ? 'front' : '')
          : reach < 0.22 ? '' : way[1] > 0.62 ? 'under' : on > 0.72 && open ? (high < 1.17 ? 'low' : 'straight') : inwards > 0.5 ? 'hook' : ''; // prettier-ignore
        out.push({ id, s, at: e / 60, kind: kind && what + kind, fast: fast[f], high, reach, lead });
      }
    }
  found.set(id, out);
  return out;
}
// ---- a moment as one row of keys
// The turn that bent() of acting.js makes out of [bowed, leaning, turned], the other way about.
function bends(q) {
  const X = turn(q, [1, 0, 0]),
    Y = turn(q, [0, 1, 0]),
    Z = turn(q, [0, 0, 1]);
  return [Math.atan2(Z[1], Y[1]) * DEG, -Math.asin(Math.max(-1, Math.min(1, X[1]))) * DEG, Math.atan2(X[2], X[0]) * DEG]; // prettier-ignore
}
const SWAP = { handL: 'handR', handR: 'handL', elbowL: 'elbowR', elbowR: 'elbowL', footL: 'footR', footR: 'footL', kneeL: 'kneeR', kneeR: 'kneeL' }; // prettier-ignore
function mirrored(row, n) {
  const o = new Float64Array(row.length);
  for (let k = 0; k < n; k++)
    for (const f of FIELDS) {
      const a = k * W + F[SWAP[f] ?? f],
        b = k * W + F[f],
        turns = f === 'bend' || f === 'head';
      o[b] = row[a] * (turns ? 1 : -1);
      o[b + 1] = row[a + 1] * (turns ? -1 : 1);
      o[b + 2] = row[a + 2] * (turns ? -1 : 1);
    }
  return o;
}
// frames: which to take; yaw: which way is straight ahead; floor: the lowest sole is on the ground, or (air) the lowest of them all.
function row(r, frames, yaw, { air, from = frames[0] } = {}) {
  const R = [0, -Math.sin(yaw / 2), 0, Math.cos(yaw / 2)],
    o0 = body(r, from).hip,
    out = new Float64Array(frames.length * W),
    own = v => [v[0], v[1], -v[2]], // right, up, forwards
    B = frames.map(f => body(r, f)),
    low = Math.min(...B.flatMap(b => b.sides.map(s => s.sole)));
  B.forEach((b, k) => {
    const floor = air ? low : Math.min(b.sides[0].sole, b.sides[1].sole),
      at = v => own(turn(R, [v[0] - o0[0], v[1] - floor, v[2] - o0[2]])),
      way = v => own(turn(R, v)),
      put = (f, v) => v.forEach((x, i) => (out[k * W + F[f] + i] = x)),
      q0 = b.q(0),
      qc = b.q(10),
      seen = (q, v) => own(turn(inv(q), v));
    put('hips', at(b.hip));
    put('up', way(turn(q0, [0, 1, 0])));
    put('front', way(turn(q0, [0, 0, -1])));
    // the chest and the head are drawn a moment late by acting.js, so here they are taken a moment early
    put('bend', bends(mul(inv(q0), qc)));
    put('head', bends(mul(inv(qc), b.q(9))));
    for (const s of [0, 1]) {
      const S = b.sides[s],
        n = s ? 'R' : 'L',
        pole = (a, j, e, l) => sub(j, add(a, sub(e, a), l));
      put('hand' + n, at(S.wrist));
      put('elbow' + n, seen(qc, pole(S.shoulder, S.elbow, S.wrist, UPPER / (UPPER + FORE))).map(x => x * 10)); // prettier-ignore
      const f = at(S.ankle);
      f[1] = Math.max(0, f[1] - 0.085);
      put('foot' + n, f);
      put(
        'knee' + n,
        seen(q0, pole(S.root, S.knee, S.ankle, 0.46 / 0.845)).map(x => x * 10),
      );
    }
  });
  // a turn of more than half a round is not one, between two keys
  for (const f of ['bend', 'head']) for (let k = 1; k < frames.length; k++) for (let c = 0; c < 3; c++) {
    const i = k * W + F[f] + c;
    out[i] -= 360 * Math.round((out[i] - out[i - W]) / 360);
  } // prettier-ignore
  // a foot that stands, stands: where it was at the key before
  for (const f of ['footL', 'footR'])
    for (let k = 0; k < frames.length; k++) {
      const i = k * W + F[f];
      if (out[i + 1] > (air ? 0.09 : 0.05)) continue;
      out[i + 1] = 0;
      if (k && out[i - W + 1] === 0 && Math.hypot(out[i] - out[i - W], out[i + 2] - out[i - W + 2]) < 0.07) ((out[i] = out[i - W]), (out[i + 2] = out[i - W + 2])); // prettier-ignore
    }
  return out;
}
const point = (b, s, by) => (by === 'fist' || by === 'edge' || by === 'arm' ? b.sides[s].wrist : by === 'elbow' ? b.sides[s].elbow : by === 'knee' ? b.sides[s].knee : by === 'head' ? b.head : b.sides[s].ankle), // prettier-ignore
  headway = (r, a, b) => {
    let x = 0,
      z = 0;
    for (let f = a; f <= b; f += 3) {
      const d = turn(body(r, f).q(9), [0, 0, -1]),
        l = Math.hypot(d[0], d[2]) || 1;
      x += d[0] / l;
      z += d[2] / l;
    }
    return Math.atan2(-x, -z);
  };
function cut({ id, s, at }, K) {
  const r = load(id),
    f = Math.round(at * 60),
    a = Math.max(0, f + Math.round(TIMES[0] * 60)),
    frames = TIMES.map(t => Math.max(0, Math.min(r.n - 1, f + Math.round((K.back ? -Math.abs(t) : t) * 60)))),
    P = point(body(r, f), s, K.by),
    H = body(r, a).hip,
    yaw = /arm|head|knee/.test(K.by) ? headway(r, a, f) : Math.atan2(H[0] - P[0], H[2] - P[2]),
    o = row(r, frames, yaw, { air: K.air });
  return s ? o : mirrored(o, TIMES.length);
}
// So many of them: the most ordinary one first, and then each as unlike the others as can be, but none that is far out.
function pick(L, n) {
  const D = (a, b) => { let s = 0; for (let k = 2; k < 9; k++) for (const f of ['hips', 'handL', 'handR', 'footL', 'footR']) for (let c = 0; c < 3; c++) s += (a.o[k * W + F[f] + c] - b.o[k * W + F[f] + c]) ** 2; return Math.sqrt(s); }, // prettier-ignore
    far = L.map(a => L.map(b => D(a, b)).sort((x, y) => x - y)[L.length >> 1]),
    mid = [...far].sort((x, y) => x - y)[L.length >> 1],
    ok = L.filter((_, i) => far[i] <= mid * 1.35),
    got = [L[far.indexOf(Math.min(...far))]];
  while (got.length < Math.min(n, ok.length)) {
    let best = null,
      most = -1;
    for (const a of ok) {
      const d = Math.min(...got.map(g => D(a, g))) * (got.filter(g => g.id === a.id).length > 1 ? 0.3 : 1);
      if (d > most) ((most = d), (best = a));
    }
    if (!most) break;
    got.push(best);
  }
  return got;
}

// ---- what is made out of them by hand
const at = (o, k, f) => [0, 1, 2].map(c => o[k * W + F[f] + c]),
  put = (o, k, f, v) => v.forEach((x, c) => (o[k * W + F[f] + c] = x)),
  // a value at each of TIMES out of a few keys [time, ...numbers]
  through = (list, t) => {
    let i = 0;
    while (i < list.length - 2 && list[i + 1][0] <= t) i++;
    const [a, b] = [list[i], list[i + 1]],
      k = smooth((t - a[0]) / (b[0] - a[0]));
    return a.slice(1).map((x, c) => x + (b[c + 1] - x) * k);
  };
const about = (axis, a) => ((a /= 2 * DEG), [...axis.map(x => x * Math.sin(a)), Math.cos(a)]),
  flip = v => [v[0], v[1], -v[2]];
// The chest of a key: where its middle is and how it is turned, [to the right, up, backwards].
function chestOf(o, k) {
  const Y = unit(flip(at(o, k, 'up'))),
    f = flip(at(o, k, 'front')),
    Z = unit(add(f, Y, -dot(f, Y)).map(x => -x)),
    X = [Y[1] * Z[2] - Y[2] * Z[1], Y[2] * Z[0] - Y[0] * Z[2], Y[0] * Z[1] - Y[1] * Z[0]],
    [bow, lean, by] = at(o, k, 'bend'),
    q = mul(mul(about([0, 1, 0], -by), about([0, 0, 1], -lean)), about([1, 0, 0], -bow)),
    out = v => { const w = turn(q, v); return [0, 1, 2].map(c => X[c] * w[0] + Y[c] * w[1] + Z[c] * w[2]); }, // prettier-ignore
    hip = flip(at(o, k, 'hips'));
  return { at: add(hip, Y, 0.15), out, back: v => { const w = [dot(X, v), dot(Y, v), dot(Z, v)]; return turn(inv(q), w); } }; // prettier-ignore
}
// The right arm folded: upper: which way the elbow is from the shoulder; hand: which way the fist is from the elbow; both [right, up, forwards] as the other
// one stands. far: how far apart shoulder and fist stay, folded as an arm folds.
function folded(o, k, upper, hand) {
  const C = chestOf(o, k),
    S = add(C.at, C.out([0.185, 0.32, 0])),
    E = add(S, unit(flip(upper)), UPPER),
    H = add(E, unit(flip(hand)), FORE),
    pole = C.back(sub(E, add(S, sub(H, S), UPPER / (UPPER + FORE))));
  put(o, k, 'handR', flip(H));
  put(
    o,
    k,
    'elbowR',
    flip(pole).map(x => x * 10),
  );
}
// time, upper arm, forearm
const ARMS = {
  elbow: [
    [-0.4, 0.55, -0.8, 0.1, -0.3, 0.7, 0.65],
    [-0.18, 0.95, -0.1, -0.05, -0.55, 0.2, 0.8],
    [-0.04, 0.55, 0.06, 0.8, -0.95, 0.05, 0.05],
    [0, 0.12, 0.08, 1, -0.9, 0, -0.35],
    [0.1, -0.5, 0.05, 0.85, -0.6, 0.05, -0.75],
    [0.32, 0.1, -0.75, 0.6, -0.4, 0.8, 0.3],
    [0.55, 0.4, -0.88, 0.2, -0.35, 0.7, 0.6],
  ],
  elbowup: [
    [-0.4, 0.4, -0.9, 0, -0.2, 0.5, 0.8],
    [-0.18, 0.3, -0.95, -0.25, -0.1, 0.35, 0.9],
    [-0.06, 0.2, -0.35, 0.9, -0.15, 0.95, -0.1],
    [0, 0.08, 0.4, 0.92, -0.1, 0.6, -0.8],
    [0.1, -0.02, 0.85, 0.5, -0.05, -0.1, -1],
    [0.32, 0.25, -0.5, 0.8, -0.3, 0.9, 0.1],
    [0.55, 0.4, -0.88, 0.2, -0.35, 0.7, 0.6],
  ],
  elbowdown: [
    [-0.4, 0.5, -0.8, 0.2, -0.3, 0.8, 0.5],
    [-0.18, 0.6, 0.78, 0.1, -0.7, -0.05, 0.5],
    [-0.05, 0.35, 0.55, 0.75, -0.75, 0.3, -0.5],
    [0, 0.12, 0.2, 0.97, -0.7, 0.45, -0.55],
    [0.12, -0.3, -0.6, 0.75, -0.55, 0.8, -0.2],
    [0.32, 0.1, -0.85, 0.5, -0.4, 0.8, 0.4],
    [0.55, 0.4, -0.88, 0.2, -0.35, 0.7, 0.6],
  ],
  elbowback: [
    [-0.4, 0.4, -0.85, 0.3, -0.3, 0.8, 0.5],
    [-0.18, 0.05, 0, 1, -0.2, 0.15, 0.97],
    [0, 0.3, -0.12, -0.95, -0.05, 0.15, 1],
    [0.12, 0.35, -0.3, -0.85, -0.1, 0.25, 0.95],
    [0.32, 0.4, -0.85, 0, -0.3, 0.6, 0.75],
    [0.55, 0.4, -0.88, 0.2, -0.35, 0.7, 0.6],
  ],
  // the back comes round first, and the elbow last of all
  spinelbow: [
    [-0.4, 0.4, -0.85, 0.3, -0.3, 0.8, 0.5],
    [-0.18, 0.35, -0.1, -0.9, 0.55, 0.1, -0.3],
    [-0.06, -0.6, 0.08, 0.45, 0.9, 0.05, -0.1],
    [0, -0.05, 0.1, 1, 0.75, 0.02, -0.6],
    [0.08, 0.6, 0.08, 0.75, 0.35, 0.05, -0.9],
    [0.32, 0.6, -0.75, 0.2, -0.2, 0.7, 0.7],
    [0.55, 0.4, -0.88, 0.2, -0.35, 0.7, 0.6],
  ],
};
const MORE = {
  legkick(o) {
    // the same turn of the hips, into the thigh instead of the head: the foot goes less high, and the body stays more upright
    TIMES.forEach((t, k) => {
      const f = at(o, k, 'footR'),
        l = 0.42 + 0.58 * smooth((0.35 - f[1]) / 0.35),
        up = at(o, k, 'up');
      put(o, k, 'footR', [f[0], f[1] * l, f[2]]);
      put(o, k, 'up', unit([up[0] * 0.6, up[1], up[2] * 0.6 + 0.05]));
    });
  },
  knee(o) {
    TIMES.forEach((t, k) => {
      const w = Math.exp(-((t / 0.12) ** 2)),
        h = at(o, k, 'hips'),
        up = at(o, k, 'up'),
        [r] = through([[-0.55, 0], [-0.28, 1], [0.1, 1], [0.45, 0]], t), // prettier-ignore
        grab = through([[-0.55, 1.4, 0.3], [-0.28, 1.5, 0.52], [-0.1, 1.42, 0.46], [0, 1.2, 0.36], [0.16, 1.25, 0.36], [0.55, 1.4, 0.3]], t); // prettier-ignore
      // the hips go with it and the back leans away; both hands have hold of a neck and pull it down
      put(o, k, 'hips', [h[0], h[1] + 0.02 * w, h[2] + 0.16 * w]);
      put(o, k, 'up', unit([up[0] * 0.5, up[1], up[2] - 0.2 * w]));
      for (const [f, x] of [['handL', -0.1], ['handR', 0.1]]) put(o, k, f, add(at(o, k, f).map(v => v * (1 - r)), [x, grab[0], h[2] + grab[1]], r)); // prettier-ignore
      // the shin stays folded under it
      const foot = at(o, k, 'footR');
      put(o, k, 'footR', [foot[0], foot[1], foot[2] - 0.12 * w]);
    });
  },
  spinelbow(o) {
    const turned = [[-0.55, 0], [-0.4, 25], [-0.28, 75], [-0.18, 125], [-0.1, 165], [-0.04, 192], [0, 205], [0.06, 228], [0.16, 270], [0.32, 325], [0.55, 360]], // prettier-ignore
      L = at(o, 0, 'footL'),
      R = at(o, 0, 'footR'),
      ahead = L[2] > R[2] ? [L, R] : [[R[0] - 0.24, 0, R[2]], [L[0] + 0.24, 0, L[2]]], // prettier-ignore
      up = at(o, 0, 'up'),
      front = at(o, 0, 'front'),
      bend = at(o, 0, 'bend'),
      hand = at(o, 0, 'handL'),
      pole = at(o, 0, 'elbowL'),
      h0 = at(o, 0, 'hips');
    TIMES.forEach((t, k) => {
      const by = turned[k][1],
        q = about([0, 1, 0], -by),
        round = v => flip(turn(q, flip(v))),
        go = 0.46 * smooth((t + 0.5) / 0.5),
        hips = [0.02, h0[1] - 0.05 * Math.sin((Math.PI * (t + 0.55)) / 1.1), h0[2] + go];
      put(o, k, 'hips', hips);
      put(o, k, 'up', round([up[0] * 0.5, up[1], up[2] * 0.6]));
      put(o, k, 'front', round(front));
      put(o, k, 'bend', [bend[0], bend[1], bend[2] + 26 * Math.exp(-(((t + 0.1) / 0.18) ** 2))]);
      // they look over their shoulder at whom it is for, before it comes
      put(o, k, 'head', [0, 0, through([[-0.55, 0], [-0.4, -20], [-0.26, -55], [-0.2, 40], [-0.1, 70], [0, 62], [0.2, 40], [0.55, 0]], t)[0]]); // prettier-ignore
      put(o, k, 'handL', add(hips, round(sub(hand, h0))));
      put(o, k, 'elbowL', pole);
      // the foot in front steps across, they turn on it, and the other one comes round behind them to the front
      const l = through([[-0.5, ...ahead[0]], [-0.28, 0.16, 0, 0.42], [0.2, 0.16, 0, 0.42], [0.5, ahead[0][0], 0, ahead[0][2] + go]], t), // prettier-ignore
        r = through([[-0.3, ...ahead[1]], [-0.06, -0.2, 0, 0.74], [0.12, -0.2, 0, 0.74], [0.4, ahead[1][0], 0, ahead[1][2] + go]], t), // prettier-ignore
        step = (a, b) => (t > a && t < b ? 0.05 * Math.sin((Math.PI * (t - a)) / (b - a)) : 0);
      put(o, k, 'footL', [l[0], step(-0.5, -0.28) + step(0.2, 0.5), l[2]]);
      put(o, k, 'footR', [r[0], step(-0.3, -0.06) + step(0.12, 0.4), r[2]]);
      put(o, k, 'kneeL', [0, 0, 1]);
      put(o, k, 'kneeR', [0, 0, 1]);
    });
  },
  elbowback(o) {
    // from the stance they are in: a step back and a turn of the chest towards whoever has hold of them from behind
    const keep = Object.fromEntries(FIELDS.map(f => [f, at(o, 0, f)])),
      back = keep.footR[2] < keep.footL[2] ? 'footR' : 'footL';
    TIMES.forEach((t, k) => {
      for (const f of FIELDS) put(o, k, f, keep[f]);
      const w = smooth((t + 0.25) / 0.25) * (1 - smooth((t - 0.1) / 0.4)),
        load = Math.exp(-(((t + 0.2) / 0.1) ** 2));
      put(o, k, 'hips', add(keep.hips, [0.02, -0.05, -0.14], w));
      put(o, k, 'up', unit(add(keep.up, [0.05, 0, -0.12], w)));
      put(
        o,
        k,
        'bend',
        add(keep.bend, [-2, 6, 40], w).map((x, c) => (c === 2 ? x - 22 * load : x)),
      );
      put(o, k, 'head', add(keep.head, [4, 0, 50], w));
      const s = smooth((t + 0.28) / 0.25) * (1 - smooth((t - 0.2) / 0.3));
      put(o, k, back, [keep[back][0], 0.05 * 4 * s * (1 - s), keep[back][2] - 0.16 * s]);
    });
  },
};
// ---- all of them
const out = {},
  blobs = [];
let from = 0;
for (const [name, K] of Object.entries(BLOWS)) {
  const S = K.like ? { ...BLOWS[K.like], take: K.take } : K,
    all = S.at
      ? S.at.map(a => { const [id, s, t] = a.split(':'); return { id, s: +s, at: +t }; }) // prettier-ignore
      : S.from.flatMap(id => hits(id)).filter(h => h.kind === (S.by === 'fist' ? 'hand' : 'foot') + S.kind && h.high > S.high[0] && h.high < S.high[1] && h.fast > S.fast && (S.lead === undefined || h.lead === S.lead) && (!S.reach || (h.reach > S.reach[0] && h.reach < S.reach[1]))), // prettier-ignore
    L = all.map(h => ({ ...h, o: cut(h, S) })),
    got = pick(L, K.take);
  for (const g of got) {
    g.o = Float64Array.from(g.o);
    MORE[K.more]?.(g.o);
    if (ARMS[K.more]) TIMES.forEach((t, k) => { const a = through(ARMS[K.more], t); folded(g.o, k, a.slice(0, 3), a.slice(3)); }); // prettier-ignore
  }
  // the most that stands in any of them, for each field, so that whole numbers of two bytes hold them
  out[name] = { by: K.by, ...(K.both && { both: 1 }), ...(K.air && { air: 1 }), n: got.length, at: from };
  for (const g of got) blobs.push(g.o);
  from += got.length;
  console.log(name.padEnd(12), `${L.length} found, ${got.length} kept: ${got.map(g => `${g.id}@${g.at.toFixed(2)}${g.s ? '' : 'l'}`).join(' ')}`); // prettier-ignore
}
const guards = {},
  STILL = 7;
for (const [name, list] of Object.entries(GUARDS)) {
  guards[name] = { n: list.length, at: from };
  for (const g of list) {
    const [id, a, long] = g.split(':'),
      r = load(id),
      f = Math.round(a * 60),
      n = Math.round(long * 60),
      frames = Array.from(
        { length: STILL },
        (_, k) => f + Math.round((n * (1 - Math.cos((2 * Math.PI * k) / STILL))) / 2),
      ), // there and back again
      o = row(r, frames, headway(r, f, f + n)),
      full = new Float64Array(TIMES.length * W),
      lead = at(o, 0, 'footL')[2] - at(o, 0, 'footR')[2];
    // everybody with the left foot in front; and feet that shuffled while they were recorded stand still
    const own = lead > 0 ? o : mirrored(o, STILL);
    for (const c of ['footL', 'footR']) for (let k = 0; k < STILL; k++) put(own, k, c, [at(own, 0, c)[0], 0, at(own, 0, c)[2]]); // prettier-ignore
    full.set(own);
    blobs.push(full);
    from++;
  }
}
const size = F2 => (/bend|head/.test(F2) ? 100 : 8000), // whole numbers: hundredths of a degree, eighths of a millimetre
  raw = Int16Array.from(blobs.flatMap(b => [...b].map((x, i) => Math.max(-32767, Math.min(32767, Math.round(x * size(FIELDS[((i % W) / 3) | 0]))))))); // prettier-ignore
fs.writeFileSync(
  new URL('../blows-data.js', import.meta.url),
  `// Made by base/tools/blows.mjs, mostly from recordings of Carnegie Mellon University's motion capture library (mocap.cs.cmu.edu, made with funding from NSF EIA-0196217). See base/moves.md. Do not edit.\nexport const TIMES = ${JSON.stringify(TIMES)};\nexport const FIELDS = ${JSON.stringify(FIELDS)};\nexport const BLOWS = ${JSON.stringify(out)};\nexport const GUARDS = ${JSON.stringify(guards)};\nexport const STILL = ${STILL};\nexport const KEYS = '${Buffer.from(raw.buffer).toString('base64')}';\n`, // prettier-ignore
);
console.log(from, 'versions,', Math.round((raw.length * 8) / 3 / 1024), 'KB', LAND, look ?? '');

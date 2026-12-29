// Reads a motion capture recording (.bvh, with the joint names of Carnegie Mellon's library) as poses of our own sixteen parts: base/moves.js. For takes.mjs.
// Their body is in its rest pose in the first frame (arms straight out to the sides) and faces +z; ours faces -z and lets its arms hang.
import fs from 'node:fs';
export const mul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ],
  inv = q => [-q[0], -q[1], -q[2], q[3]],
  turn = (q, v) => {
    const [x, y, z, w] = q,
      a = 2 * (y * v[2] - z * v[1]),
      b = 2 * (z * v[0] - x * v[2]),
      c = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a];
  },
  unit = v => {
    const l = Math.hypot(...v) || 1;
    return v.map(x => x / l);
  },
  between = (a, b) =>
    unit([
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
      1 + a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    ]),
  // a turn as an axis times an angle, and back
  log = q => {
    const s = q[3] < 0 ? -1 : 1,
      l = Math.hypot(q[0], q[1], q[2]),
      k = l < 1e-9 ? 2 : (2 * Math.atan2(l, q[3] * s)) / l;
    return [q[0] * k * s, q[1] * k * s, q[2] * k * s];
  },
  exp = v => {
    const l = Math.hypot(...v),
      k = l < 1e-9 ? 0.5 : Math.sin(l / 2) / l;
    return [v[0] * k, v[1] * k, v[2] * k, Math.cos(l / 2)];
  };
const flip = v => [-v[0], v[1], -v[2]],
  flipQ = q => [-q[0], q[1], -q[2], q[3]],
  DEG = Math.PI / 360;
// ours: their joint, the joint at its far end, which way it points at rest
const FIT = [
  ['Hips'],
  ['LeftUpLeg', 'LeftLeg', [0, -1, 0]],
  ['RightUpLeg', 'RightLeg', [0, -1, 0]],
  ['LeftLeg', 'LeftFoot', [0, -1, 0]],
  ['RightLeg', 'RightFoot', [0, -1, 0]],
  ['LeftArm', 'LeftForeArm', [-0.1, -0.995, 0]],
  ['RightArm', 'RightForeArm', [0.1, -0.995, 0]],
  ['LeftForeArm', 'LeftHand', [-0.04, -0.999, 0]],
  ['RightForeArm', 'RightHand', [0.04, -0.999, 0]],
  ['Head'],
  ['Spine1'],
  ['LeftHand', 'LeftHandIndex1', [0, -1, 0]],
  ['RightHand', 'RightHandIndex1', [0, -1, 0]],
  ['LeftFoot'],
  ['RightFoot'],
];
// The whole of it at `fps` frames a second: { n, fps, hips: where the hips are in metres of our size, turns: 15 x 4 for each frame }.
export function read(file, fps = 60) {
  const s = fs.readFileSync(file, 'latin1'),
    cut = s.indexOf('MOTION'),
    J = [],
    stack = [];
  let width = 0;
  for (const line of s.slice(0, cut).split('\n')) {
    const w = line.trim().split(/\s+/);
    if (w[0] === 'ROOT' || w[0] === 'JOINT')
      stack.push(J.push({ name: w[1], up: stack.at(-1) ?? -1, off: [0, 0, 0] }) - 1);
    else if (w[0] === 'End') stack.push(-9);
    else if (w[0] === 'OFFSET' && stack.at(-1) >= 0) J[stack.at(-1)].off = w.slice(1, 4).map(Number);
    else if (w[0] === 'CHANNELS') {
      Object.assign(J[stack.at(-1)], { at: width, way: w.slice(2) });
      width += +w[1];
    } else if (w[0] === '}') stack.pop();
  }
  const rows = s.slice(cut).split('\n'),
    dt = +rows[2].split(':')[1],
    data = rows.slice(3).filter(r => r.length > width),
    id = Object.fromEntries(J.map((j, i) => [j.name, i]));
  const world = row => {
    const v = row.trim().split(/\s+/).map(Number),
      Q = [],
      P = [];
    J.forEach((j, i) => {
      let q = [0, 0, 0, 1],
        p = j.off;
      j.way.forEach((w, k) => {
        const x = v[j.at + k];
        if (w.endsWith('position')) (p = [...p])['XYZ'.indexOf(w[0])] += x;
        else {
          const a = x * DEG,
            t = [0, 0, 0, Math.cos(a)];
          t['XYZ'.indexOf(w[0])] = Math.sin(a);
          q = mul(q, t);
        }
      });
      Q[i] = j.up < 0 ? q : mul(Q[j.up], q);
      const r = j.up < 0 ? p : turn(Q[j.up], p);
      P[i] = j.up < 0 ? r : r.map((x, c) => x + P[j.up][c]);
    });
    return { Q, P };
  };
  const R = world(data[0]),
    fit = FIT.map(([a, b, d]) => {
      const back = inv(flipQ(R.Q[id[a]]));
      if (!d) return { a: id[a], back };
      const far = unit(flip(R.P[id[b]].map((x, c) => x - R.P[id[a]][c])));
      return { a: id[a], back: mul(back, between(unit(d), far)) };
    }),
    size = 0.845 / (R.P[id.LeftUpLeg][1] - R.P[id.LeftFoot][1]),
    step = 1 / fps / dt,
    n = Math.max(0, Math.floor((data.length - 2) / step)),
    hips = new Float32Array(n * 3),
    turns = new Float32Array(n * 60);
  for (let f = 0; f < n; f++) {
    const W = world(data[1 + Math.round(f * step)]);
    flip(W.P[0]).forEach((x, c) => (hips[f * 3 + c] = x * size));
    fit.forEach((b, i) => {
      const q = unit(mul(flipQ(W.Q[b.a]), b.back));
      let d = 1;
      if (f) for (let c = (d = 0); c < 4; c++) d += q[c] * turns[(f - 1) * 60 + i * 4 + c];
      for (let c = 0; c < 4; c++) turns[f * 60 + i * 4 + c] = d < 0 ? -q[c] : q[c];
    });
  }
  return { n, fps, hips, turns };
}

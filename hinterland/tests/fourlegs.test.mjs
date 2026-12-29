// The animals on four legs (base/fourlegs.js, rig.js, doings.js): their feet stay where they are put, their legs do not stretch, and their bodies are whole.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MENAGERIE } from '../../base/menagerie.js';
import { Gait } from '../../base/fourlegs.js';
import { skinned, AT } from '../../base/rig.js';
import { DOINGS } from '../../base/doings.js';
import { PACES, paceOf, sped } from '../../base/paces.js';

const { hypot, abs, max, min } = Math,
  DT = 1 / 60,
  rough = (x, z) => 0.05 * Math.sin(x * 1.3) + 0.06 * Math.sin(z * 0.9),
  beast = o => ({ x: 0, z: 0, y: 0, yaw: 0, v: 0, size: 1, seed: 0.37, low: 0, look: 0, lie: 0, tip: 0, tail: 0.2, ...o });
// plays `do(o, t)` for so many seconds and calls see(gait, state, o, t)
const play = (kind, act, T, see, h = () => 0) => {
  const g = new Gait(MENAGERIE[kind][0], h),
    o = beast({ kind });
  let S;
  for (let t = 0; t < T; t += DT) {
    act(o, t);
    o.x -= Math.sin(o.yaw) * o.v * DT;
    o.z -= Math.cos(o.yaw) * o.v * DT;
    o.y = h(o.x, o.z);
    S = g.pose(o, t + 1, S);
    see(g, S, o, t);
  }
};
const tip = (g, i) => {
  // where the tip of a foot is, by its last bone
  const rig = g.rig,
    b = (i < 2 ? 'hoof' : 'toe') + (i % 2),
    e = (i < 2 ? 'tipF' : 'tipH') + (i % 2),
    v = rig.J[e].map((q, j) => q - rig.J[b][j]),
    [x, y, z, w] = g.Q[AT[b]],
    a = 2 * (y * v[2] - z * v[1]), c = 2 * (z * v[0] - x * v[2]), d = 2 * (x * v[1] - y * v[0]), // prettier-ignore
    p = g.P[AT[b]];
  return [p[0] + v[0] + w * a + y * d - z * c, p[1] + v[1] + w * c + z * a - x * d, p[2] + v[2] + w * d + x * c - y * a];
};

test('a foot that is down does not slide, at any speed, on rough ground', () => {
  for (const kind in MENAGERIE) {
    const { top } = PACES[kind],
      H = MENAGERIE[kind][0].H;
    for (const v of [0.8 * Math.sqrt(H), top * 0.3, top * 0.8]) {
      const was = [];
      let all = 0,
        slid = 0,
        worst = 0;
      play(kind, o => (o.v = v), 3, (g, S, o, t) => {
        for (let i = 0; i < 4; i++) {
          const p = tip(g, i),
            w = [o.x + p[0], o.z + p[2]];
          if (t > 1 && S.feet[i].down && was[i]?.down && was[i].at === S.feet[i].x) {
            const d = hypot(w[0] - was[i].w[0], w[1] - was[i].w[1]);
            all++;
            if (d > 0.03 * H) slid++;
            worst = max(worst, d);
          }
          was[i] = { down: S.feet[i].down, w, at: S.feet[i].x };
        }
      }, rough); // prettier-ignore
      assert.ok(slid <= all * 0.06, `${kind} at ${v.toFixed(1)}: ${slid} of ${all} slid, by up to ${(worst / H).toFixed(3)}`);
    }
  }
});
test('legs keep their length, and nothing jumps, whatever it does', () => {
  for (const kind of ['deer', 'wolf', 'bear', 'horse', 'cat', 'sheep', 'rabbit'])
    for (const doing in DOINGS) {
      const was = new Map();
      play(kind, (o, t) => Object.assign(o, t > 0.5 && t < 4 ? { doing, did: t - 0.5, long: 3.5, side: 1 } : { doing: undefined }), 5, (g, S, o, t) => {
        const { J, H } = g.rig,
          P = b => g.P[AT[b]];
        for (const [a, b] of [['arm0', 'fore0'], ['fore0', 'cannon0'], ['thigh1', 'shin1'], ['shin1', 'shank1'], ['neck', 'nape'], ['nape', 'head']]) { // prettier-ignore
          const now = hypot(...P(a).map((v, i) => v - P(b)[i])),
            made = hypot(...J[a].map((v, i) => v - J[b][i]));
          assert.ok(abs(now - made) < 1e-3 * H + 1e-4, `${kind} ${doing}: ${a} to ${b}`);
        }
        for (const b of ['head', 'pelvis', 'shank0', 'cannon1', 'tail3']) {
          const p = P(b);
          assert.ok(p.every(Number.isFinite), `${kind} ${doing} ${b}`);
          const q = was.get(b),
            d = q ? hypot(...p.map((v, i) => v - q[i])) : 0;
          assert.ok(d < 0.2 * H, `${kind} ${doing}: ${b} jumps ${(d / H).toFixed(2)} at ${t.toFixed(2)}`);
          was.set(b, [...p]);
        }
      }); // prettier-ignore
    }
});
test('whoever grazes or drinks gets its lips to the ground, or to the water', () => {
  for (const kind in MENAGERIE)
    for (const water of [undefined, 0.12]) {
      let end;
      play(kind, (o, t) => Object.assign(o, { low: min(1, t), doing: 'drink', water: water && water * MENAGERIE[kind][0].H }), 6, g => {
        const { nose, J, H } = g.rig,
          v = nose.map((q, i) => q - J.head[i]),
          [x, y, z, w] = g.Q[AT.head],
          a = 2 * (y * v[2] - z * v[1]), c = 2 * (z * v[0] - x * v[2]), d = 2 * (x * v[1] - y * v[0]); // prettier-ignore
        end = (g.P[AT.head][1] + v[1] + w * c + z * a - x * d) / H;
      }); // prettier-ignore
      assert.ok(abs(end - (water ?? 0)) < 0.07, `${kind}: ${end.toFixed(3)} instead of ${water ?? 0}`);
    }
});
test('the skin is one closed surface', () => {
  for (const kind of ['deer', 'bear']) {
    const g = skinned(MENAGERIE[kind][0], { coarse: true }),
      I = g.index.array,
      n = new Map();
    for (let i = 0; i < I.length; i += 3)
      for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { // prettier-ignore
        const k = min(I[i + a], I[i + b]) + ' ' + max(I[i + a], I[i + b]);
        n.set(k, (n.get(k) ?? 0) + 1);
      }
    const open = [...n.values()].filter(v => v === 1).length;
    assert.ok(open < n.size * 0.07, `${kind}: ${open} of ${n.size} edges open`); // the ears are, and horns at the root
  }
});
test('no leg is lost on the way to its foot, near or far away', () => {
  for (const kind in MENAGERIE)
    for (const coarse of [true, false]) {
      if (!coarse && kind !== 'deer') continue;
      const rig = MENAGERIE[kind][0],
        p = skinned(rig, { coarse }).attributes.position,
        steps = 12;
      for (const [a, b] of [['cannon0', 'hoof0'], ['shank1', 'toe1']]) { // prettier-ignore
        const [y0, y1] = [rig.J[b][1], rig.J[a][1]].sort((x, y) => x - y),
          x = rig.J[a][0],
          seen = new Set();
        for (let i = 0; i < p.count; i++)
          if (abs(p.getX(i) - x) < 0.08 * rig.H) seen.add(Math.floor(((p.getY(i) - y0) / (y1 - y0)) * steps));
        let gap = 0;
        for (let k = 0, g = 0; k < steps; k++) (g = seen.has(k) ? 0 : g + 1), (gap = max(gap, g)); // prettier-ignore
        assert.ok(gap < 6, `${kind} ${coarse ? 'far' : 'near'}: nothing between ${a} and ${b}`);
      }
    }
});
test('each has its own pace, near that of its kind', () => {
  for (const kind in MENAGERIE) assert.ok(PACES[kind], kind);
  const l = Array.from({ length: 4000 }, (_, i) => paceOf('fox', i / 4000)),
    top = PACES.fox.top,
    joes = l.filter(p => p.joe).length;
  assert.ok(l.every(p => p.joe || abs(p.top / top - 1) <= 0.126));
  assert.ok(joes > 0 && joes < 25, `${joes} Reckless Joes`);
  let v = 0;
  for (let t = 0; t < 1; t += DT) v = sped(PACES.wolf, v, 99, DT);
  assert.ok(v > 5 && v < 9.1, `a wolf at ${v} after a second`);
});

test('no skin has a hole in it, near or far', () => {
  for (const kind in MENAGERIE)
    for (const rig of MENAGERIE[kind])
      for (const coarse of [false, true]) {
        const g = skinned(rig, { coarse }),
          I = g.index.array,
          sides = new Map();
        for (let t = 0; t < g.userData.closed; t += 3)
          for (let j = 0; j < 3; j++) {
            const a = I[t + j],
              b = I[t + ((j + 1) % 3)],
              q = min(a, b) * 1e6 + max(a, b);
            sides.set(q, (sides.get(q) ?? 0) + (a < b ? 1 : -1));
          }
        assert.equal([...sides.values()].filter(v => v).length, 0, `${kind} ${coarse ? 'far' : 'near'}`);
      }
});

test('whoever drinks or grazes gets its lips there by bending its forelegs, and not by putting its head through its body', () => {
  const dt = 1 / 30,
    turned = ([x, y, z, w], v) => {
      const a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); // prettier-ignore
      return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a];
    };
  for (const kind in MENAGERIE) {
    const rig = MENAGERIE[kind][0],
      { H, J } = rig,
      trunk = rig.lofts.filter(l => l.part === 'trunk'),
      face = rig.lofts.filter(l => l.part === 'head').flatMap(l => l.l.flatMap(({ p: [, y, z, a, b, w] }) => [[w, y, z], [0, y - b, z], [0, y + a, z]])), // prettier-ignore
      placed = (g, b, p) => turned(g.Q[AT[b]], p.map((v, i) => v - J[b][i])).map((v, i) => v + g.P[AT[b]][i]);
    for (const [doing, water, slope] of [['graze', undefined, 0], ['drink', 0, 0], ['drink', -0.12 * H, 0], ['drink', -0.2 * H, 0.35]]) { // prettier-ignore
      const g = new Gait(rig, (x, z) => slope * z),
        o = beast({ kind });
      let S,
        into = 9;
      for (let t = 0; t < 5; t += dt) {
        if (t > 0.5) Object.assign(o, { doing, did: t - 0.5, water });
        S = g.pose(o, t + 1, S);
        const [x, y, z, w] = g.Q[AT.chest];
        for (const p of face) {
          const q = turned([-x, -y, -z, w], placed(g, 'head', p).map((v, i) => v - g.P[AT.chest][i])).map((v, i) => v + J.chest[i]); // prettier-ignore
          into = min(into, ...trunk.map(l => l.d(...q)));
        }
      }
      const lips = placed(g, 'head', rig.nose),
        off = lips[1] - (water ?? slope * lips[2]);
      assert.ok(into > -0.015 * H, `${kind}, ${doing}: its head is ${(-into / H).toFixed(3)} deep in its body`);
      assert.ok(abs(off) < 0.035 * H, `${kind}, ${doing}: its lips are ${(off / H).toFixed(3)} off`);
    }
  }
});

test('on a steep bank the back stays more level than the ground, and the feet stay on it', () => {
  // a bear's whole sole is down and does not bend: at such a slope its toes go 4 cm into the ground
  for (const kind of ['deer', 'sheep', 'bear', 'ibex'])
    for (const slope of [-0.6, 0.6]) {
      const h = (x, z) => slope * -z;
      let back, off;
      play(kind, () => {}, 4, (g, S) => {
        const [a, b] = [g.P[AT.chest], g.P[AT.pelvis]],
          { J } = g.rig,
          rest = Math.atan2(J.chest[1] - J.pelvis[1], J.pelvis[2] - J.chest[2]);
        back = Math.atan2(a[1] - b[1], b[2] - a[2]) - rest;
        off = max(...[0, 1, 2, 3].map(i => abs(tip(g, i)[1] - g.rig.J[(i < 2 ? 'tipF' : 'tipH') + (i % 2)][1] - S.feet[i].y))) / g.rig.H; // prettier-ignore
      }, h); // prettier-ignore
      assert.ok(Math.sign(back) === Math.sign(slope) && abs(back) < 0.45, `${kind} on ${slope}: back at ${back.toFixed(2)}`);
      assert.ok(off < (kind === 'bear' ? 0.05 : 0.04), `${kind} on ${slope}: a foot ${off.toFixed(3)} off the ground`);
    }
});

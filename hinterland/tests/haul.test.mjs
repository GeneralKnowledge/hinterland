// The dead who are taken away: held only by what they still have, in the hands of whoever does it, limp but in one piece.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Moves, Mover, PART, PARTS, JOINT, OFF } = await import('base/moves.js'),
  { Limp, stands, ways, lifted, way, pace, beside, choose, APART } = await import('base/haul.js'),
  { heldAt } = await import('base/heaves.js'),
  { moved } = await import('base/solid.js'),
  M = new Moves(),
  WRIST = { arm: [PART.handL, PART.handR], leg: [PART.footL, PART.footR] };
const dead = (id, fall, lost = []) => {
  const m = new Mover(id),
    pose = new Float32Array(PARTS * 8);
  for (let t = 0; t < 5; t += 1 / 30) m.show(M, { id, gear: -1, tall: 1, down: true, dead: true, fall }, 0, 1 / 30, t, pose, 0); // prettier-ignore
  // as moves.js leaves a limb that is not there
  for (const { what, side } of lost)
    for (const i of what === 'arm' ? [5, 7, 11] : [1, 3, 13]) {
      const o = (i + (side > 0 ? 1 : 0)) * 8;
      pose.fill(0, o, o + 7);
      pose[o] = Math.SQRT1_2;
    }
  return { pose, x: 3, z: -2, yaw: 0.7 * id, how: { id, tall: 1.04, lost } };
};
const place = (l, pose, part, at = JOINT[part]) => {
    const p = moved(pose, 0, part, at),
      t = l.how.tall,
      c = Math.cos(l.yaw),
      s = Math.sin(l.yaw);
    return [l.x + (c * p[0] + s * p[2]) * t, p[1] * t, l.z + (c * p[2] - s * p[0]) * t];
  },
  far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])),
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// Takes them ten seconds along a way that turns. each(l, pose, helpers, limp, t) sees every step.
function haul(l, helpers, each, { dt = 1 / 30, long = 10, to = () => 1.1 } = {}) {
  const limp = new Limp(l, () => 0),
    pose = new Float32Array(PARTS * 8);
  for (let t = 0; t < long; t += dt) {
    if (limp.ready) {
      const dir = to(t);
      for (const o of helpers) {
        const how = o.drags ?? o.lifts,
          v = pace(helpers[0].drags ?? helpers[0].lifts, helpers[0].id) * dt;
        o.yaw += Math.max(-1.8 * dt, Math.min(1.8 * dt, wrap((way(how, o.id) > 0 ? dir : dir + Math.PI) - o.yaw))); // prettier-ignore
        o.x -= Math.sin(dir) * v;
        o.z -= Math.cos(dir) * v;
      }
    }
    limp.step(dt, helpers);
    limp.write(pose, 0);
    each?.(l, pose, helpers, limp, t);
  }
  return { limp, pose };
}
const whole = (l, pose, name) => {
  const at = OFF.map((_, i) => place(l, pose, i));
  assert.ok(pose.every(Number.isFinite), name);
  for (const [a, b] of [[5, 7], [7, 11], [6, 8], [8, 12], [1, 3], [3, 13], [2, 4], [4, 14]]) // prettier-ignore
    if (![a, b].some(i => Math.hypot(...pose.subarray(i * 8, i * 8 + 4)) < 0.9))
      assert.ok(Math.abs(far(at[a], at[b]) / l.how.tall - Math.hypot(...OFF[b])) < 0.01, `${name}: a bone came apart`); // prettier-ignore
  return at;
};

test('nobody is taken by a limb they no longer have', () => {
  assert.equal(ways([]).length, 7);
  const w = ways([
    { what: 'arm', side: -1 },
    { what: 'leg', side: 1, low: true },
  ]);
  assert.deepEqual(w, [{ by: 'shoulders' }, { by: 'arm', side: 1 }, { by: 'leg', side: -1 }]);
  assert.ok(lifted([{ what: 'leg', side: 1 }]));
  assert.ok(!lifted([-1, 1].map(side => ({ what: 'leg', side }))));
});
test('whatever they are held by is in the hands, and the rest comes along over the ground', () => {
  for (const lost of [[], [{ what: 'arm', side: 1 }], [{ what: 'leg', side: -1 }]])
    for (const how of ways(lost))
      for (const [id, fall] of [
        [31, 'front'],
        [32, 'behind'],
        [35, 'front'],
      ]) {
        // prettier-ignore
        const name = `${how.by} ${how.side ?? ''} ${id} ${fall} without ${lost[0]?.what ?? 'nothing gone'}`,
          l = dead(id, fall, lost),
          o = { id: id + 20, ...stands(l, how, id + 20), tall: 0.97, drags: { ...how } },
          m = new Mover(o.id),
          out = new Float32Array(PARTS * 8);
        let last = null,
          worst = 0;
        haul(l, [o], (l, pose, _, limp, t) => {
          const at = whole(l, pose, name);
          if (last) at.forEach((p, i) => {
            if (Math.hypot(...pose.subarray(i * 8, i * 8 + 4)) > 0.9) assert.ok(far(p, last[i]) * 30 < 4.5, `${name}: ${i} jumps, ${(far(p, last[i]) * 30).toFixed(1)} m/s at ${t.toFixed(1)}`); // prettier-ignore
          }); // prettier-ignore
          last = at;
          assert.ok(Math.min(...[0, 9, 10].map(i => at[i][1])) > 0.03, `${name}: in the ground`);
          if (at[0][1] > 0.75) assert.fail(`${name}: they fly`);
          const hands = m.show(M, { gear: -1, ...o }, limp.ready ? pace(how, o.id) : 0, 1 / 30, t, out, 0);
          if (t > 6 && how.by !== 'shoulders') {
            const list = WRIST[/arm/.test(how.by) ? 'arm' : 'leg'],
              of = how.side ? [list[how.side > 0 ? 1 : 0]] : list,
              c = Math.cos(o.yaw),
              s = Math.sin(o.yaw),
              mine = [11, 12].filter((_, i) => o.drags.grips[i]).map(i => [0, 1, 2].map(k => hands[i * 3 + k] * 0.97)).map(([x, y, z]) => [o.x + c * x + s * z, y, o.z + c * z - s * x]); // prettier-ignore
            for (const p of mine) worst = Math.max(worst, Math.min(...of.map(i => far(p, at[i]))));
          }
        }, { to: t => 1.1 + 0.12 * t }); // prettier-ignore
        assert.ok(worst < 0.12, `${name}: the hands are ${worst.toFixed(2)} m from it`);
      }
});
test('two carry somebody clear of the ground, put them down, and one alone drags on', () => {
  const l = dead(33, 'front'),
    a = { id: 71, ...stands(l, { end: 'head' }, 71), lifts: { end: 'head' } },
    b = { id: 72, ...stands(l, { end: 'feet' }, 72), lifts: { end: 'feet' } };
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < APART + 0.5);
  const dir = a.yaw,
    set = haul(l, [a, b], (l, pose, _, limp, t) => {
      const at = whole(l, pose, 'lifted');
      Object.assign(b, { x: a.x - Math.sin(a.yaw) * APART, z: a.z - Math.cos(a.yaw) * APART });
      if (t > 4) assert.ok(Math.min(at[0][1], at[9][1]) > 0.4, 'they hang on the ground');
    }, { to: () => dir, long: 7 }); // prettier-ignore
  // one runs away
  a.lifts = undefined;
  a.drags = { by: 'shoulders' };
  const { limp, pose } = set;
  for (let t = 0; t < 3; t += 0.1) {
    limp.step(0.1, [a]); // also with long steps
    limp.write(pose, 0);
  }
  const at = whole(l, pose, 'dragged on');
  assert.ok(at[13][1] < 0.25 && at[10][1] > 0.25);
  limp.lower();
  for (let t = 0; t < 3; t += 1 / 30) limp.step(1 / 30, limp.low ? [] : [a]);
  assert.ok(limp.low);
  limp.rest();
  assert.ok(whole(l, l.pose, 'put down').every(p => p[1] < 0.35));
});
test('two who drag an arm each go side by side, on their own sides', () => {
  for (const fall of ['front', 'behind']) {
    const l = dead(34, fall),
      s = [-1, 1].map(side => beside(l, { by: 'arm', side, both: true }));
    assert.ok(Math.abs(s[0] + s[1]) < 1e-9 && Math.abs(s[0]) > 0.3);
  }
});
test('nobody drags or carries just like the next one, and what they carry is in their hands', () => {
  const out = new Float32Array(PARTS * 8);
  for (const what of ['arm', 'leg', 'head', 'weapon']) {
    const all = [3, 4, 5, 6, 7, 8].map(id => {
      const m = new Mover(id),
        p = { id, gear: -1, x: 0, y: 0, z: 0, yaw: 0, bears: { what } };
      let at;
      for (let t = 0; t < 2; t += 1 / 30) at = m.show(M, p, 1.2, 1 / 30, t, out, 0);
      const h = heldAt(p),
        near = Math.min(...[11, 12].map(i => far(h.at, [0, 1, 2].map(k => at[i * 3 + k])))); // prettier-ignore
      assert.ok(near < 0.62, `${what} ${id}: ${near.toFixed(2)} m from the hands`);
      assert.ok(Math.abs(Math.hypot(...h.q) - 1) < 1e-6);
      return h.at;
    });
    all.forEach((a, i) => all.slice(i + 1).forEach(b => assert.ok(far(a, b) > 0.004, what)));
  }
});

// How far hips and chest are turned against each other, how far they are bent, and whether both have their front up.
const kinks = pose => {
  const d = (part, v) => { const a = moved(pose, 0, part, [0, 1, 0]); return moved(pose, 0, part, [v[0], 1 + v[1], v[2]]).map((x, i) => x - a[i]); }, // prettier-ignore
    angle = v => (Math.acos(Math.max(-1, Math.min(1, d(PART.hips, v).reduce((s, x, i) => s + x * d(PART.chest, v)[i], 0)))) * 180) / Math.PI; // prettier-ignore
  return { wrung: angle([1, 0, 0]), bent: angle([0, 1, 0]), up: Math.min(d(PART.hips, [0, 0, -1])[1], d(PART.chest, [0, 0, -1])[1]) }; // prettier-ignore
};
test('they are taken by the end that points the way, on their back, and never wrung or folded over', () => {
  for (const two of [false, true])
    for (let k = 0; k < 14; k++) {
      const id = 40 + k,
        l = dead(id, k % 2 ? 'behind' : 'front'),
        a = k * 0.9,
        to = { x: l.x + 9 * Math.sin(a), z: l.z + 9 * Math.cos(a) },
        hows = choose(l, to, id, two),
        name = `${id} ${hows.map(h => h.end ?? h.by).join(' ')}`,
        head = place(l, l.pose, PART.chest, [0, 1.42, 0]),
        hips = place(l, l.pose, PART.hips),
        over = (head[0] - hips[0]) * (to.x - l.x) + (head[2] - hips[2]) * (to.z - l.z);
      if (!two && Math.abs(over) > 0.5) assert.equal(/leg/.test(hows[0].by), over < 0, name);
      const os = hows.map((h, i) => ({ id: id + 50 * i, ...stands(l, h, id + 50 * i), tall: 1, [h.end ? 'lifts' : 'drags']: { ...h } })), // prettier-ignore
        limp = new Limp(l, () => 0),
        pose = new Float32Array(PARTS * 8),
        turns = (o, to) => (o.yaw += Math.max(-0.07, Math.min(0.07, wrap(to - o.yaw))));
      for (let t = 0; t < 14; t += 1 / 30) {
        if (limp.ready) {
          const f = os[0],
            yaw = limp.steer(Math.atan2(f.x - to.x, f.z - to.z));
          os.forEach((o, i) => {
            if (o.lifts && i) {
              const d = Math.hypot(f.x - o.x, f.z - o.z);
              Object.assign(o, { x: f.x - ((f.x - o.x) / d) * APART, z: f.z - ((f.z - o.z) / d) * APART });
            } else {
              o.x -= (Math.sin(yaw) * pace(hows[0], id)) / 30;
              o.z -= (Math.cos(yaw) * pace(hows[0], id)) / 30;
            }
          });
          for (const [i, o] of os.entries())
            turns(o, o.lifts ? Math.atan2(os[1].x - f.x, os[1].z - f.z) : way(hows[i], o.id) > 0 ? yaw : yaw + Math.PI); // prettier-ignore
          if (Math.hypot(to.x - f.x, to.z - f.z) < 0.8) break;
        }
        limp.step(1 / 30, os);
        limp.write(pose, 0);
        if (!limp.ready) continue;
        const q = kinks(pose);
        assert.ok(q.wrung < 35, `${name}: wrung by ${q.wrung.toFixed(0)} degrees`);
        assert.ok(q.bent < 62, `${name}: bent by ${q.bent.toFixed(0)} degrees`);
        assert.ok(q.up > 0, `${name}: not on their back`);
      }
    }
});

// Movements made of a few key poses: whatever they are, nobody goes into the ground, planted feet stay, nothing jerks, and one runs on into the next.
import { wrong } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { pose, Actor, Scene, pushed, rows, longOf } = await import('base/acting.js'),
  { ACTS, SCENES } = await import('base/acts.js'),
  { Moves, Mover, PART } = await import('base/moves.js');
const M = new Moves(),
  out = new Float32Array(16 * 8),
  a = new Float64Array(63),
  names = Object.keys(PART).slice(0, 15),
  other = () => [0, 1.25, -0.5],
  LOW = { hips: 0.09, chest: 0.09, head: 0.09, armL: 0.05, armR: 0.05 };
const at = (name, t, how = {}) => {
  M.write(pose(name, t, a, { other, ...how }), out, 0);
  return [...M.at.slice(0, 45)];
};
const whole = Object.keys(ACTS).filter(n => !ACTS[n].only);

test('nobody goes into the ground, and nothing jerks', () => {
  for (const name of whole) {
    let was, fast;
    for (let t = 0; t < longOf(name); t += 1 / 60) {
      const now = at(name, t);
      assert.equal(wrong(now), null, `${name} at ${t}`);
      if (!ACTS[name].aloft)
        names.forEach((n, i) =>
          assert.ok(now[i * 3 + 1] > (LOW[n] ?? -0.02), `${name} at ${t.toFixed(2)}: ${n} is ${now[i * 3 + 1].toFixed(3)} high`),
        ); // prettier-ignore
    }
    // the same as it is seen: a body that does it
    const body = new Mover(3);
    for (let t = 0; t < longOf(name); t += 1 / 60) {
      body.show(M, { id: 3, yaw: 0, plays: { name, t, other } }, 0, 1 / 60, t, out, 0);
      const now = [...M.at.slice(0, 45)],
        v = was && now.map((x, i) => (x - was[i]) * 60);
      if (fast && t > (ACTS[name].in ?? 0.25) + 0.05)
        for (let i = 0; i < 45; i += 3) {
          const jump = Math.hypot(v[i] - fast[i], v[i + 1] - fast[i + 1], v[i + 2] - fast[i + 2]);
          assert.ok(jump < (ACTS[name].exact ? 21 : 11), `${name} at ${t.toFixed(2)}: ${names[i / 3]} jerks by ${jump.toFixed(1)} m/s`);
        }
      fast = v;
      was = now;
    }
  }
});
test('a foot that is planted stays where it is', () => {
  for (const name of ['staggers', 'stumbles', 'reels', 'pushes', 'searches', 'bangs']) {
    let was;
    for (let t = 0; t < longOf(name); t += 1 / 60) {
      const miss = {};
      at(name, t, { miss });
      for (const side of [0, 1]) {
        const s = miss.step[side],
          w = was?.step[side];
        assert.ok(miss[side ? 'footR' : 'footL'] < 0.04, `${name} at ${t.toFixed(2)}: a leg is too short`);
        if (s && w && Math.hypot(s[0] - w[0], s[1] - w[1]) < 1e-9) {
          const slip = Math.hypot(
            miss.foot[side][0] - was.foot[side][0],
            miss.foot[side][2] - was.foot[side][2],
          );
          assert.ok(slip < 0.03, `${name} at ${t.toFixed(2)}: a foot slides ${(slip * 100).toFixed(1)} cm`);
        }
      }
      was = miss;
    }
  }
});
test('the other way round is the mirror image', () => {
  const l = at('staggers', 0.5),
    r = at('staggers', 0.5, { mirror: true });
  assert.ok(Math.abs(l[PART.head * 3] + r[PART.head * 3]) < 1e-6);
  assert.ok(Math.abs(l[PART.footL * 3] + r[PART.footR * 3]) < 1e-6);
});
test('which movement it is follows from where the push comes from', () => {
  // yaw 0 looks along -z
  assert.equal(pushed(0, 0, -1, true).name, 'fallsforward');
  assert.equal(pushed(0, 0.2, 1, true).name, 'fallsback');
  assert.deepEqual([pushed(0, 1, 0).name, pushed(0, 1, 0).mirror, pushed(0, -1, 0).mirror], ['staggers', false, true]); // prettier-ignore
  for (const yaw of [0, 1, 2.6, -2])
    for (const way of [0.3, 1.4, 2.9, -1.2]) {
      const x = Math.sin(way),
        z = Math.cos(way),
        p = pushed(yaw, x, z, true),
        man = new Actor(p.name, { x: 0, z: 0, ...p });
      while (!man.done) man.update(1 / 30);
      const l = Math.hypot(man.x, man.z);
      assert.ok((man.x * x + man.z * z) / l > 0.97, `${p.name}: goes where they are pushed`);
    }
});
test('from one movement into the next without a jump, and still in the world where they lie', () => {
  for (const first of ['fallsforward', 'fallsback', 'fallsaside'])
    for (const mirror of [false, true]) {
      const man = new Actor(first, { x: 3, z: 5, yaw: 0.7, mirror }, 'curls'),
        body = new Mover(4);
      let was,
        turn = 0,
        yaw = 0.7;
      for (let t = 0; t < 4; t += 1 / 60) {
        const { x, z, yaw: y, plays } = man.update(1 / 60).look;
        if (Math.abs(t - 3) < 0.009) man.bump(x + 0.3, z, 1);
        turn = plays.turn;
        yaw = y;
        body.show(M, { id: 4, yaw: y, plays }, 0, 1 / 60, t, out, 0);
        const c = Math.cos(yaw),
          s = Math.sin(yaw),
          now = [];
        for (let i = 0; i < 45; i += 3) now.push(x + c * M.at[i] + s * M.at[i + 2], M.at[i + 1], z + c * M.at[i + 2] - s * M.at[i]); // prettier-ignore
        assert.equal(wrong(now), null);
        if (was)
          for (let i = 0; i < 45; i += 3) {
            const far = Math.hypot(now[i] - was[i], now[i + 1] - was[i + 1], now[i + 2] - was[i + 2]);
            assert.ok(far < 0.24, `${first}${mirror ? ' mirrored' : ''} at ${t.toFixed(2)}: ${names[i / 3]} jumps ${far.toFixed(2)} m, turned ${turn.toFixed(2)}`); // prettier-ignore
          }
        was = now;
      }
      assert.ok(man.over(man.x, man.z) > 0.15 && man.over(man.x + 2, man.z) === 0);
    }
});
test('the hands of one are on the other', () => {
  for (const kind in SCENES) {
    const one = { x: 0, z: 0, yaw: 0.4, tall: 1.03 },
      [r, f] = Scene.near(kind),
      them = { x: Math.cos(0.4) * r - Math.sin(0.4) * f, z: -Math.sin(0.4) * r - Math.cos(0.4) * f, yaw: 0.4, tall: 0.95 }, // prettier-ignore
      s = new Scene(kind, one, them);
    while (s.t < s.hits - 1e-6) s.update(1 / 60);
    const miss = {};
    M.sample('idle-a', 0, a);
    pose(s.mine.name, s.hits, a, { ...s.mine, miss });
    assert.ok(s.theirs, kind);
    assert.ok(miss.touch?.length && Math.max(...miss.touch) < 0.06, `${kind}: ${miss.touch} m short`);
  }
});
test('those far off have them too', () => {
  const T = M.table(['idle-a', ...rows('lies', 'curls', 'rides', 'drill')]);
  assert.ok(T.at.curls[1] > 2);
});
test('somebody who comes into sight at the moment their blow is turned aside is drawn all the same', () => {
  const body = new Mover(5);
  body.show(M, { id: 5, yaw: 0, caught: { back: true } }, 0, 1 / 60, 0, out, 0);
  assert.ok([...M.at.slice(0, 45)].every(Number.isFinite));
});

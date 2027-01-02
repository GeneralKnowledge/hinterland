// Deer driven into a net, or over an edge, by people who walk behind them in a line: base/drive.js and what beasts.js makes of it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Beasts } = await import('base/beasts.js'),
  { Drive, crosses, edge } = await import('base/drive.js');

// The ground falls away by 20 m, 45 m east of the herd.
const rim = x0 => x => (x > x0 + 48 ? -20 : x > x0 + 45 ? (-20 * (x - x0 - 45)) / 3 : 0);
function drive(k, { net = true, cliff = false, n = 4 } = {}) {
  let q = k * 7919 + 77;
  Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const at = { x: k * 420 + 210, z: 210 },
    h = cliff ? rim(at.x) : () => 0,
    far = { x: at.x, z: at.z + 300 },
    B = new Beasts(null, null, { h, trunks: () => [], dark: () => 0, home: (i, j) => (i === k && !j ? at : null) }, { draw() {} }); // prettier-ignore
  B.update(0.05, far, 0);
  const [herd] = B.herds.values(),
    goal = cliff ? { x: at.x + 45, z: at.z } : { x: at.x + 42, z: at.z, yaw: -Math.PI / 2, long: 22 },
    D = new Drive({ herd: at, goal, n, wait: cliff ? 0 : 2 }),
    held = [];
  B.nets = net && !cliff ? [goal] : [];
  B.onHeld = b => held.push(b);
  D.begin();
  const all = [...herd.list];
  let hits = 0;
  for (let i = 0; i < 4000 && D.phase !== 'done'; i++) {
    B.men = D.heard.map(m => ({ x: m.x, z: m.z, speed: m.v }));
    B.update(0.05, far, 0);
    const b = D.step(0.05, all);
    if (b) (hits++, B.kill(b));
  }
  return { held: held.length, dead: all.filter(b => b.fall).length, lame: all.filter(b => b.broken).length, hits, t: D.t, all }; // prettier-ignore
}

test('what crosses a net and what goes past it', () => {
  const net = { x: 0, z: 0, yaw: 0, long: 10 };
  assert.ok(crosses(net, { x: 4, z: -1 }, { x: 4, z: 1 }));
  assert.ok(!crosses(net, { x: 6, z: -1 }, { x: 6, z: 1 }));
  assert.ok(!crosses(net, { x: 0, z: 2 }, { x: 0, z: 1 }));
  const side = { ...net, yaw: Math.PI / 2 };
  assert.ok(crosses(side, { x: -1, z: 4 }, { x: 1, z: 4 }));
});
test('an edge is found where the ground falls away, and none where it does not', () => {
  const e = edge(rim(0), 0, 0);
  assert.ok(e && Math.abs(e.x - 42) < 6 && Math.abs(Math.sin(e.yaw) + 1) < 0.2, JSON.stringify(e));
  assert.equal(
    edge(() => 0, 0, 0),
    null,
  );
  assert.equal(
    edge(x => -0.4 * x, 0, 0),
    null,
  );
});
test('a line of people drives some of them into the net, and by no means always', () => {
  const l = Array.from({ length: 30 }, (_, k) => drive(k)),
    got = l.filter(r => r.dead).length;
  assert.ok(got >= 9 && got <= 25, `${got} of 30`);
});
test('pressed against an edge some go over, and it is the end of them', () => {
  const l = Array.from({ length: 30 }, (_, k) => drive(k, { cliff: true })),
    sum = f => l.reduce((n, r) => n + f(r), 0),
    got = sum(r => r.dead) / sum(r => r.all.length);
  assert.ok(l.filter(r => r.dead).length >= 6);
  assert.ok(got > 0.1 && got < 0.6, `${got} of all of them`); // about half: 77 of 150 at the old speeds, 70 at the real ones
});
test('left to themselves they never go over it, nor into a net', () => {
  for (let k = 0; k < 6; k++) {
    const at = { x: k * 420 + 210, z: 210 },
      B = new Beasts(null, null, { h: rim(at.x), trunks: () => [], dark: () => 0, home: (i, j) => (i === k && !j ? { x: at.x + 25, z: at.z } : null) }, { draw() {} }); // prettier-ignore
    B.nets = [{ x: at.x, z: at.z, yaw: 0, long: 20 }];
    B.onHeld = () => assert.fail('it walked into a net');
    for (let i = 0; i < 6000; i++) B.update(0.1, { x: at.x, z: at.z + 300 }, 0);
    for (const h of B.herds.values()) for (const b of h.list) assert.ok(b.y > -1, 'one of them fell');
    assert.equal(B.dead.length, 0);
  }
});

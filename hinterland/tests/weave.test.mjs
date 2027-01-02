// People find their way through each other (base/weave.js), and nobody is led astray by it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false });
const { Weave, drift } = await import('base/weave.js'),
  { lap } = await import('hinterland/js/throngs.js'),
  { lead } = await import('base/carts.js');
// folk: [{ x, z, vx, vz, ... }] who walk on and on. see(places, t) after each thirtieth of a second.
function run(folk, secs, see, set) {
  const w = new Weave(set);
  for (let t = 0; t < secs; t += 1 / 30) {
    w.begin(t);
    folk.forEach((o, i) => w.put(i, o.x + o.vx * t, o.z + o.vz * t, { going: true, ...o }));
    w.step();
    see(folk.map((o, i) => w.of(i)), t); // prettier-ignore
  }
}
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('two who would walk into each other pass each other', () => {
  let least = 9;
  run([{ x: 0, z: 0, vx: 0, vz: 1.3 }, { x: 0, z: 26, vx: 0, vz: -1.3 }], 20, ([a, b]) => (least = Math.min(least, D(a, b)))); // prettier-ignore
  assert.ok(least > 0.5, `${least} m apart`);
});
test('nobody walks through somebody who stands there, or a cart', () => {
  for (const r of [0.27, 0.9]) {
    let least = 9;
    run([{ x: 0, z: 0, vx: 0, vz: 1.3 }, { x: 0.05, z: 14, vx: 0, vz: 0, going: false, r }], 20, ([a, b]) => (least = Math.min(least, D(a, b)))); // prettier-ignore
    assert.ok(least > r + 0.2, `${least} m from something ${r} m wide`);
  }
});
test('a full street flows, without jumps, and nobody is far from where they should be', () => {
  const folk = [];
  for (let i = 0; i < 90; i++)
    folk.push({ x: ((i * 7919) % 70) / 10, z: (i % 2 ? 1 : -1) * ((i * 0.77) % 34), vx: 0, vz: (i % 2 ? -1 : 1) * (0.9 + ((i * 31) % 10) / 20) }); // prettier-ignore
  let was = null,
    seen = 0,
    through = 0;
  run(folk, 24, (l, t) => {
    l.forEach((a, i) => {
      const o = folk[i];
      assert.ok(D(a, [o.x + o.vx * t, o.z + o.vz * t]) < 1.55);
      if (was && t > 0.2) assert.ok(D(a, was[i]) < 2.6 / 30, `a jump of ${D(a, was[i])}`);
      if (t > 2) for (let j = 0; j < i; j++) through += D(a, l[j]) < 0.42;
      seen += t > 2;
    });
    was = l;
  });
  assert.ok(through / seen < 0.03, `${through} of ${seen} times through somebody`);
});
test('nobody keeps to a ruler, even alone', () => {
  const xs = [];
  run([{ x: 3, z: 0, vx: 0, vz: 1.3 }], 60, ([a]) => xs.push(a[0] - 3));
  assert.ok(Math.max(...xs) - Math.min(...xs) > 0.25);
  assert.ok(Math.max(...xs.map(Math.abs)) < 0.7);
  assert.equal(drift(5, 1, 2), drift(5, 1, 2));
});
test('nobody is pushed into a wall', () => {
  run([{ x: 0, z: 0, vx: 0, vz: 1.3 }, { x: 0, z: 26, vx: 0, vz: -1.3 }], 20, l => l.forEach(a => assert.ok(Math.abs(a[0]) < 0.35)), { shut: x => Math.abs(x) > 0.33 }); // prettier-ignore
});
test('whoever stops goes where they should be', () => {
  const w = new Weave();
  for (let t = 0; t < 12; t += 1 / 30) {
    w.begin(t);
    w.put(1, 0, Math.min(t, 5) * 1.3, { going: true });
    w.step();
  }
  assert.ok(D(w.of(1), [0, 6.5]) < 0.02, `${w.of(1)}`);
});
test('a cart goes with whoever pulls it', () => {
  const rig = { x: 0, z: 1.7, yaw: 0 };
  lead(rig, { x: 0, z: 0 }, 0.5, 0.1, 0.2, () => 3);
  assert.ok(Math.abs(D([rig.x, rig.z], [0.5, 0.1]) - 1.7) < 1e-9);
  assert.equal(rig.y, 3);
});
test('the round on the packed street has no gap in it', () => {
  let was = lap(0, 30, 3);
  for (let d = 0; d < 150; d += 0.1) {
    const p = lap(d, 30, 3);
    assert.ok(D(p, was) < 0.11);
    was = p;
  }
});
test('nobody stands in somebody else: whoever comes to a place that is taken stays beside it, and whoever was there does not move', () => {
  const w = new Weave();
  for (let t = 0; t < 14; t += 1 / 30) {
    w.begin(t);
    w.put('had it', 0, 6.5, { going: true });
    w.put('comes', 0, Math.min(t, 5) * 1.3, { going: true });
    w.step();
  }
  assert.ok(D(w.of('had it'), [0, 6.5]) < 0.02, `${w.of('had it')}`);
  assert.ok(D(w.of('comes'), w.of('had it')) > 0.48, `${w.of('comes')}`);
  assert.ok(D(w.of('comes'), [0, 6.5]) < 1.25);
});
test('five who were all put on one spot stand round it, slowly, and stand still then; two in each other’s arms stay', () => {
  const w = new Weave(),
    l = ['a', 'b', 'c', 'd', 'e'];
  let was = null;
  for (let t = 0; t < 20; t += 1 / 30) {
    w.begin(t);
    for (const i of l) w.put(i, 2, 2, { going: true });
    for (const i of [0, 1]) w.put(i, 9 + 0.36 * i, 9, { going: true, close: true });
    w.step();
    const now = l.map(i => w.of(i));
    if (was)
      for (const [i, a] of now.entries())
        assert.ok(D(a, was[i]) < (t > 15 ? 0.003 : 1 / 30), `${t}: ${D(a, was[i])}`);
    was = now;
  }
  for (const [i, a] of was.entries())
    for (const b of was.slice(0, i)) assert.ok(D(a, b) > 0.48, `${a} and ${b}`);
  assert.ok(Math.abs(D(w.of(0), w.of(1)) - 0.36) < 0.02);
});
test('nobody stands or walks midway through a table, however it is turned: who stands in it steps out, who comes along goes round', () => {
  for (const yaw of [0, 0.5, 1.2]) {
    const box = { x: 0, z: 5, c: Math.cos(yaw), s: Math.sin(yaw), x0: -0.9, x1: 0.9, z0: -0.35, z1: 0.35 },
      inside = ([x, z], by = 0) => {
        const a = x - box.x,
          b = z - box.z;
        return Math.abs(a * box.c - b * box.s) < box.x1 - by && Math.abs(a * box.s + b * box.c) < box.z1 - by;
      },
      w = new Weave({ low: () => [box] });
    let deep = 0;
    for (let t = 0; t < 12; t += 1 / 30) {
      w.begin(t);
      w.put('stands', 0.3, 5.1, { going: true });
      w.put('walks', -0.2, t * 1.2, { going: true });
      w.step();
      deep += inside(w.of('walks'), 0.1);
    }
    assert.ok(!inside(w.of('stands')), `${yaw}: ${w.of('stands')}`);
    assert.ok(deep < 6, `${yaw}: ${deep} of 360 pictures`);
    assert.ok(D(w.of('walks'), [-0.2, 14.4]) < 0.9);
  }
});
test('who stands where a donkey comes through is out of its way before it is there', () => {
  const w = new Weave();
  let near = 9;
  for (let t = 0; t < 12; t += 1 / 30) {
    w.begin(t);
    w.put('stands', 0.1, 7, { going: true });
    w.put('donkey', 0, t * 1.2, { r: 0.42, beast: true });
    w.step();
    near = Math.min(near, D(w.of('stands'), [0, t * 1.2]));
  }
  assert.ok(near > 0.55, `${near}`);
});

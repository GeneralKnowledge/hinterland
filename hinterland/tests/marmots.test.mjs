// Marmots (base/marmots.js), sandgrouse (js/sandgrouse.js) and the lizards of the dry lands: that each is where it belongs, and what it does when somebody comes.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false });
const { Marmots, awake, out } = await import('base/marmots.js'),
  { Habitats } = await import('hinterland/js/habitats.js'),
  { feeds, dry, thirsty } = await import('hinterland/js/sandgrouse.js'),
  { sample, water, out: ground } = await import('hinterland/js/map.js'),
  { belt } = await import('valley/js/grows.js'),
  { AT } = await import('hinterland/js/lands.js');
const stage = { eye: { x: 0, y: 2, z: 0, yaw: 0 }, mat: () => null, put() {}, scene: { add() {} } },
  habitats = new Habitats(stage, null, { road: () => 99, busy: () => false });

function family(date) {
  const calls = [],
    holes = [0, 1, 2, 3].map(i => ({ id: 'h' + i, warren: 'a', x: i * 5, y: i === 2 ? 1 : 0, z: (i % 2) * 6, yaw: 0 })),
    lost = [],
    m = new Marmots(stage, {}, { h: () => 0, date: () => date.now, year: 96, holes: () => holes, fewer: () => lost.length, lost: id => lost.push(id) }, { say: w => calls.push(w), bodies: { draw() {} } }); // prettier-ignore
  m.hunt = true;
  return { m, calls, lost, run: (t, who, v = 0) => { for (let i = 0; i < t; i += 0.05) m.update(0.05, who, v); } }; // prettier-ignore
}
const far = { x: 100, z: 0 };

test('marmots feed by their holes with one upright on watch; it whistles, they are gone, and one looks out first', () => {
  const { m, calls, run } = family({ now: 30.1 });
  run(20, far);
  assert.ok(m.shown.length >= 4);
  assert.ok(m.shown[0].tip > 1 && m.shown[0].hole.y === 1);
  assert.ok(m.shown.slice(1).some(b => b.low > 0.5));
  assert.ok(
    m.shown.every(
      b => [b.x, b.y, b.z, b.yaw, b.tip].every(Number.isFinite) && Math.hypot(b.x - 7, b.z - 3) < 30,
    ),
  );
  run(8, { x: 40, z: 0 }, 1.5);
  assert.deepEqual(calls, ['whistle']);
  assert.equal(m.shown.length, 0);
  let first = 0;
  for (let t = 0; t < 60 && !first; t++) { run(1, far); first = m.shown.length; } // prettier-ignore
  assert.equal(first, 1);
  run(30, far);
  assert.ok(m.shown.length >= 4);
});
test('they sleep from autumn to spring and at night, and one that is killed is missing', () => {
  assert.ok(awake(0.3) && !awake(0.8) && !awake(0.01) && !out(0.8) && out(0.3) < out(0.1));
  const winter = family({ now: 80.1 });
  winter.run(20, far);
  assert.equal(winter.m.shown.length, 0);
  const { m, lost, run } = family({ now: 30.1 });
  run(20, far);
  const n = m.shown.length,
    b = m.shown[1];
  assert.equal(m.struck(b, 0, 2, 9, m.marks(b, 1).find(k => k.id === b)), b); // prettier-ignore
  assert.ok(b.meat && lost.length === 1);
  m.hide();
  m.wait = 0;
  run(20, far);
  assert.equal(m.shown.length, n - 1);
});
test('their burrows are on open mountain meadows, a few holes together', () => {
  const l = [];
  for (let x = 1000; x <= 1900; x += 150) for (let z = -600; z <= 900; z += 150) l.push(...habitats.near('colony', x, z, 106)); // prettier-ignore
  assert.ok(l.length > 10, `${l.length}`);
  for (const p of l) {
    const b = belt(p.x, p.z, p.y);
    assert.ok(b > 2.7 && b < 4.8, `${b}`);
    sample(p.x, p.z);
    assert.ok(ground.hue < 0.4 && water(p.x, p.z) < p.y);
  }
  assert.equal(habitats.near('colony', 0, 6000, 150).length, 0);
});
test('sandgrouse feed on level ground in the dry lands only, and drink at sunrise', () => {
  const [ax, az] = AT.erg;
  let n = 0;
  for (let i = -6; i < 6; i++)
    for (let j = -6; j < 6; j++) {
      const p = feeds(Math.floor(ax / 420) + i, Math.floor(az / 420) + j, 5);
      if (!p) continue;
      n++;
      assert.ok(dry(p.x, p.z));
    }
  assert.ok(n > 10, `${n}`);
  assert.ok(thirsty(0.04) && !thirsty(0.3) && !thirsty(0.9));
});
test('there are warm stones for lizards in the sand', () => {
  const l = habitats.near('bask', 5200, 1200, 150);
  assert.ok(l.length > 3 && l.every(p => p.sand > 0.5), `${l.length}`);
});

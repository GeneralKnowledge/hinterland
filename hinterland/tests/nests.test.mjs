// Blackbirds at their nest (base/nests.js): whether the young are fed, all of them, and what happens when somebody comes.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Nests, HIGH } = await import('base/nests.js');
const { KINDS } = await import('base/bodies.js');

function world(n = {}) {
  let q = 99;
  Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  let light = true;
  const said = [],
    N = new Nests(null, null, { h: () => 0, day: () => light, nests: () => [{ id: 'n', x: 0, y: 0.3, z: 0, eggs: 0, chicks: 4, size: 0.8, ...n }] }, { bodies: { draw() {} }, say: w => said.push(w) }), // prettier-ignore
    run = (t, who, each = () => {}) => { for (let i = 0; i < t; i += 0.05) { N.update(0.05, who); each(N.shown, N.on.get('n')); } }; // prettier-ignore
  return { N, said, run, dark: () => (light = false) };
}
test('all the chicks are fed, by both, and they gape only when there is somebody to gape at', () => {
  const { run, said } = world(),
    fed = new Map(),
    by = new Set();
  let open = 0,
    alone = 0,
    n = 0,
    leap = 0;
  const was = new Map();
  run(900, { x: 14, z: 0 }, (l, e) => {
    for (const b of l) {
      assert.ok([b.x, b.y, b.z, b.yaw, b.low, b.look, b.tip, b.fold].every(Number.isFinite));
      const p = was.get(b);
      if (p) leap = Math.max(leap, Math.hypot(b.x - p[0], b.y - p[1], b.z - p[2]));
      was.set(b, [b.x, b.y, b.z]);
      assert.ok(b.kind !== 'blackbird' || b.y > -0.01);
    }
    for (const b of e.old)
      if (b.fed && b.at === 'rim' && b.mark !== b.fed) {
        b.mark = b.fed;
        by.add(b.coat);
        fed.set(b.fed, (fed.get(b.fed) ?? 0) + 1);
      }
    const up = e.young.filter(c => !c.head).length,
      there = e.old.some(b => b.at !== 'ground' && Math.hypot(b.x, b.z) < 5);
    n++;
    open += up > 0;
    alone += up > 0 && !there;
    assert.ok(e.old.filter(b => b.at === 'rim').length < 2);
  });
  assert.equal(fed.size, 4);
  assert.ok(
    [...fed.values()].every(k => k > 1),
    [...fed.values()].join(),
  );
  assert.equal(by.size, 2);
  assert.ok(open / n > 0.02 && open / n < 0.4, `${open / n}`);
  assert.ok(alone / n < 0.02, `${alone / n}`);
  assert.ok(leap < 0.8, `${leap}`);
  assert.ok(said.includes('nestling'));
});
test('whoever comes close is scolded; nobody flies in, and the chicks lie flat', () => {
  const { run, said } = world();
  run(60, { x: 14, z: 0 });
  run(3, { x: 1.5, z: 0 });
  assert.ok(said.includes('scold'));
  run(60, { x: 1.5, z: 0 }, (l, e) => {
    assert.ok(e.old.every(b => b.at !== 'rim' && b.then !== 'rim'));
    assert.ok(e.young.every(c => c.up < 0.4));
  });
});
test('she sits on the eggs for most of the day, and all night', () => {
  const { run, dark } = world({ eggs: 4, chicks: 0 });
  let on = 0,
    n = 0;
  run(900, { x: 14, z: 0 }, (l, e) => {
    n++;
    on += e.old[1].at === 'rim';
    assert.ok(e.old[0].at !== 'rim', 'he does not sit');
  });
  assert.ok(on / n > 0.55, `${on / n}`);
  dark();
  run(5, { x: 14, z: 0 }, l => assert.ok(l.length === 1 && l[0].coat === 1 && l[0].y < 0.3 + HIGH));
});
test('the two kinds have what drawing them needs', () => {
  for (const k of ['blackbird', 'nestling'])
    assert.ok(KINDS[k].trunk.length && KINDS[k].beads.length === KINDS[k].heads.length);
});
test('three broods a year, one after the other, and an empty nest before the winter', async () => {
  const { brood } = await import('hinterland/js/nests.js');
  for (const k of [0, 0.3, 0.7, 0.99]) {
    let was = '',
      broods = 0,
      size = 0;
    for (let d = 0; d < 96; d += 0.05) {
      const b = brood(k, d),
        is = !b ? 'none' : b.eggs ? 'eggs' : b.chicks ? 'chicks' : 'empty';
      if (is === 'chicks') {
        assert.ok(was !== 'empty' && was !== 'none', 'chicks out of nothing');
        if (was === 'eggs') (broods++, (size = 0));
        assert.ok(b.size >= size && b.size <= 1);
        size = b.size;
      }
      was = is;
    }
    assert.equal(broods, 3);
    assert.equal(was, 'none');
  }
});

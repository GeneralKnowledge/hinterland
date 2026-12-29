// The ways somebody goes down (base/ends.js), and that they lie where it leaves them.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { wayDown, Down } = await import('base/ends.js'),
  { ACTS } = await import('base/acts.js');
const N = 400,
  many = o => {
    const n = {};
    for (let i = 0; i < N; i++) {
      const w = wayDown({ front: true, yaw: 0, ...o, luck: (i + 0.5) / N });
      n[w?.name ?? 'falls'] = (n[w?.name ?? 'falls'] ?? 0) + 1 / N;
    }
    return n;
  };
test('a blow leads to it, and many still simply fall', () => {
  const belly = many({ hit: { part: 'belly', dx: 1, dz: 0 } }),
    leg = many({ hit: { part: 'leg', side: 1 } }),
    cut = many({ hit: { part: 'chest', edge: true, dx: 1, dz: 0 }, weight: 1.1 }),
    run = many({ hit: { part: 'chest', dx: 0, dz: 1 }, thrust: true });
  assert.ok(belly.folds > 0.4 && belly.falls > 0.3);
  assert.ok(leg.buckles > 0.4 && leg.falls > 0.3);
  assert.ok(cut.spins > 0.2 && cut.sinks > 0.1 && cut.falls > 0.3);
  assert.ok(run.sitsdown > 0.25 && run.falls > 0.3);
  // nobody without a head does any of it
  assert.deepEqual(Object.keys(many({ hit: { part: 'neck' }, off: { what: 'head' } })), ['falls']);
  // and those who will be laid out as dead never end on their side
  assert.ok(!many({ hit: { part: 'belly' }, turns: false }).folds);
});
test('they lie as they are said to lie, and face along their body', () => {
  const ends = { belly: 'prone', back: 'supine', curled: 'side' };
  for (const [name, lies] of [
    ['sinks', 'belly'],
    ['spins', 'back'],
    ['sitsdown', 'back'],
    ['folds', 'curled'],
    ['buckles', 'curled'],
  ]) {
    // prettier-ignore
    assert.equal(ACTS[name].ends, ends[lies], name);
    for (const mirror of [false, true]) {
      const D = new Down({ name, lies, mirror }, { x: 5, z: 5, yaw: 0.7, tall: 1 });
      let n = 0;
      while (!D.done && n++ < 400) {
        const { x, z } = D;
        D.update(1 / 30);
        assert.ok(Math.hypot(D.x - x, D.z - z) < 0.12, `${name} jumps`);
      }
      assert.ok(D.done && Math.hypot(D.x - 5, D.z - 5) < 1);
      const turn = D.rests(true) - 0.7,
        // a quarter turn if they lie on their side, to the right or to the left
        want = lies === 'curled' ? (mirror ? 1 : -1) : 0;
      assert.ok(Math.abs(Math.sin(turn) - want) < 1e-6, `${name} ${mirror} ${turn}`);
    }
  }
});

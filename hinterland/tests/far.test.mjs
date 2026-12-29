// What is drawn of people and forests far away (base/pictures.js, base/farwood.js), and what is left out because nobody could see it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { moments, MOST } = await import('base/pictures.js'),
  { RINGS } = await import('base/farwood.js'),
  { asks } = await import('base/plants.js'),
  { coarser } = await import('base/coarser.js'),
  THREE = await import('base/vendor/three.module.min.js');

test('stands of trees get wider further off, but never look wider', () => {
  for (let i = 1; i < RINGS.length; i++) {
    assert.ok(RINGS[i].to > RINGS[i - 1].to && RINGS[i].wide > RINGS[i - 1].wide);
    assert.ok(RINGS[i].wide / RINGS[i - 1].to < 0.03, 'a stand is under two degrees wide');
  }
});
test('somebody who stands still needs one picture, somebody who moves several, in order', () => {
  const parts = 64,
    d = new Float32Array(20 * parts * 8);
  for (let i = 0; i < 20 * parts; i++) d[i * 8 + 3] = 1; // no turn
  assert.deepEqual(moments(d, 0, 20).length, 1);
  for (let row = 0; row < 20; row++)
    for (let q = 0; q < parts; q++) {
      const o = (row * parts + q) * 8;
      d[o + 4] = Math.sin((row / 20) * 2 * Math.PI) * 0.6;
    }
  const l = moments(d, 0, 20);
  assert.ok(l.length > 3 && l.length <= MOST, `${l.length} pictures`);
  assert.ok(l.every((v, i) => v < 20 && (!i || v > l[i - 1])));
});
test('what a plant asks of the ground is read from its own line, and is a little too kind', () => {
  const says = (grows, ...ground) => asks(grows).every(f => f(ground));
  const reed =
    'want=smoothstep(.03,.12,wet)*(1.-smoothstep(.42,.62,wet))*smoothstep(.42,.56,m.y)*.95;tint=.35;';
  assert.ok(says(reed, 0, 0.2, 0, 1) && says(reed, 0, 0.02, 0, 1), 'at the water, and just beside it');
  assert.ok(!says(reed, 0, 0, 0, 1) && !says(reed, 0, 0.8, 0, 1), 'neither in a dry meadow nor in the lake');
  const fern = 'want=(1.-smoothstep(.1,.2,rock+wet))*smoothstep(.22,.50,wood)*(.4+.6*smoothstep(.3,.9,wet));';
  assert.ok(says(fern, 0.5, 0, 0, 1) && !says(fern, 0.5, 0.15, 0.15, 1) && !says(fern, 0, 0, 0, 1));
  // a sum, and whatever it doesn't know, forbids nothing
  assert.ok(says('want=smoothstep(.5,.6,wood)+smoothstep(.5,.6,wet);', 0, 0, 0, 1));
  assert.ok(
    says('want=smoothstep(.5,.6,wood*2.)*mix(1.,0.,wet);', 0, 0, 0, 1) && says('want=0.;x=1.;', 0, 0, 0, 1),
  );
});
test('a plainer shape is as large as the fine one, with far fewer triangles', () => {
  const g = new THREE.SphereGeometry(1, 32, 24),
    q = coarser(g, 0.4);
  assert.ok(q.index.count < g.index.count / 4, `${q.index.count / 3} of ${g.index.count / 3}`);
  g.computeBoundingBox();
  q.computeBoundingBox();
  for (const a of ['x', 'y', 'z']) assert.ok(Math.abs(g.boundingBox.max[a] - q.boundingBox.max[a]) < 0.15);
  assert.ok(q.index.array.every(i => i < q.attributes.position.count));
});

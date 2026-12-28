// Where the brook begins: in wet ground, in many places, and never out of nowhere.
import test from 'node:test';
import assert from 'node:assert';
import './hooks.mjs';
const { source, sample, out, mid, bedAt, TOP } = await import('../js/land.js'),
  { stream, SHOWS } = await import('../js/source.js'),
  { valley, passing, WEATHER } = await import('../js/valley.js');

test('every stream grows on its way down and never runs uphill', () => {
  assert.ok(source.streams.length > 20, 'many of them');
  for (const s of source.streams)
    s.points.forEach((p, i) => {
      const n = s.points[i + 1];
      if (!n) return;
      assert.ok(n.y <= p.y + 1e-9, 'downhill');
      assert.ok(n.a >= p.a * 0.999, 'and with more and more water');
    });
});
test('the brook begins as next to nothing, on soaked ground', () => {
  const l = source.streams[0].points,
    head = l[0];
  assert.ok(head.a * 0.7 < 0.004, `litres a second at the head: ${(head.a * 700).toFixed(1)}`);
  assert.ok(l[l.length - 1].a > 60 * head.a, 'and is a brook at the end');
  sample(head.x, head.z);
  assert.ok(out.rock < -0.02, 'the soil is wet there');
  assert.ok(stream(0.003, 0.1).wide < 0.35 && stream(0.3, 0.05).wide > 1.5);
});
test('there is no waterfall at the top', () => {
  for (const s of source.streams)
    for (let i = 0; i < s.points.length - 3; i++) assert.ok(s.points[i].y - s.points[i + 1].y < 0.6, `a step of ${s.points[i].y - s.points[i + 1].y}`);
  for (let z = TOP; z < -20; z += 1) assert.ok(bedAt(z) - bedAt(z + 1) < 0.25);
});
test('all the water comes in along the way, and as much as there should be', () => {
  const v = valley(),
    f = v.flow;
  assert.ok(new Set(f.sources[0].cells).size > 8, 'in many places');
  f.run(900);
  const up = passing(f, TOP + 14),
    half = passing(f, -115),
    all = passing(f, -30);
  console.log('l/s', [up, half, all].map(q => (q * 1000).toFixed(0)).join(' then '));
  assert.ok(up < half && half < all);
  assert.ok(Math.abs(all - WEATHER.fair[0]) < 0.08);
});
test('in a dry summer they begin further down', () => {
  const shown = rate => source.streams.flatMap(s => s.points).filter(p => p.a * rate > SHOWS * source.full).length;
  assert.ok(shown(WEATHER.dry[0]) < 0.75 * shown(WEATHER.fair[0]) && shown(WEATHER.fair[0]) < shown(WEATHER.storm[0]));
});

// What the automatic test measures, and what it makes of it (base/probe.js, base/listen.js, base/findings.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Probe, maker, signed, wander } = await import('base/probe.js'),
  { Listen } = await import('base/listen.js'),
  { findings, said, against } = await import('base/findings.js');
const wait = ms => {
  const t = performance.now();
  while (performance.now() - t < ms);
};
test('each part gets its own time, and not that of the parts it calls', () => {
  const inner = { update: () => wait(6) },
    outer = { inner, update() { inner.update(); wait(2); } }, // prettier-ignore
    game = { outer },
    p = new Probe({ game, stage: {} }),
    was = outer.update;
  p.begin();
  outer.update();
  const f = p.frame(),
    ms = Object.fromEntries(f.parts.map(([n, v]) => [p.names[n], v]));
  assert.equal(p.names[f.parts[0][0]], 'outer.inner');
  assert.ok(ms.outer < ms['outer.inner']);
  assert.equal(p.take().parts.length, 2);
  p.end();
  assert.equal(outer.update, was);
});
test('a part of a class is left as it was found, and one that breaks still breaks', () => {
  class A {
    update() {
      throw Error('no');
    }
  }
  const a = new A(),
    p = new Probe({ game: { a }, stage: {} });
  p.begin();
  assert.throws(() => a.update(), /no/);
  assert.equal(p.stack.length, 0);
  p.end();
  assert.ok(!Object.hasOwn(a, 'update'));
});
test('the way to a thing is its name, and what is on the stage comes last', () => {
  const mesh = { isObject3D: true, children: [] },
    stage = { solid: { isObject3D: true, children: [mesh] } },
    named = new Map();
  wander({ stage, woods: { things: [mesh] } }, stage, (o, way) => named.set(o, way));
  assert.equal(named.get(mesh), 'woods.things');
});
test('whoever put something there is known from where it was done, in either kind of browser', () => {
  assert.equal(
    maker(
      'Error\n    at group.add (http://x/base/probe.js:9:1)\n    at #ground (http://x/base/stage.js:40:2)',
    ),
    'stage: ground',
  );
  assert.equal(maker('add@http://x/base/probe.js:9:1\nGrove@http://x/base/trees.js:4:1'), 'trees: Grove');
  assert.equal(
    maker('Error\n    at group.add (http://x/a.js:9:1)\n    at new Ruins (http://x/chunk-A1B2C3D4.js:4:1)'),
    'Ruins',
  );
  const g = signed({ add(...l) { this.l = l; } }); // prettier-ignore
  g.add(g);
  assert.equal(g.l[0], g);
});
const row = (name, more = {}) => ({ name, p50: 17, n: 400, work: 5, spikes: [], ...more });
test('the worst comes first, and it is called by its name', () => {
  const r = {
      names: ['cities.street', 'sea.ocean', 'crows'],
      rows: [
        row('a', {
          spikes: [
            { ms: 180, parts: [[0, 150]] },
            { ms: 60, parts: [[2, 30]] },
          ],
        }),
        row('b', { spikes: [{ ms: 90, parts: [[0, 70]] }], waste: [[1, 80, 0, 1000]] }),
        row('c', {
          spikes: [{ ms: 50, why: 'far shadows redrawn' }],
          sound: { lost: 400, gaps: 0, most: 5 },
        }),
      ],
    },
    f = findings(r);
  assert.deepEqual([f[0].what, f[1].kind, f.at(-1).what], ['the sound stood still', 'stutter', 'sea.ocean']);
  assert.match(said(f[1]), /Stutter: cities\.street, 2 jolts in 2 places, worst at "a", up to 180 ms/);
  assert.ok(f.some(q => q.what === 'far shadows redrawn'));
});
test('slow all the time: by the parts when the game is busy, by the things when it is not', () => {
  const names = ['yard', 'crowd'],
    q = { names, rows: [row('a', { p50: 40, work: 35, parts: [[0, 20, 30]], things: [[1, 300, 20, 4]] })] };
  assert.deepEqual([findings(q)[0].kind, findings(q)[0].what], ['slow, by working things out', 'yard']);
  q.rows[0].work = 6;
  assert.deepEqual([findings(q)[0].kind, findings(q)[0].what], ['slow, by drawing', 'crowd']);
  assert.equal(findings({ rows: [row('old one, without names')] }).length, 0);
});
test('two results are held against each other place by place', () => {
  const o = { rows: [{ name: 'a', cost: 10, tri: 900 }, { name: 'b', cost: 10, tri: 900 }] }, // prettier-ignore
    n = { rows: [{ name: 'a', cost: 10.2, tri: 905 }, { name: 'b', cost: 14, tri: 900 }, { name: 'c', cost: 1 }] }; // prettier-ignore
  assert.deepEqual(
    against(o, n).map(q => [q.name, q.time]),
    [['b', 40]],
  );
});
test('sound that stands still, or falls silent in the middle, is heard; a page that was away is not held against it', () => {
  let wave = 0.1;
  const c = {
      state: 'running',
      sampleRate: 48000,
      currentTime: performance.now() / 1000,
      createAnalyser: () => ({ getFloatTimeDomainData: a => a.fill(wave), disconnect() {} }),
    },
    l = new Listen({ ctx: c, lim: { context: c, connect() {}, disconnect() {} } });
  l.frame();
  assert.equal(l.take().stood, 0);
  l.frame();
  c.currentTime -= 0.3;
  l.frame();
  wave = 0;
  l.frame();
  const h = l.take();
  assert.equal(h.stood, 1);
  assert.ok(h.lost >= 300 && h.lost < 340);
  assert.equal(h.gaps, 1);
  l.frame(true);
  c.currentTime -= 5;
  l.frame();
  assert.equal(l.take().stood, 0);
  assert.equal(new Listen(undefined).take(), null);
});

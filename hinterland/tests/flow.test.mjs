// The camera of a film in one breath (js/watch/flow.js): it comes to every place in the order of the year, time never runs back, it never jumps, never goes
// into the ground, says nothing twice, and leaves everything as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
const { PerspectiveCamera } = await import('base/vendor/three.module.min.js');
const { sample, water } = await import('hinterland/js/map.js');
const { Flow, open, round } = await import('hinterland/js/watch/flow.js');
globalThis.innerWidth = 1600;
globalThis.innerHeight = 900;

const world = (T, trees = []) => {
  const g = {
    st: { T, era: 0, x: 0, z: 0, y: 0 },
    stage: { eye: { x: 0, y: 0, z: 0 }, wide: [50, 60], patience: 4, eyes: 1.6, cam: { fov: 50, updateProjectionMatrix() {} }, rise() {} }, // prettier-ignore
    air: { aurora: k => (g.north = k) },
    skies: { set: k => (g.sky_ = k), jump() {} },
    sky: { sun: { y: 0.5 } },
    grove: { around: (x, z, r) => trees.filter(d => Math.hypot(d.x - x, d.z - z) < r).map(d => ({ d })) },
    date: () => g.st.T,
    visit: p => Object.assign(g.st, { x: p.x, z: p.z }),
    update: dt => (g.st.T += dt / 2100),
    jumped() {},
    draw() {},
  };
  return g;
};
const stops = ended => {
  const at = (x, z) => ({ x, z }),
    look = it => ({ x: it.x, y: Math.max(sample(it.x, it.z), water(it.x, it.z)) + 1, z: it.z }),
    eye = (it, f, u) => {
      const p = round(12, 0, 1, 0.5)(it, u);
      return { ...p, y: Math.max(sample(p.x, p.z), water(p.x, p.z)) + 1.5 };
    };
  return [
    { place: () => at(-2320, 3850), day: 27, T: 0.02, shots: [{ secs: 6, eye, look }, { secs: 6, wide: 25, eye, look }], say: [[1, 'one'], [3, g => (g.st.T % 0.002 < 0.001 ? 'two' : null)]] }, // prettier-ignore
    { place: () => null, day: 30, T: 0.5, shots: [] },
    { place: () => at(610, 1197), day: 41, T: 0.1, shots: [{ secs: 5, eye, look }], over: { days: 2, aurora: 1 } }, // prettier-ignore
    { place: () => at(-2400, 2200), day: 12, T: 0.3, passes: t => Math.min(1, t / 4), sky: 'white', shots: [{ secs: 6, eye, look }], end: () => ended.push(1) }, // prettier-ignore
  ];
};
for (const T of [3, 60.3, 500.9])
  test(`one flight, begun on day ${T}`, () => {
    const ended = [],
      g = world(T),
      f = new Flow(g, {}, stops(ended)),
      days = [],
      words = [];
    let t = 0,
      was = { ...g.stage.eye },
      when = g.st.T;
    for (; !f.over && t < 400; t += 0.1) {
      const w = f.step(0.1),
        { eye } = g.stage;
      if (w && w !== words.at(-1)) words.push(w);
      assert.ok(g.st.T >= when, 'time runs back');
      assert.ok(Number.isFinite(eye.x + eye.y + eye.z + eye.yaw + eye.pitch));
      assert.ok(eye.y > Math.max(sample(eye.x, eye.z), water(eye.x, eye.z)) + 0.2, 'in the ground');
      assert.ok(Math.hypot(eye.x - was.x, eye.z - was.z) < 60, `a leap of ${Math.hypot(eye.x - was.x, eye.z - was.z) | 0} m`); // prettier-ignore
      when = g.st.T;
      was = { ...eye };
      if (f.mode === 'stop' && days.at(-1)?.i !== f.i) days.push({ i: f.i, day: Math.floor(g.st.T) % 96 });
    }
    assert.ok(f.over, 'it never ends');
    assert.deepEqual(days.map(d => d.day), [27, 41, 12]); // prettier-ignore
    assert.deepEqual(words, ['one', 'two']);
    f.end();
    assert.equal(ended.length, 1);
    assert.equal(g.stage.looks, null);
    assert.equal(g.north, null);
    assert.deepEqual([g.stage.wide, g.stage.patience, g.stage.eyes], [[50, 60], 4, 1.6]);
  });
test('it looks for the side with no tree in the way, and goes round one that is', () => {
  const p = { x: -2320, z: 3850, y: sample(-2320, 3850) },
    a = 1,
    tree = { x: p.x + Math.sin(a) * 8, z: p.z + Math.cos(a) * 8, s: 1 },
    g = world(27, [tree]);
  assert.ok(Math.abs(open(g, p, a, 12) - a) > 0.05);
  const f = new Flow(g, {}, stops([]));
  for (let t = 0; t < 4; t += 0.1) f.step(0.1);
  const { eye } = g.stage,
    d = Math.hypot(eye.x - p.x, eye.z - p.z),
    off = Math.abs(((tree.x - p.x) * (eye.z - p.z) - (tree.z - p.z) * (eye.x - p.x)) / d);
  assert.ok(off > 0.6, `the trunk is ${off.toFixed(2)} m beside the line`);
});
test('it is never inside a trunk, wherever a shot would have it', () => {
  const p = { x: -2320, z: 3850 },
    trees = [];
  for (let a = 0.7; a < 1.4; a += 0.1)
    trees.push({ x: p.x + Math.sin(a) * 12, z: p.z + Math.cos(a) * 12, s: 1 });
  const g = world(
      27,
      trees.filter((_, i) => i % 2),
    ),
    f = new Flow(g, {}, stops([]));
  for (let t = 0; t < 5; t += 0.1) {
    f.step(0.1);
    if (f.mode !== 'stop') break;
    const { eye } = g.stage,
      near = Math.min(...trees.filter((_, i) => i % 2).map(d => Math.hypot(d.x - eye.x, d.z - eye.z)));
    assert.ok(near > 0.55, `${near.toFixed(2)} m from the middle of a trunk after ${t.toFixed(1)} s`);
  }
});

test('the camera goes under water only where a stop says so, and never into the bed', () => {
  // the first spot in the lake with two metres of water
  let p = null;
  for (let d = 0; !p && d < 400; d += 3) if (water(92 + d, 2150) - sample(92 + d, 2150) > 2) p = { x: 92 + d, z: 2150 }; // prettier-ignore
  assert.ok(p);
  for (const dives of [true, false]) {
    const down = y => () => ({ ...p, y: water(p.x, p.z) + y }),
      g = world(3),
      f = new Flow(g, {}, [{ place: () => p, day: 27, T: 0.2, dives, shots: [{ secs: 9, eye: down(-9), look: down(1) }] }]); // prettier-ignore
    let least = Infinity;
    for (let t = 0; !f.over && t < 200; t += 0.1) {
      f.step(0.1);
      const { eye } = g.stage;
      assert.ok(eye.y > sample(eye.x, eye.z) + 0.2, 'in the bed');
      if (Math.hypot(eye.x - p.x, eye.z - p.z) < 3) least = Math.min(least, eye.y - water(eye.x, eye.z));
    }
    assert.ok(dives ? least < -1 : least > 0.2, `${dives}: ${least}`);
  }
});

test('the lens is sharp where the camera looks, soft behind it only when long, and draws out nothing while it stays', () => {
  const g = world(3),
    p = { x: 92, z: 2350 },
    y = Math.max(sample(p.x, p.z), water(p.x, p.z)),
    shot = (d, wide, secs) => ({ secs, wide, eye: () => ({ x: p.x + d, y: y + 3, z: p.z }), look: () => ({ ...p, y: y + 3 }) }); // prettier-ignore
  g.stage.renderer = {};
  g.stage.cam = new PerspectiveCamera(50, 16 / 9, 0.2, 26000);
  g.stage.cam.fov = 50;
  // what it would draw on
  let drawn = 0;
  g.draw = () => drawn++;
  const open = Flow.prototype.draw;
  Flow.prototype.draw = function (full) {
    this.g.draw(full);
  };
  const f = new Flow(g, {}, [
    { place: () => p, day: 27, T: 0.2, shots: [shot(40, 55, 10), shot(12, 24, 14)] },
  ]);
  Flow.prototype.draw = open;
  const run = secs => {
    for (let t = 0; t < secs; t += 0.05) f.step(0.05);
    const { focus, stop, shutter } = f.lens.now;
    return { focus, stop, shutter };
  };
  const wide = run(8),
    long = run(14);
  assert.ok(drawn > 0);
  assert.ok(Math.abs(wide.focus - 40) < 1, `${wide.focus}`);
  assert.ok(Math.abs(long.focus - 12) < 0.5, `${long.focus}`);
  assert.ok(wide.stop > 15, `${wide.stop}: all sharp`);
  assert.ok(long.stop > 0 && long.stop < 5, `${long.stop}`);
  assert.equal(wide.shutter + long.shutter, 0);
  f.end();
  assert.equal(g.stage.target, null);
});

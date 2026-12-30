// Fights without end (js/watch/bouts.js): the same number is the same fight, one can go back in it, and the camera has both of them in the picture.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Tape, Eye, VIEWS, CALLED, WARDS, STYLE, card } = await import('hinterland/js/watch/bouts.js'),
  { PUNCHES, HALF } = await import('base/boxing.js'),
  { STYLES } = await import('base/blows.js');

test('everything somebody can do has a name', () => {
  for (const n in PUNCHES) assert.ok(CALLED[n], n);
  for (const n in STYLES) assert.ok(STYLE[n], n);
  for (const S of Object.values(STYLES)) for (const l of Object.values(S.wards ?? {})) for (const n of l) assert.ok(WARDS[n], n); // prettier-ignore
});
test('a number is a fight: the same men, the same blows, however fast it is looked at', () => {
  const ends = dt => {
    const a = new Tape(4),
      l = [];
    while (a.since < 1 && a.t < 1500) {
      a.step(dt);
      l.push(...a.news.map(o => o.what + o.t.toFixed(2)));
      a.news.length = 0;
    }
    return [l.join(), a.over.won, a.round];
  };
  assert.deepEqual(ends(1 / 60), ends(0.11));
  assert.deepEqual(card(7), card(7));
  const kinds = new Set(Array.from({ length: 10 }, (_, i) => card(i + 1).men.map(m => m.style).sort().join())); // prettier-ignore
  assert.equal(kinds.size, 10); // of every kind against every kind
});
test('back five seconds, and on again, is the same once more', () => {
  const a = new Tape(2),
    see = () => a.men.map(m => [m.look.x, m.look.z, ...(m.look.plays?.made ?? [])]);
  a.step(20);
  const was = see(),
    t = a.t;
  a.back(5);
  assert.ok(Math.abs(t - a.t - 5) < 0.03);
  a.step(5);
  assert.deepEqual(see(), was);
  // so slowly that there are pictures between the steps, nothing jumps
  let last = see();
  for (let i = 0; i < 200; i++) {
    a.step(0.004);
    const now = see();
    now.forEach((l, k) => assert.ok(Math.hypot(l[0] - last[k][0], l[1] - last[k][1]) < 0.05));
    last = now;
  }
  a.back(999);
  assert.ok(a.t > 0 || a.head === 0);
});
test('nobody has to look at stools, and the winner holds an arm up', () => {
  const a = new Tape(4);
  let still = 0,
    up = 0,
    most = 0;
  while (a.since < 8.5 && a.t < 1500) {
    a.step(0.05);
    still = a.stage === 'rests' ? still + 0.05 : 0;
    most = Math.max(most, still);
    if (a.over && a.men[a.over.won].look.plays?.name === 'armraised') up += 0.05;
  }
  assert.ok(most < 4, `${most}`);
  assert.ok(up > 4, `${up}`);
});
test('the camera has both in the picture, stays inside the ropes and does not jump', () => {
  for (const [aspect, under] of [
    [1.6, 0.25],
    [0.46, 0.35],
  ])
    for (let view = 0; view < VIEWS.length; view++) {
      const a = new Tape(3 + view),
        e = new Eye();
      e.view = view;
      let last = null,
        out = 0,
        n = 0;
      for (let t = 0; t < 60; t += 1 / 30) {
        a.step(1 / 30);
        if (a.jumps) (e.cut(), (last = null), (a.jumps = false));
        const men = a.men.map(m => m.look),
          p = e.step(1 / 30, men, { aspect, under });
        assert.ok(Number.isFinite(p.x + p.y + p.z + p.pitch + p.fov));
        assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z)) < HALF || p.y > 1.8);
        if (last) assert.ok(Math.hypot(p.x - last.x, p.z - last.z) < 0.35, `${view} ${t}`);
        last = p;
        if (a.stage !== 'boxes') continue;
        for (const m of men) {
          const dx = m.x - p.x,
            dz = m.z - p.z,
            on = -Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz,
            right = Math.cos(p.yaw) * dx - Math.sin(p.yaw) * dz;
          n++;
          const flat = Math.cos(p.pitch) * on + Math.sin(p.pitch) * (0.9 - p.y);
          if (flat < 0.3 || Math.abs(right / flat) > Math.tan((p.fov * Math.PI) / 360) * aspect) out++;
        }
      }
      assert.ok(n > 1000 && out / n < 0.03, `${VIEWS[view].name} ${aspect}: ${out} of ${n}`);
    }
});

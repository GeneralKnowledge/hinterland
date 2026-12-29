// Two Swords (film/duel_fight.js): everything in it is worked out, so everything in it can be measured.
import { wrong } from './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { fight } = await import('hinterland/film/duel_fight.js'),
  { near } = await import('base/staging.js'),
  { shots } = await import('hinterland/film/duel.js'),
  F = fight(),
  { T, men } = F,
  far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])),
  // a sword from its grip to its point, an arrow from its point backwards
  blade = (t, id) => {
    const q = F.things(t).find(q => q.id === id),
      l = Math.hypot(...q.way);
    return [q.at, q.at.map((v, i) => v + (q.way[i] / l) * 0.85)];
  },
  shaft = (t, a) => {
    const { p, v } = a.tip(t),
      l = Math.hypot(...v);
    return [p, p.map((x, i) => x - (v[i] / l) * 0.74)];
  };

test('the first arrow goes by him, and close', () => {
  let d = 9;
  for (let t = T.passes - 0.03; t < T.passes + 0.03; t += 0.001)
    d = Math.min(d, near(shaft(t, F.arrow1), [men.hero.part(t, 'chest').at, men.hero.part(t, 'head').at]).d);
  assert.ok(d > 0.12 && d < 0.6, `${d.toFixed(2)} m from the middle of him`);
});

test('the second arrow meets the blade', () => {
  const at = t => near(shaft(t, F.arrow2), blade(t, 'right'));
  assert.ok(at(T.meets - 0.001).d < 0.04, `${at(T.meets - 0.001).d.toFixed(3)} m apart`);
  assert.ok(at(T.meets - 0.02).d > 0.15, 'not before');
  const a = F.arrow2.tip(T.meets - 0.001).v,
    b = F.arrow2.tip(T.meets + 0.001).v,
    turn = Math.acos(a.reduce((s, v, i) => s + v * b[i], 0) / Math.hypot(...a) / Math.hypot(...b));
  assert.ok(turn > 0.35, 'it goes off another way');
});

test('every blow arrives', () => {
  const close = (what, d, most) => assert.ok(d < most, `${what}: ${d.toFixed(2)} m off`);
  close('crossed blades', near(blade(T.parry, 'left'), blade(T.parry, 'three')).d, 0.09);
  close('the boot', far(men.hero.part(T.kick, 'footR').at, men.three.part(T.kick, 'chest').at), 0.45);
  close('the thrown sword', near(blade(T.sticks + 0.01, 'right'), [F.heart, F.heart]).d, 0.12);
  close('the fist', far(men.hero.at(T.punch).hands[1].at, men.two.part(T.punch, 'head').at), 0.3);
  close('the last kick', far(men.hero.part(T.boot, 'footR').at, men.three.part(T.boot, 'chest').at), 0.5);
});

test('nobody jerks, and nobody sinks into the ground', () => {
  const H = 1 / 100;
  for (const [name, m] of Object.entries(men))
    for (const s of shots) {
      const a = s.when(0),
        b = s.when(s.seconds),
        was = {};
      for (let t = a; t < b; t += H)
        for (const k of ['hips', 'head', 'footL', 'footR']) {
          const { at } = m.part(t, k),
            w = was[k];
          assert.ok(at[1] > -0.06, `${name}: ${k} at ${at[1].toFixed(2)} m, ${t.toFixed(2)} s`);
          const v = w && at.map((x, i) => (x - w.at[i]) / H),
            pull = w?.v ? far(v, w.v) / H : 0;
          assert.ok(pull < 620, `${name}: ${k} jerks at ${t.toFixed(2)} s: ${pull.toFixed(0)}`);
          was[k] = { at, v };
        }
    }
});

test('the film shows the fight in its order, every number a number', () => {
  let was = -1;
  for (const s of shots) {
    for (let i = 1; i <= 20; i++)
      assert.ok(s.when((i / 20) * s.seconds) >= s.when(((i - 1) / 20) * s.seconds), s.name);
    assert.ok(s.when(s.seconds) > was, s.name);
    was = s.when(s.seconds);
    assert.equal(wrong(s.cam), null, s.name);
  }
  assert.ok(Math.abs(shots.reduce((n, s) => n + s.seconds, 0) - 56) < 2);
});

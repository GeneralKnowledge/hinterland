// The Man in Plate (film/plate_fight.js): every blow that is seen has to arrive, and all but his do nothing.
import { wrong } from './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { fight } = await import('hinterland/film/plate_fight.js'),
  { near } = await import('base/staging.js'),
  { shots } = await import('hinterland/film/plate.js'),
  F = fight(),
  { T, men } = F,
  { hero } = men,
  far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])),
  // whoever's weapon it is, from the grip to the point
  weapon = (t, id, long) => {
    const q = F.things(t).find(q => q.id === id),
      l = Math.hypot(...q.way);
    return [q.at, q.at.map((v, i) => v + (q.way[i] / l) * long)];
  },
  // the least there is between two things in the hundredths of a second round a moment
  least = (t, f) => Math.min(...[-0.03, -0.02, -0.01, 0, 0.01, 0.02, 0.03].map(d => f(t + d))),
  body = (m, t) => [m.part(t, 'hips').at, m.part(t, 'chest').at, m.part(t, 'head').at],
  toBody = (blade, l) => Math.min(near(blade, [l[0], l[1]]).d, near(blade, [l[1], l[2]]).d);

test('his sword goes through everybody it is meant for', () => {
  for (const [who, t] of Object.entries({ one: T.one, two: T.two, five: T.three })) {
    const d = least(t, u => toBody(weapon(u, 'his', 1.2), body(men[who], u)));
    assert.ok(d < 0.3, `${who}: ${d.toFixed(2)} m from the middle of him`);
  }
});

test('theirs reach him, and stop at the plate', () => {
  for (const [who, id, t, mark] of [
    ['three', 's3', T.sword, F.onShoulder],
    ['four', 's4', T.helm, F.onHelm],
    ['five', 'ma', T.mace, F.onSide],
  ]) {
    const d = least(t, u => near(weapon(u, id, 0.9), [mark, mark]).d);
    assert.ok(d < 0.07, `${who}: ${d.toFixed(2)} m off`);
  }
  for (const [t, bolt] of [[T.hit1, F.bolt1], [T.hit2, F.bolt2]]) {
    const [, chest, neck] = body(hero, t),
      { d } = near([bolt.goal, bolt.goal], [chest, neck.map((v, i) => v + (i === 1 ? 0.2 : 0))]);
    assert.ok(d < 0.3, `a bolt ${d.toFixed(2)} m from the middle of him`);
  } // prettier-ignore
});

test('hand, boot and helmet arrive', () => {
  const close = (what, d, most) => assert.ok(d < most, `${what}: ${d.toFixed(2)} m off`);
  close('the throat', far(hero.at(T.lift).hands[0].at, F.neck(T.lift)), 0.12);
  close('and all the way down', far(hero.at(T.floor).hands[0].at, F.neck(T.floor)), 0.12);
  close('the boot', Math.min(...['footL', 'footR'].map(f => far(hero.part(T.chest, f).at, men.three.part(T.chest, 'chest').at))), 0.4); // prettier-ignore
  close('head to head', far(hero.part(T.butt, 'head').at, men.four.part(T.butt, 'head').at), 0.36);
});

test('nobody jerks, and nobody sinks into the floor', () => {
  const H = 1 / 100;
  for (const [name, m] of Object.entries(men))
    for (const s of shots) {
      const was = {};
      for (let t = s.when(0); t < s.when(s.seconds); t += H)
        for (const k of ['hips', 'head', 'footL', 'footR', 'handL', 'handR']) {
          const { at } = m.part(t, k),
            w = was[k];
          assert.ok(at[1] > -0.06, `${name}: ${k} at ${at[1].toFixed(2)} m, ${t.toFixed(2)} s`);
          const v = w && at.map((x, i) => (x - w.at[i]) / H),
            pull = w?.v ? far(v, w.v) / H : 0;
          if (!k.startsWith('hand')) assert.ok(pull < 620, `${name}: ${k} jerks at ${t.toFixed(2)} s: ${pull.toFixed(0)}`); // prettier-ignore
          was[k] = { at, v };
        }
    }
});

test('the film shows the fight in its order, every number a number', () => {
  let was = -2;
  for (const s of shots) {
    for (let i = 1; i <= 20; i++) assert.ok(s.when((i / 20) * s.seconds) >= s.when(((i - 1) / 20) * s.seconds), s.name); // prettier-ignore
    assert.ok(s.when(s.seconds) > was, s.name);
    was = s.when(s.seconds);
    assert.equal(wrong([s.cam, s.tall?.cam ?? 0]), null, s.name);
  }
});

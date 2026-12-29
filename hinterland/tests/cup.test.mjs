// The Cup (film/cup_fight.js): six die, each of a blow that arrives, the seventh does not, and nothing happens to the cup.
import { wrong } from './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { fight, BENCH } = await import('hinterland/film/cup_fight.js'),
  { near } = await import('base/staging.js'),
  { shots } = await import('hinterland/film/cup.js'),
  F = fight(),
  { T, men } = F,
  { he } = men,
  far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])),
  thing = (t, id) => F.things(t).find(q => q.id === id),
  // whoever's weapon it is, from the grip to the point
  weapon = (t, id, long = 0.93) => {
    const q = thing(t, id),
      l = Math.hypot(...q.way);
    return [q.at, q.at.map((v, i) => v + (q.way[i] / l) * long)];
  },
  // the least there is between two things in the hundredths of a second round a moment
  least = (t, f) => Math.min(...[-0.06, -0.04, -0.02, 0, 0.02, 0.04, 0.06].map(d => f(t + d))),
  body = (m, t) => [m.part(t, 'hips').at, m.part(t, 'chest').at, m.part(t, 'head').at],
  toBody = (blade, l) => Math.min(near(blade, [l[0], l[1]]).d, near(blade, [l[1], l[2]]).d);

test('his sword goes through everybody it is meant for', () => {
  for (const [who, t] of Object.entries({ one: T.cut, three: T.three, four: T.four, five: T.five, six: T.slash })) {
    const d = least(t, u => toBody(weapon(u, 'his'), body(men[who], u)));
    assert.ok(d < 0.25, `${who}: ${d.toFixed(2)} m from the middle of him`);
  } // prettier-ignore
  const leg = least(T.leg, u => Math.min(...['thighL', 'thighR', 'shinL', 'shinR'].map(k => near(weapon(u, 'his'), [men.four.part(u, k).at, men.four.part(u, k).at]).d))); // prettier-ignore
  assert.ok(leg < 0.2, `the leg: ${leg.toFixed(2)} m off`);
});

test('the second dies of the spear of the third', () => {
  const d = toBody(weapon(T.spear + 0.05, 'sp', 1.44), body(men.two, T.spear + 0.05));
  assert.ok(d < 0.22, `${d.toFixed(2)} m from the middle of him`);
});

test('what is meant for him goes by, or is met by his sword', () => {
  for (const [id, t, long] of [['k1', T.first, 0.3], ['k2', T.second, 0.3], ['axe', T.one, 0.7]]) {
    const d = toBody(weapon(t, id, long), body(he, t));
    assert.ok(d > 0.3 && d < 1.2, `${id}: ${d.toFixed(2)} m from the middle of him`);
  } // prettier-ignore
  for (const [k, id] of [['parry', 's2'], ['c1', 's5'], ['c2', 's5'], ['c3', 's5'], ['k1', 's6'], ['k2', 's6'], ['k3', 's6']]) {
    const { d } = near(weapon(T[k], 'his'), weapon(T[k], id));
    assert.ok(d < 0.05, `${k}: the blades are ${d.toFixed(2)} m apart`);
  } // prettier-ignore
});

test('hand, knee, fist and boot arrive, and the seventh lives', () => {
  const close = (what, d, most) => assert.ok(d < most, `${what}: ${d.toFixed(2)} m off`),
    { seven, six } = men,
    his = t => he.at(t).hands[1].at;
  close('the pommel', far(his(T.pommel), six.part(T.pommel, 'head').at), 0.26);
  close('the wrist', far(his(T.catch), seven.at(T.catch).hands[1].at), 0.16);
  close('the knee', far(he.part(T.belly, 'shinR').at, seven.part(T.belly, 'chest').at), 0.4);
  close('the fist', far(his(T.face), seven.part(T.face, 'head').at), 0.22);
  close('the kick', far(he.part(T.kick, 'footR').at, seven.part(T.kick, 'chest').at), 0.5);
  close('the boot', far(he.part(T.boot, 'footR').at, seven.part(T.boot, 'chest').at), 0.3);
  assert.ok(far(seven.part(T.end, 'handL').at, seven.part(T.end - 4, 'handL').at) > 0.02, 'he still moves');
  assert.ok(far(men.six.part(T.end, 'handL').at, men.six.part(T.end - 4, 'handL').at) < 0.02, 'and the sixth does not'); // prettier-ignore
});

test('the cup stands where he put it until he comes back for it', () => {
  const where = thing(T.down + 0.2, 'cup').at;
  assert.equal(where[1], BENCH.high);
  for (let t = T.down + 0.2; t < T.cup; t += 0.5) assert.deepEqual(thing(t, 'cup').at, where);
  assert.ok(far(thing(T.drinks, 'cup').at, he.part(T.drinks, 'head').at) < 0.35, 'he drinks from it');
});

test('nobody jerks, and nobody sinks into the ground', () => {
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

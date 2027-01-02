// The Cup (film/cup_fight.js): six die, each of a blow that arrives, the seventh does not, and nothing happens to the cup.
import { wrong } from './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { fight, BENCH } = await import('hinterland/film/cup_fight.js'),
  { near } = await import('base/staging.js'),
  { limbAt, out } = await import('base/staged.js'),
  { Mason } = await import('base/blocks.js'),
  { bench, put } = await import('base/furniture.js'),
  { sample } = await import('hinterland/js/map.js'),
  { shots, PLACE, FLOOR } = await import('hinterland/film/cup.js'),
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
  const moves = m => far(m.part(T.end, 'handL').at, m.part(T.sits + 1.9, 'handL').at);
  assert.ok(moves(seven) > 0.1, 'he still moves');
  assert.ok(moves(six) < 0.02, 'and the sixth does not');
});

test('the cup stands where he put it until he comes back for it', () => {
  const where = thing(T.down + 0.2, 'cup').at;
  assert.equal(where[1], BENCH.high);
  // on the wood of the bench as the inn has it, although the ground falls away beside it
  const b = new Mason(0.4);
  bench(put(b, 0, 0, 0), 1.9, 0.37);
  const { position: p } = b.geometry().attributes;
  let top = 0;
  for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i));
  const [x, f] = BENCH.seat,
    foot = sample(PLACE.x + x, PLACE.z - f) - sample(PLACE.x, PLACE.z) + where[1];
  assert.deepEqual(thing(T.down + 0.2, 'cup').from, BENCH.seat);
  assert.ok(Math.abs(foot - top) < 0.006, `its foot is ${((foot - top) * 1000).toFixed(0)} mm from the wood`);
  for (let t = T.down + 0.2; t < T.cup; t += 0.5) assert.deepEqual(thing(t, 'cup').at, where);
  assert.ok(far(thing(T.drinks, 'cup').at, he.part(T.drinks, 'head').at) < 0.35, 'he drinks from it');
});

test('no blade goes through whoever holds it', () => {
  const LIMBS = [['thighL', 'shinL', 0.085], ['thighR', 'shinR', 0.085], ['shinL', 'footL', 0.055], ['shinR', 'footR', 0.055], ['hips', 'chest', 0.13]]; // prettier-ignore
  // from the moment he sits there with it until it stands in the snow
  for (let t = -1.4; t < T.stands; t += 0.02) {
    const [a, b] = weapon(t, 'his'),
      blade = [a.map((v, i) => v + (b[i] - v) * 0.13), b];
    for (const [k, l, wide] of LIMBS) {
      const { d } = near(blade, [he.part(t, k).at, he.part(t, l).at]);
      assert.ok(d > wide - 0.015, `${t.toFixed(2)} s: ${((wide - d) * 100).toFixed(0)} cm into his ${k}`);
    }
  }
});

test('what comes off comes off where the blade is, flies on from there and stays lying', () => {
  for (const [who, l] of Object.entries(F.off)) {
    const at = t => F.limbs(t).find(o => o.of === who),
      joint = t => out(men[who], l, t).at;
    assert.equal(at(l.t - 0.01), undefined, `${who}: too early`);
    const d = least(l.t, u => near(weapon(u, 'his'), [joint(u), joint(u)]).d);
    assert.ok(d < 0.17, `${who}: the blade is ${d.toFixed(2)} m off`);
    assert.ok(far(at(l.t + 0.001).at, limbAt(men[who], l, l.t).at) < 0.03, `${who}: it jumps`);
    let was = at(l.t + 0.001).at;
    for (let t = l.t; t < l.t + 3; t += 0.01) {
      const q = at(t);
      assert.ok(far(q.at, was) < 0.12, `${who}: it jumps at ${t.toFixed(2)} s`);
      assert.ok(q.at[1] > 0.03, `${who}: in the ground`);
      assert.ok(Math.abs(Math.hypot(...q.q) - 1) < 1e-3);
      was = q.at;
    }
    assert.ok(far(at(T.end).at, at(l.t + 3).at) < 0.01, `${who}: it does not lie still`);
  }
  assert.equal(wrong([F.sheds, F.puffs]), null);
  assert.equal(F.lost.seven, undefined); // he keeps everything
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

test('no hillside comes up through the floor of the inn', () => {
  const y = sample(PLACE.x, PLACE.z);
  let most = -9;
  for (let x = -8.1; x <= 5.8; x += 0.3)
    for (let z = 0.6; z <= 9.5; z += 0.3) most = Math.max(most, sample(PLACE.x + x, PLACE.z + z) - y);
  assert.ok(most < FLOOR + 0.03, `the ground stands ${(most - FLOOR).toFixed(2)} m above the floor`);
});

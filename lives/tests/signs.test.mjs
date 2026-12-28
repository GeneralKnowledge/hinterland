// When the sun and the moon go dark (base/moon.js), and what people make of it (lives/signs.js, lives/omens.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eclipses, heavens, MOON, ROUND } from '../../base/moon.js';
import { check } from '../../record/form.js';
import { live } from '../tools/faiths.mjs';

const ROUNDS = MOON * ROUND,
  events = (L, ...kinds) => L.b.w.events.filter(e => kinds.includes(e.kind)),
  WORLDS = [1, 2, 3, 4, 5, 6, 7, 8].map(seed => live(seed, 5));

test('eclipses are rare, keep to a round, and only happen when the moon is where it has to be', () => {
  for (const seed of [0, 7, 999999, 123.4]) {
    const sky = eclipses(seed),
      all = Array.from({ length: ROUNDS }, (_, d) => [d, sky.on(d)]).filter(l => l[1]);
    assert.equal(all.filter(l => l[1].of === 'sun' && l[1].full === 1).length, 1);
    assert.equal(all.filter(l => l[1].of === 'moon' && l[1].full === 1).length, 1);
    assert.equal(all.length, 5);
    for (const [d, o] of all) {
      assert.equal(d % MOON, o.of === 'sun' ? 4 : 0);
      assert.deepEqual(sky.on(d + ROUNDS), o);
      assert.deepEqual(sky.on(d - ROUNDS), o);
      const most = Math.max(...Array.from({ length: 500 }, (_, i) => sky.at(d + i / 500)[o.of]));
      assert.ok(Math.abs(most - o.full) < 0.01);
      assert.equal(sky.at(d)[o.of], 0);
    }
  }
  assert.ok(heavens(4.4456).sun[1] > 0.5, 'the sun is high when it is covered');
  assert.ok(heavens(8.8).moon[1] > 0.2, 'the moon is up when it turns red');
});

test('everybody sees it, and nobody can bring it about', () => {
  for (const L of WORLDS) {
    const l = events(L, 'darksun');
    assert.ok(l.length >= 4);
    for (const e of l)
      assert.deepEqual([L.signs.aloft(e.day - 1).of, L.signs.aloft(e.day - 1).full], ['sun', 1]);
    assert.deepEqual(check(L.b.w), []);
  }
});

test('whoever has seen it come round knows the day; whoever has not may be wrong', () => {
  let sure = 0,
    wrong = 0;
  for (const L of WORLDS)
    for (const e of events(L, 'foretold').filter(o => ['sun', 'moon'].includes(o.more.omen))) {
      const end = L.b.w.events.find(o => ['cametrue', 'notcome'].includes(o.kind) && o.why[0] === e.id);
      if (end?.kind === 'cametrue') sure++;
      else if (end) wrong++;
    }
  assert.ok(sure > 0 && wrong > 0, `${sure} right, ${wrong} wrong`);
  const L = live(3, 1),
    p = L.grown()[0];
  L.signs.s.books = [{ p, home: L.home(p), l: [] }];
  for (let i = 0; i < 2 * ROUNDS + 8; i++) {
    L.signs.s.books = [{ ...L.signs.s.books[0], p, home: L.home(p) }];
    if (!L.b.is(p) || !L.home(p)) return;
    L.step();
  }
  for (const of of ['sun', 'moon']) {
    const n = L.signs.next(p, of);
    assert.ok(n?.sure);
    assert.deepEqual(L.signs.aloft(n.day), { of, full: 1 });
  }
});

test('to have foretold it wins more people than anything else one can foretell', () => {
  const gain = what => {
    let n = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const L = live(seed, 1),
        p = L.grown().find(q => L.b.place(q) === L.at.town && !L.b.get(q).ill && !L.omens.open(q)),
        trust = () => L.grown().filter(q => q !== p && L.b.place(q) === L.at.town).reduce((a, q) => a + L.trust(q, p), 0); // prettier-ignore
      // they say so on the day before
      while (!L.signs.aloft(L.b.day + 1)?.full || L.signs.aloft(L.b.day + 1).of !== 'sun' || L.signs.aloft(L.b.day + 1).full < 1) L.step(); // prettier-ignore
      if (!L.b.is(p) || L.b.place(p) !== L.at.town) continue;
      const before = trust();
      L.omens.says(p, what, 9);
      for (let i = 0; i < 12; i++) L.step();
      if (L.b.is(p)) n += trust() - before;
    }
    return n;
  };
  assert.ok(gain('sun') > gain('rain') + 1);
});

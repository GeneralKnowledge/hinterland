// The games people play for coin (base/gaming.js), and the gaming house on a street (../js/street/gaming.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const G = await import('base/gaming.js'),
  { rng } = await import('base/random.js');

test('hazard pays nearly even, whatever main is named, and loaded dice help only for the main they were made for', () => {
  const r = rng(5),
    wins = (main, pair, always) => {
      let n = 0;
      for (let i = 0; i < 20000; i++) {
        const c = G.hazard(main);
        for (let k = 0; c.won === null; k++) G.throws(c, r, always || !k ? pair : null);
        n += c.won;
      }
      return n / 20000;
    };
  for (const m of G.MAINS) {
    const p = wins(m, null);
    assert.ok(Math.abs(p - G.worth(m)) < 0.015, `${m}: ${p}`);
    assert.ok(p > 0.47 && p < 0.5, `${m}: ${p}`);
    const load = G.pairFor(m).load;
    assert.equal(load[0] + load[1], m);
    assert.ok(wins(m, G.pairFor(m)) > p + 0.1, 'for the first throw');
  }
  assert.ok(wins(7, G.pairFor(7), true) < wins(7, G.pairFor(7)) - 0.05, 'left in for too long they lose');
});
test('in water a loaded die always comes up the same', () => {
  const r = rng(3),
    same = l => l.every(d => d[0] === l[0][0] && d[1] === l[0][1]);
  for (const m of G.MAINS) assert.ok(same(G.sinks(G.pairFor(m), r)));
  let n = 0;
  for (let i = 0; i < 2000; i++) n += same(G.sinks(null, r));
  assert.ok(n < 12);
});
test('Karnöffel: who beats whom', () => {
  const c = (s, n) => s * 20 + n,
    takes = (...l) => G.best({ trump: 2 }, l.map((c, i) => [i, c]))[0]; // prettier-ignore
  assert.equal(takes(c(0, 9), c(0, 13), c(1, 13)), 1, 'the higher one of the suit that was led');
  assert.equal(takes(c(0, 13), c(2, 6), c(2, 11)), 2, 'the Karnöffel beats the Pope');
  assert.equal(takes(c(0, 13), c(2, 2), c(2, 6)), 2, 'the Pope beats the Emperor');
  assert.equal(takes(c(0, 13), c(2, 3)), 0, 'the three does not beat a king');
  assert.equal(takes(c(0, 12), c(2, 3)), 1, 'but everybody below');
  assert.equal(takes(c(0, 12), c(2, 4)), 0);
  assert.equal(takes(c(0, 11), c(2, 5)), 0);
  assert.equal(takes(c(0, 10), c(2, 5), c(0, 13)), 2);
  assert.equal(takes(c(0, 2), c(2, 13)), 0, 'the king of the chosen suit is nobody there');
  assert.equal(takes(c(2, 7), c(2, 6)), 0, 'the Devil comes first');
  assert.equal(takes(c(2, 7), c(2, 11)), 1);
  assert.equal(takes(c(0, 2), c(2, 7)), 0, 'and otherwise he is worth nothing');
});
test('Karnöffel: a deal comes to an end, with every card once, and whoever plays better wins more', () => {
  const r = rng(8);
  let n = 0;
  for (let i = 0; i < 3000; i++) {
    const g = G.deal(r, 4, i % 4);
    assert.equal(new Set(g.hands.flat()).size, 20);
    assert.ok(g.hands.every((h, s) => h[0] === g.up[s]));
    assert.ok(g.up.every(c => G.rank(c) >= Math.min(...g.up.filter(c => G.suit(c) === g.trump).map(G.rank)))); // prettier-ignore
    while (g.over === null) {
      assert.equal(G.plays(g, (g.turn + 1) % 4, g.hands[(g.turn + 1) % 4][0]), false, 'not their turn');
      const l = G.may(g, g.turn);
      if (!g.trick.length && !(g.won[0] + g.won[1]) && l.length < g.hands[g.turn].length) assert.ok(!l.includes(g.trump * 20 + 7)); // prettier-ignore
      assert.ok(G.plays(g, g.turn, G.picks(g, g.turn, g.turn % 2 ? 0.1 : 1)));
      assert.ok(typeof G.says(g, g.turn) === 'string');
    }
    assert.ok(g.won[g.over] === 3 && g.won[1 - g.over] < 3);
    n += g.over === 0;
  }
  assert.ok(n > 1650 && n < 2700, String(n));
  assert.ok([0, 1].includes(G.dealt(r, [1, 1])), 'two can play it as well');
});
test('tables: fifteen men each, all the time, and whoever is said to be ahead mostly wins', () => {
  const r = rng(4);
  let right = 0,
    of = 0,
    long = 0;
  for (let i = 0; i < 300; i++) {
    const t = G.tables();
    t.turn = i % 2;
    let said = null;
    while (t.won === null) {
      G.moves(t, r);
      for (const m of t.men) assert.ok(m.every(n => n >= 0) && m.reduce((a, b) => a + b, 0) === 15);
      for (let p = 1; p < 25; p++) assert.ok(!(t.men[0][p] && t.men[1][25 - p]), 'two on one point');
      if (t.n === 40 && t.won === null) said = G.ahead(t);
      assert.ok(t.n < 600);
    }
    long = Math.max(long, t.n);
    if (said !== null && Math.abs(said - 0.5) > 0.2) {
      of++;
      right += said > 0.5 === (t.won === 0);
    }
  }
  assert.ok(of > 60 && right / of > 0.72, `${right} of ${of}, longest ${long}`);
});
test('people look away, and look again, and it can be known when', () => {
  let n = 0;
  for (let t = 0; t < 2000; t += 0.5) n += G.looks('a', t, 0.4);
  assert.ok(n > 1200 && n < 2000, String(n));
  const d = G.turns('a', 12, 0.4);
  assert.notEqual(G.looks('a', 12, 0.4), G.looks('a', 12 + d, 0.4));
});

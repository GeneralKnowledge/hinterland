// Letters by bird and whoever keeps the birds (base/letters.js), with nobody watching.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { Thousand } = await import('hinterland/js/thousand.js');

const set = net(),
  // a world with people in its cities, for whoever keeps the birds is one of them
  world = seed => {
    const t = new Trade(set, new Ledger(), seed),
      cities = Object.values(set.sides).map(o => new Thousand({ name: o.seat, trade: () => t, door: i => Math.floor(i / 4), called: q => `P${Math.floor(q(1) * 1e4)}` })); // prettier-ignore
    for (const h of cities) t.residents.add(h.name, { at: () => null, any: (n, u) => (n === h.name ? h.any(u) : undefined), of: id => h.of(id), pay: (i, n) => h.pay(i, n), feed: (i, n) => h.feed(i, n), goes: (i, w, how) => h.goes(i, w, how) }); // prettier-ignore
    t.lived = d => (t.advance(d), cities.forEach(h => h.goesOn(d)));
    return t;
  },
  begun = (seed = 5) => {
    const t = world(seed);
    t.advance(3);
    const L = t.lofts.throne;
    L.r = () => 0.99; // no hawks
    L.s.birds.push(...L.s.air.splice(0).map(e => e.bird));
    L.post.s.desk.length = 0;
    L.post.r = () => 0.5; // nobody comes to the ladder, and nobody wonders
    return { t, L, P: L.post, to: L.s.birds.find(b => b.eats && t.node[b.eats].kind === 'town').eats };
  };

test('a letter goes out with a bird that knows the way, says what was written, and the bird is home the next day', () => {
  const { t, L, P, to } = begun(),
    bird = L.courier(to),
    l = P.write('answer', to, { n: 14 }),
    from = t.day;
  assert.ok(l);
  assert.equal(P.write('answer', to, { n: 14 }), null, 'one of a kind at a time');
  t.advance(from + 1);
  assert.ok(l.gone && l.there > l.gone);
  assert.equal(l.did, undefined, 'an honest keeper');
  t.advance(from + 2);
  assert.ok(L.s.birds.includes(bird));
  assert.equal(L.s.birds.filter(b => b.id === bird.id).length, 1);
});

test('no bird knows the way: nothing is written', () => {
  const { P } = begun();
  assert.equal(P.write('answer', 'nowhere', { n: 3 }), null);
});

test('nearly all letters arrive as they were written, and where they do not there is a reason', () => {
  let all = 0,
    odd = 0;
  for (const seed of [1, 2, 3, 4]) {
    const t = world(seed),
      seen = new Map();
    for (let d = 1; d <= 192; d++) {
      t.lived(d);
      for (const side of t.sides) for (const l of t.lofts[side].post.s.log) seen.set(side + l.id, l);
    }
    for (const l of seen.values()) {
      all++;
      if (l.lay) continue;
      if (l.did || l.sold) odd++;
      if (l.did) assert.ok(l.why, 'for a reason');
      else assert.deepEqual(l.says, l.wrote);
    }
  }
  if (process.env.TELL) console.log({ all, odd });
  assert.ok(all > 40, `${all} letters`);
  assert.ok(odd < all * 0.3, `${odd} of ${all}`);
});

test('somebody who has enough and was never wronged hardly listens; somebody poor and wronged does', () => {
  const { P } = begun(),
    p = P.who;
  assert.ok(p?.name);
  Object.assign(p, { coin: 20, bread: 9 });
  const before = P.weak(p);
  assert.ok(before < 0.35, `${before}`);
  Object.assign(p, { coin: 0, bread: 0 });
  assert.ok(P.weak(p) > before + 0.2);
});

test('played: a letter is read, written again and sent; the town believes it, and it comes out', () => {
  const { t, P, to } = begun();
  P.takesOver(t.day);
  assert.ok(P.yours && P.who === null);
  const l = P.write('answer', to, { n: 0 });
  P.hand(l, 'reads');
  P.hand(l, 'changes', { n: 14 });
  P.hand(l, 'sends');
  assert.equal(P.s.desk.length, 0);
  t.advance(t.day + 1);
  assert.deepEqual(l.wrote, { n: 0 });
  assert.ok(l.there);
  assert.ok(
    t.s.nodes[to].promised?.false || t.s.nodes[to].hunger < 0.12,
    'they wait for a cart that was never written of',
  );
  let end = null;
  t.onLettersRead = (side, f) => (end = f);
  P.s.smell = 1;
  P.dawn();
  assert.equal(end.name, 'you');
  assert.notEqual(end.end, 'wronged');
});

test('played: what is written back into its old words is as it was, and what is kept back never arrives', () => {
  const { t, P, to } = begun();
  P.takesOver(t.day);
  const a = P.write('answer', to, { n: 14 });
  P.hand(a, 'changes', { n: 0 });
  assert.equal(a.did, 'changed');
  P.hand(a, 'changes', { n: 14 });
  assert.equal(a.did, undefined);
  P.hand(a, 'holds');
  t.advance(t.day + 1.5);
  assert.equal(a.there, undefined);
});

test('played: what is left lying is sent by the child who helps', () => {
  const { t, P, to } = begun();
  P.takesOver(t.day);
  const l = P.write('answer', to, { n: 14 });
  t.advance(t.day + 2.5);
  assert.ok(l.there);
});

test('two letters for one bird: the second waits until it is back', () => {
  const { t, P, to } = begun();
  P.takesOver(t.day);
  const a = P.write('answer', to, { n: 14 }),
    b = P.write('own', to, { by: 'A', to: 'B', what: 'well' }),
    from = t.day;
  P.hand(a, 'sends');
  P.hand(b, 'sends');
  assert.ok(P.s.desk.includes(b) && !P.s.desk.includes(a));
  t.advance(from + 4);
  assert.ok(b.there > a.there + 0.3);
});

test('whoever had the work before is not blamed on the next', () => {
  const { t, P, to } = begun();
  P.takesOver(t.day);
  P.hand(P.write('answer', to, { n: 14 }), 'holds');
  P.leaves();
  P.s.smell = 1;
  P.r = () => 0.99;
  P.dawn();
  assert.equal(P.s.found, undefined);
  assert.ok(P.who);
});

test('it is written down and read again, letters in the air and on the desk too', () => {
  const { t, P, to } = begun();
  P.takesOver(t.day);
  P.write('answer', to, { n: 14 });
  const s = JSON.parse(JSON.stringify(t.s));
  assert.equal(s.nodes[P.loft.node].post.desk.length, 1);
});

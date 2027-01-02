// Small creatures that are caught and kept (base/cabinet.js), and the people who do the same (base/collectors.js).
import { copy, wrong } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const tag = () => ({ style: {}, dataset: {}, append() {}, setAttribute() {}, addEventListener() {}, replaceChildren() {} }); // prettier-ignore
globalThis.document = { createElement: tag, getElementById: () => true, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
const { game } = await import('./somebody.mjs');
const C = await import('base/cabinet.js'),
  { KINDS, Butterflies } = await import('base/butterflies.js'),
  { Small } = await import('base/small.js'),
  { Cabinet } = await import('hinterland/js/cabinet.js'),
  { known } = await import('base/roles.js'),
  { told } = await import('hinterland/js/told.js'),
  { CREATURES, NAMES, caught, fares, grow, refuses, tunnels, worth } = C,
  bad = s => /undefined|null|NaN|\[object/.test(s);

test('each is its own, can be said in words, and a finer one is worth more', () => {
  for (const k of Object.keys(KINDS)) assert.ok(CREATURES[k], `${k} can be caught`);
  for (const k of NAMES)
    for (const size of [0.8, 1, 1.25]) {
      const c = caught(k, { size, day: 12.4, at: 'by the lake', her: true });
      assert.ok(!bad(C.name(c) + C.says(c, 20) + C.list([c, c])), C.says(c, 20));
      assert.ok(worth(c) >= 1 && C.finer({ ...c, mm: c.mm + 2 }, c) && !C.finer(c, c));
    }
  assert.ok(worth(caught('adder', { size: 1.2, day: 1 })) > worth(caught('adder', { size: 0.9, day: 1 })));
  assert.ok(worth(caught('snail', { u: 0.001, day: 1 })) > 5 * worth(caught('snail', { u: 0.9, day: 1 })));
  assert.equal(C.measure({ k: 'blue', mm: 38 }), 'two fingers across');
  assert.equal(C.measure({ k: 'adder', mm: 620 }), 'two feet long');
});
test('what is alive goes in a box and what is dry in a case, and only so many', () => {
  const box = { keeps: [] },
    snake = caught('adder', { day: 1 }),
    frog = caught('frog', { day: 1 });
  assert.ok(refuses('case', {}, frog) && refuses('box', {}, caught('blue', { day: 1 })));
  assert.equal(refuses('box', box, snake), null);
  box.keeps.push(frog);
  assert.ok(refuses('box', box, snake), 'a snake wants it to itself');
  assert.equal(refuses('box', box, frog), null);
});
test('what lives is fed, sleeps through the winter, and goes its way if it is forgotten', () => {
  const p = { keeps: [caught('toad', { day: 10 })], fed: 10 };
  assert.deepEqual([12, 30, 45].map(d => fares(p, d)), ['well', 'hungry', 'gone']); // prettier-ignore
  p.fed = 70;
  assert.equal(fares(p, 90), 'asleep');
  assert.equal(fares(p, 100), 'well');
});
test('ants that are fed become many and dig; forgotten they dwindle and begin again; however often one looks it is the same', () => {
  const a = C.colony(0),
    b = C.colony(0);
  for (let d = 0; d <= 60; d++) {
    if (d % 10 === 0) a.fed = b.fed = d;
    grow(a, d);
    if (d % 10 === 9 || d === 60) grow(b, d);
  }
  assert.deepEqual(a, b);
  assert.ok(a.folk > 300 && a.dug > 0.9, JSON.stringify(a));
  const was = a.dug;
  grow(a, 400);
  assert.ok(a.folk < 30 && a.folk >= 10 && a.dug >= was);
  a.fed = 400;
  grow(a, 410);
  assert.ok(a.folk > 15);
});
test('their ways hang together, stay inside, and never run through one another', () => {
  for (const seed of [0.1, 0.37, 0.8]) {
    const l = tunnels(seed);
    assert.ok(l.length > 24, `${l.length}`);
    assert.deepEqual(l, tunnels(seed));
    for (const [i, o] of l.entries()) {
      assert.ok(o.of < i && o.b.every(v => v > 0 && v < 1));
      if (i) assert.deepEqual(o.a, l[o.of].b);
    }
  }
});
test('people collect by themselves: they find, swap, pay for what they lack, and leave it to somebody', () => {
  // a world in which one of them has coin to spare and still lacks something
  let trade, K, deeds, found;
  for (let seed = 3; seed < 15 && !found; seed++) {
    ({ trade } = game(seed, 30).roads);
    K = trade.collectors;
    const l = (deeds = []);
    trade.ledger.hears('test', e => l.push(e));
    trade.advance(260);
    const all = Object.entries(K.s);
    assert.ok(all.length > 3 && all.length < 60, `${all.length} collect`);
    assert.equal(wrong(K.s), null);
    assert.ok(deeds.some(e => e.kind === 'began a collection'));
    found = all.find(([id]) => K.is(id)?.coin > 20 && K.lacks(id).length);
  }
  assert.ok(found, 'nobody who collects has coin to spare');
  const name = id => trade.node[id]?.name ?? 'somewhere',
    [id, c] = found,
    p = K.is(id),
    k = K.lacks(id)[0],
    o = caught(k, { size: 1.1, day: 260 }),
    { coin } = K.wants(id, o),
    was = p.coin;
  assert.ok(coin > 0);
  assert.equal(K.takes(id, o, coin), coin);
  assert.ok(Math.abs(p.coin - (was - coin)) < 1e-6 && c.has[k] === o);
  assert.equal(K.wants(id, o), null, 'nobody wants the same one again');
  assert.equal(trade.owns.whose(`shelf:${id}`), id);
  // somebody dies, and it goes to somebody, or out
  const n = deeds.length;
  c.kin = trade.residents.kin(id).map(q => q.id);
  p.dies ? p.dies('illness') : (p.gone = 'dead');
  trade.advance(trade.day + 10);
  const end = deeds.slice(n).filter(e => e.of === c.name && /collection/.test(e.kind));
  assert.equal(end.length, 1, 'it is seen to once');
  assert.ok(!K.s[id]);
  for (const e of deeds.filter(e => /collection|shelf|swap|rare one/.test(e.kind))) assert.ok(!bad(told(e, name)), told(e, name)); // prettier-ignore
  for (const kind of new Set(deeds.filter(e => /collection|shelf|swap|rare one/.test(e.kind)).map(e => e.kind))) assert.ok(known(kind), `who is who in “${kind}”`); // prettier-ignore
  const saved = copy(trade.s.shelves);
  assert.deepEqual(saved, trade.s.shelves, 'plain data');
});
// Somebody in a meadow, without a picture: what of the game cabinet.js asks for.
const meadow = (trade = null) => {
  const g = {
    day: 30,
    date: () => g.day,
    st: { x: 0, y: 0, z: 0, hp: 1, sword: 2, arms: [2], kit: {}, bag: { food: 3, coin: 0 }, caught: [], book: {}, seen: { caught: 1 } }, // prettier-ignore
    said: [],
    hint: s => (assert.ok(!bad(s), s), g.said.push(s)),
    sound: { swish() {}, thud() {} },
    one: { play() {}, feel: () => g.hurt++, yaw: 0 },
    hurt: 0,
    life: {},
    horses: {},
    flight: {},
    traps: { carve: {} },
    angling: {},
    thieving: { creeping: false },
    crowd: { list: [], hunted: 0 },
    ownroom: { changed() {} },
    ledger: { s: { made: {} } },
    sky: { sun: { y: 1 } },
    shell: { play() {}, aside: p => (g.page = p) },
    errands: { talk: who => (g.talks = who) },
    roads: { trade: trade ?? { nearNode: () => ({ id: 'n', name: 'Ashcote', x: 90, z: 0 }) } },
  };
  g.butterflies = new Butterflies(null, { h: () => 0, warm: () => 1, year: () => 0.5, place: () => null }, { mesh: false }); // prettier-ignore
  g.smalls = { within: () => g.crawls ?? [], lift: b => (g.crawls = g.crawls.filter(o => o !== b)), put: () => ({}), take() {} }; // prettier-ignore
  g.cabinet = new Cabinet(g);
  return g;
};
const goes = (g, secs, speed, soft) => {
  for (let t = 0; t < secs; t += 0.03) {
    g.butterflies.update(0.03, g.st, speed, soft);
    g.cabinet.update(0.03, { playing: true });
  }
};
test('a butterfly lets whoever creeps come within reach of a net, and nobody else; and what sat there is what is caught', () => {
  for (const soft of [true, false]) {
    const g = meadow();
    g.st.kit.net = 1;
    g.thieving.creeping = soft;
    const f = g.butterflies.add('peacock', 1.4, 0, { does: 'rests', for: 99, sits: 2, y: 0.5, calm: 99, size: 0.045, odd: false }); // prettier-ignore
    goes(g, 0.1, soft ? 1 : 4, soft);
    assert.equal(f.sits > 0, soft, soft ? 'it sits' : 'it is up and away');
    if (!soft) continue;
    const h = g.cabinet.hands(g.st).find(h => /^Catch/.test(h.label));
    assert.equal(h.label, 'Catch the peacock butterfly');
    h.act();
    assert.equal(g.st.sword, 0, 'both hands for it');
    goes(g, 1.2, 0, true);
    assert.equal(g.st.sword, 2);
    const [c] = g.st.caught;
    assert.equal(c.k, 'peacock');
    assert.equal(c.mm, Math.round((66 * 0.045) / 0.032 / 1.025));
    assert.equal(c.at, 'near Ashcote');
    assert.ok(!g.butterflies.list.includes(f));
  }
});
test('the net comes down where it was: who has gone meanwhile is gone', () => {
  const g = meadow();
  g.st.kit.net = 1;
  const b = { kind: 'lizard', x: 1, y: 0, z: 0, size: 1, coat: 0, seed: 0.5 };
  g.crawls = [b];
  g.cabinet.hands(g.st)[0].act();
  b.x = 1.9;
  goes(g, 1.2, 0, true);
  assert.equal(g.st.caught.length, 0);
  assert.equal(g.said.length, 1);
  assert.equal(g.crawls.length, 1);
});
test('an adder bites a hand and not a net, and that never kills', () => {
  const g = meadow(),
    b = { kind: 'adder', x: 1, y: 0, z: 0, size: 1, coat: 2, seed: 0.5 };
  g.crawls = [b];
  assert.equal(g.cabinet.hands(g.st).length, 0, 'nobody picks up an adder by chance');
  g.thieving.creeping = true;
  for (let i = 0; i < 8; i++) {
    g.cabinet.hands(g.st)[0].act();
    goes(g, 1.2, 0, true);
  }
  assert.ok(g.hurt && g.st.hp > 0.1 && !g.st.caught.length);
  g.st.kit.net = 1;
  g.cabinet.hands(g.st)[0].act();
  goes(g, 1.2, 0, true);
  assert.deepEqual(
    [g.st.caught[0].k, g.st.caught[0].odd],
    ['adder', true],
    'and the black one is the rare one',
  );
  assert.equal(g.cabinet.cures().length, 1);
  assert.match(g.cabinet.loads()[0], /an adder/);
});
test('where one was taken nobody lives for a while, and then somebody does again', () => {
  const g = meadow();
  g.cabinet.emptied('web 1,1');
  assert.ok(g.cabinet.empty('web 1,1') && !g.cabinet.empty('web 2,2'));
  g.day += 13;
  assert.ok(!g.cabinet.empty('web 1,1'));
  g.cabinet.emptied('web 2,2');
  assert.deepEqual(Object.keys(g.st.book.emptied), ['web 2,2'], 'and nothing is remembered for ever');
});
test('a queen is only dug for when a box waits for her; and a day after day at home goes by', () => {
  const g = meadow(),
    p = { kind: 'ants', k: 0.3 },
    o = { id: 'b1', owner: 'you', has: [p] };
  g.under = { near: () => [{}] };
  g.cabinet.wait = 0;
  g.cabinet.update(0.1, { playing: false });
  assert.ok(!g.cabinet.hands(g.st).length);
  g.ledger.s.made.b1 = o;
  g.cabinet.wait = 0;
  g.cabinet.update(0.1, { playing: false });
  g.cabinet
    .hands(g.st)
    .find(h => /queen/.test(h.label))
    .act();
  assert.ok(g.st.kit.ants && g.st.hp < 1);
  p.colony = { day: 30, fed: 30, seen: 30, folk: 40, dug: 0 };
  for (g.day = 31; g.day < 60; g.day++) {
    if (g.day % 10 === 0) p.colony.fed = g.day;
    g.cabinet.dawn(o, g.day);
  }
  assert.ok(p.colony.folk > 120 && p.colony.dug > 0.2, `${p.colony.folk}`);
  const box = { kind: 'box', keeps: [caught('frog', { day: 1 })], fed: 2 };
  g.cabinet.dawn({ has: [box] }, 60);
  assert.equal(box.keeps.length, 0);
  assert.equal(box.left, 'a frog');
});
test('whoever collects can be asked, sold to, swapped with and given something', () => {
  const { trade } = game(3, 30).roads,
    K = trade.collectors;
  trade.advance(230);
  const [id, c] = Object.entries(K.s).find(([id]) => K.is(id)?.coin > 8 && K.lacks(id).length > 2),
    g = meadow(trade),
    n = trade.node[c.node],
    [a, b] = K.lacks(id);
  Object.assign(g.st, { x: n.x, z: n.z });
  g.crowd.list = [{ x: n.x + 1, z: n.z, p: { name: c.name } }];
  g.st.caught = [caught(a, { day: 1 }), caught(b, { day: 1 })];
  c.twice.cockchafer ??= caught('cockchafer', { day: 1 });
  const k = a === 'cockchafer' || b === 'cockchafer';
  g.cabinet.hands(g.st)[0].act();
  const says = (re, want = true) => {
    const t = g.talks();
    for (const s of [...t.text, ...t.replies.map(r => r[0])]) assert.ok(!bad(s), s);
    const r = t.replies.find(r => re.test(r[0]));
    assert.equal(!!r, want, `${re} in ${t.replies.map(r => r[0]).join(', ')}`);
    const s = r?.[1]();
    if (s) assert.ok(!bad(s), s);
  };
  says(/missing/);
  says(/^Sell/);
  assert.ok(g.st.bag.coin > 0 && g.st.caught.length === 1 && c.has[a]);
  if (!k) {
    says(/^Swap/);
    assert.equal(g.st.caught[0].k, Object.keys(CREATURES).includes(g.st.caught[0].k) && g.st.caught[0].k);
    assert.ok(c.has[b] && g.st.caught[0].k !== b);
  } else says(/^Give/);
  assert.equal(g.st.caught.filter(c => c.k === b).length, 0);
});
test('what hears feet lets whoever creeps come near, and one that was lifted is gone from its place', () => {
  const gone = new Set(),
    bask = Array.from({ length: 60 }, (_, i) => ({ id: `s${i}`, x: i * 9, y: 0, z: 0, r: 1, sun: 1 })),
    land = { h: () => 0, dark: () => 0, warm: () => 1, places: (kind, x, z, r) => (kind === 'bask' ? bask : []).filter(p => Math.hypot(p.x - x, p.z - z) < r), empty: id => gone.has(id), emptied: id => gone.add(id) }, // prettier-ignore
    s = new Small(null, null, land, { bodies: { draw() {} } });
  let near = 0,
    fled = 0;
  for (const p of bask) {
    // up to two metres from it, and then on tiptoe or not
    for (const soft of [true, false]) {
      for (let i = 0; i < 12; i++) s.update(0.1, { x: p.x, z: 9 }, 0, soft);
      const l = s.lizards.get(p.id);
      if (!l || l.away > 0) continue;
      s.update(0.05, { x: l.x, z: l.z + 1.9 }, 2, soft);
      if (soft) near += +(l.bolts == null && s.within(l.x, l.z, 0.1).includes(l));
      else fled += +(l.bolts != null);
      if (soft && p.x > 300) {
        assert.ok(s.lift(l));
        assert.ok(gone.has(p.id));
        for (let i = 0; i < 12; i++) s.update(0.1, { x: p.x, z: 9 }, 0);
        assert.ok(!s.lizards.get(p.id), 'nobody has moved in yet');
        break;
      }
    }
  }
  assert.ok(near > 5 && fled > 5, `${near} and ${fled}`);
});

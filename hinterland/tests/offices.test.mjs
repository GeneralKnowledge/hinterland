// The courthouse, the hall and the record house (js/street/offices.js, base/cases.js), and which doors they have (js/lodgings.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Street } = await import('../js/street/rules.js'),
  { HALL, CRIED } = await import('../js/street/offices.js'),
  { Said } = await import('../js/street/said.js'),
  { DESKS, DESK, OVER_DOOR } = await import('../js/desks.js'),
  { lodgings, jobOf } = await import('../js/thousand.js'),
  { Site } = await import('../js/cities.js'),
  { WORDS } = await import('lives/words.js'),
  { Cases } = await import('base/cases.js'),
  { Memory } = await import('base/memory.js'),
  { along: onto, long } = await import('base/townplan.js');
const bends = [[40, 10], [75, 22], [104, 14], [140, 40], [150, 82]], // prettier-ignore
  along = Site.prototype.street({ half: 5.4, at: d => onto(bends, -d).slice(0, 2) }, 0, long(bends)),
  N = 34,
  homes = Array.from({ length: N }, (_, i) => {
    const s = 6 + (i * (along.long - 12)) / N,
      side = (i % 2 ? 1 : -1) * 4.6,
      [x, z, dx, dz] = along.at(s, side, true);
    return { i, x, z, yaw: Math.atan2(-dz * side, dx * side), s, side };
  }),
  [gx, gz, ux, uz] = along.at(along.long + 20, 0, true);
function city(seed, { votes = true, care = 0.1 } = {}) {
  const ids = id => +String(id).slice(1),
    s = {},
    c = { grain: 0, clerks: 0 },
    clerk = () => ({ id: `c${++c.clerks}`, name: 'Vena', coin: 1, care, get gone() { return this.out; }, set gone(v) { this.out = v; c.keeper = clerk(); } }), // prettier-ignore
    scribe = { id: 'scr', name: 'Ila', coin: 4, care: 0.6 },
    trade = {
      s,
      day: 0,
      node: { Here: { id: 'Here' } },
      court: () => ({ holder: () => ({ name: 'Odo', just: 0.5, bold: 0.5, greed: 0.4 }) }),
      r: () => S.r('court'),
      residents: {
        person(id) {
          if (id === 'scr') return scribe;
          if (String(id)[0] === 'c') return id === c.keeper.id ? c.keeper : undefined;
          const p = S.s.people[ids(id)],
            h = p && S.of(p);
          return p ? { id, name: p.name, coin: h.coin / 4, bread: h.bread / h.folk.length, care: p.kind } : undefined; // prettier-ignore
        },
      },
    };
  c.keeper = clerk();
  trade.lives = new Memory({}, () => trade.day);
  const cases = new Cases(trade, 'Here', 'us'),
    set = { homes, along, gate: [gx, gz, ux, uz], store: [0, 0, 1], secs: 2100, names: [['Ser', 'Mar', 'Il', 'Ka', 'Bo'], ['ana', 'ek', 'is', 'un']], from: ['Birchholt'], name: 'Here', lives: () => trade.lives, cases: () => cases, mind: id => 'p' + id, local: ids, purse: { take: n => n, put() {} }, stories: () => null, offices: () => ({ votes, ruler: { name: 'R', just: 0.5 }, keeper: c.keeper, scribe, grain: n => ((c.grain += n), n), at: () => [5, 5] }) }, // prettier-ignore
    S = new Street(set, { seed, day: 0, past: 0 });
  let day = 0;
  return Object.assign(c, { S, cases, trade, scribe, O: S.offices, go(n) {
    for (let i = 0; i < n; i++) S.advance((trade.day = ++day));
  } }); // prettier-ignore
}
const all = [1, 2, 3, 4].map(k => city(k, { votes: k % 2 === 1 }));
for (const c of all) c.go(200);

test('over some streets it is all to be seen: decisions, locked doors, false papers and copies', () => {
  // one street in three locks somebody up in such a time: it is looked at until one does
  const want = ['decided', 'locked up', 'it says otherwise', 'found the copy'],
    kinds = new Set(all.flatMap(c => c.S.s.log.map(e => e.kind)));
  for (let k = 5; k < 30 && !want.every(x => kinds.has(x)); k++) {
    const c = city(k, { votes: k % 2 === 1 });
    c.go(200);
    for (const e of c.S.s.log) kinds.add(e.kind);
  }
  for (const k of want) assert.ok(kinds.has(k), k);
});
test('what is cried on one day is decided on the next one for it', () => {
  for (const { S } of all)
    for (const e of S.s.log) {
      const d = ((Math.floor(e.day) % 8) + 8) % 8;
      if (e.kind === 'wants it decided') assert.equal(d, CRIED);
      if (e.kind === 'decided' || e.kind === 'decided against') assert.equal(d, HALL);
    }
});
test('whoever is locked up earns nothing, and is let out once it is judged', () => {
  for (const { S, O, cases } of all)
    for (const p of Object.values(S.s.people))
      if (p.jail) assert.ok(cases.s.open.some(c => O.local(c.thinks) === p.id) && p.held > 0);
});
// Any head of a house to whom it could happen, on any of the streets.
const two = ({ S }) => S.houses.filter(h => h.home !== null).map(h => S.head(h));
test('a false deed gives a house to somebody else, until the copy is found', () => {
  const c = all[0],
    { S, O } = c,
    [a, b] = two(c),
    i = S.of(b).home,
    from = S.s.doors[i],
    was = O.s.wrong.length;
  c.keeper.coin = 0;
  S.of(a).coin = 100;
  let w = null;
  for (let n = 0; n < 20 && !w; n++) {
    c.keeper.care = 0;
    w = O.asks(a.id, 'deed', b.id, { i, from }, S.set.offices()) ?? null;
  }
  assert.ok(w, 'somebody poor who does not care much does it in the end');
  assert.equal(S.s.doors[i], S.of(a).id);
  assert.equal(S.of(a).coin, 60);
  const k = c.keeper;
  O.found(w, 'you');
  assert.equal(S.s.doors[i], from);
  assert.equal(O.s.wrong.length, was);
  assert.notEqual(c.keeper, k, 'and somebody else keeps the records');
  assert.ok(c.cases.s.open.some(q => q.kind === 'forged' && q.thinks === S.mind(a.id)));
});
test('whoever cares about their work calls the guard', () => {
  const c = city(9, { care: 1 }), // and is not in need
    [a, b] = two(c),
    from = c.S.s.doors[c.S.of(b).home];
  c.go(1);
  c.keeper.coin = 10;
  c.S.of(a).coin = 100;
  c.O.asks(a.id, 'deed', b.id, { i: c.S.of(b).home, from }, c.S.set.offices());
  assert.equal(c.S.of(a).coin, 100);
  assert.equal(c.S.s.doors[c.S.of(b).home], from);
  assert.ok(c.S.s.log.some(e => e.kind === 'would not be paid'));
});
test('bread that is decided on comes out of the store of the city, loaf for loaf', () => {
  const c = city(5);
  c.go(1);
  for (const h of c.S.houses) Object.assign(h, { coin: 2, bread: 0, hungry: 2 });
  const p = c.S.head(c.S.houses.find(h => h.home !== null)),
    sum = () => c.S.houses.reduce((n, h) => n + h.bread, 0);
  c.O.s.matter = { what: 'bread', by: p.id, day: 0 };
  c.S.s.d += (HALL - c.O.weekday + 8) % 8;
  c.O.day();
  assert.ok(c.O.s.last.good && c.grain > 0);
  assert.equal(sum(), c.grain);
});
test('nobody likes to hold up a hand against their own landlord', () => {
  let less = 0;
  for (const c of all) {
    const { S, O } = c,
      l = S.houses.filter(
        h => h.home !== null && S.s.doors[h.home] !== h.id && S.s.houses[S.s.doors[h.home]],
      );
    if (!l.length) continue;
    const own = h => S.s.houses[S.s.doors[h.home]];
    for (const h of l) h.late = 1;
    const with_ = S.head(l[0]);
    O.s.matter = { what: 'rent', by: with_.id, day: 0 };
    const v = O.hands();
    for (const h of l.slice(1)) if (S.owns(own(h)).length > 1 && v.find(o => o.h === h).v < 1.35) less++;
    O.s.matter = null;
  }
  assert.ok(less > 0);
});
test('somebody who saw it stands up when the wrong one is there', () => {
  const people = Object.fromEntries(['owner', 'thief', 'saw', 'other'].map(id => [id, { id, name: id, coin: 10, bread: 3, care: 0.5 }])), // prettier-ignore
    log = [],
    trade = { s: {}, day: 1, r: () => 0.05, lives: new Memory({}, () => 1), residents: { person: id => people[id] }, court: () => ({ holder: () => ({ name: 'Odo', just: 0.5, bold: 0.5, greed: 0.2 }) }) }, // prettier-ignore
    C = new Cases(trade, 'Here', 'us');
  C.on = (kind, o) => log.push([kind, o.by]);
  const c = C.done({ day: 1, by: 'thief', to: 'owner', what: 'coin', worth: 5, place: 'Here', saw: ['saw'] }); // prettier-ignore
  Object.assign(c, { thinks: 'other', sure: 0.7 });
  C.brings(c.id, 1);
  C.sits(2, { open: true });
  assert.ok(log.some(([k, by]) => k === 'spoke' && by === 'saw'));
  assert.ok(
    C.s.open.some(c => c.thinks === 'thief'),
    'and it is somebody else’s turn',
  );
});
test('every new wrong has words, and people of the street speak of all this', () => {
  assert.ok(WORDS.forged && WORDS.boughtvote);
  const said = all.flatMap(c => {
    const T = new Said(c.S);
    return Object.keys(c.S.s.people).flatMap(i => [0, 1, 2, 3, 4, 5].map(n => T.line(+i, n, { u: 0.4 })));
  });
  assert.ok(
    said.every(t => !/undefined|null|NaN/.test(t ?? '')),
    said.find(t => /undefined|null|NaN/.test(t ?? '')),
  );
  assert.ok(said.some(t => /for it and|record house|behind the court|in the hall/i.test(t ?? '')));
});
test('a city has five such houses where there is room for them, and nobody lives in one', () => {
  const doors = Array.from({ length: 700 }, (_, k) => ({ i: 1000 + k * 3 })),
    L = lodgings(doors, 5);
  assert.deepEqual([...L.offices.values()].sort(), Object.keys(DESK).sort());
  assert.deepEqual(Object.keys(OVER_DOOR).sort(), Object.keys(DESK).sort());
  for (const i of L.offices.keys()) assert.ok(!L.use.has(i) && !L.shops.has(i));
  assert.equal(lodgings(doors.slice(0, 120), 5).offices.size, 0);
  const at = [...L.offices.keys()][0],
    gone = lodgings(doors.filter(d => d.i !== at), 5).offices; // prettier-ignore
  assert.equal(gone.size, 5, 'if one burns, another house is taken for it');
  for (const i in DESKS) assert.equal(jobOf(+i), 'townsman');
});

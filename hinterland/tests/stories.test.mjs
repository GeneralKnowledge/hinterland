// What goes on between the people of a street (js/street/stories.js): by the rules of the villages, with the street's own people, coin and judge.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Street } = await import('../js/street/rules.js'),
  { pack, unpack } = await import('../js/street/pack.js'),
  { ofStories, TALES } = await import('../js/wordof.js'),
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
  [gx, gz, ux, uz] = along.at(along.long + 20, 0, true),
  copy = o => JSON.parse(JSON.stringify(o));
// A street with a judge and a book of everybody. from: what was kept of one, to go on with.
function city(seed, { on = true, from = null } = {}) {
  const told = [],
    ids = id => +String(id).slice(1),
    s = from?.trade ?? {},
    trade = {
      s,
      day: from?.day ?? 0,
      node: { Here: { id: 'Here' } },
      court: () => ({ holder: () => ({ name: 'Odo', just: 0.5, bold: 0.5, greed: 0.4 }) }),
      r: () => S.r('court'),
      residents: {
        person(id) {
          const p = S.s.people[ids(id)],
            h = p && S.of(p);
          return p ? { id, name: p.name, coin: h.coin / 4, bread: h.bread / h.folk.length, care: p.kind } : undefined; // prettier-ignore
        },
      },
    },
    lives = from?.lives ?? {};
  trade.lives = new Memory(lives, () => trade.day);
  const cases = new Cases(trade, 'Here', 'us'),
    c = { trade, cases, told, purse: 0 };
  const set = { homes, along, gate: [gx, gz, ux, uz], store: [0, 0, 1], secs: 2100, names: [['Ser', 'Mar', 'Il', 'Ka', 'Bo'], ['ana', 'ek', 'is', 'un']], from: ['Birchholt'], name: 'Here', lives: () => trade.lives, cases: () => cases, mind: id => 'p' + id, local: ids, purse: { take: n => n, put: n => (c.purse += n) }, stories: () => (on ? (e, name) => told.push({ ...e, say: [name(e.by), name(e.to), name(e.who[0])] }) : null) }, // prettier-ignore
    S = new Street(set, from ? { state: unpack(from.street) } : { seed, day: 0, past: 0 });
  let day = trade.day;
  return Object.assign(c, {
    S,
    go(n) {
      for (let i = 0; i < n; i++) {
        trade.day = ++day;
        S.advance(day);
      }
    },
    keep: () => copy({ street: pack(S.s), trade: s, lives, day }),
  });
}
const coin = c => Object.values(c.S.s.houses).reduce((n, h) => n + h.coin, c.purse),
  near = (a, b) => Math.abs(a - b) < 1e-6;

test('stories: only where the city asks for them', () => {
  const c = city(1, { on: false });
  c.go(20);
  assert.equal(c.S.stories, null);
  assert.equal(c.S.s.stories, undefined);
});
test('stories: over some years they are of many kinds, have words, make no coin, and hang on nothing that is gone', () => {
  const kinds = new Set();
  for (const seed of [1, 2, 3]) {
    const c = city(seed);
    c.go(1);
    const L = c.S.stories,
      day = L.day.bind(L);
    L.day = () => {
      const n = coin(c);
      day();
      assert(near(coin(c), n), 'coin that nobody had');
      for (const x of L.rest.missing.open) if (L.b.is(x.p)) assert(!c.S.able(+x.p.slice(1)), 'who is missing is not to be seen'); // prettier-ignore
    };
    c.go(182);
    const lately = new Set(Object.keys(c.S.s.people).map(i => 'p' + i)); // what somebody knew is let go of every eighth day, so not yet for all who went since
    c.go(8);
    for (const e of c.told) {
      kinds.add(e.kind);
      if (WORDS[e.kind]) assert(!/undefined|null/.test(WORDS[e.kind](e).join('')), e.kind);
      else assert(L.words.what(null, L.b.w.events.find(o => o.id === e.id) ?? { ...e, why: [] }), e.kind);
    }
    const { w } = L.b,
      is = new Set(w.events.map(e => e.id));
    for (const k of w.knows) assert(is.has(k.of) && (L.b.is(k.who) || lately.has(k.who)), k.id);
    for (const e of w.events) for (const y of e.why) assert(is.has(y), `${e.id} because of ${y}`);
    for (const t of w.things)
      assert(t.end !== null || t.own.at(-1).until !== null || L.b.is(t.own.at(-1).who));
    assert(w.events.length < 500 && JSON.stringify(pack(c.S.s).stories).length < 170000, 'too much is kept');
    for (const h of c.S.houses) assert(h.folk.length && h.folk.every(i => c.S.s.people[i].home === h.id));
    assert(
      Object.keys(c.S.s.people).some(i => L.says(i).length),
      'and people tell of it',
    );
    for (const i in c.S.s.people)
      for (const t of L.says(i)) assert(!/undefined|null|(?<!believe it) of me\b/.test(t), t);
  }
  assert(kinds.size > 25, [...kinds].join(' '));
  for (const k of ['played', 'accused', 'punished', 'reached', 'gone', 'wasback', 'quarrel']) assert(kinds.has(k), k); // prettier-ignore
});
test('stories: a street that was put away goes on as if it had not been', () => {
  const a = city(2);
  a.go(70);
  const b = city(2, { from: a.keep() });
  a.go(40);
  b.go(40);
  assert.deepEqual(b.keep(), a.keep());
});
test('stories: who has stood there for another is cleared once the truth is out', () => {
  const c = city(4);
  c.go(3);
  const [by, to, not] = c.S.houses.map(h => 'p' + c.S.head(h).id),
    q = c.cases.done({ by, to, what: 'coin', worth: 30, day: c.trade.day });
  Object.assign(q, { thinks: not, sure: 1 });
  c.cases.brings(q.id, c.trade.day);
  assert.equal(c.cases.truth(q.id, c.trade.day), false, 'nobody has been judged yet');
  c.cases.settled(q.id, 'shamed', c.trade.day, 1.2);
  if (!c.cases.find(q.id)) {
    assert.equal(c.cases.record(not).length, 1);
    assert(c.cases.truth(q.id, c.trade.day));
  }
  assert.equal(c.cases.record(not).length, 0);
  assert.equal(c.cases.find(q.id).thinks, by);
});
test('stories: what the road hears of it can be said', () => {
  const said = [],
    trade = { node: { Here: {} }, note: (kind, at, o) => said.push(o) },
    name = id => ({ p1: 'Ana', p2: 'Bo', p3: 'Ilun' })[id];
  for (const e of [
    ...['spokeup', 'brokeseal', 'confessed', 'sentmen', 'escaped', 'losteye'].map(kind => ({ kind })),
    { kind: 'foundher', more: { guilty: true } },
    { kind: 'knewagain', what: 'gold cup' },
  ])
    assert(ofStories(trade, 'Here', { by: 'p1', to: 'p2', who: ['p3'], ...e }, name, id => id) !== null, e.kind); // prettier-ignore
  for (const o of said) assert(!/undefined|null/.test(TALES[o.did](o, 'Here')), o.did);
  assert.equal(ofStories(trade, 'Here', { kind: 'knewagain', what: 'dice', by: 'p1', to: 'p2', who: [] }, name, id => id), null); // prettier-ignore
});

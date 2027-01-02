// Mice, cats and begging where somebody plays: in the two villages (lives/pests.js) as one of them, and everywhere else (base/happens.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { run } = await import('../../lives/tools/afar.mjs'),
  { set, world, bad } = await import('./somebody.mjs'),
  { business } = await import('hinterland/js/life/business.js'),
  { stakes } = await import('hinterland/js/life/stakes.js'),
  { Said } = await import('hinterland/js/village/said.js'),
  { GOES, WORDS } = await import('hinterland/js/happenwords.js'),
  { told } = await import('hinterland/js/told.js');

test('a child asks whoever plays their mother or father, and is answered', () => {
  for (const [way, cat] of [[/^Yes/, 1], [/traps/, 0], [/^Say no/, 0]]) {
    const L = run(2, 1, null, { all: true }),
      { b } = L,
      P = L.pests,
      h = L.rest.homes.find(h => b.members(h).some(p => L.age(p) > 4 && L.age(p) < 14) && L.age(L.head(h)) > 20),
      me = (L.rest.you = L.head(h)),
      kid = b.members(h).find(p => L.age(p) > 4 && L.age(p) < 14);
    for (const q of b.members(h)) b.get(q).ill = null;
    while (L.has(h, 'cat')) L.animals.leaves(h, 'cat');
    const mice = b.tell('mice', { to: h, what: 'mice', place: b.place(h) }),
      e = b.tell('begged', { by: kid, to: me, what: 'cat', place: b.place(h), why: [mice], more: { for: 'mice' } });
    P.r.at[h] = { kind: 'mice', n: 12, e: mice, eaten: 0 };
    P.r.begs[h] = { p: kid, to: me, what: 'cat', n: 1, e, due: b.day + 9 };
    const said = new Said(L),
      x = { said, t: 0.5, bag: { coin: 9, food: 1 }, kit: {}, s: {}, has: () => false, arm() {}, fish: null },
      o = business(L, me, x).find(o => o.kind === 'begs');
    assert.ok(o && !bad(o.says) && /mice/.test(o.says), o?.says);
    assert.ok(stakes(L, me).some(s => s.kind === 'mice') || stakes(L, me).length > 3);
    assert.ok([...said.mice(me), ...said.mice(kid)].every(s => !bad(s)));
    assert.ok(!bad(o.ways.find(([t]) => way.test(t))[1]()));
    assert.equal(L.has(h, 'cat'), cat);
    assert.ok(!business(L, me, x).some(o => o.kind === 'begs'), 'answered is answered');
    for (const e of b.w.events.slice(-4)) for (const q of [null, me, kid]) assert.ok(!bad(said.what(q, e) ?? ''), e.kind);
  }
}); // prettier-ignore
test('elsewhere too a cat is the end of the mice, whatever they tried first, and begging comes to an end', () => {
  const how = {},
    name = id => id;
  for (let seed = 1; seed <= 3; seed++) {
    const t = world(seed, 20),
      H = t.happens;
    t.ledger.hears('test', e => /cat|mice|have it|with it/.test(e.kind) && assert.ok(!bad(told(e, name, '') ?? ''), e.kind)); // prettier-ignore
    for (const [kind, ways] of [
      ['mice', ['cat', 'traps', 'leave']],
      ['begs', ['yes', 'later', 'no']],
    ])
      // prettier-ignore
      for (const way of ways) {
        let h = null;
        for (const n of set.nodes) for (const p of H.people(n.id)) h ??= H.comes(p, n, kind);
        assert.ok(h, kind);
        const w = { ...h, name: h.what, pet: `a ${h.what}`, Other: h.other };
        for (const s of [...WORDS[kind].asks(w), ...Object.values(WORDS[kind].ways).flatMap(o => [o.tell, o.says]).map(f => (typeof f === 'function' ? f(w) : f))]) assert.ok(!bad(s), s); // prettier-ignore
        H.choose(h, way, 'you');
        if (!h.over) assert.ok(!bad(GOES[`${kind} ${way}`](w)));
        for (let i = 0; i < 90 && !h.over; i++) t.advance(Math.floor(t.day) + 1);
        assert.ok(h.over, `${kind} ${way}`);
        how[h.how] = (how[h.how] ?? 0) + 1;
        if (kind === 'mice' && h.how !== 'gone') assert.ok(H.s.pets[h.node].some(o => o.id === h.id && o.kind === 'cat'), h.how); // prettier-ignore
      }
  }
  assert.ok(how['rid of them'] && how['rid at last'] && how['has it'], JSON.stringify(how));
});

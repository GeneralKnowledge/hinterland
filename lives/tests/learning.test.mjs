// Children who go to a master (learning.js): who goes, what they learn, what is done to them, and what becomes of it.
import '../../hinterland/tests/hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Book } = await import('record/book.js'),
  { check } = await import('record/form.js'),
  { terse, wordy } = await import('record/keep.js'),
  { Lives } = await import('lives/days.js'),
  { TAUGHT } = await import('lives/learning.js'),
  { Said } = await import('hinterland/js/village/said.js'),
  { found } = await import('hinterland/js/village/found.js');

function world(seed) {
  const o = found({ seed, town: { name: 'Town', at: [0, 0] }, village: { name: 'Village', at: [0, 900] } }),
    L = new Lives(new Book(o.world), o.at);
  L.poor.begin();
  L.learning.begin();
  L.marked.begin();
  return L;
}
const live = (L, n, f) => {
  for (let i = 0; i < n; i++) {
    L.step();
    f?.();
  }
  return L;
};
const KINDS = ['bound', 'beat', 'shown', 'ranhome', 'sentback', 'learned', 'tookshop', 'shutshop', 'openedup'];

test('children go to where something is made, live there, and know the trade after some years', () => {
  const n = {};
  for (let seed = 1; seed <= 6; seed++) {
    const L = world(seed),
      { b, learning: S } = L,
      said = new Said(L);
    live(L, 300, () => {
      for (const p in S.s.of) {
        const o = S.of(p);
        if (!b.is(p) || L.home(p) !== o.at) continue; // seen to in the morning
        assert.ok(TAUGHT.includes(o.trade) && L.age(p) >= 12);
        assert.ok(S.skill(p, o.trade) <= 1 && !o.done === S.skill(p, o.trade) < 1);
        assert.notEqual(S.master(o.at), p);
      }
    });
    assert.deepEqual(check(b.w), []);
    for (const e of b.w.events.filter(e => KINDS.includes(e.kind))) {
      n[e.kind] = (n[e.kind] ?? 0) + 1;
      assert.ok(!/undefined|null|NaN/.test(said.what(null, e)), said.what(null, e));
      if (e.kind === 'bound')
        assert.ok(e.day - b.get(e.by).born < 17 * 96 && !L.kin.parents(e.by).includes(e.to));
    }
    for (const p of L.people()) for (const t of said.lines(p)) assert.ok(t && !/undefined|NaN/.test(t), t);
  }
  assert.ok(n.bound >= 12 && n.learned >= 3 && n.shown > 5 && n.beat > 5, JSON.stringify(n));
});
test('a blow at work stays with whoever got it, and an unkind master gives more of them', () => {
  const L = world(3),
    { b, learning: S } = L,
    child = L.people().find(
      p => L.age(p) >= 12 && L.age(p) < 17 && L.home(p) !== L.rest.homes.find(h => S.room(h)),
    );
  assert.ok(child);
  const h = L.rest.homes.find(h => h !== L.home(child) && S.room(h)),
    was = L.feel(child, S.master(h));
  S.binds(child, h);
  assert.equal(L.home(child), h);
  const m = S.master(h);
  b.get(m).temper.kind = 0;
  live(L, 60);
  const l = b.w.events.filter(e => e.kind === 'beat' && e.to === child);
  if (b.is(child) && S.of(child)) assert.ok(l.length);
  assert.ok(!l.length || L.marked.marks(child).some(x => x.about === m) || L.feel(child, m) < was + 0.25);
});
test('put away and taken up again it goes on the same; and without begin() nobody goes', () => {
  const a = live(world(2), 120),
    c = new Lives(new Book(wordy(JSON.parse(JSON.stringify(terse(a.b.w))))));
  live(a, 60);
  live(c, 60);
  assert.deepEqual(c.rest.learning, a.rest.learning);
  const o = found({ seed: 2, town: { name: 'T', at: [0, 0] }, village: { name: 'V', at: [0, 900] } }),
    L = live(new Lives(new Book(o.world), o.at), 60);
  assert.ok(!L.b.w.events.some(e => KINDS.includes(e.kind)));
});
test('whoever leaves while they learn and comes back years later has a place again, or somebody else has it, or nobody is left who knows how', () => {
  const how = {};
  for (let seed = 1; seed <= 10; seed++)
    for (const meanwhile of ['nothing', 'another', 'dead']) {
      const L = world(seed),
        { b, learning: S } = L,
        h = L.rest.homes.find(h => S.room(h) && S.trade(h)),
        here = h && b.place(h),
        [p, q] = L.people().filter(p => L.age(p) >= 16 && L.home(p) !== h && b.place(p) === here && L.mayGo(p)); // prettier-ignore
      if (!q) continue;
      S.binds(p, h);
      S.s.knows[p] = { [S.trade(h)]: 0.7 };
      L.rest.wild ??= [];
      const trade = S.trade(h);
      if (!L.goesOff(p, 'wild')) continue;
      live(L, 30);
      assert.equal(S.skill(p, trade), 0.7, 'hands do not forget');
      assert.ok(S.of(p), 'nor is it forgotten where they learned');
      if (meanwhile === 'another' && S.trade(h)) S.binds(q, h);
      if (meanwhile === 'dead') for (const x of [...b.members(h)]) L.die(x, 'a fever', []);
      L.comesHome(p, here, 0);
      const first = S.returns(p),
        then = first?.how === 'taken' ? S.returns(p, true) : null;
      (how[meanwhile] ??= []).push([first, then].filter(Boolean).map(o => o.how + (o.what === 'the fields' ? ' fields' : '')).join()); // prettier-ignore
      assert.ok(L.home(p));
      if (first?.how === 'taken') assert.equal(S.of(first.by)?.at, h);
      assert.deepEqual(check(b.w), []);
      const said = new Said(L);
      for (const e of b.w.events)
        if (['tookagain', 'openedup'].includes(e.kind))
          assert.ok(!/undefined|null|NaN/.test(said.what(null, e)));
      live(L, 20);
    }
  assert.ok(how.nothing?.includes('again'), JSON.stringify(how));
  assert.ok(
    how.another?.some(s => s.startsWith('taken')),
    JSON.stringify(how),
  );
  assert.ok(how.dead?.length && !how.dead.includes('again'), JSON.stringify(how));
});

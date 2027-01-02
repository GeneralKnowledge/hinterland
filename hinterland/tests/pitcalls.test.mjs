// Who comes up to whoever lives behind the fighting pit (base/pitcalls.js): only with a reason that is so, once, and no coin comes from nowhere.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { begun } = await import('./thousands.mjs');
const { WORK } = await import('base/pitday.js');

// Somebody who sleeps there and is on tonight's bill against somebody who cannot stand them, in the first world from there on where there are enough for it.
function lodged(from = 3, coin = 20) {
  for (let seed = from; seed < from + 30; seed++) {
    const t = begun(seed, 12),
      { pit } = t.works.meridian,
      { back, calls } = pit;
    back.purse = { coin };
    Object.assign(pit.s.you, { lives: true, known: 1 });
    const l = back.lives.filter(id => id !== 'you' && !pit.man(id).she);
    if (l.length < 2) continue;
    const [foe, friend] = l;
    for (const id of back.lives) if (id !== 'you') back.turns(id, 'you', -back.likes(id, 'you'));
    back.turns(foe, 'you', -0.45);
    back.turns(friend, 'you', 0.5);
    back.s.plans = [];
    pit.man(friend).hurt = 0;
    t.advance(Math.floor(t.day) + 0.2);
    const b = pit.bills(foe);
    if (b)
      return {
        t,
        pit,
        back,
        calls,
        foe,
        friend,
        b,
        all: () => t.purses.all + back.purse.coin + pit.s.you.due,
      };
  }
  assert.fail('no such world');
}
const ends = (L, won) =>
  L.pit.settle(L.b, { won: (L.b.a === 'you') === won ? 0 : 1, how: 'down', round: 3, hurt: [{}, {}] });

test('each comes once, when there is a reason, and says what is so', () => {
  const { pit, calls, foe, friend } = lodged();
  const came = {};
  for (let h = 0.2; h < 0.47; h += 0.01) {
    const c = calls.next(h);
    if (!c) continue;
    assert.ok(!came[c.kind], `${c.kind} twice`);
    came[c.kind] = c;
    if (c.kind === 'falls') calls.falls(c, false);
    else calls.had(c.kind);
  }
  assert.equal(came.shows.id, friend);
  assert.equal(came.place.id, foe);
  assert.equal(came.knows.foe, foe);
  const d = pit.dials(foe),
    { of } = came.knows;
  assert.ok(of.length > 0 && of.length < 3);
  for (const [k, so] of Object.entries({ quick: d.quick > 0.35, slow: d.quick < 0.5, left: d.lefty, kicks: d.style === 'kicker', soft: d.tough < 0.5 })) assert.ok(!of.includes(k) || so, k); // prettier-ignore
  assert.equal(calls.next(0.6), null, 'nobody comes while the house is open and nothing has been settled');
});
test('going down for coin: half before, half after; or it is wanted back; and it is somebody’s all the time', () => {
  for (const won of [false, true]) {
    const L = lodged(won ? 9 : 3),
      { pit, back, calls, all } = L;
    let c = null;
    for (let h = 0.3; h < 0.47 && c?.kind !== 'falls'; h += 0.01) {
      c = calls.next(h);
      if (c && c.kind !== 'falls') calls.had(c.kind);
    }
    assert.equal(c?.kind, 'falls');
    const was = all(),
      mine = back.purse.coin,
      got = calls.falls(c, true);
    assert.ok(got > 0 && back.purse.coin === mine + got);
    assert.ok(Math.abs(all() - was) < 1e-6);
    ends(L, won);
    const then = all(),
      n = calls.next(0.8);
    assert.equal(n.kind, won ? 'back' : 'pays');
    assert.equal(n.id, c.id);
    if (won) {
      calls.gives(false);
      const p = back.s.plans.find(p => p.to === 'you');
      assert.ok(p && p.for === c.id, 'somebody is sent');
    } else assert.ok(calls.pays() > 0);
    assert.ok(Math.abs(all() - then) < 1e-6);
    assert.equal(calls.next(0.8).kind, 'after');
    calls.had('after');
    assert.equal(calls.next(0.8), null);
    assert.equal(pit.s.calls.deal, null);
  }
});
test('in the night: whoever wakes sees who it is, and whoever takes hold of them or has a friend there keeps what they have', () => {
  const seen = {};
  for (const how of ['grabs', 'shouts', 'still'])
    for (const strong of [0.05, 1]) {
      const L = lodged(3, 30),
        { back, calls, foe } = L;
      Object.assign(back.you, { strong, quick: strong });
      back.s.plans = [{ by: foe, to: 'you', what: 'purse' }];
      const { stirs } = calls,
        was = L.all(),
        o = calls.wakes(how),
        [n] = back.s.news;
      assert.equal(stirs.by, foe);
      assert.equal(o.by, foe);
      assert.equal(calls.stirs, null, 'it is over');
      assert.deepEqual([n.by, n.stopped ?? null], [foe, o.stopped ?? null]);
      assert.equal(back.purse.coin < 30, !o.stopped);
      assert.ok(Math.abs(L.all() - was) < 1e-6);
      seen[how + strong] = o.stopped;
      if (how === 'shouts') assert.equal(o.stopped, L.friend);
    }
  assert.equal(seen.grabs1, 'you');
  assert.equal(seen['grabs0.05'], null);
  assert.equal(seen.still1, null);
});
test('whoever has taken the hand of whoever plays, and meant it, does not stand before their straw the same night', () => {
  for (const seed of [3, 9, 15, 21]) {
    const L = lodged(seed, 30),
      { back, calls, foe } = L;
    for (const id of back.lives) if (id !== 'you' && id !== foe) back.turns(id, 'you', 1);
    ends(L, true);
    back.s.plans = [{ by: foe, to: 'you', what: 'hand' }];
    const { how } = calls.next(0.7);
    calls.hand(foe, true);
    calls.nightly();
    assert.equal(calls.stirs?.by ?? null, how === 'spits' ? foe : null);
  }
});
test('whoever has won is worth more the next time, whoever they are', () => {
  const L = lodged();
  ends(L, true);
  const first = L.b.prize;
  L.pit.s.you.won = 8;
  L.pit.s.house.coin += 20;
  L.b.won = undefined;
  ends(L, true);
  assert.ok(L.b.prize > first, `${first}, then ${L.b.prize}`);
});
test('whose turn it is is said before it is late, and whoever has done it for them says so afterwards, and not before', () => {
  const { t, pit, back, calls } = lodged();
  let day = Math.floor(t.day) + 1;
  t.advance(day + 0.04);
  back.work.dawn(day);
  while (back.work.who.water !== 'you') (t.advance(++day + 0.04), back.work.dawn(day));
  const said = {};
  for (let h = 0.04; h < 0.45; h += 0.01) {
    t.advance(day + h);
    back.work.tick(h);
    const c = calls.next(h);
    if (!c) continue;
    said[c.kind] ??= { h, ...c };
    if (c.kind === 'falls') calls.falls(c, false);
    else calls.had(c.kind);
  }
  assert.equal(said.turn?.what, 'water');
  assert.ok(said.turn.h < WORK.water.due);
  assert.equal(said.did?.what, 'water');
  assert.ok(said.did.h >= WORK.water.due);
  const { id } = said.did,
    p = pit.person(id),
    all = back.purse.coin + p.coin,
    was = back.likes(id, 'you');
  calls.owns(id, 'coin');
  assert.equal(back.purse.coin + p.coin, all);
  assert.ok(back.likes(id, 'you') > was);
});

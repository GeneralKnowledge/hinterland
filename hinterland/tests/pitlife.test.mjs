// Living behind the fighting pit (base/pitlife.js): who likes whom, who comes at night, whose coin it is, and the bouts that are not simply one against one.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const { begun } = await import('./thousands.mjs'),
  { Bout } = await import('base/boxing.js'),
  { told } = await import('hinterland/js/told.js');

// Somebody who sleeps there, with so much in their purse, in a world that has gone on for a while.
const lodged = (seed, coin = 30, days = 14) => {
  const t = begun(seed, days),
    { pit } = t.works.meridian;
  pit.back.purse = { coin };
  pit.s.you.lives = true;
  pit.s.you.known = 1;
  return { t, pit, back: pit.back, purse: pit.back.purse, all: () => t.purses.all + pit.back.purse.coin, goes: () => t.advance(Math.floor(t.day) + 1) }; // prettier-ignore
};

test('they have friends and enemies, and enemies come at night, to anybody', () => {
  let nights = 0,
    to = 0,
    stopped = 0;
  const what = {};
  for (const seed of [3, 4]) {
    const { t, pit, back, purse, goes } = lodged(seed),
      note = t.note.bind(t);
    t.note = (k, at, o) => {
      if (k === 'pit night') {
        nights++;
        what[o.what] = (what[o.what] ?? 0) + 1;
        assert.match(told({ kind: k, ...o, node: 'meridian' }, () => 'Meridian') ?? '', /^[A-Z](?!.*(undefined|null|NaN)).*\.$/); // prettier-ignore
      }
      return note(k, at, o);
    };
    for (let i = 0; i < 60; i++) {
      purse.coin = Math.max(purse.coin, 6);
      // the one who likes them least has every reason to
      for (const id of back.lives) if (id !== 'you' && i % 4 === 0) back.turns(id, 'you', -0.3);
      if (i % 2) back.bars();
      goes();
      for (const n of back.s.news) if (n.to === 'you') (to++, (stopped += !!n.stopped));
      back.s.news.length = 0;
      assert.ok(back.lives.length <= 6 && back.lives.includes('you'));
    }
    assert.ok(pit.back.dials.skill > 0 && pit.back.dials.worn < 1);
    assert.equal(wrong(t.s), null);
  }
  assert.ok(nights > 8 && to > 3 && stopped > 0 && stopped < to, JSON.stringify({ nights, to, stopped }));
  assert.ok(Object.keys(what).length === 3, JSON.stringify(what));
});
test('a body: training adds up and tires, a bath helps, bad food does not, and a broken hand takes days', () => {
  const { pit, back, purse, goes } = lodged(5, 90),
    y = back.you,
    was = y.skill,
    [mate] = back.lives.filter(id => id !== 'you');
  let first = 0,
    last = 0;
  for (let d = 0; d < 30; d++) {
    last = back.trains('spars', mate);
    first ||= last;
    assert.ok(back.trains('stones') + back.trains('sack') >= 0);
    assert.ok(
      back.trains('sand') < 0.005,
      'three times a day is enough: after that hardly anything comes of it',
    );
    goes();
    back.s.plans.length = 0;
  }
  assert.ok(y.skill > was + 0.15 && y.skill < 0.9, `${was} to ${y.skill}`);
  assert.ok(last < first / 2, 'the better one is the less one learns');
  assert.ok(purse.coin < 90, 'bread is paid for');
  y.worn = 0.8;
  back.work.left.water = 1;
  assert.equal(back.bathes(), 'dry', 'nobody has carried any');
  back.work.left.water = 0;
  assert.ok(back.bathes() === true && !back.bathes());
  assert.ok(y.worn < 0.65);
  back.comes({ worn: 0.9, hurt: { handR: 0.9, eyeL: 0.5, nose: 0.01 } });
  let days = 0;
  while (y.hurt.handR && days < 30) (goes(), days++);
  assert.ok(days >= 5 && days < 16 && !y.hurt.eyeL, `${days} days`);
  y.sick = 1;
  assert.ok(back.dials.worn > 0.2 && back.dials.wind < 0.7);
  assert.equal(pit.youAre().sick, undefined);
});
test('two others take bets: one gives a little more than the house; whoever bets on the man of the other has bought him', () => {
  let bought = 0,
    fair = 0;
  for (let seed = 1; seed < 9 && !(bought && fair); seed++) {
    const { t, pit, back, purse, all, goes } = lodged(seed, 60);
    for (let i = 0; i < 40 && !(bought && fair); i++) {
      goes();
      const sure = back.s.takers.find(T => T.kind === 'sure'),
        other = back.s.takers.find(T => T.kind === 'fair');
      for (const b of pit.s.night?.bouts ?? []) {
        if (b.won !== undefined || b.run) continue;
        const was = all();
        if (other && !fair) {
          const p = back.offers(other, b);
          assert.ok(p.every((x, k) => x >= b.price[k]));
          if (back.bets(other, b, 0, 2, purse) === null) fair++;
        }
        const side = sure ? [b.a, b.b].indexOf(sure.man) : -1;
        assert.ok(!sure || back.offers(sure, b).every(p => p < 1.02));
        if (side >= 0 && !b.throws && !b.with && !back.bets(sure, b, side, 5, purse)) {
          bought++;
          assert.equal(b.throws.who, side);
          assert.equal(pit.foretold(b).won, 1 - side);
        }
        assert.ok(Math.abs(all() - was) < 1e-6, 'coin only changes hands');
      }
    }
    assert.equal(wrong(t.s), null);
  }
  assert.ok(bought && fair, JSON.stringify({ bought, fair }));
});
test('whoever pays for somebody has a third of what they win, and has to go on paying', () => {
  let got = 0;
  for (let seed = 1; seed < 8 && !got; seed++) {
    const { pit, back, purse, goes } = lodged(seed, 80),
      best = pit.s.men.filter(m => !m.guest).sort((a, b) => b.won - a.won)[0];
    assert.ok(back.keeps(best.id) && !back.keeps(best.id));
    for (let i = 0; i < 25 && back.s.kept; i++) {
      goes();
      got = Math.max(got, back.s.kept?.got ?? 0);
      if (pit.s.you.due) pit.collects(purse);
    }
    purse.coin = 0;
    goes();
    goes();
    assert.equal(back.s.kept, null, 'nobody is kept for nothing');
  }
  assert.ok(got > 0);
});
test('two against two, one against two, sticks, women, and the best of the other city: all of it happens, and ends', () => {
  const seen = {};
  let guests = 0,
    alone = 0;
  for (const seed of [3, 4, 5]) {
    const t = begun(seed, 2);
    for (const { pit } of Object.values(t.works)) {
      const T = t.folk[pit.node];
      pit.women = id => T.at(id) >= 420 && T.at(id) % 2 === 1;
      const settle = pit.settle.bind(pit);
      pit.settle = (b, seen) => {
        const was = t.purses.all + pit.s.you.due,
          o = settle(b, seen);
        if (o) assert.ok(Math.abs(t.purses.all + pit.s.you.due - was) < 1e-6, 'coin only changes hands');
        return o;
      };
    }
    for (let d = 3; d < 150; d++) {
      t.advance(d);
      for (const n in t.folk) t.folk[n].goesOn(d);
      for (const { pit } of Object.values(t.works))
        for (const b of pit.s.night?.bouts ?? []) {
          const all = pit.stand(b).flat();
          assert.equal(new Set(all).size, all.length);
          if (b.guest) {
            guests++;
            assert.ok(!pit.person(b.b) || pit.man(b.b)?.guest || b.won !== undefined);
            assert.match(pit.name(b.b), /^[A-Z]/);
          }
          if (!b.kind || seen[b.kind] > 2) continue;
          seen[b.kind] = (seen[b.kind] ?? 0) + 1;
          const [A, B, how] = pit.sets(
              b,
              [b.a, b.b, ...(b.with ?? [])].map(id => id && pit.dials(id)),
              {},
            ),
            f = new Bout(b.seed, A, B, how);
          assert.equal(f.men.length, all.length);
          f.run();
          assert.ok(f.over, b.kind);
          if (b.kind === 'odd') alone += !f.over.won;
        }
    }
    assert.equal(wrong(t.s), null);
  }
  assert.ok(
    ['two', 'odd', 'clubs', 'women'].every(k => seen[k]),
    JSON.stringify(seen),
  );
  assert.ok(guests > 0, 'nobody comes over from the other city');
});
test('whoever plays asks for a bout, and has it the next day', () => {
  const had = [];
  for (const kind of ['one', 'clubs', 'two', 'odd'])
    for (let seed = 1; seed < 9 && !had.includes(kind); seed++) {
      const { pit, back, goes } = lodged(seed);
      if (
        !pit.asks(
          kind,
          null,
          back.lives.find(id => id !== 'you'),
        )
      )
        continue;
      assert.equal(pit.asks(kind), false);
      goes();
      const b = pit.s.night?.bouts.find(b => pit.stand(b).flat().includes('you'));
      if (!b) continue;
      had.push(kind);
      assert.equal(b.kind, kind === 'one' ? undefined : kind);
      assert.equal(pit.way(), 'boxes');
    }
  assert.equal(had.length, 4, had.join());
});

// A world in which whoever plays has a friend there, and the order has come.
const ordered = seed => {
  const o = lodged(seed),
    { pit, back } = o,
    friend = back.lives.find(id => id !== 'you');
  back.turns(friend, 'you', 2);
  Object.assign(pit.s.you, { won: 2, lost: 1 });
  return { ...o, friend };
};
test('the order: it comes once, from somebody of the ruler’s house, and is the last bout of the next evening', () => {
  let came = 0;
  for (const seed of [3, 4, 5]) {
    const { t, pit, back, friend, goes } = ordered(seed);
    for (let i = 0; i < 25 && !pit.s.order; i++) (back.turns(friend, 'you', 2), goes());
    if (!pit.s.order) continue; // the friend was gone before
    came++;
    const { order: s } = pit.s,
      court = t.courts[s.side];
    assert.equal(court.who(s.by).house, court.ruler.house);
    assert.ok(court.age(court.who(s.by)) >= 15);
    assert.notEqual(s.by, court.ruler.id);
    goes();
    assert.ok(!pit.s.night.bouts.some(b => b.kind === 'order'), 'nobody has been told yet');
    if (!pit.s.order) continue;
    pit.order.tells();
    goes();
    const b = pit.s.night.bouts.at(-1);
    assert.equal(b.kind, 'order');
    assert.deepEqual([b.a, b.b], ['you', s.friend]);
    assert.equal(pit.sets(b, [{}, {}], {})[2].last, true);
  }
  assert.ok(came > 0);
});
test('the order: one of them dies by the other, or both do, no coin is made, and somebody owes something for it', () => {
  for (const [seed, end] of [
    [3, 'done'],
    [4, 'spared'],
    [5, 'lost'],
    [6, 'gone'],
  ]) {
    const { t, pit, friend, goes, all, purse } = ordered(seed),
      notes = [],
      note = t.note.bind(t);
    t.note = (k, at, o) => (k.startsWith('pit') && notes.push({ kind: k, ...o }), note(k, at, o));
    assert.ok(pit.order.makes(friend));
    pit.order.tells();
    goes();
    const b = pit.s.night.bouts.at(-1);
    assert.equal(b.kind, 'order');
    t.advance(Math.floor(t.day) + 0.7);
    pit.bets(b, 0, 3, purse);
    if (end === 'gone') goes();
    else {
      pit.watched = b;
      const had = all();
      pit.settle(b, { won: end === 'lost' ? 1 : 0, how: 'knocked out', round: 3, spared: end === 'spared' });
      assert.ok(Math.abs(all() - had) < 1e-6, `${all() - had} coin more than before`);
      pit.watched = null;
    }
    assert.equal(pit.s.order.end, end === 'done' ? 'done' : 'both');
    assert.ok(!pit.man(friend));
    assert.ok(!t.residents.person(friend) || t.residents.person(friend).gone);
    const [v] = pit.s.vows,
      e = notes.find(e => e.kind === 'pit order');
    assert.ok(v.steps.length >= 2 && v.steps.at(-1).what === 'him');
    for (const o of v.steps) assert.ok(o.name, o.what);
    if (end === 'done') assert.equal(v.of, 'you');
    assert.match(told({ ...e, node: 'meridian' }, () => 'Meridian'), /^[A-Z](?!.*(undefined|null|NaN)).*\.$/); // prettier-ignore
    for (let i = 0; i < 4; i++) goes(); // and life goes on there
    assert.equal(pit.s.vows.length, 1);
  }
});
test('a bout to the end: nobody gives up, and whoever is beaten stays there', () => {
  for (let i = 0; i < 6; i++) {
    const d = { skill: 0.5, strong: 0.5, tough: 0.5, quick: 0.5, heart: 0.2 + 0.1 * i, bold: 0.5, tall: 1 },
      b = new Bout(900 + i, d, { ...d, skill: 0.4 }, { last: true });
    assert.equal(b.run(4000).how, 'knocked out');
    const lost = b.men[1 - b.over.won];
    assert.equal(lost.mode, 'down');
    assert.ok(b.finishes());
    for (let t = 0; t < 40; t += 0.02) {
      b.step(0.02);
      for (const m of b.men) assert.ok(Number.isFinite(m.look.x + m.look.yaw) && !m.look.plays?.made?.some(v => !Number.isFinite(v))); // prettier-ignore
    }
    assert.equal(b.last, 'done');
    assert.ok(lost.dead && lost.mode === 'down');
  }
});

test('in the yard everybody stands on the floor and beside things, and finds a way from anywhere to anywhere', async () => {
  const { Mason, within } = await import('base/blocks.js'),
    { yard, way } = await import('base/pityard.js'),
    here = { x: 0, y: 0, z: 0, yaw: 0 };
  for (const [k, m] of [
    [0.3, 1],
    [0.8, -1],
  ]) {
    const b = new Mason(k),
      plan = yard(b, { k, m, z: 10 }),
      { spots: S } = plan,
      l = [S.sack, S.dummy, S.stones, S.rope, S.wash, S.pot, S.slate, ...S.leans, ...S.table, ...S.cells.map(c => c.sits)], // prettier-ignore
      hits = (x, z) => within(b.solids, here, x, 1.1, z);
    for (const q of l) assert.ok(!hits(q.x, q.z), `somebody stands in something at ${q.x} ${q.z}`);
    let bad = 0;
    for (const o of l)
      for (const q of l) {
        if (o === q) continue;
        let [x, z] = [o.x, o.z];
        for (const [X, Z] of way(plan, o, q)) {
          const n = Math.ceil(Math.hypot(X - x, Z - z) / 0.1);
          for (let i = 1; i < n; i++) if (hits(x + ((X - x) * i) / n, z + ((Z - z) * i) / n)) bad++;
          [x, z] = [X, Z];
        }
      }
    assert.ok(bad < 30, `${bad} steps through something`);
  }
});

test('an evening that is over before anybody was there leaves records and no bets, and what is owed is owed until it is paid', () => {
  const t = begun(9, 2),
    { pit } = Object.values(t.works)[0];
  pit.past(12);
  assert.ok(pit.s.men.some(m => m.won + m.lost > 0) && !pit.s.you.bets.length && !pit.s.log.length);
  const purse = { coin: 30 };
  Object.defineProperty(pit.back, 'purse', { get: () => purse, configurable: true });
  Object.assign(pit.s.you, { lives: true, debt: 40 });
  const { coin } = pit.s.house;
  assert.equal(pit.back.clears(25), 15);
  assert.ok(purse.coin === 5 && pit.s.house.coin === coin + 25);
  assert.equal(pit.back.clears(25), 10);
  purse.coin = 50;
  assert.equal(pit.back.clears(99), 0);
  assert.equal(purse.coin, 40);
});

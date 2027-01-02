// Why things happen in the wide world (tools/causes.mjs): every deed names what it came of, where whoever wrote it knew.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { world, measure, whys, sums } = await import('hinterland/tools/causes.mjs'),
  { run } = await import('hinterland/tools/alone.mjs'),
  { Ledger } = await import('base/ledger.js'),
  { told, because, cause } = await import('hinterland/js/told.js');

// three worlds of two years, as the tool counts them; more only where one is looked for
const seen = new Map(),
  of = seed => (seen.has(seed) || seen.set(seed, world(seed)), seen.get(seed)),
  THREE = [1, 2, 3];

test('most of what happens says why, counted over three worlds', () => {
  let all = 0,
    caused = 0;
  for (const seed of THREE) {
    const M = measure(of(seed));
    all += M.deeds;
    caused += M.caused;
  }
  // 51% when this was written, with the many small things that happen in larders (6% before anything); a tenth less may come and go with the worlds
  assert.ok(caused / all >= 0.45, `${caused} of ${all}`);
});

test('one chain crosses four systems, and no one link is most of what happens', () => {
  let systems = 0;
  for (let seed = 1; seed <= 6 && systems < 4; seed++) systems = Math.max(systems, measure(of(seed)).systems);
  assert.ok(systems >= 4, `at most ${systems} systems in one chain`);
  // the same story over and over would show as one link that is everywhere
  const { one } = sums(THREE.map(seed => measure(of(seed)))),
    n = one.reduce((v, [, k]) => v + k, 0);
  assert.ok(one[0][1] <= n / 5, `${one[0][0]}: ${one[0][1]} of ${n} links`);
});

test('what comes to an end starts something, now and then: each line of follows.js has been seen to act, and to come to nothing', () => {
  const want = {
      stripped: ['sent', 'price set'],
      rivals: ['made up'],
      'bread stolen': ['bread refused'],
    },
    acted = new Set(),
    idle = new Set();
  // a stolen sack that is held against somebody is seldom: once in five worlds or so
  for (let seed = 1; seed <= 36 && (acted.size < 3 || idle.size < 3); seed++) {
    const R = of(seed),
      next = new Map();
    for (const e of R.all) for (const id of whys(e)) (next.get(id) ?? next.set(id, []).get(id)).push(e);
    for (const e of R.all.filter(e => want[e.kind])) {
      const l = (next.get(e.id) ?? []).filter(o => want[e.kind].includes(o.kind));
      (l.length ? acted : idle).add(e.kind);
    }
  }
  assert.deepEqual([...acted].sort(), Object.keys(want).sort(), 'acted');
  assert.deepEqual([...idle].sort(), Object.keys(want).sort(), 'came to nothing');
});
test('the seat is told that nobody dares a road, now and then, and only where it is known who robs there', () => {
  // somebody gives a road up about three times in a world, and seldom knows whose doing it was: so it is said here again and again, of one cart
  let n = 0;
  for (let seed = 1; seed <= 8 && !n; seed++) {
    const { w } = run(seed, 1 / 2),
      M = w.ledger.deeds({ kind: 'robbed' }, 60).find(e => w.gang(e.by) && w.node[e.node]?.kind === 'town' && w.s.nodes[e.node].folk >= 8); // prettier-ignore
    if (!M) continue;
    const at = w.node[M.node],
      says = why => {
        delete w.s.nodes[at.id].asked2;
        w.s.jobs.list = [];
        const e = w.note('road given up', at, { by: at.id, to: at.id, name: 'Somebody', w: 1, why }),
          o = w.ledger.deeds({ kind: 'set out', by: at.id }, 1)[0];
        return !!o && whys(o).includes(e.id);
      };
    for (let k = 0; k < 60; k++) {
      n += says([M.id]);
      assert.ok(!says([]), 'nobody knows whose doing it was');
    }
    if (n) assert.ok(n < 40, `${n} of 60`);
  }
  assert.ok(n > 0);
});
test('bread that was promised and never came is asked about at the seat, or only waited for', () => {
  // it is seldom that none comes at all, so it is said here of every town of one world, again and again
  const { w } = run(2, 1 / 4),
    ends = { asked: 0, waited: 0 };
  for (let k = 0; k < 6; k++)
    for (const n of w.set.nodes.filter(n => n.kind === 'town' && w.s.nodes[n.id].folk >= 8)) {
      delete w.s.nodes[n.id].asked2;
      w.s.jobs.list = [];
      const e = w.note('promised', n, { by: w.s.nodes[n.id].side, to: n.id, w: 1 }),
        o = w.ledger.deeds({ kind: 'set out', by: n.id }, 1)[0];
      ends[o && whys(o).includes(e.id) ? 'asked' : 'waited']++;
    }
  assert.ok(ends.asked > 5 && ends.waited > 5, JSON.stringify(ends));
});

test('people say why in one more sentence, and never say the same thing twice', () => {
  let said = 0;
  const kinds = new Set();
  for (const seed of THREE) {
    const R = of(seed),
      L = R.w.ledger,
      name = id => R.w.node[id]?.name ?? R.set.sides[id]?.name ?? R.w.s.names?.[id] ?? id;
    for (const e of L.s.deeds) {
      const s = because(e, name, L);
      if (!s) continue;
      said++;
      kinds.add(e.kind);
      assert.match(s, /^That was after [^]*\.$/, s);
      assert.ok(!/undefined|null|NaN|That was after .*That was after/.test(s), s);
      const c = cause(e, L);
      assert.ok(!told(e, name).includes(told(c, name).slice(1, -1)), `${told(e, name)} ${s}`);
      // a vow is for somebody who was killed; what is said is what that came of
      if (e.kind === 'sworn') assert.notEqual(c.kind, 'trader killed');
    }
  }
  assert.ok(said > 100 && kinds.size > 10, `${said} times, for ${[...kinds]}`);
});

test('the ledger keeps what a weighty deed came of, for six years, and never more than it may', () => {
  // how many are missing hangs on the world: over six of them from 20 to 33 in a hundred, 26 on average and 27 since the harbour; so it is counted over six
  let gone = 0,
    all = 0;
  for (const seed of [...THREE, 4, 5, 6]) {
    const L = run(seed, 6).w.ledger;
    assert.ok(L.s.deeds.length <= 700);
    // it holds so many and no more, the newest first: what is missing is named by the oldest of them
    const big = L.s.deeds.filter(e => e.w >= 2 && whys(e).length),
      lost = big.filter(e => whys(e).some(id => !L.get(id)));
    gone += big.reduce((n, e) => n + whys(e).filter(id => !L.get(id)).length, 0);
    all += big.length;
    assert.ok(
      lost.every(e => e.id < big[big.length >> 1].id),
      'a late one has lost its cause',
    );
  }
  assert.ok(gone <= all * 0.31, `${gone} causes gone, of ${all} deeds`);
});

test('what is held for its sake can neither hang the ledger nor fill it', () => {
  // two thousand weighty deeds, each naming the one before: everything would be held, if there were no limit
  const L = new Ledger();
  for (let i = 0; i < 2000; i++) L.note('x', i * 0.001, 0, 0, { w: 2, why: i ? [i] : undefined });
  assert.ok(L.s.deeds.length <= 700, `${L.s.deeds.length}`);
  // and old ones that only something weighty names stay, but only so many
  const M = new Ledger();
  for (let i = 0; i < 500; i++) M.note('y', 0, 0, 0, { w: 0 }); // light, and long past their time once the others come
  for (let i = 0; i < 400; i++) M.note('z', 100, 0, 0, { w: 2, why: [i + 1] });
  const old = M.s.deeds.filter(e => e.kind === 'y').length;
  assert.ok(old > 0 && old <= 150, `${old} old deeds held`);
  assert.ok(M.get(M.s.deeds.at(-1).id) === M.s.deeds.at(-1) && M.get(-5) === null);
});

test('a cause is older than what came of it, and was written', () => {
  for (const seed of THREE) {
    const R = of(seed);
    for (const e of R.all) for (const id of whys(e)) assert.ok(typeof id === 'number' && id < e.id, `${e.kind} ${e.id} names ${id}`); // prettier-ignore
    assert.deepEqual(
      R.late.map(([e, id]) => `${e.kind} ${e.id} names ${id}`),
      [],
      `world ${seed}`,
    );
  }
});

test('a war names something that passed between its own two sides, and nothing else', () => {
  const sides = e => (e.kind === 'went over' ? [e.from, e.to] : [e.by, e.to]).sort().join();
  let named = 0;
  // whether anything has passed between them is different in every world: on until one has it
  for (let seed = THREE[0]; seed < THREE[0] + (named ? 3 : 12); seed++) {
    const R = of(seed),
      wars = R.all.filter(e => e.kind === 'war');
    // one more, declared now, where none is on: the old look-up took whatever fight was newest anywhere
    if (!R.w.s.war) wars.push(R.w.declare(...R.w.sides) && R.w.ledger.deeds({ kind: 'war' }, 1)[0]);
    for (const e of wars.filter(Boolean)) {
      const two = [e.by, e.to].sort().join();
      for (const id of whys(e)) {
        const c = R.by.get(id) ?? R.w.ledger.s.deeds.find(o => o.id === id);
        assert.equal(sides(c), two, `world ${seed}: war ${e.id} names ${c.kind} ${id}`);
        named++;
      }
    }
  }
  assert.ok(named, 'no war in twelve worlds had anything between its two sides to name');
});

test('somewhere among a few worlds one thing leads to another five times over', () => {
  let long = 0;
  for (let seed = 1; seed <= 6 && long < 5; seed++) long = Math.max(long, measure(of(seed)).long);
  assert.ok(long >= 5, `the longest chain is ${long}`);
});

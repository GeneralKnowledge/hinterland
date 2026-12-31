// Boxing (base/boxing.js): two people with their fists, worked out as it goes. Nothing in it is a film; these hold it to being a fight all the same.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Bout, HALF } = await import('base/boxing.js'),
  { pose } = await import('base/acting.js'),
  like = o => ({ skill: 0.6, strong: 0.5, tough: 0.5, quick: 0.5, heart: 0.6, bold: 0.5, ...o }),
  said = b => JSON.stringify(b.over);

test('the same bout ends the same, in whatever pieces it is worked out', () => {
  for (let s = 0; s < 4; s++) {
    const a = new Bout(s, like(), like({ lefty: true })),
      b = new Bout(s, like(), like({ lefty: true }));
    a.run();
    for (let i = 0; !b.over && i < 4e5; i++) b.step([0.016, 0.033, 0.25, 0.007][i % 4]);
    assert.equal(said(a), said(b));
  }
});
test('nobody knows who wins between equals, and the better one mostly does', () => {
  const wins = (x, y, n) =>
      Array.from({ length: n }, (_, s) => new Bout(s + 50, x, y).run().won).filter(w => !w).length,
    even = wins(like(), like(), 24);
  assert.ok(even > 5 && even < 19, `${even} of 24`);
  assert.ok(wins(like({ skill: 0.9, strong: 0.7 }), like({ skill: 0.25 }), 12) >= 10);
});
test('everything a fight is made of happens, and a fight lasts', () => {
  const seen = {},
    long = [];
  for (let s = 0; s < 6; s++) {
    const b = new Bout(s + 9, like({ skill: 0.8 }), like({ skill: 0.8 }));
    while (!b.over) {
      b.step(0.1);
      for (const n of b.news) seen[n.what] = (seen[n.what] ?? 0) + 1;
      b.news.length = 0;
    }
    long.push(b.t);
  }
  for (const w of ['hit', 'blocked', 'missed', 'down', 'round']) assert.ok(seen[w] > 5, `${w}: ${seen[w]}`);
  long.sort((a, b) => a - b);
  assert.ok(long[3] > 90, `half of them are over in ${long[3]} s`);
});
test('bodies stay whole, on their feet and inside the ropes, and never jump', () => {
  const b = new Bout(3, like({ skill: 0.8 }), like({ skill: 0.7 })),
    last = [null, null],
    a = new Float64Array(63);
  let jumps = 0,
    n = 0;
  while (!b.over && b.t < 400) {
    b.step(1 / 50);
    b.news.length = 0;
    b.men.forEach((m, i) => {
      const l = m.look;
      assert.ok(Math.abs(l.x) < HALF + 1.2 && Math.abs(l.z) < HALF + 1.2, `${l.x} ${l.z}`);
      if (!l.plays) return void (last[i] = null);
      if (l.plays.made) a.set(l.plays.made);
      else pose(l.plays.name, l.plays.t, a, l.plays);
      assert.ok(a.every(Number.isFinite));
      const now = [l.x, l.z, l.plays.made ? a[1] : null];
      if (last[i]) (n++, (jumps += Math.hypot(now[0] - last[i][0], now[1] - last[i][1]) > 0.12)); // 6 metres in a second
      last[i] = now;
    });
  }
  assert.ok(n > 2000);
  assert.ok(jumps <= 3, `${jumps} jumps in ${n}`);
});
test('one who is paid to go down goes down', () => {
  const b = new Bout(4, like({ skill: 0.9 }), like(), { throws: { who: 0, round: 2 } });
  assert.equal(b.run().won, 1);
  assert.ok(b.over.fixed);
});
test('two who cannot knock each other down any more are stopped', () => {
  let stopped = 0;
  for (let s = 0; s < 6; s++) {
    const [a, b] = [{ strong: 0.05, tough: 1, heart: 1, skill: 0.2 }, { strong: 0.05, tough: 1, heart: 1, skill: 0.15 }].map(like), // prettier-ignore
      B = new Bout(s + 70, a, b);
    while (!B.over && B.t < 6000) (B.step(0.1), (B.news.length = 0));
    assert.ok(B.over, `still at it after ${B.t} s, in round ${B.round}`);
    stopped += B.over.how === 'stopped';
  }
  assert.ok(stopped > 0);
});
test('beaten to one knee, up again, and now and then both of them on the ground, never for long', () => {
  const news = {};
  let longest = 0;
  for (let n = 1; n <= 30; n++) {
    const b = new Bout(
      n,
      { skill: 0.6, tough: 0.7, style: 'brawler' },
      { skill: 0.55, tough: 0.7, style: 'elbows' },
    );
    let on = 0;
    while (!b.over && b.t < 700) {
      const was = b.men.map(m => [m.x, m.z]);
      b.step(1 / 50);
      for (const e of b.news) news[e.what] = (news[e.what] ?? 0) + 1;
      b.news.length = 0;
      const [p, q] = b.men,
        G = p.ground;
      assert.equal(!!p.ground, !!q.ground);
      longest = Math.max(longest, (on = G ? on + 1 / 50 : 0));
      if (G) for (const m of b.men) assert.ok(G.shape(m).every(Number.isFinite));
      b.men.forEach((m, i) => assert.ok(Math.hypot(m.x - was[i][0], m.z - was[i][1]) < 0.75));
    }
  }
  assert.ok(news.knee > 30 && news.ground > 3 && news.rolls > 1, JSON.stringify(news));
  assert.ok(longest < 14, `${longest.toFixed(1)} s`);
});

test('a knife out of the crowd goes where it goes: it stays in somebody, cuts them, or lies in the sand', () => {
  const got = {};
  for (let i = 1; i <= 14; i++) {
    const b = new Bout(i * 31, { skill: 0.6 }, { skill: 0.6 }, { knife: { who: i & 1, round: 1, after: 3 } });
    while (!b.over && b.t < 60) {
      b.step(0.02);
      for (const n of b.news) {
        if (['stabbed', 'sliced'].includes(n.what)) got[n.what] = (got[n.what] ?? 0) + 1;
        if (n.what === 'stabbed')
          assert.ok(b.men[n.who].knife && b.men[n.who].wounds.some(w => w.place === 'cut'));
      }
      b.news.length = 0;
      if (b.blade?.lies) got.lies = (got.lies ?? 0) + 1;
    }
  }
  assert.ok(got.stabbed > 5, JSON.stringify(got));
});
test('brass under the rag helps, a club helps, and too much of either is seen', () => {
  const won = { knuckles: 0, club: 0 },
    seen = { knuckles: 0, club: 0 },
    N = 30;
  for (const hides of ['knuckles', 'club'])
    for (let i = 1; i <= N; i++) {
      const b = new Bout(i * 53, { skill: 0.5, hides }, { skill: 0.5 }).run();
      if (b.how === 'cheated') seen[hides]++;
      else won[hides] += b.won === 0;
    }
  for (const k in won) {
    assert.ok(seen[k] < 0.5 * N, `${k} was seen ${seen[k]} times`);
    assert.ok(won[k] / (N - seen[k]) > 0.45, `${k}: ${won[k]} of ${N - seen[k]}`);
  }
  assert.ok(seen.knuckles + seen.club > 0);
});
test('two on a side: nobody is hit from nowhere, whoever is down is out, and two of one side do not stand in each other', () => {
  for (const [s, more] of [
    [1, [like(), like()]],
    [2, [like({ lefty: true }), like()]],
    [3, [null, like()]],
    [4, [null, like({ skill: 0.2 })]],
  ]) {
    // prettier-ignore
    const b = new Bout(s, like({ skill: 0.8 }), like(), { with: more }),
      out = new Set();
    let hits = 0;
    while (!b.over && b.t < 900) {
      b.step(0.05);
      for (const n of b.news) {
        hits += n.what === 'hit';
        if (n.what === 'down') (assert.ok(!out.has(n.who)), out.add(n.who));
      }
      b.news.length = 0;
      for (const m of b.men) {
        assert.ok(Math.max(Math.abs(m.x), Math.abs(m.z)) < HALF + 0.5);
        if (out.has(m.i)) assert.notEqual(m.mode, 'box');
        for (const o of b.men)
          if (o !== m && m.mode === 'box' && o.mode === 'box')
            assert.ok(Math.hypot(o.x - m.x, o.z - m.z) > 0.3, 'one in the other');
      }
    }
    assert.ok(b.over && hits > 2);
    const lost = b.men.filter(m => m.team !== b.over.won);
    if (b.over.how === 'knocked out') assert.ok(lost.every(m => out.has(m.i)));
  }
});

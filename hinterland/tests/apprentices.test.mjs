import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Street, YEAR } = await import('../js/street/rules.js');
const { Said } = await import('../js/street/said.js');
const { ofStreet, ofVillage, TALES } = await import('../js/wordof.js');
const { told } = await import('../js/told.js');

// Twenty-four doors on a straight street: nothing here depends on where they stand.
const along = { long: 150, half: 5, at: (s, a, way) => (way ? [a, s, 0, 1] : [a, s]) },
  homes = Array.from({ length: 24 }, (_, i) => ({ i, x: i % 2 ? 4.6 : -4.6, z: 6 + 6 * i, yaw: i % 2 ? -Math.PI / 2 : Math.PI / 2, s: 6 + 6 * i, side: i % 2 ? 4.6 : -4.6 })), // prettier-ignore
  street = (seed, more) => new Street({ homes, along, gate: [0, 170, 0, 1], store: [0, 0, 1], secs: 2100, names: [['Ser', 'Mar', 'Il', 'Tov'], ['ana', 'ek', 'is', 'a']], from: ['Birchholt'], ...more }, { seed, day: 0, past: 0 }), // prettier-ignore
  live = (S, days, each) => {
    for (let d = S.s.d + 1, end = d + days; d < end; d++) {
      S.advance(d + 0.5);
      each?.(d);
    }
  },
  crafts = ['weaver', 'cobbler', 'potter', 'chandler', 'cooper'];

test('children go to a master, some learn the trade and some run away, and what they became has a beginning', () => {
  const kinds = {},
    end = [];
  for (const seed of [1, 2, 3, 4]) {
    const S = street(seed),
      seen = new Set();
    live(S, YEAR * 7, () => {
      for (const e of S.s.log) {
        if (seen.has(e.id)) continue;
        seen.add(e.id);
        kinds[e.kind] = (kinds[e.kind] ?? 0) + 1;
        if (e.kind === 'ran away' || e.kind === 'ran home' || e.kind === 'sent back') end.push(!!S.event(e.why[0]) && S.event(e.why[0]).kind === 'beaten'); // prettier-ignore
      }
      for (const p of Object.values(S.s.people)) {
        if (!p.learns) continue;
        const h = S.of(p);
        assert.ok(h.folk.includes(p.id));
        assert.ok(S.head(h) !== p || !h.folk.some(i => !S.s.people[i].learns), 'the house is the master’s');
      }
    });
  }
  for (const k of ['went to learn', 'learned the trade', 'beaten', 'opened their own door']) assert.ok(kinds[k] > 2, `${k}: ${kinds[k]}`); // prettier-ignore
  assert.ok(end.length > 2 && end.every(Boolean), 'nobody runs without having been beaten');
});
test('it is a hard master from whom they run, and with a kind one they stay', () => {
  const ran = kind => {
    let n = 0,
      all = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const S = street(seed),
        seen = new Set();
      live(S, YEAR * 4, () => {
        for (const h of S.houses) if (S.teaches(h)) S.head(h).kind = kind;
        for (const e of S.s.log) {
          if (seen.has(e.id)) continue;
          seen.add(e.id);
          if (e.kind === 'went to learn') all++;
          if (['ran away', 'ran home', 'sent back'].includes(e.kind)) n++;
        }
      });
    }
    return n / all;
  };
  const hard = ran(0.05),
    good = ran(0.95);
  assert.ok(hard > 3 * good && hard > 0.15, `${hard} and ${good}`);
});
test('whoever knows a trade goes on with it where they arrive, and a child by itself is taken in to learn', () => {
  const arrivals = [{ coin: 30, why: 'own door', from: 'Hartholm', folk: [{ name: 'Orsa', age: 22 }] }],
    children = [{ coin: 2, why: 'to learn', from: 'Birchholt', folk: [{ name: 'Wim', age: 13 }] }];
  let S = null;
  const taught = { Orsa: 'potter' },
    settles = q => ({ ...q, settles: id => taught[q.name] && S.lives.learns(id, taught[q.name], 0.9) }),
    one = l => {
      const m = l.shift();
      return m && { ...m, folk: m.folk.map(settles) };
    };
  let ready = false;
  S = street(3, { road: { goes: () => {}, comes: () => (ready ? one(arrivals) : null), child: () => (ready ? one(children) : null) } }); // prettier-ignore
  ready = true;
  live(S, YEAR * 2);
  const by = name => S.s.log.find(e => e.kind === 'came' && e.from === 'Hartholm' && name);
  assert.equal(by('Orsa')?.what, 'potter');
  const e = S.s.log.find(e => e.kind === 'went to learn' && e.from === 'Birchholt');
  assert.ok(e, 'the child has found a master');
});
test('when a master without a family dies, whoever has learned there goes on', () => {
  let n = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const S = street(seed);
    for (let k = 0; k < 40 && !n; k++) {
      live(S, 20);
      const p = Object.values(S.s.people).find(p => p.learns && crafts.includes(p.learns.of) && S.age(p) >= 15 && S.learn.skill(p, p.learns.of) > 0.6); // prettier-ignore
      if (!p) continue;
      const h = S.of(p),
        { trade } = h;
      for (const q of S.learn.family(h)) S.dies(q.id, 'illness');
      assert.equal(S.of(p), h);
      assert.equal(h.trade, trade);
      assert.equal(S.head(h), p);
      assert.ok(!p.learns);
      assert.ok(S.s.log.some(e => e.kind === 'took over the workshop' && e.by === p.id));
      n++;
    }
  }
  assert.ok(n > 0);
});
test('they say how it is, and what they say is so', () => {
  const S = street(2),
    T = new Said(S);
  let said = 0;
  live(S, YEAR * 4, () => {
    for (const p of Object.values(S.s.people)) {
      if (!p.learns || p.held) continue;
      for (let n = 0; n < 6; n++) {
        const l = T.line(p.id, n, { u: 0.3 });
        assert.ok(l && !/undefined|NaN|null/.test(l), l);
        said++;
      }
    }
  });
  assert.ok(said > 50);
});
test('what is told of it on the road is what happened, with everybody by name', () => {
  const notes = [],
    trade = {
      node: { here: { x: 0, z: 0 } },
      note: (kind, at, o) => (notes.push({ kind, day: 1, ...o }), o),
    },
    say = e => told(e, id => (id === 'here' ? 'Hartholm' : id));
  for (const seed of [1, 2, 3]) live(street(seed, { news: (e, name) => ofStreet(trade, 'here', e, name, id => 'here:' + id) }), YEAR * 6); // prettier-ignore
  assert.ok(notes.length > 5, `${notes.length} in eighteen years`);
  assert.ok(new Set(notes.map(e => e.did)).size > 2);
  ofVillage(trade, 'here', { kind: 'banished', by: 'p1', to: 'p2', more: { for: 'theft' } }, id => ({ p1: 'Ada', p2: 'Wulf' })[id], id => id); // prettier-ignore
  assert.equal(
    say(notes.at(-1)),
    'Wulf was sent away from Hartholm, for stealing, and nobody there may give them a fire.',
  );
  for (const e of notes) assert.ok(TALES[e.did] && !/undefined|null/.test(say(e)), say(e));
  assert.equal(ofStreet(trade, 'here', { kind: 'emptied', by: 1 }, () => 'x', id => id), null, 'nobody carries that along'); // prettier-ignore
});
test('when a master with a family dies, one of them who can do the work has it, or it is shut', () => {
  const as = {};
  let shut = 0,
    early = 0;
  for (let seed = 1; seed < 7 || (seed < 40 && !(early && shut > 2 && Object.keys(as).length > 1)); seed++) {
    const S = street(seed);
    live(S, YEAR * 3);
    for (const h of [...S.houses]) {
      const p = S.s.houses[h.id] && S.teaches(h) ? S.head(h) : null,
        trade = h.trade;
      if (!p || S.grown(h).length < 2) continue;
      const from = S.s.log.at(-1).id;
      S.dies(p.id, 'illness');
      const e = S.s.log.find(e => e.id > from && ['took over the workshop', 'shut the workshop'].includes(e.kind) && e.name === p.name); // prettier-ignore
      if (!e || !S.s.houses[h.id]) continue;
      if (e.kind === 'shut the workshop') {
        shut++;
        assert.notEqual(h.trade, trade);
        continue;
      }
      as[e.as] = (as[e.as] ?? 0) + 1;
      assert.equal(S.head(h).id, e.by);
      assert.equal(h.trade, trade);
      const knew = S.learn.skill(S.head(h), trade);
      // whoever was married to them has seen it done for years, some more and some less of it
      if (!e.early) assert.ok(knew > (e.as === 'spouse' ? 0.29 : 0.5), 'they know how it is done');
      else {
        // nobody else was left: they get less done, and learn it by doing it
        early++;
        assert.ok(knew >= 0.3 && knew < 0.55 && S.learn.done(h) < 1);
        const { by } = e;
        live(S, 20);
        if (S.s.houses[h.id] && h.trade === trade && S.head(h)?.id === by)
          assert.ok(S.learn.skill(S.head(h), trade) > knew);
      }
    }
    live(S, 30);
  }
  assert.ok(Object.keys(as).length >= 2, JSON.stringify(as));
  assert.ok(shut > 2, `${shut} are shut`);
  assert.ok(early > 0, 'somebody had to, too early');
});

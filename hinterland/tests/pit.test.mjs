// The fighting pit (base/pit.js, base/pithouse.js): what its people do by themselves with nobody watching, what whoever plays can do there, and the house.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger, whys } = await import('base/ledger.js'),
  { chance, dials } = await import('base/pit.js'),
  { Bout } = await import('base/boxing.js'),
  { Mason, within } = await import('base/blocks.js'),
  { inside, front, SIZE } = await import('base/pithouse.js'),
  { Follow } = await import('base/follow.js'),
  { Thousand, jobOf } = await import('hinterland/js/thousand.js'),
  { told } = await import('hinterland/js/told.js'),
  { net } = await import('hinterland/js/roads.js');

const set = net(),
  // a world whose cities have their thousand
  begun = (seed, days = 0) => {
    const t = new Trade(set, new Ledger(), seed),
      folk = {};
    for (const name of ['meridian', 'hartholm']) {
      const T = (folk[name] = new Thousand({ name, trade: () => t, door: i => i >> 2, called: q => 'P' + Math.floor(1e5 * q(1)) })); // prettier-ignore
      t.residents.add(name, { at: () => null, of: id => T.of(id), any: (node, u) => (node === name ? T.any(u) : null), pay: (id, n) => T.pay(id, n), feed: (id, n) => T.feed(id, n), goes: (...o) => T.goes(...o), kin: id => T.family(T.at(id)).map(k => T.mind(k)) }); // prettier-ignore
      t.works[name].pit.fits = id => jobOf(T.at(id)) === 'townsman';
      t.works[name].tavern.who = i => T.mind(705 + i); // the regulars of the tavern are some of the thousand, as in the game
    }
    for (let d = 1; d <= days; d++) {
      t.advance(d);
      for (const n in folk) folk[n].goesOn(d);
    }
    return Object.assign(t, { folk });
  };

test('it goes on by itself: people are found, fights are held, coin only changes hands', () => {
  const kinds = {},
    why = {};
  let bouts = 0,
    owed = 0,
    first = 0;
  for (const seed of [3, 4, 5]) {
    const t = begun(seed, 2),
      was = t.purses.all,
      note = t.note.bind(t);
    t.note = (k, at, o) => {
      if (k.startsWith('pit')) {
        kinds[k] = (kinds[k] ?? 0) + 1;
        assert.match(
          told({ kind: k, ...o, node: 'meridian' }, () => 'Meridian') ?? '',
          /^[A-Z](?!.*(undefined|null|NaN)).*\.$/,
          k,
        );
      }
      if (k === 'pit recruit') why[o.what] = (why[o.what] ?? 0) + 1;
      return note(k, at, o);
    };
    for (let d = 3; d < 90; d++) {
      t.advance(d);
      for (const n in t.folk) t.folk[n].goesOn(d);
      for (const { pit } of Object.values(t.works)) {
        owed += pit.s.regs.filter(q => q.owes).length;
        assert.ok(pit.s.house.coin >= 0);
        for (const b of pit.s.night?.bouts ?? []) assert.ok(b.a !== b.b && b.price.every(p => p >= 1));
      }
    }
    for (const { pit } of Object.values(t.works)) {
      bouts += pit.s.log.length;
      first += pit.s.log.filter(e => !e.won).length;
    }
    assert.equal(wrong(t.s), null);
    assert.ok(Math.abs(t.purses.all - was) < 160, `${t.purses.all} of ${was}`);
  }
  assert.ok(bouts > 60, `${bouts} fights`);
  assert.ok(owed > 20, 'nobody owes anything');
  for (const k of ['pit fight', 'pit recruit', 'pit fighter hurt'])
    assert.ok(kinds[k] > 0, `${k}: ${JSON.stringify(kinds)}`);
  for (const k of ['glory', 'coin', 'debt']) assert.ok(why[k] > 0, `${k}: ${JSON.stringify(why)}`);
  console.log('# ' + JSON.stringify({ kinds, why, bouts, first }));
});
test('the reckoning and the fight itself agree about who is better', () => {
  let right = 0;
  const n = 24;
  for (let i = 0; i < n; i++) {
    const a = dials('a' + i, 9),
      b = dials('b' + i, i % 9),
      p = chance(a, b);
    right += (new Bout(i, a, b).run().won === 0) === p > 0.5;
  }
  assert.ok(right / n > 0.65, `${right} of ${n}`);
});
test('whoever plays can get in, by a pass, by a word, by bringing somebody, and by a fighter who does not come', () => {
  const t = begun(4, 12),
    { pit } = t.works.meridian,
    purse = { coin: 40 };
  assert.equal(pit.way(), null);
  for (let d = 13; !pit.s.passes.length && d < 40; d++) t.advance(d);
  const all = () => t.purses.all + purse.coin,
    was = all();
  // a pass
  assert.ok(pit.buys(pit.s.passes[0].id, purse));
  assert.equal(pit.way(), 'pass');
  pit.s.you.in = -1;
  // a word
  const reg = pit.s.regs[0].id;
  for (let i = 0; i < 4 && !pit.vouches(reg); i++) assert.ok(pit.drinks(reg, purse));
  assert.equal(pit.way(), 'known');
  pit.s.you.known = 0;
  // one of them does not come
  for (let d = Math.floor(t.day) + 1; !pit.s.night.bouts.length; d++) t.advance(d);
  const [b] = pit.s.night.bouts;
  assert.ok(pit.hurts(b.a, 5, 'you'));
  assert.equal(pit.way(), 'one short');
  assert.equal(pit.signs(), b);
  assert.equal(b.a, 'you');
  assert.equal(pit.way(), 'boxes');
  // coin on oneself, never on the other
  assert.equal(pit.bets(b, 1, 2, purse), 'own');
  assert.equal(pit.bets(b, 0, 2, purse), null);
  t.advance(Math.floor(t.day) + 0.9);
  assert.equal(b.won, undefined, 'nobody boxes for whoever plays');
  const got = pit.settle(b, { won: 0, how: 'knocked out', round: 3 });
  assert.equal(got.won, 'you');
  assert.ok(pit.collects(purse) >= got.prize + 2);
  // somebody off the street
  t.advance(Math.floor(t.day) + 1);
  const id = [...Array(300).keys()].map(i => t.folk.meridian.mind(700 + i)).find(id => t.residents.person(id) && !pit.has(id)); // prettier-ignore
  assert.ok(pit.brings(id, 'pushed', 0, purse) > 0);
  assert.equal(pit.man(id).why, 'pushed');
  assert.equal(pit.way(), 'pass');
  assert.ok(Math.abs(all() - was) < 40, 'coin came from nowhere'); // the days that went by brought wages
  assert.equal(wrong(t.s), null);
});
test('two worlds with one seed have the same evenings', () => {
  const [a, b] = [begun(6, 30), begun(6, 30)].map(t => JSON.stringify(t.works.hartholm.pit.s));
  assert.equal(a, b);
});
test('the house: everybody has a place, on a floor, in nobody else, and sees the ring', () => {
  for (const k of [0.08, 0.33, 0.61, 0.94]) {
    const b = new Mason(k),
      V = inside(b, { k }),
      here = { x: 0, y: 0, z: 0, yaw: 0 },
      { spots } = V,
      watch = ['rail', 'floor', 'mid', 'high'].flatMap(n => spots[n].map(p => ({ n, ...p })));
    assert.ok(b.geometry().attributes.position.array.every(Number.isFinite));
    assert.ok(watch.length > 220, `${watch.length} places`);
    for (const n of ['serve', 'book', 'second']) assert.ok(spots[n].length >= 2, n);
    for (const p of watch) {
      // something to stand on just below the feet
      assert.ok(
        p.y === 0 || within(b.solids, here, p.x, p.y - 0.08, p.z),
        `${p.n} stands on nothing: ${p.x} ${p.z}`,
      );
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z - SIZE.ZC)) > SIZE.P, `${p.n} stands in the ring`);
      const to = Math.atan2(p.x, p.z - SIZE.ZC),
        off = Math.abs(((p.yaw - to + 9.42478) % 6.28319) - 3.14159);
      assert.ok(off < 0.35, `${p.n} looks away: ${off}`);
    }
    // up the stairs, a step at a time, with room for a head
    for (const l of spots.up)
      for (let i = 1; i < l.length; i++)
        for (let u = 0; u <= 1; u += 0.1) {
          const [x, y, z] = l[i].map((v, c) => l[i - 1][c] + (v - l[i - 1][c]) * u);
          assert.ok(!within(b.solids, here, x, y + 1.2, z) && !within(b.solids, here, x, y + 1.7, z), `one hits one's head on the stairs: ${x} ${y} ${z}`); // prettier-ignore
        }
    const s = new Mason(k);
    front.shell(s, { k, gable: k > 0.5 });
    assert.ok(s.geometry().attributes.position.array.every(Number.isFinite));
  }
});

test('whoever has just come in is not looked at from behind the wall', () => {
  const b = new Mason();
  inside(b, { k: 0.4 });
  const things = [{ d: { x: 0, y: 0, z: 0, yaw: 0 }, solids: b.solids }],
    eye = {},
    cam = new Follow(eye);
  for (const z of [0.5, 2.2, 4]) {
    cam.snap();
    cam.update(1 / 30, { x: 0, y: 0, z }, Math.PI, 0.06, () => 0, things);
    assert.ok(eye.z > -3 && eye.z < z, `from ${z} m the eye is at ${eye.z}`);
  }
});
test('whoever has signed and does not come has lost, and is not known at the door any more', () => {
  const t = begun(3, 6),
    { pit } = t.works.meridian;
  let d = 6;
  while (!pit.signs()) (t.advance(++d), (pit.s.you.known = 0.6));
  const b = pit.s.night.bouts.find(b => b.a === 'you' || b.b === 'you'),
    side = [b.a, b.b].indexOf('you');
  assert.ok(side >= 0);
  t.advance(d + 1.1);
  assert.deepEqual([b.won, b.how, pit.s.you.known], [1 - side, 'did not come', 0]);
});
test('a bout that somebody is watching goes on past midnight: it ends as it was seen, is paid once, and only then comes the next day', () => {
  for (const yours of [true, false]) {
    const t = begun(3, 6),
      { pit } = t.works.meridian;
    let d = 6;
    if (yours) while (!pit.signs()) (t.advance(++d), (pit.s.you.known = 0.6));
    else while (!pit.s.night.bouts.length) t.advance(++d);
    const { night } = pit.s,
      b = night.bouts.find(b => !yours || b.a === 'you' || b.b === 'you'),
      side = Math.max(0, [b.a, b.b].indexOf('you')),
      logged = () => pit.s.log.filter(e => e.day === d && e.a === b.a && e.b === b.b);
    t.advance(d + 0.6);
    assert.equal(b.won, undefined);
    pit.watched = b;
    t.advance(d + 1.12);
    assert.equal(b.won, undefined, 'settled over their heads');
    assert.equal(pit.s.night, night);
    assert.ok(pit.settle(b, { won: side, how: 'knocked out', round: 4 }));
    pit.watched = null;
    t.advance(d + 1.2);
    assert.equal(b.won, side);
    assert.equal(pit.settle(b), null);
    assert.equal(logged().length, 1);
    assert.equal(pit.s.night.day, d + 1, 'the next night is made');
    assert.ok(night.bouts.every(b => b.won !== undefined));
    assert.equal(wrong(t.s), null);
  }
});
test('somebody who plays can hit, cover up and get out of the way', () => {
  const does = { on: 1, by: 0, next: null, guard: false },
    b = new Bout(5, {}, {});
  b.men[0].you = does;
  for (let i = 0; i < 400 && b.stage !== 'boxes'; i++) b.step(0.05);
  const kinds = new Set();
  for (let i = 0; i < 400 && b.stage === 'boxes'; i++) {
    if (i % 20 === 0) does.next = 'jab';
    if (i % 20 === 10) Object.assign(does, { dodge: true, by: [1, 0, 0][(i / 10) % 3], on: [0, 1, -1][(i / 10) % 3] }); // prettier-ignore
    does.guard = i % 40 > 30;
    b.step(0.05);
    if (b.men[0].def) kinds.add(b.men[0].def.kind);
  }
  assert.ok(b.men[0].count.thrown > 1);
  assert.ok(kinds.size > 1, [...kinds].join());
});
test('both cities have found room for one', async () => {
  await import('hinterland/js/map.js');
  const { cities } = await import('hinterland/js/cities.js');
  for (const id of ['meridian', 'hartholm']) assert.ok(cities[id].plan.place('pit'), id);
});
test('now and then there is a great night: everybody comes, the best two box for the title, and somebody holds it', () => {
  let great = 0,
    usual = 0,
    changed = 0,
    kept = 0;
  for (const seed of [3, 8]) {
    const t = begun(seed, 2),
      note = t.note.bind(t);
    t.note = (k, at, o) => {
      if (k === 'pit champion') o.what === 'kept' ? kept++ : changed++;
      return note(k, at, o);
    };
    for (let d = 3; d < 110; d++) {
      t.advance(d + 0.99);
      for (const n in t.folk) t.folk[n].goesOn(d);
      for (const { pit } of Object.values(t.works)) {
        const { night, champ } = pit.s;
        if (!night?.came) continue;
        if (!night.great) {
          usual++;
          assert.ok(!night.bouts.some(b => b.title) && night.in < 130);
          continue;
        }
        great++;
        assert.ok(night.in > 500 && night.bouts.at(-1).title);
        const b = night.bouts.at(-1);
        if (b.won !== undefined && pit.man(champ?.id)) assert.equal(champ.id, [b.a, b.b][b.won]);
      }
    }
  }
  assert.ok(great > 20 && usual > 6 * great, `${great} great ones among ${usual}`);
  assert.ok(changed > 3 && kept > 3, `${changed} times somebody new, ${kept} times the same`);
});

test('two who cannot stand each other at the tavern settle it in the ring, shake hands, or let it be; and a death in the ring may go to the judge', () => {
  const ends = { pit: 0, 'made up': 0, nothing: 0 },
    cases = { rivals: 0, 'pit death': 0 };
  for (const seed of [3, 4, 5, 6]) {
    const t = begun(seed),
      all = [];
    t.ledger.hears('test', e => all.push(e));
    for (let d = 1; d <= 150; d++) {
      t.advance(d);
      for (const n in t.folk) t.folk[n].goesOn(d);
    }
    const by = new Map(all.map(e => [e.id, e]));
    for (const r of all.filter(e => e.kind === 'rivals' && t.works[e.node])) {
      const next = all.filter(e => whys(e).includes(r.id)).map(e => e.kind);
      ends[next.includes('pit recruit') ? 'pit' : next.includes('made up') ? 'made up' : 'nothing']++;
    }
    // a bout of two who had something to settle names it, and it was theirs
    for (const e of all.filter(e => e.kind === 'pit fight' && e.why))
      assert.equal(by.get(whys(e)[0])?.kind, 'rivals');
    for (const c of Object.values(t.s.cases ?? {}).flatMap(c => [...c.open, ...c.last]))
      if (c.why !== undefined) cases[by.get(c.why)?.kind]++;
  }
  assert.ok(ends.pit && ends['made up'] && ends.nothing, JSON.stringify(ends));
  assert.ok(cases['pit death'] + cases.rivals > 0, JSON.stringify(cases));
});

test('some of them cheat, somebody takes on five, and none of it makes coin or stops anything', () => {
  const kinds = {};
  let hid = 0,
    knives = 0,
    bouts = 0;
  for (const seed of [6, 7, 8]) {
    const t = begun(seed, 2),
      note = t.note.bind(t);
    t.note = (k, at, o) => {
      kinds[k] = (kinds[k] ?? 0) + 1;
      if (/^pit (five|cheat|knife)$/.test(k))
        assert.match(told({ kind: k, ...o, node: 'meridian' }, () => 'Meridian') ?? '', /^[A-Z](?!.*(undefined|null|NaN)).*\.$/, k); // prettier-ignore
      return note(k, at, o);
    };
    for (const { pit } of Object.values(t.works)) {
      const settle = pit.settle.bind(pit),
        coin = () => t.purses.all + pit.s.you.due;
      pit.settle = (b, seen) => {
        bouts++;
        hid += !!b.hides?.some(Boolean);
        knives += !!b.knife;
        const was = coin(),
          o = settle(b, seen);
        if (o) assert.ok(Math.abs(coin() - was) < 1e-6, 'coin only changes hands');
        return o;
      };
    }
    for (let d = 3; d < 150; d++) {
      t.advance(d);
      for (const n in t.folk) t.folk[n].goesOn(d);
      for (const { pit } of Object.values(t.works))
        for (const b of pit.s.night?.bouts ?? []) {
          if (b.run) assert.ok(new Set([b.a, ...b.run]).size === 6);
        }
    }
    assert.equal(wrong(t.s), null);
  }
  assert.ok(
    hid > 2 && hid < 0.12 * bouts,
    `${hid} of ${bouts} have something hidden: it is rare, and it happens`,
  );
  assert.ok(kinds['pit five'] > 3, `five in one evening ${kinds['pit five']} times`);
  assert.ok(kinds['pit cheat'] < hid + 1);
  console.log(kinds, { hid, knives, bouts });
});

test('five, one round with each: a champion mostly gets some of the way, and what is broken stays broken', async () => {
  const { Gauntlet } = await import('base/gauntlet.js'),
    five = i => [0, 1, 2, 3, 4].map(k => dials(`${i} f${k}`, k)),
    got = [];
  for (let i = 0; i < 12; i++) {
    const g = new Gauntlet(i * 977 + 1, dials(`c${i}`, 25), five(i));
    let hand = 0;
    while (!g.over && g.t < 3000) {
      const { n } = g,
        was = g.men[0].hurt.handR;
      g.step(0.1);
      g.news.length = 0;
      if (g.n > n) {
        assert.ok(g.men[0].hurt.handR >= was - 1e-9, 'it does not heal in between');
        assert.ok(g.men[1].wind === 1 && g.men[1].worn === 0, 'and the next one is fresh');
        hand++;
      }
    }
    assert.ok(g.over && g.over.beaten === hand + (g.over.won ? 0 : 1));
    got.push(g.over.beaten);
  }
  assert.ok(got.some(n => n > 1) && got.filter(n => n > 4).length < 5, `beaten: ${got}`);
});

test('whoever plays hides something, is seen with it, and is not let in again that week', () => {
  const t = begun(9, 4),
    { pit } = Object.values(t.works)[0];
  pit.s.you.known = 1;
  let b;
  for (let d = 5; d < 30 && !b; d++) {
    t.advance(d + 0.3);
    b = pit.signs();
  }
  assert.ok(b && pit.hides(b, 'club'));
  const purse = { coin: 20 },
    all = () => t.purses.all + purse.coin;
  const was = all();
  assert.ok(pit.pays(b, 12, purse) && all() === was);
  const men = pit.sets(b, [dials('x', 4), dials('y', 4)], {});
  assert.equal(men[[b.a, b.b].indexOf('you')].hides, 'club');
  const mine = [b.a, b.b].indexOf('you');
  assert.equal(men[2].knife.who, 1 - mine);
  pit.settle(b, { won: 1 - mine, how: 'cheated', round: 2 });
  assert.ok(pit.way() === null && pit.signs() === null && pit.s.you.known === 0);
});

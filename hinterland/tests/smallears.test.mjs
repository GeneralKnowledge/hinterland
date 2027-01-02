// The children who look and listen for somebody who pays (js/smallears.js): one city by itself (astray.mjs). What they bring has to be so, coin comes out of a purse, and who was sent can be caught.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copy, wrong } from './hooks.mjs';
import { city } from './astray.mjs';
const { told } = await import('hinterland/js/told.js'),
  { roles } = await import('base/roles.js'),
  { DOES, WAGE } = await import('hinterland/js/smallears.js');

const OURS = ['has children in pay', 'pays the street children', 'pays them no longer', 'sung in the streets', 'emptied by night', 'paid to keep it quiet', 'child was caught at it', 'a child came back'], // prettier-ignore
  // A city with so many children of eight to eleven put out of their doors, who know whoever is playing.
  out = (seed, n, { likes = true } = {}) => {
    const w = city(seed),
      { T, trade } = w,
      deeds = [],
      note = trade.note.bind(trade);
    trade.note = (kind, at, o, ...more) => {
      const e = note(kind, at, o, ...more);
      if (e && OURS.includes(kind)) deeds.push(e);
      return e;
    };
    const l = [...T.houses.of.keys()].filter(p => T.houses.age(p) > 8 && T.houses.age(p) < 11 && T.small(T.place(p)) && !T.astray.is(p)).slice(0, n); // prettier-ignore
    for (const p of l) T.astray.puts([p], 'road', null);
    if (likes) for (const p of l) trade.lives.happened({ who: [T.id(p)], to: 'you', living: 1, did: 'shared', good: 0.9, relief: 0.6, place: T.name }); // prettier-ignore
    return { ...w, E: T.ears, l, deeds, bag: { coin: 200 } };
  },
  // Days until nobody is out for anybody any more.
  until = (w, most = 9) => {
    for (let i = 0; i < most && w.E.s.jobs.length; i++) w.day();
  };

test('somebody they do not know gets nothing, and a coin or two changes that', () => {
  const w = out(1, 1, { likes: false }),
    [p] = w.l;
  assert.equal(w.E.wont(p), 'stranger');
  assert.equal(w.E.sends(p, 'thefts', null, w.bag), null);
  assert.equal(w.bag.coin, 200);
  w.E.gave(p);
  w.E.gave(p);
  assert.equal(w.E.wont(p), null);
});

test('who took it is really who took it, and behind a door is what is there', () => {
  let thieves = 0,
    takes = 0;
  for (let seed = 1; seed < 7 && !(thieves && takes); seed++) {
    const w = out(seed, 6),
      { E, T, trade } = w,
      C = trade.cases.meridian,
      [a, b] = [...T.houses.of.keys()].filter(p => T.houses.age(p) > 20 && !T.astray.is(p));
    C.done({ day: E.day, by: T.id(a), to: T.id(b), what: 'coin', worth: 3, saw: [], place: T.name });
    const q = E.court.holder('coin');
    if (q) q.took = 14;
    for (const p of w.l) E.sends(p, 'thefts', null, w.bag);
    until(w);
    if (q) for (const p of w.l) E.sends(p, 'door', 'coin', w.bag);
    if (q) q.took = 14;
    until(w);
    for (const o of E.tells(w.bag)) {
      if (o.k === 'thief') {
        thieves++;
        const c = [...C.s.open, ...C.s.last].find(c => c.id === o.c);
        assert.equal(o.of, c.by);
        assert.equal(o.who, T.houses.person(T.ref(c.by)).name);
      }
      if (o.k === 'takes') {
        takes++;
        assert.equal(o.who, q.name);
        assert.ok(E.court.yours.knows.includes(q.id), 'and it can be used at court');
      }
    }
  }
  assert.ok(thieves, 'no thief was named');
  assert.ok(takes, 'nobody listened at the door of the treasury');
});

test('what is fetched comes out of somebody’s house, and nothing is made', () => {
  let got = 0;
  for (let seed = 1; seed < 6 && !got; seed++) {
    const w = out(seed, 5),
      { E, T } = w,
      to = [...T.houses.of.keys()].find(p => T.houses.age(p) > 20 && !T.astray.is(p) && T.real(p).coin >= 12);
    if (!to) continue;
    const all = () => T.real(to).coin + T.real(w.l[0]).coin + w.bag.coin,
      was = all(),
      j = E.sends(w.l[0], 'pick', T.id(to), w.bag);
    assert.ok(j);
    assert.ok(Math.abs(all() - was) < 1e-6, 'what one pays them they have');
    const o = E.s.told.length,
      had = T.real(to).coin;
    w.day();
    const [r] = E.s.told.slice(o);
    if (r?.k !== 'coin') continue;
    got++;
    assert.ok(T.real(to).coin < had);
    const coin = w.bag.coin;
    E.tells(w.bag);
    assert.ok(w.bag.coin > coin && w.bag.coin - coin <= Math.ceil((r.n * 2) / 3));
    assert.ok(
      w.trade.cases.meridian.s.open.some(c => c.to === T.id(to)),
      'somebody misses it',
    );
  }
  assert.ok(got);
});

test('many of them: paid by the week, they go on by themselves, and leave when nobody pays', () => {
  const w = out(2, 8),
    { E, T, bag } = w,
    was = bag.coin;
  for (const p of w.l) E.hires(p, bag, { weeks: 2 });
  assert.equal(E.mine().length, 8);
  assert.equal(was - bag.coin, 8 * 2 * WAGE);
  assert.ok(w.deeds.some(e => e.kind === 'has children in pay'));
  for (let i = 0; i < 15; i++) w.day();
  assert.ok(E.waiting > 0, 'nobody had anything to tell');
  for (let i = 0; i < 12; i++) w.day();
  assert.equal(E.mine().length, 0);
  assert.ok(E.tells(bag).some(o => o.k === 'left'));
  assert.ok(T.hold);
});

test('all of them together: a house is emptied, and a song goes round that the judge has to hear', () => {
  const w = out(3, 8),
    { E, bag } = w,
    q = E.court.holder('coin');
  for (const p of w.l) E.hires(p, bag, { weeks: 2 });
  assert.equal(E.sends(w.l[0], 'empty', 'coin', { coin: 2 }), null, 'not without coin');
  q.took = 20;
  const h = E.court.house(q),
    trust = h.trust;
  assert.ok(
    E.sends(
      E.mine().find(p => !E.busy(p)),
      'sing',
      'coin',
      bag,
    ),
  );
  until(w, 12);
  const o = E.tells(bag).find(o => o.k === 'sung');
  if (!o) return assert.ok(w.deeds.some(e => e.kind === 'child was caught at it' || e.kind === 'sung in the streets')); // prettier-ignore
  assert.ok(['nothing', 'warned', 'fined', 'shamed', 'banished', 'refused'].includes(o.end), o.end);
  assert.ok(h.trust < trust);
});

test('now and then one is caught, goes before the judge, and may say who it was for', () => {
  let caught = 0,
    said = 0;
  for (let seed = 1; seed < 9 && !(caught > 2 && said); seed++) {
    const w = out(seed, 10),
      { E, trade } = w;
    for (let i = 0; i < 3; i++) {
      for (const p of w.l) if (!E.wont(p)) E.sends(p, 'house', E.posts[0], w.bag);
      until(w);
    }
    for (const e of w.deeds.filter(e => e.kind === 'child was caught at it')) {
      caught++;
      if (e.says) said++;
    }
    const C = trade.cases.meridian.s;
    if (said) assert.ok([...C.open, ...C.last].some(c => c.thinks === 'you' && c.brought !== undefined));
  }
  assert.ok(caught && said, `${caught} caught, ${said} said so`);
});

test('somebody else who pays is one of the city, for a reason, and wants something', () => {
  const seen = new Set();
  let bought = 0;
  // not every boss ever pays for silence
  for (let seed = 1; seed <= 2 || (!bought && seed <= 8); seed++) {
    const w = out(seed, 6, { likes: false }),
      { E, T, trade } = w;
    for (let d = 0; d < 5 * 96; d++) {
      w.day();
      if (d % 60 === 0) assert.equal(wrong(T.s.ears), null);
      const b = E.s.boss;
      if (!b) continue;
      seen.add(b.k);
      if (b.k === 'grown') assert.ok(T.houses.age(b.id) >= 16);
      else assert.equal(E.court.holder('ear').id, b.id);
    }
    for (const e of w.deeds) {
      assert.ok(
        told(e, id => id, trade),
        e.kind,
      );
      assert.ok(
        !/undefined|null|NaN/.test(told(e, id => id, trade)),
        told(e, id => id, trade),
      );
      assert.ok(Object.keys(roles(e)).length, e.kind);
    }
    bought += w.deeds.filter(e => e.kind === 'paid to keep it quiet').length;
  }
  assert.ok(seen.size);
  assert.ok(bought);
});

test('what the boss wants of whoever is playing is paid or goes to the judge; and one can be on the same side', () => {
  const w = out(1, 6),
    { E, T, trade, bag } = w,
    C = trade.cases.meridian,
    who = [...T.houses.of.keys()].find(p => T.houses.age(p) > 20 && !T.astray.is(p) && T.place(p) >= 0);
  T.real(who).coin += trade.purses.take('meridian', 30);
  E.s.boss = { k: 'grown', id: who, name: T.houses.person(who).name, since: E.day };
  const c = C.done({
    day: E.day,
    by: 'you',
    to: T.id(w.l[0]),
    what: 'coin',
    worth: 5,
    saw: [],
    place: T.name,
  });
  E.s.note = { c: c.id, n: 5, what: 'coin', day: E.day };
  const had = T.real(who).coin;
  assert.ok(E.answers(true, bag));
  assert.equal(T.real(who).coin, had + 5);
  assert.equal(c.brought, undefined);
  E.s.note = { c: c.id, n: 5, what: 'coin', day: E.day };
  assert.ok(!E.answers(false, bag));
  assert.equal(c.thinks, 'you');
  assert.ok(c.brought !== undefined);
  assert.ok(E.joins(bag, 10));
  assert.equal(E.s.boss.with, 1);
  assert.equal(E.shows(), 'judge');
  assert.equal(E.s.boss, null);
});

test('anybody else with a purse can send one of them, and it is written down for whom', () => {
  const w = out(4, 6, { likes: false }),
    { E, T } = w,
    crew = { id: 'meridian:c1', name: 'the Ovens', head: [...T.houses.of.keys()][0], coin: 40 };
  T.crews = { list: [crew], step() {} }; // one that only pays: what gangs do by themselves is for crews.test.mjs
  for (const what of ['door', 'loft', 'house', 'thefts']) assert.ok(E.employs({ by: crew.id, purse: crew, what, of: ['door', 'house'].includes(what) ? E.posts[0] : null }), what); // prettier-ignore
  assert.equal(crew.coin, 40 - DOES.door.coin - DOES.loft.coin - DOES.house.coin - DOES.thefts.coin);
  until(w);
  const l = w.deeds.filter(e => e.kind === 'a child came back' || e.kind === 'child was caught at it');
  assert.equal(l.length, 4);
  for (const e of l.filter(e => e.kind === 'a child came back')) assert.equal(e.to, crew.id);
  assert.equal(E.employs({ by: 'x', purse: { coin: 0 }, what: 'door', of: 'coin' }), null);
});

test('a game that is opened again goes on in the same way', () => {
  const w = out(5, 8);
  for (const p of w.l.slice(0, 5)) w.E.hires(p, w.bag, { weeks: 9 });
  for (let i = 0; i < 20; i++) w.day();
  const again = city(5, Math.floor(w.trade.day), copy({ s: w.trade.s, ledger: w.trade.ledger.s }));
  for (let i = 0; i < 30; i++) (w.day(), again.day());
  assert.deepEqual(copy(again.T.s.ears), copy(w.T.s.ears));
});

test('whatever they say can be read, and every page they are asked on has something to press', async () => {
  const { SmallPay } = await import('hinterland/js/smallpay.js'),
    w = out(6, 8),
    { E, T, trade } = w,
    [p] = w.l,
    st = { x: 0, z: 0, bag: { coin: 300 } },
    other = [...T.houses.of.keys()].find(q => T.houses.age(q) > 20 && T.place(q) >= 0 && !T.astray.is(q)),
    m = { p: { name: T.houses.person(p).name } },
    c = { name: 'meridian', title: 'Meridian', side: E.side, thousand: T, trade, world: 1, people: { list: [{ x: 2, z: 0, world: 1, p: { name: 'Mara' } }] }, mind: () => T.id(other) }, // prettier-ignore
    waifs = { kept: { lost: { city: 'meridian', who: T.id(other), n: 2, day: 1 } }, g: { st, cities: [c] }, at: { c, who: p, m } }, // prettier-ignore
    P = new SmallPay(waifs),
    page = view => {
      const l = [],
        does = {};
      if (view) P.goes(view)();
      P.lines(waifs.at, (label, f) => (l.push({ text: label }), (does[label] = f)), l);
      const s = l.map(o => `${o.text} ${o.small ?? ''}`).join('\n');
      assert.ok(!/undefined|NaN|\bnull\b|\[object/.test(s), s);
      return { s, does, press: words => does[Object.keys(does).find(k => k.includes(words))]() };
    };
  E.court.holder('coin').took = 20;
  E.court.yours.knows.push(E.court.holder('coin').id);
  for (const q of w.l) E.hires(q, st.bag, { weeks: 4 });
  trade.want(E.side, 'you', 2, 0, 0);
  const work = page('work').s;
  for (const k of ['my purse', 'who has taken', 'Go after', 'behind a door', 'pigeons', 'out of a pocket', 'small window', 'empty a house', 'sing in every', 'if a guard asks', 'paid']) assert.ok(work.includes(k), k); // prettier-ignore
  assert.ok(page('pay').s.includes('All 8'));
  assert.ok(page('sing').s.includes(E.court.holder('coin').name));
  page('follow').press('Mara');
  assert.equal(E.s.jobs.at(-1).do, 'follow');
  assert.ok(page().s.includes('back'));
  // everything there is to be told, and the same again when little is known
  const told1 = [];
  for (let i = 0; i < 6; i++) {
    for (const q of E.mine()) for (const [k, of] of [['door', 'coin'], ['loft'], ['thefts'], ['follow', T.id(other)], ['pick', T.id(other)], ['house', 'judge']]) if (!E.busy(q) && st.bag.coin > 9 && (i + told1.length) % 2 === 0) E.sends(q, k, of, st.bag); // prettier-ignore
    until(w);
    told1.push(...E.tells(st.bag));
  }
  const more = [{ k: 'sung', who: 'Ana', post: 'coin', end: 'fined' }, { k: 'chaff' }, { k: 'left' }, { k: 'boss', who: 'Ana' }, { k: 'turned', who: 'Ana' }, { k: 'poor', who: 'Ana' }, { k: 'went', who: 'Ana' }, { k: 'paid', who: 'Ana', got: 1 }, { k: 'hand', who: 'Ana' }, { k: 'plots', who: 'Ana' }, { k: 'caught', who: 'Ana', of: 'Ser', says: 1, judge: 1 }, { k: 'life', who: 'Ana', l: [{ f: 'home', n: 0 }, { f: 'coin', n: 9 }, { f: 'took', what: 'coin', who: 'Ser' }, { f: 'not', who: 'Ser' }, { f: 'likes', who: 'Ser' }, { f: 'you' }] }]; // prettier-ignore
  assert.ok(told1.length > 5);
  for (const o of [...told1, ...more]) {
    const s = P.words(c, o).filter(Boolean).join(' ');
    assert.ok(s.length > 20 && !/undefined|NaN|\bnull\b/.test(s), `${o.k}: ${s}`);
  }
  assert.ok(P.holds().length);
  // somebody else who pays: their note, their child, and what can be done about them
  E.s.boss = { k: 'grown', id: other, name: T.houses.person(other).name, since: E.day, bled: { id: T.id(other), name: 'Ana', n: 3 } }; // prettier-ignore
  E.s.note = { c: 1, n: 4, what: 'coin', day: E.day };
  const had = st.bag.coin;
  page('note').press('into the hand');
  assert.equal(st.bag.coin, had - 4);
  assert.equal(E.s.note, null);
  E.s.jobs = [];
  E.s.pay[p].for = 'boss';
  page('work').press('Ask who that is');
  assert.ok(page().s.includes(E.s.boss.name));
  page('work').press('twice as much');
  assert.equal(E.s.pay[p].for, 'you');
  page('work').press('on the same side');
  assert.equal(E.s.boss.with, 1);
  page('work').press('Go to the judge');
  assert.equal(E.s.boss, null);
});

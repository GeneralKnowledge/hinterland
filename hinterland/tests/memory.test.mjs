// What happened to whom, and what it makes of them (base/memory.js), and who lives by it: those in the wild (base/bands.js) and the village (lives/marked.js).
import { wrong, copy } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Memory } = await import('base/memory.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger, whys } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { told } = await import('hinterland/js/told.js');

test('what is wrong for one is hurt for the other, and both know who it was', () => {
  const M = new Memory({}, () => 10);
  M.happened({ who: ['p1'], to: 'p2', thing: 'bread', did: 'struck', wrong: 0.9, hurt: 0.7, danger: 0.5, seen: 0.8, well: -0.8, place: 'the well' }); // prettier-ignore
  const [a] = M.life('p1').moments,
    [b] = M.life('p2').moments;
  assert.ok(a.wrong && !a.hurt && a.to === 'p2' && a.thing === 'bread');
  assert.ok(b.hurt && !b.wrong && b.thing === 'p1' && b.what === 'struck' && a.id === b.id);
  assert.ok(M.feels('p2', 'p1') < -0.05, 'whoever was struck does not like it');
  assert.ok(['guilt', 'shame'].includes(M.marks('p1')[0].feel));
  assert.equal(wrong(M.s), null);
});
test('a life does not grow without end, and what was worst stays in it', () => {
  let day = 0;
  const M = new Memory({}, () => day);
  M.happened({ day: 0, who: [7], thing: 'wolf', did: 'hid', danger: 0.95, loss: 0.9 });
  for (day = 1; day < 90; day++) M.happened({ who: [7], thing: 'soup', did: 'ate', good: 0.2 });
  assert.ok(M.life(7).moments.length <= 14 && M.life(7).moments.some(m => m.thing === 'wolf'));
});
test('who once saw what wolves do lies awake when they howl, and breaks some night; the next one sleeps', () => {
  const run = (seen, howl) => {
    let n = 0;
    for (let id = 1; id <= 40; id++) {
      const M = new Memory({}, () => 0);
      if (seen)
        M.happened({ day: 0, who: [id], thing: 'wolf', did: 'ran', danger: 0.95, loss: 0.7, came: 1 });
      else M.happened({ day: 0, who: [id], thing: 'soup', did: 'ate', good: 0.6 });
      for (let d = 1; d < 6; d++)
        if (M.night(id, { around: howl ? [{ thing: 'wolf', near: 0.8 }] : [], cold: 0.5 }, d)) {
          n++;
          break;
        }
    }
    return n;
  };
  const bad = run(true, true);
  assert.ok(bad > 8 && bad < 40, `${bad} of 40 broke: many, and not all`);
  assert.ok(run(true, false) < bad / 3, 'without the howling far fewer');
  assert.equal(run(false, true), 0, 'nobody fears what never did them anything');
});
test('in the wild it comes from what happened there, is saved with the world, and can be told', () => {
  let broke = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const t = new Trade(net(), new Ledger(), seed);
    t.ledger.on(['broke'], () => broke++);
    t.advance(400);
    assert.equal(wrong(t.s.lives), null);
    for (const e of t.ledger.s.deeds.filter(e => e.kind === 'broke')) {
      assert.ok(
        whys(e).every(id => id < e.id),
        'and it was before',
      );
      assert.ok(!told(e, id => id).includes('undefined'));
    }
    if (seed === 1) {
      const c = new Trade(net(), new Ledger(copy(t.ledger.s)), 0, copy(t.s));
      t.advance(440);
      c.advance(440);
      assert.deepEqual(copy(c.s.lives), copy(t.s.lives));
    }
  }
  // a world has anything from 5 to 30 of them in 400 days
  assert.ok(broke > 4 && broke < 180, `${broke} in six worlds`);
});

test('a blow is remembered by both and by those who stood there, a beating only once; what is lost is lost for good', () => {
  let day = 5;
  const M = new Memory({}, () => day),
    saw = Array.from({ length: 30 }, (_, i) => 'city:' + (i + 2));
  M.struck({ by: 'you', to: 'city:1', name: 'Ada', saw, hurt: 0.4 });
  M.struck({ by: 'you', to: 'city:1', name: 'Ada', saw, hurt: 0.4 });
  assert.equal(M.own('city:1').length, 1);
  assert.equal(M.own('city:2').length, 1);
  assert.equal(M.own('city:30').length, 0, 'those at the back saw nothing');
  assert.ok(M.marks('city:1').find(m => m.about === 'you').fear > 0.3);
  M.maimed('city:1', { what: 'arm', side: 1, how: 'a sword', by: 'you' });
  M.maimed('city:1', { what: 'arm', side: 1, how: 'a sword', by: 'you' });
  assert.equal(M.lost('city:1').length, 1);
  assert.equal(M.lost('city:2').length, 0);
  day = 3000;
  assert.equal(new Memory(copy(M.s), () => day).lost('city:1')[0].what, 'arm');
  M.struck({ by: 'you', to: 'city:1', name: 'Ada', saw, dead: true });
  assert.ok(!M.s.of['city:1'] && !M.lost('city:1').length);
  for (const id of [...saw, 'you']) M.forget(id);
  assert.deepEqual([M.s.of, M.s.ev], [{}, {}], 'nothing is left that nobody remembers');
});

// ---- the village
await import('hinterland/js/lands.js');
const { shire } = await import('weald/js/shire.js'),
  { Book } = await import('record/book.js'),
  { check } = await import('record/form.js'),
  { Lives } = await import('lives/days.js'),
  { found } = await import('hinterland/js/village/found.js'),
  { Said } = await import('hinterland/js/village/said.js'),
  { set } = shire(-1, 1),
  village = seed => {
    const o = found({ seed, town: set.places['-1,1:2'], village: set.places['-1,1:3'] }),
      L = new Lives(new Book(o.world), o.at);
    L.marked.begin();
    L.dealings.begin();
    return L;
  };
test('in the village somebody is changed by what was done to them, and their neighbour who only heard of it is not', () => {
  const L = village(5),
    [p, q] = L.grown().filter(p => L.age(p) < 60),
    was = { ...L.temper(p) },
    other = L.grown().find(x => x !== p && L.home(x) !== L.home(p) && L.feel(x, p) < 0.2),
    his = L.temper(other).bold;
  for (let i = 0; i < 3; i++) {
    L.did('struck', p, { seen: 0 });
    for (let d = 0; d < 3; d++) L.step();
  }
  const [m] = L.marked.marks(p).filter(m => m.about === L.you);
  assert.ok(m && m.fear > 0.2, 'whoever is struck three times fears the one who did it');
  assert.ok(L.temper(p).bold < was.bold - 0.05);
  assert.ok(Math.abs(L.temper(other).bold - his) < 0.05);
  assert.ok(q);
});
test('four years in two villages: it is whole, goes on after saving, some break, and all of it can be told', () => {
  let broke = 0;
  for (const seed of [3, 4]) {
    const L = village(seed),
      S = new Said(L);
    for (let i = 0; i < 380; i++) L.step();
    assert.deepEqual(check(L.b.w), []);
    assert.equal(wrong(L.rest.marked), null);
    const c = new Lives(new Book(copy(L.b.w)));
    for (let i = 0; i < 12; i++) (L.step(), c.step());
    assert.deepEqual(copy(c.b.w), copy(L.b.w));
    for (const e of L.b.w.events.filter(e => ['undone', 'sat'].includes(e.kind))) {
      broke += e.kind === 'undone';
      assert.ok(!/undefined|null/.test(S.what(null, e) + S.what(e.to, e)));
      if (e.kind === 'undone') assert.ok(e.why.every(w => L.b.get(w).day <= e.day));
    }
    for (const p of L.grown()) for (const t of S.lines(p)) assert.ok(!/undefined|null/.test(t), t);
  }
  assert.ok(broke > 0 && broke < 40, String(broke));
});
test('whoever was struck, and whoever saw it, keeps out of the way of the traveller and says why; the others do not', async () => {
  const { Minds } = await import('hinterland/js/minds.js'),
    lives = new Memory({}, () => 10),
    world = {},
    man = (id, d) => ({ id, p: { id, name: 'N' + id }, d, world, dead: false }),
    list = [man(1, 2), man(2, 6), man(3, 80), man(4, 3)],
    roused = [],
    people = { list, fray: new Map(), rouse: (o, how) => roused.push([o.id, how]) },
    m = new Minds(people, world, p => (p.id === 4 ? null : 'farm:' + p.id), () => lives); // prettier-ignore
  m.struck(list[0].p, 0.6, false, 'x');
  assert.ok(m.afraid(list[0].p) && m.says(list[0].p, 1));
  assert.ok(lives.own('farm:2').length, 'stood there and saw it');
  assert.equal(m.says(list[2].p, 1), null, 'was far away');
  assert.equal(m.ofYou(list[3].p), undefined, 'whose book is kept elsewhere');
  m.shy(1);
  assert.ok(roused.some(([id, how]) => id === 1 && how === 'flee'));
  assert.ok(!roused.some(([id]) => id === 3 || id === 4));
});
test('what the traveller did to somebody comes before anything else they say, and then whatever they know of whoever is played', async () => {
  const { Minds } = await import('hinterland/js/minds.js'),
    lives = new Memory({}, () => 10),
    m = new Minds({ list: [] }, {}, p => p.id, () => lives), // prettier-ignore
    [hurt, other] = [
      { id: 1, name: 'A' },
      { id: 2, name: 'B' },
    ],
    own = () => 'own',
    life = () => 'life';
  m.struck(hurt, 0.6, false, 'the road');
  assert.equal(
    m.talk(other, 0, () => null, own),
    'own',
  );
  assert.equal(m.talk(other, 0, life, own), 'life');
  assert.equal(m.talk(hurt, 0, life, own), m.says(hurt, 0));
  assert.equal(m.talk(hurt, 1, life, own), 'life');
  for (const n of [0, 1, 2, 3]) assert.equal(m.talk(hurt, n, undefined, own), m.says(hurt, n), 'and they do not chat'); // prettier-ignore
});
test('somebody long forgotten can go by another name when the book is full', () => {
  let day = 0;
  const M = new Memory({}, () => day);
  for (; day < 900; day++) M.happened({ day, who: ['p' + day], thing: 'wolf', did: 'hid', danger: 0.6 });
  M.becomes('p0', 'new');
  assert.equal(M.own('new')[0]?.thing, 'wolf');
  assert.equal(M.own('p0').length, 0);
  for (const { m } of Object.values(M.s.of))
    for (const [key] of m) assert.ok(M.s.ev[key], 'what is remembered is there');
});

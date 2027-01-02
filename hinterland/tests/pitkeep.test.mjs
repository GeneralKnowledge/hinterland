// What somebody who lives behind a fighting pit has to do with the house and the others besides boxing (base/pitkeep.js), and the way to the market (base/pitday.js): coin only changes
// hands, whatever is promised is remembered, and a corner is worth something.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { begun } = await import('./thousands.mjs');
const { MUGS, THINGS, TRAY } = await import('base/pitkeep.js');
const { PRICE } = await import('base/pitday.js');
const { Bout } = await import('base/boxing.js');

// Whoever plays sleeps there, with enough others, in the first world from there on that has them.
function lodged(coin = 20, from = 3) {
  for (let seed = from; seed < from + 30; seed++) {
    const t = begun(seed, 12),
      { pit } = t.works.meridian,
      { back } = pit;
    back.purse = { coin };
    Object.assign(pit.s.you, { lives: true, known: 1, debt: 30 });
    const ids = back.lives.filter(id => id !== 'you' && pit.fit(pit.man(id)));
    if (ids.length < 3) continue;
    const day = Math.floor(t.day) + 1;
    back.work.dawn(day);
    // everything there is: theirs, the house's, the town's, that of those who sleep there, and what is on its way to the market
    const all = () => pit.s.house.coin + back.purse.coin + t.purses.of(pit.node) + (back.work.errand?.coin ?? 0) + back.lives.reduce((n, id) => n + (pit.person(id)?.coin ?? 0), 0); // prettier-ignore
    return { t, pit, back, keep: back.keep, work: back.work, ids, day, all };
  }
  assert.fail('no such world');
}
const same = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a}, then ${b}`);

test('sent for barley: what is bought is paid for, what is left over goes one way or the other, and the pot has something in it', () => {
  for (const keeps of [false, true]) {
    const { work, back, pit, all } = lodged();
    Object.assign(work.s, { larder: 0 });
    work.left.market = 1;
    pit.s.house.coin = 40;
    const was = all(),
      coin = back.purse.coin;
    assert.ok(work.takes('market'));
    same(all(), was);
    assert.equal(work.cooked, false);
    assert.ok(work.buys() && !work.buys());
    const got = work.delivers(keeps);
    same(all(), was);
    assert.equal(back.purse.coin, coin + got.coin + (keeps ? got.over : 0));
    assert.ok(work.s.larder > 0 && work.errand === null);
    assert.equal(work.left.market, 0);
  }
});
test('whoever is sent and does not come back has the coin, and twice as much over their name', () => {
  const { work, back, pit, all, day } = lodged();
  work.left.market = 1;
  work.s.larder = 0;
  const was = all(),
    { debt } = pit.s.you,
    { favour } = work;
  work.takes('market');
  work.tick(0.3);
  assert.equal(work.who.market, 'you', 'it is a long way');
  work.tick(0.46);
  assert.notEqual(work.who.market, 'you', 'somebody else is sent');
  work.dawn(day + 1);
  same(all(), was);
  assert.equal(back.purse.coin, 20 + PRICE);
  assert.equal(pit.s.you.debt, debt + 2 * PRICE);
  assert.ok(work.favour < favour - 0.3);
});
test('somebody who puts it off before they have gone has not run away with anything', () => {
  const { work, pit, all } = lodged();
  work.left.market = 1;
  const was = all(),
    { coin } = pit.s.house;
  work.takes('market');
  work.drops();
  same(all(), was);
  assert.equal(pit.s.house.coin, coin);
  assert.equal(work.errand, null);
});

test('the house lends, writes down more than that, and lends less to whoever it does not think much of', () => {
  const { keep, pit, work, all, back } = lodged();
  pit.s.house.coin = 100;
  const was = all(),
    { debt } = pit.s.you,
    n = keep.credit;
  assert.ok(n >= 3);
  assert.ok(keep.borrows(n) && !keep.borrows(1));
  same(all(), was);
  assert.ok(pit.s.you.debt > debt + n);
  assert.equal(back.purse.coin, 20 + n);
  keep.s.lent = -99;
  work.likes(-1);
  assert.equal(keep.credit, 0);
});
test('what is bought is paid for once, is of use, and is used up', () => {
  const { keep, back, all } = lodged();
  const was = all();
  for (const k in THINGS) assert.ok(keep.buys(k) && !keep.buys(k), k);
  same(all(), was);
  const hands = rags => {
    if (!rags) delete keep.s.has.rags;
    back.you.hurt = {};
    back.comes({ worn: 0.2, hurt: { handR: 0.6 } });
    return back.you.hurt.handR;
  };
  assert.ok(hands(true) < hands(false));
  keep.s.has.rags = 1;
  assert.ok(keep.uses('rags') && !keep.has('rags') && !keep.uses('rags'));
});

test('lent: whoever has it and thinks well of them pays it back, whoever has not got it does not, and it is remembered', () => {
  const { keep, back, pit, ids, all, day } = lodged(),
    [a, b] = ids;
  for (const id of [a, b]) ((back.s.likes[id + '>you'] = 0.3), (pit.person(id).coin = 0));
  const was = all();
  assert.ok(keep.lends(a, 3) && keep.lends(b, 2));
  same(all(), was);
  for (const L of keep.s.loans) L.day = day - 2;
  pit.person(a).coin = 9;
  pit.person(b).coin = 0;
  const had = all();
  back.s.news.length = 0;
  keep.dawn(day);
  same(all(), had);
  assert.equal(keep.owed(a), null);
  assert.equal(keep.owed(b).n, 2);
  assert.deepEqual(back.s.news.map(o => [o.what, o.by]), [['paid', a]]); // prettier-ignore
  const liked = back.likes(b, 'you');
  keep.dawn(day + 4);
  assert.ok(back.likes(b, 'you') < liked && back.s.news.at(-1).what === 'owes');
  assert.equal(keep.wants(b), 'not yet');
  keep.lets(b);
  assert.equal(keep.owed(b), null);
});
test('borrowed from a friend: given back it is well, and left it is not', () => {
  const { keep, back, pit, ids, all } = lodged(),
    [a] = ids;
  pit.person(a).coin = 9;
  back.s.likes[a + '>you'] = 0;
  assert.equal(keep.from(a, 3), false, 'not for anybody');
  back.s.likes[a + '>you'] = 0.5;
  const was = all();
  assert.ok(keep.from(a, 3) && !keep.from(a, 3));
  assert.equal(back.purse.coin, 23);
  assert.ok(keep.gives(a) && !keep.gives(a));
  same(all(), was);
  assert.ok(back.likes(a, 'you') > 0.5);
});
test('somebody who cannot stand is on their feet sooner if somebody sees to them, once a day, and not without water', () => {
  const { keep, back, pit, work, ids, t } = lodged(),
    m = pit.man(ids[0]);
  m.hurt = t.day + 4;
  work.left.water = 1;
  assert.equal(keep.nurses(m.id), false);
  work.left.water = 0;
  const was = back.likes(m.id, 'you');
  assert.ok(keep.nurses(m.id) && !keep.nurses(m.id));
  assert.ok(m.hurt < t.day + 3.5 && back.likes(m.id, 'you') > was);
});

test('mugs: the house pays for a trayful, guests now and then for one, and there is an end to it', () => {
  const { keep, all, back } = lodged();
  const was = all();
  let coin = 0,
    n = 0;
  for (let got; (got = keep.mug()); n++) coin += got.coin;
  assert.equal(n, MUGS);
  assert.ok(coin <= MUGS / TRAY && coin > 0);
  assert.ok(back.purse.coin >= 20 + coin);
  same(all(), was);
});
test('whoever has promised to stand behind somebody and does not come has nobody behind them either', () => {
  const { keep, back, ids, day } = lodged(),
    [a] = ids,
    was = back.likes(a, 'you');
  keep.s.corner = { id: a, day: day - 1, came: false };
  keep.dawn(day);
  assert.ok(back.likes(a, 'you') < was - 0.15 && back.s.news.at(-1).what === 'alone' && !keep.s.corner);
  keep.stands(a);
  const then = back.likes(a, 'you');
  assert.ok(then > was - 0.22);
  keep.stands(a);
  assert.equal(back.likes(a, 'you'), then, 'once');
});

test('a corner helps: of the same fights more are won with somebody there, and not all of them', () => {
  const o = { skill: 0.5, strong: 0.5, tough: 0.5, quick: 0.5 };
  let plain = 0,
    with_ = 0;
  const N = 36;
  for (let seed = 1; seed <= N; seed++)
    for (const helped of [false, true]) {
      const b = new Bout(seed * 31, { ...o }, { ...o }, { rounds: 20 });
      assert.equal(b.helps(0, 'water'), false, 'not before there is a stool under them');
      let round = 0;
      while (!b.over && b.t < 1500) {
        b.step(0.5);
        b.news.length = 0;
        if (helped && b.stage === 'rests' && b.since > 4 && round !== b.round) {
          round = b.round;
          for (const k of ['water', 'shuts', 'wipes', 'waits']) b.helps(0, k);
        }
      }
      if (b.over?.won === 0) helped ? with_++ : plain++;
    }
  assert.ok(with_ >= plain - 1, `${with_} with, ${plain} without`);
  assert.ok(with_ < N);
  console.log(`# ${with_} of ${N} won with somebody there, ${plain} without`);
});

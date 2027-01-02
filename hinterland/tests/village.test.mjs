// The people of Birchholt and Ashcote (js/village.js): who they are, that they live on by themselves, and that the forest shows the same people.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
// Its page wants something to be written on.
const tag = () => ({ style: {}, append() {}, setAttribute() {}, addEventListener() {}, replaceChildren(...l) { this.all = l; } }); // prettier-ignore
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
await import('hinterland/js/lands.js');
const { World, YEAR } = await import('base/world.js'),
  { shire } = await import('weald/js/shire.js'),
  { check, now } = await import('record/form.js'),
  { Village } = await import('hinterland/js/village.js'),
  { found } = await import('hinterland/js/village/found.js');

const TOWN = '-1,1:2',
  FARM = '-1,1:3',
  { set } = shire(-1, 1);
// The head of a house with somebody else in it.
const f0 = (L, place) => L.grown().find(p => L.b.place(p) === place && L.head(L.home(p)) === p && L.b.members(L.home(p)).length > 2 && !L.poor.is(p)); // prettier-ignore
// A game with nothing in it but the days and one square of forest.
function game(seed = 5, day = 260) {
  const live = new Map(),
    g = {
      day,
      date: () => g.day,
      st: { seed, bag: { food: 3, wood: 0, coin: 40 } },
      shell: { aside: l => l.start(), play() {} },
      woods: { people: { list: [] } },
    };
  g.village = new Village(g, { world: k => live.get(k)?.world ?? null, awake: k => !!live.get(k)?.ready });
  g.wake = () => {
    const world = new World(set, seed, null, day - 130);
    world.advance(g.day);
    live.set('-1,1', { world, ready: true });
    g.go(0);
    return world;
  };
  g.go = days => {
    for (let i = 0; i <= days; i++) {
      if (i) g.day++;
      for (let k = 0; k < 999 && !(g.village.tend(), g.village.ready); k++);
      for (const { world } of live.values()) {
        world.advance(g.day);
        g.village.tend();
      }
    }
  };
  return g;
}

test('every seed has its two places, with families that go back three generations and everything they live by', () => {
  // The last four need more tries than most.
  for (const seed of [...Array(60).keys(), 998900, 1078090, 1386931, 799820]) {
    const o = found({ seed, town: set.places[TOWN], village: set.places[FARM] });
    assert.ok(o, `seed ${seed}`);
    assert.deepEqual(check(o.world), []);
    const trades = o.world.households.map(h => h.trade);
    for (const t of ['merchant', 'guard', 'miller', 'fisher', 'farmer']) assert.ok(trades.includes(t), `${seed}: ${t}`); // prettier-ignore
    assert.ok(o.world.people.some(p => p.father && o.world.people.find(q => q.id === p.father).father));
    const names = o.world.people.map(p => p.name);
    assert.equal(new Set(names).size, names.length);
  }
});

test('they live the same whether somebody looks every day, once after half a year, or puts the game away', () => {
  const a = game(),
    b = game(),
    c = game();
  for (const g of [a, b, c]) g.village.who();
  a.go(90);
  b.day += 90;
  b.village.who();
  c.go(40);
  const d = game(5, c.day);
  d.village.load(c.village.save());
  d.go(50);
  assert.ok(a.village.b.w.events.filter(e => e.day > a.village.b.day - 90).length > 10, 'something happened');
  assert.equal(b.village.save(), a.village.save());
  assert.equal(d.village.save(), a.village.save());
});

test('the forest has the same people in it, whoever is born, dies or marries', () => {
  const g = game(),
    w = g.wake(),
    v = g.village;
  for (let i = 0; i < 24; i++) {
    g.go(8);
    for (const [place, s] of [[TOWN, v.L.at.town], [FARM, v.L.at.village]]) {
      const theirs = v.b.members(s).flatMap(h => v.b.members(h)).map(p => v.b.get(p).name).sort(),
        bodies = w.at(place).map(p => p.name).sort();
      assert.deepEqual(bodies, theirs);
    } // prettier-ignore
    for (const p of [...w.at(TOWN), ...w.at(FARM)]) for (let t = 0; t < 1; t += 0.05) assert.ok(w.where(p, g.day + t).doing); // prettier-ignore
  }
  assert.equal(wrong(w.s), null);
  assert.deepEqual(check(v.b.w), []);
  for (const c of w.s.parties) for (const i of c.who) assert.ok(w.s.people[i], 'whoever travels exists');
});

test('whoever is on an errand is not seen at home as well', () => {
  const g = game(),
    w = g.wake(),
    p = w.at(TOWN)[0];
  g.roads = { trade: { jobs: { afoot: () => ['p' + (p.id - 50000)] } } };
  for (let t = 0; t < 1; t += 0.1) assert.equal(w.where(p, g.day + t).doing, 'travelling');
  assert.notEqual(w.where(w.at(TOWN)[1], g.day + 0.4).doing, 'travelling');
});

test('what is saved stays small enough for a browser', () => {
  // One village may have had a more restless time than another: 770 to 1,080 kB after seven years, most of it who knows of what and what became of it.
  // A fifth of that is what goes on from their dealings (lives/more.js): 590 to 820 kB without. Small events that nothing names any more are let go of after a year (Book.letgo).
  // Their ordinary days are under 20 kB of it (lives/ordinary.js).
  const l = [1, 2, 3, 4].map(seed => {
    const g = game(seed);
    g.village.who();
    g.day += 600;
    g.village.who();
    return g.village.save().length;
  });
  assert.ok(l.reduce((a, n) => a + n, 0) / l.length < 900e3 && Math.max(...l) < 1120e3, l.join());
});

test('a blow and a death by the traveller are known to those they concern, and get about', () => {
  const g = game(),
    w = g.wake(),
    { village: v } = g,
    { L, b } = v,
    p = w.at(TOWN).find(q => L.age('p' + (q.id - 50000)) > 25),
    id = 'p' + (p.id - 50000);
  w.strike(p, 0.3);
  assert.ok(L.feel(id, L.you) < -0.2);
  const near = L.grown().filter(q => q !== id && L.feel(q, id) > 0.5);
  w.strike(p, 2);
  assert.ok(!b.is(id));
  g.go(12);
  assert.ok(!w.at(TOWN).some(q => q.id === p.id));
  const e = b.w.events.find(x => x.kind === 'killed');
  assert.ok(near.filter(q => b.is(q)).some(q => b.knows(q, e.id) && L.feel(q, L.you) < -0.2));
  assert.ok(
    b.w.knows.some(k => k.of === e.id && k.how === 'told'),
    'somebody was told of it',
  );
  assert.deepEqual(check(b.w), []);
});

test('a kindness is remembered, a loan is paid back or held against one, and coin adds up', () => {
  const g = game(),
    v = g.village,
    lender = v.who({ trade: 'merchant', at: 'wood:' + TOWN }),
    { L } = v;
  assert.equal(lender.trade, 'merchant');
  assert.equal(v.owe(lender.id, 'coin', 10), 10);
  assert.equal(v.pay(lender.id, 'coin', 4), 4);
  v.tell(lender.id, 'gave', { what: 'bread', n: 2 });
  const f = L.feel(lender.id, L.you);
  assert.ok(f > 0.1);
  g.go(60);
  assert.ok(L.feel(lender.id, L.you) < f, 'the rest was never paid');
  // the six that were left, and what somebody who does not pay may be fined on top (lives/law.js)
  const due = L.owed(lender.id).reduce((n, d) => n + d.n - d.paid, 0);
  assert.ok(due >= 6 && due <= 20, `${due}`);
  assert.equal(v.pay(lender.id, 'coin', 40), due);
  assert.equal(L.coin(), L.rest.coin);
  assert.deepEqual(check(v.b.w), []);
});

test('what the others may ask is safe for people and places that are not theirs', () => {
  const v = game().village;
  assert.equal(v.sets('wood:0,0:1', 'trade'), null);
  assert.equal(v.who({ at: 'city' }), null);
  for (const id of ['p99999', 'nobody', null]) {
    v.tell(id, 'gave');
    v.back(id, { dead: true });
    assert.equal(v.owe(id, 'coin', 5), 0);
  }
  const s = v.sets('wood:' + TOWN, 'trade');
  assert.ok(s.name && Array.isArray(s.kin)); // some live alone
  assert.ok([6, 7, 8, 9].some(seed => game(seed).village.sets('wood:' + TOWN, 'trade').kin.length));
  v.back(s.id, { dead: true, by: 'you' });
  assert.ok(!v.b.is(s.id));
  v.back(s.id, {});
});

test('everybody has something to say, in whole sentences, and only what they know', () => {
  for (const seed of [3, 8]) {
    const g = game(seed),
      v = g.village;
    g.wake();
    for (let i = 0; i < 10; i++) {
      g.go(9);
      for (const p of v.L.people()) {
        v.talk(p);
        const l = [...v.leaf.lines().flatMap(x => [x.text, x.small, x.head, x.act?.[0]]), ...v.said.lines(p)];
        for (const s of l)
          if (s) assert.ok(!/undefined|null|NaN|\bp\d+\b|\.\.|  /.test(s) && /^[A-Z0-9…]/.test(s), s);
        for (const { k } of v.said.news(p)) assert.equal(k.who, p);
      }
    }
  }
});

test('a lost key can be found by the traveller, brought back or used, and somebody robbed is poorer by it', () => {
  const g = game(7);
  g.wake();
  const v = g.village,
    { L } = v,
    rich = v.richest('wood:' + TOWN),
    house = L.home(rich.id);
  assert.equal(rich.wealth, L.wealth(house));
  assert.equal(v.richest('wood:9,9:1'), null);
  L.rest.tempt.keys = [];
  const lose = id => L.rest.tempt.keys.push({ id, of: house, day: L.b.day, why: L.b.tell('lostkey', { by: rich.id, to: house }), by: null, from: null }); // prettier-ignore
  lose(901);
  const [key] = v.keys();
  assert.deepEqual([key.id, key.name, key.house, key.held], [901, rich.name, house, false]);
  assert.ok(Number.isFinite(key.door.x));
  assert.ok(v.found(901) && v.keys()[0].held);
  const had = L.has(house, 'coin'),
    thanks = v.returns(901);
  assert.equal(L.has(house, 'coin'), had - thanks);
  assert.ok(L.feel(rich.id, L.you) > 0);
  assert.equal(v.returns(901), 0);
  lose(902);
  v.found(902);
  assert.equal(v.robs(house, { what: 'coin', n: 10, key: 902 }), 10);
  assert.equal(v.keys().length, 0);
  const [theft] = v.secrets(5).filter(x => x.by === L.you);
  assert.equal(theft.trace, 'the key, still in the lock');
  assert.ok(theft.knows.length && theft.knows.every(x => x.name && typeof x.tells === 'boolean' && x.right === (x.blames === L.you))); // prettier-ignore
  assert.equal(L.coin(), L.rest.coin);
  g.go(20);
  assert.deepEqual(check(v.b.w), []);
});

test('what people come to believe can be heard from them, and seen when they gather for it', () => {
  let creeds = 0,
    gathered = 0,
    dry = 0;
  for (const seed of [2, 12]) {
    const g = game(seed),
      w = g.wake(),
      v = g.village;
    for (let i = 0; i < 40; i++) {
      g.go(5);
      dry += v.L.faith.drought > 0;
      for (const p of v.L.people())
        for (const { text, small } of v.said.creed(p)) {
          creeds++;
          assert.ok(
            !/undefined|null|NaN|\bp\d+\b|\.\.|  /.test(text + small) && /^[A-Z0-9]/.test(text),
            text + small,
          );
        }
      for (const r of v.L.faith.rites())
        for (const p of r.who) {
          const q = [...w.at(TOWN), ...w.at(FARM)].find(o => 'p' + (o.id - 50000) === p);
          for (let t = 0; q && t < 1; t += 0.01)
            gathered += w.where(q, Math.floor(g.day) + t).doing === 'gathering';
        }
      for (const c of v.wild()) {
        assert.ok(Number.isFinite(c.x + c.z) && c.men.length && c.ways.sign, c.name);
        for (const m of c.men) assert.ok(![...w.at(TOWN), ...w.at(FARM)].some(o => 'p' + (o.id - 50000) === m.i), 'nobody is in two places'); // prettier-ignore
      }
    }
  }
  assert.ok(creeds > 100 && gathered > 10 && dry > 2, `${creeds} creeds, ${gathered} gathered, ${dry} dry`);
});

test('the healer is spoken of as each of them sees it, and comes to them only when sent for', () => {
  const said = new Set();
  // In some places nobody thinks badly of them, so it looks on until both have been heard.
  for (let seed = 2; seed < 20 && (seed < 5 || said.size < 2); seed++) {
    const g = game(seed);
    g.wake();
    const { L, b, said: S } = g.village;
    g.go(40);
    const { id } = L.healer;
    if (!id) continue;
    assert.equal(S.healer(id), null);
    for (const p of L.grown()) {
      const o = S.healer(p);
      if (!o) continue;
      assert.ok(!/undefined|null|\bp\d+\b/.test(o.text + o.small), o.text);
      if (/witch/.test(o.text)) assert.ok(L.feel(p, id) < 0);
      said.add(/witch/.test(o.text) ? 'witch' : 'healer');
    }
    // that somebody was sent for is forgotten sooner than that it helped
    for (const e of b.w.events.filter(x => x.kind === 'healed' && x.day > b.day - 24))
      assert.ok(b.w.events.some(x => x.kind === 'sentfor' && x.who.includes(e.to) && x.day <= e.day));
  }
  assert.equal(said.size, 2, [...said].join());
});

test('the traveller can make something up, preach it, declare a shrine and see what becomes of it', async () => {
  const { Creed } = await import('hinterland/js/creed.js'),
    g = game(2);
  g.wake();
  const v = g.village,
    { L } = v,
    said = [],
    { at } = set.places[TOWN],
    press = re => {
      const o = (page.whole ?? page.lines)().find(l => l.act && re.test(l.act[0]));
      assert.ok(o, `${re} in ${(page.whole ?? page.lines)().map(l => l.act?.[0] ?? l.text ?? l.head)}`);
      for (const l of (page.whole ?? page.lines)())
        for (const s of [l.head, l.text, l.small, l.act?.[0]])
          if (s) assert.ok(!/undefined|null|NaN|\bp\d+\b|\.\.|  /.test(s), s);
      o.act[1]();
    };
  let page = null;
  const made = { id: 'b1', kind: 'shrine', owner: 'you', done: 1, x: at[0] + 30, z: at[1] };
  Object.assign(g, {
    hint: s => said.push(s),
    one: { play() {} },
    shell: { play() {}, aside: l => (page = l) },
    ledger: { s: { made: { b1: made } }, touch() {} },
    roads: { works: { near: [made] } },
  });
  Object.assign(g.st, { x: at[0] + 28, z: at[1] });
  g.creed = new Creed(g);
  assert.deepEqual(g.creed.hands(g.st), []);
  const l = L.grown().filter(p => v.within(...at) === v.b.place(p));
  v.talk(l[0]);
  press(/ought to be done/);
  press(/change/);
  press(/This is what I believe/);
  const x = g.creed.mine;
  assert.ok(x);
  for (const p of l.slice(0, 6)) {
    v.talk(p);
    press(/^Preach to them/);
    assert.ok(v.reply);
  }
  const [h] = g.creed.hands(g.st);
  assert.equal(h.label, 'Declare this a shrine');
  h.act();
  assert.deepEqual(x.shrine.at, [made.x, made.z]);
  assert.equal(x.rite.where, 'shrine');
  g.creed.hands(g.st)[0].act();
  press(/Stand up/);
  const { act } = x.rite,
    before = v.b.w.events.length;
  press(/\(change\)/);
  assert.equal(x.rite.act, act, 'choosing changes nothing yet');
  assert.equal(v.b.w.events.length, before);
  press(/Say it like this/);
  assert.notEqual(x.rite.act, act);
  x.rite = { ...x.rite, for: 'rain', when: 'dusk' };
  let gathered = 0;
  // droughts come in spring and summer only
  for (let i = 0; i < 300 && !(x.hits + x.misses && gathered); i++) {
    if (i % 20 === 0) for (const p of l.slice(0, 6)) if (v.b.is(p)) x.minds[p] = 0.8;
    g.go(1);
    g.creed.update();
    L.faith.performs(L.at.town);
    const r = L.faith.rites().find(o => o.id === x.id);
    if (r?.at) gathered++;
    g.creed.open();
    for (const o of (page.whole ?? page.lines)()) for (const s of [o.text, o.small]) if (s) assert.ok(!/undefined|null|NaN|\bp\d+\b/.test(s), s); // prettier-ignore
  }
  assert.ok(x.hits + x.misses > 0 && gathered > 0, `${x.hits} ${x.misses} ${gathered}`);
  g.creed.update();
  assert.ok(said.length > 1, said.join());
  for (const s of said) assert.ok(!/undefined|null|NaN/.test(s), s);
  press(/Leave it|Give it up/);
  assert.equal(g.creed.mine, null);
  assert.deepEqual(check(v.b.w), []);
});

test('the traveller can feed those who beg and have them come along, foretell, pay, and join what others began', async () => {
  const { Creed } = await import('hinterland/js/creed.js'),
    { Following } = await import('hinterland/js/following.js'),
    g = game(2);
  g.wake();
  const v = g.village,
    { L } = v,
    { b } = v,
    said = [],
    { at } = set.places[TOWN],
    look = () => {
      for (const l of (page.whole ?? page.lines)())
        for (const s of [l.head, l.text, l.small, l.act?.[0]])
          if (s) assert.ok(!/undefined|null|NaN|\bp\d+\b|\.\.|  /.test(s), s);
    },
    press = re => {
      look();
      const o = (page.whole ?? page.lines)().find(l => l.act && re.test(l.act[0]));
      assert.ok(o, `${re} in ${(page.whole ?? page.lines)().map(l => l.act?.[0] ?? l.text ?? l.head)}`);
      o.act[1]();
    };
  let page = null;
  Object.assign(g, {
    hint: s => said.push(s),
    one: { play() {} },
    shell: { play() {}, aside: l => (page = l) },
  });
  Object.assign(g.st, { x: at[0] + 28, z: at[1] });
  Object.assign(g.st.bag, { food: 60, coin: 400 });
  g.creed = new Creed(g);
  L.you;
  for (let i = 0; i < 200 && !L.poor.people(L.at.town).some(p => L.age(p) > 14); i++) g.go(1);
  const [p] = L.poor.people(L.at.town).filter(q => L.age(q) > 14);
  assert.ok(p, 'somebody has come');
  for (let i = 0; i < 9 && L.company.of(p) !== L.you; i++) {
    v.talk(p);
    press(/^Give something to eat/);
    press(/^Ask them to come/);
    look();
  }
  assert.equal(L.company.of(p), L.you);
  assert.ok(g.creed.any);
  g.creed.open();
  look();
  // they walk where the traveller walked, and nobody looks for them at home meanwhile
  const n = v.follows()[0],
    one = { p: v.world.s.people[n], world: v.world, x: g.st.x + 4, z: g.st.z },
    f = new Following(g);
  g.woods.people = { list: [one] };
  g.st.T = Math.floor(g.st.T) + 0.3;
  for (let i = 0; i < 300; i++) {
    g.st.x += 0.04;
    f.update(1 / 30);
  }
  const o = f.at.get(n);
  assert.ok(o && f.has(v.world, one.p));
  assert.ok(Math.hypot(o.x - g.st.x, o.z - g.st.z) < 5, `${o.x - g.st.x} ${o.z - g.st.z}`);
  g.st.x += 500;
  f.update(1 / 30);
  assert.equal(f.at.size, 0);
  g.st.x = at[0] + 28;
  // what is going to happen
  const q = L.grown().find(x => b.place(x) === L.at.town && !L.poor.is(x) && L.head(L.home(x)) === x);
  v.talk(q);
  press(/going to happen/);
  g.creed.update();
  press(/It will rain \(change\)/);
  press(/Within nine days/);
  press(/Say it aloud/);
  const omen = L.omens.open(L.you);
  assert.equal(omen.what, 'dry');
  g.creed.update();
  for (let i = 0; i < 26; i++) {
    g.go(1);
    g.creed.update();
  }
  assert.equal(L.omens.open(L.you), null);
  assert.ok(
    said.some(s => /no rain will fall/.test(s)),
    said.join(),
  );
  // one of those who already believe in something, and then the first of them
  const x = L.faith.beliefs.find(y => L.faith.believers(y).length) ?? null,
    r = { for: 'illness', act: 'sing', to: 'tree', when: 'dusk', gift: 'bread' },
    all = L.grown().filter(y => b.place(y) === L.at.town && !L.poor.is(y) && L.age(y) > 16),
    here = [all[0], ...all.filter(y => !L.kin.of(all[0], y) && L.home(y) !== L.home(all[0]))];
  assert.ok(L.faith.invents(r, L.at.town));
  const mine = L.faith.mine;
  mine.led = here[0]; // as if it had been theirs
  for (const y of here.slice(0, 5)) mine.minds[y] = 0.7;
  if (x) for (const y of here) delete x.minds[y];
  L.shift(here[0], L.you, 0.5);
  v.talk(here[1]);
  if (L.faith.holds(here[1]) === mine) press(/Ask to be one of those/);
  else assert.ok(L.faith.enters(mine));
  assert.equal(L.faith.part, mine);
  g.creed.open();
  look();
  for (const y of here.slice(1, 5)) {
    v.talk(y);
    for (
      let i = 0;
      i < 5 && (page.whole ?? page.lines)().some(l => /^Offer them/.test(l.act?.[0] ?? ''));
      i++
    )
      press(/^Offer them/);
  }
  for (const y of here.slice(1, 5)) L.shift(y, L.you, 0.8, null, 0.4);
  for (const y of here.slice(1, 5)) L.shift(y, here[0], -0.6); // whoever leads them now has not been kind
  g.creed.open();
  press(/^Say that it should be you/);
  look();
  assert.equal(L.faith.mine, mine);
  // everything that has happened by now can be told
  for (const e of b.w.events) {
    const s = v.said.what(null, e);
    if (['fed', 'camebegging', 'takenin', 'tookon', 'goeswith', 'wentaway', 'gathered', 'bribed', 'ousted', 'foretold', 'cametrue', 'notcome', 'wenton'].includes(e.kind)) assert.ok(s && !/undefined|null|NaN/.test(s), e.kind + ' ' + s); // prettier-ignore
  }
  const s = L.rest.sums;
  assert.equal(L.coin(), L.rest.coin);
  assert.equal(L.food(), s.begun + s.grown + s.given - s.eaten);
  assert.deepEqual(check(b.w), []);
});

test('a new game begins whatever its seed: a cow may have strayed by then, and families may take many tries', () => {
  for (const seed of [174, 32, 101, 164].map(n => n * 7919 + 1)) {
    const g = game(seed, 130.1);
    g.wake();
    g.go(6);
    assert.ok(g.village.ready, seed);
  }
});

test('on a feast day everybody has a seat of their own, and what is said about it are whole sentences', async () => {
  const { FeastDay } = await import('hinterland/js/feastday.js'),
    g = game(6);
  g.wake();
  g.edge = { commons: { there: new Map() }, homes: { thing() {}, drop() {} } };
  g.hint = () => {};
  g.woods.villages = [TOWN, FARM].map((id, i) => ({ id, x: set.places[id].at[0], z: set.places[id].at[1], y: 0, plots: [], fields: [], pole: { x: 3, z: 3 }, k: i })); // prettier-ignore
  g.feastday = new FeastDay(g);
  const { L, b } = g.village,
    { town } = L.at,
    said = p => {
      const l = g.feastday.lines(p, () => {});
      for (const o of l) for (const s of [o.text, o.small, o.act?.[0]]) if (s) assert.ok(!/undefined|null|NaN|\bp\d+\b|\.\.|  /.test(s) && /^[A-Z0-9…]/.test(s), s); // prettier-ignore
      return l;
    };
  while (L.feasts.coming(town)?.in !== 2) g.go(1);
  const before = said(L.grown().find(p => b.place(p) === town && !L.poor.is(p)));
  assert.ok(before.length > 1 && before[1].act);
  before[1].act[1]();
  assert.equal(g.st.bag.food, 0);
  // hunters are nobody a game may trip over
  while (L.feasts.next.in) g.go(1);
  assert.equal(L.feasts.today(town), null, 'in the morning nobody sits yet');
  // somebody of the town brings home something that morning, and it is on the table when they sit down
  const me = f0(L, town),
    h = L.home(me);
  L.rest.you = me;
  const was = L.feasts.put(h),
    n = b.w.events.length;
  assert.ok(L.feasts.brings(h, 'meat', 8) > 0);
  assert.equal(L.feasts.put(h), was + 8);
  assert.ok(b.members(h).every(p => p === me || L.age(p) < 14 || b.knows(p, b.w.events[n].id)));
  g.day += 0.45;
  g.go(0);
  assert.equal(L.feasts.put(h), 0);
  assert.ok(L.feasts.today(town).dishes.meat >= 8);
  const f = L.feasts.today(town),
    at = f.who.map(p => g.feastday.abouts(p, 0.45)).filter(Boolean);
  assert.ok(at.length > 0.8 * Math.min(42, f.who.length), `${at.length} of ${f.who.length}`);
  assert.equal(new Set(at.map(o => o.at.map(v => v.toFixed(1)).join())).size, at.length, 'two on one seat');
  assert.ok(at.every(o => o.seat && o.act));
  assert.equal(g.feastday.abouts(f.who[0], 0.3), null);
  for (const p of f.who) said(p);
  for (const e of f.what.concat(f.e)) assert.ok(g.village.said.what(null, b.get(e)), b.get(e).kind);
});
test('who has ale, and who lives in which house, is the same whether anybody is near or not', () => {
  const of = ({ village: { L, b } }) => [Object.values(L.at).flatMap(s => b.members(s) ?? []).filter(h => L.has(h, 'ale') > 0), L.rest.house, L.rest.dwelt]; // prettier-ignore
  let whole = 0;
  for (let seed = 5; seed < 15 && whole < 2; seed++) {
    const a = game(seed),
      b = game(seed),
      // Only where the forest is awake does anybody fall on its road, and from that day on the two are not the same village.
      fell = () => a.village.b.w.events.some(e => e.kind === 'died' && e.day > 0 && e.what === 'violence');
    a.wake();
    b.village.who();
    let some = 0,
      i = 0;
    for (; i < 24; i++) {
      a.go(1);
      b.day++;
      b.village.who();
      if (fell()) break;
      assert.deepEqual(of(a), of(b), `world ${seed}, day ${i}`);
      some += of(a)[0].length;
    }
    if (i === 24 && some > 4) whole++;
  }
  assert.equal(whole, 2);
});

test('whoever falls on the forest road fell by somebody, and only those who were there or were told of it can say by whom', () => {
  let fell = 0,
    told = 0,
    dark = 0;
  for (let seed = 1; seed < 12 && !(fell > 5 && told && dark); seed++) {
    const g = game(seed);
    g.village.who();
    const world = g.wake(),
      dies = world.onDie,
      raided = new Set(); // whoever fell at home, when others came to rob the place, is not meant here
    world.onDie = (p, of, by, e) => {
      if (world.event(world.event(e)?.why[0])?.kind === 'raid') raided.add('p' + (p.id - 50000));
      return dies(p, of, by, e);
    };
    g.go(200);
    const { b, said } = g.village;
    for (const e of b.w.events.filter(e => e.kind === 'died' && e.day > 0 && e.what === 'violence')) {
      if (raided.has(e.to)) continue;
      const f = e.why.map(i => b.get(i)).find(x => x.kind === 'setupon');
      assert.ok(f?.more.name && f.more.of, `world ${seed}, ${e.to}: a name, and whose they were`);
      assert.equal(f.to, e.to);
      assert.ok(said.what(null, e).includes(f.more.name));
      fell++;
      for (const k of b.w.knows.filter(k => k.of === e.id && b.is(k.who))) {
        const knows = !!b.knows(k.who, f.id);
        assert.equal(said.what(k.who, e).includes(f.more.name), knows);
        knows ? told++ : dark++;
      }
    }
    assert.deepEqual(check(b.w), []);
  }
  assert.ok(fell > 5 && told && dark, `${fell} ${told} ${dark}`);
});

import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Street, RANKS, YEAR, WEEK, COUNT, SACK } = await import('../js/street/rules.js');
const { pack, unpack } = await import('../js/street/pack.js');
const { Said } = await import('../js/street/said.js');

const { Site } = await import('../js/cities.js'),
  { along: onto, long } = await import('base/townplan.js');

// Twenty-seven doors on both sides of a crooked street of 146 metres, much as city.js has them.
const bends = [[40, 10], [75, 22], [104, 14], [140, 40], [150, 82]], // prettier-ignore
  along = Site.prototype.street({ half: 5.4, at: d => onto(bends, -d).slice(0, 2) }, 0, long(bends)),
  door = (i, s, side, more) => {
    const [x, z, dx, dz] = along.at(s, side * 4.6, true);
    return { i, x, z, yaw: Math.atan2(-dz * side, dx * side), s, side: side * 4.6, ...more };
  },
  homes = Array.from({ length: 27 }, (_, i) => door(i, 6 + (i * (along.long - 12)) / 27, i % 2 ? 1 : -1)),
  [gx, gz, ux, uz] = along.at(along.long + 20, 0, true),
  set = more => ({ homes, along, gate: [gx, gz, ux, uz], store: [0, 0, 1], secs: 2100, names: [['Ser', 'Mar', 'Il'], ['ana', 'ek', 'is']], from: ['Birchholt', 'Ashcote'], ...more }), // prettier-ignore
  street = (seed, more) => new Street(set(more), { seed, day: 0, past: 0 }),
  sum = l => l.reduce((a, b) => a + b, 0),
  text = v => JSON.stringify(v);

test('the same seed gives the same street, however its days are cut up', () => {
  const a = street(5),
    b = street(5);
  a.advance(60.4);
  for (let t = 0.13; t < 60.4; t += 0.31) b.advance(t);
  b.advance(60.4);
  assert.equal(text(a.s), text(b.s));
  assert.notEqual(text(a.s.people), text(street(6).s.people));
});
test('saved in the middle of a day and taken up again, it goes on as if nothing had happened', () => {
  const a = street(3);
  a.advance(40.37);
  const b = new Street(set(), { state: JSON.parse(text(a.s)) });
  a.advance(75.2);
  b.advance(75.2);
  assert.equal(text(a.s), text(b.s));
});
test('written down in a third of the room, it is the same street', () => {
  const a = street(3);
  a.advance(40.37);
  const kept = text(pack(a.s)),
    b = new Street(set(), { state: unpack(JSON.parse(kept)) });
  assert.ok(kept.length < text(a.s).length * 0.6, `${kept.length} of ${text(a.s).length}`);
  assert.equal(unpack(a.s), a.s, 'one from before that is taken as it is');
  const old = structuredClone(a.s);
  delete old.bare;
  assert.ok(new Street(set(), { state: old }).s.bare, 'and one from before empty houses were noted down');
  a.advance(75.2);
  b.advance(75.2);
  assert.equal(text(a.s), text(b.s));
});
test('loads for the tavern are taken up and brought, and lost with whoever carries them', () => {
  let n = 1;
  const at = {},
    haul = {
      wants: () => [{ id: n++, what: 'casks', at: [20, 5, 0], door: [-15, 30, 2] }, { id: n++, what: 'hay', at: [150, 90], door: [120, 60] }], // prettier-ignore
      takes: id => (at[id] = 'sent'),
      lift: id => ((at[id] = 'taken'), true),
      bring: (id, good) => (at[id] = good ? 'there' : 'lost'),
    },
    S = street(4, { haul });
  S.advance(6.99);
  const l = Object.values(at);
  assert.ok(l.filter(v => v === 'there').length > 3, l.join());
  assert.ok(!l.includes('taken'), l.join());
  let id;
  for (let t = 7; !id && t < 20; t += 0.01) {
    S.advance(t);
    id = Object.keys(S.s.hauls).find(i => S.s.hauls[i].l[0].at === 1);
  }
  const q = S.s.hauls[id].l[0];
  S.struck(+id);
  assert.equal(at[q.id], 'lost');
});
test('where there is no work people do something else or go, and few are without a door', () => {
  let none = 0,
    all = 0;
  const kinds = new Set();
  for (const seed of [1, 2, 3]) {
    const S = street(seed);
    for (let d = 1; d < YEAR * 4; d++) {
      S.advance(d + 0.5);
      none += S.houses.filter(h => h.home === null).length;
      all += S.houses.length;
      assert.ok(S.houses.filter(h => h.trade === 'raker').length < 3);
      for (const e of S.s.log) kinds.add(e.kind);
    }
  }
  assert.ok(none / all > 0.004 && none / all < 0.09, `${none / all} without a door`);
  assert.ok(kinds.has('took other work') && kinds.has('went away'));
});
test('six years: everybody lives somewhere, and every number is one', () => {
  let all = 0;
  for (const seed of [1, 2, 3]) {
    const S = street(seed);
    let poor = 0;
    for (let d = 1; d < YEAR * 6; d++) {
      S.advance(d + 0.5);
      const { s } = S;
      for (const p of Object.values(s.people)) {
        assert.ok(S.of(p)?.folk.includes(p.id), `${p.name} belongs to nobody`);
        const w = s.way[p.id];
        if (w) assert.ok(w.every((q, i) => q.slice(0, 4).every(Number.isFinite) && q[1] >= q[0] && (!i || q[0] >= w[i - 1][1])), `${p.name} is in two places`); // prettier-ignore
      }
      for (const h of S.houses) {
        assert.ok(h.folk.length && h.folk.every(i => s.people[i]) && RANKS.includes(S.rank(h)));
        assert.ok(Number.isFinite(h.coin) && h.bread >= 0);
        assert.ok(
          h.home === null || S.houses.filter(q => q.home === h.home).length === 1,
          'two households behind one door',
        );
      }
      for (const o of homes) assert.ok(s.houses[s.doors[o.i]], 'a door that is nobody’s');
      assert.ok(s.shop.loaves >= 0 && s.shop.sacks >= 0 && s.gutter >= 0);
      poor += S.houses.some(h => h.home === null) ? 1 : 0;
    }
    const people = Object.keys(S.s.people).length;
    assert.ok(people > 45 && people < 130, `${people} people`);
    all += poor;
    assert.ok(text(pack(S.s)).length < 140000, 'as it is saved, with a whole day of everybody laid out'); // about 90 to 116 thousand
  }
  assert.ok(all > 3 * YEAR, 'somebody is without a door for a good part of the time');
});
test('nobody is without a door except for a reason that is written down', () => {
  const S = street(2);
  let n = 0;
  for (let d = 1; d < YEAR * 5; d++) {
    S.advance(d + 0.5);
    for (const h of S.houses)
      if (h.home === null) {
        n++;
        const e = S.event(h.fell);
        assert.equal(e?.kind, 'put out');
        for (const i of e.why) assert.ok(S.event(i), 'the reason behind it is remembered too');
      }
  }
  assert.ok(n > 0);
});
test('bread is baked from what was carried up: no porters, no bread', () => {
  const S = street(4);
  S.advance(8.13);
  const { shop } = S.s;
  assert.equal(shop.loaves % SACK, 0);
  assert.ok(shop.loaves > 0);
  for (let d = 9; d < 14; d++) {
    // everybody who lifts a sack is knocked down before they get there
    for (let u = 0.16; u < 0.75; u += 0.002) {
      S.advance(d + u);
      for (const id in S.s.loads) S.struck(+id);
    }
  }
  S.advance(14.3);
  assert.equal(S.s.shop.loaves, 0);
  const e = S.event(S.s.shop.none);
  assert.equal(e.kind, 'no bread');
});
test('no stall stands while the wall-penny is counted, but for those who dare; none on a day of the city’s own', () => {
  const S = street(1);
  let stood = 0;
  for (let d = 1; d < 90; d++) {
    S.advance(d + 0.4);
    const n = Object.keys(S.s.stalls).length;
    if (((d % WEEK) + WEEK) % WEEK === COUNT) assert.ok(n <= 3, `${n} stalls on counting day`);
    else if (d % 2) stood = Math.max(stood, n);
    else assert.equal(n, 0);
  }
  assert.ok(stood >= 6, `${stood} stalls on a market day`);
  const T = street(1, { closed: () => 'muster' });
  for (let d = 1; d < 20; d++) {
    T.advance(d + 0.4);
    assert.equal(Object.keys(T.s.stalls).length, 0);
  }
});
test('a load that the traveller took is carried once and paid for once', () => {
  const S = street(1);
  let d = 5;
  for (; !S.offers(); d++) S.advance(d + 0.15);
  const o = S.takes(),
    was = S.s.shop.sacks + S.s.shop.wood + sum(S.houses.map(h => h.stuff));
  assert.equal(S.offers(), null);
  assert.equal(S.brings(), 1);
  assert.ok(S.s.shop.sacks + S.s.shop.wood + sum(S.houses.map(h => h.stuff)) > was);
  assert.ok(!S.s.orders.some(q => q.id === o.id));
  assert.equal(S.brings(), 0);
});
test('everybody has something to say at every hour', () => {
  const S = street(2),
    said = new Said(S);
  for (let d = 200; d < 208; d++)
    for (const u of [0.05, 0.2, 0.4, 0.6, 0.85]) {
      S.advance(d + u);
      for (const p of Object.values(S.s.people)) {
        if (S.age(p) < 3) continue;
        for (let n = 0; n < 4; n++) {
          const t = said.line(p.id, n, { u, what: undefined, liked: 0 });
          assert.ok(typeof t === 'string' && t.length > 3 && !/undefined|null|NaN/.test(t), t);
        }
      }
    }
});

test('where houses burn and are built: nobody lives in one that is gone, and whoever lost theirs knows how', () => {
  const S = street(7);
  let l = [...homes],
    n = 0;
  for (let d = 1; d < YEAR * 3; d++) {
    S.advance(d + 0.6);
    if (d % 9 === 0) {
      const gone = l[(d * 7) % l.length].i,
        lived = S.houses.find(h => h.home === gone);
      l = l.filter(o => o.i !== gone);
      if (d % 2)
        l.push(door(1000 + d, 8 + d % 120, 3, { via: [along.at(8 + d % 120, 5)], by: along.at(10 + d % 120, 13.8).slice(0, 2) })); // prettier-ignore
      else l.push(door(1000 + d, 8 + (d % 120), 1));
      S.moved(l, () => 'fire');
      if (lived) {
        n++;
        assert.notEqual(lived.home, gone);
        assert.equal(S.event(lived.fell).kind, 'lost the house');
        assert.equal(S.event(lived.fell).what, 'fire');
      }
      const t = S.tells(l[0].i);
      if (t) assert.ok(t.rich >= 0 && t.rich <= 1 && Number.isFinite(t.heads));
    }
    for (const h of S.houses)
      assert.ok(h.home === null || l.some(o => o.i === h.home), 'a house that is gone');
    for (const o of l) assert.ok(S.s.houses[S.s.doors[o.i]], 'a door that is nobody’s');
    assert.equal(Object.keys(S.s.doors).length, l.length);
  }
  assert.ok(n > 10);
  const T = new Street(set({ homes: l }), { state: JSON.parse(text(S.s)) });
  S.advance(YEAR * 3 + 9.5);
  T.advance(YEAR * 3 + 9.5);
  assert.equal(text(S.s), text(T.s));
});
test('whoever builds a better house pays those who build it, and never more than they have', () => {
  let paid = 0;
  const S = street(3, { purse: { take: n => n, put: n => (paid += n) } });
  S.advance(20.5);
  const all = () => sum(S.houses.map(h => h.coin)),
    h = S.houses.find(h => S.s.doors[h.home] !== undefined),
    own = S.s.houses[S.s.doors[h.home]];
  for (const coin of [300, 90]) {
    own.coin = coin;
    const [had, was] = [all(), paid],
      i = +Object.keys(S.s.doors).find(i => S.s.doors[i] === own.id);
    S.moved(
      Object.values(S.home).filter(o => o.i !== i),
      () => 'money',
    );
    assert.ok(own.coin >= 0 && paid > was);
    assert.ok(
      Math.abs(had - all() - (paid - was)) < 1e-6,
      `${had - all()} gone from the street, ${paid - was} to the city`,
    );
  }
});
test('a family whose house is gone does not move in behind a seal: no two households have one door', () => {
  let met = 0;
  for (let seed = 1; seed < 40 && met < 3; seed++) {
    const S = street(seed);
    S.advance(60);
    const [dead, next] = S.houses.filter(
      h => h.home !== null && h.trade !== 'baker' && !S.learn.of(h).length,
    );
    for (const p of [...dead.folk]) S.dies(p);
    const shut = (S.s.sealed ?? []).find(q => S.home[q.i]);
    if (!shut) continue;
    met++;
    next.coin = 200;
    // only the sealed one stands empty
    const l = homes.filter(o => o.i !== next.home && (o.i === shut.i || S.houses.some(h => h.home === o.i)));
    S.moved(l, () => 'fire');
    for (let d = 61; d < 76; d++) {
      S.advance(d + 0.6);
      const doors = S.houses.map(h => h.home).filter(i => i !== null);
      assert.equal(new Set(doors).size, doors.length, 'two households behind one door');
    }
  }
  assert.ok(met >= 3);
});
test('a pot is emptied where somebody stands to empty it, mostly in the morning; from above only where there is an above', async () => {
  const { TOSS } = await import('../js/street/rules.js'),
    { TOSS: long } = await import('base/uses.js');
  assert.equal(TOSS, long);
  const S = new Street(set({ homes: homes.map(o => ({ ...o, up: o.i % 3 > 0 })) }), {
    seed: 4,
    day: 0,
    past: 0,
  });
  let early = 0,
    late = 0,
    high = 0;
  for (let d = 1; d < 80; d++) {
    S.advance(d + 0.001);
    for (const id in S.s.way)
      for (const w of S.s.way[id]) {
        if (!w[5]?.toss) continue;
        w[1] < 0.46 ? early++ : late++;
        assert.ok(!S.pits(S.of(S.s.people[id])), 'whoever has a pit does not throw');
        if (w[5].toss !== 'window') continue;
        high++;
        assert.ok(S.home[S.of(S.s.people[id]).home].up);
      }
  }
  assert.ok(high > 80 && early > 2 * late && late > 20, `${early} early, ${late} late, ${high} from above`);
});
test('pits are emptied by night for a penny, and run over where nobody comes', () => {
  const S = street(2);
  let trips = 0;
  for (let d = 1; d < 200; d++) {
    S.advance(d + 0.12);
    trips += S.s.log.filter(e => e.kind === 'emptied' && Math.floor(e.day) === S.s.d).length;
    for (const h of S.houses) assert.ok(!(h.pit > 45.01) && h.coin > -1e6);
  }
  assert.ok(trips > 20, `${trips} pits emptied`);
});
test('nobody stands in a wall beside the street, and stalls leave the doors free', () => {
  const S = street(3);
  for (const [x, z] of S.spots())
    for (const o of homes) assert.ok(Math.hypot(o.x - x, o.z - z) > 1.5, 'a stall before a door');
  for (let d = 1; d < 40; d++) {
    S.advance(d + 0.001);
    for (const id in S.s.way)
      for (const [, , x, z, act] of S.s.way[id]) {
        const [q, s] = along.near(x, z);
        if (s > 1 && s < along.long - 1 && q < 9)
          assert.ok(q < 5.6, `${act} ${q.toFixed(1)} m from the middle`);
      }
  }
});
test('what somebody leaves without an heir is sealed, then a relation has it or the ruler, and the shop opens again', () => {
  const ends = new Set();
  for (let seed = 1; seed < 9; seed++) {
    let bank = 0;
    const S = street(seed, { purse: { take: n => ((bank -= n), n), put: n => void (bank += n) } }),
      all = () => sum(S.houses.map(h => h.coin)) + sum((S.s.sealed ?? []).map(q => q.coin)) + bank;
    S.advance(60);
    const h = S.houses.find(h => h.home !== null && h.trade !== 'baker' && !S.learn.of(h).length),
      i = h.home,
      had = all();
    for (const p of [...h.folk].sort((a, b) => S.age(S.s.people[a]) - S.age(S.s.people[b]))) S.dies(p);
    assert.ok(Math.abs(all() - had) < 1e-6, 'no coin is made by dying');
    assert.ok(S.sealed(i) && !S.empty().some(o => o.i === i));
    S.advance(68);
    assert.ok(!S.sealed(i) && S.houses.some(h => h.home === i));
    ends.add(S.s.log.findLast(e => ['inherited', 'opened it again'].includes(e.kind) && e.place === i).kind);
  }
  assert.equal(ends.size, 2);
});

test('a house never stands without anybody in it: not when a master goes for good and only a learner is left', () => {
  let left = 0;
  for (const seed of [1, 2, 3, 4]) {
    const S = street(seed);
    for (let d = 1; d < 3 * YEAR; d++) {
      S.advance(d);
      // now and then the master of a house where somebody learns is banished, with everybody of the family
      const h = d % 9 === 0 && S.houses.find(h => S.learn.of(h).length && S.learn.family(h).length);
      if (h) {
        left++;
        for (const p of S.learn.family(h)) if (S.s.people[p.id]) S.goes(p.id, 'banished');
      }
      const bare = S.houses.filter(h => !h.folk.length);
      assert.equal(bare.length, 0, `seed ${seed}, day ${d}: ${bare.map(h => `${h.id} ${h.trade}`)}`);
      assert.ok(
        S.houses.every(h => h.folk.every(i => S.s.people[i]?.home === h.id)),
        `seed ${seed}, day ${d}`,
      );
    }
  }
  assert.ok(left > 20, `only ${left} went`);
});
test('whoever loses their house is not let a room that is sealed for somebody', () => {
  const S = street(4);
  S.advance(20);
  // every house is lived in but one, and that one waits for an heir
  for (const o of S.empty()) (S.s.sealed ??= []).push({ i: o.i, trade: 'labourer', coin: 9, stuff: 0, name: 'Ilek', until: S.s.d + 30 }); // prettier-ignore
  const shut = S.houses.find(h => h.home !== null && S.s.doors[h.home] !== h.id),
    room = shut.home,
    out = S.houses.find(h => h.home !== null && h !== shut && S.s.houses[S.s.doors[room]] !== h);
  shut.home = null;
  (S.s.sealed ??= []).push({
    i: room,
    trade: 'labourer',
    coin: 9,
    stuff: 0,
    name: 'Ilek',
    until: S.s.d + 30,
  });
  out.coin = 500;
  S.moved(homes.filter(o => o.i !== out.home), () => 'fire'); // prettier-ignore
  assert.equal(out.home, null);
  S.advance(75);
  const l = S.houses.map(h => h.home).filter(i => i !== null);
  assert.equal(new Set(l).size, l.length, 'two households behind one door');
});

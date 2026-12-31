// Small things that come to one person (base/happens.js), and how the traveller meets them (js/happens.js, js/beside.js, js/wolf.js), without a picture.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
globalThis.document ??= { getElementById: () => true }; // a page is never opened here
await import('hinterland/js/map.js');
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { KINDS, CREATURES } = await import('base/happens.js'),
  { whole, words } = await import('base/oddly.js'),
  { GOODS, add } = await import('base/everyday.js'),
  { net } = await import('hinterland/js/roads.js'),
  { told } = await import('hinterland/js/told.js'),
  { Happenings } = await import('hinterland/js/happens.js'),
  { residents } = await import('hinterland/js/residents.js'),
  { WORDS } = await import('hinterland/js/happenwords.js');

const set = net(),
  world = (seed, days = 20) => {
    const t = new Trade(set, new Ledger(), seed);
    t.advance(days);
    return t;
  },
  bad = s => /undefined|null|NaN|\[object|“”|[{}]/.test(s);

test('it comes to people of the land, of many kinds, seldom, and never twice the same to one', () => {
  const kinds = {},
    said = new Set();
  let deeds = 0,
    years = 0;
  for (const seed of [1, 2, 3]) {
    const t = world(seed, 1),
      seen = new Set();
    const name = id => t.node[id]?.name ?? t.set.sides[id]?.name ?? t.gang(id)?.name ?? 'somewhere';
    t.ledger.hears('test', e => {
      const own = e.node && t.happens.s.live.some(h => h.e === e.id || h.who === e.by);
      if (own) said.add(told(e, name, ''));
    });
    for (let d = 2; d <= 192; d++) {
      t.advance(d);
      for (const h of t.happens.s.live) {
        if (seen.has(h.id)) continue;
        seen.add(h.id);
        assert.ok(![...seen].includes(`${h.who} ${h.key ?? h.kind}`), `${h.kind} twice`);
        seen.add(`${h.who} ${h.key ?? h.kind}`);
        kinds[h.kind] = (kinds[h.kind] ?? 0) + 1;
        deeds++;
      }
    }
    years += 2;
    assert.equal(wrong(t.s.happens), null);
    assert.ok(t.happens.mine.live.length === 0, 'nothing comes to somebody who is not there');
  }
  assert.ok(Object.keys(kinds).length >= 10, JSON.stringify(kinds));
  assert.ok(deeds / years > 8 && deeds / years < 90, `${deeds / years} a year`);
  for (const s of said) if (typeof s === 'string') assert.ok(!bad(s), s);
});
test('every way of every kind can be gone, by somebody and by the traveller, and is put into words', () => {
  const gone = new Set();
  for (let seed = 1; seed <= 6; seed++) {
    const t = world(seed, 40),
      H = t.happens,
      name = id => t.node[id]?.name ?? t.set.sides[id]?.name ?? 'somewhere';
    residents({ st: { bag: {} }, village: {}, cities: [] }, t);
    t.ledger.hears('test', e => {
      const s = told(e, name, '');
      if (typeof s === 'string') assert.ok(!bad(s), `${e.kind}: ${s}`);
    });
    for (const [kind, K] of Object.entries(KINDS))
      for (const way of Object.keys(K.ways))
        for (const you of [false, true]) {
          const key = `${kind} ${way}${you ? ' you' : ''}`;
          if (gone.has(key)) continue;
          for (const n of set.nodes) {
            const p = H.people(n.id)[0];
            if (!p) continue;
            if (you) ((H.mine.had = {}), (H.mine.live = []));
            const h = you ? H.yours(n, kind) : H.comes(p, n, kind);
            if (!h) continue;
            if (!H.ways(h).includes(way)) {
              H.ends(h, 'test');
              continue;
            }
            H.choose(h, way);
            assert.ok(h.did === way || h.over, key);
            gone.add(key);
            break;
          }
        }
    t.advance(43);
  }
  const all = Object.entries(KINDS).flatMap(([k, K]) =>
      Object.keys(K.ways).flatMap(w => [`${k} ${w}`, `${k} ${w} you`]),
    ),
    never = all.filter(
      k => !gone.has(k) && k !== 'odd sneaks you' && !k.startsWith('fine') && !k.startsWith('charm'),
    );
  assert.deepEqual(never, []);
});
test('what one does is copied, and an animal by the door wakes the house', () => {
  const t = world(4, 30),
    H = t.happens;
  const n = set.nodes.find(n => H.people(n.id).filter(p => H.habit(p.id) === 'works').length > 1),
    [p, q] = H.people(n.id).filter(p => H.habit(p.id) === 'works');
  assert.equal(H.habit(p.id), 'works');
  for (let i = 0; i < 3; i++) t.note('helped themselves', n, { node: n.id, by: p.id, name: p.name });
  assert.equal(H.habit(p.id), 'takes');
  H.s.live = [];
  const h = H.begin(p, 'fond', { what: 'goose' });
  H.choose(h, 'keep');
  let woke = 0;
  for (let i = 0; i < 40; i++) woke += !!H.wakes(n.id, q, 'eggs');
  assert.ok(woke > 15 && woke < 40, String(woke));
  assert.match(H.called(p.id), /^Goose /);
});

// ------------------------------------------------------------------ the traveller
const game = (seed = 1, day = 40) => {
  const trade = world(seed, day),
    n = set.nodes.find(n => n.kind === 'town' && trade.happens.people(n.id).length > 3 && trade.happens.near(n).length > 1),
    g = {
      st: { x: n.x + 60, z: n.z, y: 0, seen: {}, hp: 1, bag: { coin: 20, food: 9, wood: 0 }, book: trade.ledger.s },
      day,
      date: () => g.day,
      said: [],
      hint: s => (assert.ok(!bad(s), s), g.said.push(s)),
      facing: () => 0,
      sample: () => 0,
      water: () => -9,
      busy: () => false,
      grove: { around: () => [], tops: () => [] },
      one: { play() {}, yaw: 0 },
      flight: {},
      deer: [],
      hits: [],
      crowd: { list: [], marks: () => g.deer.filter(m => !m.id?.fall), struck: (...a) => g.hits.push(a) },
      ledger: { made: () => [{ kind: 'cabin', by: 'you', done: 1, x: n.x + 60, z: n.z, yaw: 0 }], note: (...a) => trade.ledger.note(...a) },
      yard: { farm: { guests: [], shown: [], say() {} }, eaten: () => true },
      rovers: { guests: [], hunt: { brave: () => 0.015 } },
      crows: { birds: { flocks: [], flock: o => ({ ...o, birds: [{ x: 0, z: 0 }], home: o.home }), go() {} } },
      countryfolk: { mind: () => null, residents: { at: () => null, of: () => null } },
      cities: [],
      village: {},
      roads: { trade, world: { s: { people: {} } } },
    }; // prettier-ignore
  const seat = { x: n.x + 70, z: n.z, yaw: 0 },
    needs = {
      needs: trade.needs,
      sit: () => ({ ...seat }),
      beside: (at, r, a) => ({ x: at.x + r, z: at.z + a, yaw: at.yaw }),
      front: at => at,
      have: k => g.bag2?.[k] ?? 0,
      take() {},
    };
  g.errands = {
    kinds: { needs },
    talk: f => (g.page = f),
  };
  residents(g, trade);
  trade.needs.s.asks = [];
  g.h = new Happenings(g, { hint: g.hint, all: g.errands, talk: g.errands.talk });
  g.n = n;
  return g;
};
const says = p => {
  for (const s of [p.name, ...[].concat(p.text), ...p.replies.map(r => r[0])]) assert.ok(typeof s === 'string' && !bad(s), String(s));
}; // prettier-ignore

test('each kind that is met has words for what is seen, what one can do, and what comes of it', () => {
  let met = 0;
  const kinds = new Set();
  for (let seed = 1; seed <= 4; seed++) {
    const g = game(seed);
    for (const kind of Object.keys(KINDS)) {
      const ways = Object.keys(KINDS[kind].ways);
      for (const way of [ways[seed % ways.length]]) {
        g.h.H.mine.had = {};
        g.h.H.s.live = []; // nobody else in the same spot, nor anything from before
        g.h.H.mine.live = [];
        g.h.open = [];
        g.h.go(kind);
        const h = g.h.now;
        if (!h) continue;
        kinds.add(kind);
        for (const s of g.h.notes()) assert.ok(!bad(s), s);
        g.h.props(g.st).forEach(o => assert.ok(o.thing && Number.isFinite(o.x)));
        g.h.figures((w, p, o) => assert.ok(p.name && !bad(p.name) && Number.isFinite(o.x)));
        if (kind !== 'odd' && !WORDS[kind].met) continue;
        const at = h.seat ?? h.at;
        Object.assign(g.st, { x: at.x, z: at.z });
        g.h.step(0.05);
        const [hand] = g.h.hands(g.st);
        if (h.what === 'crow') continue;
        assert.ok(hand, `${kind}: nothing to do`);
        hand.act();
        const p = g.page();
        says(p);
        const i = g.h.H.ways(h).indexOf(way);
        if (i < 0) continue;
        const r = p.replies[i];
        assert.ok(r, `${kind} ${way}`);
        for (const s of [].concat(r[1]())) assert.ok(!bad(s), s);
        says(g.page());
        met++;
        for (const s of g.h.notes()) assert.ok(!bad(s), s);
        for (let d = 1; d < 6; d++) {
          g.day++;
          g.roads.trade.advance(g.day);
        }
      }
    }
  }
  assert.ok(met > 18 && kinds.size >= 10, `${met} ${[...kinds]}`);
});
test('people who do not know what to do ask whoever comes by, and do as they are told', () => {
  let n = 0;
  for (let seed = 1; seed <= 3; seed++) {
    const g = game(seed);
    for (const kind of Object.keys(KINDS)) {
      const { H } = g.h,
        p = H.people(g.n.id).find(p => H.comes(p, g.n, kind));
      if (!p) continue;
      const h = H.s.live.find(h => h.who === p.id && !h.over);
      H.s.live = [h];
      H.mine.last = g.day;
      H.trade.needs.s.asks = [];
      for (let i = 0; i < 4; i++) g.h.update(1);
      const [o] = g.h.people();
      assert.ok(o?.them, kind);
      assert.ok(g.h.stands(p.id));
      Object.assign(g.st, { x: o.at.x, z: o.at.z });
      g.h.hands(g.st)[0].act();
      says(g.page());
      g.page().replies[0][1]();
      assert.ok(h.did && h.told === 'you');
      n++;
    }
  }
  assert.ok(n >= 8, String(n));
});
const cub = () => {
  for (let seed = 1; ; seed++) {
    const g = game(seed);
    const { H } = g.h,
      h = H.begin(H.whose({ who: 'you', node: g.n.id }), 'fond', { what: 'wolf' }, g.n.id);
    h.at = { x: g.st.x, z: g.st.z };
    const random = Math.random;
    Math.random = () => 0.5; // one cub
    g.w = g.h.wolves.adopt(h);
    Math.random = random;
    return g;
  }
};
test('a cub grows, goes along, hunts once it is half grown, and no wild pack comes near a grown one', () => {
  const g = cub(),
    { wolves, beside } = g.h;
  assert.equal(wolves.list.length, 1);
  assert.equal(g.h.now, null); // it is not a small happening any more
  const b = wolves.body(g.w);
  assert.ok(b.size < 0.5);
  g.st.x += 30;
  for (let i = 0; i < 400; i++) g.h.step(0.05);
  assert.ok(Math.hypot(b.x - g.st.x, b.z - g.st.z) < 6, 'it goes along');
  const deer = {
    id: { kind: 'deer', x: g.st.x + 20, z: g.st.z, meat: 6 },
    x: g.st.x + 20,
    z: g.st.z,
    prey: true,
  };
  g.deer = [deer];
  g.day += 1;
  wolves.update(1);
  assert.equal(b.job, null, 'too small');
  assert.equal(g.rovers.hunt.brave({}), 0.015);
  g.day += CREATURES.wolf.grows;
  g.w.fed = g.day - 0.8;
  wolves.update(1);
  assert.equal(b.job.x, deer.x);
  assert.ok(g.rovers.hunt.brave({}) < 0);
  Object.assign(b, { x: deer.x - 1, z: deer.z });
  for (let i = 0; i < 4; i++) wolves.update(1);
  assert.ok(g.hits.length >= 2);
  Object.assign(deer.id, { fall: 1 });
  wolves.update(1);
  assert.equal(g.w.fed, g.day);
  assert.equal(deer.id.meat, 5);
  assert.ok(beside.get('wolf ' + g.w.id));
});
test('one that gets nothing goes, and one in a town is not taken for a dog for long', () => {
  let g = cub();
  for (let i = 0; i < 12 && g.h.wolves.list.length; i++) {
    g.day++;
    g.h.wolves.update(1);
  }
  assert.equal(g.h.wolves.list.length, 0);
  g = cub();
  const { trade } = g.roads,
    { side } = trade.s.nodes[g.n.id];
  g.day += CREATURES.wolf.grows + 1;
  g.w.fed = g.day;
  Object.assign(g.st, { x: g.n.x, z: g.n.z });
  Object.assign(g.h.wolves.body(g.w), { x: g.n.x, z: g.n.z });
  for (let i = 0; i < 12; i++) g.h.wolves.update(0.25);
  assert.ok(g.h.wolves.feared(g.n.id));
  assert.ok(!trade.s.wanted[side].you);
  for (let i = 0; i < 500; i++) g.h.wolves.update(0.25);
  assert.ok(trade.s.wanted[side].you.heat > 0.5);
  // left in the trees, nobody minds
  g.w.wait = { x: g.n.x + 500, z: g.n.z, since: g.day };
  assert.ok(!g.h.wolves.feared(g.n.id));
});
test('two of them are a pack in some years, and never more than eight', () => {
  const g = cub(),
    { wolves } = g.h;
  wolves.adopt(null, {});
  for (const [i, w] of wolves.list.entries()) w.sex = i;
  for (let i = 0; i < 480; i++) {
    g.day++;
    for (const w of wolves.list) w.fed = g.day;
    g.st.x = g.n.x + 5000;
    wolves.update(1);
  }
  assert.ok(wolves.list.length > 2 && wolves.list.length <= 8, String(wolves.list.length));
});

// ------------------------------------------------------------------ what nobody has thought of (base/oddly.js)
test('whatever is added to the world turns up in what happens to people, with everything one can do about it', () => {
  GOODS.medlar ?? add('medlar', { one: 'a medlar', many: 'medlars', coin: 2, use: 0.03, food: true });
  const met = new Set();
  for (let seed = 1; seed <= 6 && met.size < 4; seed++) {
    const H = world(seed, 20).happens;
    for (const n of set.nodes)
      for (const p of H.people(n.id))
        for (let i = 0; i < 6; i++) {
          const o = KINDS.odd.fits(H, p, n);
          if (o?.m.k !== 'medlar') continue;
          met.add(o.turn);
          const h = { id: i, ...o };
          assert.match(whole(h, p.name), /medlar/);
          assert.ok(!bad(JSON.stringify(words(h).asks)));
        }
  }
  assert.ok(met.size >= 3, [...met].join());
});
test('one thing leads to another: it goes from hand to hand, and each deed knows the last', () => {
  let went = 0,
    kinds = new Set();
  for (const seed of [1, 2, 3]) {
    const t = world(seed, 1),
      all = new Map();
    t.ledger.hears('test', e => {
      if (e.kind !== 'odd') return;
      all.set(e.id, e);
      kinds.add(`${e.turn} ${e.one}`);
      assert.ok(!bad(whole(e, e.name)), whole(e, e.name));
      if (e.why?.some(id => all.has(id) && all.get(id).by !== e.by)) went++;
    });
    t.advance(192);
  }
  assert.ok(went >= 5, `${went} went on to somebody else`);
  assert.ok(kinds.size > 40, `${kinds.size} different`);
});
test('a bet is won by doing it, and only then', () => {
  for (const does of [true, false]) {
    const g = game(3),
      { H } = g.h,
      q = H.people(g.n.id)[0],
      to = set.nodes.find(n => n.id !== g.n.id && n.kind !== 'farm');
    q.coin = 9;
    const you = H.whose({ who: 'you', node: g.n.id }),
      h = H.begin(you, 'odd', { turn: 'wager', m: { k: to.id, one: to.name, is: 'place' }, so: 'walk there', need: { to: to.id }, days: 6, n: 5, q: q.id, other: q.name }, g.n.id),
      had = you.coin; // prettier-ignore
    h.seat = { x: g.st.x, z: g.st.z, yaw: 0 };
    H.choose(h, 'tries');
    g.h.update(1);
    assert.ok(!h.over, 'not yet');
    if (does) {
      Object.assign(g.st, { x: to.x, z: to.z });
      g.h.update(1);
      assert.ok(h.there && !h.over);
      Object.assign(g.st, { x: h.seat.x, z: h.seat.z });
      g.h.update(1);
      assert.equal(h.how, 'won');
      assert.equal(you.coin, had + 5);
    } else {
      g.day += 8;
      g.roads.trade.advance(g.day);
      assert.equal(h.how, 'lost');
    }
  }
});

// The meetings on the road that nobody has written (base/waymade.js): put together from what has happened, in the land and as the traveller has them.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { set, world, bad, game } = await import('./somebody.mjs'),
  { PARTS, WORDS } = await import('base/waymade.js'),
  { THINGS } = await import('base/happens.js'),
  { told } = await import('hinterland/js/told.js');

const named = t => id => t.node[id]?.name ?? t.set.sides[id]?.name ?? 'somewhere',
  fine = l => {
    for (const s of [].concat(l)) assert.ok(typeof s === 'string' && s && !bad(s), String(s));
  },
  // one of them comes to the traveller, before a place with people in it
  comes = (g, n) => {
    const { H } = g.h;
    Object.assign(g.st, { x: n.x + 300, z: n.z });
    Object.assign(g.st.bag, { coin: 40, food: 9 });
    H.mine.live = [];
    return H.yours(n, 'made');
  },
  towns = t => t.set.nodes.filter(n => t.happens.people(n.id).length > 2),
  // the first of them for which that is so
  meets = fits => {
    for (let seed = 1; seed <= 12; seed++) {
      const g = game(seed, 50);
      for (const n of towns(g.roads.trade))
        for (let i = 0; i < 6; i++) {
          const h = comes(g, n);
          if (!h) break;
          if (fits(h, g.h.H)) return { g, h, n, t: g.roads.trade, H: g.h.H };
        }
    }
    return assert.fail('no world has one');
  };

test('each comes of a deed that is in the book, never of the same one twice, and every answer has words and makes no coin', () => {
  const seen = new Set(),
    shapes = new Set();
  let all = 0;
  for (const [seed, day] of [
    [1, 60],
    [2, 150],
    [3, 90],
    [4, 200],
  ]) {
    const g = game(seed, day),
      t = g.roads.trade,
      { H } = g.h,
      had = new Set(),
      coins = () => Math.round(100 * (t.purses.all + g.st.bag.coin));
    for (let round = 0; round < 6; round++) {
      for (const n of towns(t)) {
        const h = comes(g, n);
        if (!h) continue;
        all++;
        const e = t.ledger.get(h.from),
          w = () => g.e.words(h);
        assert.ok(e && !had.has(e.id), 'something has happened, and it is another thing each time');
        had.add(e.id);
        assert.ok(!h.item || THINGS[h.item], h.item);
        [h.role, h.want, h.hides, e.kind].forEach(k => k && seen.add(k));
        shapes.add(`${h.role} ${h.want} ${h.hides ?? ''}`);
        fine([h.other, WORDS.calls(w()), WORDS.hail(w()), ...WORDS.met(w()), ...WORDS.asks(w())]);
        if (H.ways(h).includes('ask') && round % 3) {
          H.choose(h, 'ask');
          fine(WORDS.ways.ask.says(w()));
          fine(WORDS.met(w()));
        }
        const ways = H.ways(h).filter(k => k !== 'ask');
        for (const k of ways)
          fine([WORDS.ways[k].do(w()), WORDS.ways[k].tell(w()), ...WORDS.ways[k].says(w())]);
        const k = ways[all % ways.length],
          was = coins();
        H.choose(h, k);
        seen.add(k);
        if (h.left === 'carries') {
          fine([WORDS.note(w()), ...WORDS.there(w()), ...[WORDS.load(w()) ?? 'nothing']]);
          H.own = true;
          PARTS.MADE.there(H, h, H.whose(h));
          H.own = false;
        }
        assert.ok(h.over, `${k} is an end of it`);
        assert.equal(coins(), was, `${h.role} ${h.want} ${k}`);
        fine([told(t.ledger.get(h.e), named(t), ''), WORDS.bye(w())]);
      }
      t.advance((g.day += 4));
    }
  }
  assert.ok(all > 100, `${all} came`);
  assert.ok(shapes.size > 45, `${shapes.size} sorts of them`);
  const never = ['ROLES', 'WANTS', 'SECRETS'].flatMap(k => Object.keys(PARTS[k])).filter(k => !seen.has(k)); // prettier-ignore
  assert.ok(never.length < 4, `never seen: ${never}`);
});
test('whoever was given something is met again, and so is a place that waited in vain', () => {
  const a = meets((h, H) => h.want === 'bread' && h.q && !h.hides && H.ways(h).includes('bread'));
  a.H.choose(a.h, 'bread');
  const back = (o, tag) => {
    o.g.day += 3;
    for (let i = 0; i < 400; i++) {
      // whatever else has happened in the land has been told them already
      const h = comes(o.g, o.n);
      if (h?.role === 'back' && h.other === tag) return h;
      if (!h) o.t.advance((o.g.day += 1));
    }
    return null;
  };
  const h = back(a, a.h.other);
  assert.ok(h && ['give', 'ear'].includes(h.want), 'they are glad to see one');
  const b = meets(h => h.want === 'word' && h.q && h.role !== 'back');
  b.H.choose(b.h, 'carry');
  assert.equal(b.h.left, 'carries');
  const live = [b.h];
  for (let i = 0; i < 12; i++) {
    b.H.mine.live = live;
    b.t.advance((b.g.day += 1));
  }
  assert.equal(b.h.how, 'kept');
  const k = back(b, b.h.other);
  assert.equal(k?.want, 'why');
  assert.match(WORDS.met(b.g.e.words(k)).join(' '), /You were to go to/);
});
test('a story that belongs to somebody else can be seen through, and bread for it ends with a band', () => {
  const o = meets(h => h.hides === 'lies' && h.want === 'bread');
  assert.ok(!o.H.ways(o.h).includes('face'), 'not before one has asked');
  o.H.choose(o.h, 'ask');
  assert.ok(o.H.ways(o.h).includes('face'));
  const G = o.t.gang(o.h.gang),
    was = G.hoard?.food ?? 0;
  o.H.choose(o.h, 'bread');
  assert.equal(G.hoard.food, was + 2);
});
test('they come to the people of the land too, and the traveller’s own take nothing from its chance', () => {
  // about one in five is made up of what has happened; counted over four worlds, since in some there is hardly one
  let all = 0,
    many = 0;
  for (const seed of [1, 2, 3, 4]) {
    const t = world(seed, 120),
      n = t.ledger.deeds({ kind: 'on the road' }, 900),
      made = n.filter(e => e.what === 'made');
    all += n.length;
    many += made.length;
    for (const e of made) fine(told(e, named(t), ''));
  }
  assert.ok(many > 4, `${many} of ${all}`);
  const g = game(3, 60),
    rest = () => JSON.stringify({ ...g.roads.trade.s, happens: null }),
    was = rest();
  for (const n of towns(g.roads.trade).slice(0, 8)) comes(g, n);
  assert.equal(rest(), was);
  assert.ok(set.nodes.length);
});
test('on the road they walk up, are spoken to, and what one said that one would do is done by going there', () => {
  const o = meets(h => h.want === 'word' && h.role !== 'back' && !h.hides),
    { g, h, H, t } = o;
  h.at = { x: g.st.x + 20, z: g.st.z, yaw: 0 };
  g.e.step(0.1);
  g.e.update(1);
  for (let i = 0; i < 400; i++) g.e.step(0.1);
  assert.ok(h.called);
  g.e.figures((w, p) => fine(g.e.says({ p })));
  if (h.stance === 'waits') Object.assign(g.st, { x: h.at.x - 1 });
  g.e.hands(g.st)[0].act();
  const i = H.ways(h).indexOf('carry');
  g.page().replies[i][1]();
  assert.equal(h.left, 'carries');
  fine(g.e.notes());
  const to = t.node[h.to];
  Object.assign(g.st, { x: to.x, z: to.z });
  g.e.update(1);
  assert.equal(h.how, 'carry');
  assert.equal(g.page().name, h.kin);
});

// What happened on the open road belongs to no place, and the lands themselves (countryfolk.js) cannot be asked about none.
test('whoever it happened to comes, also where it happened at no place at all', () => {
  const H = {
    people: id => (assert.equal(typeof id, 'string'), []),
  };
  const f = { s: 'Alda', at: null, tags: 'robbed by alive' };
  for (const [k, R] of Object.entries(PARTS.ROLES))
    if (k === 'self') assert.equal(R.who(H, { id: 'you' }, { id: 'here' }, f).home, 'here');
    else if (['own', 'place', 'has', 'like', 'owes'].includes(k)) assert.ok(!R.k(f), k);
});

test('an answer counts as used only when it has been given, so none is heard again while others have not been', () => {
  const g = meets(() => true),
    { H } = g,
    heard = new Map();
  let n = 0;
  for (let i = 0; i < 400 && n < 40; i++) {
    const h = comes(g.g, g.n);
    if (!h) {
      g.t.advance((g.g.day += 3));
      continue;
    }
    if (!H.ways(h).includes('sit')) {
      H.choose(h, 'pass');
      continue;
    }
    H.choose(h, 'sit');
    n++;
    const [slot, v] = Object.entries(h.v).find(([k]) => k.startsWith('says sit')),
      list = PARTS.SAYS.sit[slot.split(' ')[2]] ?? PARTS.SAYS.sit.says,
      l = heard.get(slot) ?? heard.set(slot, []).get(slot);
    // within one round through the sentences none is said twice
    assert.ok(!l.slice(l.length - (l.length % list.length)).includes(v), `${slot}: ${l}, ${v}`);
    l.push(v);
  }
  assert.ok(n > 8, `${n} sat down with`);
});

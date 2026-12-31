// The power of those who command nobody (base/softly.js): who is loved for the bread they give, who is talked round and through whom, and what the streets do.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copy } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { sexOf } = await import('base/clothes.js'),
  { YEAR } = await import('base/world.js'),
  { POSTS } = await import('base/court.js'),
  { told } = await import('hinterland/js/told.js'),
  { net } = await import('hinterland/js/roads.js');
const set = net(),
  KINDS = ['feeds the poor', 'fed the poor', 'no more bread', 'has a word', 'talked round', 'would not hear of it', 'said too much', 'sent from court', 'it was settled', 'riot', 'gave them bread', 'would not strike', 'put down'], // prettier-ignore
  begun = (seed, days = 0) => {
    const l = new Ledger(),
      t = new Trade(set, l, seed);
    t.advance(days);
    return { t, l, c: t.court(t.sides[0]) };
  },
  // somebody grown without a post, who does not rule
  free = c => c.folk.filter(p => p !== c.lord && p !== c.ruler && !c.post(p) && c.age(p) >= 18);

test('whoever feeds the poor is loved for it, and it costs their house what it costs', () => {
  const { t, c } = begun(3, 20),
    p = free(c).sort((a, b) => c.house(b).coin - c.house(a).coin)[0],
    h = c.house(p);
  h.coin = 80;
  p.dear = 0.1;
  p.alms = { since: t.day, n: 1 };
  const other = free(c).find(q => q.house !== p.house && !q.alms),
    was = other.dear ?? 0;
  t.advance(t.day + 60);
  assert.ok(c.dear.of(p) > 0.25, `${c.dear.of(p)}`);
  assert.ok((other.dear ?? 0) < was + 0.2);
  // and when there is nothing left, it ends
  h.coin = 1;
  c.soft.dawn();
  assert.equal(p.alms, undefined);
});
test('a wish goes from one to another by people who know each other, and comes out where it began', () => {
  let seen = 0,
    far = 0;
  for (let seed = 1; seed < 14 && (seen < 5 || far < 2); seed++) {
    const { t, l } = begun(seed, 30),
      note = l.note.bind(l);
    l.note = (k, ...r) => {
      const e = note(k, ...r);
      if (k === 'talked round') {
        seen++;
        far = Math.max(far, e.through.length);
        // the people themselves: two of them may have the same name
        const at = t.court(e.to),
          ids = at.soft.chain().map(p => p.id);
        assert.equal(new Set(ids).size, ids.length, 'nobody twice');
        assert.ok(!ids.includes(at.lord.id), 'nobody talks themselves round');
      }
      return e;
    };
    t.advance(6 * YEAR);
  }
  assert.ok(seen >= 5 && far > 1, `${seen}, ${far}`);
});
test('whoever is married to somebody with a post is heard there better than a stranger', () => {
  const { c } = begun(5, 100),
    { soft } = c;
  for (const p of c.folk) delete p.sees;
  const j = c.folk.find(p => c.who(p.mate) && c.age(p) > 18),
    m = c.who(j.mate),
    x = c.folk.find(p => p.house !== j.house && p.house !== m.house && !p.mate);
  assert.ok(soft.word(m, j) > 0.05);
  if (x) assert.ok(soft.word(m, j) > soft.word(x, j));
});
test('the city gives bread out of its own store, once, and people come when it stops', () => {
  const { t, c } = begun(2, 40),
    a = begun(2, 40).c,
    { N } = c,
    p = free(c)[0];
  N.stock.food = a.N.stock.food = 300;
  p.dear = 0.8;
  c.soft.gives(p.id, p.name);
  c.soft.s.dole.since = t.day - 90;
  c.soft.s.dole.n = 2;
  assert.equal(c.soft.given, 2);
  c.soft.stops('order');
  assert.equal(c.soft.given, 0);
  const R = c.c.riot;
  assert.ok(R && R.over === 'bread' && R.name === p.name && R.heat > 0.3, JSON.stringify(R));
  assert.ok(c.S.uproar >= 0.6 * R.heat);
  // it does not go on for ever, whatever anybody does
  for (let i = 0; i < 12; i++) c.soft.dawn();
  assert.equal(c.c.riot, null);
});
test('a crowd can be given bread, talked to or struck, and each has its price', () => {
  const crowd = seed => {
    const o = begun(seed, 30);
    o.c.N.stock.food = 200;
    o.c.soft.unrest({ over: 'bread', name: 'somebody', heat: 0.6 });
    return o;
  };
  let o = crowd(1);
  assert.equal(o.c.soft.calms('bread'), 'bread');
  assert.ok(o.c.soft.s.dole && o.c.c.riot.heat < 0.2);
  const ends = new Set();
  for (let s = 1; s < 9; s++) {
    o = crowd(s);
    const { trust } = o.c.c,
      { folk } = o.c.N,
      w = o.c.soft.calms('guard');
    ends.add(w);
    if (w === 'dead') assert.ok(o.c.c.trust < trust - 0.1 && o.c.N.folk < folk);
    else assert.ok(w === 'refused' && o.c.N.folk === folk);
  }
  assert.ok(ends.has('dead'));
  for (let s = 1; s < 9; s++) {
    o = crowd(s);
    ends.add(o.c.soft.calms('words'));
  }
  assert.ok(ends.has('words') && ends.has('jeered'));
});
test('a ruler can be talked out of the seat at other people’s tables, or whoever began it is given away', () => {
  const ends = {};
  for (let seed = 1; seed < 26; seed++) {
    const { t, l, c } = begun(seed, 20),
      p = free(c).find(q => q.house !== c.lord.house);
    for (const h of c.houses) if (h.id !== c.lord.house) h.mood = -0.8;
    c.soft.begins(p, 'another');
    const was = c.ruler.name;
    for (let d = 0; d < 90 && c.soft.s.plea; d++) t.advance(t.day + 1);
    const e = ['it was settled', 'said too much'].map(k => l.deeds({ kind: k }, 1)[0]).find(Boolean);
    if (!e) continue;
    ends[e.kind] = (ends[e.kind] ?? 0) + 1;
    if (e.kind === 'it was settled') assert.notEqual(c.ruler?.name, was);
  }
  assert.ok(ends['it was settled'] > 0 && ends['said too much'] > 0, JSON.stringify(ends));
});
test('whoever plays the ruler is asked, and nothing is decided for them', () => {
  let asked = 0;
  for (let seed = 1; seed < 25 && asked < 2; seed++) {
    const { t, c } = begun(seed, 10);
    t.enthrone(c.side, { name: 'Me', bold: 0.5, just: 0.5, greed: 0.45 });
    for (let d = 0; d < 80; d++) {
      t.advance(t.day + 1);
      const P = c.soft.s.plea;
      assert.ok(!c.soft.s.dole && !c.soft.s.eased);
      if (P?.pressed > 0.25 && P.what === 'bread') {
        asked++;
        assert.ok(c.soft.yields());
        assert.ok(c.soft.s.dole && c.soft.s.plea === null);
        break;
      }
    }
  }
  assert.ok(asked > 1, `${asked}`);
});
test('over many years: some are loved, most courts are quiet, and the custom about posts is not the same everywhere', () => {
  const n = {},
    open = [],
    dear = [];
  let women = 0,
    posts = 0;
  for (const seed of [31, 32, 33, 34]) {
    const { t, l } = begun(seed),
      note = l.note.bind(l);
    l.note = (k, ...r) => {
      const e = note(k, ...r);
      n[k] = (n[k] ?? 0) + 1;
      if (KINDS.includes(k)) {
        const s = told(e, id => String(id));
        assert.ok(!/undefined|null|NaN/.test(s), s);
        assert.ok(!s.toLowerCase().startsWith(k + '.'), k);
      }
      return e;
    };
    t.advance(5 * YEAR);
    for (const id of t.sides) {
      const c = t.court(id);
      open.push(c.soft.s.open);
      dear.push(...c.folk.filter(p => p !== c.ruler).map(p => p.dear ?? 0));
      for (const k in POSTS) if (c.holder(k)) (posts++, (women += sexOf(c.holder(k)) === 1 ? 1 : 0)); // prettier-ignore
    }
  }
  assert.ok(n['feeds the poor'] > 5 && n['talked round'] > 4, JSON.stringify(n));
  assert.ok((n.riot ?? 0) < 60, `${n.riot} riots in 40 years of two cities`);
  assert.ok(Math.max(...open) - Math.min(...open) > 0.15);
  dear.sort((a, b) => a - b);
  assert.ok(dear[dear.length >> 1] < 0.35 && dear.at(-1) > 0.45);
  assert.ok(women > 0 && women < posts * 0.65);
});
test('it is all plain data, and goes on the same after it was saved', () => {
  const { t, l } = begun(7, 200),
    b = new Trade(set, new Ledger(copy(l.s)), 0, copy(t.s));
  t.advance(260);
  b.advance(260);
  for (const id of t.sides) assert.deepEqual(copy(b.court(id).c.soft), copy(t.court(id).c.soft));
});

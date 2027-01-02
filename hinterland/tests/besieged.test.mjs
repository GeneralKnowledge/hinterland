// Armies before the walls of a city (base/sieges.js), and how many it takes to get in (tools/storms.mjs), which is what the wars that nobody watches are reckoned with.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { storm } from '../tools/storms.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { roles } = await import('base/roles.js'),
  { COST } = await import('base/sieges.js'),
  { net } = await import('../js/roads.js'),
  { told } = await import('../js/told.js');
const copy = o => JSON.parse(JSON.stringify(o)),
  set = net(),
  KINDS = ['laid siege', 'joined the siege', 'built for the siege', 'came out at them', 'opened to them', 'siege given up', 'stormed the city']; // prettier-ignore
const finite = (o, at = 's') => {
  if (typeof o === 'number') assert.ok(Number.isFinite(o), at);
  else if (o && typeof o === 'object') for (const k in o) finite(o[k], `${at}.${k}`);
};
// One war after another, each in a world of its own, until there have been enough sieges to say something about them.
const wars = [];
for (let seed = 1; seed < 40 && wars.reduce((n, w) => n + w.lain.length, 0) < 10; seed++) {
  const all = [],
    lain = [],
    t = new Trade(set, new Ledger(), seed);
  t.ledger.hears('test', e => all.push(e));
  t.advance(3);
  t.declare(t.sides[0], t.sides[1]);
  const w = { seed, t, all, lain, kept: null };
  for (let d = t.day; t.day < d + 90 && t.s.war;) {
    t.advance(t.day + 0.5);
    for (const p of t.s.parties.filter(p => p.works)) {
      const N = t.s.nodes[p.works.at];
      // whoever lies there is known to the city, and the other way round
      assert.equal(N.besieged, p.id);
      assert.notEqual(N.side, p.side);
      assert.ok(p.works.gate >= 0 && p.works.gate <= 1);
      for (const k in p.works.built) assert.ok(k in COST, k);
      if (!lain.includes(p.works.at + p.id)) lain.push(p.works.at + p.id);
      w.kept ??= { day: t.day, s: copy(t.s), l: copy(t.ledger.s) };
    }
    for (const id in t.s.nodes) {
      const b = t.s.nodes[id].besieged;
      if (b !== undefined) assert.ok(t.party(b)?.works?.at === id, `${id} is shut in by nobody`);
    }
  }
  finite(t.s);
  wars.push(w);
}
const all = wars.flatMap(w => w.all.map(e => ({ e, w }))).filter(({ e }) => KINDS.includes(e.kind));

test('in a war an army lies down before a city, builds, and it ends in more than one way', () => {
  const n = k => all.filter(({ e }) => e.kind === k).length;
  assert.ok(n('laid siege') > 5, `${n('laid siege')} in ${wars.length} wars`);
  assert.ok(new Set(all.filter(({ e }) => e.kind === 'built for the siege').map(({ e }) => e.what)).size > 1);
  assert.ok(n('stormed the city'), 'nobody ever goes at the wall');
  assert.ok(n('stormed the city') < n('laid siege') * 1.5, 'and not every day');
  assert.ok(n('opened to them') + n('siege given up') + n('came out at them'), 'always the same way');
});
test('all of it can be told, names what was before it, and says who was what', () => {
  for (const { e, w } of all) {
    const s = told(e, id => w.t.node[id]?.name ?? w.t.set.sides[id]?.name ?? 'somebody');
    assert.ok(s && !/undefined|null|NaN|\[object/.test(s), `${e.kind}: ${s}`);
    for (const id of e.why ?? []) assert.ok(id < e.id, e.kind);
    assert.ok(Object.keys(roles(e)).length, e.kind);
  }
});
test('no cart of theirs gets in while somebody lies there, and what was on it is eaten outside', () => {
  const { t } = wars[0],
    n = set.nodes.find(n => n.kind === 'city'),
    N = { ...t.s.nodes[n.id] },
    army = { id: -7, side: t.sides.find(s => s !== N.side), works: { at: n.id }, load: {} },
    party = t.party,
    cart = side => ({ id: -8, side, load: { food: 12 } });
  t.party = id => (id === -7 ? army : party.call(t, id));
  t.s.nodes[n.id].besieged = -7;
  const c = cart(N.side);
  assert.equal(t.sieges.lets(c, n.id), false);
  assert.equal(c.load.food, 0);
  assert.equal(army.load.food, 12);
  assert.equal(t.sieges.lets(cart(army.side), n.id), true);
  delete t.s.nodes[n.id].besieged;
  assert.equal(t.sieges.lets(cart(N.side), n.id), true);
  t.party = party;
});
test('a world with a siege in it is saved, opened, and goes on just as it would have', () => {
  const { kept, seed } = wars.find(w => w.kept),
    l = [0, 1].map(() => new Trade(set, new Ledger(copy(kept.l)), seed, copy(kept.s)));
  l[0].advance(kept.day + 8);
  // and once more saved on the way
  l[1].advance(kept.day + 3);
  const b = new Trade(set, new Ledger(copy(l[1].ledger.s)), seed, copy(l[1].s));
  b.advance(kept.day + 8);
  assert.deepEqual(copy(b.s), copy(l[0].s));
});
test('more ladders, a ram, a broken gate: each makes it easier to get in, and nothing makes it easy', () => {
  const { sieges } = wars[0].t,
    l = [{ ladder: 1 }, { ladder: 3 }, { ladder: 3, ram: 1 }].map(built => sieges.wall({ built, gate: 1 }));
  l.push(sieges.wall({ built: { ladder: 3, ram: 1 }, gate: 0 }));
  for (let i = 1; i < l.length; i++) assert.ok(l[i] < l[i - 1], l.join());
  assert.ok(l.at(-1) > 1);
});
// It is not asked who wins with one number of people, but that what is reckoned with lies between far too few and far too many.
test('where real people storm a gate it takes about as many as is reckoned with', () => {
  const { sieges } = wars[0].t,
    built = { ladder: 3, ram: 1 },
    need = sieges.wall({ built, gate: 1 }),
    them = 14,
    won = k =>
      [1, 2, 3, 4, 5].filter(i => storm(i, Math.round(them * need * k), them, built).won === 0).length,
    [few, many] = [won(0.6), won(1.6)];
  assert.ok(few <= 2, `${few} of 5 with far too few`);
  assert.ok(many >= 3, `${many} of 5 with more than enough`);
});

// Carts, gangs, cities and wars over the whole map (base/trade.js), with nobody watching.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong, copy } from './hooks.mjs';
const { Trade, TIERS } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { YEAR } = await import('base/world.js'),
  { net } = await import('hinterland/js/roads.js');

const set = net(),
  begun = (seed, days = 0) => {
    const t = new Trade(set, new Ledger(), seed);
    t.advance(days);
    return t;
  },
  all = t => JSON.stringify([t.s, t.ledger.s]),
  again = t => new Trade(set, new Ledger(copy(t.ledger.s)), 0, copy(t.s));

test('the same seed goes the same way, in one go or a little at a time', () => {
  const a = begun(4, 150),
    b = begun(4);
  for (let d = 0; d <= 150; d += 0.37) b.advance(d);
  b.advance(150);
  assert.equal(all(a), all(b));
  assert.notEqual(all(a), all(begun(5, 150)));
});
test('what was saved goes on as if it had not been, whatever was going on', () => {
  for (const seed of [1, 2, 3])
    for (let d = 20.4; d < 200; d += 23.71) {
      const a = begun(seed, d),
        b = again(a);
      a.advance(d + 12);
      b.advance(d + 12);
      assert.equal(all(a), all(b), `world ${seed}, saved on day ${d}`);
    }
});
test('six years in three worlds, and every number is still one', () => {
  for (const seed of [1, 2, 3]) {
    const t = begun(seed, 6 * YEAR);
    assert.equal(wrong(t.s), null);
    const { lives, annals, ...rest } = t.s;
    assert.ok(JSON.stringify(annals).length < 40e3); // between 14 and 28 of it in three worlds: it never forgets (base/annals.js), so it has a limit of its own
    assert.ok(JSON.stringify(lives).length < 385e3); // between 276 and 336 of it in three worlds, 360 where there are sworn brothers and those bound to them, who are all somebody from somewhere (base/sworn.js, serfs.js), up to 60 of that since Saltwick's people are remembered like all others (base/ports.js) and news of the sea goes inland; a save is packed to a quarter of this (base/squeeze.js); since more people live in the wild, alone and in bands (base/hermits.js): what happened to whom, base/memory.js: about 35 of it in the wild, 45 at the inns (base/snowed.js), up to 35 before the gates
    assert.ok(JSON.stringify(rest).length < 380e3); // between 312 and 355 of it in three worlds, as the years go (the same three had 321 to 335 before there were breeds, which are 2 of it): what those who collect small creatures have at home is 19 to 31 of it (base/collectors.js), the harbour has 27 of it; small happenings and meetings on the road have 13 of it (base/happens.js, encounters.js), the horses and their riders (horses.js) have 16 of it, what the bands have settled has 10 of it, what is told where (base/tales.js) has 4 of it, who lies ill where and what is noticed has 9 of it, messenger birds have 5 of it, the households before the gates and those on the road have 15 of it, needs.js has 25 of it, the taverns and their guests 10, the four inns 26, bands.js 7
    for (const S of Object.values(t.s.sides))
      assert.ok(S.men >= 0 && S.men <= 220 && S.arms >= 0, `${S.men} men, ${S.arms} arms`);
    for (const N of Object.values(t.s.nodes)) for (const k in N.stock) assert.ok(N.stock[k] > -0.001, k);
    assert.ok(t.s.tally.sold > t.s.tally.lost, 'most carts get there');
  }
});
test('making up a name for a mission changes nothing in the world', () => {
  const a = begun(8, 30),
    b = begun(8, 30);
  for (let i = 0; i < 9; i++) b.name('told');
  a.advance(90);
  b.advance(90);
  delete b.s.luck.told;
  assert.equal(all(a), all(b));
});

// Two companies of one's own choosing, somewhere in the open, and one of them beaten.
const SIDE = set.nodes.find(n => n.kind === 'city').side,
  seat = set.sides[SIDE].seat;
const town = side => set.nodes.find(n => n.kind === 'town' && n.side === side);
function beaten(t, lost, won) {
  const f = t.fight(won, lost);
  for (let i = 0; i < 200 && t.s.fights.includes(f); i++) t.round(f);
  assert.ok(!t.s.fights.includes(f), 'it is over');
}
const quiet = t => {
    t.s.gangs = [];
    t.s.parties = [];
    t.s.scenes = [];
    return t;
  },
  gang = (t, n, tier, load) => {
    const men = Array.from({ length: n }, (_, i) => ({ i: 9000 + i, n: 'X', tier, hp: TIERS[tier].hp })),
      home = set.lairs[0],
      g = {
        id: 'g99',
        name: 'the test',
        men,
        x: home[0],
        z: home[1],
        loot: 0,
        hoard: {},
        bold: 1,
        next: 1e9,
      },
      at = t.node[seat],
      p = {
        id: 999,
        kind: 'gang',
        side: 'gang',
        gang: g.id,
        men,
        load,
        x: at.x,
        z: at.z,
        px: at.x,
        pz: at.z,
        wait: 0,
        from: null,
      };
    t.s.gangs.push(g);
    t.s.parties.push(p);
    return p;
  };

test('soldiers who run are soldiers again when they get home', () => {
  const t = quiet(begun(1, 10)),
    S = t.s.sides[SIDE],
    p = t.fitOut(SIDE, 10, 3, 'patrol', t.node[seat], {
      to: town(SIDE).id,
    }),
    arms = S.arms;
  for (const m of p.men.slice(3)) m.hp = 0.01;
  beaten(t, p, gang(t, 30, 4, {}));
  if (p.men.length) {
    const men = S.men;
    assert.equal(p.kind, 'flight');
    t.advance(t.day + 0.1);
    assert.ok(!t.party(p.id), 'they are home');
    assert.equal(S.men, men + p.men.length);
    assert.ok(S.arms > arms);
  }
});
test('what guards win back from a gang gets to somebody', () => {
  const t = quiet(begun(1, 10)),
    G = gang(t, 1, 1, { wares: 20 }),
    p = t.fitOut(SIDE, 10, 4, 'patrol', t.node[seat], { to: town(SIDE).id });
  G.men[0].hp = 0.01;
  beaten(t, G, p);
  assert.equal(p.load.wares, 20);
  Object.assign(p, { homeward: true, legs: null, goal: [p.x, p.z], to: seat });
  const had = t.s.nodes[seat].stock.wares;
  t.advance(t.day + 0.02);
  assert.ok(!t.party(p.id));
  assert.ok(t.s.nodes[seat].stock.wares >= had + 20);
});
test('those who defend their own town do not become soldiers of the city', () => {
  const t = quiet(begun(1, 10)),
    other = t.sides.find(s => s !== SIDE),
    at = town(other),
    men = t.s.sides[other].men;
  t.s.war = { of: [SIDE, other], since: t.day };
  const p = t.fitOut(SIDE, 6, 1, 'host', t.node[seat], { to: at.id });
  p.men.forEach(m => (m.hp = 0.01));
  Object.assign(p, { x: at.x, z: at.z, legs: null, goal: [at.x, at.z] });
  t.advance(t.day + 0.1);
  assert.ok(!t.party(p.id) || p.homeward, 'the host is beaten');
  assert.ok(t.ledger.deeds({ kind: 'fight', by: other }, 1).length, 'by the people of the town');
  assert.equal(t.s.sides[other].men, men);
});
test('nobody walks up and down a shore for ever', () => {
  const t = begun(3),
    at = {};
  for (let d = 0; d < 300; d++) {
    t.advance(d);
    for (const p of t.s.parties) {
      if (p.kind !== 'walker' && p.kind !== 'patrol') continue;
      const a = (at[p.id] ??= { x: p.x, z: p.z, d });
      if (Math.hypot(p.x - a.x, p.z - a.z) > 40) at[p.id] = { x: p.x, z: p.z, d };
      else assert.ok(d - a.d < 9, `a ${p.kind} near ${Math.round(p.x)}, ${Math.round(p.z)}`);
    }
  }
});
test('a patrol that loses a man to whoever plays takes no driver with it, and a cart whose driver falls does', () => {
  const driven = (kind, o) => {
    const t = quiet(begun(5, 10)),
      N = t.s.nodes[seat],
      kin = [{ name: 'Kin', is: 'sister', bold: 1 }];
    N.trader = { name: 'Driver', kin, trips: 0, brave: 1, since: 0 };
    const p = t.fitOut(SIDE, 4, 3, kind, t.node[seat], o);
    if (kind === 'cart') p.men[0].n = 'Driver';
    t.hit(p, p.men[0], 99);
    if (kind === 'cart') p.robbed = true;
    t.settle(p, true);
    assert.equal(p.kind, 'flight');
    return [N.trader?.name, t.ledger.deeds({ kind: 'trader killed', since: 10 }, 9).length];
  };
  assert.deepEqual(driven('patrol', { goal: [0, 0] }), ['Driver', 0]);
  assert.deepEqual(driven('cart', { goal: [0, 0] }), [undefined, 1]);
});
test('a siege that ends after there is peace takes nothing', () => {
  for (const kind of ['city', 'town']) {
    const t = quiet(begun(5, 10)),
      other = t.sides.find(s => s !== SIDE),
      at = kind === 'city' ? t.node[set.sides[other].seat] : town(other);
    t.s.war = null;
    assert.ok(t.declare(SIDE, other));
    const host = t.fitOut(SIDE, 20, 3, 'host', at, { goal: [at.x, at.z] }),
      few = t.fitOut(other, 1, 1, 'patrol', at, { goal: [at.x, at.z] });
    host.siege = at.id;
    const f = t.fight(host, few);
    t.s.war = null; // the peace, while they are at it
    for (let i = 0; i < 200 && t.s.fights.includes(f); i++) t.round(f);
    assert.ok(!t.s.fights.includes(f));
    assert.equal(t.s.nodes[at.id].side, other);
    assert.equal(t.ledger.deeds({ kind: ['sacked', 'taken'], since: 10 }, 9).length, 0);
    assert.ok(host.homeward, 'they go home');
  }
});
test('hunters may beat a gang nobody is looking for any more', () => {
  let ran = 0;
  for (let k = 0; k < 40 && !ran; k++) {
    const t = quiet(begun(5, 10)),
      g = gang(t, 9, 1, {}),
      h = t.fitOut(SIDE, 9, 4, 'hunters', t.node[seat], { after: 'g99' });
    t.s.luck.fights = k * 7919;
    delete t.s.wanted[SIDE].g99;
    beaten(t, g, h);
    if (t.gang('g99') && t.party(h.id)) ran++;
  }
  assert.ok(ran > 0, 'some of a gang got away');
});
test('whoever fell is named, also when others lie there wounded', () => {
  let seen = 0;
  for (let k = 0; k < 40 && !seen; k++) {
    const t = quiet(begun(5, 10)),
      G = gang(t, 12, 2, {}),
      p = t.fitOut(SIDE, 6, 2, 'patrol', t.node[seat], { goal: [0, 0] }),
      men = [...p.men];
    let e;
    t.s.luck.fights = k * 7919;
    t.s.luck.borne = k * 104729;
    t.onOver = (f, won, lost, note) => lost === p && (e = note);
    beaten(t, p, G);
    const dead = men.filter(m => !(m.hp > 0)).map(m => m.n);
    if (!e || !dead.length || !men.some(m => m.hp > 0 && m.down !== undefined)) continue;
    seen++;
    assert.ok(e.names?.includes(dead[0]), `${dead} fell, and ${e.names} are named`);
  }
  assert.ok(seen, 'there was such a fight');
});
test('what befalls a place reaches named people there, also where the place keeps its own', () => {
  const t = begun(1),
    n = set.nodes.find(o => o.kind === 'town').id;
  // a place with a life of its own, which lets one see some of them but works nothing out for it
  t.residents.add('own', { own: true, at: node => (node === n ? ['a', 'b', 'c'] : null), of: id => ({ name: id, node: n }), any: (node, u) => (node === n ? ['a', 'b', 'c'][Math.floor(3 * u)] : null) }); // prettier-ignore
  const l = t.some(n, 5);
  assert.ok(l.length > 0 && l.every(id => ['a', 'b', 'c'].includes(id)), `${l}`);
  assert.deepEqual(t.some(set.nodes.find(o => o.kind === 'farm').id, 3), [], 'where nobody is known, nobody');
});

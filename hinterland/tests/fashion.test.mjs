// What is worn at a court and how it spreads (base/fashion.js), and what people are like from the neck up (base/looks.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { YEAR } = await import('base/world.js'),
  { outfit, KIT } = await import('base/clothes.js'),
  { styled, turning, HAIR, RICH, FINERY, BEARD, CUT } = await import('base/looks.js'),
  { net } = await import('hinterland/js/roads.js');
const nodes = net(),
  begun = (seed, days = 1) => {
    const t = new Trade(nodes, new Ledger(), seed);
    t.advance(days);
    return t;
  },
  courts = n => Array.from({ length: n }, (_, i) => begun(i + 1)).flatMap(t => t.sides.map(s => t.court(s))),
  ids = Array.from({ length: 1000 }, (_, i) => i + 1),
  share = (l, f) => l.filter(f).length / l.length,
  beards = mode => share(ids, id => styled(id, { mode }).beard >= BEARD.full);

test('the numbers for the graphics card hold everything, and hold it exactly', () => {
  for (const l of [HAIR, RICH]) assert.ok(l.reduce((n, [, bits]) => n + bits, 0) <= 24);
  const [c] = courts(1);
  for (const p of c.fashion.seen) {
    const how = { set: c.fashion.set(p), age: 50, rank: 1, she: false, sex: 0 },
      o = outfit(7, how);
    assert.equal(o.fit.length, 8);
    for (const v of o.fit) assert.ok(Number.isInteger(v) && v >= 0 && v < 2 ** 24, `${v}`);
    for (const [n, l, is] of [
      [o.fit[4], HAIR, styled(7, how)],
      [o.fit[7], RICH, o], // what is made by a hatter or a tailor is for clothes.js to say
    ]) {
      // prettier-ignore
      let v = n;
      for (const [k, bits] of l) {
        assert.equal(v % 2 ** bits, is[k] ?? 0, k); // nobody at court wears a gang's cloth
        v = Math.floor(v / 2 ** bits);
      }
    }
  }
});
test('hair goes grey and goes with the years, and never comes back', () => {
  for (const id of ids.slice(0, 200)) {
    let was = { grey: 0, bald: 0 };
    for (let age = 15; age < 85; age += 5) {
      const is = turning(id, { age });
      assert.ok(is.grey >= was.grey && is.bald >= was.bald);
      was = is;
    }
  }
  assert.ok(share(ids, id => turning(id, { age: 25 }).grey > 0.3) < 0.02);
  assert.ok(share(ids, id => turning(id, { age: 72 }).grey > 0.7) > 0.8);
  assert.ok(share(ids, id => styled(id, { age: 65 }).cut > CUT.long) > 0.25);
});
test('women and children have no beard, and somebody who reads for a living may have glasses', () => {
  for (const id of ids) {
    assert.equal(styled(id, { she: true, age: 40 }).beard, 0);
    assert.equal(styled(id, { age: 12 }).beard, 0);
  }
  const glasses = o => share(ids, id => styled(id, o).pieces & FINERY.glasses);
  assert.ok(glasses({ trade: 'reckoner', rank: 0.8, age: 55 }) > 0.4);
  assert.ok(glasses({ trade: 'farmer', rank: 0.3, age: 55 }) < 0.01);
});
test('a fashion moves many and never everybody; an order moves more, and some still do not', () => {
  const mode = { beard: 0, hair: 0, guard: 0, form: 0, many: 0, hues: [], firm: 0.6 },
    plain = beards();
  assert.ok(plain > 0.1 && plain < 0.5);
  assert.ok(beards({ ...mode, beard: 0.6 }) > plain + 0.15);
  assert.ok(beards({ ...mode, beard: 0.6 }) < 0.9);
  const shaven = beards({ ...mode, law: 'shaven' });
  assert.ok(shaven > 0 && shaven < plain * 0.6);
  const guard = own => share(ids, id => styled(id, { guard: true, own, mode: { ...mode, law: 'guard only', firm: 1 } }).beard >= BEARD.full); // prettier-ignore
  assert.equal(guard(true), 1);
  assert.equal(guard(false), 0);
});
test('most rulers are dressed modestly, a few are not, and no two of the grand courts look the same', () => {
  const l = courts(30),
    grand = l.filter(c => c.fashion.crown !== null);
  assert.ok(grand.length / l.length > 0.05 && grand.length / l.length < 0.45, `${grand.length} of ${l.length}`); // prettier-ignore
  const looks = grand.map(c => outfit(1, { set: c.fashion.set(c.ruler), age: 45, rank: 1 }).fit.join());
  assert.equal(new Set(looks).size, looks.length);
});
test('at a court they borrow from whoever is looked at, and are still not all alike', () => {
  let same = 0,
    n = 0;
  for (const c of courts(20)) {
    const F = c.fashion,
      L = c.who(F.s.lead.id);
    for (const p of F.seen) {
      if (p === L) continue;
      n++;
      same += F.wears(p).hue === F.wears(L).hue;
    }
    assert.ok(new Set(F.seen.map(p => JSON.stringify(F.set(p)))).size > 3);
  }
  assert.ok(same / n > 0.22 && same / n < 0.85, `${same / n}`);
});
test('the same world has the same fashions, and what is worn is plain data', () => {
  const s = () => begun(4, YEAR).s.sides,
    a = JSON.stringify(s());
  assert.equal(a, JSON.stringify(s()));
});
test('an order is told, is kept by most, and goes with whoever gave it unless the next one thinks so too', () => {
  const t = begun(3),
    [side] = t.sides;
  t.enthrone(side, { name: 'Ansa', bold: 0.5, just: 0.5, greed: 0.5 });
  const F = t.court(side).fashion;
  t.advance(3);
  F.decree('shaven');
  assert.equal(F.mode.law, 'shaven');
  assert.equal(t.ledger.deeds({ kind: 'decreed' }, 9).at(0).what, 'shaven');
  t.advance(5);
  assert.equal(F.mode.law, 'shaven', 'nobody lifts what a player has ordered');
  F.lifts('beard');
  assert.equal(F.mode.law, undefined);
});
test('a player who wants to be plain is plain, and one who does not spends it', () => {
  const after = (show, seed) => {
    const t = begun(seed),
      [side] = t.sides;
    t.enthrone(side, { name: 'Ansa', bold: 0.5, just: 0.5, greed: 0.5 });
    const c = t.court(side);
    c.fashion.asks({ show, hue: 3 });
    for (let d = 2; d < 160; d++) {
      c.c.chest = Math.max(c.c.chest, 100);
      t.advance(d);
      if (!c.ruler?.you) break;
    }
    return c.fashion.s.pomp;
  };
  // (one seed may be a hard reign; two of them together tell)
  const [plain, grand] = [0.1, 1].map(show => (after(show, 1) + after(show, 3)) / 2);
  assert.ok(plain < 0.1, `${plain}`);
  assert.ok(grand > 0.35, `${grand}`);
});
test('nobody wears two things on their head, or a cloak under a mantle', () => {
  const set = { beard: 0, hair: 0, hue: 1, colour: 2, rich: 1, pieces: FINERY.crown | FINERY.mantle };
  for (const id of ids.slice(0, 200)) {
    const { kit } = outfit(id, { set, rank: 1 });
    assert.ok(!(kit & (KIT.coif | KIT.kerchief | KIT.straw | KIT.cap | KIT.cloak)));
  }
});
test('the more coin goes round in a city, the more suits; and the judge has the wig of the office', () => {
  const t = begun(3),
    c = t.court(t.sides[0]),
    F = c.fashion,
    after = coin => {
      for (let i = 0; i < 300; i++) {
        c.N.coin = coin * c.N.folk;
        F.dawn();
      }
      return F.s.city.suits;
    };
  assert.ok(after(0.5) === 0 && after(4) > 0.9);
  const J = c.holder('judge');
  assert.ok(J && F.set(J).office === 'judge');
  for (const p of F.seen) if (p !== J) assert.equal(F.set(p).office, undefined);
});

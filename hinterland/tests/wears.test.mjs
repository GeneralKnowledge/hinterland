// Which pieces of the one shape everybody has are drawn for whom (base/wears.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { shape, WEAR } = await import('base/crowd.js'),
  { LOTS, lots, needs } = await import('base/wears.js'),
  { KIT, outfit, onTheRoad, withBag } = await import('base/clothes.js'),
  { BAG } = await import('base/looks.js');
// somebody with all of it left out but what is said
const row = ({ gear = -1, wear = 0, hood = 0, tall = 1, seed = 0.1, fit = 0, fitting = 0, hair = 0, fine = 0, rich = 0 } = {}) => ({ aAt: [0, 0, 0, tall], aDo: [0, 0, gear + wear, seed], aWho: [0, 0, hood, 0], aFit: [fit, 0, 0, fitting], aLook: [hair, fine, 0, rich] }), // prettier-ignore
  lot = b => LOTS.findIndex(l => l.includes(b)),
  wears = (b, o) => !!(needs(row(o), 0) & (1 << lot(b)));
test('every piece is in a lot, and laying them out loses no triangle', () => {
  for (const how of [[true], [true, false, true], [true, false, false, true]]) {
    const g = shape(...how),
      sum = I => I.reduce((n, i) => n + i, 0),
      was = sum(g.index.array),
      l = lots(g);
    assert.equal(
      l.reduce((n, [, k]) => n + k, 0),
      g.index.count,
    );
    assert.equal(sum(g.index.array), was);
  }
});
test('somebody gets what they have on, and nothing they have not', () => {
  assert.ok(wears(14, { gear: 4 }) && !wears(14, { gear: 2 }) && wears(12, { gear: 2 }));
  assert.ok(wears(20, { wear: WEAR.helmet, gear: 4 }) && !wears(20, { gear: 4 }));
  assert.ok(wears(39, { wear: WEAR.tall }) && wears(23, { wear: WEAR.shield }) && !wears(23, {}));
  assert.ok(wears(24, { wear: WEAR.wolf }) && !wears(24, { wear: WEAR.plates }));
  assert.ok(wears(50, { fit: KIT.gown + KIT.apron }) || wears(51, { fit: KIT.apron }));
  assert.ok(!wears(40, { wear: WEAR.helmet }), 'no hair under a helmet');
  assert.ok(wears(40, {}));
  assert.ok(wears(63, { fine: 8 }) && !wears(60, { fine: 8 }));
  assert.ok(wears(96, { rich: 2 ** 20 }) && !wears(96, { rich: 2 ** 20 - 1 }));
  const rich = (hat, suit, wig, robe) => ({ rich: 1024 * (hat + 16 * suit + 64 * wig + 256 * robe) });
  assert.ok(wears(84, rich(3, 0, 0, 0)) && !wears(85, rich(3, 0, 0, 0)) && wears(85, rich(7, 0, 0, 0)));
  assert.ok(wears(86, rich(0, 1, 0, 0)) && wears(89, rich(0, 1, 0, 0)) && wears(87, rich(0, 0, 2, 2)));
  assert.ok(!wears(40, rich(0, 0, 2, 2)), 'no hair under a wig');
  // what hangs at the side or over a shoulder, and never two things on one back
  const bag = (k, o) => ({ fit: KIT.bag * k, ...o });
  assert.ok(wears(93, bag(BAG.scrip)) && wears(94, bag(BAG.wallet)) && !wears(93, {}));
  assert.ok(wears(93, bag(BAG.cloth, { gear: 2 })) && !wears(94, bag(BAG.roll, { gear: 2 })));
  // a shield that lies there by itself
  assert.equal(needs(row({ fit: -1, wear: WEAR.shield }), 0), 1 << lot(23));
});
test('fewer people on the road have something on their back than at their side, and a bag takes no other clothes off', () => {
  const ids = Array.from({ length: 2000 }, (_, i) => i * 7 + 1),
    back = ids.filter(id => onTheRoad(id)[0]).length;
  assert.ok(back > 600 && back < 1000, `${back} of 2000`);
  for (const id of ids.slice(0, 300)) {
    const { fit } = outfit(id, { trade: 'farmer' });
    for (const b of Object.values(BAG)) {
      const now = withBag(fit, b);
      const thick = b === BAG.wallet || b === BAG.roll,
        has = fit[0] & KIT.kerchief && thick ? BAG.cloth : b; // nothing thick goes through a headcloth
      assert.equal(now[0] % KIT.bag, fit[0] % KIT.bag);
      assert.equal(Math.floor(now[0] / KIT.bag), fit[0] & (KIT.cloak | KIT.shawl) ? 0 : has);
      assert.deepEqual(now.slice(1), fit.slice(1));
      assert.equal(withBag(fit, b), now, 'the same list each time');
    }
    const loaded = withBag(fit, undefined, true);
    assert.ok(!(loaded[0] & (KIT.cloak | KIT.shawl | KIT.kerchief)), 'nothing hangs where a pack is');
    assert.equal(withBag(fit, undefined, true), loaded);
  }
});

// Sword and shield at once (base/shielded.js): the blade does not lie through the boards, whatever they do with it; and what hangs on a sworn brother at rest does not either (base/sheathed.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Duel } = await import('base/tools/duel.js'),
  { GEAR, WEAR } = await import('base/crowd.js'),
  { pierced, boards } = await import('base/shielded.js'),
  { Worn } = await import('base/sheathed.js');
// How many moments of some fights the first of two has what they hold through their own shield, on guard and while they strike.
function counts(gear, wear) {
  const n = { guard: [0, 0], blow: [0, 0] };
  for (let seed = 1; seed <= 4; seed++) {
    const D = new Duel([{ gear, wear, skill: 0.7 }, { gear: GEAR.sword, wear, skill: 0.6 }], seed); // prettier-ignore
    while (!D.over && D.t < 25) {
      D.step();
      const { o, mover } = D.men[0],
        { blade, shield: S } = D.people.crowd.solid(o.id);
      if (o.plays || (mover.busy > 0 && !o.blow)) continue; // pushed, hit or wrestling
      const on = n[mover.sw || mover.busy > 0 ? 'blow' : 'guard'],
        across = S.across ?? null,
        // a round one has no up and down: any two directions in it do
        side = Math.abs(S.out[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0],
        u = [S.out[1] * side[2] - S.out[2] * side[1], S.out[2] * side[0] - S.out[0] * side[2], S.out[0] * side[1] - S.out[1] * side[0]], // prettier-ignore
        l = Math.hypot(...u),
        a = across ?? u.map(v => v / l),
        down = S.down ?? [S.out[1] * a[2] - S.out[2] * a[1], S.out[2] * a[0] - S.out[0] * a[2], S.out[0] * a[1] - S.out[1] * a[0]]; // prettier-ignore
      on[0]++;
      if (pierced({ at: S.at, out: S.out, across: a, down, tall: !!S.down }, blade.a, blade.b) >= 0) on[1]++;
    }
  }
  return n;
}
test('on guard a blade never lies through the shield, and in a blow hardly ever for a moment', () => {
  for (const [gear, wear] of [
    [GEAR.sword, WEAR.tall],
    [GEAR.sword, WEAR.shield],
    [GEAR.spear, WEAR.tall],
  ]) {
    const { guard, blow } = counts(gear, wear),
      told = `${gear} ${wear}: ${guard}, ${blow}`;
    assert.ok(guard[0] > 300 && blow[0] > 300, told);
    assert.ok(guard[1] <= guard[0] * 0.005, told);
    assert.ok(blow[1] <= blow[0] * 0.025, told);
  }
});
test('the shield opens for a cut and is in front again soon after', () => {
  const D = new Duel([{ gear: GEAR.sword, wear: WEAR.tall, skill: 0.7 }, { gear: GEAR.sword, skill: 0.5 }], 3); // prettier-ignore
  let most = 0,
    shut = 0,
    since = 0;
  while (!D.over && D.t < 40) {
    D.step();
    const { shields, sw, wards } = D.men[0].mover;
    if (!shields) continue;
    since = sw ? 0 : since + 1 / 30;
    if (sw) most = Math.max(most, shields.open);
    else if (since > 0.6 && !(wards > 0.05)) {
      shut++;
      assert.ok(shields.open < 0.1, `${shields.open} open after ${since}`);
    }
  }
  assert.ok(most > 0.5 && shut > 20, `${most} ${shut}`);
});
test('at rest the scabbard hangs by two straps from the belt, clear of a tall shield on the back', () => {
  const w = new Worn(5),
    flat = (_, p) => p;
  w.step(0, { gear: GEAR.sword, board: WEAR.tall, calm: true });
  const l = w.things(flat, true),
    S = l.find(q => q.thing === 'scabbard').T,
    B = l.find(q => q.thing.startsWith('tallshield')).T,
    straps = l.filter(q => q.thing === 'hangstrap'),
    add = (a, b, k) => a.map((v, i) => v + b[i] * k);
  assert.equal(straps.length, 2);
  for (const { T } of straps) {
    const end = add(T.at, T.Y, 1),
      along = end.reduce((s, v, i) => s + (v - S.at[i]) * S.Y[i], 0);
    assert.ok(Math.hypot(...end.map((v, i) => v - S.at[i] - S.Y[i] * along)) < 0.02);
    assert.ok(along > 0 && along < 0.4);
    assert.ok(Math.hypot(...T.Y) < 0.36, 'a short strap');
    assert.ok(Math.abs(Math.hypot(T.at[0] / 0.17, T.at[2] / 0.16) - 1) < 0.2, 'on the belt');
  }
  const board = { at: B.at, out: B.X.map(v => -v), across: B.Y, down: B.Z, tall: true };
  assert.equal(pierced(board, S.at, add(S.at, S.Y, 0.88), 0.02), -1);
  assert.ok(boards([0, 1.13, 0], [0, -1, 0], [1, 0, 0], true).at[0] < 0);
});

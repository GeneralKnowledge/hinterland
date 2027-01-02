// A shield stays outside whoever carries it (base/boards.js), and nobody has a hat on over a helmet.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Duel } = await import('base/tools/duel.js'),
  { depth } = await import('base/tools/boards.js'),
  { GEAR, WEAR } = await import('base/crowd.js'),
  { PART, PARTS } = await import('base/moves.js'),
  { HAT, topped } = await import('base/looks.js');

test('a shield does not go through whoever fights with it, and the arm does not jump', () => {
  for (const [name, gear, wear] of [
    ['sword', GEAR.sword, WEAR.shield],
    ['spear', GEAR.spear, WEAR.shield],
    ['staff', 8, WEAR.shield],
    ['tall', GEAR.sword, WEAR.tall],
  ]) {
    // prettier-ignore
    let all = 0,
      deep = 0,
      worst = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const D = new Duel([{ gear, wear, skill: 0.6 }, { gear, wear, skill: 0.5 }], seed, { harm: false }); // prettier-ignore
      while (D.t < 15 && !D.over) {
        D.step();
        for (const { o, f, row } of D.men) {
          const s = D.people.crowd.solid(o.id);
          // whoever is doubled up or on the ground has it wherever there is room
          if (f.mode !== 'fight' || s.caps.find(c => c.part === 'arm').a[1] < 1) continue;
          const d = depth(s);
          all++;
          deep += d > 0.04;
          worst = Math.max(worst, d);
          const q = (row * PARTS + PART.foreL) * 8;
          assert.ok(
            Math.abs(Math.hypot(...D.pose.slice(q, q + 4)) - 1) < 1e-3,
            'an arm that is no longer one',
          );
        }
      }
    }
    assert.ok(
      all > 1500 && deep < 0.02 * all,
      `${name}: in ${deep} of ${all} pictures it is in them, ${worst} deep`,
    );
    assert.ok(worst < 0.17, `${name}: ${worst} deep`);
  }
});

test('a hat and a wig come off for a helmet, and everything else stays', () => {
  const rest = 37 + 2 * 2 ** 14 + 2 ** 18,
    rich = rest + HAT.flat * 2 ** 10 + 2 ** 16;
  assert.equal(topped(rich, WEAR.helmet + WEAR.shield), rest);
  for (const wear of [-1, 0, WEAR.shield]) assert.equal(topped(rich, wear), rich);
});

// How a bout in the pit is decided (base/boxing.js): by what somebody can do, how much breath is left and what hurts, all three together, and by arms and fists that
// really meet. Nothing here rests on one seed: it is counted over several bouts.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Bout, PUNCHES, BARS, LEVELS, level } = await import('base/boxing.js'),
  { ails } = await import('hinterland/js/ringside.js'),
  { beaten, WIDE, write } = await import('base/gore.js'),
  STYLES = ['boxer', 'kicker', 'elbows', 'brawler'],
  man = o => ({ skill: 0.5, strong: 0.5, tough: 0.5, quick: 0.5, heart: 0.5, bold: 0.5, ...o }),
  // of so many bouts, how many the first wins
  wins = (a, b, n = 16) => {
    let w = 0;
    for (let i = 0; i < n; i++) w += new Bout(i * 13 + 3, man({ style: STYLES[i % 4], ...a }), man({ style: STYLES[(i >> 2) % 4], ...b })).run().won === 0; // prettier-ignore
    return w / n;
  },
  spent = { wind: 0, worn: 0.9, hurt: { eyeL: 0.8, ribR: 0.8, handR: 1, legL: 0.6 } };

test('five levels, and each step up tells', () => {
  assert.deepEqual(
    [0.1, 0.3, 0.5, 0.7, 0.9].map(level),
    LEVELS.map(l => l[0]),
  );
  assert.ok(wins({ skill: 0.9 }, { skill: 0.1 }) >= 0.8);
  assert.ok(wins({ skill: 0.7 }, { skill: 0.3 }) >= 0.65);
});
test('a champion who is only out of breath still beats most; badly hurt as well, anybody can have them', () => {
  assert.ok(wins({ skill: 0.9, wind: 0 }, { skill: 0.1 }) >= 0.65);
  assert.ok(wins({ skill: 0.9, ...spent }, { skill: 0.3 }) <= 0.5);
});
test('a nobody hardly ever stops what an expert does, and an expert often what a nobody does', () => {
  const stopped = (a, b) => {
    let [thrown, not] = [0, 0];
    for (let i = 0; i < 10; i++) {
      const o = new Bout(i * 7 + 2, man({ skill: a }), man({ skill: b }));
      o.run();
      const c = o.men[0].count;
      ((thrown += c.thrown), (not += c.blocked + c.missed));
    }
    return not / thrown;
  };
  const [up, down] = [stopped(0.7, 0.05), stopped(0.05, 0.7)];
  assert.ok(down > up + 0.12, `${up.toFixed(2)} ${down.toFixed(2)}`);
});
test('every blow costs breath, it comes back, and nobody strikes with what they have not got', () => {
  for (const [n, P] of Object.entries(PUNCHES)) assert.ok(P.bars > 0 && P.bars < 3, `${n} ${P.bars}`);
  assert.ok(PUNCHES.jab.bars < PUNCHES.cross.bars && PUNCHES.cross.bars < PUNCHES.roundkick.bars);
  let least = BARS,
    rose = 0;
  for (let n = 1; n < 5; n++) {
    const b = new Bout(n, man(), man()),
      was = [BARS, BARS];
    while (!b.over && b.t < 90) {
      b.step(0.02);
      b.men.forEach((m, i) => {
        assert.ok(m.bars >= 0 && m.bars <= BARS);
        least = Math.min(least, m.bars);
        if (m.bars > was[i] && b.stage === 'boxes') rose++;
        was[i] = m.bars;
      });
    }
  }
  assert.ok(least < 4 && rose > 500, `${least} ${rose}`);
});
test('whoever misses or is blocked is open, and the better one answers', () => {
  const answers = skill => {
    let n = 0;
    for (let i = 0; i < 8; i++) {
      const b = new Bout(i * 5 + 1, man({ skill }), man({ skill: 0.4 })),
        seen = new Set();
      while (!b.over && b.t < 80) {
        b.step(0.02);
        const p = b.men[0].punch;
        if (p?.answer) seen.add(p);
      }
      n += seen.size;
    }
    return n;
  };
  const [low, high] = [answers(0.1), answers(0.9)];
  assert.ok(high > 10 && high > 2 * low, `${low} ${high}`);
});
test('what is hurt says where, is seen there, and stays as it was for whoever goes back', () => {
  const places = new Set();
  for (let n = 1; n < 14; n++) {
    const b = new Bout(n, man(), man({ style: 'elbows' }));
    let kept = null;
    while (!b.over && b.t < 1500) {
      b.step(0.1);
      kept ??= b.men[0].wounds.length ? [b.men[0].wounds, JSON.stringify(b.men[0].wounds)] : null;
    }
    if (kept) assert.equal(JSON.stringify(kept[0]), kept[1]);
    for (const m of b.men) {
      for (const w of m.wounds) places.add(w.place + w.side);
      for (const k in m.hurt) assert.ok(m.hurt[k] >= 0 && m.hurt[k] <= 1, k);
      const g = beaten(m.wounds, b.t, 0.3);
      if (!m.wounds.some(w => w.place !== 'hand')) continue;
      const row = new Float32Array(WIDE * 4);
      assert.ok(write(row, 0, g) && row.every(Number.isFinite));
      assert.ok(g.cuts.length <= 5);
      assert.ok(ails(m.hurt).length > 0);
    }
  }
  for (const p of ['brow-1', 'brow1', 'cheek-1', 'cheek1']) assert.ok(places.has(p), [...places].join(' '));
});
test('a hurt eye sees late, and a broken hand is spared', () => {
  let right = 0,
    left = 0;
  for (let n = 1; n < 8; n++) {
    const b = new Bout(n, man({ skill: 0.7, hurt: { handR: 1 } }), man());
    while (!b.over && b.t < 60) {
      b.step(0.02);
      const p = b.men[0].punch;
      if (p && !p.P.act && !p.told) ((p.told = true), p.hand ? right++ : left++);
    }
  }
  assert.ok(left > 20 && right === 0, `${left} ${right}`);
  assert.ok(wins({ hurt: { eyeL: 1, eyeR: 1 } }, {}, 20) < 0.45);
});

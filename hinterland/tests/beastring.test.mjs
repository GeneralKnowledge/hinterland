// Cocks and dogs in the fighting pit: how two of them go at each other (base/beastfight.js), and whose coin is on it (base/beastring.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { BeastFight, chance, WIDE } = await import('base/beastfight.js'),
  { hash } = await import('base/random.js'),
  { told } = await import('hinterland/js/told.js'),
  { DOINGS } = await import('base/doings.js'),
  { begun } = await import('./thousands.mjs');
const beast = (i, j) => ({ big: hash(i, j, 1), quick: hash(i, j, 2), game: hash(i, j, 3) }),
  KINDS = ['cocks', 'dogs'];

test('a fight is the same one however it is looked at, and it ends', () => {
  for (const kind of KINDS) {
    const how = {};
    for (let i = 0; i < 40; i++) {
      const make = () => new BeastFight(i * 77 + 5, kind, beast(i, 0), beast(i, 1)),
        o = make().ends();
      assert.ok(o.t > 8 && o.t < 200, `${kind} ${i}: ${o.t} s`);
      how[o.how] = (how[o.how] ?? 0) + 1;
      if (i % 8) continue;
      const f = make();
      let k = 0;
      while (!f.over && f.t < 300) f.step([0.016, 0.033, 0.1][k++ % 3]);
      assert.deepEqual([f.over.won, f.over.how, f.over.t], [o.won, o.how, o.t], `${kind} ${i} looked at`);
    }
    assert.ok(how.ran > 3 && how.dead > 0, JSON.stringify(how));
  }
});

test('who is better wins more often, and by about as much as the slate thinks', () => {
  for (const kind of KINDS) {
    let said = 0,
      right = 0,
      off = 0;
    const n = 160;
    for (let i = 0; i < n; i++) {
      const [a, b] = [beast(i, 5), beast(i, 6)],
        p = chance(kind, a, b),
        { won } = new BeastFight(i * 131 + 9, kind, a, b).ends();
      said += Math.max(p, 1 - p);
      right += p > 0.5 === (won === 0);
      off += p - (won === 0);
    }
    assert.ok(right / n > 0.68, `${kind}: ${right} of ${n}`);
    assert.ok(Math.abs(said - right) / n < 0.12, `${kind}: ${said / n} said, ${right / n} right`);
    assert.ok(Math.abs(off) / n < 0.12, `${kind}: the first one is not favoured by ${off / n}`);
  }
});

test('nobody leaves the ring, stands in the other or hits what is not there', () => {
  for (const kind of KINDS)
    for (let i = 0; i < 6; i++) {
      const f = new BeastFight(i * 991 + 3, kind, beast(i, 7), beast(i, 8));
      let hits = 0;
      while (f.t < 200 && !(f.over && f.t > f.over.t + 7)) {
        f.step(0.02);
        const [a, b] = f.men,
          d = Math.hypot(a.x - b.x, a.z - b.z);
        for (const m of f.men) {
          for (const v of Object.values(m.look).flat(2)) assert.ok(typeof v !== 'number' || Number.isFinite(v), JSON.stringify(m.look)); // prettier-ignore
          assert.ok(Math.abs(m.x) <= WIDE + 0.3 && Math.abs(m.z) <= WIDE + 0.3 && m.y >= 0 && m.y < 1);
          assert.ok(!m.look.doing || DOINGS[m.look.doing], m.look.doing);
        }
        if (kind === 'cocks' && Math.abs(a.y - b.y) < 0.1) assert.ok(d > 0.12, `${d} m between them`);
        for (const n of f.news.splice(0)) {
          if (n.what !== 'hit') continue;
          hits++;
          const m = f.men[n.who];
          assert.ok(Math.hypot(n.at[0] - m.x, n.at[2] - m.z) < 0.5, 'the blow is where it is');
        }
      }
      assert.ok(hits > 5, `${kind}: ${hits}`);
    }
});

test('they are somebody’s, there is coin on them, and none of it comes from nowhere', () => {
  const kinds = {};
  let bets = 0,
    shut = 0;
  for (const seed of [6, 7]) {
    const t = begun(seed, 2),
      was = t.purses.all,
      alone = new Set(),
      note = t.note.bind(t);
    t.note = (k, at, o) => {
      if (k === 'pit beasts') {
        kinds[o.what] = (kinds[o.what] ?? 0) + 1;
        kinds[o.how] = (kinds[o.how] ?? 0) + 1;
        assert.match(told({ kind: k, ...o, node: 'meridian' }, () => 'Meridian'), /^[A-Z](?!.*(undefined|null|NaN)).*\.$/); // prettier-ignore
      }
      return note(k, at, o);
    };
    for (let d = 3; d < 45; d++) {
      for (const h of [0.3, 0.6, 0.97]) {
        t.advance(d + h);
        for (const n in t.folk) t.folk[n].goesOn(d + h);
      }
      for (const { pit } of Object.values(t.works)) {
        const b = pit.s.night?.sport;
        if (!b) continue;
        bets += b.bets.length;
        if (b.won !== undefined) shut++;
        assert.ok(
          b.price.every(p => p >= 1),
          b.price.join(),
        );
        assert.ok(!pit.s.night.great);
        // somebody may have died in the street today; by the next morning the beast is nobody's and gone
        for (const q of pit.s.beasts) {
          if (pit.person(q.of)) continue;
          assert.ok(!alone.has(q.id + pit.node), 'whose is it?');
          alone.add(q.id + pit.node);
        }
      }
    }
    assert.ok(Math.abs(t.purses.all - was) < 120, `${t.purses.all} of ${was}`);
  }
  assert.ok(kinds.cocks > 5 && kinds.dogs > 2, JSON.stringify(kinds));
  assert.ok(bets > 20 && shut > 5, `${bets} bets, ${shut} over the same evening`);
});

test('whoever plays bets on one at the slate and is paid for it', () => {
  const t = begun(8, 2),
    st = { coin: 200 };
  let won = 0,
    lost = 0;
  for (let d = 3; d < 90 && !(won && lost); d++) {
    t.advance(d + 0.3);
    for (const { pit } of Object.values(t.works)) {
      const b = pit.s.night?.sport;
      if (!b || pit.s.night.day !== d) continue;
      t.advance(d + 0.5);
      if (!pit.s.night.sport || b.won !== undefined) continue;
      if (pit.bets(b, 0, 2, st)) continue;
      const e = pit.beasts.fight(b).ends();
      pit.settle(b);
      assert.equal(b.won, e.won);
      const got = pit.collects(st);
      if (b.won === 0) (won++, assert.equal(got, Math.floor(2 * b.price[0])));
      else (lost++, assert.equal(got, 0));
    }
  }
  assert.ok(won && lost, `${won} won, ${lost} lost`);
});

// Blows that go through a chosen point (base/swing.js): the drawn weapon goes where the rules say it goes.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Moves, PART } = await import('base/moves.js');
const { moved } = await import('base/solid.js');
const { swing, during, strike, speed, ways } = await import('base/swing.js');
const moves = new Moves(),
  d = new Float32Array(128),
  far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])),
  all = [];
for (const y of [0.45, 0.9, 1.3, 1.6])
  for (const x of [-0.15, 0.15])
    for (let w = 0; w < 8; w++) all.push(swing({ at: [x, y, -1.1], way: (w * Math.PI) / 4, lands: 0.6 }));
for (const y of [0.9, 1.3, 1.6]) all.push(swing({ at: [0, y, -1.2], thrust: true, lands: 0.55 }));

test('a blow gets to the spot it was meant for', () => {
  for (const s of all) {
    const { hand, tip } = during(s, s.lands);
    // how near the line from hand to tip comes to it
    const v = tip.map((q, i) => q - hand[i]),
      k = Math.max(
        0,
        Math.min(1, v.reduce((n, q, i) => n + q * (s.at[i] - hand[i]), 0) / v.reduce((n, q) => n + q * q, 0)),
      );
    const off = far(
      s.at,
      hand.map((q, i) => q + v[i] * k),
    );
    assert.ok(off < 0.06, `${s.at} ${s.way}: ${off}`);
  }
});
test('what is drawn goes the way the rules say, within a hand', () => {
  let worst = 0;
  for (const s of all)
    for (let i = 0; i <= 8; i++) {
      const t = s.lands - 0.12 + (0.24 * i) / 8,
        a = moves.sample('idle-sword', 0.4);
      strike(moves, a, s, t, d, 0);
      moves.write(a, d, 0);
      const q = during(s, t),
        hand = moved(d, 0, PART.grip, [0.23, 0.84, 0]),
        tip = moved(d, 0, PART.grip, [0.23, 0.84, -s.long]);
      worst = Math.max(worst, far(hand, q.hand), far(tip, q.tip) * 0.6);
      assert.ok(far(hand, q.hand) < 0.2, `${s.at} ${s.way} ${i}: hand ${far(hand, q.hand)}`);
      assert.ok(far(tip, q.tip) < 0.22, `${s.at} ${s.way} ${i}: tip ${far(tip, q.tip)}`);
    }
  assert.ok(worst > 0);
});
test('a hard blow is faster, and a cut goes the way it was meant to', () => {
  const of = hard => speed(swing({ at: [0, 1.3, -1.1], way: Math.PI, lands: 0.6, hard }));
  assert.ok(of(1) > of(0.2) * 1.2);
  assert.ok(of(1) < 32 && of(0) > 8, `${of(0)} ${of(1)}`);
  for (const s of all.filter(s => !s.thrust)) {
    const a = during(s, s.lands - 0.03).tip,
      b = during(s, s.lands + 0.03).tip;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    assert.ok(
      ((b[0] - a[0]) * Math.cos(s.way) + (b[1] - a[1]) * Math.sin(s.way)) / l > 0.75,
      `${s.at} ${s.way}`,
    );
  }
  assert.equal(ways(all[0]).ways.length, 12);
});
const { stops, parries, placed } = await import('base/swing.js');
const { Solid } = await import('base/solid.js');
test('what is held where a blow will come through stops it', () => {
  const him = { x: 0, y: 0, z: -1.7 }, // faces +z, towards whoever strikes
    turn = Math.PI,
    count = {};
  for (const [name, gear, how] of [
    ['sword', 4, { long: 0.93 }],
    ['shield', 4, { shield: true, long: 0.93 }],
    ['axe', 0, { long: 0.8, both: true }],
    ['mace', 5, { long: 0.68 }],
  ])
    // prettier-ignore
    for (const y of [0.95, 1.3, 1.6]) // legs are to be moved out of the way
      for (const x of [-0.1, 0.1])
        for (let w = 0; w < 9; w++) {
          const s = swing({ at: [x, y, -1.6], way: (w * Math.PI) / 4, thrust: w === 8, lands: 0.6 }),
            a = moves.sample('idle-sword', 0.4),
            q = stops(s, { x: 0, y: 0, z: 0 }, 0, him, turn);
          parries(moves, a, q, how, 1, d, 0);
          moves.write(a, d, 0);
          const it = Solid.from(d, 0, { ...him, yaw: turn }, { gear, board: !!how.shield, guard: 1 }),
            v = ways(s),
            hit = it.blow(placed(v.ways, { x: 0, y: 0, z: 0 }, 0), 0.03, v.at),
            c = (count[name] ??= { n: 0, ok: 0, miss: [] });
          c.n++;
          if (hit?.part === 'shield' || hit?.part === 'blade') c.ok++;
          else c.miss.push(`${y} ${x} ${w === 8 ? 'thrust' : w * 45} ${hit?.part}`);
        }
  if (process.env.SHOW)
    for (const k in count) console.log(k, count[k].ok, count[k].n, count[k].miss.join('; '));
  for (const k in count) assert.ok(count[k].ok > count[k].n * 0.8, `${k}: ${count[k].ok} of ${count[k].n}`);
});

test('the hand never jumps while an arm goes into a blow or comes back from it', () => {
  const pose = moves.sample('idle-sword', 0.4).slice();
  for (const s of all) {
    let was;
    for (let t = 0; t < s.lands + 0.55; t += 1 / 60) {
      const a = pose.slice();
      strike(moves, a, s, t, d, 0);
      moves.write(a, d, 0);
      const hand = moved(d, 0, PART.grip, [0.23, 0.84, 0]);
      if (was)
        assert.ok(far(hand, was) * 60 < 14, `${s.at} ${s.way}: ${(far(hand, was) * 60).toFixed(0)} m/s`);
      was = hand;
    }
  }
});

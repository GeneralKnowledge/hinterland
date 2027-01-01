// Punches, elbows, knees, kicks and blocks (base/blows.js), and the styles made of them (base/boxing.js): what strikes is really on what it strikes, everybody
// does it in their own way, and any two styles can meet.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { pose, reach, tipOf } = await import('base/acting.js'),
  { ACTS } = await import('base/acts.js'),
  { FIGHTING, STYLES } = await import('base/blows.js'),
  { Bout, PUNCHES } = await import('base/boxing.js'),
  far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  like = o => ({ skill: 0.7, strong: 0.5, tough: 0.7, quick: 0.5, heart: 0.6, bold: 0.6, ...o }),
  NAMES = ['boxer', ...Object.keys(STYLES).filter(n => n !== 'sticks')]; // whoever has a stick meets nobody who has none

test('a blow can be brought to a place near where it goes, and is there', () => {
  for (const name in FIGHTING) {
    const A = ACTS[name];
    if (!A.by || A.by === 'head') continue;
    for (let who = 0; who < 8; who++)
      for (const side of [0, 1]) {
        const a = pose(name, A.hits, new Float64Array(63), { who, mirror: !side }),
          at = tipOf(a, A.by, side),
          to = [at[0] + 0.06, at[1] - 0.07, at[2] - 0.08];
        reach(a, A.by, side, to);
        assert.ok(a.every(Number.isFinite), name);
        assert.ok(
          far(tipOf(a, A.by, side), to) < 0.06,
          `${name} ${who}: ${far(tipOf(a, A.by, side), to).toFixed(3)} m off`,
        );
      }
  }
});
test('no two strike in the same way', () => {
  for (const name in FIGHTING) {
    const A = ACTS[name];
    if (!A.own) continue;
    const at = who => [0.3, 0.45, 0.55].flatMap(t => ['fist', 'foot'].flatMap(by => [0, 1].map(s => tipOf(pose(name, t, new Float64Array(63), { who }), by, s)))), // prettier-ignore
      P = [3, 4, 5, 6].map(at),
      apart = P.flatMap((a, i) => P.slice(i + 1).map(b => Math.max(...a.map((p, k) => far(p, b[k]))))).filter(d => d > 0); // prettier-ignore
    assert.ok(apart.length >= 3 && Math.max(...apart) > 0.03, `${name}: ${apart}`);
  }
});
test('in a bout every style meets every other: what lands touches, blocks meet the blow, and nothing flickers', () => {
  const world = (m, v) => [m.x + Math.cos(m.yaw) * v[0] + Math.sin(m.yaw) * v[2], v[1], m.z - Math.sin(m.yaw) * v[0] + Math.cos(m.yaw) * v[2]], // prettier-ignore
    off = [],
    ward = [],
    seen = new Set(),
    jumps = [];
  for (let n = 0; n < 16; n++) {
    const b = new Bout(
        n * 7 + 1,
        like({ style: NAMES[n % 4] }),
        like({ style: NAMES[n >> 2], lefty: n % 5 === 0 }),
      ),
      last = [null, null];
    while (!b.over && b.t < 70) {
      b.step(1 / 50);
      const drawn = b.men.map(m => (m.mode === 'box' ? m.look.plays.made : null));
      b.men.forEach((m, i) => {
        const a = drawn[i],
          p = m.punch,
          O = b.men[1 - i];
        if (!a) return void (last[i] = null);
        const now = [0, 1].flatMap(s => [world(m, tipOf(a, 'fist', s)), world(m, tipOf(a, 'foot', s))]);
        if (last[i]) jumps.push(Math.max(...now.map((v, k) => far(v, last[i][k]))) * 50);
        last[i] = now;
        if (!p?.go || !p.done || p.seen) return;
        p.seen = true;
        if (p.missed) return;
        const tip = world(
          m,
          tipOf(a, p.go.e.by, p.hand).map(v => v * m.o.tall),
        );
        seen.add(p.name);
        off.push(far(tip, m.out(p.aim)));
        if (p.caught && O.def?.act && drawn[1 - i]) ward.push(far(world(O, tipOf(drawn[1 - i], 'arm', +(O.def.side > 0))), m.out(p.to))); // prettier-ignore
      });
      b.news.length = 0;
    }
  }
  const at = (l, k) => [...l].sort((a, b) => a - b)[Math.floor(l.length * k)];
  assert.ok(seen.size >= 11, [...seen].join(' '));
  assert.ok(off.length > 60 && at(off, 0.5) < 0.01 && at(off, 0.9) < 0.1, `${off.length}: ${at(off, 0.5)} ${at(off, 0.9)}`); // prettier-ignore
  assert.ok(ward.length > 5 && at(ward, 0.5) < 0.05, `${ward.length} blocks: ${at(ward, 0.5)}`);
  assert.ok(at(jumps, 0.999) < 26, `${at(jumps, 0.999).toFixed(1)} m/s`);
});
test('no style beats all the others, and each ends the same every time', () => {
  for (const a of NAMES.slice(1)) {
    let won = 0;
    for (let s = 0; s < 18; s++) {
      const foe = NAMES.filter(n => n !== a)[s % 3];
      won += new Bout(s * 5 + 2, like({ style: a }), like({ style: foe })).run().won === 0;
    }
    assert.ok(won >= 2 && won <= 16, `${a} wins ${won} of 18`);
  }
  const once = () => JSON.stringify(new Bout(8, like({ style: 'kicker' }), like({ style: 'elbows' })).run());
  assert.equal(once(), once());
  for (const S of Object.values(STYLES))
    for (const [l] of S.sets) for (const n of l) assert.ok(PUNCHES[n], n);
});

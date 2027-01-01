// The cathedral of Hartholm and the statues before it (js/monuments.js), without a picture.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const { minster, statues, service, pages, forebears, since } = await import('hinterland/js/monuments.js'),
  { heavens } = await import('base/moon.js'),
  { pews, plan } = await import('base/great.js');
const AXIS = [0.981, 0.195],
  NAMES = [['Ser', 'Mar', 'Il', 'Dav', 'Oth', 'Cal'], ['ana', 'ek', 'is', 'ou', 'eth', 'ian']], // prettier-ignore
  all = Array.from({ length: 60 }, (_, i) =>
    Object.assign(minster((i + 0.5) / 60, AXIS, NAMES), { hero: 'Marek' }),
  ),
  seen = (now, gone = []) => ({ gone, now });

test('every one of them has a past that adds up, and the same seed always gives the same', () => {
  for (const [i, m] of all.entries()) {
    assert.equal(wrong(m.rec), null);
    assert.equal(wrong(plan(m.rec)), null);
    const years = m.rec.acts.map(a => a.year);
    assert.deepEqual(
      years,
      [...years].sort((a, b) => a - b),
    );
    assert.ok(years[0] >= 20 && years.at(-1) < 320, `${i}: ${years}`);
    for (const a of m.rec.acts) assert.ok(m.reigns.some(r => r.name === a.by && r.from <= a.year && a.year < r.to), `${i}: ${a.by} in ${a.year}`); // prettier-ignore
    assert.deepEqual(minster((i + 0.5) / 60, AXIS, NAMES).rec, m.rec);
  }
});
test('at the hour of its builders the light stands behind the altar', () => {
  for (const m of all) {
    const [f] = m.faiths;
    if (f.prays === 'noon') continue; // from above, in the middle
    const day = f.prays === 'full moon' ? [...Array(8).keys()].find(d => heavens(d + m.aim.hour).bright > 0.9) : 0, // prettier-ignore
      s = heavens(day + m.aim.hour),
      [x, y, z] = f.prays === 'full moon' ? s.moon : s.sun,
      along = (m.aim.to * (x * AXIS[0] + z * AXIS[1])) / Math.hypot(x, z);
    assert.ok(y > 0, `${f.prays}: up`);
    assert.ok(along > Math.cos(0.45), `${f.prays}: ${along}`);
  }
});
test('there is a service on most days, or at every full moon, with seats for those who come', () => {
  for (const m of all) {
    const n = Array.from({ length: 16 }, (_, d) => service(m, d + 0.5)).filter(Boolean);
    assert.ok(m.prays.prays === 'full moon' ? n.length >= 1 && n.length <= 6 : n.length === 16, `${m.prays.prays}: ${n.length}`); // prettier-ignore
    const P = plan(m.rec);
    for (const q of pews(m.rec)) assert.ok(q.z > 0 && q.z < P.end && Math.abs(q.x) < P.wing);
  }
});
test('statues follow whoever rules', () => {
  const m = all[3],
    of = (s, d) => statues(m, s, d).find(q => q.at === 'new'),
    a = { name: 'Orsa', k: 0.4, since: -10, just: 0.8 };
  assert.equal(of(seen(a), 2).title, 'Orsa');
  const fell = since([{ kind: 'overthrown', to: 'free', name: 'Orsa', by: 'Tam', day: 5 }], 'free', { name: 'Tam', since: 5, just: 0.3 }); // prettier-ignore
  assert.ok(of(fell, 6).q.down && of(fell, 6).title === 'Orsa');
  assert.ok(of(fell, 40).title === 'Tam' && /Orsa stood on it/.test(of(fell, 40).small));
  const died = since([{ kind: 'died', what: 'ruler', to: 'free', name: 'Orsa', day: 5 }], 'free', null);
  assert.ok(!of(died, 6).q.down && of(died, 6).q.flowers > 0);
  // the same from the court's own list
  const court = since([], 'free', { name: 'Tam', since: 5 }, [{ name: 'Orsa', from: -10, to: 5, went: 'overthrown', trust: 0.2 }, { name: 'Tam', from: 5 }]); // prettier-ignore
  assert.ok(of(court, 6).q.down);
});
test('there is something to read about all of it, and never a gap in a sentence', () => {
  for (const m of all) {
    const l = [...pages(m), ...statues(m, seen({ name: 'Orsa', k: 0.4, since: 0, just: 0.5 }), 3)];
    for (const q of l) assert.ok(q.head || (q.text && !/undefined|null|NaN/.test(q.text + q.small)), JSON.stringify(q)); // prettier-ignore
  }
  assert.ok(forebears(0.3, NAMES).every((r, i, l) => !i || r.from === l[i - 1].to));
});

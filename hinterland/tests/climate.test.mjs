// One weather for the whole land (base/climate.js): the sky, the fields, the cities' bread and the villages' droughts all say the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
import { World, YEAR } from '../../base/world.js';
import { wet, dry, drought, lost, crop, heaven, quarter, DRY } from '../../base/climate.js';
import { snows } from '../../base/snow.js';
import { Book } from '../../record/book.js';
import { Lives } from '../../lives/days.js';

await import('hinterland/js/lands.js');
const { shire } = await import('weald/js/shire.js'),
  { found } = await import('hinterland/js/village/found.js');
const seeds = Array.from({ length: 60 }, (_, i) => 11 + i * 97),
  days = Array.from({ length: YEAR }, (_, i) => 3 * YEAR + i);

test('it rains when the day says so, and a dry spell is one', () => {
  for (const s of seeds.slice(0, 20))
    for (const d of days) {
      const l = wet(d, s);
      for (const r of l) {
        assert.ok(r.from >= 0 && r.to <= 1 && r.from < r.to);
        assert.match(heaven(d + (r.from + r.to) / 2, s), /rain|storm/);
      }
      assert.equal(dry(d, s) === 0, l.length > 0);
      if (!l.length) for (let f = 0.02; f < 1; f += 0.1) assert.doesNotMatch(heaven(d + f, s), /rain|storm/);
      const is = drought(d, s);
      if (is) {
        assert.ok(is.day > DRY && is.day === dry(d, s) && d % YEAR < YEAR / 2);
        for (let k = is.since; k <= d; k++) assert.equal(wet(k, s).length, 0);
      }
    }
});
test('fog comes before dawn, mostly after a wet day, lifts before noon, and never falls in with rain', () => {
  let after = 0,
    other = 0,
    wets = 0,
    dries = 0;
  for (const s of seeds.slice(0, 20))
    for (const d of days) {
      const damp = wet(d - 1, s).length > 0,
        fog = heaven(d + 0.01, s) === 'fog';
      damp ? wets++ : dries++;
      if (fog) damp ? after++ : other++;
      for (let f = 0.25; f < 0.88; f += 0.07) assert.notEqual(heaven(d + f, s), 'fog');
      // once it has lifted it doesn't come back
      let gone = false;
      for (let f = 0; f < 0.3; f += 0.01) {
        const is = heaven(d + f, s) === 'fog';
        assert.ok(!(is && gone), `${d} ${s}`);
        gone ||= !is && !/rain|storm/.test(heaven(d + f, s));
      }
    }
  assert.ok(after / wets > 2.5 * (other / dries) && other > 0, `${after}/${wets} ${other}/${dries}`);
});
test('the days it snows are wet days', () => {
  for (const s of seeds.slice(0, 20))
    for (const d of days) if (snows(d + 0.5, s).falling > 0.5) assert.ok(wet(d, s).length, `${d} ${s}`);
});
test('years differ, bad ones are the exception, and corn stands worse the longer it is dry', () => {
  const l = seeds.map(s => crop(days[60], s)),
    bad = l.filter(x => x < 0.7).length / l.length;
  assert.ok(bad > 0.05 && bad < 0.4, `${bad}`);
  assert.ok(l.filter(x => x > 1).length > l.length / 3);
  for (const s of seeds) {
    for (let k = 25; k < YEAR; k++) assert.ok(crop(days[k], s) <= crop(days[k - 1], s) || k === 24);
    assert.equal(crop(days[50], s), crop(days[95], s));
    assert.equal(crop(days[95], s), crop(days[95] + 10, s)); // eaten from the last harvest until the next is in sight
    assert.equal(lost(days[95], s), lost(days[47], s));
  }
});
test('a village and the woods round it have the drought the sky has', () => {
  const s = seeds.find(s => quarter(3 * YEAR + 30, s).dry),
    w = new World(shire(-1, 1).set, 5, null, 3 * YEAR + 20, s);
  w.advance(3 * YEAR + 26);
  assert.ok(w.s.sky.rain < 0.75 && w.s.sky.why);
  const o = found({
      seed: 4,
      town: { name: 'Birchholt', at: [0, 0] },
      village: { name: 'Ashcote', at: [900, 0] },
    }),
    L = new Lives(new Book(o.world), o.at),
    from = 2 * YEAR + YEAR / 2;
  L.faith.begin(0, from, s);
  let seen = 0;
  for (let i = 0; i < YEAR + 10; i++) {
    L.step();
    const d = from + L.b.day;
    assert.equal(L.rest.faith.sky.dry, dry(d, s));
    if (drought(d, s)) (seen++, assert.equal(L.faith.drought, dry(d, s)));
  }
  assert.ok(seen > 5);
});

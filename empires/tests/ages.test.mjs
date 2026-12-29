import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { open } from '../js/isle.js';
import { Film } from '../js/film.js';
import { tell } from '../js/tell.js';
import { EMPIRE } from '../js/realms.js';
const isle = await open(JSON.parse(fs.readFileSync(new URL('../lands/volcano.json', import.meta.url)))),
  run = (seed, years) => {
    const f = new Film(isle, seed);
    f.grow(years);
    return f;
  },
  a = run(5, 620),
  w = a.w;

test('the same number gives the same history', () => {
  const b = run(5, 400).w;
  assert.deepEqual(b.rows.slice(0, 400), w.rows.slice(0, 400));
  assert.deepEqual(
    b.events.filter(e => e && e.year < 395).map(e => [e.year, e.kind, e.place]),
    w.events.filter(e => e && e.year < 395).map(e => [e.year, e.kind, e.place]),
  );
});
test('another number gives another', () => assert.notDeepEqual(run(6, 60).w.rows.at(-1), w.rows[59]));
test('towns spread over the whole island', () => {
  const far = (l, y) => new Set(l.filter(p => p && p.since <= y && (p.end === null || p.end > y)).map(p => ((p.at % isle.n) >> 5) + 100 * ((p.at / isle.n) >> 5))).size;
  assert.ok(far(w.places, 400) > 2 * far(w.places, 60));
  assert.ok(w.alive.length > 35);
});
test('every town has one ruler, and the sums hold', () => {
  for (const p of w.alive) {
    const r = w.realms[p.realm];
    assert.ok(r && r.end === null && r.places.includes(p), p.name);
    for (const k of ['pop', 'coin', 'store', 'court', 'temple', 'school', 'loyal', 'crowd']) assert.ok(Number.isFinite(p[k]) && p[k] >= 0, `${p.name} ${k} ${p[k]}`);
    assert.ok(Math.abs(Object.values(p.folks).reduce((x, y) => x + y, 0) - 1) < 1e-6);
    for (const i of p.cells) assert.equal(w.holds[i], p.id);
  }
  for (const r of w.realms) if (r && r.end === null) assert.ok(r.places.length && r.places.includes(r.seat));
});
test('nobody is called an empire who is not one', () => {
  const l = w.events.filter(e => e?.kind === 'empire');
  for (const e of l) {
    assert.ok(e.places >= EMPIRE.places);
    assert.ok(e.n > EMPIRE.share * w.rows[e.year - 1].pop * 0.9);
  }
});
test('a larger realm needs more officials for each of its people', () => {
  const l = [...a.frames.at(-1).realms.values(), ...a.frames[180].realms.values()].filter(r => r.rule !== 'league').sort((x, y) => x.n - y.n),
    each = r => r.hands.officials / r.pop;
  assert.ok(l.length > 1 && each(l.at(-1)) > each(l[0]));
});
test('whatever happened can be told, and came of something earlier', () => {
  for (const e of w.events) {
    if (!e) continue;
    const s = tell(w, e);
    assert.ok(s.length > 5 && !/undefined|NaN|somewhere|somebody/.test(s), `${e.kind}: ${s}`);
    for (const i of e.why) assert.ok(i < e.id);
  }
});
test('going back shows the island as it was', () => {
  const sum = () => a.region.reduce((s, v, i) => (s * 31 + v * (i % 97)) | 0, 7);
  a.at(300);
  const was = sum();
  a.at(600);
  assert.notEqual(sum(), was);
  a.at(300);
  assert.equal(sum(), was);
});
